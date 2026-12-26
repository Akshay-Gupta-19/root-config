/**
 * The calendar view: an Outlook-style calendar with Day, Week and Month views. A toolbar (Today,
 * previous / next, the range title, a slot for the site's buttons, the view switch), a sidebar
 * with a small month to jump around (and a slot for the site's panels), and the main view: a
 * time grid with half-hour lines and a red "now" line (day and week), or a month of day cells with
 * event chips. Events come from the caller (`setEvents`); clicking one calls `onSelectEvent`, and
 * with `onCreate` the caller can drag across the time grid to pick a span (snapped to
 * `snapMinutes`). It stores nothing and calls no network: a site loads its events when
 * `onRangeChange` says what is on screen. Styles: css/calendar.css; colours are `--cal-*` tokens.
 * This file holds the state and the frame; the parts draw what they are given: time-grid.ts,
 * month-view.ts, mini-month.ts. Which days are on screen: view-days.ts; the words: formats.ts.
 * Keys (focus inside the calendar): T today, D / W / M the view, ← / → previous / next.
 */
import { el } from '../dom.js';
import { addMonths, dayKeyOf, minuteOfDay, startOfMonth, type DayKey } from './dates.js';
import type { DrawContext } from './event-button.js';
import { createFormats, type Formats } from './formats.js';
import type { CalendarEvent } from './layout.js';
import { createMiniMonth } from './mini-month.js';
import { createMonthView } from './month-view.js';
import type { Interval } from './slots.js';
import { createTimeGrid, placeNowLine } from './time-grid.js';
import {
  CALENDAR_VIEWS, dayOneViewAway, daysInFocus, rangeOf, titleOf, visibleDays,
  type CalendarRange, type CalendarView, type Shown,
} from './view-days.js';

export { CALENDAR_VIEWS, type CalendarRange, type CalendarView } from './view-days.js';

const MINUTE_MS = 60_000;
const MONDAY = 1;

/** Settings for `createCalendar`; only `timeZone` is required. */
export interface CalendarOptions {
  /** The IANA time zone every day and time is shown in (e.g. 'Asia/Kolkata'). */
  timeZone: string;
  /** The locale for names and times (default: the browser's). */
  locale?: string;
  /** The view to open in (default 'week'; 'day' on a phone-width screen). */
  view?: CalendarView;
  /** The day to open on (default today). */
  date?: DayKey;
  /** The first day of the week (0 = Sunday, 1 = Monday, the default). */
  weekStartsOn?: number;
  /** The hour the time grid scrolls to when shown (default 8). */
  scrollToHour?: number;
  /** The step a drag on the time grid snaps to, in minutes (default 30). */
  snapMinutes?: number;
  /** The clock (default Date.now); tests and previews can pass their own. */
  now?: () => number;
  /** Events to show from the start. */
  events?: CalendarEvent[];
  /** Called with what is on screen: once at the start and after every move or view change. */
  onRangeChange?: (range: CalendarRange) => void;
  /** Called when an event is clicked (or chosen with Enter / Space). */
  onSelectEvent?: (event: CalendarEvent, element: HTMLElement) => void;
  /** Set it to let the viewer drag across the time grid to pick a span; called with that span. */
  onCreate?: (span: Interval) => void;
}

/** A mounted calendar. */
export interface Calendar {
  /** The calendar's root element (`.cal`). */
  element: HTMLElement;
  /** A slot under the small month for the site's own panels. */
  sidebar: HTMLElement;
  /** A slot in the toolbar, before the view switch, for the site's own buttons. */
  toolbarEnd: HTMLElement;
  /** Replaces the events shown. */
  setEvents: (events: CalendarEvent[]) => void;
  setView: (view: CalendarView) => void;
  /** Shows the range holding `day`. */
  goTo: (day: DayKey) => void;
  today: () => void;
  next: () => void;
  prev: () => void;
  /** What is on screen now. */
  range: () => CalendarRange;
  /** Stops the clock and removes the calendar. */
  destroy: () => void;
}

