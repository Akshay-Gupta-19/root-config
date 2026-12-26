// The points of a run kept in the browser (src/run-points.ts, on src/storage.ts), in Node with a small
// fake of localStorage: what each step shows, saving, a second tab, and storage that refuses.
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { RunPoints } from '../dist/run-points.js';

const RUN = { run: 'Adding', notes: ['Start', 'Add', 'Done'], prompts: [['say it'], undefined, undefined] };
const kept = new Map();
const browser = { refuses: false };

beforeEach(() => {
  kept.clear();
  browser.refuses = false;
  const orRefuse = (act) => (...args) => {
    if (browser.refuses) throw new Error('blocked');
    return act(...args);
  };
  globalThis.localStorage = { getItem: orRefuse((key) => kept.get(key) ?? null), setItem: orRefuse((key, value) => kept.set(key, value)) };
});
afterEach(() => { delete globalThis.localStorage; });

function pointsOf(run = RUN) {
  const points = new RunPoints('points');
  points.load(run);
  return points;
}
const shown = (points) => [0, 1, 2].map((step) => points.textAt(step));

test('a step shows what was written for it, else its own points, else nothing', () => {
  const points = pointsOf();
  assert.deepEqual([shown(points), points.hasAny, points.hasSteps], [['say it', '', ''], true, true]);
  points.write(0, 'mine');
  points.write(1, 'two\nlines');
  assert.deepEqual(shown(points), ['mine', 'two\nlines', '']);
  assert.deepEqual(shown(pointsOf()), ['mine', 'two\nlines', ''], 'on the next page too');
});

test('a step\'s own points written again, or cleared, save nothing', () => {
  const points = pointsOf();
  points.write(0, 'say it');
  assert.equal(kept.get('points'), '[]');
  assert.equal(points.textAt(0), 'say it');
});

test('before a run is loaded, and in a run with no steps, there is nothing', () => {
  const points = new RunPoints('points');
  assert.deepEqual([points.hasSteps, points.hasAny, points.textAt(0), points.isMoved(0)], [false, false, '', false]);
});

test('points whose step was reworded are marked as moved until they are written again', () => {
  pointsOf().write(1, 'about adding');
  const points = pointsOf({ ...RUN, notes: ['Start', 'Add them', 'Done'] });
  assert.deepEqual([points.textAt(1), points.isMoved(1)], ['about adding', true]);
  points.write(1, points.textAt(1));
  assert.equal(points.isMoved(1), false);
});

test('writing keeps what another tab saved meanwhile, and drops what isn\'t points', () => {
  const points = pointsOf();
  pointsOf().write(2, 'from the other tab');
  points.write(1, 'from this one');
  assert.deepEqual(shown(points), ['say it', 'from this one', 'from the other tab']);
  kept.set('points', '[{"run":"Adding"}, null, 7]');
  assert.deepEqual(shown(pointsOf()), ['say it', '', '']);
  kept.set('points', '{broken');
  assert.deepEqual(shown(pointsOf()), ['say it', '', '']);
});

test('storage that refuses is reported, and the points last as long as the page', () => {
  browser.refuses = true;
  const points = pointsOf();
  points.write(1, 'here');
  points.write(2, 'and here');
  assert.deepEqual([shown(points), points.isUnsaved], [['say it', 'here', 'and here'], true]);
  points.load(RUN);
  assert.equal(points.textAt(1), 'here', 'another run and back');
  browser.refuses = false;
  points.write(1, 'saved after all');
  assert.equal(points.isUnsaved, false);
});
