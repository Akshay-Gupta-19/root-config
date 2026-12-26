// The visualizer (src/visualizer.ts) in a real browser: the box's parts, the code column and the
// page's form in every mode, the "?" list, fitting the screen, the keys, loading another run. The
// views are two tiny ones that note what they were asked to draw.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { settle, startBrowser, texts } from '../../../../test/browser/harness.js';

const open = await startBrowser();
const CSS = ['visual-lab/css/tokens.css', 'visual-lab/css/visual-lab.css', 'lab-player/css/player.css', 'lab-player/css/themes.css'];
const HTML = '<form><p id="question">How many?</p><input id="n" value="3"></form><div id="root"></div>';
const CODE = 'int a = 1;\nint b = 2;\nreturn a + b;';
const FRAMES = [
  { note: 'Start with **a**', line: 1, vars: { a: 1 }, tone: 'info', state: { arr: { height: 60 }, map: {} } },
  { note: 'Now b', line: [2, 3], vars: { a: 1, b: 2 }, tone: 'success', state: { arr: { height: 200 }, map: {} }, op: 'add(b)' },
  { note: 'Still adding', line: 3, vars: { a: 5, b: 2 }, tone: 'info', state: { arr: { height: 100, follow: true }, map: {} }, op: 'add(b)' },
  { note: 'Done', line: null, vars: {}, tone: 'info', state: { arr: { height: 100 }, map: {} }, op: null },
];

/** A page with a visualizer. `question` and `noForm` pick what the page's form gives it. */
async function labPage({ viewport, frames = FRAMES, question = false, noForm = false, ...config } = {}) {
  const page = await open({ css: CSS, html: noForm ? '<div id="root"></div>' : HTML, viewport });
  await page.evaluate(async ({ config, frames, question }) => {
    const { createVisualizer } = await import('/packages/lab-player/dist/index.js');
    window.drawn = [];
    window.logs = [];
    const view = (key) => {
      const el = document.createElement('div');
      return {
        el,
        update(state, ctx) {
          window.drawn.push({ key, state, ...ctx });
          el.style.height = `${state?.height ?? 20}px`;
          el.innerHTML = state?.follow ? '<i class="vz-follow">here</i>' : '';
        },
      };
    };
    const { withLog, ...rest } = config;
    window.viz = createVisualizer(document.getElementById('root'), {
      title: 'Adding', subtitle: 'Two numbers', legend: [{ tone: 'current', label: 'Now' }],
      complexity: [{ label: 'Time', value: 'O(1)' }],
      panels: [{ key: 'arr', component: view('arr'), title: 'Array' }, { key: 'map', component: view('map'), wide: true, className: 'mine' }],
      ...rest, frames,
      ...(question ? { question: document.getElementById('question') } : {}),
      ...(withLog ? { stepLog: (log) => window.logs.push(log) } : {}),
    });
  }, { config: { code: CODE, ...config }, frames, question });
  return page;
}

const tool = (page, name) => page.locator(`[data-tool="${name}"]`);
const shows = (page, selector) => page.locator(selector).isVisible();
const press = async (page, ...keys) => {
  await page.locator('.vz').focus();
  for (const key of keys) await page.keyboard.press(key);
};
/** Waits until the box is in a mode (its class), or out of it. */
const entered = (page, name) => page.locator(`.vz.${name}`).waitFor();
const left = (page, name) => page.locator(`.vz:not(.${name})`).waitFor();
const SPEED = '[aria-label="Playback speed"]';
const step = (page) => page.locator('.vz-note-step').textContent();

test('the box shows the title, chips, panels, legend, note, code and variables of the first step', async () => {
  const page = await labPage();
  assert.equal(await page.locator('.vz-title').textContent(), 'Adding');
  assert.equal(await page.locator('.vz-subtitle').textContent(), 'Two numbers');
  assert.deepEqual(await texts(page, '.vz-chip'), ['TimeO(1)']);
  assert.deepEqual(await texts(page, '.vz-panel-title'), ['Array']);
  assert.deepEqual(await page.locator('.vz-panel').evaluateAll((els) => els.map((el) => [el.dataset.panel, el.classList.contains('is-wide'), el.classList.contains('mine')])), [['arr', false, false], ['map', true, true]]);
  assert.deepEqual(await texts(page, '.vz-legend li'), ['Now']);
  assert.equal(await step(page), '1/4');
  assert.equal(await page.locator('.vz-note-text').innerHTML(), 'Start with <b>a</b>');
  assert.deepEqual(await texts(page, '.vz-code li.is-current'), ['int a = 1;']);
  assert.deepEqual(await texts(page, '.vz-var'), ['a1']);
  assert.equal(await page.locator('.vz-body').evaluate((el) => el.classList.contains('has-side')), true);
  assert.deepEqual(page.errors, []);
});

