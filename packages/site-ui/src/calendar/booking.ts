/**
 * The booking calendar: the calendar view (calendar.ts) with 1:1 session booking on top, in two
 * modes. **Admin:** drag on the time grid (or "New availability") to add an available block, one-off
 * or repeating weekly; click a block to delete it; set each session kind's length; see the requests
 * and confirm or decline each one. **Student:** pick a session kind, see the open slots (the
 * availability cut to that kind's length, minus taken times: slots.ts) and request one with a note.
 * An admin can preview the student mode (`previewStudent`). Everything it shows comes from the
 * site's `load()`, and every change goes through the site's callbacks, which call the site's own
 * server; this module stores nothing. This file holds the state and the actions; what is on the
 * calendar: booking-events.ts; the sidebar: booking-panels.ts; the dialogs: booking-dialogs.ts and
 * availability-form.ts. Styles: css/calendar.css, css/dialog.css.
 */
import { append, el } from '../dom.js';
import { morningHour, openAvailabilityDialog } from './availability-form.js';
import { openBlockDialog, openRequestDialog, openSlotDialog, type Decision } from './booking-dialogs.js';
import { adminEvents, bookableKinds, kindName, studentEvents, subjectOf } from './booking-events.js';
import { createAdminPanels, createStudentPanels, type NewLength } from './booking-panels.js';
import type { BookingCalendar, BookingCalendarOptions, BookingData, BookingMode, BookingRequest, NewAvailability, NewRequest } from './booking-types.js';
import { createCalendar, type Calendar } from './calendar.js';
import { dayKeyOf } from './dates.js';
import { createFormats, type Formats } from './formats.js';
import type { CalendarEvent } from './layout.js';
import type { Availability, Interval } from './slots.js';

export * from './booking-types.js';

/** Mounts a booking calendar in `host` (its content is replaced). */
export function createBookingCalendar(host: HTMLElement, options: BookingCalendarOptions): BookingCalendar {
  const booking = new MountedBooking(host, options);
  void booking.reload();
  return {
    calendar: booking.calendar,
    mode: () => booking.mode,
    setMode: (mode) => booking.setMode(mode),
    reload: () => booking.reload(),
    destroy: () => booking.calendar.destroy(),
  };
}

/** The state of one booking calendar, and what changes it. */
class MountedBooking {
  readonly calendar: Calendar;
  mode: BookingMode;
  private data: BookingData | null = null;
  private kindId: string | null = null; // the student's chosen session kind
  private loads = 0; // how many loads were started
  private readonly formats: Formats;
  private readonly now: () => number;
  private readonly status = el('p', { class: 'ui-status', role: 'status' }, 'Loading…');
  private readonly panels = el('div', { class: 'bk-panels' });
  private readonly modeSwitch = el('div', { class: 'cal-views bk-mode', role: 'group', 'aria-label': 'Show as' });
  private readonly newButton = el('button', { type: 'button', class: 'cal-btn cal-btn--primary bk-new', onclick: () => this.addAvailability() }, '+ New availability');

  constructor(host: HTMLElement, private readonly options: BookingCalendarOptions) {
    this.mode = options.mode;
    this.formats = createFormats(options);
    this.now = options.now ?? Date.now;
    this.calendar = createCalendar(host, {
      ...options,
      onRangeChange: () => this.draw(),
      onSelectEvent: (event) => this.openEvent(event),
      onCreate: (span) => {
        if (this.mode === 'admin') this.addAvailability(span);
      },
    });
    const { element, toolbarEnd, sidebar } = this.calendar;
    element.classList.add('bk');
    element.dataset.mode = this.mode;
    append(toolbarEnd, this.newButton, this.modeSwitch);
    append(sidebar, this.status, this.panels);
  }

  setMode(mode: BookingMode): void {
    this.mode = mode;
    this.calendar.element.dataset.mode = mode;
    this.draw();
    void this.reload();
  }

  /**
   * Loads the data for the mode on screen and draws it; what went wrong is said in the sidebar. Only
   * the newest load counts: an older one that answers late may be for the mode just left.
   */
  async reload(): Promise<void> {
    this.loads += 1;
    const load = this.loads;
    try {
      const data = await this.options.load(this.mode);
      if (load !== this.loads) return;
      this.data = data;
      this.keepKindBookable();
      this.showStatus('');
    } catch (problem) {
      if (load !== this.loads) return;
      this.showProblem(problem);
    }
    this.draw();
  }

  /** The chosen kind while it can be booked, else the first one that can. */
  private keepKindBookable(): void {
    const bookable = bookableKinds(this.data?.kinds ?? []);
    if (!bookable.some((kind) => kind.id === this.kindId)) this.kindId = bookable[0]?.id ?? null;
  }

  private showProblem(problem: unknown): void {
    this.showStatus(problem instanceof Error ? problem.message : String(problem));
  }

