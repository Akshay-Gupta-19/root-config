// What each booking mode puts on the calendar (src/calendar/booking-events.ts) and how a new
// available block is read from its form (src/calendar/availability-form.ts), in Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { morningHour, readAvailability } from '../dist/calendar/availability-form.js';
import { adminEvents, bookableKinds, kindName, studentEvents, subjectOf } from '../dist/calendar/booking-events.js';

const timeZone = 'Asia/Kolkata';
const at = (day, time) => Date.parse(`2026-06-${day}T${time}:00+05:30`);
const DATA = {
  kinds: [{ id: 'mentor', name: 'Mentorship', minutes: 30 }, { id: 'mock', name: 'Mock', minutes: null }],
  availability: [{ id: 'block', start: at(18, '10:00'), end: at(18, '11:30'), repeatWeekly: true }],
  requests: [
    { id: 'theirs', kind: 'mentor', status: 'pending', who: 'Ravi', start: at(18, '10:00'), end: at(18, '10:30') },
    { id: 'mine', kind: 'gone', status: 'confirmed', mine: true, start: at(19, '10:00'), end: at(19, '10:30') },
    { id: 'no', kind: 'mentor', status: 'declined', mine: true, start: at(18, '11:00'), end: at(18, '11:30') },
  ],
};
const screen = { range: { start: at(15, '00:00'), end: at(22, '00:00') }, timeZone };
const titles = (events) => events.map(({ title, subtitle, tone }) => [title, subtitle, tone]);

test('the admin sees the blocks, and who sent each request that is not declined', () => {
  const events = adminEvents(DATA, screen);
  assert.deepEqual(titles(events), [['Available', 'Every week', 'available'], ['Request: Mentorship', 'Ravi', 'pending'], ['Booked: gone', undefined, 'confirmed']]);
  assert.deepEqual(events.map((event) => subjectOf(event).type), ['block', 'request', 'request']);
  assert.equal(subjectOf(events[0]).occurrence.start, at(18, '10:00'));
});

test('a student sees the free slots of the chosen kind and their own requests, without names', () => {
  const events = studentEvents(DATA, { ...screen, kindId: 'mentor', now: at(17, '10:00') });
  assert.deepEqual(titles(events), [['Open', 'Mentorship', 'open'], ['Open', 'Mentorship', 'open'], ['Booked: gone', undefined, 'confirmed']]);
  assert.deepEqual(subjectOf(events[0]), { type: 'slot', slot: { start: at(18, '10:30'), end: at(18, '11:00') } });
});

test('no slots without a chosen kind, or for one with no length', () => {
  for (const kindId of [null, 'mock']) assert.equal(studentEvents(DATA, { ...screen, kindId, now: 0 }).length, 1);
  assert.deepEqual(bookableKinds(DATA.kinds).map(({ id }) => id), ['mentor']);
  assert.equal(kindName(DATA.kinds, 'gone'), 'gone', 'a kind the site no longer has keeps its id');
});

test('a new block is read in the calendar\'s time zone, and 00:00 as an end is midnight', () => {
  const typed = { day: '2026-06-18', from: '22:00', to: '00:00', repeatWeekly: true, until: '2026-07-01' };
  assert.deepEqual(readAvailability(typed, timeZone), { start: at(18, '22:00'), end: at(19, '00:00'), repeatWeekly: true, until: '2026-07-01' });
  assert.equal(readAvailability({ ...typed, repeatWeekly: false }, timeZone).until, null);
  assert.deepEqual(morningHour('2026-06-18', timeZone), { start: at(18, '10:00'), end: at(18, '11:00') });
});

test('a new block that makes no sense is refused with the reason', () => {
  const typed = { day: '2026-06-18', from: '10:00', to: '11:00', repeatWeekly: true, until: '' };
  assert.throws(() => readAvailability({ ...typed, day: '' }, timeZone), /Fill in the day/);
  assert.throws(() => readAvailability({ ...typed, from: '' }, timeZone), /Fill in the day/);
  assert.throws(() => readAvailability({ ...typed, to: '' }, timeZone), /Fill in the day/, 'an empty end is not midnight');
  assert.throws(() => readAvailability({ ...typed, to: '09:00' }, timeZone), /after the start/);
  assert.throws(() => readAvailability({ ...typed, until: '2026-06-01' }, timeZone), /on or after the day/);
});