test('each step draws every panel, instantly on a load or a jump and animated one step on', async () => {
  const page = await labPage();
  const last = () => page.evaluate(() => window.drawn.filter((d) => d.key === 'arr').at(-1));
  assert.deepEqual(await last(), { key: 'arr', state: FRAMES[0].state.arr, duration: 0, instant: true, direction: 0, index: 0 });
  await page.evaluate(() => window.viz.player.next());
  assert.deepEqual(await last(), { key: 'arr', state: FRAMES[1].state.arr, duration: 650, instant: false, direction: 1, index: 1 });
  assert.equal(await page.locator('.vz-note').getAttribute('data-tone'), 'success');
  assert.deepEqual(await texts(page, '.vz-code li.is-current'), ['int b = 2;', 'return a + b;']);
  assert.deepEqual(await texts(page, '.vz-var.is-changed'), [], 'b is new, a is the same');
  await page.evaluate(() => window.viz.player.next());
  assert.deepEqual(await texts(page, '.vz-var.is-changed'), ['a5']);
  await page.evaluate(() => window.viz.player.seek(0));
  await page.evaluate(() => window.viz.player.seek(3));
  const jumped = await last();
  assert.deepEqual([jumped.duration, jumped.instant, jumped.direction], [0, true, 1]);
  await settle(page);
  assert.equal(await page.locator('.vz').evaluate((el) => el.classList.contains('is-instant')), false);
  assert.equal(await shows(page, '.vz-vars-panel'), false, 'no variables, no panel');
});

test('the speed shortens the step, which never outlasts its interval; reduced motion makes it 0', async () => {
  const page = await labPage({ interval: 800 });
  const length = () => page.locator('.vz').evaluate((el) => el.style.getPropertyValue('--viz-dur'));
  assert.equal(await length(), '640ms');
  await page.locator(SPEED).selectOption('2');
  assert.equal(await length(), '320ms');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator(SPEED).selectOption('1');
  assert.equal(await length(), '0ms');
  await page.evaluate(() => window.viz.player.play());
  assert.equal(await page.locator('.vz').evaluate((el) => el.classList.contains('is-playing')), true);
});

test('the motion setting eases the box and scales its steps', async () => {
  const page = await labPage();
  const box = () => page.locator('.vz').evaluate((el) => [el.dataset.motion, el.style.getPropertyValue('--ease') !== '', el.style.getPropertyValue('--viz-dur')]);
  assert.deepEqual(await box(), ['smooth', false, '650ms']);
  await page.evaluate(async () => {
    const { setMotion, setMotionAllowed } = await import('/packages/lab-player/dist/index.js');
    setMotionAllowed(true);
    setMotion('crisp');
  });
  const [motion, eased, length] = await box();
  assert.deepEqual([motion, eased], ['crisp', true]);
  assert.ok(Number.parseInt(length, 10) < 650);
});

test('the operation pops up when it changes, stays while it is the same, and keeps its row all run', async () => {
  const page = await labPage();
  const op = page.locator('.vz-op-text');
  const state = () => op.evaluate((el) => [el.textContent, el.classList.contains('is-popping'), el.classList.contains('is-empty')]);
  assert.equal(await shows(page, '.vz-op'), true);
  assert.deepEqual(await state(), ['', false, true]);
  await page.evaluate(() => window.viz.player.next());
  assert.deepEqual(await state(), ['add(b)', true, false]);
  await page.waitForFunction(() => !document.querySelector('.vz-op-text').classList.contains('is-popping'));
  await page.evaluate(() => window.viz.player.next());
  assert.deepEqual(await state(), ['add(b)', false, false]);
  await page.evaluate(() => window.viz.player.next());
  assert.deepEqual(await state(), ['', false, true]);
  await page.evaluate(() => window.viz.player.seek(1));
  assert.deepEqual(await state(), ['add(b)', false, false], 'a jump shows it without the pop');
});

