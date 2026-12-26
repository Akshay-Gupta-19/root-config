// The fullscreen modes (src/view-toggles.ts) in a real browser: the four buttons and keys, changing
// from one mode to another, leaving, and the overlay where the browser has no fullscreen.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { settle, startBrowser } from '../../../../test/browser/harness.js';
import { entered, labPages, left, press, tool } from './lab-page.js';

const open = labPages(await startBrowser());
const MODES = [
  { key: 'f', button: 'fullscreen', classes: ['is-fullscreen'], off: 'Fullscreen (F)', on: 'Exit fullscreen (Esc)' },
  { key: 'v', button: 'recording', classes: ['is-fullscreen', 'is-recording'], off: 'Recording frame: 1080×1920 reel (V)', on: 'Exit recording frame (Esc)' },
  { key: 'c', button: 'code-fullscreen', classes: ['is-fullscreen', 'is-code-view'], off: 'Code fullscreen (C)', on: 'Exit code fullscreen (Esc)' },
  { key: 'b', button: 'code-recording', classes: ['is-fullscreen', 'is-recording', 'is-code-view'], off: 'Code in recording frame: 1080×1920 reel (B)', on: 'Exit code recording frame (Esc)' },
];
const NO_FULLSCREEN = 'Element.prototype.requestFullscreen = undefined;';
const REFUSED = 'Element.prototype.requestFullscreen = async () => { throw new Error("refused"); };';

const classes = (page) => page.locator('.vz').evaluate((el) => [...el.classList].filter((name) => /^is-(fullscreen|recording|code-view|pseudo)/.test(name)).sort());
const state = (page, button) => tool(page, button).evaluate((el) => [el.title, el.getAttribute('aria-label'), el.getAttribute('aria-pressed')]);

for (const { key, button, classes: wanted, off, on } of MODES) {
  test(`${key.toUpperCase()} and its button open "${off}" and leave it again`, async () => {
    const page = await open();
    assert.deepEqual(await state(page, button), [off, off, 'false']);
    await press(page, key);
    await entered(page, 'is-fullscreen');
    assert.deepEqual(await classes(page), [...wanted].sort());
    assert.deepEqual(await state(page, button), [on, on, 'true']);
    assert.equal(await page.evaluate(() => document.fullscreenElement?.classList.contains('vz') && document.activeElement === document.fullscreenElement), true);
    await press(page, key.toUpperCase());
    await left(page, 'is-fullscreen');
    assert.deepEqual([await classes(page), await state(page, button)], [[], [off, off, 'false']]);
  });
}

test('a button does the same as its key', async () => {
  const page = await open();
  await tool(page, 'code-fullscreen').click();
  await entered(page, 'is-code-view');
  await page.waitForFunction(() => document.activeElement.classList.contains('vz'), undefined); // so the box's keys work
  await tool(page, 'code-fullscreen').click();
  await left(page, 'is-fullscreen');
  assert.equal(await page.evaluate(() => document.fullscreenElement), null);
});

test('from one mode to another it stays fullscreen, with one button pressed', async () => {
  const page = await open();
  await press(page, 'f');
  await entered(page, 'is-fullscreen');
  await press(page, 'b');
  await entered(page, 'is-code-view');
  const pressed = [];
  for (const { button } of MODES) if ((await state(page, button))[2] === 'true') pressed.push(button);
  assert.deepEqual(pressed, ['code-recording']);
});

test('C and B do nothing in a lab with no code and no variables, where they would show an empty screen', async () => {
  const page = await open({ code: '', showVars: false });
  await press(page, 'c', 'b');
  await settle(page);
  assert.deepEqual([await classes(page), await page.locator('.vz-stage').isVisible()], [[], true]);
  await press(page, 'f');
  await entered(page, 'is-fullscreen');
  await press(page, 'c');
  await settle(page);
  assert.deepEqual([await classes(page), await page.locator('.vz-stage').isVisible()], [['is-fullscreen'], true], 'nor from another mode');
  await page.evaluate(() => window.viz.load(window.viz.player.frames, { code: 'now();' }));
  await press(page, 'c');
  await entered(page, 'is-code-view');
});

test('leaving the browser\'s fullscreen leaves the mode', async () => {
  const page = await open();
  await press(page, 'v');
  await entered(page, 'is-recording');
  await page.evaluate(() => document.exitFullscreen());
  await left(page, 'is-recording');
  assert.deepEqual(await classes(page), []);
});

test('the keys do nothing with Ctrl or in a field', async () => {
  const page = await open();
  await press(page, 'Control+c', 'Control+f');
  await page.locator('.vz-code-size').focus();
  await page.keyboard.press('f');
  assert.deepEqual(await classes(page), []);
});

describe('without the browser\'s fullscreen', () => {
  for (const [name, before] of [['missing', NO_FULLSCREEN], ['refused', REFUSED]]) {
    test(`${name}: an overlay takes its place, the page behind stops scrolling, Esc leaves it`, async () => {
      const page = await open({ before });
      await press(page, 'v');
      await entered(page, 'is-pseudo-fullscreen');
      assert.deepEqual(await classes(page), ['is-fullscreen', 'is-pseudo-fullscreen', 'is-recording']);
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains('vz-lock-scroll')), true);
      await press(page, 'f');
      assert.deepEqual(await classes(page), ['is-fullscreen', 'is-pseudo-fullscreen']);
      await press(page, 'Escape');
      assert.deepEqual([await classes(page), await page.evaluate(() => document.documentElement.classList.contains('vz-lock-scroll'))], [[], false]);
    });
  }
});
