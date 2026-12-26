// NodeLinkView (src/node-link-view.ts) in a real browser: shapes, icons and badges, where edges and
// their heads and labels go, pointers, the order things are painted in, and the animation between steps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viewPages } from './view-page.js';

/* global attrs, drawn, lib, mount, wait -- in the page: view-page.js */

const open = await viewPages();
const BOX = [0, 0, 400, 240];

/** Draws `state` in a new view and gives back what `read` (run in the page, with the drawing) returns. */
async function draw(state, read, options) {
  const page = await open();
  const body = `(async ({ state, options }) => (${read})(await drawn(await mount('NodeLinkView', options), state)))`;
  return page.evaluate(([code, args]) => eval(code)(args), [body, { state: { viewBox: BOX, ...state }, options }]);
}

test('each shape: a circle with its ring, a box, a list node with its next field, bare text', async () => {
  const nodes = await draw({
    nodes: [
      { id: 'c', x: 50, y: 60, sub: 'd=2', ring: true, tone: 'current' }, { id: 'b', x: 150, y: 60, shape: 'box', label: 7, w: 80, h: 30 },
      { id: 'l', x: 250, y: 60, shape: 'list', label: 'x' }, { id: 't', x: 350, y: 60, shape: 'text', label: '…' }, { id: 'r', x: 50, y: 160, r: 30, sub: 0 },
    ],
  }, (el) => [...el.querySelectorAll('.nl-node')].map((g) => [
    g.getAttribute('class'), g.getAttribute('transform'),
    [...g.firstChild.children].map((part) => [part.localName, ...attrs(part, 'r', 'width', 'height', 'x1', 'cx').filter((v) => v !== null)].join(' ')),
    ...['.nl-label', '.nl-sub'].map((part) => [g.querySelector(part).textContent, ...attrs(g.querySelector(part), 'x', 'y').filter((v) => v !== null)].join(' ')),
  ]));
  assert.deepEqual(nodes, [
    ['nl-node nl-node--circle has-ring tone-current', 'translate(50 60)', ['circle 27', 'circle 22'], 'c 0', 'd=2 43'],
    ['nl-node nl-node--box', 'translate(150 60)', ['rect 80 30'], '7 0', ' 31'],
    ['nl-node nl-node--list', 'translate(250 60)', ['rect 64 40', 'line 14', 'circle 3 23'], 'x -9', ' 36'],
    ['nl-node nl-node--text', 'translate(350 60)', ['rect 64 40'], '… 0', ' 36'],
    ['nl-node nl-node--circle', 'translate(50 160)', ['circle 35', 'circle 30'], 'r 0', '0 51'],
  ]);
});

test('an icon fills from the bottom, a badge sits on the right, and the label keeps to the room between', async () => {
  const boxes = await draw({
    nodes: [
      { id: 'a', x: 60, y: 60, shape: 'box', w: 100, icon: { kind: 'bag', fill: 0.5 }, badge: 12 },
      { id: 'b', x: 200, y: 60, shape: 'box', w: 100, icon: { kind: 'jar', fill: 3, cross: true } },
      { id: 'c', x: 340, y: 60, shape: 'box', w: 100, badge: 0 },
      { id: 'd', x: 60, y: 160, shape: 'list', sub: '25', subIcon: 'coin' }, { id: 'e', x: 200, y: 160, shape: 'box', subIcon: 'coin' }, { id: 'f', x: 340, y: 160, sub: '', subIcon: 'coin' },
    ],
  }, (el) => [...el.querySelectorAll('.nl-node')].map((g) => {
    const [icon, fill, badge, coin] = ['.nl-icon', '.nl-icon-fill', '.nl-badge', '.nl-coin:not(.nl-badge)'].map((part) => g.querySelector(part));
    return {
      label: g.querySelector('.nl-label').getAttribute('x'),
      icon: icon && [icon.getAttribute('class'), icon.dataset.kind, icon.getAttribute('transform'), ...attrs(fill, 'y', 'height')],
      badge: badge && [badge.textContent, badge.getAttribute('transform')],
      coin: coin?.getAttribute('transform') ?? null,
    };
  }));
  assert.deepEqual(boxes, [
    { label: '0', icon: ['nl-icon', 'bag', 'translate(-34 0) scale(1.35)', '1.5', '7.5'], badge: ['12', 'translate(35 0)'], coin: null },
    { label: '13.5', icon: ['nl-icon is-full is-crossed', 'jar', 'translate(-34 0) scale(1.35)', '-5', '14'], badge: null, coin: null },
    { label: '-13.5', icon: null, badge: ['0', 'translate(35 0)'], coin: null },
    { label: '-9', icon: null, badge: null, coin: 'translate(-19.4 31)' },
    { label: '0', icon: null, badge: null, coin: null }, { label: '0', icon: null, badge: null, coin: null },
  ]);
});

