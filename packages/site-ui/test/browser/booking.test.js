// The booking calendar (src/calendar/booking.ts) in a real browser, on a small fake of a site: both
// modes, every dialog and its messages, a failed load, a site that leaves an action out. The clock
// says Wednesday 17 June 2026, 10:00 in India, while the browser itself is in UTC.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser, texts } from '../../../../test/browser/harness.js';

const open = await startBrowser();
const NOW = '2026-06-17T04:30:00Z';
const ist = (day, time) => Date.parse(`2026-06-${day}T${time}:00+05:30`);
const DATA = {
  kinds: [{ id: 'mentor', name: 'Mentorship', minutes: 30 }, { id: 'mock', name: 'Mock interview', minutes: null }],
  availability: [
    { id: 'weekly', start: ist(18, '10:00'), end: ist(18, '11:00'), repeatWeekly: true, until: '2026-07-30' },
    { id: 'once', start: ist(19, '14:00'), end: ist(19, '15:00') },
  ],
  requests: [
    { id: 'late', kind: 'mentor', status: 'pending', who: 'Ravi', contact: 'ravi@example.com', note: 'Graphs', start: ist(19, '14:30'), end: ist(19, '15:00') },
    { id: 'early', kind: 'mock', status: 'pending', who: 'Tanvi', start: ist(18, '16:00'), end: ist(18, '17:00') },
    { id: 'booked', kind: 'mentor', status: 'confirmed', who: 'Mina', mine: true, start: ist(18, '10:00'), end: ist(18, '10:30') },
    { id: 'past', kind: 'mentor', status: 'confirmed', who: 'Old', mine: true, start: ist(16, '10:00'), end: ist(16, '10:30') },
    { id: 'no', kind: 'mentor', status: 'declined', who: 'Nobody', start: ist(18, '10:30'), end: ist(18, '11:00') },
  ],
};

/** A page with a booking calendar; `calls` in the page notes every action the site was asked for. */
async function bookingPage({ data = DATA, without = [], loadFails = false, ...options } = {}) {
  const page = await open({ css: ['site-ui/css/calendar.css', 'site-ui/css/dialog.css'], now: NOW });
  await page.evaluate(async ({ data, without, loadFails, options }) => {
    const { createBookingCalendar } = await import('/packages/site-ui/dist/index.js');
    window.calls = [];
    window.site = { data, loadFails };
    const note = (name) => async (...args) => {
      window.calls.push([name, ...args]);
      if (window.site.refuse) throw new Error(window.site.refuse);
    };
    const actions = Object.fromEntries(['addAvailability', 'deleteAvailability', 'saveMinutes', 'decide', 'request']
      .filter((name) => !without.includes(name)).map((name) => [name, note(name)]));
    window.booking = createBookingCalendar(document.getElementById('host'), {
      timeZone: 'Asia/Kolkata', locale: 'en-GB', mode: 'admin', ...options, ...actions,
      load: async (mode) => {
        window.calls.push(['load', mode]);
        if (window.site.loadFails) throw new Error('The server is away.');
        return window.site.data;
      },
      notify: (message) => window.calls.push(['notify', message]),
    });
  }, { data, without, loadFails, options });
  await page.waitForFunction(() => window.calls.length > 0);
  if (!loadFails) await page.locator('.bk-panel').first().waitFor();
  await page.evaluate(() => { window.calls.length = 0; });
  return page;
}

const calls = (page) => page.evaluate(() => window.calls);
const dialogOf = (page) => page.locator('dialog.ui-dialog');
const press = (page, name) => dialogOf(page).getByRole('button', { name, exact: true }).click();
const event = (page, id) => page.locator(`.cal-event[data-id^="${id}"]`);
const eventTexts = (page) => page.locator('.cal-event').evaluateAll((els) =>
  els.map((el) => [el.dataset.tone, el.querySelector('.cal-event-title').textContent, el.querySelector('.cal-event-sub')?.textContent ?? '']));
