// The teleprompter's points (src/points.ts) in Node: how typed text becomes points and steps, and
// which step of a run saved points show on, also after the run's steps changed. (The band and its
// text box need a browser: browser/prompter.test.js.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTrace, ownText, placePoints, pointLines, pointSteps, writePoints, PROMPTER_SHORTCUTS } from '../dist/index.js';

const NOTES = ['Start', 'Rename l', 'Rename r', 'Done'];
/** The points saved after writing each [step, text] in turn on `notes`. */
const saved = (notes, ...writes) => writes.reduce((all, [step, text]) => writePoints(all, { run: 'run', notes, step, text }), []);
const texts = (placed) => placed.map((p) => p?.text ?? null);
const moved = (placed) => placed.map((p) => p?.moved ?? false);

test('each line is a point; dashes, bullets and empty lines are dropped', () => {
  assert.deepEqual(pointLines('phone call\n\n - who is l?\r\n• -1 trap  \n'), ['phone call', 'who is l?', '-1 trap']);
  assert.deepEqual(pointLines('  \n'), []);
});

test('a blank line starts the next step of a talk; extra blank lines add no empty steps', () => {
  assert.deepEqual(pointSteps('\nhook\none lie\n\n \n\npattern\r\n\r\nturn'), [['hook', 'one lie'], ['pattern'], ['turn']]);
  assert.deepEqual(pointSteps(''), []);
});

test('points show on the step they were written on, and no other', () => {
  const placed = placePoints(saved(NOTES, [1, 'phone call']), 'run', NOTES);
  assert.deepEqual(texts(placed), [null, 'phone call', null, null]);
  assert.deepEqual(moved(placed), [false, false, false, false]);
});

test('writing a step again replaces its points, and leaving it blank removes them', () => {
  assert.deepEqual(texts(placePoints(saved(NOTES, [1, 'old'], [2, 'kept'], [1, 'new']), 'run', NOTES)), [null, 'new', 'kept', null]);
  assert.deepEqual(saved(NOTES, [1, 'old'], [1, ' \n ']), []);
});

test('when steps are added or reordered, points follow their step', () => {
  const points = saved(NOTES, [1, 'about l'], [2, 'about r']);
  const placed = placePoints(points, 'run', ['Start', 'New step', 'Rename r', 'Rename l', 'Done']);
  assert.deepEqual(texts(placed), [null, null, 'about r', 'about l', null]);
  assert.ok(!moved(placed).includes(true));
});

test("points on a reworded step stay at the step's old number, marked as moved", () => {
  const placed = placePoints(saved(NOTES, [2, 'about r']), 'run', ['Start', 'Rename l', 'Rename r to end', 'Done']);
  assert.deepEqual(texts(placed), [null, null, 'about r', null]);
  assert.deepEqual(moved(placed), [false, false, true, false]);
});

test('points past the end of a shortened run show on its last step, marked as moved', () => {
  const placed = placePoints(saved(NOTES, [3, 'the end']), 'run', ['Start', 'Rename l']);
  assert.deepEqual(texts(placed), [null, 'the end']);
  assert.deepEqual(moved(placed), [false, true]);
});

test("a moved point landing on another step's points hides neither", () => {
  const points = saved(NOTES, [1, 'about l'], [2, 'about r']);
  const placed = placePoints(points, 'run', ['Start', 'Reworded', 'Rename l']);
  assert.deepEqual(placed[2], { text: 'about l\nabout r', moved: true });
});

test('writing on a step with moved points ties them to that step', () => {
  const later = ['Start', 'Rename l', 'Rename r to end', 'Done'];
  const points = writePoints(saved(NOTES, [2, 'about r']), { run: 'run', notes: later, step: 2, text: 'about r' });
  assert.equal(points.length, 1);
  assert.deepEqual(placePoints(points, 'run', later)[2], { text: 'about r', moved: false });
});

test('steps with the same note keep their own points', () => {
  const same = ['Compare', 'Swap', 'Compare', 'Compare'];
  const placed = placePoints(saved(same, [0, 'first'], [3, 'third']), 'run', same);
  assert.deepEqual(texts(placed), ['first', null, null, 'third']);
});

test('each run of a page has its own points', () => {
  const points = writePoints(saved(NOTES, [0, 'mine']), { run: 'other', notes: NOTES, step: 0, text: 'theirs' });
  assert.equal(placePoints(points, 'run', NOTES)[0].text, 'mine');
  assert.equal(placePoints(points, 'other', NOTES)[0].text, 'theirs');
  assert.deepEqual(texts(placePoints(points, 'third', NOTES)), [null, null, null, null]);
});

test('a run with no steps places nothing and saves nothing', () => {
  assert.deepEqual(placePoints(saved(NOTES, [0, 'mine']), 'run', []), []);
  assert.deepEqual(writePoints([], { run: 'run', notes: [], step: 0, text: 'text' }), []);
});

test('the shortcuts list names T and E', () => {
  assert.deepEqual(PROMPTER_SHORTCUTS.map((s) => s.keys[0]), ['T', 'E']);
});

test('a step brings its own points for the teleprompter, and the next step has none unless it brings some', () => {
  const t = createTrace();
  const points = ['Say it aloud', 'Two jobs'];
  t.step('Start', { prompt: points });
  t.step('Rename l');
  points.push('changed later');
  assert.deepEqual(t.frames[0].prompt, ['Say it aloud', 'Two jobs']);
  assert.equal('prompt' in t.frames[1], false);
  assert.equal('prompt' in t.frames[0].state, false, 'it is not a panel');
});

test('a step\'s own points typed again, or cleared, save nothing, so a later change to them shows; others are saved', () => {
  const prompt = ['Say it aloud', 'Two jobs'];
  assert.equal(ownText('- Say it aloud\n\nTwo jobs\n', prompt), '');
  assert.equal(ownText('Say it aloud', prompt), 'Say it aloud');
  assert.equal(ownText('phone call'), 'phone call');
  const own = saved(NOTES, [1, ownText('phone call', prompt)]);
  assert.deepEqual(texts(placePoints(own, 'run', NOTES)), [null, 'phone call', null, null]);
  assert.deepEqual(writePoints(own, { run: 'run', notes: NOTES, step: 1, text: ownText('', prompt) }), []);
  assert.deepEqual(writePoints(own, { run: 'run', notes: NOTES, step: 1, text: ownText('Say it aloud\nTwo jobs', prompt) }), []);
});
