// What the calendar has on screen (src/calendar/view-days.ts) and the spans a drag picks
// (src/calendar/drag-span.ts), in Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clickedSpan, draggedSpan } from '../dist/calendar/drag-span.js';
import { createFormats } from '../dist/calendar/formats.js';
import { dayOneViewAway, daysInFocus, rangeOf, titleOf, visibleDays } from '../dist/calendar/view-days.js';

const on = (view, day, weekStartsOn = 1) => ({ view, day, weekStartsOn });

test('each view shows its days: one, a week, or a month\'s whole weeks', () => {
  assert.deepEqual(visibleDays(on('day', '2026-06-17')), ['2026-06-17']);
  assert.deepEqual([visibleDays(on('week', '2026-06-17'))[0], visibleDays(on('week', '2026-06-17', 0))[0]], ['2026-06-15', '2026-06-14']);
  const month = visibleDays(on('month', '2026-06-17'));
  assert.deepEqual([month.length, month[0], month.at(-1)], [35, '2026-06-01', '2026-07-05']);
});

test('a month view is about its own days only, not the ones around it', () => {
  const days = daysInFocus(on('month', '2026-05-10'));
  assert.deepEqual([days.length, days[0], days.at(-1)], [31, '2026-05-01', '2026-05-31']);
  assert.equal(daysInFocus(on('week', '2026-07-01')).length, 7, 'a week across two months keeps all its days');
});

test('the range runs from midnight to midnight in the time zone, over a clock change too', () => {
  const range = rangeOf(on('week', '2026-03-27'), 'Europe/Berlin');
  assert.deepEqual([range.view, range.from, range.to], ['week', '2026-03-23', '2026-03-29']);
  assert.equal((range.end - range.start) / 3_600_000, 7 * 24 - 1);
});

test('the title names the day, the week\'s ends with the last one\'s year, or the month', () => {
  const formats = createFormats({ timeZone: 'UTC', locale: 'en-US' });
  assert.equal(titleOf(on('day', '2026-06-17'), formats), 'Wednesday, June 17, 2026');
  assert.equal(titleOf(on('week', '2026-12-30'), formats), 'Dec 28 – Jan 3, 2027');
  assert.equal(titleOf(on('month', '2026-06-17'), formats), 'June 2026');
});

test('previous and next move by the view; a month step lands on the 1st, so no month is skipped', () => {
  assert.equal(dayOneViewAway(on('day', '2026-03-01'), -1), '2026-02-28');
  assert.equal(dayOneViewAway(on('week', '2026-06-17'), 1), '2026-06-24');
  assert.equal(dayOneViewAway(on('month', '2026-01-31'), 1), '2026-02-01');
});

test('a drag picks every step it touched, up or down; a click picks an hour inside the day', () => {
  assert.deepEqual(draggedSpan({ pressed: 540, pointer: 630 }, 30), { from: 540, to: 660 });
  assert.deepEqual(draggedSpan({ pressed: 630, pointer: 540 }, 30), { from: 540, to: 660 });
  assert.deepEqual(clickedSpan(540, 30), { from: 540, to: 600 });
  assert.deepEqual(clickedSpan(540, 90), { from: 540, to: 630 }, 'or one step, when that is longer');
  assert.deepEqual(clickedSpan(1410, 30), { from: 1410, to: 1440 });
});
