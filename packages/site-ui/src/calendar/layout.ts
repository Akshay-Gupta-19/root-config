/**
 * Where events go on the calendar, pure and headless: which events touch a day, and in the day and
 * week views, each event's vertical span and its column when events overlap (side by side, as
 * Outlook draws them). The calendar view (calendar.ts) turns these numbers into positions.
 */
import { addDays, startOfDay, minuteOfDay, type DayKey } from './dates.js';
import { overlaps, type Interval } from './slots.js';

/**
 * An event to show. `tone` picks its colour (`--cal-tone-<tone>` in css/calendar.css: event,
 * available, open, pending, confirmed, declined, or a site's own); `data` is the caller's own.
 */
export interface CalendarEvent extends Interval {
  id: string;
  title: string;
  subtitle?: string;
  tone?: string;
  data?: unknown;
}

/** An event's piece on one day of the time grid. */
export interface DaySegment {
  event: CalendarEvent;
  /** Minutes from midnight where the piece starts and ends on this day (0–1440). */
  top: number;
  bottom: number;
  /** Its column among the events it overlaps, and how many columns they need. */
  column: number;
  columns: number;
  /** The event started on an earlier day / goes on to a later day. */
  continuesBefore: boolean;
  continuesAfter: boolean;
}

/** The span of day `key` in `timeZone`. */
export const daySpan = (key: DayKey, timeZone: string): Interval => ({
  start: startOfDay(key, timeZone),
  end: startOfDay(addDays(key, 1), timeZone),
});

/** The events that touch day `key`, in start order (longer first on a tie). */
export function eventsOnDay(events: readonly CalendarEvent[], key: DayKey, timeZone: string): CalendarEvent[] {
  const span = daySpan(key, timeZone);
  return events
    .filter((event) => overlaps(event, span))
    .sort((a, b) => a.start - b.start || b.end - a.end);
}

/**
 * The time-grid pieces for day `key`: each event clipped to the day, and overlapping events split
 * into columns (an event takes the first column free at its start; a group of events that overlap
 * each other, directly or through others, shares one column count).
 */
export function layoutDay(events: readonly CalendarEvent[], key: DayKey, timeZone: string): DaySegment[] {
  const columns = new DayColumns();
  for (const event of eventsOnDay(events, key, timeZone)) columns.add(clipToDay(event, key, timeZone));
  return columns.finish();
}

const DAY_MINUTES = 1440;
/** A short event stays clickable. */
const SHORTEST_PIECE = 15;

type DayPiece = Omit<DaySegment, 'column' | 'columns'>;

/** An event's piece on day `key`, in minutes from midnight. */
function clipToDay(event: CalendarEvent, key: DayKey, timeZone: string): DayPiece {
  const { start, end } = daySpan(key, timeZone);
  const continuesBefore = event.start < start;
  const continuesAfter = event.end > end;
  const top = event.start <= start ? 0 : minuteOfDay(event.start, timeZone);
  const last = event.end >= end ? DAY_MINUTES : minuteOfDay(event.end, timeZone);
  return { event, top, bottom: Math.max(last, Math.min(DAY_MINUTES, top + SHORTEST_PIECE)), continuesBefore, continuesAfter };
}

/** Puts pieces, added in start order, in columns side by side. */
class DayColumns {
  private readonly segments: DaySegment[] = [];
  /** The events that overlap each other so far, and when the last of them ends. */
  private group: DaySegment[] = [];
  private groupEnd = -Infinity;

  add(piece: DayPiece): void {
    if (piece.top >= this.groupEnd) this.closeGroup();
    const segment = { ...piece, column: this.freeColumnAt(piece.top), columns: 1 };
    this.group.push(segment);
    this.segments.push(segment);
    this.groupEnd = Math.max(this.groupEnd, piece.bottom);
  }

  finish(): DaySegment[] {
    this.closeGroup();
    return this.segments;
  }

  private freeColumnAt(top: number): number {
    const taken = new Set(this.group.filter((segment) => segment.bottom > top).map((segment) => segment.column));
    let column = 0;
    while (taken.has(column)) column++;
    return column;
  }

  private closeGroup(): void {
    const columns = Math.max(1, ...this.group.map((segment) => segment.column + 1));
    for (const segment of this.group) segment.columns = columns;
    this.group = [];
  }
}
