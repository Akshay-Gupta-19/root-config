// The helpers views are built from (src/dom.ts, src/tween.ts) in a real browser: building elements,
// tones and one-shot classes, matching children by key, watching a width, and the numeric tween.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { viewPages } from './view-page.js';

/* global lib, wait -- in the page: view-page.js */

const open = await viewPages();

describe('building elements', () => {
  test('h and s set attributes, styles and listeners, and leave out what is empty', async () => {
    const page = await open();
    const built = await page.evaluate(() => {
      let clicks = 0;
      const el = lib.h('button', { class: 'a', hidden: false, title: null, lang: undefined, disabled: true, 'data-on': true, tabindex: 0, style: { color: 'red', '--gap': '4px' }, onclick: () => { clicks += 1; } },
        'one', null, false, [lib.h('b', {}, 'two'), [undefined, 'three']]);
      el.disabled = false;
      el.click();
      const plain = lib.h('i', { style: 'color: blue' });
      const line = lib.s('g', { class: 'g' }, lib.s('line', { x1: 0 }));
      return { html: el.outerHTML, clicks, plain: plain.outerHTML, svg: [line.namespaceURI, line.firstChild.namespaceURI, line.outerHTML] };
    });
    assert.deepEqual(built, {
      html: '<button class="a" data-on="" tabindex="0" style="color: red; --gap: 4px;">one<b>two</b>three</button>', clicks: 1, plain: '<i style="color: blue"></i>',
      svg: ['http://www.w3.org/2000/svg', 'http://www.w3.org/2000/svg', '<g class="g"><line x1="0"></line></g>'],
    });
  });

  test('setTone swaps the tone alone; setAttrs sets several; replayClass and playEnter run and leave', async () => {
    const page = await open();
    const seen = await page.evaluate(() => {
      const el = lib.h('div', { class: 'x tone-a tone-b' });
      const classes = [];
      const note = () => classes.push(el.className);
      lib.setTone(el, 'done'); note();
      lib.setTone(el, null); note();
      lib.replayClass(el, 'is-flash'); note();
      lib.replayClass(el, 'is-flash'); note();
      lib.playEnter(el); note();
      lib.setAttrs(el, { 'data-a': 1, title: 't' });
      return [...classes, el.dataset.a, el.title];
    });
    assert.deepEqual(seen, ['x tone-done', 'x', 'x is-flash', 'x is-flash', 'x is-flash', '1', 't']);
  });

  test('text for a note is escaped, then `code` and **bold** are let through', async () => {
    const page = await open();
    const text = await page.evaluate(() => [lib.richText('`a<b` is **"big"** & \'c\''), lib.richText(null), lib.escapeHtml(5)]);
    assert.deepEqual(text, ['<code>a&lt;b</code> is <b>&quot;big&quot;</b> &amp; &#39;c&#39;', '', '5']);
  });
});

describe('syncKeyed', () => {
  test('children are matched by key: made once, updated each time, told their index and whether they are new', async () => {
    const page = await open();
    const log = await page.evaluate(() => {
      const [box, log] = [lib.h('div'), []];
      const sync = (items) => lib.syncKeyed(box, items, {
        key: (item) => item, create: (item, i) => { log.push(`create ${item}@${i}`); return lib.h('i'); }, update: (el, item, ...told) => { log.push(`update ${item} ${told.join()}`); },
      });
      sync(['a', 'b']);
      const a = box.firstChild;
      sync(['c', 'a']);
      return [...log, a === box.querySelector('[data-key="a"]'), [...box.children].map((el) => `${el.dataset.key} ${el.className}`.trim()).join()];
    });
    assert.deepEqual(log, ['create a@0', 'update a 0,true', 'create b@1', 'update b 1,true', 'create c@0', 'update c 0,true', 'update a 1,false', true, 'a,b is-leaving,c']);
  });

  test('a child that leaves is removed after exitMs, unless its key is back by then', async () => {
    const page = await open();
    const seen = await page.evaluate(async () => {
      const box = lib.h('div');
      const sync = (items) => lib.syncKeyed(box, items, { key: (item) => item, exitMs: 40, create: () => lib.h('i'), update: () => undefined });
      const keys = () => [...box.children].map((el) => `${el.dataset.key} ${el.className}`.trim()).join();
      sync(['a', 'b']);
      const b = box.lastChild;
      sync(['a']);
      const leaving = keys();
      sync(['a', 'b']);
      await wait(80);
      const back = [keys(), b === box.lastChild];
      const { setTimeout } = window;
      let timers = 0;
      window.setTimeout = (...args) => { timers += 1; return setTimeout(...args); };
      sync(['a']);
      sync(['a']); // a second step without it doesn't start its leaving again
      window.setTimeout = setTimeout;
      await wait(80);
      return [leaving, ...back, timers, keys()];
    });
    assert.deepEqual(seen, ['a,b is-leaving', 'a,b', true, 1, 'a']);
  });
});

test('withoutTransitions switches them off for the change alone; onResize tells each new width until stopped', async () => {
  const page = await open();
  const seen = await page.evaluate(async () => {
    const el = lib.h('div', { style: 'width: 100px' });
    document.body.append(el);
    let during;
    lib.withoutTransitions(el, () => { during = el.className; });
    const widths = [];
    const stop = lib.onResize(el, (width) => widths.push(width));
    const set = async (width) => { el.style.width = `${width}px`; await wait(50); };
    await set(100.2);
    await set(100.4);
    await set(150);
    stop();
    await set(200);
    return [during, el.className, widths];
  });
  assert.deepEqual(seen, ['no-anim', '', [100, 150]]);
});

describe('tween', () => {
  test('it draws the start at once, eases on, and always lands on the end', async () => {
    const page = await open();
    const frames = await page.evaluate(async () => {
      const seen = [];
      lib.tween(100, (t) => seen.push(t));
      const atOnce = [...seen];
      await wait(200);
      return { atOnce, last: seen.at(-1), ends: seen.filter((t) => t === 1).length, between: seen.some((t) => t > 0 && t < 1) };
    });
    assert.deepEqual(frames, { atOnce: [0], last: 1, ends: 1, between: true });
  });

  test('with no duration it draws the end alone; cancelled, it draws nothing more', async () => {
    const page = await open();
    const seen = await page.evaluate(async () => {
      const [instant, stopped] = [[], []];
      lib.tween(0, (t) => instant.push(t))();
      const cancel = lib.tween(60, (t) => stopped.push(t));
      cancel();
      await wait(150);
      return [instant, stopped];
    });
    assert.deepEqual(seen, [[1], [0]]);
  });

  test('it lands on the end even where animation frames don\'t run (a tab in the background)', async () => {
    const page = await open();
    const seen = await page.evaluate(async () => {
      window.requestAnimationFrame = () => 0;
      const seen = [];
      lib.tween(40, (t) => seen.push(t));
      await wait(160);
      return seen;
    });
    assert.deepEqual(seen, [0, 1]);
  });

  test('it eases with the motion in use, asked anew for each tween', async () => {
    const page = await open();
    const seen = await page.evaluate(async () => {
      const run = async () => { const seen = new Set(); lib.tween(60, (t) => seen.add(t)); await wait(150); return [...seen]; };
      const before = lib.motionEase() === lib.easeOutQuint;
      let ease = () => 0.25;
      lib.setMotionEase(() => ease);
      const first = await run();
      ease = () => 0.75;
      return [before, first, await run()];
    });
    assert.deepEqual(seen, [true, [0, 0.25, 1], [0, 0.75, 1]]);
  });
});
