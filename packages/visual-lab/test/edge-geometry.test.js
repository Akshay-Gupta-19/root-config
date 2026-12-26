// Where an edge goes (src/edge-geometry.ts), in Node: from border to border, round the shapes at its
// ends, with room for an arrowhead; the label's place along it; and a self-loop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { edgeGeometry, loopGeometry } from '../dist/edge-geometry.js';

const circle = (x, y, r = 20) => ({ at: { x, y }, extent: { r } });
const box = (x, y) => ({ at: { x, y }, extent: { hw: 30, hh: 10 } });
const STRAIGHT = { bend: 0, directed: false, labelAt: 0.5 };
const numbers = (text) => text.match(/-?[\d.]+(e-\d+)?/g).map((n) => Math.round(Number(n) * 10) / 10);

test('a straight edge runs from one border to the other, its label halfway', () => {
  const { d, mid } = edgeGeometry(circle(0, 0), circle(100, 0), STRAIGHT);
  assert.deepEqual([d, mid], ['M20,0 L80,0', { x: 50, y: 0 }]);
});

test('it leaves a box through the side it faces', () => {
  assert.deepEqual(numbers(edgeGeometry(box(0, 0), box(100, 0), STRAIGHT).d), [30, 0, 70, 0]);
  assert.deepEqual(numbers(edgeGeometry(box(0, 0), box(0, 100), STRAIGHT).d), [0, 10, 0, 90]);
  assert.deepEqual(numbers(edgeGeometry(box(0, 0), box(60, 60), STRAIGHT).d), [10, 10, 50, 50]);
});

test('a directed edge stops short of the border, and its head points along it', () => {
  const { d, head } = edgeGeometry(circle(0, 0), circle(100, 0), { ...STRAIGHT, directed: true });
  assert.deepEqual([d, numbers(head)], ['M20,0 L77,0', [77, 0, 67, -4.5, 67, 4.5]]);
});

test('a bent edge bows to one side by its share of the length, the label staying on the curve', () => {
  const { d, mid } = edgeGeometry(circle(0, 0, 0), circle(100, 0, 0), { ...STRAIGHT, bend: 0.5 });
  assert.deepEqual([numbers(d), mid], [[0, 0, 50, 50, 100, 0], { x: 50, y: 25 }]);
  assert.deepEqual(numbers(edgeGeometry(circle(100, 0, 0), circle(0, 0, 0), { ...STRAIGHT, bend: 0.5 }).d), [100, 0, 50, -50, 0, 0], 'the other side, the other way round');
  assert.deepEqual(edgeGeometry(circle(0, 0, 0), circle(100, 0, 0), { bend: 0.5, directed: false, labelAt: 0 }).mid, { x: 0, y: 0 });
});

test('two nodes in one place still make an edge that can be drawn', () => {
  const { d, head, mid } = edgeGeometry(circle(5, 5), circle(5, 5), { bend: 0.2, directed: true, labelAt: 0.5 });
  assert.ok([...numbers(d), ...numbers(head), mid.x, mid.y].every(Number.isFinite));
});

test('a loop leaves the node and comes back on the side its angle points to', () => {
  const above = loopGeometry(circle(0, 0), -90);
  assert.deepEqual([Math.round(above.mid.x), above.mid.y], [0, -58]);
  assert.ok(numbers(above.d).filter((_, i) => i % 2 === 1).every((y) => y < 0), above.d);
  const right = loopGeometry(box(0, 0), 0);
  assert.deepEqual(right.mid, { x: 48, y: 0 }, 'a box counts as the circle inside it');
});
