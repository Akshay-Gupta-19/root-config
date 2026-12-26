// The side column's panels and the message block in a real browser: code lines, marks, copying and text
// size (src/code-panel.ts), variables (src/vars-panel.ts), the callout (src/callout-view.ts).
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser, texts } from '../../../../test/browser/harness.js';
import { labPages, mountLab, tool } from './lab-page.js';

const start = await startBrowser();
const open = labPages(start);
const lines = (page, state = '') => texts(page, `.vz-code li${state}`);

describe('the code panel', () => {
  test('trims the blank lines around the code and keeps those inside', async () => {
    const page = await open({ code: '\n\n  a();\n\n  b();\n\n' });
    assert.deepEqual(await page.locator('.vz-code li').evaluateAll((els) => els.map((el) => el.textContent)), ['  a();', ' ', '  b();']);
  });

  test('scrolls the step\'s line into the middle of the panel, not the page', async () => {
    const code = Array.from({ length: 120 }, (_, i) => `line${i + 1}();`).join('\n');
    const frame = (line) => ({ note: 'n', line, vars: {}, tone: 'info', state: {} });
    const page = await open({ code, frames: [frame(1), frame(100)] });
    await page.evaluate(() => { document.querySelector('.vz-code-lines').style.maxHeight = '300px'; window.viz.player.next(); });
    await page.waitForFunction(() => {
      const list = document.querySelector('.vz-code-lines').getBoundingClientRect();
      const line = document.querySelector('.vz-code li.is-current').getBoundingClientRect();
      return line.top >= list.top && line.bottom <= list.bottom;
    });
    assert.deepEqual([await lines(page, '.is-current'), await page.evaluate(() => window.scrollY)], [['line100();'], 0]);
  });

  test('marks lines red and green for the whole run', async () => {
    const page = await open();
    await page.evaluate(() => window.viz.load(window.viz.player.frames, { marks: { bug: [1, 2], fix: 3 } }));
    await page.evaluate(() => window.viz.player.next());
    assert.deepEqual([await lines(page, '.is-bug'), await lines(page, '.is-fix')], [['int a = 1;', 'int b = 2;'], ['return a + b;']]);
    await page.evaluate(() => window.viz.load(window.viz.player.frames, { code: 'x();' }));
    assert.deepEqual(await lines(page, '.is-bug'), []);
  });

  test('copies the code as it is shown', async () => {
    const page = await open({ before: 'navigator.clipboard.writeText = async (text) => { window.copied = text; };', code: '\na();\nb();\n' });
    await tool(page, 'copy-code').click();
    await page.locator('[data-tool="copy-code"][title="Copied"]').waitFor();
    assert.equal(await page.evaluate(() => window.copied), 'a();\nb();');
  });

  test('its text size counts for every box and is kept; the list goes from small to large', async () => {
    const page = await open();
    const size = () => page.locator('.vz-code').evaluate((el) => el.style.getPropertyValue('--vz-code-size'));
    const picker = page.locator('.vz-code-size');
    assert.deepEqual([await size(), await picker.inputValue()], ['0.77rem', 'm']);
    assert.deepEqual(await texts(page, '.vz-code-size option'), ['Code: S', 'Code: M', 'Code: L', 'Code: XL', 'Code: XXL']);
    await picker.selectOption('xl');
    assert.equal(await size(), '1rem');
    await page.reload();
    await mountLab(page);
    assert.deepEqual([await size(), await picker.inputValue()], ['1rem', 'xl']);
    await page.evaluate(() => localStorage.setItem('vz-code-size', 'huge'));
    await page.reload();
    await mountLab(page);
    assert.equal(await size(), '0.77rem', 'a size that is not in the list is the default');
  });
});

test('variables keep the step\'s order, write each kind of value, and mark what changed since the step before', async () => {
  const frame = (vars) => ({ note: 'n', line: null, vars, tone: 'info', state: {} });
  const page = await open({ frames: [frame({ a: 1, list: [1, null, [2]], gone: 'x' }), frame({ b: null, list: [1, null, [3]], a: 1 })] });
  assert.deepEqual(await texts(page, '.vz-var'), ['a1', 'list[1, null, [2]]', 'gonex']);
  await page.evaluate(() => window.viz.player.next());
  assert.deepEqual(await texts(page, '.vz-var'), ['bnull', 'list[1, null, [3]]', 'a1']);
  assert.deepEqual(await texts(page, '.vz-var.is-changed'), ['list[1, null, [3]]']);
  await page.evaluate(() => window.viz.player.seek(1));
  assert.deepEqual(await texts(page, '.vz-var.is-changed'), ['list[1, null, [3]]'], 'however the step was reached');
});

test('the callout shows its message in a tone, flashes when it changes, and hides or shows its placeholder without one', async () => {
  const page = await start();
  const look = (state, options) => page.evaluate(async ([state, options]) => {
    const { CalloutView } = await import('/packages/lab-player/dist/index.js');
    window.view ??= new CalloutView(options);
    document.body.append(window.view.el);
    window.view.el.classList.remove('is-flash');
    window.view.update(state);
    const { el } = window.view;
    return { text: el.querySelector('.co-text').innerHTML, title: el.querySelector('.co-title').hidden ? null : el.querySelector('.co-title').textContent, tone: [...el.classList].find((c) => c.startsWith('tone-')), flash: el.classList.contains('is-flash'), hidden: el.hidden, placeholder: el.classList.contains('is-placeholder') };
  }, [state, options]);
  const shown = { text: 'Answer: <b>3</b>', title: null, tone: 'tone-discovered', flash: true, hidden: false, placeholder: false };
  assert.deepEqual(await look({ text: 'Answer: **3**' }), shown);
  assert.deepEqual(await look({ text: 'Answer: **3**', title: 'Done', tone: 'warn' }), { ...shown, title: 'Done', tone: 'tone-warn', flash: false });
  assert.deepEqual(await look(null), { ...shown, text: '', flash: false, hidden: true, placeholder: true });
  await page.evaluate(() => { window.view = undefined; });
  assert.deepEqual(await look({}, { placeholder: 'Nothing yet' }), { ...shown, text: 'Nothing yet', flash: false, placeholder: true });
});
