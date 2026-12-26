// GraphView, TreeView and CallTreeView (src/graph-view.ts, tree-view.ts, call-tree-view.ts) in a real
// browser: where each puts its nodes, and how its state reaches the edges and nodes it draws.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { viewPages } from './view-page.js';

/* global drawn, lib, mount -- in the page: view-page.js */

const open = await viewPages();

/** Draws `state` in a new `view`: its nodes `{ id: [x, y, class, sub] }`, its edges and its view box. */
async function draw(view, state, options) {
  const page = await open();
  return page.evaluate(async ({ view, state, options }) => {
    const mounted = await mount(view, options);
    const el = await drawn(mounted, state);
    const round = (n) => Number(Number(n).toFixed(1));
    const look = (g, base) => g.getAttribute('class').split(' ').filter((c) => !c.startsWith(base)).sort().join(' ');
    const { nodeEls } = mounted.view;
    return {
      nodes: Object.fromEntries([...nodeEls].map(([id, g]) => {
        const [x, y] = g.getAttribute('transform').match(/-?[\d.]+/g).map(round);
        return [id, [x, y, look(g, 'nl-node'), g.querySelector('.nl-sub').textContent].filter((v) => v !== '')];
      })),
      labels: [...el.querySelectorAll('.nl-label')].map((t) => t.textContent).sort(),
      edges: [...el.querySelectorAll('.nl-edge')].map((g) => [
        look(g, 'nl-edge'), g.querySelector('.nl-head').style.display === 'none' ? '' : 'directed',
        g.querySelector('.nl-weight').style.display === 'none' ? '' : g.querySelector('.nl-weight').textContent,
      ].filter(Boolean).join(' ')),
      box: el.getAttribute('viewBox').split(' ').map(round),
      name: el.getAttribute('aria-label'),
    };
  }, { view, state, options });
}

describe('GraphView', () => {
  test('vertices without a position stand in a circle from the top, clockwise; the others where they are put', async () => {
    const graph = await draw('GraphView', { nodes: [{ id: 1 }, { id: 2, label: 'B' }, { id: 3 }, { id: 4, x: 10, y: 20, shape: 'text' }] });
    assert.deepEqual(graph.nodes, { 1: [260, 40], 2: [470, 160], 3: [260, 280], 4: [10, 20] });
    assert.deepEqual([graph.labels, graph.box, graph.name], [['1', '3', '4', 'B'], [0, 0, 520, 320], 'Graph']);
  });

  test('tones and captions go by vertex, edge tones by the edge\'s id or its edgeKey', async () => {
    const graph = await draw('GraphView', {
      nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], tones: { a: 'current' }, subs: { b: 'd=1' },
      edges: [{ from: 'b', to: 'a', weight: 4 }, { id: 'e2', from: 'b', to: 'c', tone: 'done' }, { id: 'e3', from: 'c', to: 'c' }], edgeTones: { 'a-b': 'found', e3: 'compare' },
    });
    assert.deepEqual([graph.nodes.a[2], graph.nodes.b[2]], ['tone-current', 'd=1']);
    assert.deepEqual(graph.edges, ['tone-found 4', 'tone-done', 'tone-compare']);
  });

  test('a graph is directed by its option, a step may say otherwise, and an edge has the last word', async () => {
    const edges = [{ from: 'b', to: 'a' }, { from: 'b', to: 'c', directed: false }];
    const nodes = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const directed = await draw('GraphView', { nodes, edges, edgeTones: { 'b>a': 'done', 'b-c': 'path' } }, { directed: true, width: 200, height: 100 });
    assert.deepEqual([directed.edges, directed.name, directed.box], [['tone-done directed', 'tone-path'], 'Directed graph', [0, 0, 200, 100]]);
    assert.deepEqual((await draw('GraphView', { nodes, edges, directed: false }, { directed: true })).edges, ['', '']);
  });

  test('edgeKey is one key both ways round for an undirected edge, one each way for a directed one', async () => {
    const page = await open();
    const keys = await page.evaluate(() => [lib.edgeKey('b', 'a'), lib.edgeKey('a', 'b'), lib.edgeKey('b', 'a', true), lib.edgeKey(10, 9)]);
    assert.deepEqual(keys, ['a-b', 'a-b', 'b>a', '10-9']);
  });
});

