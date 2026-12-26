// The page the view tests share: the built package as `window.lib` with its styles, and a box of a
// known width to draw in. A test draws inside `page.evaluate` with these (all in `window`):
// - `mount(name, options, width)`: a new view on the page, once it has measured its box
// - `drawn(view, state, duration = 0)`: updates it and waits until what left is gone
// - `spot(el)`: an element's `translate` as numbers; `attrs(el, ...names)`: its attributes
// - `picture(el)`: everything drawn, as text, without one-shot animation classes
import { startBrowser } from '../../../../test/browser/harness.js';

const CSS = ['visual-lab/css/tokens.css', 'visual-lab/css/visual-lab.css'];

/** Starts Chromium for a test file; the function it returns opens a new page. */
export async function viewPages() {
  const open = await startBrowser();
  return async () => {
    const page = await open({ css: CSS });
    await page.evaluate(installHelpers);
    return page;
  };
}

/** Runs in the page: must not use anything from this file. */
async function installHelpers() {
  const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
  const measured = () => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
  const ONE_SHOT = new Set(['is-updated', 'is-flash', 'is-entering']);

  window.lib = await import('/packages/visual-lab/dist/index.js');
  window.wait = wait;
  window.mount = async (name, options, width = 640) => {
    const box = document.createElement('div');
    box.style.width = `${width}px`;
    document.getElementById('host').append(box);
    const View = typeof name === 'string' ? window.lib[name] : name;
    const view = new View(options);
    box.append(view.el);
    await measured();
    return view;
  };
  window.drawn = async (view, state, duration = 0) => {
    view.update(state, { duration });
    await wait(duration + 5);
    return view.el;
  };
  window.spot = (el) => {
    // The browser writes a sum its own way: calc(-50% - 36px).
    const [x, y = 0] = el.style.translate.replace(/([-+]) /g, '$1').match(/-?[\d.]+(?=px)/g).map(Number);
    return [x, y];
  };
  window.attrs = (el, ...names) => names.map((name) => el.getAttribute(name));

  // Moving from one place to another ends within a rounding error of it.
  const rounded = (text) => text.replace(/-?\d+\.\d+/g, (n) => String(Number(Number(n).toFixed(6))));
  const attribute = ({ name, value }) => {
    if (name === 'id' || name === 'clip-path') return `${name}`; // a new one for every view
    const text = name === 'class' ? value.split(/\s+/).filter((c) => c && !ONE_SHOT.has(c)).sort().join(' ') : rounded(value);
    return text === '' ? '' : `${name}=${text}`; // an emptied style or class is no style or class
  };
  window.picture = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return node.data;
    const inside = [...node.childNodes].map(window.picture);
    // An array's cells, and a node's icon and badge, have places of their own: their order shows nothing.
    if (node.matches('.av-layer, .nl-node')) inside.sort();
    return `<${node.localName} ${[...node.attributes].map(attribute).filter(Boolean).sort().join(' ')}>${inside.join('')}</>`;
  };
}
