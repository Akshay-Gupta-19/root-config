// The calendars' words (src/calendar/formats.ts), in Node: days don't move with the time zone,
// instants do.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFormats } from '../dist/calendar/formats.js';

const NEW_YEAR_UTC = Date.UTC(2026, 0, 1, 0, 30);
const span = { start: NEW_YEAR_UTC, end: NEW_YEAR_UTC + 45 * 60_000 };

test('a day is named the same in every time zone', () => {
  for (const timeZone of ['Pacific/Auckland', 'Asia/Kolkata', 'America/Los_Angeles']) {
    const formats = createFormats({ timeZone, locale: 'en-US' });
    assert.equal(formats.weekdayShort('2026-06-17'), 'Wed');
    assert.equal(formats.longDay('2026-06-17'), 'Wednesday, June 17, 2026');
    assert.equal(formats.monthDay('2026-03-01'), 'Mar 1');
    assert.equal(formats.monthYear('2026-12-31'), 'December 2026');
  }
});

test('an instant is shown on the time zone\'s clock, on its own day', () => {
  const india = createFormats({ timeZone: 'Asia/Kolkata', locale: 'en-GB' });
  assert.equal(india.time(NEW_YEAR_UTC), '6:00');
  assert.equal(india.timeSpan(span), '6:00 – 6:45');
  assert.match(india.dayAndTimes(span), /^Thu,? 1 Jan, 6:00 – 6:45$/);
  const newYork = createFormats({ timeZone: 'America/New_York', locale: 'en-GB' });
  assert.match(newYork.dayAndTimes(span), /^Wed,? 31 Dec, 19:30 – 20:15$/);
  assert.equal(newYork.weekdayLong(NEW_YEAR_UTC), 'Wednesday');
});

test('an hour\'s label is the hour itself, whatever the time zone', () => {
  const formats = createFormats({ timeZone: 'Asia/Kolkata', locale: 'en-US' });
  assert.match(formats.hourLabel(13), /^1\sPM$/);
});
