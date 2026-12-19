// The webcam's state change (src/webcam.ts) in Node: off on load, W turns it on and off, M and Z
// only while it is on, and it comes back as a box. (The camera box itself needs a browser: the
// sites' browser tests of the lab.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webcamStep, WEBCAM_OFF, WEBCAM_SHORTCUTS } from '../dist/index.js';

const run = (...actions) => actions.reduce(webcamStep, WEBCAM_OFF);

test('the webcam is off when the page loads, at its standard size', () => {
  assert.deepEqual(WEBCAM_OFF, { on: false, mini: false, full: false });
});

test('W turns the webcam on and off again', () => {
  assert.deepEqual(run('toggle'), { on: true, mini: false, full: false });
  assert.deepEqual(run('toggle', 'toggle'), WEBCAM_OFF);
});

test('minimise and full screen do nothing while the webcam is off', () => {
  assert.deepEqual(run('size'), WEBCAM_OFF);
  assert.deepEqual(run('full'), WEBCAM_OFF);
});

test('M switches between minimised and standard size', () => {
  assert.equal(run('toggle', 'size').mini, true);
  assert.equal(run('toggle', 'size', 'size').mini, false);
});

test('Z goes full screen and back to the size the box had', () => {
  assert.deepEqual(run('toggle', 'size', 'full'), { on: true, mini: true, full: true });
  assert.deepEqual(run('toggle', 'size', 'full', 'full'), { on: true, mini: true, full: false });
});

test('M from full screen leaves it for the other box size', () => {
  assert.deepEqual(run('toggle', 'full', 'size'), { on: true, mini: true, full: false });
});

test('turned off from full screen, the webcam comes back as a box of the same size', () => {
  assert.deepEqual(run('toggle', 'size', 'full', 'toggle', 'toggle'), { on: true, mini: true, full: false });
});

test('a camera that ends by itself turns the webcam off', () => {
  assert.deepEqual(run('toggle', 'full', 'off'), { on: false, mini: false, full: false });
});

test('the shortcuts list names W, M and Z', () => {
  assert.deepEqual(WEBCAM_SHORTCUTS.map((s) => s.keys[0]), ['W', 'M', 'Z']);
});
