// The step log's recorder (src/step-log.ts) in Node: what a session holds, on a hand-set clock. (Its
// button needs a browser: the sites' checks of the lab.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStepLog } from '../dist/index.js';

const TITLES = ['Start', 'Split the flag', '', 'Done'];

/** A recorder with a run loaded, on a clock that moves only by `at(ms)`. */
function recorder(name = 'run', titles = TITLES) {
  let time = 1000;
  const log = createStepLog(() => time);
  log.load(name, titles);
  log.show(0);
  return { log, at: (ms) => { time = ms; return log; } };
}
const shown = (log) => log.steps.map((s) => [s.step, s.at]);

test('nothing is recorded until a session starts', () => {
  const { log, at } = recorder();
  at(2000).show(1);
  assert.equal(log.running, false);
  assert.equal(log.count, 0);
  assert.equal(log.stop(), null);
});

test('a session opens with the step on screen, then takes each step shown with its title and clock time', () => {
  const { log, at } = recorder();
  log.show(1);
  at(5000).start();
  at(7000).show(2);
  at(9000).show(3);
  at(9500).show(1); // a jump back
  assert.equal(log.count, 4);
  const done = at(12_000).stop();
  assert.deepEqual(done, {
    version: 1,
    startedAt: 5000,
    endedAt: 12_000,
    runs: [{ name: 'run', titles: TITLES }],
    steps: [
      { run: 0, step: 2, title: 'Split the flag', at: 5000 },
      { run: 0, step: 3, title: '', at: 7000 },
      { run: 0, step: 4, title: 'Done', at: 9000 },
      { run: 0, step: 2, title: 'Split the flag', at: 9500 },
    ],
  });
});

test('the same step shown again adds nothing', () => {
  const { log, at } = recorder();
  log.start();
  at(2000).show(0);
  at(3000).show(1);
  at(4000).show(1);
  assert.deepEqual(shown(log.stop()), [[1, 1000], [2, 3000]]);
});

test('starting twice keeps the running session', () => {
  const { log, at } = recorder();
  log.start();
  at(2000).show(1);
  at(3000).start();
  assert.deepEqual(shown(log.stop()), [[1, 1000], [2, 2000]]);
});

test('another run gets its own titles, and going back to the first one reuses it', () => {
  const { log, at } = recorder('trap', ['Bad']);
  log.start();
  log.load('fix', ['Better', 'Best']);
  at(2000).show(0);
  at(3000).show(1);
  log.load('trap', ['Bad']);
  at(4000).show(0);
  const done = log.stop();
  assert.deepEqual(done.runs, [{ name: 'trap', titles: ['Bad'] }, { name: 'fix', titles: ['Better', 'Best'] }]);
  assert.deepEqual(done.steps.map((s) => [s.run, s.step]), [[0, 1], [1, 1], [1, 2], [0, 1]]);
});

test('the same run loaded with other steps (new inputs) counts as another run', () => {
  const { log } = recorder('search', ['a', 'b']);
  log.start();
  log.load('search', ['a', 'b', 'c']);
  log.show(0);
  assert.equal(log.stop().runs.length, 2);
});

test('a new session starts empty and leaves the last one\'s log alone', () => {
  const { log, at } = recorder();
  log.start();
  at(2000).show(1);
  const first = log.stop();
  at(8000).start();
  const second = at(9000).stop();
  assert.equal(first.steps.length, 2);
  assert.deepEqual(shown(second), [[2, 8000]]);
});
