/**
 * What the booking calendar puts on the calendar in each mode, pure and headless. The admin sees the
 * available blocks and every live request with who sent it; a student sees the open slots of the
 * chosen session kind and their own requests. Each event says what it stands for (`subjectOf`), so a
 * click knows which dialog to open.
 */
import type { BookingData, BookingKind, BookingRequest } from './booking-types.js';
import type { CalendarEvent } from './layout.js';
import { expandAvailability, openSlots, type Availability, type Interval, type Occurrence } from './slots.js';

/** What an event on the booking calendar stands for. */
export type BookingSubject =
  | { type: 'block'; block: Availability; occurrence: Interval }
  | { type: 'request'; request: BookingRequest }
  | { type: 'slot'; slot: Interval };

/** What a click on `event` is about. */
export const subjectOf = (event: CalendarEvent): BookingSubject => event.data as BookingSubject;

/** The name of a session kind (its id, when the site no longer has it). */
export const kindName = (kinds: readonly BookingKind[], id: string): string => kinds.find((kind) => kind.id === id)?.name ?? id;

/** The kinds with a length: only those can be booked. */
export const bookableKinds = (kinds: readonly BookingKind[]): BookingKind[] => kinds.filter((kind) => kind.minutes);

/** Where and when the calendar is. */
export interface BookingScreen {
  range: Interval;
  timeZone: string;
}

/** The admin's events: available blocks, then the live requests. */
export function adminEvents(data: BookingData, { range, timeZone }: BookingScreen): CalendarEvent[] {
  const blocks = new Map(data.availability.map((block) => [block.id, block]));
  const available = expandAvailability(data.availability, range, timeZone).flatMap((occurrence) => {
    const block = blocks.get(occurrence.id);
    return block ? [blockEvent(block, occurrence)] : [];
  });
  const requests = liveRequests(data).map((request) => ({
    ...requestEvent(request, `${request.status === 'pending' ? 'Request' : 'Booked'}: ${kindName(data.kinds, request.kind)}`),
    ...(request.who ? { subtitle: request.who } : {}),
  }));
  return [...available, ...requests];
}

/** A student's events: the open slots of the chosen kind, then their own requests. */
export function studentEvents(data: BookingData, screen: BookingScreen & { kindId: string | null; now: number }): CalendarEvent[] {
  const kind = data.kinds.find(({ id }) => id === screen.kindId);
  const live = liveRequests(data);
  const slots = kind?.minutes
    ? openSlots({ ...screen, availability: data.availability, busy: live, minutes: kind.minutes }).map((slot) => slotEvent(slot, kind))
    : [];
  const requests = live.filter((request) => request.mine).map((request) =>
    requestEvent(request, `${request.status === 'pending' ? 'Requested' : 'Booked'}: ${kindName(data.kinds, request.kind)}`));
  return [...slots, ...requests];
}

const liveRequests = (data: BookingData): BookingRequest[] => data.requests.filter((request) => request.status !== 'declined');

const eventAbout = (subject: BookingSubject, event: Omit<CalendarEvent, 'data'>): CalendarEvent => ({ ...event, data: subject });

const blockEvent = (block: Availability, occurrence: Occurrence): CalendarEvent =>
  eventAbout({ type: 'block', block, occurrence }, {
    id: `a:${block.id}:${occurrence.start}`, start: occurrence.start, end: occurrence.end, title: 'Available', tone: 'available',
    ...(block.repeatWeekly ? { subtitle: 'Every week' } : {}),
  });

const requestEvent = (request: BookingRequest, title: string): CalendarEvent =>
  eventAbout({ type: 'request', request }, { id: `r:${request.id}`, start: request.start, end: request.end, title, tone: request.status });

const slotEvent = (slot: Interval, kind: BookingKind): CalendarEvent =>
  eventAbout({ type: 'slot', slot }, { id: `s:${slot.start}`, start: slot.start, end: slot.end, title: 'Open', subtitle: kind.name, tone: 'open' });