const refusal = (page) => dialogOf(page).locator('.ui-dialog-error').textContent();
const details = (page) => texts(page, 'dialog.ui-dialog dd');

describe('the admin', () => {
  test('sees the available blocks, the live requests with names, and the panels in time order', async () => {
    const page = await bookingPage();
    assert.deepEqual(await eventTexts(page), [
      ['confirmed', 'Booked: Mentorship', 'Old'],
      ['available', 'Available', 'Every week'], ['confirmed', 'Booked: Mentorship', 'Mina'], ['pending', 'Request: Mock interview', 'Tanvi'],
      ['available', 'Available', ''], ['pending', 'Request: Mentorship', 'Ravi'],
    ]);
    assert.deepEqual(await texts(page, '.bk-panel-title'), ['Requests (2)', 'Booked', 'Session lengths']);
    assert.deepEqual(await texts(page, '.bk-item-what'), ['Mock interview · Tanvi', 'Mentorship · Ravi', 'Mentorship · Mina']);
    assert.equal((await texts(page, '.bk-item-when'))[0], 'Thu 18 Jun, 16:00 – 17:00');
    assert.equal(await page.locator('.bk-item-status').count(), 0);
    assert.equal(await page.locator('.ui-status').isHidden(), true);
    assert.equal(await page.locator('.bk').getAttribute('data-mode'), 'admin');
    assert.equal(await page.locator('.bk-mode').isHidden(), true, 'no switch unless previewStudent');
    assert.deepEqual(page.errors, []);
  });

  test('saves only the lengths that changed', async () => {
    const page = await bookingPage();
    await page.locator('input[name="mock"]').fill('45');
    await page.getByRole('button', { name: 'Save lengths' }).click();
    await page.waitForFunction(() => window.calls.length === 3);
    assert.deepEqual(await calls(page), [['saveMinutes', 'mock', 45], ['notify', 'Session lengths saved.'], ['load', 'admin']]);
  });

  test('sees why lengths could not be saved', async () => {
    const page = await bookingPage();
    await page.evaluate(() => { window.site.refuse = 'Too long.'; });
    await page.locator('input[name="mock"]').fill('45');
    await page.getByRole('button', { name: 'Save lengths' }).click();
    await page.locator('.ui-status', { hasText: 'Too long.' }).waitFor();
  });

  test('confirms or declines a waiting request from the list, which also goes to its day', async () => {
    const page = await bookingPage({ view: 'day' });
    await page.locator('.bk-item', { hasText: 'Ravi' }).click();
    assert.equal(await page.locator('.cal-title').textContent(), 'Friday, 19 June 2026');
    assert.equal(await dialogOf(page).locator('.ui-dialog-title').textContent(), 'Mentorship · pending');
    assert.deepEqual(await details(page), ['Fri 19 Jun, 14:30 – 15:00', 'Ravi', 'ravi@example.com', 'Graphs']);
    assert.deepEqual(await texts(page, '.ui-dialog-actions button'), ['Close', 'Decline', 'Confirm']);
    await press(page, 'Confirm');
    await dialogOf(page).waitFor({ state: 'detached' });
    assert.deepEqual(await calls(page), [['decide', 'late', 'confirmed'], ['notify', 'Booking confirmed.'], ['load', 'admin']]);
    await page.locator('.bk-item', { hasText: 'Tanvi' }).click();
    await press(page, 'Decline');
    await dialogOf(page).waitFor({ state: 'detached' });
    assert.deepEqual((await calls(page)).slice(3, 5), [['decide', 'early', 'declined'], ['notify', 'Request declined.']]);
  });

  test('cancels a confirmed booking', async () => {
    const page = await bookingPage();
    await event(page, 'r:booked').click();
    assert.deepEqual(await texts(page, '.ui-dialog-actions button'), ['Close', 'Cancel booking']);
    await press(page, 'Cancel booking');
    await dialogOf(page).waitFor({ state: 'detached' });
    assert.deepEqual((await calls(page)).slice(0, 2), [['decide', 'booked', 'declined'], ['notify', 'Booking cancelled.']]);
  });

  test('deletes a block: every week of a weekly one, or the one-off', async () => {
    const page = await bookingPage();
    await event(page, 'a:weekly').click({ position: { x: 5, y: 5 } });
    assert.deepEqual(await details(page), ['Thu 18 Jun, 10:00 – 11:00', 'Every Thursday until 2026-07-30']);
    await press(page, 'Delete every week');
    await dialogOf(page).waitFor({ state: 'detached' });
    assert.deepEqual(await calls(page), [['deleteAvailability', 'weekly'], ['notify', 'Availability deleted.'], ['load', 'admin']]);
    await event(page, 'a:once').click({ position: { x: 5, y: 5 } });
    assert.deepEqual(await details(page), ['Fri 19 Jun, 14:00 – 15:00', 'No']);
    assert.deepEqual(await texts(page, '.ui-dialog-actions button'), ['Close', 'Delete']);
  });

  test('stays in the dialog with the reason when the site refuses', async () => {
    const page = await bookingPage();
    await page.evaluate(() => { window.site.refuse = 'Already gone.'; });
    await event(page, 'a:once').click({ position: { x: 5, y: 5 } });
    await press(page, 'Delete');
    await dialogOf(page).locator('.ui-dialog-error:not([hidden])').waitFor();
    assert.equal(await refusal(page), 'Already gone.');
    assert.equal(await calls(page).then((all) => all.length), 1);
  });
});

