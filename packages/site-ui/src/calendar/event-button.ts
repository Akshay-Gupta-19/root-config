/**
 * One event on the calendar, as a button: a block on the time grid or a chip in a month's cell
 * (time-grid.ts and month-view.ts give it its class and its words). A click reports the event and
 * goes no further; pressing on it never starts a drag on the grid behind it.
 */
import { append, el } from '../dom.js';
import type { DayKey } from './dates.js';
import type { Formats } from './formats.js';
import type { CalendarEvent } from './layout.js';

/** What every part that draws days and events is given. */
export interface DrawContext {
  timeZone: string;
  formats: Formats;
  events: readonly CalendarEvent[];
  today: DayKey;
  /** Opens the day view on a day. */
  openDay: (day: DayKey) => void;
  onSelectEvent: ((event: CalendarEvent, element: HTMLElement) => void) | undefined;
}

/** An event and how it looks where it is drawn. */
export interface EventLook {
  event: CalendarEvent;
  className: string;
  label: Node[];
}

/** The button for `look.event`. */
export function createEventButton({ event, className, label }: EventLook, context: DrawContext): HTMLButtonElement {
  const subtitle = event.subtitle ? ` · ${event.subtitle}` : '';
  const button = el('button', {
    type: 'button', class: className, 'data-tone': event.tone ?? 'event', 'data-id': event.id,
    title: `${event.title}${subtitle} (${context.formats.timeSpan(event)})`,
  });
  append(button, ...label);
  button.addEventListener('click', (click) => {
    click.stopPropagation();
    context.onSelectEvent?.(event, button);
  });
  button.addEventListener('pointerdown', (down) => down.stopPropagation()); // not a drag on the grid
  return button;
}
