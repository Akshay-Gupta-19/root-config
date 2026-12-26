/**
 * The dialogs a click on the booking calendar opens: an available block (delete it), a request (the
 * admin confirms, declines or cancels it) and an open slot (a student requests it). Each gets what
 * to show and what its buttons do; an action that fails is shown in the dialog (dialog.ts).
 */
import { el } from '../dom.js';
import { openDialog, type DialogAction } from '../dialog.js';
import { NOTE_MAX, type BookingKind, type BookingRequest, type NewRequest } from './booking-types.js';
import type { Formats } from './formats.js';
import type { Availability, Interval } from './slots.js';

const CLOSE: DialogAction = { label: 'Close' };

/** An available block, on the day that was clicked. */
export function openBlockDialog(options: { block: Availability; occurrence: Interval; formats: Formats; onDelete: () => unknown }): void {
  const { block, occurrence, formats, onDelete } = options;
  openDialog({
    title: 'Available',
    body: details([['When', formats.dayAndTimes(occurrence)], ['Repeats', repeatsText(block, formats)]]),
    actions: [CLOSE, { label: block.repeatWeekly ? 'Delete every week' : 'Delete', kind: 'danger', run: onDelete }],
  });
}

function repeatsText({ start, repeatWeekly, until }: Availability, formats: Formats): string {
  if (!repeatWeekly) return 'No';
  return `Every ${formats.weekdayLong(start)}${until ? ` until ${until}` : ''}`;
}

/** The admin's answer to a request, and what is said once it is given. */
export interface Decision {
  status: 'confirmed' | 'declined';
  done: string;
}

/** A request; `onDecide` is the admin's (a student can only look). */
export function openRequestDialog(options: { request: BookingRequest; kindName: string; formats: Formats; onDecide: ((decision: Decision) => unknown) | null }): void {
  const { request, kindName, formats, onDecide } = options;
  openDialog({
    title: `${kindName} · ${request.status}`,
    body: details([['When', formats.dayAndTimes(request)], ['Who', request.who], ['Contact', request.contact], ['Note', request.note]]),
    actions: [CLOSE, ...(onDecide ? decisionButtons(request, onDecide) : [])],
  });
}

function decisionButtons({ status }: BookingRequest, onDecide: (decision: Decision) => unknown): DialogAction[] {
  if (status === 'pending') {
    return [
      { label: 'Decline', kind: 'danger', run: () => onDecide({ status: 'declined', done: 'Request declined.' }) },
      { label: 'Confirm', kind: 'primary', run: () => onDecide({ status: 'confirmed', done: 'Booking confirmed.' }) },
    ];
  }
  if (status === 'confirmed') return [{ label: 'Cancel booking', kind: 'danger', run: () => onDecide({ status: 'declined', done: 'Booking cancelled.' }) }];
  return [];
}

/** An open slot, with a note to send along. */
export function openSlotDialog(options: { slot: Interval; kind: BookingKind; formats: Formats; onRequest: (request: NewRequest) => unknown }): void {
  const { slot, kind, formats, onRequest } = options;
  const note = el('textarea', { name: 'note', rows: 4, maxlength: NOTE_MAX, placeholder: 'What would you like to cover? (optional)' });
  const send = (): unknown => onRequest({ kind: kind.id, start: slot.start, end: slot.end, note: note.value.trim() });
  openDialog({
    title: `Request ${kind.name}`,
    body: el('div', { class: 'ui-form' },
      details([['When', formats.dayAndTimes(slot)], ['Length', `${kind.minutes} min`]]),
      el('label', { class: 'ui-field' }, el('span', {}, 'Note'), note),
    ),
    actions: [{ label: 'Cancel' }, { label: 'Send request', kind: 'primary', run: send }],
  });
}

/** Names and values, without the empty ones. */
function details(rows: [name: string, value: string | undefined][]): HTMLElement {
  return el('dl', { class: 'bk-details' }, ...rows.flatMap(([name, value]) => (value ? [el('dt', {}, name), el('dd', {}, value)] : [])));
}
