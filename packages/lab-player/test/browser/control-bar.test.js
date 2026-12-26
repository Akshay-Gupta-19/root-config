// The control bar in a real browser: playback buttons, scrubber and speed (src/controls.ts), the theme
// dropdown (src/themes.ts), the "?" window (src/shortcuts.ts) and the step log's button (src/step-log.ts).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser, texts } from '../../../../test/browser/harness.js';
import { FRAMES, SPEED, entered, labPages, press, tool } from './lab-page.js';

const open = labPages(await startBrowser());
const action = (page, name) => page.locator(`[data-action="${name}"]`);
const step = (page) => page.locator('.vz-counter').textContent();
const disabled = (page) => page.locator('[data-action]').evaluateAll((els) => els.filter((el) => el.disabled).map((el) => el.dataset.action));

describe('playback', () => {
  test('the buttons step through the run and stop at its ends', async () => {
    const page = await open();
    assert.deepEqual([await step(page), await disabled(page)], ['Step 1 / 4', ['reset', 'prev']]);
    await action(page, 'next').click();
    await action(page, 'next').click();
    await action(page, 'prev').click();
    assert.deepEqual([await step(page), await disabled(page)], ['Step 2 / 4', []]);
    await action(page, 'end').click();
    assert.deepEqual([await step(page), await disabled(page)], ['Step 4 / 4', ['next', 'end']]);
    await action(page, 'reset').click();
    assert.equal(await step(page), 'Step 1 / 4');
  });

  test('play becomes pause, runs to the end and becomes play again', async () => {
    const page = await open({ interval: 60 });
    const play = action(page, 'toggle');
    assert.deepEqual([await play.getAttribute('aria-label'), await play.getAttribute('title')], ['Play (Space)', 'Play (Space)']);
    await play.click();
    await page.waitForFunction(() => document.querySelector('.vz-counter').textContent === 'Step 4 / 4');
    await page.waitForFunction(() => document.querySelector('[data-action="toggle"]').title === 'Play (Space)');
    await page.evaluate(() => window.viz.player.play());
    assert.equal(await play.getAttribute('aria-label'), 'Pause (Space)');
  });

  test('a run of one step has nothing to play', async () => {
    const page = await open({ frames: FRAMES.slice(0, 1) });
    assert.deepEqual(await disabled(page), ['reset', 'prev', 'toggle', 'next', 'end']);
    assert.equal(await page.locator('.vz-scrub').evaluate((el) => el.style.getPropertyValue('--progress')), '100%');
  });

  test('the scrubber jumps and shows how far the run is', async () => {
    const page = await open();
    const scrubber = page.locator('.vz-scrub');
    assert.deepEqual([await scrubber.getAttribute('max'), await scrubber.evaluate((el) => el.style.getPropertyValue('--progress'))], ['3', '0%']);
    await scrubber.fill('3');
    assert.deepEqual([await step(page), await scrubber.evaluate((el) => el.style.getPropertyValue('--progress'))], ['Step 4 / 4', '100%']);
  });

  test('the speed goes from half to three times, and follows one set elsewhere', async () => {
    const page = await open();
    assert.deepEqual(await texts(page, `${SPEED} option`), ['0.5×', '0.75×', '1×', '1.5×', '2×', '3×']);
    await page.locator(SPEED).selectOption('2');
    assert.equal(await page.evaluate(() => window.viz.player.speed), 2);
    await page.evaluate(() => window.viz.player.setSpeed(0.5));
    assert.equal(await page.locator(SPEED).inputValue(), '0.5');
  });
});

test('a theme colours every box on the page and is kept for the next one; the default needs no mark', async () => {
  const page = await open();
  await page.evaluate(async () => {
    const { createVisualizer } = await import('/packages/lab-player/dist/index.js');
    const second = document.body.appendChild(document.createElement('div'));
    createVisualizer(second, {});
  });
  const themes = () => page.locator('.vz').evaluateAll((els) => els.map((el) => el.dataset.theme ?? null));
  const picker = page.locator('.vz-theme').first();
  assert.deepEqual([await themes(), await picker.inputValue()], [[null, null], 'midnight']);
  await picker.selectOption('paper');
  assert.deepEqual([await themes(), await page.locator('.vz-theme').nth(1).inputValue()], [['paper', 'paper'], 'paper']);
  assert.equal(await page.evaluate(() => localStorage.getItem('vz-theme')), 'paper');
  await picker.selectOption('midnight');
  assert.deepEqual(await themes(), [null, null]);
});

describe('the "?" window', () => {
  const dialog = (page) => page.locator('dialog.vz-keys');
  const isOpen = (page) => dialog(page).evaluate((el) => el.open);

  test('opens with ? or its button, and closes with ?, Esc, × or a click outside', async () => {
    const page = await open();
    const closers = [
      () => page.keyboard.press('?'),
      () => page.keyboard.press('Escape'),
      () => page.locator('.vz-keys-close').click(),
      () => page.mouse.click(5, 5),
    ];
    for (const close of closers) {
      await press(page, '?');
      assert.equal(await isOpen(page), true);
      await close();
      assert.equal(await isOpen(page), false);
    }
    await tool(page, 'shortcuts').click();
    assert.equal(await page.evaluate(() => document.activeElement.className), 'vz-keys-close');
    await page.locator('.vz-keys-card h2').click();
    assert.equal(await isOpen(page), true, 'a click on the card keeps it');
  });

  test('keeps every other key to itself while it is open', async () => {
    const page = await open();
    await press(page, '?');
    for (const key of ['ArrowRight', 'f', 'h']) await page.keyboard.press(key);
    assert.deepEqual([await step(page), await page.locator('.vz.is-fullscreen').count(), await page.locator('.vz-side').isVisible()], ['Step 1 / 4', 0, true]);
  });

  test('stays closed for a ? typed in a field or pressed with Ctrl', async () => {
    const page = await open();
    await page.locator(SPEED).focus();
    await page.keyboard.press('?');
    await press(page, 'Control+?');
    assert.equal(await isOpen(page), false);
  });

  test('shows in fullscreen too', async () => {
    const page = await open();
    await press(page, 'f');
    await entered(page, 'is-fullscreen');
    await press(page, '?');
    assert.equal(await page.locator('.vz-keys-card').isVisible(), true);
  });
});

describe('the step log\'s button', () => {
  const button = (page) => tool(page, 'step-log');

  test('starts and stops a log, counting its steps, and leaves the keys working after a click', async () => {
    const page = await open({ withLog: true });
    assert.deepEqual([await button(page).getAttribute('title'), await button(page).getAttribute('aria-pressed')], ['Step log: note when each step is on screen', 'false']);
    await button(page).click();
    assert.deepEqual([await button(page).getAttribute('aria-label'), await button(page).getAttribute('aria-pressed'), await texts(page, '.vz-log-count')], ['Stop the step log', 'true', ['1']]);
    await page.keyboard.press('ArrowRight');
    assert.deepEqual([await step(page), await texts(page, '.vz-log-count')], ['Step 2 / 4', ['2']]);
    await button(page).click();
    assert.deepEqual(await texts(page, '.vz-log-count'), ['']);
    assert.equal(await page.evaluate(() => window.logs.length), 1);
  });

  test('leaving the page ends a running log, so it still reaches the site', async () => {
    const page = await open({ withLog: true });
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    assert.equal(await page.evaluate(() => window.logs.length), 0, 'none was running');
    await button(page).click();
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    assert.equal(await page.evaluate(() => window.logs.length), 1);
    assert.equal(await button(page).getAttribute('aria-pressed'), 'false');
  });
});