describe('new availability', () => {
  const field = (page, name) => dialogOf(page).locator(`input[name="${name}"]`);
  async function blank(options) {
    const page = await bookingPage(options);
    await page.locator('.bk-new').click();
    return page;
  }

  test('from the button: today, 10 to 11, once', async () => {
    const page = await blank();
    assert.deepEqual([await field(page, 'day').inputValue(), await field(page, 'from').inputValue(), await field(page, 'to').inputValue()], ['2026-06-17', '10:00', '11:00']);
    assert.equal(await field(page, 'until').isHidden(), true);
    await press(page, 'Add');
    await dialogOf(page).waitFor({ state: 'detached' });
    assert.deepEqual(await calls(page), [
      ['addAvailability', { start: ist(17, '10:00'), end: ist(17, '11:00'), repeatWeekly: false, until: null }],
      ['notify', 'Availability added.'], ['load', 'admin'],
    ]);
  });

  test('from a drag: that span, and until midnight when it ends there', async () => {
    const page = await bookingPage();
    const column = page.locator('.cal-col[data-day="2026-06-20"]');
    await column.evaluate((el) => el.closest('.cal-scroll').scrollTo(0, 99999));
    const box = await column.boundingBox();
    await page.mouse.move(box.x + 20, box.y + (box.height / 24) * 23 + 1);
    await page.mouse.down();
    await page.mouse.move(box.x + 20, box.y + (box.height / 24) * 23.6, { steps: 2 });
    await page.mouse.up();
    assert.deepEqual([await field(page, 'day').inputValue(), await field(page, 'from').inputValue()], ['2026-06-20', '23:00']);
    await field(page, 'to').fill('00:00');
    await press(page, 'Add');
    await dialogOf(page).waitFor({ state: 'detached' });
    assert.deepEqual((await calls(page))[0][1], { start: ist(20, '23:00'), end: ist(21, '00:00'), repeatWeekly: false, until: null });
  });

  test('every week, with and without a last day', async () => {
    const page = await blank();
    await field(page, 'repeat').check();
    await field(page, 'until').fill('2026-08-01');
    await press(page, 'Add');
    await dialogOf(page).waitFor({ state: 'detached' });
    assert.deepEqual((await calls(page))[0][1], { start: ist(17, '10:00'), end: ist(17, '11:00'), repeatWeekly: true, until: '2026-08-01' });
    await page.locator('.bk-new').click();
    await field(page, 'repeat').check();
    await field(page, 'until').fill('2026-08-01');
    await field(page, 'repeat').uncheck();
    await press(page, 'Add');
    await dialogOf(page).waitFor({ state: 'detached' });
    assert.equal((await calls(page))[3][1].until, null, 'a last day counts only for a weekly block');
  });

  test('its messages: a missing time, an end before the start, a last day before the first', async () => {
    const page = await blank();
    const refused = async (message) => {
      await press(page, 'Add');
      await dialogOf(page).locator('.ui-dialog-error', { hasText: message }).waitFor();
    };
    await field(page, 'from').fill('');
    await refused('Fill in the day and both times.');
    await field(page, 'from').fill('12:00');
    await field(page, 'to').fill('');
    await refused('Fill in the day and both times.');
    await field(page, 'to').fill('11:00');
    await refused('The end time must be after the start time.');
    await field(page, 'to').fill('13:00');
    await field(page, 'repeat').check();
    await field(page, 'until').fill('2026-06-01');
    await refused('"Until" must be on or after the day.');
    assert.deepEqual(await calls(page), []);
  });
});

