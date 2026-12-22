// Where fullscreen scrolls at each step when the stage keeps its size (followScroll in follow.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { followScroll } from '../dist/follow.js';

const view = { scroll: 500, height: 800 };

test('marks already in view leave the scroll where it is', () => {
  assert.equal(followScroll([{ top: 520, bottom: 560 }, { top: 1200, bottom: 1300 }], view), 500);
});

test('marks out of view that fit together are centred', () => {
  assert.equal(followScroll([{ top: 2000, bottom: 2100 }, { top: 2300, bottom: 2400 }], view), 1800);
});

test('marks too far apart to fit show the first one at the top, whatever their order', () => {
  assert.equal(followScroll([{ top: 3000, bottom: 3100 }, { top: 1000, bottom: 1100 }], view), 952);
});

test('a mark near the top never scrolls above the drawing', () => {
  assert.equal(followScroll([{ top: 20, bottom: 60 }], view), 0);
});

test('a step with no mark goes to the top', () => {
  assert.equal(followScroll([], view), 0);
});
