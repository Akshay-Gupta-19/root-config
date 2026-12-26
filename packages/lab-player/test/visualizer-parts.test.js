// The visualizer's parts that need no browser: the keys its "?" list names (src/shortcut-list.ts)
// and the steps it measures to fit the screen (src/fit-stage.ts).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { stepsToMeasure } from '../dist/fit-stage.js';
import { listShortcuts } from '../dist/shortcut-list.js';

const NOTHING = { side: false, codeToggle: false, inputs: false, question: false, webcam: false, prompter: false, mac: false };
const viewKeys = (inUse) => listShortcuts({ ...NOTHING, ...inUse })[1].keys.map(({ keys }) => keys.join('+'));

describe('the "?" list', () => {
  test('names a key only when there is something for it to work on', () => {
    assert.deepEqual(viewKeys({}), ['F', 'V', 'Ctrl+←', 'Ctrl+→', 'Esc', '?']);
    assert.deepEqual(viewKeys({ side: true, codeToggle: true, inputs: true, question: true }), ['F', 'V', 'C', 'B', 'H', 'I', 'Q', 'Ctrl+←', 'Ctrl+→', 'Esc', '?']);
    assert.ok(!viewKeys({ side: true }).includes('H'), 'no H where the code cannot be hidden');
  });

  test('has the webcam\'s and the teleprompter\'s keys while they are on', () => {
    const filled = (inUse) => listShortcuts({ ...NOTHING, ...inUse }).filter(({ keys }) => keys.length).map(({ title }) => title);
    assert.deepEqual(filled({}), ['Playback', 'View']);
    assert.deepEqual(filled({ webcam: true, prompter: true }), ['Playback', 'View', 'Webcam', 'Teleprompter']);
  });

  test('tells a Mac about Option, where Ctrl with an arrow changes desktops', () => {
    const labels = (mac) => listShortcuts({ ...NOTHING, mac })[1].keys.map(({ label }) => label).filter((label) => label.startsWith('Scroll'));
    assert.deepEqual(labels(true), ['Scroll left when something is cut off (or ⌥ Option ←)', 'Scroll right when something is cut off (or ⌥ Option →)']);
    assert.ok(!labels(false).join('').includes('Option'));
  });
});

test('a short run is measured on every step, a long one on an even spread, always with the last step', () => {
  assert.deepEqual(stepsToMeasure(1), [0]);
  assert.deepEqual(stepsToMeasure(4), [0, 1, 2, 3]);
  const long = stepsToMeasure(200);
  assert.deepEqual([long.length, long[1], long.at(-1)], [68, 3, 199]);
  assert.equal(new Set(long).size, long.length, 'no step twice');
});