describe('a student', () => {
  const student = (options) => bookingPage({ mode: 'student', ...options });

  test('sees the open slots of the chosen kind and only their own requests', async () => {
    const page = await student();
    assert.deepEqual(await eventTexts(page), [
      ['confirmed', 'Booked: Mentorship', ''], ['confirmed', 'Booked: Mentorship', ''],
      ['open', 'Open', 'Mentorship'], ['open', 'Open', 'Mentorship'],
    ]);
    assert.deepEqual(await texts(page, '.bk-kind'), ['Mentorship30 min'], 'a kind with no length yet is not offered');
    assert.deepEqual(await texts(page, '.bk-panel-title'), ['Book a session', 'Your requests']);
    assert.deepEqual(await texts(page, '.bk-item'), ['Thu 18 Jun, 10:00 – 10:30Mentorship · Minaconfirmed']);
    assert.equal(await page.locator('.bk-new').isHidden(), true);
  });

  test('requests a slot with a note', async () => {
    const page = await student();
    await event(page, 's:').last().click();
    assert.equal(await dialogOf(page).locator('.ui-dialog-title').textContent(), 'Request Mentorship');
    assert.deepEqual(await details(page), ['Fri 19 Jun, 14:00 – 14:30', '30 min']);
    assert.equal(await dialogOf(page).locator('textarea').getAttribute('maxlength'), '500');
    await dialogOf(page).locator('textarea').fill('  Trees  ');
    await press(page, 'Send request');
    await dialogOf(page).waitFor({ state: 'detached' });
    assert.deepEqual(await calls(page), [
      ['request', { kind: 'mentor', start: ist(19, '14:00'), end: ist(19, '14:30'), note: 'Trees' }],
      ['notify', "Request sent. You'll see it here once it's confirmed."], ['load', 'student'],
    ]);
  });

  test('changes the kind, and the slots follow its length', async () => {
    const kinds = [{ id: 'mentor', name: 'Mentorship', minutes: 30 }, { id: 'mock', name: 'Mock interview', minutes: 60 }];
    const page = await student({ data: { ...DATA, kinds, requests: [] } });
    assert.equal(await event(page, 's:').count(), 4);
    await page.locator('.bk-kind', { hasText: 'Mock interview' }).click();
    assert.equal(await event(page, 's:').count(), 2);
    assert.equal(await page.locator('.bk-kind input:checked').getAttribute('value'), 'mock');
  });

  test('can only look at a request of theirs, and is told when nothing is bookable', async () => {
    const page = await student();
    await page.locator('.bk-item').click();
    assert.deepEqual(await texts(page, '.ui-dialog-actions button'), ['Close']);
    const none = await student({ data: { kinds: [{ id: 'mock', name: 'Mock', minutes: null }], availability: [], requests: [] } });
    assert.deepEqual(await texts(none, '.bk-empty'), ["Booking isn't open yet.", 'None yet.']);
  });

  test('dragging on the grid does nothing', async () => {
    const page = await student();
    const box = await page.locator('.cal-col[data-day="2026-06-20"]').boundingBox();
    await page.mouse.click(box.x + 20, box.y + (box.height / 24) * 11);
    assert.equal(await dialogOf(page).count(), 0);
  });
});