/** Mounts a calendar in `host` (its content is replaced). */
export function createCalendar(host: HTMLElement, options: CalendarOptions): Calendar {
  const calendar = new MountedCalendar(options);
  host.replaceChildren(calendar.frame.root);
  calendar.start();
  return {
    element: calendar.frame.root,
    sidebar: calendar.frame.sidebar,
    toolbarEnd: calendar.frame.toolbarEnd,
    setEvents: (events) => calendar.setEvents(events),
    setView: (view) => calendar.setView(view),
    goTo: (day) => calendar.goTo(day),
    today: () => calendar.goToToday(),
    next: () => calendar.move(1),
    prev: () => calendar.move(-1),
    range: () => calendar.range(),
    destroy: () => calendar.destroy(),
  };
}

/** The state of one calendar, and what changes it: every change draws the calendar again from the state. */
class MountedCalendar {
  readonly frame: Frame;
  private readonly formats: Formats;
  private readonly now: () => number;
  private shown: Shown;
  private miniMonth: DayKey;
  private events: readonly CalendarEvent[];
  private scrollTop: number | null = null; // the time grid's, kept across redraws once it has been shown
  private drawnToday: DayKey;
  private clock: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly options: CalendarOptions) {
    this.formats = createFormats(options);
    this.now = options.now ?? Date.now;
    this.drawnToday = this.today();
    this.shown = { view: openingView(options.view), day: options.date ?? this.drawnToday, weekStartsOn: options.weekStartsOn ?? MONDAY };
    this.miniMonth = startOfMonth(this.shown.day);
    this.events = options.events ?? [];
    this.frame = createFrame({
      goToToday: () => this.goToToday(),
      move: (direction) => this.move(direction),
      setView: (view) => this.setView(view),
    });
  }

  /** Draws it, starts its clock, and tells the site what is on screen (once the site has the calendar). */
  start(): void {
    this.draw();
    this.clock = setInterval(() => this.tick(), MINUTE_MS);
    queueMicrotask(() => this.options.onRangeChange?.(this.range()));
  }

  destroy(): void {
    clearInterval(this.clock);
    this.frame.root.remove();
  }

  range(): CalendarRange {
    return rangeOf(this.shown, this.options.timeZone);
  }

  setEvents(events: readonly CalendarEvent[]): void {
    this.events = events;
    this.draw();
  }

  setView(view: CalendarView): void {
    this.show({ ...this.shown, view });
  }

  goTo(day: DayKey): void {
    this.show({ ...this.shown, day });
  }

  goToToday(): void {
    this.goTo(this.today());
  }

  /** One view back (-1) or on (1). */
  move(direction: 1 | -1): void {
    this.goTo(dayOneViewAway(this.shown, direction));
  }

  private show(shown: Shown): void {
    this.shown = shown;
    this.miniMonth = startOfMonth(shown.day);
    this.draw();
    this.options.onRangeChange?.(this.range());
  }

  private pageMiniMonth(direction: 1 | -1): void {
    this.miniMonth = addMonths(this.miniMonth, direction);
    this.drawMiniMonth();
  }

  /** Every minute the "now" line moves; at midnight the new day is drawn. */
  private tick(): void {
    if (this.today() === this.drawnToday) placeNowLine(this.frame.main, this.nowMinute());
    else this.draw();
  }

  private today(): DayKey {
    return dayKeyOf(this.now(), this.options.timeZone);
  }

  private nowMinute(): number {
    return minuteOfDay(this.now(), this.options.timeZone);
  }

  private draw(): void {
    const { root, title, viewButtons, main } = this.frame;
    const { view } = this.shown;
    this.drawnToday = this.today();
    root.dataset.view = view;
    title.textContent = titleOf(this.shown, this.formats);
    for (const button of viewButtons) button.setAttribute('aria-pressed', String(button.dataset.view === view));
    main.replaceChildren(view === 'month' ? createMonthView({ ...this.drawContext(), shown: this.shown }) : this.timeGrid());
    this.drawMiniMonth();
  }

  private timeGrid(): HTMLElement {
    const { scrollToHour = 8, snapMinutes = 30, onCreate } = this.options;
    const onScroll = (scrollTop: number): void => { this.scrollTop = scrollTop; };
    return createTimeGrid({
      ...this.drawContext(),
      days: visibleDays(this.shown), nowMinute: this.nowMinute(), scrollTop: this.scrollTop, scrollToHour, onScroll, snapMinutes, onCreate,
    });
  }

  private drawMiniMonth(): void {
    this.frame.miniMonth.replaceChildren(...createMiniMonth({
      month: this.miniMonth,
      weekStartsOn: this.shown.weekStartsOn,
      today: this.today(),
      selected: daysInFocus(this.shown),
      formats: this.formats,
      onPage: (direction) => this.pageMiniMonth(direction),
      onPick: (day) => this.goTo(day),
    }));
  }

  private drawContext(): DrawContext {
    const { timeZone, onSelectEvent } = this.options;
    const openDay = (day: DayKey): void => this.show({ ...this.shown, view: 'day', day });
    return { timeZone, formats: this.formats, events: this.events, today: this.today(), openDay, onSelectEvent };
  }
}

