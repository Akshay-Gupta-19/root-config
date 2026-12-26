/**
 * What the booking calendar shows and does, as types: a site's data (session kinds, available
 * blocks, requests), the actions it takes back, and the mounted calendar. booking.ts exports them.
 */
import type { Calendar, CalendarOptions } from './calendar.js';
import type { DayKey } from './dates.js';
import type { Availability, Interval } from './slots.js';

/** A kind of session (e.g. mentorship, mock interview); `minutes` null: its length isn't set yet. */
export interface BookingKind {
  id: string;
  name: string;
  minutes: number | null;
}

/** A request's state: waiting for the admin, confirmed, or declined. */
export type BookingStatus = 'pending' | 'confirmed' | 'declined';

/**
 * A booking request. The admin sees `who`, `contact` and `note`; a student gets other people's
 * requests only as taken times (no names), and their own with `mine: true`.
 */
export interface BookingRequest extends Interval {
  id: string;
  kind: string;
  status: BookingStatus;
  who?: string;
  contact?: string;
  note?: string;
  mine?: boolean;
}

/** Everything the booking calendar shows, from the site's `load()`. */
export interface BookingData {
  kinds: BookingKind[];
  availability: Availability[];
  requests: BookingRequest[];
}

/** A new available block, as the admin entered it. */
export interface NewAvailability extends Interval {
  repeatWeekly: boolean;
  until: DayKey | null;
}

/** A student's request, as they sent it. */
export interface NewRequest extends Interval {
  kind: string;
  note: string;
}

/** The two modes. */
export type BookingMode = 'admin' | 'student';

/** Settings for `createBookingCalendar`: the calendar's own, plus the data source and the actions. */
export interface BookingCalendarOptions extends Pick<CalendarOptions, 'timeZone' | 'locale' | 'view' | 'weekStartsOn' | 'scrollToHour' | 'now'> {
  mode: BookingMode;
  /** Admin mode only: a switch in the toolbar to see the student mode. */
  previewStudent?: boolean;
  /**
   * Loads everything shown, for the mode on screen (called at the start, after every change and when
   * the admin switches mode: a site's server answers a student with taken times only).
   */
  load: (mode: BookingMode) => Promise<BookingData>;
  addAvailability?: (block: NewAvailability) => Promise<unknown>;
  deleteAvailability?: (id: string) => Promise<unknown>;
  saveMinutes?: (kind: string, minutes: number) => Promise<unknown>;
  decide?: (id: string, status: 'confirmed' | 'declined') => Promise<unknown>;
  request?: (request: NewRequest) => Promise<unknown>;
  /** Shows a short message after a change (default: none). */
  notify?: (message: string) => void;
}

/** A mounted booking calendar. */
export interface BookingCalendar {
  calendar: Calendar;
  mode: () => BookingMode;
  /** Switches mode and loads that mode's data. */
  setMode: (mode: BookingMode) => void;
  /** Loads the data again and redraws. */
  reload: () => Promise<void>;
  destroy: () => void;
}

/** The longest note a student can send. */
export const NOTE_MAX = 500;
