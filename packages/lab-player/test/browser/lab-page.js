// What the player's browser tests share: a page with a visualizer (two tiny views that note what they
// were asked to draw, in `window.drawn`), its run of four steps, and how to press and look.

const CSS = ['visual-lab/css/tokens.css', 'visual-lab/css/visual-lab.css', 'lab-player/css/player.css', 'lab-player/css/themes.css'];
const HTML = '<form><p id="question">How many?</p><input id="n" value="3"></form><div id="root"></div>';

export const CODE = 'int a = 1;\nint b = 2;\nreturn a + b;';
export const FRAMES = [
  { note: 'Start with **a**', line: 1, vars: { a: 1 }, tone: 'info', state: { arr: { height: 60 }, map: {} } },
  { note: 'Now b', line: [2, 3], vars: { a: 1, b: 2 }, tone: 'success', state: { arr: { height: 200 }, map: {} }, op: 'add(b)' },
  { note: 'Still adding', line: 3, vars: { a: 5, b: 2 }, tone: 'info', state: { arr: { height: 100, follow: true }, map: {} }, op: 'add(b)' },
  { note: 'Done', line: null, vars: {}, tone: 'info', state: { arr: { height: 100 }, map: {} }, op: null },
];

/**
 * Opens pages with a visualizer in them. `question` and `noForm` pick what the page's form gives it,
 * `withLog` turns the step log on (`window.logs`); `before` runs in the page first (a string of code, to
 * swap a browser API); the rest is `createVisualizer`'s configuration.
 */
export const labPages = (open) => async ({ viewport, before, noForm = false, ...options } = {}) => {
  const page = await open({ css: CSS, html: noForm ? '<div id="root"></div>' : HTML, viewport });
  if (before) await page.evaluate(before);
  await mountLab(page, options);
  return page;
};

/** Mounts the visualizer in a page that has none yet (a new one, or one just reloaded). */
export async function mountLab(page, { frames = FRAMES, question = false, withLog = false, ...config } = {}) {
  await page.evaluate(async ({ config, frames, question, withLog }) => {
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
    window.viz = createVisualizer(document.getElementById('root'), {
      title: 'Adding', subtitle: 'Two numbers', legend: [{ tone: 'current', label: 'Now' }],
      complexity: [{ label: 'Time', value: 'O(1)' }],
      panels: [{ key: 'arr', component: view('arr'), title: 'Array' }, { key: 'map', component: view('map'), wide: true, className: 'mine' }],
      ...config, frames,
      ...(question ? { question: document.getElementById('question') } : {}),
      ...(withLog ? { stepLog: (log) => window.logs.push(log) } : {}),
    });
  }, { config: { code: CODE, ...config }, frames, question, withLog });
}

export const SPEED = '[aria-label="Playback speed"]';
export const tool = (page, name) => page.locator(`[data-tool="${name}"]`);
export const shows = (page, selector) => page.locator(selector).isVisible();

/** Presses keys with the focus on the box. */
export async function press(page, ...keys) {
  await page.locator('.vz').focus();
  for (const key of keys) await page.keyboard.press(key);
}

/** Waits until the box is in a mode (its class), or out of it. */
export const entered = (page, name) => page.locator(`.vz.${name}`).waitFor();
export const left = (page, name) => page.locator(`.vz:not(.${name})`).waitFor();