test('icons, badges and coins come, change and go with the state; their clips never share an id', async () => {
  const page = await open();
  const seen = await page.evaluate(async (viewBox) => {
    const [view, other] = [await mount('NodeLinkView'), await mount('NodeLinkView')];
    const node = (more) => ({ viewBox, nodes: [{ id: 'a', x: 60, y: 60, shape: 'box', ...more }] });
    const read = () => ['.nl-icon', '.nl-badge', '.nl-coin:not(.nl-badge)'].map((part) => view.el.querySelectorAll(part).length);
    const all = { icon: { kind: 'bag', fill: 1 }, badge: 1, sub: 'x', subIcon: 'coin' };
    await drawn(view, node(all));
    const icon = view.el.querySelector('.nl-icon');
    await drawn(view, node({ ...all, icon: { kind: 'bag', fill: 0 } }));
    const kept = view.el.querySelector('.nl-icon') === icon;
    const first = read();
    await drawn(view, node({ ...all, icon: { kind: 'jar' } }));
    const kind = [view.el.querySelector('.nl-icon').dataset.kind, view.el.querySelectorAll('.nl-icon').length];
    await drawn(other, node(all));
    const clips = [...document.querySelectorAll('clipPath')].map((clip) => clip.id);
    await drawn(view, node({}));
    return { kept, first, kind, gone: read(), clips: [clips.length, new Set(clips).size], used: other.el.querySelector('.nl-icon-fill').getAttribute('clip-path') === `url(#${other.el.querySelector('clipPath').id})` };
  }, BOX);
  assert.deepEqual(seen, { kept: true, first: [1, 1, 1], kind: ['jar', 1], gone: [0, 0, 0], clips: [2, 2], used: true });
});

/** The path, head, label place and look of every edge. */
const EDGES = (el) => [...el.querySelectorAll('.nl-edge')].map((g) => {
  const [line, head, label] = ['.nl-line', '.nl-head', '.nl-weight'].map((part) => g.querySelector(part));
  const round = (text) => text.replace(/-?\d+\.\d+/g, (n) => String(Number(Number(n).toFixed(1))));
  return {
    d: round(line.getAttribute('d')), tip: head.style.display === 'none' ? null : round(head.getAttribute('points').split(' ')[0]),
    label: label.style.display === 'none' ? null : [label.textContent, round(label.getAttribute('transform')), ...attrs(label.querySelector('rect'), 'x', 'width')],
    classes: g.getAttribute('class').replace('nl-edge', '').trim(),
  };
});
const PAIR = [{ id: 'a', x: 50, y: 100 }, { id: 'b', x: 250, y: 100, shape: 'box' }];

test('an edge runs from border to border; a directed one stops short for its head', async () => {
  assert.deepEqual(await draw({ nodes: PAIR, edges: [{ from: 'a', to: 'b' }] }, EDGES), [{ d: 'M72,100 L218,100', tip: null, label: null, classes: '' }]);
  assert.deepEqual(await draw({ nodes: PAIR, edges: [{ from: 'a', to: 'b', directed: true, weight: 5, tone: 'found' }] }, EDGES),
    [{ d: 'M72,100 L215,100', tip: '215,100', label: ['5', 'translate(143.5 100)', '-13', '26'], classes: 'tone-found' }]);
});