describe('TreeView', () => {
  test('a binary tree goes left to right in order, a lone child staying on its own side', async () => {
    const tree = await draw('TreeView', { nodes: [{ id: 1, value: 10, left: 2 }, { id: 2, value: 5, right: 3 }, { id: 3, value: 7 }], pointers: { curr: 3 } });
    assert.deepEqual(tree.nodes, { 1: [156, 54], 2: [40, 132], 3: [98, 210] });
    assert.deepEqual([tree.labels, tree.box, tree.edges.length, tree.name], [['10', '5', '7'], [0, 0, 200, 264], 2, 'Tree']);
  });

  test('in any other tree a parent stands midway over its first and last child', async () => {
    const tree = await draw('TreeView', { root: 'r', nodes: [{ id: 'x', children: [] }, { id: 'r', children: ['a', 'x', 'b'] }, { id: 'a', children: ['c'] }, { id: 'b' }, { id: 'c' }] });
    assert.deepEqual(tree.nodes, { c: [40, 210], a: [40, 132], x: [98, 132], b: [156, 132], r: [98, 54] });
  });

  test('tones, captions and rings go by node; edge tones by "parent>child"', async () => {
    const tree = await draw('TreeView', { nodes: [{ id: 1, left: 2, right: 3 }, { id: 2 }, { id: 3 }], tones: { 2: 'done' }, subs: { 1: 'h=2' }, rings: { 3: true }, edgeTones: { '1>3': 'path' } });
    assert.deepEqual([tree.nodes[1][2], tree.nodes[2][2], tree.nodes[3][2]], ['h=2', 'tone-done', 'has-ring']);
    assert.deepEqual(tree.edges, ['', 'tone-path']);
  });

  test('told the whole run\'s columns and depth, it keeps one size and centres the tree in it', async () => {
    const whole = { cols: 5, depth: 3 };
    assert.deepEqual((await draw('TreeView', { nodes: [{ id: 1, children: [] }], ...whole })).box, [0, 0, 312, 342]);
    assert.deepEqual((await draw('TreeView', { nodes: [{ id: 1, children: [] }], ...whole })).nodes, { 1: [156, 54] });
    assert.deepEqual((await draw('TreeView', { nodes: [{ id: 1, left: null }], ...whole })).nodes, { 1: [40, 54] });
  });

  test('a node nobody points at, and a child that isn\'t there, are not drawn; nor is an empty tree', async () => {
    const tree = await draw('TreeView', { nodes: [{ id: 1, left: 2, right: 9 }, { id: 2 }, { id: 7 }] });
    assert.deepEqual([Object.keys(tree.nodes).sort(), tree.edges.length], [['1', '2'], 1]);
    assert.deepEqual((await draw('TreeView', {})).nodes, {});
  });

  test('its options set the spacing and the size of a node', async () => {
    const tree = await draw('TreeView', { nodes: [{ id: 1, right: 2 }, { id: 2 }] }, { levelGap: 50, nodeGap: 100, radius: 10 });
    assert.deepEqual(tree.nodes, { 1: [40, 54], 2: [140, 104] });
  });
});

describe('CallTreeView', () => {
  const CALLS = [{ id: 'r', x: 1, depth: 0, label: 'f(3)' }, { id: 'a', parent: 'r', x: 0, depth: 1, label: 'f(2)', edge: 'take', edgeTone: 'done', tone: 'current' }, { id: 'b', parent: 'r', x: 2, depth: 1, sub: 5 }];

  test('each call has its slot, joined to the call that made it', async () => {
    const tree = await draw('CallTreeView', { nodes: CALLS, cols: 3, depth: 2 });
    assert.deepEqual(tree.nodes, { r: [124, 44], a: [44, 148, 'tone-current'], b: [204, 148, '5'] });
    assert.deepEqual([tree.edges, tree.labels, tree.box, tree.name], [['tone-done take', ''], ['b', 'f(2)', 'f(3)'], [0, 0, 248, 312], 'Call tree']);
  });

  test('a link is a dashed arrow bowed to one side; one to a call not made yet is left out', async () => {
    const tree = await draw('CallTreeView', { nodes: CALLS, cols: 3, depth: 2, links: [{ from: 'b', to: 'a', tone: 'found' }, { from: 'b', to: 'later' }] });
    assert.deepEqual(tree.edges, ['tone-done take', '', 'is-dashed tone-found directed']);
  });

  test('a call whose caller isn\'t shown has no edge', async () => {
    assert.deepEqual((await draw('CallTreeView', { nodes: [{ id: 'a', parent: 'gone', x: 0, depth: 0 }] })).edges, []);
  });

  test('a note stands over the root, and the drawing widens to hold it', async () => {
    const tree = await draw('CallTreeView', { nodes: CALLS, cols: 3, depth: 1 }, { note: ['(currIndex, remSum)', 'returns: the number of ways to make remSum'] });
    assert.deepEqual([tree.nodes['note:0'], tree.nodes['note:1'], tree.nodes.r], [[124, 30], [124, 52, 'tone-muted'], [124, 94]]);
    assert.deepEqual(tree.box, [-72.8, 0, 393.6, 258]);
    assert.deepEqual(Object.keys((await draw('CallTreeView', { nodes: [] }, { note: ['x'] })).nodes), [], 'no root, no note');
  });
});