test('load replaces the run: titles, legend, code, marks, the call and the notes', async () => {
  const page = await labPage();
  await page.evaluate(() => {
    const step = (note) => ({ note, line: null, vars: {}, tone: 'info', state: {} });
    window.viz.load([step(''), step('')], {
      title: 'Second', subtitle: '', legend: [], complexity: [], panelTitles: { arr: 'Numbers', nope: 'x' },
      code: 'x();\ny();', codeTitle: 'Bug', marks: { bug: 1, fix: [2] }, op: 'run(2)',
    });
  });
  assert.equal(await page.locator('.vz-title').textContent(), 'Second');
  assert.equal(await shows(page, '.vz-subtitle'), false);
  assert.equal(await shows(page, '.vz-legend'), false);
  assert.equal(await page.locator('.vz-chip').count(), 0);
  assert.deepEqual(await texts(page, '.vz-panel-title'), ['Numbers']);
  assert.equal(await page.locator('.vz-code-head > span').first().textContent(), 'Bug');
  assert.deepEqual([await texts(page, '.vz-code li.is-bug'), await texts(page, '.vz-code li.is-fix')], [['x();'], ['y();']]);
  assert.equal(await page.locator('.vz-op-text').textContent(), 'run(2)');
  assert.equal(await shows(page, '.vz-note'), false, 'a run without notes hides the note');
  assert.equal(await page.locator('.vz-counter').textContent(), 'Step 1 / 2');
  await page.evaluate(() => window.viz.load([{ note: 'n', line: null, vars: {}, tone: 'info', state: {} }], { code: '' }));
  assert.equal(await page.locator('.vz-body').evaluate((el) => el.classList.contains('has-side')), false);
  assert.equal(await shows(page, '.vz-op'), false, 'no step has an operation: no row');
  assert.equal(await tool(page, 'code').isHidden(), true);
});

test('the keys play the run, but not while typing, on a button, or with Ctrl', async () => {
  const page = await labPage();
  await press(page, 'ArrowRight', 'ArrowRight');
  assert.equal(await step(page), '3/4');
  await press(page, 'ArrowLeft');
  assert.equal(await step(page), '2/4');
  await press(page, 'End');
  assert.equal(await step(page), '4/4');
  await press(page, 'Home');
  assert.equal(await step(page), '1/4');
  await press(page, 'Control+End', 'Control+ArrowRight');
  assert.equal(await step(page), '1/4');
  await page.locator(SPEED).focus();
  await page.keyboard.press('End');
  await page.locator('[data-action="next"]').focus();
  await page.keyboard.press('End');
  assert.equal(await step(page), '1/4');
  await press(page, ' ');
  assert.equal(await page.evaluate(() => window.viz.player.playing), true);
});

describe('the code column', () => {
  const codeShown = (page) => shows(page, '.vz-side');

  test('H hides and shows it on the page', async () => {
    const page = await labPage();
    await press(page, 'h');
    assert.equal(await codeShown(page), false);
    await press(page, 'H');
    assert.equal(await codeShown(page), true);
  });

  test('fullscreen keeps the window\'s choice; the recording frame opens without it; leaving brings the choice back', async () => {
    const page = await labPage();
    await press(page, 'f');
    await entered(page, 'is-fullscreen');
    assert.equal(await codeShown(page), true);
    await press(page, 'v');
    await entered(page, 'is-recording');
    assert.equal(await codeShown(page), false);
    await press(page, 'h');
    assert.equal(await codeShown(page), true);
    await press(page, 'v');
    await left(page, 'is-fullscreen');
    assert.equal(await codeShown(page), true);
    await press(page, 'h', 'f');
    await entered(page, 'is-fullscreen');
    assert.equal(await codeShown(page), false, 'hidden on the page, hidden in fullscreen');
  });

  test('code fullscreen always shows it, without the H button', async () => {
    const page = await labPage();
    await press(page, 'h', 'c');
    await entered(page, 'is-code-view');
    assert.equal(await codeShown(page), true);
    assert.equal(await tool(page, 'code').isHidden(), true);
    await press(page, 'b');
    await entered(page, 'is-recording');
    assert.equal(await codeShown(page), true);
    await press(page, 'b');
    await left(page, 'is-fullscreen');
    assert.equal(await codeShown(page), false);
  });

  test('without code or variables there is none', async () => {
    const page = await labPage({ code: '', showVars: false });
    assert.equal(await codeShown(page), false);
    assert.equal(await tool(page, 'code').isHidden(), true);
  });
});

