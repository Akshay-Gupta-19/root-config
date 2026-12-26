// The webcam (src/webcam.ts) in a real browser with Chromium's fake camera: on and off, its sizes, the
// room it takes, a camera that is refused or taken away.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser } from '../../../../test/browser/harness.js';
import { entered, labPages, press, shows, tool } from './lab-page.js';

const open = labPages(await startBrowser());
const REFUSED = 'navigator.mediaDevices.getUserMedia = async () => { throw new Error("refused"); };';
const NO_CAMERA = 'Object.defineProperty(navigator, "mediaDevices", { value: undefined });';
/** A camera the browser asks about until the test calls `window.allow()`. */
const ASKING = `navigator.mediaDevices.getUserMedia = () => new Promise((resolve) => {
  window.allow = () => {
    window.track = document.createElement('canvas').captureStream().getTracks()[0];
    resolve(new MediaStream([window.track]));
    return new Promise((done) => { setTimeout(done, 0); });
  };
});`;
const label = (page, name) => tool(page, name).getAttribute('aria-label');
const tracks = (page) => page.evaluate(() => document.querySelector('.vz-cam video').srcObject?.getTracks().map((track) => track.readyState) ?? null);
const boxWidth = (page) => page.locator('.vz-cam').evaluate((el) => el.getBoundingClientRect().width);

test('it is off on load: one button, no camera asked for', async () => {
  const page = await open();
  assert.deepEqual([await label(page, 'camera'), await shows(page, '.vz-cam'), await tracks(page)], ['Webcam (W)', false, null]);
  assert.deepEqual([await tool(page, 'camera-size').isHidden(), await tool(page, 'camera-full').isHidden()], [true, true]);
  await press(page, 'm', 'z');
  assert.equal(await shows(page, '.vz-cam'), false);
});

test('W turns it on, muted, and off again, letting the camera go', async () => {
  const page = await open();
  await press(page, 'w');
  await entered(page, 'has-cam');
  assert.deepEqual([await label(page, 'camera'), await tool(page, 'camera').getAttribute('aria-pressed')], ['Turn webcam off (W)', 'true']);
  assert.deepEqual(await tracks(page), ['live'], 'video only, no microphone');
  assert.equal(await page.locator('.vz-cam video').evaluate((el) => el.muted), true);
  const track = await page.evaluateHandle(() => document.querySelector('.vz-cam video').srcObject.getTracks()[0]);
  await tool(page, 'camera').click();
  assert.equal(await shows(page, '.vz-cam'), false);
  assert.deepEqual([await track.evaluate((t) => t.readyState), await tracks(page)], ['ended', null]);
});

test('M makes the box small and back, and it keeps its size when turned off and on', async () => {
  const page = await open();
  await press(page, 'w');
  await entered(page, 'has-cam');
  const standard = await boxWidth(page);
  await press(page, 'm');
  assert.ok((await boxWidth(page)) < standard);
  assert.equal(await label(page, 'camera-size'), 'Standard-size webcam (M)');
  await press(page, 'w', 'w');
  await entered(page, 'has-cam');
  assert.equal(await page.locator('.vz.is-cam-mini').count(), 1);
});

test('Z fills the screen with a button back, which leaves the keys working', async () => {
  const page = await open();
  await press(page, 'w');
  await entered(page, 'has-cam');
  await press(page, 'z');
  await entered(page, 'is-cam-full');
  assert.equal(await label(page, 'camera-full'), 'Exit full-screen webcam (Z)');
  await tool(page, 'camera-full-exit').click();
  assert.equal(await page.locator('.vz.is-cam-full').count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.tool), 'camera-full');
  await press(page, 'z', 'm');
  assert.deepEqual([await page.locator('.vz.is-cam-full').count(), await page.locator('.vz.is-cam-mini').count()], [0, 1], 'M from full screen is the other box');
});

test('a refused camera says so for six seconds and stays off', async () => {
  const page = await open({ before: REFUSED });
  await tool(page, 'camera').click();
  const message = page.locator('.vz-cam-message');
  await message.filter({ hasText: 'Camera not available: allow it in the address bar' }).waitFor();
  assert.equal(await page.locator('.vz.has-cam').count(), 0);
  await page.waitForFunction(() => document.querySelector('.vz-cam-message').textContent === '', undefined, { timeout: 7000 });
});

test('W pressed again while the browser asks means no: a camera allowed after that is let go at once', async () => {
  const page = await open({ before: ASKING });
  const allowed = async () => {
    await page.evaluate(() => window.allow());
    return [await page.locator('.vz.has-cam').count(), await page.evaluate(() => window.track.readyState)];
  };
  await press(page, 'w', 'w');
  assert.deepEqual(await allowed(), [0, 'ended']);
  await press(page, 'w');
  assert.deepEqual(await allowed(), [1, 'live'], 'it can be turned on afterwards');
  await press(page, 'w', 'w', 'w', 'w');
  assert.deepEqual(await allowed(), [1, 'live'], 'off, then on, off and on again while it asks');
});

test('a camera taken away by the browser turns it off', async () => {
  const page = await open();
  await press(page, 'w');
  await entered(page, 'has-cam');
  await page.evaluate(() => document.querySelector('.vz-cam video').srcObject.getTracks()[0].dispatchEvent(new Event('ended')));
  assert.equal(await page.locator('.vz.has-cam').count(), 0);
});

test('without a camera API there is no button and W does nothing', async () => {
  const page = await open({ before: NO_CAMERA });
  assert.equal(await tool(page, 'camera').isVisible(), false);
  await press(page, 'w');
  assert.deepEqual([await page.locator('.vz.has-cam').count(), await page.locator('.vz-cam-message').textContent(), page.errors], [0, '', []]);
});

test('in fullscreen the drawing is fitted again each time the camera comes, changes or goes', async () => {
  const page = await open();
  await press(page, 'f');
  await entered(page, 'is-fullscreen');
  await page.waitForFunction(() => window.drawn.some(({ index }) => index === 3), undefined);
  for (const key of ['w', 'm', 'w']) {
    await page.evaluate(() => { window.drawn.length = 0; });
    await press(page, key);
    await page.waitForFunction(() => window.drawn.some(({ index }) => index === 3), undefined);
  }
});

test('the box stays above the control bar, whatever its height', async () => {
  const page = await open();
  const height = () => page.evaluate(() => [document.querySelector('.vz').style.getPropertyValue('--vz-controls-h'), `${document.querySelector('.vz-controls').offsetHeight}px`]);
  await page.waitForFunction(() => document.querySelector('.vz').style.getPropertyValue('--vz-controls-h') !== '');
  const [set, real] = await height();
  assert.equal(set, real);
});
