// The package's promise: the same state always gives the same picture, whatever came before. Each view
// is taken through random states and compared, after each, with a new view shown that state alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viewPages } from './view-page.js';

/* global drawn, mount, picture -- in the page: view-page.js */

const open = await viewPages();
const STEPS = 60;

/** Runs in the page: `stateOf(random)` makes a state from a source of random numbers. */
const compare = async ([view, steps, source]) => {
  const stateOf = eval(source);
  let seed = 7;
  const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const old = await mount(view);
  const faults = [];
  for (let step = 0; step < steps; step++) {
    const state = stateOf({
      chance: (p) => random() < p, upTo: (n) => Math.floor(random() * n), pick: (list) => list[Math.floor(random() * list.length)],
    });
    const fresh = await mount(view);
    const [after, alone] = [picture(await drawn(old, structuredClone(state))), picture(await drawn(fresh, structuredClone(state)))];
    fresh.el.parentElement.remove();
    if (after !== alone) {
      const from = [...after].findIndex((c, i) => c !== alone[i]);
      faults.push({ step, state, after: after.slice(from - 80, from + 80), alone: alone.slice(from - 80, from + 80) });
    }
  }
  return faults;
};

const TONES = "['current', 'done', 'compare', null, undefined]";
const STATES = {
  ArrayView: ({ chance, upTo, pick }) => {
    const n = upTo(7);
    const value = () => upTo(30);
    return {
      ...(chance(0.5) ? { values: Array.from({ length: n }, () => (chance(0.2) ? null : value())) } : { items: Array.from({ length: n }, (_, i) => (chance(0.2) ? null : { id: `x${i}`, value: value() })) }),
      ...(chance(0.5) && { tones: { 1: pick(TONES), 2: 'current' } }), ...(chance(0.3) && { dim: [1, 3] }), ...(chance(0.3) && { hideEmpty: true }),
      ...(chance(0.3) && { icons: { 0: '<b></b>' } }), ...(chance(0.3) && { indexLabels: ['a', 'b'] }), ...(chance(0.3) && { filled: chance(0.5) }),
    };
  },
  'ArrayView with pointers, windows and arrows': ({ chance, upTo }) => ({
    values: Array.from({ length: 1 + upTo(6) }, () => upTo(30)),
    ...(chance(0.7) && { pointers: { i: upTo(6), j: chance(0.5) ? upTo(6) : null, k: { at: 1, long: chance(0.5), tone: 'compare' } } }),
    ...(chance(0.5) && { window: { from: 0, to: upTo(4) - 1, ...(chance(0.5) && { label: 'w' }), ...(chance(0.3) && { icon: '<b></b>' }) } }),
    ...(chance(0.4) && { arrows: [{ from: 0, to: 2, label: 'a' }] }), ...(chance(0.4) && { floating: [{ id: 'f', value: 9, at: 1 }] }),
  }),
  GraphView: ({ chance, upTo }) => {
    const ids = [1, 2, 3, 4].filter(() => chance(0.8));
    const edges = ids.length > 1 ? [{ from: ids[0], to: ids[1], ...(chance(0.5) && { weight: 3 }) }, { from: ids[0], to: ids[0], angle: upTo(90) }] : [];
    return { nodes: ids.map((id) => ({ id })), directed: chance(0.5), edges, tones: { 1: 'current' }, ...(chance(0.5) && { subs: { 2: 'd=1' } }) };
  },
  TreeView: ({ chance }) => {
    const ids = [1, 2, 3, 4, 5, 6, 7].filter((id) => id === 1 || chance(0.8));
    const child = (id) => (ids.includes(id) ? id : null);
    const isBinary = chance(0.7);
    return {
      nodes: ids.map((id) => ({ id, value: id, ...(isBinary ? { left: child(2 * id), right: child(2 * id + 1) } : { children: [2 * id, 2 * id + 1].filter(child) }) })),
      ...(chance(0.5) && { rings: { 2: true, 3: chance(0.5) } }), ...(chance(0.5) && { subs: { 1: 'x' } }), ...(chance(0.5) && { tones: { 1: 'current' } }),
      ...(chance(0.5) && { edgeTones: { '1>2': 'done' } }), ...(chance(0.4) && { pointers: { curr: 1 } }),
    };
  },
  CallTreeView: ({ chance, upTo }) => {
    const count = 1 + upTo(5);
    return {
      cols: 3, depth: 3, ...(chance(0.4) && { links: [{ from: 0, to: count - 1, tone: 'done' }] }),
      nodes: Array.from({ length: count }, (_, i) => ({
        id: i, label: `f(${i})`, x: i % 3, depth: Math.floor(i / 2), parent: i ? Math.floor((i - 1) / 2) : null,
        ...(chance(0.3) && { sub: 1, subIcon: 'coin' }), ...(chance(0.3) && { icon: { kind: 'jar', fill: 0.4 } }), ...(chance(0.3) && { edge: 'take' }),
      })),
    };
  },
  NodeLinkView: ({ chance, upTo, pick }) => {
    const ids = ['a', 'b', 'c', 'd'].filter(() => chance(0.75));
    const size = () => ({ ...(chance(0.3) && { w: 90 }), ...(chance(0.3) && { h: 30 }), ...(chance(0.3) && { r: 30 }) });
    const ends = ['a', 'b', 'c', 'd']; // some of them not drawn in this step
    const edges = ends.flatMap((from) => ends.map((to) => ({ from, to }))).filter(() => chance(0.3))
      .map((edge) => ({ ...edge, directed: true, dashed: chance(0.3), ...(chance(0.5) && { label: 'leave' }), ...(chance(0.4) && { loop: true }) }));
    return {
      viewBox: [0, 0, 400, 240], edges,
      nodes: ids.map((id) => ({
        id, x: upTo(300), y: upTo(200), shape: pick(['circle', 'box', 'list', 'text']), ...size(), tone: pick(TONES), ...(chance(0.4) && { sub: '9' }), ...(chance(0.3) && { subIcon: 'coin' }),
        ...(chance(0.3) && { badge: 4 }), ...(chance(0.3) && { icon: { kind: pick(['bag', 'jar']), fill: upTo(3) / 2, cross: chance(0.5) } }),
      })),
      ...(ids.length && chance(0.6) && { pointers: { curr: ids[0], next: { at: ids.at(-1), side: pick(['top', 'bottom']) } } }),
    };
  },
};

for (const [name, stateOf] of Object.entries(STATES)) {
  test(`${name}: a picture reached through other steps is the one drawn afresh`, async () => {
    const page = await open();
    const source = `(${String(stateOf).replaceAll('TONES', TONES)})`;
    const faults = await page.evaluate(compare, [name.split(' ')[0], STEPS, source]);
    assert.deepEqual(faults.slice(0, 1), [], `${faults.length} of ${STEPS} steps`);
  });
}
