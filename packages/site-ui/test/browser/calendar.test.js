// The calendar view (src/calendar/calendar.ts) in a real browser: its views and titles, moving
// around, events, dragging out a span, the "now" line. The clock says Wednesday, 17 June 2026, 10:00 in
// India, while the browser itself is in UTC.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser, texts } from '../../../../test/browser/harness.js';

const open = await startBrowser();
const NOW = '2026-06-17T04:30:00Z';
const ist = (day, time) => Date.parse(`2026-06-${day}T${time}:00+05:30`);
const EVENTS = [
  { id: 'long', title: 'Review', subtitle: 'Asha', start: ist(17, '09:00'), end: ist(17, '11:00') },
  { id: 'side', title: 'Call', start: ist(17, '10:00'), end: ist(17, '12:00'), tone: 'pending' },
  { id: 'short', title: 'Ping', start: ist(18, '09:00'), end: ist(18, '09:20') },
  ...['a', 'b', 'c', 'd', 'e'].map((id, i) => ({ id, title: `Busy ${id}`, start: ist(24, `0${i + 1}:00`), end: ist(24, `0${i + 1}:30`) })),
];

/** A page with a calendar; `calls` in the page notes what its callbacks got. */
async function calendarPage({ viewport, drag = false, ...options } = {}) {
  const page = await open({ css: ['site-ui/css/calendar.css'], html: '<div id="host" style="height:800px"></div>', viewport, now: NOW });
  await page.evaluate(async ({ options, drag }) => {
    const { createCalendar } = await import('/packages/site-ui/dist/index.js');
    window.calls = { ranges: [], selected: [], created: [] };
    window.calendar = createCalendar(document.getElementById('host'), {
      timeZone: 'Asia/Kolkata', locale: 'en-GB', ...options,
      onRangeChange: (range) => window.calls.ranges.push(range),
      onSelectEvent: (event, element) => window.calls.selected.push([event.id, element.className]),
      ...(drag ? { onCreate: (span) => window.calls.created.push(span) } : {}),
    });
  }, { options: { events: EVENTS, ...options }, drag });
  return page;
}

const title = (page) => page.locator('.cal-title').textContent();
const view = (page) => page.locator('.cal').getAttribute('data-view');
const ranges = (page) => page.evaluate(() => window.calls.ranges.map(({ view, from, to }) => [view, from, to]));

