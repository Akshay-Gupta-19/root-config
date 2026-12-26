// Where a tree's nodes stand (src/tree-layout.ts), in Node: columns in order for a binary tree, by
// leaves for any other, and what isn't in the tree left out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutTree } from '../dist/tree-layout.js';

const placed = ({ places }) => Object.fromEntries([...places].map(([id, { column, depth }]) => [id, [column, depth]]));

test('a binary tree takes one column a node, in order: a lone child stays on its own side', () => {
  const left = layoutTree([{ id: 1, left: 2 }, { id: 2 }], 1);
  assert.deepEqual([placed(left), left.columns, left.depth, left.isBinary], [{ 1: [1, 0], 2: [0, 1] }, 2, 1, true]);
  assert.deepEqual(placed(layoutTree([{ id: 1, right: 2 }, { id: 2 }], 1)), { 1: [0, 0], 2: [1, 1] });
});

test('in any other tree the leaves take the columns, and a parent stands midway over its children', () => {
  const tree = layoutTree([{ id: 'r', children: ['a', 'b', 'c'] }, { id: 'a' }, { id: 'b', children: ['d', 'e'] }, { id: 'c' }, { id: 'd' }, { id: 'e' }], 'r');
  assert.deepEqual([placed(tree), tree.columns, tree.isBinary], [{ a: [0, 1], d: [1, 2], e: [2, 2], b: [1.5, 1], c: [3, 1], r: [1.5, 0] }, 4, false]);
});

test('an id is the same as a number or as text; a node keeps its children, those that aren\'t there too', () => {
  const { places } = layoutTree([{ id: 1, children: ['2', 9] }, { id: 2 }], '1');
  assert.deepEqual([[...places.keys()], places.get('1').children, places.get('1').node.id], [['2', '1'], ['2', 9], 1]);
});

test('what the root doesn\'t reach has no place; nor has anything without a root', () => {
  assert.deepEqual(placed(layoutTree([{ id: 1 }, { id: 2 }], 1)), { 1: [0, 0] });
  const empty = layoutTree([], undefined);
  assert.deepEqual([placed(empty), empty.columns, empty.depth], [{}, 0, 0]);
});
