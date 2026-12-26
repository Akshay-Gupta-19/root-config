// ArrayView (src/array-view.ts) in a real browser: where cells, values, windows, pointers and arrows
// go, what each state field shows, and what a site's subclass may rely on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viewPages } from './view-page.js';

/* global attrs, drawn, lib, mount, spot, wait -- in the page: view-page.js */

const open = await viewPages();

test('a cell per value, with its index, tone and dimming; null leaves the cell empty', async () => {
  const page = await open();
  const cells = await page.evaluate(async () => {
    const el = await drawn(await mount('ArrayView'), { values: [3, null, 5, 7], tones: { 0: 'current', 1: 'done' }, dim: [0, 2] });
    return {
      slots: [...el.querySelectorAll('.av-slot')].map((slot) => [slot.textContent, slot.className.replace('av-slot', '').trim(), ...spot(slot)]),
      items: [...el.querySelectorAll('.av-item')].map((item) => [item.dataset.key, item.textContent, item.className.replace('av-item', '').trim(), ...spot(item)]),
      size: [el.style.getPropertyValue('--cell'), el.style.height, el.querySelector('.av-track').style.width],
    };
  });
  assert.deepEqual(cells.slots, [['0', 'tone-current', 0, 26], ['1', 'is-empty tone-done', 64, 26], ['2', '', 128, 26], ['3', 'is-dim', 192, 26]]);
  assert.deepEqual(cells.items, [['#0', '3', 'tone-current', 0, 26], ['#2', '5', '', 128, 26], ['#3', '7', 'is-dim', 192, 26]]);
  assert.deepEqual(cells.size, ['56px', '164px', '248px']);
});

test('every position is the one layoutArray gives for the same state, options and width', async () => {
  const page = await open();
  const faults = await page.evaluate(async () => {
    let seed = 5;
    const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    const upTo = (n) => Math.floor(random() * n);
    const some = (chance, field) => (random() < chance ? field() : {});
    const stateOf = (n) => ({
      values: Array.from({ length: n }, () => (random() < 0.2 ? null : upTo(30))),
      ...some(0.6, () => ({ pointers: [{ name: 'i', at: 0, long: random() < 0.3 }, { name: 'j', at: upTo(n) }, { name: 'k', at: upTo(n), long: random() < 0.3 }] })),
      ...some(0.5, () => ({ windows: [{ from: 0, to: upTo(4) - 1 }, { key: 'b', from: 1, to: 2 }] })),
      ...some(0.4, () => ({ floating: [{ id: 'f', value: 1, at: 2 }] })),
      ...some(0.4, () => ({ arrows: [{ from: 0, to: 3, label: 'x' }] })),
    });
    const optionsOf = () => ({ lift: random() < 0.4, arrows: random() < 0.5, showIndices: random() < 0.7, minCells: random() < 0.3 ? 6 : 0, pointerRows: random() < 0.3 ? 2 : 1, headroom: random() < 0.3 ? 10 : 26 });
    const near = (a, b) => a.length === b.length && a.every((n, i) => Math.abs(n - b[i]) < 0.01);
    const found = [];
    for (let run = 0; run < 60; run++) {
      const [state, options] = [stateOf(upTo(12)), optionsOf()];
      const el = await drawn(await mount('ArrayView', options), state);
      const scene = lib.layoutArray(state, { ...options, width: 640 });
      const check = (what, actual, expected) => { if (!near(actual, expected)) found.push({ what, actual, expected, state, options }); };
      const keyed = (selector, key) => el.querySelector(`${selector}[data-key="${key}"]`);
      check('number of slots', [el.querySelectorAll('.av-slot').length], [scene.slots.length]);
      scene.slots.forEach((slot) => check('slot', spot(keyed('.av-slot', slot.index)), [slot.x, slot.y]));
      scene.items.forEach((item) => check('item', spot(keyed('.av-item', item.id)), [item.x, item.y]));
      scene.windows.forEach((box) => {
        const { style } = keyed('.av-window', box.key);
        check('window', [...spot({ style }), parseFloat(style.width), parseFloat(style.height)], [box.x, box.y, box.width, box.height]);
      });
      scene.pointers.forEach((pointer) => {
        const name = keyed('.av-pointer', pointer.name);
        check('pointer', spot(name), [pointer.x, pointer.y]);
        check('long pointer', [Number(name.classList.contains('is-long'))], [Number(pointer.long)]);
      });
      scene.arrows.forEach((arrow) => {
        const path = el.querySelector('.av-arrow path').getAttribute('d').match(/-?[\d.]+/g).map(Number);
        check('arrow', path, [arrow.fromX, arrow.y, arrow.controlX, arrow.controlY, arrow.toX, arrow.y]);
      });
      check('height', [parseFloat(el.style.height)], [scene.height]);
      el.parentElement.remove();
    }
    return found.slice(0, 3);
  });
  assert.deepEqual(faults, []);
});