test('an edge to a node with a ring stops at the ring', async () => {
  const nodes = [{ ...PAIR[0], ring: true }, PAIR[1]];
  assert.equal((await draw({ nodes, edges: [{ from: 'a', to: 'b' }] }, EDGES))[0].d, 'M77,100 L218,100');
});

test('a label sits where labelAt says, on a badge as wide as its words; a bent edge bows to one side', async () => {
  const edges = [{ from: 'a', to: 'b', label: 'leave it', labelAt: 0.25, weight: 9, dashed: true }];
  assert.deepEqual(await draw({ nodes: PAIR, edges }, EDGES), [{ d: 'M72,100 L218,100', tip: null, label: ['leave it', 'translate(108.5 100)', '-37', '74'], classes: 'is-dashed' }]);
  assert.deepEqual(await draw({ nodes: PAIR, edges: [{ from: 'a', to: 'b', bend: 0.5, label: 0 }] }, EDGES),
    [{ d: 'M65.6,115.6 Q150,200 230,120', tip: null, label: ['0', 'translate(148.9 158.9)', '-13', '26'], classes: '' }]);
});

test('two edges running opposite ways bend apart; a self-loop is drawn only when asked for', async () => {
  const both = await draw({ nodes: PAIR, edges: [{ from: 'a', to: 'b', directed: true }, { from: 'b', to: 'a', directed: true }] }, EDGES);
  assert.deepEqual(both.map(({ d }) => d.match(/ Q\S+/)[0]), [' Q150,136', ' Q150,64']);
  const loops = await draw({ nodes: PAIR, edges: [{ from: 'a', to: 'a' }, { id: 'up', from: 'a', to: 'a', loop: true, directed: true }, { id: 'side', from: 'b', to: 'b', loop: true, angle: 0 }] }, EDGES);
  assert.deepEqual(loops.map(({ d, tip }) => [d, tip]), [
    ['M39.7,80.6 C6.9,44.8 93.1,44.8 61.7,77.9', '61.7,77.9'], ['M267.7,90.6 C303.6,58.1 303.6,141.9 270.3,110.8', null],
  ]);
});

test('an edge to a node that isn\'t there is left out, also when that node was there a step ago', async () => {
  const page = await open();
  const edges = await page.evaluate(async ({ viewBox, nodes }) => {
    const view = await mount('NodeLinkView');
    const step = (shown) => ({ viewBox, nodes: shown, edges: [{ from: 'a', to: 'b', label: 'x' }, { from: 'b', to: 'a', directed: true }] });
    const count = () => view.el.querySelectorAll('.nl-edge').length;
    const counts = [];
    for (const shown of [nodes.slice(0, 1), nodes, nodes.slice(1)]) {
      await drawn(view, step(shown));
      counts.push(count());
    }
    return counts;
  }, { viewBox: BOX, nodes: PAIR });
  assert.deepEqual(edges, [0, 2, 0]);
});

test('pointers stack over or under their node; one at a node that isn\'t there is left out', async () => {
  const pointers = await draw({ nodes: PAIR, pointers: [{ name: 'curr', at: 'a' }, { name: 'prev', at: 'a', label: 'p' }, { name: 'low', at: 'b', side: 'bottom', tone: 'done' }, { name: 'x', at: 'zz' }] },
    (el) => [...el.querySelectorAll('.nl-pointer')].map((g) => [g.textContent, ...attrs(g.querySelector('text'), 'x', 'y'), g.querySelector('path').getAttribute('d'), g.style.getPropertyValue('--ptr')]));
  assert.deepEqual(pointers, [
    ['curr', '50', '62', 'M45,66 L55,66 L50,72Z', 'var(--amber)'], ['p', '50', '44', 'M45,48 L55,48 L50,54Z', 'var(--violet)'],
    ['low', '250', '144', 'M245,132 L255,132 L250,126Z', 'var(--green)'],
  ]);
});