test('it opens on this week, Monday first, with today marked, and reports the range once', async () => {
  const page = await calendarPage();
  assert.equal(await view(page), 'week');
  assert.equal(await title(page), '15 Jun – 21 Jun, 2026');
  assert.deepEqual(await texts(page, '.cal-day-name'), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  assert.deepEqual(await texts(page, '.cal-day-head[data-today] .cal-day-num'), ['17']);
  assert.deepEqual(await texts(page, '.cal-view-btn'), ['Day', 'Week', 'Month']);
  assert.deepEqual(await texts(page, '.cal-view-btn[aria-pressed="true"]'), ['Week']);
  assert.equal(await page.locator('.cal-hour-label').count(), 23);
  assert.deepEqual(await page.evaluate(() => window.calls.ranges), [
    { view: 'week', from: '2026-06-15', to: '2026-06-21', start: ist(15, '00:00'), end: ist(22, '00:00') },
  ]);
  assert.deepEqual(page.errors, []);
});

test('each view has its own title, days and range', async () => {
  const page = await calendarPage();
  await page.locator('.cal-view-btn', { hasText: 'Day' }).click();
  assert.equal(await title(page), 'Wednesday, 17 June 2026');
  assert.equal(await page.locator('.cal-col').count(), 1);
  await page.locator('.cal-view-btn', { hasText: 'Month' }).click();
  assert.equal(await title(page), 'June 2026');
  assert.equal(await page.locator('.cal-cell').count(), 35);
  assert.equal(await page.locator('.cal-cell[data-outside]').count(), 5);
  assert.deepEqual((await ranges(page)).slice(1), [['day', '2026-06-17', '2026-06-17'], ['month', '2026-06-01', '2026-07-05']]);
});

test('previous, next and Today move by the view on screen', async () => {
  const page = await calendarPage();
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  await press('Next');
  assert.equal(await title(page), '22 Jun – 28 Jun, 2026');
  await page.locator('.cal-view-btn', { hasText: 'Month' }).click();
  await press('Next');
  assert.equal(await title(page), 'July 2026');
  await page.locator('.cal-view-btn', { hasText: 'Day' }).click();
  await press('Previous');
  assert.equal(await title(page), 'Tuesday, 30 June 2026');
  await press('Today');
  assert.equal(await title(page), 'Wednesday, 17 June 2026');
});

test('the keys do the same, but not with Ctrl, nor while typing in a field', async () => {
  const page = await calendarPage();
  await page.locator('.cal-today').focus();
  await page.keyboard.press('m');
  assert.equal(await view(page), 'month');
  await page.keyboard.press('ArrowRight');
  assert.equal(await title(page), 'July 2026');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('W');
  assert.equal(await title(page), '1 Jun – 7 Jun, 2026');
  await page.keyboard.press('t');
  await page.keyboard.press('d');
  assert.equal(await title(page), 'Wednesday, 17 June 2026');
  await page.keyboard.press('Control+m');
  assert.equal(await view(page), 'day');
  await page.evaluate(() => window.calendar.sidebar.append(document.createElement('input')));
  await page.locator('.cal-sidebar-extra input').focus();
  await page.keyboard.press('m');
  assert.equal(await view(page), 'day');
});

test('overlapping events sit side by side, a short one is marked, and a click reports the event', async () => {
  const page = await calendarPage();
  const style = (id) => page.locator(`.cal-event[data-id="${id}"]`).evaluate((el) => [el.style.top, el.style.height, el.style.left, el.style.width]);
  assert.deepEqual(await style('long'), ['37.5%', '8.33333%', '0%', '50%']);
  assert.deepEqual(await style('side'), ['41.6667%', '8.33333%', '50%', '50%']);
  assert.deepEqual(await page.locator('.cal-event--short').evaluateAll((els) => els.map((el) => el.dataset.id)), ['short']);
  const long = page.locator('.cal-event[data-id="long"]');
  assert.equal(await long.getAttribute('title'), 'Review · Asha (9:00 – 11:00)');
  assert.deepEqual(await texts(page, '.cal-event[data-id="long"] span'), ['Review', '9:00 – 11:00', 'Asha']);
  assert.equal(await long.getAttribute('data-tone'), 'event');
  assert.equal(await page.locator('.cal-event[data-id="side"]').getAttribute('data-tone'), 'pending');
  await page.evaluate(() => document.addEventListener('click', () => window.calls.selected.push('the page')));
  await long.click();
  assert.deepEqual(await page.evaluate(() => window.calls.selected), [['long', 'cal-event']], 'the click stays in the event');
});

test('a month cell shows three events and "+n more", which opens the day; the 1st names its month', async () => {
  const page = await calendarPage({ view: 'month' });
  const busy = page.locator('.cal-cell[data-day="2026-06-24"]');
  assert.deepEqual(await busy.locator('.cal-chip').evaluateAll((els) => els.map((el) => el.textContent)), ['1:00Busy a', '2:00Busy b', '3:00Busy c']);
  assert.equal(await page.locator('.cal-cell[data-day="2026-07-01"] .cal-cell-num').textContent(), '1 Jul');
  await busy.locator('.cal-chip').first().click();
  assert.deepEqual(await page.evaluate(() => window.calls.selected), [['a', 'cal-chip']]);
  assert.equal(await busy.locator('.cal-more').textContent(), '+2 more');
  await busy.locator('.cal-more').click();
  assert.equal(await title(page), 'Wednesday, 24 June 2026');
  assert.equal(await page.locator('.cal-event').count(), 5);
});

test('a day\'s number opens that day from the week', async () => {
  const page = await calendarPage();
  await page.locator('.cal-day-num', { hasText: '19' }).click();
  assert.equal(await title(page), 'Friday, 19 June 2026');
});

test('the small month marks today and what is on screen, pages on its own, and a day in it moves the calendar', async () => {
  const page = await calendarPage();
  assert.equal(await page.locator('.cal-mini-title').textContent(), 'June 2026');
  assert.deepEqual(await texts(page, '.cal-mini-day[data-selected]'), ['15', '16', '17', '18', '19', '20', '21']);
  assert.deepEqual(await texts(page, '.cal-mini-day[data-today]'), ['17']);
  assert.deepEqual(await texts(page, '.cal-mini-dayname'), ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']);
  await page.getByRole('button', { name: 'Next month' }).click();
  await page.getByRole('button', { name: 'Next month' }).click();
  await page.getByRole('button', { name: 'Previous month' }).click();
  assert.equal(await page.locator('.cal-mini-title').textContent(), 'July 2026');
  assert.equal(await title(page), '15 Jun – 21 Jun, 2026');
  await page.getByRole('button', { name: 'Wednesday, 8 July 2026' }).click();
  assert.equal(await title(page), '6 Jul – 12 Jul, 2026');
  await page.locator('.cal-view-btn', { hasText: 'Month' }).click();
  assert.equal(await page.locator('.cal-mini-day[data-selected]').count(), 31);
});

test.describe('dragging out a span', () => {
  /** Presses at the first of `hours` on Friday the 19th, moves to the second and leaves the rest to `end`. */
  async function drag(page, [from, to], end) {
    const column = page.locator('.cal-col[data-day="2026-06-19"]');
    const box = await column.boundingBox();
    const at = (hour) => [box.x + box.width / 2, box.y + (box.height / 24) * hour + 1];
    await page.mouse.move(...at(from));
    await page.mouse.down();
    if (to !== from) await page.mouse.move(...at(to), { steps: 3 });
    await end(column);
  }
  const created = (page) => page.evaluate(() => window.calls.created);
  const release = (page) => () => page.mouse.up();

  test('down the column, snapped to half hours, with the span written on it', async () => {
    const page = await calendarPage({ drag: true });
    await drag(page, [9.2, 10.7], async (column) => {
      assert.equal(await column.locator('.cal-selection').textContent(), '9:00 – 11:00');
      await page.mouse.up();
      assert.equal(await column.locator('.cal-selection').count(), 0);
    });
    assert.deepEqual(await created(page), [{ start: ist(19, '09:00'), end: ist(19, '11:00') }]);
  });

  test('up the column', async () => {
    const page = await calendarPage({ drag: true });
    await drag(page, [11, 9.5], release(page));
    assert.deepEqual(await created(page), [{ start: ist(19, '09:30'), end: ist(19, '11:30') }]);
  });

  test('a plain click picks one hour, and snapMinutes sets the step', async () => {
    const page = await calendarPage({ drag: true, snapMinutes: 15 });
    await drag(page, [9.3, 9.3], release(page));
    assert.deepEqual(await created(page), [{ start: ist(19, '09:15'), end: ist(19, '10:15') }]);
  });

  test('a drag that comes back to where it started picks that one step, not an hour', async () => {
    const page = await calendarPage({ drag: true });
    await drag(page, [9, 11], async (column) => {
      const box = await column.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + (box.height / 24) * 9 + 2);
      await page.mouse.up();
    });
    assert.deepEqual(await created(page), [{ start: ist(19, '09:00'), end: ist(19, '09:30') }]);
  });

  test('a cancelled drag picks nothing and leaves nothing behind', async () => {
    const page = await calendarPage({ drag: true });
    await drag(page, [9, 10], (column) => column.dispatchEvent('pointercancel'));
    await page.mouse.up();
    assert.deepEqual(await created(page), []);
    assert.equal(await page.locator('.cal-selection').count(), 0);
  });

  test('not on an event, and not at all without onCreate', async () => {
    const page = await calendarPage({ drag: true });
    await page.locator('.cal-event[data-id="long"]').click();
    assert.deepEqual(await created(page), []);
    const still = await calendarPage();
    await drag(still, [9, 10], async (column) => assert.equal(await column.locator('.cal-selection').count(), 0));
  });
});

test('the "now" line is on today and moves with the clock; at midnight the next day becomes today', async () => {
  const page = await calendarPage();
  const line = page.locator('.cal-col[data-today] .cal-now');
  const top = () => line.evaluate((el) => Number.parseFloat(el.style.top));
  assert.ok(Math.abs((await top()) - (10 / 24) * 100) < 0.1);
  await page.clock.fastForward('02:00:00');
  assert.ok(Math.abs((await top()) - (12 / 24) * 100) < 0.2);
  await page.clock.fastForward('12:01:00');
  assert.deepEqual(await texts(page, '.cal-day-head[data-today] .cal-day-num'), ['18']);
  assert.equal(await page.locator('.cal-now').count(), 1);
});

test('the time grid opens at the asked hour, and keeps the viewer\'s scroll when it is drawn again', async () => {
  const page = await calendarPage({ scrollToHour: 6 });
  const scroll = page.locator('.cal-scroll');
  const at = () => scroll.evaluate((el) => el.scrollTop);
  await page.waitForFunction(() => document.querySelector('.cal-scroll').scrollTop > 0);
  assert.ok(Math.abs((await at()) - (await scroll.evaluate((el) => (el.scrollHeight * 6) / 24))) <= 1);
  await scroll.evaluate((el) => new Promise((done) => {
    el.addEventListener('scroll', done, { once: true }); // the calendar has heard it too, its listener comes first
    el.scrollTop = 40;
  }));
  await page.evaluate(() => window.calendar.setEvents([]));
  await page.waitForFunction(() => document.querySelector('.cal-scroll').scrollTop === 40);
  assert.equal(await page.locator('.cal-event').count(), 0);
});

test('on a phone it opens on the day, also when asked for the week', async () => {
  const page = await calendarPage({ viewport: { width: 390, height: 800 }, view: 'week' });
  assert.equal(await view(page), 'day');
});

test('its options set the day, the view and the first day of the week', async () => {
  const page = await calendarPage({ date: '2026-02-10', weekStartsOn: 0 });
  assert.equal(await title(page), '8 Feb – 14 Feb, 2026');
  assert.equal((await texts(page, '.cal-day-name'))[0], 'Sun');
});

test('from outside: goTo, setView, range, the two slots, and destroy', async () => {
  const page = await calendarPage();
  await page.evaluate(() => {
    window.calendar.goTo('2026-12-25');
    window.calendar.setView('month');
    window.calendar.toolbarEnd.append('extra');
  });
  assert.equal(await title(page), 'December 2026');
  assert.equal(await page.evaluate(() => window.calendar.range().from), '2026-11-30');
  assert.equal(await page.locator('.cal-toolbar .cal-toolbar-end').textContent(), 'extra');
  await page.evaluate(() => window.calendar.destroy());
  assert.equal(await page.locator('.cal').count(), 0);
  await page.clock.fastForward('24:00:00');
  assert.deepEqual(page.errors, []);
});
