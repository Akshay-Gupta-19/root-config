// The teleprompter (src/prompter.ts) in a real browser: showing and hiding it, typing a step's
// points and finding them again, a step's own points, blocked storage, text that fits the band.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser, texts } from '../../../../test/browser/harness.js';
import { FRAMES, entered, labPages, mountLab, press, shows, tool } from './lab-page.js';

const open = labPages(await startBrowser());
const withPrompter = (options) => open({ prompter: true, ...options });
const points = (page) => texts(page, '.vz-prompter-points li');
const status = (page) => page.locator('.vz-prompter-status').textContent();
const input = (page) => page.locator('.vz-prompter-input');
const next = (page) => page.evaluate(() => window.viz.player.next());
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('vz-points:/') ?? 'null'));
const BLOCKED = 'Storage.prototype.setItem = () => { throw new Error("blocked"); }; Storage.prototype.getItem = () => { throw new Error("blocked"); };';

/** Types the points of the step on screen and finishes with Ctrl + Enter. */
async function write(page, text) {
  await press(page, 'e');
  await input(page).fill(text);
  await page.keyboard.press('Control+Enter');
}

describe('showing it', () => {
  test('it is off until T or its button, and the choice is kept for the next page', async () => {
    const page = await withPrompter();
    const button = tool(page, 'prompter');
    assert.equal(await shows(page, '.vz-prompter'), false);
    assert.equal(await button.getAttribute('title'), 'Teleprompter: your points (T)');
    await press(page, 't');
    assert.equal(await shows(page, '.vz-prompter'), true);
    assert.deepEqual([await button.getAttribute('aria-pressed'), await button.getAttribute('aria-label')], ['true', 'Hide the teleprompter (T)']);
    await page.reload();
    await mountLab(page, { prompter: true });
    assert.equal(await shows(page, '.vz-prompter'), true);
    await button.click();
    assert.equal(await shows(page, '.vz-prompter'), false);
    assert.equal(await page.evaluate(() => localStorage.getItem('vz-prompter')), 'off');
  });

  test('a page made to be presented opens with it, and remembers hiding it apart', async () => {
    const page = await withPrompter({ prompter: { open: true } });
    assert.equal(await shows(page, '.vz-prompter'), true);
    await press(page, 't');
    assert.deepEqual(await page.evaluate(() => [localStorage.getItem('vz-prompter'), localStorage.getItem('vz-prompter-open')]), [null, 'off']);
  });

  test('it never shows in the recording frame, where its keys do nothing', async () => {
    const page = await withPrompter({ prompter: { open: true } });
    await press(page, 'v');
    await entered(page, 'is-recording');
    assert.equal(await shows(page, '.vz-prompter'), false);
    await press(page, 'e', 't');
    assert.equal(await input(page).isVisible(), false);
    assert.equal(await page.evaluate(() => localStorage.getItem('vz-prompter-open')), null);
  });
});