test('elements are kept by id and painted in the state\'s order, however it was reached', async () => {
  const page = await open();
  const order = await page.evaluate(async (viewBox) => {
    const view = await mount('NodeLinkView');
    const state = (ids) => ({ viewBox, nodes: ids.map((id, i) => ({ id, x: 40 + i * 60, y: 60 })), edges: ids.slice(1).map((id, i) => ({ from: ids[i], to: id, label: `${ids[i]}${id}` })) });
    const labels = (part) => [...view.el.querySelectorAll(part)].map((el) => el.textContent).join();
    await drawn(view, state(['a', 'b', 'c']));
    const c = view.nodeEls.get('c');
    await drawn(view, state(['c', 'a']));
    const two = { nodes: labels('.nl-node'), edges: labels('.nl-edge'), kept: view.nodeEls.get('c') === c && c.isConnected, ids: [...view.nodeEls.keys()] };
    await drawn(view, state(['a', 'b', 'c']));
    await drawn(view, state(['c', 'b', 'a']));
    return { ...two, turned: [labels('.nl-node'), labels('.nl-edge')] };
  }, BOX);
  assert.deepEqual(order, { nodes: 'c,a', edges: 'ca', kept: true, ids: ['a', 'c'], turned: ['c,b,a', 'cb,ba'] });
});

test('a node whose shape or size changes is drawn anew in its place, and its edges reach the new border', async () => {
  const page = await open();
  const seen = await page.evaluate(async (viewBox) => {
    const view = await mount('NodeLinkView');
    const step = (more) => ({ viewBox, nodes: [{ id: 'a', x: 50, y: 100, ...more }, { id: 'b', x: 250, y: 100 }], edges: [{ from: 'a', to: 'b' }] });
    const read = () => { const g = view.nodeEls.get('a'); return [g.getAttribute('class'), g.firstChild.children.length, ...attrs(g.querySelector('.nl-shape'), 'r', 'width').filter(Boolean), g.querySelector('.nl-sub').getAttribute('y'), view.el.querySelector('.nl-line').getAttribute('d').split(' ')[0]]; };
    await drawn(view, step({}));
    const el = view.nodeEls.get('a');
    const reads = [];
    for (const more of [{ r: 30 }, { shape: 'box' }, { shape: 'box', w: 100, h: 20 }, { shape: 'list', w: 100 }, {}]) {
      await drawn(view, step(more));
      reads.push(read());
    }
    return { reads, kept: el === view.nodeEls.get('a') };
  }, BOX);
  assert.deepEqual(seen.reads, [
    ['nl-node nl-node--circle', 2, '30', '51', 'M80,100'], ['nl-node nl-node--box', 1, '64', '36', 'M82,100'], ['nl-node nl-node--box', 1, '100', '26', 'M100,100'],
    ['nl-node nl-node--list', 3, '100', '36', 'M100,100'], ['nl-node nl-node--circle', 2, '22', '43', 'M72,100'],
  ]);
  assert.equal(seen.kept, true, 'it is still the same node');
});