  private showStatus(message: string): void {
    this.status.textContent = message;
    this.status.hidden = !message;
  }

  /* ---------- Drawing ---------- */
  private draw(): void {
    this.calendar.setEvents(this.events());
    this.drawToolbar();
    this.panels.replaceChildren(...this.panelsOf(this.data));
  }

  private events(): CalendarEvent[] {
    if (!this.data) return [];
    const { timeZone } = this.options;
    const range = this.calendar.range();
    if (this.mode === 'admin') return adminEvents(this.data, { range, timeZone });
    return studentEvents(this.data, { range, timeZone, now: this.now(), kindId: this.kindId });
  }

  private drawToolbar(): void {
    const { mode, previewStudent } = this.options;
    this.newButton.hidden = this.mode !== 'admin';
    this.modeSwitch.hidden = !(mode === 'admin' && previewStudent);
    this.modeSwitch.replaceChildren(this.modeButton('admin', 'My view'), this.modeButton('student', 'Student view'));
  }

  private modeButton(mode: BookingMode, label: string): HTMLElement {
    return el('button', { type: 'button', class: 'cal-view-btn', 'aria-pressed': String(this.mode === mode), onclick: () => this.setMode(mode) }, label);
  }

  private panelsOf(data: BookingData | null): HTMLElement[] {
    if (!data) return [];
    const shared = { data, formats: this.formats, now: this.now(), onOpenRequest: (request: BookingRequest) => this.goToRequest(request) };
    if (this.mode === 'admin') return createAdminPanels({ ...shared, onSaveLengths: (lengths) => void this.saveLengths(lengths) });
    return createStudentPanels({ ...shared, kindId: this.kindId, onPickKind: (id) => this.pickKind(id) });
  }

  private pickKind(id: string): void {
    this.kindId = id;
    this.draw();
  }

  /* ---------- Opening things ---------- */
  private goToRequest(request: BookingRequest): void {
    this.calendar.goTo(dayKeyOf(request.start, this.options.timeZone));
    this.openRequest(request);
  }

  private openEvent(event: CalendarEvent): void {
    const subject = subjectOf(event);
    if (subject.type === 'request') this.openRequest(subject.request);
    else if (subject.type === 'block') this.openBlock(subject.block, subject.occurrence);
    else this.openSlot(subject.slot);
  }

  private openRequest(request: BookingRequest): void {
    const onDecide = (decision: Decision): Promise<void> => this.decide(request, decision);
    openRequestDialog({
      request, formats: this.formats, kindName: kindName(this.data?.kinds ?? [], request.kind), onDecide: this.mode === 'admin' ? onDecide : null,
    });
  }

  private openBlock(block: Availability, occurrence: Interval): void {
    openBlockDialog({ block, occurrence, formats: this.formats, onDelete: () => this.deleteBlock(block) });
  }

  private openSlot(slot: Interval): void {
    const kind = this.data?.kinds.find(({ id }) => id === this.kindId);
    if (kind) openSlotDialog({ slot, kind, formats: this.formats, onRequest: (request) => this.sendRequest(request) });
  }

  private addAvailability(dragged?: Interval): void {
    const { timeZone } = this.options;
    const span = dragged ?? morningHour(dayKeyOf(this.now(), timeZone), timeZone);
    openAvailabilityDialog({ span, timeZone, onAdd: (block) => this.addBlock(block) });
  }

  /* ---------- Changes: each through the site's action; a failure goes on to the dialog that asked ---------- */
  private addBlock(block: NewAvailability): Promise<void> {
    const add = required(this.options.addAvailability, 'Adding availability is not available here.');
    return this.change(add(block), 'Availability added.');
  }

  private deleteBlock(block: Availability): Promise<void> {
    return this.change(required(this.options.deleteAvailability)(block.id), 'Availability deleted.');
  }

  private decide(request: BookingRequest, { status, done }: Decision): Promise<void> {
    return this.change(required(this.options.decide)(request.id, status), done);
  }

  private sendRequest(request: NewRequest): Promise<void> {
    return this.change(required(this.options.request)(request), "Request sent. You'll see it here once it's confirmed.");
  }

  /** Waits for a change to be made, says so, and loads the data again. */
  private async change(made: Promise<unknown>, done: string): Promise<void> {
    await made;
    this.options.notify?.(done);
    await this.reload();
  }

  private async saveLengths(lengths: NewLength[]): Promise<void> {
    try {
      for (const { kind, minutes } of lengths) await this.options.saveMinutes?.(kind, minutes);
      if (lengths.length) this.options.notify?.('Session lengths saved.');
      await this.reload();
    } catch (problem) {
      this.showProblem(problem);
    }
  }
}

/** The site's action; throws when the site left it out. */
function required<Action>(action: Action | undefined, message = 'This action is not available here.'): Action {
  if (!action) throw new Error(message);
  return action;
}
