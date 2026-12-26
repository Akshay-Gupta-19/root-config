// Verifies the pure headless layoutArray scene calculator matches ArrayView's geometry and colours.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutArray, MIDNIGHT_PALETTE, POINTER_HEAD } from '../dist/index.js';

test('values produce indexed slots, items and concrete Midnight colours without a viewport width', () => {
  const scene = layoutArray(
    { values: [1, 3, null], tones: { 0: 'current', 1: 'done' }, dim: [0, 1], flash: [1] },
    { cellSize: 56, gap: 8, headroom: 26 },
  );
  assert.equal(scene.cellSize, 56);
  assert.equal(scene.pitch, 64);
  assert.equal(scene.width, 3 * 64 - 8);
  assert.equal(scene.slots.length, 3);
  assert.equal(scene.slots[2].empty, true);
  assert.equal(scene.slots[2].dim, true);
  assert.equal(scene.items.length, 2);
  assert.deepEqual(
    scene.items.map((item) => [item.id, item.value, item.x, item.color, item.flashed]),
    [
      ['#0', '1', 0, MIDNIGHT_PALETTE.amber, false],
      ['#1', '3', 64, MIDNIGHT_PALETTE.green, true],
    ],
  );
});

test('viewport width shrinks cell size down to minCell when needed', () => {
  const scene = layoutArray({ values: [1, 2, 3, 4, 5, 6, 7, 8] }, { cellSize: 56, minCell: 30, gap: 8, width: 320 });
  assert.ok(scene.cellSize >= 30 && scene.cellSize < 56, `cellSize=${scene.cellSize}`);
});

test('stable items, floating values, stacked pointers, windows and arrows are laid out deterministically', () => {
  const scene = layoutArray(
    {
      items: [{ id: 'a', value: 10 }, { id: 'b', value: 20 }],
      floating: [{ id: 'f', value: 99, at: 1, tone: 'found' }],
      pointers: { start: 0, mid: 0, end: { at: 1, long: true } },
      window: { from: 0, to: 1, label: 'win', tone: 'discovered' },
      arrows: [{ from: 0, to: 1, label: 'shift', tone: 'current' }],
    },
    { cellSize: 50, gap: 10, lift: true, arrows: true },
  );
  assert.equal(scene.top, 46);
  assert.equal(scene.cellsY, 46 + 50 + 22);
  const floating = scene.items.find((item) => item.id === 'f');
  assert.ok(floating?.floating && floating.x === 60 && floating.y === 46 && floating.color === MIDNIGHT_PALETTE.green);
  const mid = scene.pointers.find((p) => p.name === 'mid');
  assert.equal(mid?.level, 1);
  assert.ok(mid && mid.y > scene.pointersY + POINTER_HEAD);
  assert.equal(scene.windows.length, 1);
  assert.equal(scene.windows[0].color, MIDNIGHT_PALETTE.cyan);
  assert.equal(scene.arrows.length, 1);
  assert.equal(scene.arrows[0].fromX, 25);
  assert.equal(scene.arrows[0].toX, 85);
  assert.equal(scene.arrows[0].color, MIDNIGHT_PALETTE.amber);
});