test('cells shrink to fit the width, down to the smallest size, and grow in fullscreen', async () => {
  const page = await open();
  const sizes = await page.evaluate(async () => {
    const values = Array.from({ length: 10 }, (_, i) => i);
    const cell = (el) => el.style.getPropertyValue('--cell');
    const full = await mount('ArrayView');
    full.el.parentElement.className = 'is-fullscreen';
    return [
      cell(await drawn(await mount('ArrayView', {}, 440), { values })),
      cell(await drawn(await mount('ArrayView', {}, 200), { values })),
      cell(await drawn(full, { values: [1, 2] })),
      cell(await drawn(await mount('ArrayView'), { values: [] })),
    ];
  });
  assert.deepEqual(sizes, ['34px', '30px', '78px', '56px']);
});

test('a new width lays it out again at once, with no transition', async () => {
  const page = await open();
  const after = await page.evaluate(async () => {
    const view = await mount('ArrayView', {}, 640);
    await drawn(view, { values: [1, 2, 3, 4, 5, 6, 7, 8] });
    await wait(400); // what the first drawing started
    const moving = new Set();
    view.el.addEventListener('transitionrun', (event) => { moving.add(event.propertyName); });
    view.el.parentElement.style.width = '320px';
    await wait(100);
    const resized = { cell: view.el.style.getPropertyValue('--cell'), last: spot(view.el.querySelector('[data-key="#7"]')), moving: [...moving] };
    view.update({ values: [1] }, { duration: 0 });
    await wait(100);
    return { ...resized, movesAfterwards: moving.size > 0 };
  });
  assert.deepEqual(after, { cell: '30px', last: [266, 26], moving: [], movesAfterwards: true });
});

test('labels in place of indices, hidden empty cells, no indices at all, and a smallest number of cells', async () => {
  const page = await open();
  const shown = await page.evaluate(async () => {
    const texts = (el) => [...el.querySelectorAll('.av-slot')].map((slot) => `${slot.textContent}${slot.classList.contains('is-hidden') ? ' hidden' : ''}`);
    return [
      texts(await drawn(await mount('ArrayView', { minCells: 4 }), { values: [1, null], indexLabels: ['lo', 'hi'], hideEmpty: true })),
      texts(await drawn(await mount('ArrayView', { showIndices: false }), { values: [1, 2] })),
    ];
  });
  assert.deepEqual(shown, [['lo', 'hi hidden', '2 hidden', '3 hidden'], ['', '']]);
});

test('an item keeps its element as it moves, and pulses only when its value changes', async () => {
  const page = await open();
  const moved = await page.evaluate(async () => {
    const view = await mount('ArrayView', { lift: true });
    await drawn(view, { items: [{ id: 'a', value: 1 }, { id: 'b', value: 2 }] });
    const a = view.el.querySelector('[data-key="a"]');
    const fresh = a.className;
    await drawn(view, { items: [{ id: 'b', value: 2 }, null], floating: [{ id: 'a', value: 9, at: 1, tone: 'new' }] });
    const b = view.el.querySelector('[data-key="b"]');
    return { same: a === view.el.querySelector('[data-key="a"]'), fresh, a: [a.className, a.textContent, ...spot(a)], b: [b.className, ...spot(b)] };
  });
  assert.deepEqual(moved, { same: true, fresh: 'av-item', a: ['av-item is-updated is-floating tone-new', '9', 64, 26], b: ['av-item', 0, 104] });
});