test('between steps nodes, their edges, pointers and the zoom move together, and what is new or gone fades', async () => {
  const page = await open();
  const motion = await page.evaluate(async () => {
    const view = await mount('NodeLinkView');
    const at = (x, w, more = []) => ({ viewBox: [0, 0, w, 240], nodes: [{ id: 'a', x, y: 100 }, { id: 'b', x: 300, y: 100 }, ...more], edges: [{ from: 'a', to: 'b' }], pointers: { curr: x > 60 ? 'b' : 'a' } });
    await drawn(view, at(50, 400, [{ id: 'old', x: 200, y: 200 }]));
    const number = (el, name) => Number(el.getAttribute(name).match(/-?[\d.]+/)[0]);
    const read = () => ({ node: number(view.nodeEls.get('a'), 'transform'), line: number(view.el.querySelector('.nl-line'), 'd') - 22, pointer: number(view.el.querySelector('.nl-pointer text'), 'x'), zoom: Number(view.el.getAttribute('viewBox').split(' ')[2]) });
    const old = view.nodeEls.get('old');
    view.update(at(150, 800, [{ id: 'new', x: 200, y: 200 }]), { duration: 200 });
    const start = read();
    const leaving = [old.getAttribute('class'), old.isConnected, view.nodeEls.has('old')];
    await wait(60);
    const middle = read();
    await wait(260);
    return { start, middle, end: read(), leaving, gone: !old.isConnected };
  });
  assert.deepEqual(motion.start, { node: 50, line: 50, pointer: 50, zoom: 400 });
  assert.deepEqual(motion.end, { node: 150, line: 150, pointer: 300, zoom: 800 });
  assert.ok(motion.middle.node > 50 && motion.middle.node < 150 && Math.abs(motion.middle.node - motion.middle.line) < 1e-6, JSON.stringify(motion.middle));
  assert.ok(motion.middle.pointer > 50 && motion.middle.zoom > 400, JSON.stringify(motion.middle));
  assert.deepEqual([motion.leaving, motion.gone], [['nl-node nl-node--circle is-leaving', true, false], true]);
});

test('a step shown while the last one still moves goes on from where things are', async () => {
  const page = await open();
  const jump = await page.evaluate(async (viewBox) => {
    const view = await mount('NodeLinkView');
    const at = (x) => ({ viewBox, nodes: [{ id: 'a', x, y: 100 }] });
    const x = () => Number(view.nodeEls.get('a').getAttribute('transform').match(/[\d.]+/)[0]);
    await drawn(view, at(50));
    view.update(at(350), { duration: 200 });
    await wait(50);
    const before = x();
    view.update(at(50), { duration: 200 });
    const after = x();
    let furthest = 0;
    new MutationObserver(() => { furthest = Math.max(furthest, x()); }).observe(view.el, { attributes: true, subtree: true });
    await wait(260);
    return { before, after, furthest, end: x() };
  }, BOX);
  assert.ok(jump.before > 50 && Math.abs(jump.before - jump.after) < 1e-6, JSON.stringify(jump));
  assert.ok(jump.furthest <= jump.before + 3, `the first step went on: ${JSON.stringify(jump)}`);
  assert.equal(jump.end, 50);
});

test('a bouncy motion may carry a node past its place, never the zoom', async () => {
  const page = await open();
  const furthest = await page.evaluate(async () => {
    lib.setMotionEase(() => lib.spring);
    const view = await mount('NodeLinkView');
    const at = (x, w) => ({ viewBox: [0, 0, w, 240], nodes: [{ id: 'a', x, y: 100 }] });
    await drawn(view, at(50, 400));
    let [node, zoom] = [0, 0];
    new MutationObserver(() => {
      node = Math.max(node, Number(view.nodeEls.get('a').getAttribute('transform').match(/[\d.]+/)[0]));
      zoom = Math.max(zoom, Number(view.el.getAttribute('viewBox').split(' ')[2]));
    }).observe(view.el, { attributes: true, subtree: true });
    await drawn(view, at(150, 800), 300);
    await wait(100);
    return { node, zoom };
  });
  assert.ok(furthest.node > 151, JSON.stringify(furthest));
  assert.equal(furthest.zoom, 800);
});

test('without a view box it keeps the last one, or starts with a plain one; the options set its look', async () => {
  const page = await open();
  const boxes = await page.evaluate(async () => {
    const view = await mount('NodeLinkView', { ariaLabel: 'Links', maxHeight: 99 });
    const read = () => view.el.getAttribute('viewBox');
    await drawn(view, {});
    const plain = read();
    await drawn(view, { viewBox: [1, 2, 30, 40] });
    await drawn(view, { nodes: [] });
    return [plain, read(), view.el.getAttribute('aria-label'), view.el.style.maxHeight, view.el.getAttribute('role')];
  });
  assert.deepEqual(boxes, ['0 0 400 240', '1 2 30 40', 'Links', '99px', 'img']);
});
