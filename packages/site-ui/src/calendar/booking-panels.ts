/**
 * The booking calendar's sidebar panels. The admin gets the requests waiting, what is booked and a
 * form with each session kind's length; a student picks a session kind and sees their own requests.
 */
import { el } from '../dom.js';
import { bookableKinds, kindName } from './booking-events.js';
import type { BookingData, BookingKind, BookingRequest } from './booking-types.js';
import type { Formats } from './formats.js';

/** What both modes' panels show and do. */
export interface PanelOptions {
  data: BookingData;
  formats: Formats;
  now: number;
  onOpenRequest: (request: BookingRequest) => void;
}

/** A session kind's new length. */
export interface NewLength {
  kind: string;
  minutes: number;
}

/** The admin's panels; `onSaveLengths` gets only the lengths that changed. */
export function createAdminPanels(options: PanelOptions & { onSaveLengths: (lengths: NewLength[]) => void }): HTMLElement[] {
  const { data, now } = options;
  const pending = inTimeOrder(data.requests.filter((request) => request.status === 'pending'));
  const upcoming = inTimeOrder(data.requests.filter((request) => request.status === 'confirmed' && request.end > now));
  return [
    panel(`Requests (${pending.length})`, requestList(pending, { ...options, empty: 'No requests waiting.' })),
    panel('Booked', requestList(upcoming, { ...options, empty: 'Nothing booked yet.' })),
    panel('Session lengths', lengthsForm(data.kinds, options.onSaveLengths)),
  ];
}

/** A student's panels; `kindId` is the session kind chosen now. */
export function createStudentPanels(options: PanelOptions & { kindId: string | null; onPickKind: (id: string) => void }): HTMLElement[] {
  const { data, now } = options;
  const bookable = bookableKinds(data.kinds);
  const mine = inTimeOrder(data.requests.filter((request) => request.mine && request.end > now));
  const choice = bookable.length
    ? [kindChoice(bookable, options), el('p', { class: 'bk-hint' }, 'Pick an open slot on the calendar.')]
    : [el('p', { class: 'bk-empty' }, "Booking isn't open yet.")];
  return [
    panel('Book a session', ...choice),
    panel('Your requests', requestList(mine, { ...options, empty: 'None yet.', showStatus: true })),
  ];
}

const inTimeOrder = (requests: readonly BookingRequest[]): BookingRequest[] => [...requests].sort((a, b) => a.start - b.start);

const panel = (title: string, ...children: Node[]): HTMLElement =>
  el('section', { class: 'bk-panel' }, el('h3', { class: 'bk-panel-title' }, title), ...children);

/** What a list of requests needs; a student's shows each one's status. */
interface RequestListOptions extends PanelOptions {
  empty: string;
  showStatus?: boolean;
}

function requestList(requests: readonly BookingRequest[], options: RequestListOptions): HTMLElement {
  if (!requests.length) return el('p', { class: 'bk-empty' }, options.empty);
  return el('ul', { class: 'bk-list' }, ...requests.map((request) => el('li', {}, requestItem(request, options))));
}

function requestItem(request: BookingRequest, { data, formats, onOpenRequest, showStatus }: RequestListOptions): HTMLElement {
  const what = [kindName(data.kinds, request.kind), request.who].filter(Boolean).join(' · ');
  return el('button', { type: 'button', class: 'bk-item', 'data-tone': request.status, onclick: () => onOpenRequest(request) },
    el('span', { class: 'bk-item-when' }, formats.dayAndTimes(request)),
    el('span', { class: 'bk-item-what' }, what),
    showStatus && el('span', { class: 'bk-item-status' }, request.status),
  );
}

function lengthsForm(kinds: readonly BookingKind[], onSave: (lengths: NewLength[]) => void): HTMLElement {
  const form = el('form', { class: 'bk-lengths' }, ...kinds.map(lengthField), el('button', { type: 'submit', class: 'cal-btn' }, 'Save lengths'));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    onSave(changedLengths(kinds, new FormData(form)));
  });
  return form;
}

const lengthField = (kind: BookingKind): HTMLElement =>
  el('label', { class: 'bk-length' },
    el('span', {}, kind.name),
    el('input', {
      type: 'number', name: kind.id, min: 15, max: 240, step: 5, placeholder: 'not set', value: kind.minutes ?? '', 'aria-label': `${kind.name} length in minutes`,
    }),
    el('span', { class: 'bk-unit' }, 'min'),
  );

/** The lengths typed in that differ from what each kind has; an emptied field changes nothing. */
function changedLengths(kinds: readonly BookingKind[], typed: FormData): NewLength[] {
  return kinds
    .filter((kind) => typed.get(kind.id) !== '' && Number(typed.get(kind.id)) !== kind.minutes)
    .map((kind) => ({ kind: kind.id, minutes: Number(typed.get(kind.id)) }));
}

function kindChoice(kinds: readonly BookingKind[], { kindId, onPickKind }: { kindId: string | null; onPickKind: (id: string) => void }): HTMLElement {
  return el('div', { class: 'bk-kinds', role: 'radiogroup', 'aria-label': 'Session' }, ...kinds.map((kind) =>
    el('label', { class: 'bk-kind' },
      el('input', { type: 'radio', name: 'bk-kind', value: kind.id, checked: kind.id === kindId, onchange: () => onPickKind(kind.id) }),
      el('span', {}, kind.name),
      el('small', {}, `${kind.minutes} min`),
    )));
}