describe('writing points', () => {
  test('E opens the text box and pauses the run; Ctrl + Enter closes it and gives the keys back', async () => {
    const page = await withPrompter();
    await page.evaluate(() => window.viz.player.play());
    await press(page, 'e');
    assert.equal(await page.evaluate(() => window.viz.player.playing), false);
    assert.equal(await input(page).inputValue(), '', 'the letter E is not typed');
    assert.equal(await page.evaluate(() => document.activeElement.className), 'vz-prompter-input');
    await page.evaluate(() => { window.heard = 0; document.addEventListener('keydown', () => { window.heard += 1; }); });
    await page.keyboard.type('- phone call\n\nwho is l?');
    assert.equal(await page.evaluate(() => window.heard), 0, 'nothing on the page hears the typing');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('.vz-note-step').textContent(), '1/4', 'typing never plays the run');
    await page.keyboard.press('Control+Enter');
    assert.deepEqual(await points(page), ['phone call', 'who is l?']);
    assert.equal(await page.evaluate(() => document.activeElement.classList.contains('vz')), true);
  });

  test('a click on the band opens it too, Esc or a click elsewhere closes it', async () => {
    const page = await withPrompter({ prompter: { open: true } });
    await page.locator('.vz-prompter').click();
    await page.keyboard.type('one');
    await page.keyboard.press('Escape');
    assert.deepEqual(await points(page), ['one']);
    await page.locator('.vz-prompter').click();
    await page.keyboard.type(' two');
    await page.locator('#n').click();
    assert.equal(await input(page).isVisible(), false);
    assert.deepEqual(await points(page), ['one two']);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'n', 'the click keeps the focus');
  });

  test('a press on the band beside the open text box keeps the typing going', async () => {
    const page = await withPrompter({ prompter: { open: true } });
    await page.locator('.vz-prompter').click();
    await input(page).evaluate((el) => { window.blurs = 0; el.addEventListener('blur', () => { window.blurs += 1; }); });
    const box = await page.locator('.vz-prompter').boundingBox();
    await page.mouse.click(box.x + 3, box.y + 3);
    assert.deepEqual(await page.evaluate(() => [document.activeElement.className, window.blurs]), ['vz-prompter-input', 0]);
  });

  test('another window taking the focus does not end the edit', async () => {
    const page = await withPrompter();
    await press(page, 'e');
    await input(page).evaluate((el) => el.dispatchEvent(new FocusEvent('blur')));
    assert.equal(await input(page).isVisible(), true);
  });

  test('points stay on their step, are saved while typing and come back after a reload', async () => {
    const page = await withPrompter();
    await write(page, 'first');
    await next(page);
    assert.deepEqual(await points(page), []);
    await press(page, 'e');
    await input(page).pressSequentially('sec');
    assert.deepEqual((await stored(page)).map(({ run, step, text }) => [run, step, text]), [['Adding', 0, 'first'], ['Adding', 1, 'sec']]);
    await next(page);
    assert.equal(await input(page).isVisible(), false, 'another step closes the text box');
    await page.reload();
    await mountLab(page, { prompter: true });
    assert.deepEqual(await points(page), ['first']);
    await next(page);
    assert.deepEqual(await points(page), ['sec']);
  });

  test('another run closes the text box and has points of its own', async () => {
    const page = await withPrompter();
    await press(page, 'e');
    await input(page).fill('mine');
    await page.evaluate((frames) => window.viz.load(frames, { title: 'Other' }), FRAMES);
    assert.deepEqual([await points(page), await input(page).isVisible()], [[], false]);
    await page.evaluate((frames) => window.viz.load(frames, { title: 'Shown', run: 'Adding' }), FRAMES);
    assert.deepEqual(await points(page), ['mine'], 'a run\'s name counts, not its title');
  });

  test('points of a step whose note changed say so, until they are opened again', async () => {
    const page = await withPrompter();
    await write(page, 'about a');
    const reworded = FRAMES.map((frame, i) => (i === 0 ? { ...frame, note: 'Begin' } : frame));
    await page.evaluate((frames) => window.viz.load(frames), reworded);
    assert.deepEqual([await points(page), await status(page)], [['about a'], 'This step changed: check']);
    assert.equal(await page.locator('.vz-prompter.is-moved').count(), 1);
    await press(page, 'e', 'Escape');
    assert.equal(await status(page), '');
  });

  test('when the browser cannot save them they last on the page, and it says so', async () => {
    const page = await withPrompter({ before: BLOCKED, prompter: { open: true } });
    await write(page, 'kept here');
    assert.equal(await status(page), "This browser can't save them: they last until you leave the page");
    await next(page);
    await write(page, 'and here');
    await page.evaluate(() => window.viz.player.prev());
    assert.deepEqual(await points(page), ['kept here']);
    assert.deepEqual(page.errors, []);
  });

  test('what another tab saved meanwhile is kept, and anything unreadable is ignored', async () => {
    const page = await withPrompter();
    await page.evaluate(() => localStorage.setItem('vz-points:/', JSON.stringify([{ run: 'Adding', note: 'Now b', nth: 0, step: 1, text: 'other tab' }, { run: 3 }, null])));
    await write(page, 'this tab');
    assert.deepEqual((await stored(page)).map(({ text }) => text), ['other tab', 'this tab']);
    await page.evaluate(() => localStorage.setItem('vz-points:/', '{broken'));
    await page.evaluate((frames) => window.viz.load(frames), FRAMES);
    assert.deepEqual(await points(page), []);
  });
});

describe('a step\'s own points', () => {
  const frames = FRAMES.map((frame, i) => (i === 0 ? { ...frame, prompt: ['Say it aloud', 'Two jobs'] } : frame));

  test('show until others are written, and again once those are cleared', async () => {
    const page = await withPrompter({ frames, prompter: { open: true } });
    assert.deepEqual(await points(page), ['Say it aloud', 'Two jobs']);
    await press(page, 'e');
    assert.equal(await input(page).inputValue(), 'Say it aloud\nTwo jobs');
    await page.keyboard.press('Escape');
    assert.deepEqual(await stored(page), [], 'the same points again save nothing');
    await write(page, 'mine');
    assert.deepEqual(await points(page), ['mine']);
    await write(page, '');
    assert.deepEqual(await points(page), ['Say it aloud', 'Two jobs']);
  });

  test('the hint shows only while no step of the run has points', async () => {
    const page = await withPrompter({ prompter: { open: true } });
    assert.equal(await shows(page, '.vz-prompter-hint'), true);
    await write(page, 'one');
    await next(page);
    assert.equal(await shows(page, '.vz-prompter-hint'), false);
    assert.equal(await shows(await withPrompter({ frames, prompter: { open: true } }), '.vz-prompter-hint'), false);
  });
});

test('the points are as large as the band allows, from 40px down to 14px', async () => {
  const page = await withPrompter({ prompter: { open: true } });
  const size = () => page.locator('.vz-prompter-points').evaluate((el) => Number.parseInt(el.style.fontSize, 10));
  await write(page, 'one');
  assert.equal(await size(), 40);
  await write(page, Array.from({ length: 9 }, (_, i) => `a longer point, number ${i}`).join('\n'));
  const shrunk = await size();
  const fitsAt = (px) => page.locator('.vz-prompter-points').evaluate((el, px) => {
    const was = el.style.fontSize;
    el.style.fontSize = `${px}px`;
    const fits = el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1;
    el.style.fontSize = was;
    return fits;
  }, px);
  assert.ok(shrunk < 40 && shrunk > 14, `${shrunk}px`);
  assert.deepEqual([await fitsAt(shrunk), await fitsAt(shrunk + 1)], [true, false], 'no larger size fits');
  await write(page, Array.from({ length: 80 }, (_, i) => `a longer point, number ${i}, that goes on`).join('\n'));
  assert.equal(await size(), 14);
});
