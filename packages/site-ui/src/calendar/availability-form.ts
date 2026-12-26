/**
 * The "New availability" dialog: a day, a start and an end, and whether it repeats every week (until
 * a day, or for good). It opens on a dragged span or on today from 10:00 to 11:00. What was typed is
 * checked by `readAvailability`, a pure function; its message is shown in the dialog.
 */
import { el } from '../dom.js';
import { openDialog } from '../dialog.js';
import type { NewAvailability } from './booking-types.js';
import { dayKeyOf, minuteOfDay, zonedTime, type DayKey } from './dates.js';
import type { Interval } from './slots.js';

const DAY_MINUTES = 1440;
const HOUR_MS = 3_600_000;
const TEN_O_CLOCK = 600;
const FIVE_MINUTES_IN_SECONDS = 300;

/** What the form holds, as typed ('' for an empty field; times as 'HH:MM'). */
export interface TypedAvailability {
  day: string;
  from: string;
  to: string;
  repeatWeekly: boolean;
  until: string;
}

/** The block that was typed in; throws what is wrong with it. An end at 00:00 is the end of the day. */
export function readAvailability(typed: TypedAvailability, timeZone: string): NewAvailability {
  const { day, repeatWeekly, until } = typed;
  const startMinute = minutesOf(typed.from);
  const typedEnd = minutesOf(typed.to);
  const endMinute = typedEnd === 0 ? DAY_MINUTES : typedEnd;
  if (!day || Number.isNaN(startMinute) || Number.isNaN(endMinute)) throw new Error('Fill in the day and both times.');
  if (endMinute <= startMinute) throw new Error('The end time must be after the start time.');
  if (repeatWeekly && until && until < day) throw new Error('"Until" must be on or after the day.');
  return {
    start: zonedTime(day, startMinute, timeZone),
    end: zonedTime(day, endMinute, timeZone),
    repeatWeekly,
    until: repeatWeekly && until ? until : null,
  };
}

const minutesOf = (time: string): number => {
  const [hours = 'x', minutes = 'x'] = time.split(':');
  return Number(hours) * 60 + Number(minutes);
};

const timeOf = (minute: number): string => {
  const twoDigits = (n: number): string => String(n).padStart(2, '0');
  return `${twoDigits(Math.floor(minute / 60))}:${twoDigits(minute % 60)}`;
};

/** Ten to eleven on `day`: what the dialog opens on without a dragged span. */
export function morningHour(day: DayKey, timeZone: string): Interval {
  const start = zonedTime(day, TEN_O_CLOCK, timeZone);
  return { start, end: start + HOUR_MS };
}

/** Opens the dialog on `span`; `onAdd` gets the checked block. */
export function openAvailabilityDialog(options: { span: Interval; timeZone: string; onAdd: (block: NewAvailability) => unknown }): void {
  const { span, timeZone, onAdd } = options;
  const form = createForm(span, timeZone);
  openDialog({
    title: 'New availability',
    body: form.element,
    actions: [{ label: 'Cancel' }, { label: 'Add', kind: 'primary', run: () => onAdd(readAvailability(form.typed(), timeZone)) }],
  });
}

function createForm({ start, end }: Interval, timeZone: string): { element: HTMLElement; typed: () => TypedAvailability } {
  const timeInput = (name: string, minute: number): HTMLInputElement =>
    el('input', { type: 'time', name, required: true, step: FIVE_MINUTES_IN_SECONDS, value: timeOf(minute) });
  const day = el('input', { type: 'date', name: 'day', required: true, value: dayKeyOf(start, timeZone) });
  const from = timeInput('from', minuteOfDay(start, timeZone));
  const to = timeInput('to', minuteOfDay(end, timeZone) || DAY_MINUTES);
  const repeat = el('input', { type: 'checkbox', name: 'repeat' });
  const until = el('input', { type: 'date', name: 'until' });
  const untilRow = el('label', { class: 'ui-field', hidden: true }, el('span', {}, 'Until (optional)'), until);
  repeat.addEventListener('change', () => { untilRow.hidden = !repeat.checked; });
  return {
    element: el('div', { class: 'ui-form' },
      labelled('Day', day),
      el('div', { class: 'ui-row' }, labelled('From', from), labelled('To', to)),
      el('label', { class: 'ui-check' }, repeat, el('span', {}, 'Repeat every week')),
      untilRow,
    ),
    typed: () => ({ day: day.value, from: from.value, to: to.value, repeatWeekly: repeat.checked, until: until.value }),
  };
}

const labelled = (label: string, input: HTMLElement): HTMLElement => el('label', { class: 'ui-field' }, el('span', {}, label), input);