/** The view to open in: the asked one (default the week), but on a phone the day instead of the week. */
function openingView(asked: CalendarView = 'week'): CalendarView {
  const isPhone = typeof matchMedia === 'function' && matchMedia('(max-width: 640px)').matches;
  return asked === 'week' && isPhone ? 'day' : asked;
}

/** What the toolbar's buttons and the keys do. */
interface Moves {
  goToToday: () => void;
  move: (direction: 1 | -1) => void;
  setView: (view: CalendarView) => void;
}

/** The parts of the calendar that stay while its views are drawn again. */
interface Frame {
  root: HTMLElement;
  title: HTMLElement;
  toolbarEnd: HTMLElement;
  viewButtons: HTMLButtonElement[];
  miniMonth: HTMLElement;
  sidebar: HTMLElement;
  main: HTMLElement;
}

function createFrame(moves: Moves): Frame {
  const title = el('h2', { class: 'cal-title', 'aria-live': 'polite' });
  const toolbarEnd = el('div', { class: 'cal-toolbar-end' });
  const viewButtons = CALENDAR_VIEWS.map((view) => viewButton(view, moves));
  const miniMonth = el('div', { class: 'cal-mini' });
  const sidebar = el('div', { class: 'cal-sidebar-extra' });
  const main = el('div', { class: 'cal-main' });
  const root = el('div', { class: 'cal' },
    el('div', { class: 'cal-toolbar' },
      ...moveButtons(moves), title, toolbarEnd,
      el('div', { class: 'cal-views', role: 'group', 'aria-label': 'View' }, ...viewButtons),
    ),
    el('div', { class: 'cal-body' }, el('aside', { class: 'cal-sidebar' }, miniMonth, sidebar), main),
  );
  root.addEventListener('keydown', (event) => handleKey(event, moves));
  return { root, title, toolbarEnd, viewButtons, miniMonth, sidebar, main };
}

function viewButton(view: CalendarView, { setView }: Moves): HTMLButtonElement {
  const label = `${view.charAt(0).toUpperCase()}${view.slice(1)}`;
  return el('button', { type: 'button', class: 'cal-view-btn', 'data-view': view, onclick: () => setView(view) }, label);
}

function moveButtons({ goToToday, move }: Moves): HTMLButtonElement[] {
  const arrow = (direction: 1 | -1, label: string): HTMLButtonElement =>
    el('button', { type: 'button', class: 'cal-icon-btn', 'aria-label': label, title: label, onclick: () => move(direction) }, direction < 0 ? '‹' : '›');
  return [
    el('button', { type: 'button', class: 'cal-btn cal-today', onclick: () => goToToday() }, 'Today'),
    arrow(-1, 'Previous'),
    arrow(1, 'Next'),
  ];
}

function handleKey(event: KeyboardEvent, { goToToday, move, setView }: Moves): void {
  if (event.altKey || event.ctrlKey || event.metaKey || isTyping(event.target)) return;
  const actions: Record<string, () => void> = {
    t: goToToday,
    d: () => setView('day'),
    w: () => setView('week'),
    m: () => setView('month'),
    ArrowLeft: () => move(-1),
    ArrowRight: () => move(1),
  };
  const isLetter = event.key.length === 1;
  const action = actions[isLetter ? event.key.toLowerCase() : event.key];
  if (!action) return;
  event.preventDefault();
  action();
}

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