test('what leaves fades for the length of the step, and stays if it comes back first', async () => {
  const page = await open();
  const left = await page.evaluate(async () => {
    const view = await mount('ArrayView');
    await drawn(view, { values: [1, 2, 3] });
    const last = view.el.querySelector('[data-key="#2"]');
    view.update({ values: [1, 2] }, { duration: 60 });
    const leaving = last.classList.contains('is-leaving');
    view.update({ values: [1, 2, 3] }, { duration: 60 });
    await wait(100);
    const back = [last.isConnected, last.className];
    view.update({ values: [1, 2] }, { duration: 60 });
    await wait(100);
    return { leaving, back, gone: !last.isConnected };
  });
  assert.deepEqual(left, { leaving: true, back: [true, 'av-item'], gone: true });
});

test('a window covers its cells, with a label, an icon and a tone; it is empty when it covers none', async () => {
  const page = await open();
  const windows = await page.evaluate(async () => {
    const view = await mount('ArrayView');
    const read = (el) => [...el.querySelectorAll('.av-window')].map((box) => {
      const [icon, text] = box.querySelector('.av-window-label').children;
      return { at: spot(box), width: box.style.width, classes: box.className.replace('av-window', '').trim(), label: box.firstChild.hidden ? null : text.textContent, icon: icon.hidden ? null : icon.innerHTML };
    });
    const one = read(await drawn(view, { values: [1, 2, 3], window: { from: 1, to: 2, label: 'sum 5' } }));
    const two = read(await drawn(view, { values: [1, 2, 3], windows: [{ key: 'a', from: 2, to: 1 }, { key: 'b', from: 0, to: 0, tone: 'found', icon: '<b></b>' }] }));
    return { one, two };
  });
  assert.deepEqual(windows.one, [{ at: [58, 19], width: '132px', classes: 'tone-discovered', label: 'sum 5', icon: null }]);
  assert.deepEqual(windows.two, [
    { at: [122, 19], width: '12px', classes: 'is-empty tone-discovered', label: null, icon: null },
    { at: [-6, 19], width: '68px', classes: 'tone-found', label: '', icon: '<b></b>' },
  ]);
});

test('pointers sharing an index stack up, and the drawing grows with them', async () => {
  const page = await open();
  const pointers = await page.evaluate(async () => {
    const view = await mount('ArrayView');
    const el = await drawn(view, { values: [1, 2], pointers: { i: 1, j: { at: 1, tone: 'compare', label: 'jj' }, end: 2, off: null, start: -1 } });
    const read = [...el.querySelectorAll('.av-pointer')].map((p) => [p.textContent, ...spot(p), p.className.replace('av-pointer', '').trim(), p.style.getPropertyValue('--ptr')]);
    const height = el.style.height;
    await drawn(view, { values: [1, 2], pointers: { i: { at: 0, long: true } } });
    return { read, height, long: [view.el.querySelector('.av-pointer').className, view.el.style.height] };
  });
  assert.deepEqual(pointers.read, [
    ['i', 92, 108, '', 'var(--cyan)'], ['jj', 92, 158, 'is-stacked', 'var(--violet)'],
    ['end', 156, 108, '', 'var(--pink)'], ['start', -36, 108, '', 'var(--cyan)'],
  ]);
  assert.equal(pointers.height, '188px');
  assert.deepEqual(pointers.long, ['av-pointer is-long', '188px']);
});

