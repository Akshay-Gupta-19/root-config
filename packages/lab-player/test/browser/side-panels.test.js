// The side column's panels and the message block in a real browser: code lines, marks, copying and text
// size (src/code-panel.ts), several files as tabs (src/code-tabs.ts), variables (src/vars-panel.ts), the callout (src/callout-view.ts).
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

describe('several files in the code panel', () => {
  const FILES = [
    { title: 'Prompt', source: '\nAdd 5% off for 10 or more.\n  return <long> only\n', language: 'text' },
    { title: 'Draft', source: 'long total = 0;\nreturn total;' },
  ];
  const step = (line, file) => ({ note: 'n', line, vars: {}, tone: 'info', state: {}, ...(file ? { file } : {}) });
  const openFiles = (options = {}) => open({ code: undefined, files: FILES, frames: [step(1), step([1, 2], 'Draft'), step(null, 'Draft')], ...options });
  const tabs = (page) => page.locator('.vz-code-tab').evaluateAll((els) => els.map((el) => [el.textContent, el.getAttribute('aria-pressed')]));
  const next = (page) => page.evaluate(() => window.viz.player.next());

  test('each file is a tab, and a step opens the one it names with its lines lit', async () => {
    const page = await openFiles();
    assert.deepEqual([await tabs(page), await lines(page, '.is-current')], [[['Prompt', 'true'], ['Draft', 'false']], ['Add 5% off for 10 or more.']]);
    await next(page);
    assert.deepEqual([await tabs(page), await lines(page, '.is-current')], [[['Prompt', 'false'], ['Draft', 'true']], ['long total = 0;', 'return total;']]);
    await next(page);
    assert.deepEqual([await lines(page), await lines(page, '.is-current')], [['long total = 0;', 'return total;'], []]);
    await page.evaluate(() => window.viz.player.seek(0));
    assert.deepEqual(await tabs(page), [['Prompt', 'true'], ['Draft', 'false']], 'and backwards');
  });

  test('a click opens another file until the next step; the lines light only in the step\'s own file, and the arrow keys still step', async () => {
    const page = await openFiles();
    await page.locator('.vz-code-tab', { hasText: 'Draft' }).click();
    assert.deepEqual([await lines(page), await lines(page, '.is-current')], [['long total = 0;', 'return total;'], []]);
    await page.locator('.vz-code-tab', { hasText: 'Prompt' }).click();
    assert.deepEqual(await lines(page, '.is-current'), ['Add 5% off for 10 or more.']);
    await page.keyboard.press('ArrowRight');
    assert.deepEqual([await page.locator('.vz-counter').textContent(), await tabs(page)], ['Step 2 / 3', [['Prompt', 'false'], ['Draft', 'true']]]);
  });

  test('where not all tabs fit, the open one is brought into view', async () => {
    const files = Array.from({ length: 12 }, (_, i) => ({ title: `Draft number ${i + 1}`, source: `step${i + 1}();` }));
    const page = await openFiles({ files, frames: [step(1), step(1, 'Draft number 12')] });
    await next(page);
    await page.waitForFunction(() => {
      const row = document.querySelector('.vz-code-tabs').getBoundingClientRect();
      const tab = document.querySelector('.vz-code-tab[aria-pressed="true"]').getBoundingClientRect();
      return tab.left >= row.left - 1 && tab.right <= row.right + 1;
    });
    assert.equal(await page.evaluate(() => window.scrollY), 0);
  });

  test('a text file has no colours and is shown as written; a Java file has them', async () => {
    const page = await openFiles();
    assert.deepEqual([await page.locator('.vz-code li').evaluateAll((els) => els.map((el) => el.textContent)), await page.locator('.vz-code li span').count()], [['Add 5% off for 10 or more.', '  return <long> only'], 0]);
    await next(page);
    assert.ok(await page.locator('.vz-code .tok-kw').count() > 0);
  });

  test('the copy button copies the open file only', async () => {
    const page = await openFiles({ before: 'navigator.clipboard.writeText = async (text) => { window.copied = text; };' });
    await tool(page, 'copy-code').click();
    await page.waitForFunction(() => window.copied === 'Add 5% off for 10 or more.\n  return <long> only');
    await next(page);
    await tool(page, 'copy-code').click();
    await page.waitForFunction(() => window.copied === 'long total = 0;\nreturn total;');
  });

  test('a run may bring other files, one file or one listing: one has no tabs, and none hides the panel', async () => {
    const page = await openFiles();
    const load = (options) => page.evaluate((o) => window.viz.load([{ note: 'n', line: 1, vars: {}, tone: 'info', state: {} }], o), options);
    const look = async () => [await page.locator('.vz-code-head > span').first().textContent(), await page.locator('.vz-code-tabs').isVisible(), await lines(page)];
    assert.equal((await look())[0], 'Files');
    await load({ files: [{ title: 'Order.java', source: 'record Order() {}' }] });
    assert.deepEqual(await look(), ['Order.java', false, ['record Order() {}']]);
    await load({ code: 'a();', codeTitle: 'Main.java' });
    assert.deepEqual(await look(), ['Main.java', false, ['a();']]);
    await load({ files: FILES });
    assert.deepEqual((await look()).slice(0, 2), ['Files', true]);
    await load({ files: [] });
    assert.equal(await page.locator('.vz-side').isVisible(), false);
  });

  test('a step that opens a file the run doesn\'t have fails with both names', async () => {
    const page = await openFiles();
    const message = await page.evaluate(() => { try { window.viz.load([{ note: 'n', line: 1, file: 'Test', vars: {}, tone: 'info', state: {} }]); return ''; } catch (error) { return error.message; } });
    assert.equal(message, 'a step opens "Test", but the code panel has "Prompt", "Draft"');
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