test('the admin previews the student view, which loads that mode\'s data', async () => {
  const page = await bookingPage({ previewStudent: true });
  assert.deepEqual(await texts(page, '.bk-mode button'), ['My view', 'Student view']);
  await page.getByRole('button', { name: 'Student view' }).click();
  await page.locator('.cal-event[data-tone="open"]').first().waitFor();
  assert.deepEqual(await calls(page), [['load', 'student']]);
  assert.equal(await page.locator('.bk').getAttribute('data-mode'), 'student');
  assert.equal(await page.evaluate(() => window.booking.mode()), 'student');
  assert.equal(await page.getByRole('button', { name: 'Student view' }).getAttribute('aria-pressed'), 'true');
});

test('only the newest load counts: a late answer or failure of an older one, in the mode just left, is dropped', async () => {
  /** Loads the admin's data, then the student's twice; answers them in `order` and tells what is shown. */
  async function shownAfter(order) {
    const page = await open({ now: NOW });
    return page.evaluate(async (order) => {
      const { createBookingCalendar } = await import('/packages/site-ui/dist/index.js');
      const loads = [];
      const booking = createBookingCalendar(document.getElementById('host'), {
        timeZone: 'Asia/Kolkata', mode: 'admin', load: () => new Promise((resolve, reject) => { loads.push({ resolve, reject }); }),
      });
      booking.setMode('student');
      void booking.reload();
      for (const { load, fails } of order) {
        if (fails) loads[load].reject(new Error('Too late.'));
        else loads[load].resolve({ kinds: [{ id: 'k', name: `load ${load}`, minutes: 30 }], availability: [], requests: [] });
        await new Promise((done) => { setTimeout(done, 0); });
      }
      return [document.querySelector('.bk-kind span')?.textContent, document.querySelector('.ui-status').textContent];
    }, order);
  }
  assert.deepEqual(await shownAfter([{ load: 0 }, { load: 1 }, { load: 2 }]), ['load 2', '']);
  assert.deepEqual(await shownAfter([{ load: 2 }, { load: 1 }, { load: 0 }]), ['load 2', '']);
  assert.deepEqual(await shownAfter([{ load: 2 }, { load: 0, fails: true }]), ['load 2', '']);
});

test('a failed load says why, and a later one that works clears it', async () => {
  const page = await bookingPage({ loadFails: true });
  await page.locator('.ui-status', { hasText: 'The server is away.' }).waitFor();
  assert.equal(await page.locator('.bk-panel').count(), 0);
  await page.evaluate(() => { window.site.loadFails = false; return window.booking.reload(); });
  assert.equal(await page.locator('.ui-status').isHidden(), true);
  assert.equal(await page.locator('.bk-panel').count(), 3);
});

test('an action the site left out says so in its dialog', async () => {
  const page = await bookingPage({ without: ['addAvailability', 'deleteAvailability', 'decide', 'request'] });
  const refused = async (button) => {
    await press(page, button);
    await dialogOf(page).locator('.ui-dialog-error:not([hidden])').waitFor();
    const message = await refusal(page);
    await page.keyboard.press('Escape');
    await dialogOf(page).waitFor({ state: 'detached' });
    return message;
  };
  await page.locator('.bk-new').click();
  assert.equal(await refused('Add'), 'Adding availability is not available here.');
  await event(page, 'a:once').click({ position: { x: 5, y: 5 } });
  assert.equal(await refused('Delete'), 'This action is not available here.');
  await event(page, 'r:booked').click();
  assert.equal(await refused('Cancel booking'), 'This action is not available here.');
  await page.evaluate(() => window.booking.setMode('student'));
  await event(page, 's:').last().click();
  assert.equal(await refused('Send request'), 'This action is not available here.');
});

test('destroy removes it', async () => {
  const page = await bookingPage();
  await page.evaluate(() => window.booking.destroy());
  assert.equal(await page.locator('.cal').count(), 0);
});