describe('the page\'s form', () => {
  const home = (page) => page.evaluate(() => [document.querySelector('.vz-fs-inputs form') ? 'inside' : 'page', document.querySelector('.vz-fs-question #question') ? 'inside' : 'page']);

  test('I hides and shows the inputs on the page', async () => {
    const page = await labPage();
    await press(page, 'i');
    assert.equal(await shows(page, '#n'), false);
    await press(page, 'i');
    assert.equal(await shows(page, '#n'), true);
  });

  test('fullscreen takes the inputs and the question in, and puts them back where they were', async () => {
    const page = await labPage({ question: true });
    assert.equal(await tool(page, 'question').isHidden(), true);
    await press(page, 'f');
    await entered(page, 'is-fullscreen');
    assert.deepEqual(await home(page), ['inside', 'inside']);
    assert.deepEqual([await shows(page, '#n'), await shows(page, '#question')], [true, false]);
    await press(page, 'q');
    assert.equal(await shows(page, '#question'), true);
    await press(page, 'i');
    assert.deepEqual([await shows(page, '#n'), await shows(page, '#question')], [false, true]);
    await press(page, 'v');
    await entered(page, 'is-recording');
    assert.deepEqual([await shows(page, '#n'), await shows(page, '#question')], [false, false], 'a new mode starts over');
    await press(page, 'v');
    await left(page, 'is-fullscreen');
    assert.deepEqual(await home(page), ['page', 'page']);
    assert.equal(await page.evaluate(() => document.querySelector('form').firstElementChild.id), 'question');
    assert.equal(await page.evaluate(() => document.querySelector('form').nextElementSibling.id), 'root');
    assert.deepEqual([await shows(page, '#n'), await shows(page, '#question')], [true, true]);
  });

  test('code fullscreen starts without the inputs', async () => {
    const page = await labPage({ question: true });
    await press(page, 'c');
    await entered(page, 'is-code-view');
    assert.deepEqual([await shows(page, '#n'), await shows(page, '#question')], [false, false]);
    await press(page, 'i');
    assert.equal(await shows(page, '#n'), true);
  });

  test('a page without a form has no inputs button, and one before the box is taken by itself', async () => {
    assert.equal(await tool(await labPage({ noForm: true }), 'inputs').isHidden(), true);
    assert.equal(await tool(await labPage(), 'inputs').isVisible(), true);
    assert.equal(await tool(await labPage({ inputs: null }), 'inputs').isHidden(), true);
  });
});

test('in fullscreen the bar shows the topic and the run\'s title, one of them when they are the same', async () => {
  const page = await labPage({ topic: 'Arrays' });
  const bar = async () => [await page.locator('.vz-fs-topic').textContent(), await page.locator('.vz-fs-title').textContent()];
  assert.equal(await shows(page, '.vz-fs-bar'), false);
  await press(page, 'f');
  await entered(page, 'is-fullscreen');
  assert.equal(await shows(page, '.vz-fs-bar'), true);
  assert.equal(await shows(page, '.vz-header'), false);
  assert.deepEqual(await bar(), ['Arrays', 'Adding']);
  await page.evaluate(() => window.viz.load([], { title: 'Arrays' }));
  assert.deepEqual(await bar(), ['Arrays', '']);
  assert.deepEqual(await (async (p) => [await p.locator('.vz-fs-topic').textContent(), await p.locator('.vz-fs-title').textContent()])(await labPage()), ['Adding', '']);
});

describe('the "?" list', () => {
  async function listed(page) {
    await press(page, '?');
    const groups = await page.locator('.vz-keys-group').evaluateAll((els) => els.map((el) => [el.querySelector('h3').textContent, [...el.querySelectorAll('dt')].map((dt) => dt.textContent)]));
    await page.keyboard.press('Escape');
    return Object.fromEntries(groups);
  }
  const PLAYBACK = ['Space', '←', '→', 'Home', 'End'];
  const ALWAYS = ['Ctrl←', 'Ctrl→', 'Esc', '?'];

  test('names every key that works with everything on', async () => {
    const page = await labPage({ question: true, prompter: true });
    assert.deepEqual(await listed(page), {
      Playback: PLAYBACK, View: ['F', 'V', 'C', 'B', 'H', 'I', 'Q', ...ALWAYS], Webcam: ['W', 'M', 'Z'], Teleprompter: ['T', 'E'],
    });
  });

  test('leaves out what this page or mode does not have', async () => {
    const bare = await labPage({ noForm: true, code: '', showVars: false, webcam: false });
    assert.deepEqual(await listed(bare), { Playback: PLAYBACK, View: ['F', 'V', ...ALWAYS] });
    const page = await labPage({ prompter: true });
    await press(page, 'b');
    await entered(page, 'is-recording');
    const inFrame = await listed(page);
    assert.deepEqual(inFrame.View, ['F', 'V', 'C', 'B', 'I', ...ALWAYS], 'no H in code fullscreen');
    assert.equal(inFrame.Teleprompter, undefined);
  });
});