test('an arrow arcs from one cell to another, with its label over the top', async () => {
  const page = await open();
  const arrows = await page.evaluate(async () => {
    const view = await mount('ArrayView', { arrows: true });
    const el = await drawn(view, { values: [1, 2, 3], arrows: [{ from: 0, to: 2, label: 'jump' }, { from: 2, to: 1, tone: 'found' }] });
    const drawnArrows = [...el.querySelectorAll('.av-arrow')].map((g) => [g.getAttribute('class'), g.querySelector('path').getAttribute('d'), g.querySelector('text')?.textContent ?? null, attrs(g.querySelector('text') ?? g, 'x', 'y')]);
    const head = el.querySelector('polygon').getAttribute('points').match(/-?[\d.]+/g).map((n) => Math.round(Number(n)));
    await drawn(view, { values: [1, 2, 3] });
    return { drawnArrows, head, size: attrs(el.querySelector('.av-arrows'), 'width', 'height'), left: el.querySelectorAll('.av-arrow').length };
  });
  assert.deepEqual(arrows.drawnArrows, [
    ['av-arrow tone-current', 'M28,40 Q92,-20 156,40', 'jump', ['92', '4']],
    ['av-arrow tone-found', 'M156,40 Q124,-8 92,40', null, [null, null]],
  ]);
  assert.deepEqual([arrows.head, arrows.size, arrows.left], [[156, 40, 153, 32, 147, 37], ['184', '46'], 0]);
});

test('an icon is drawn over the value in its cell, never on a floating value', async () => {
  const page = await open();
  const icons = await page.evaluate(async () => {
    const view = await mount('ArrayView', { lift: true });
    const read = () => [...view.el.querySelectorAll('.av-item')].map((item) => [item.dataset.key, item.classList.contains('has-icon'), item.firstChild.innerHTML]);
    await drawn(view, { values: [1, 2], icons: ['<b></b>'], floating: [{ id: 'f', value: 3, at: 0 }] });
    const before = read();
    await drawn(view, { values: [1, 2] });
    return { before, after: read() };
  });
  assert.deepEqual(icons.before, [['#0', true, '<b></b>'], ['#1', false, ''], ['f', false, '']]);
  assert.deepEqual(icons.after, [['#0', false, ''], ['#1', false, '']]);
});

test('a flash pulses its cells each time the step is shown', async () => {
  const page = await open();
  const pulses = await page.evaluate(async () => {
    const view = await mount('ArrayView');
    let started = 0;
    view.el.addEventListener('animationstart', (event) => { if (event.target.classList.contains('av-slot')) started += 1; });
    const flashing = () => [...view.el.querySelectorAll('.is-flash')].map((slot) => slot.dataset.key);
    view.update({ values: [1, 2, 3], flash: [1, 9] }, { duration: 0 });
    const first = flashing();
    await wait(60);
    view.update({ values: [1, 2, 3], flash: [1] }, { duration: 0 });
    await wait(60);
    return { first, started };
  });
  assert.deepEqual(pulses, { first: ['1'], started: 2 });
});

test('cells are filled by the option, and a step may say otherwise', async () => {
  const page = await open();
  const filled = await page.evaluate(async () => {
    const view = await mount('ArrayView', { filled: true });
    const read = () => view.el.classList.contains('av--filled');
    const before = read();
    await drawn(view, { values: [1], filled: false });
    const off = read();
    await drawn(view, { values: [1] });
    return [before, off, read()];
  });
  assert.deepEqual(filled, [true, false, true]);
});

test('a subclass may change the gap between steps and draw over the arrows (the DSA lab does)', async () => {
  const page = await open();
  const drawing = await page.evaluate(async () => {
    class Sections extends lib.ArrayView {
      update(state = {}, ctx = {}) {
        this.opts.gap = state.sections ? 0 : 8;
        super.update(state, ctx);
      }

      renderArrows(arrows, geometry) {
        super.renderArrows(arrows, geometry);
        for (const text of this.arrowsSvg.querySelectorAll('text')) text.setAttribute('y', '24');
      }
    }
    const view = await mount(Sections, { arrows: true });
    const last = () => spot(view.el.querySelector('[data-key="#2"]'))[0];
    await drawn(view, { values: [1, 2, 3], sections: true, arrows: [{ from: 0, to: 1, label: 'x' }] });
    const touching = last();
    const label = view.el.querySelector('.av-arrow text').getAttribute('y');
    await drawn(view, { values: [1, 2, 3] });
    return { touching, label, apart: last() };
  });
  assert.deepEqual(drawing, { touching: 112, label: '24', apart: 128 });
});