test('the toolbar holds the tools that are on, in order', async () => {
  const tools = (page) => page.locator('.vz-tools > *').evaluateAll((els) => els.map((el) => el.dataset.tool ?? el.className));
  const bare = await tools(await labPage({ webcam: false }));
  const full = await tools(await labPage({ prompter: true, withLog: true }));
  assert.deepEqual(bare.slice(-6), ['code', 'inputs', 'question', 'fullscreen', 'recording', 'shortcuts']);
  assert.equal(full.length, bare.length + 3);
  assert.deepEqual(full.slice(3), bare);
  const label = (page) => page.locator('.vz').getAttribute('aria-label');
  assert.match(await label(await labPage({ prompter: true })), /W webcam, T teleprompter, question mark/);
  assert.match(await label(await labPage()), /W webcam, question mark/);
});

test('the teleprompter and the step log follow the run', async () => {
  const frames = FRAMES.map((frame, i) => ({ ...frame, prompt: [`Point ${i + 1}`] }));
  const page = await labPage({ prompter: { open: true }, withLog: true, frames });
  const band = page.locator('.vz-frame > :nth-child(2)');
  assert.match(await band.textContent(), /Point 1/);
  await tool(page, 'step-log').click();
  await page.evaluate(() => window.viz.player.next());
  assert.match(await band.textContent(), /Point 2/);
  assert.equal(await page.locator('.vz-log-count').textContent(), '2');
  await tool(page, 'step-log').click();
  const [log] = await page.evaluate(() => window.logs);
  assert.deepEqual(log.runs, [{ name: 'Adding', titles: ['', 'add(b)', 'add(b)', ''] }]);
  assert.deepEqual(log.steps.map(({ step, title }) => [step, title]), [[1, ''], [2, 'add(b)']]);
});

describe('fitting the screen', () => {
  const zoom = (page) => page.locator('.vz-main').evaluate((el) => el.style.zoom);
  const tall = FRAMES.map((frame, i) => ({ ...frame, state: { ...frame.state, arr: { height: [300, 900, 320, 300][i], follow: i === 2 } } }));

  test('fullscreen shrinks the stage until the tallest step fits, and lets go afterwards', async () => {
    const page = await labPage({ frames: tall });
    await press(page, 'f');
    await page.waitForFunction(() => Number(document.querySelector('.vz-main').style.zoom) > 0);
    await page.waitForFunction(() => {
      const body = document.querySelector('.vz-body');
      window.viz.player.seek(1);
      return body.scrollHeight <= body.clientHeight + 5; // it stops after a few tries, a hair off
    });
    assert.ok(Number(await zoom(page)) < 1);
    await press(page, 'f');
    await left(page, 'is-fullscreen');
    await page.waitForFunction(() => document.querySelector('.vz-main').style.zoom === '');
  });

  test('measuring leaves the step on screen as it was', async () => {
    const page = await labPage({ frames: tall });
    await page.evaluate(() => window.viz.player.seek(2));
    await press(page, 'f');
    await page.waitForFunction(() => Number(document.querySelector('.vz-main').style.zoom) > 0);
    assert.equal(await step(page), '3/4');
    assert.equal(await page.locator('.vz-panel[data-panel="arr"] > div').evaluate((el) => el.style.height), '320px');
  });

  test('fit "width" keeps the size in fullscreen and scrolls to what a step marks', async () => {
    const high = FRAMES.map((frame, i) => ({ ...frame, state: { map: { height: 1800 }, arr: { height: 400, follow: i === 2 } } }));
    const page = await labPage({ frames: high, fit: 'width' });
    await page.evaluate(() => { document.querySelector('.vz-stage').style.display = 'flex'; document.querySelector('.vz-stage').style.flexDirection = 'column-reverse'; });
    await press(page, 'f');
    await entered(page, 'is-fullscreen');
    await page.waitForTimeout(200); // nothing is supposed to happen, so there is nothing to wait for
    assert.equal(await zoom(page), '');
    const scrolled = () => page.locator('.vz-body').evaluate((el) => el.scrollTop);
    assert.equal(await scrolled(), 0);
    await page.evaluate(() => window.viz.player.seek(2));
    await page.waitForFunction(() => {
      const mark = document.querySelector('.vz-follow').getBoundingClientRect();
      const body = document.querySelector('.vz-body').getBoundingClientRect();
      return mark.top >= body.top && mark.bottom <= body.bottom;
    });
    assert.ok((await scrolled()) > 0);
  });
});
