// The modal dialog (src/dialog.ts) in a real browser: what it shows, how it closes, and its action
// buttons while they run, fail or refuse. `window.go` ends the running action as the test says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser, texts } from '../../../../test/browser/harness.js';

const open = await startBrowser();

/** A page with an open dialog; its actions are named in `actions`, "Send" waits until `window.go(result)`. */
async function dialogPage(options = {}) {
  const page = await open({ css: ['site-ui/css/dialog.css'] });
  await page.evaluate(async (options) => {
    const { openDialog } = await import('/packages/site-ui/dist/index.js');
    window.closes = 0;
    const waits = () => new Promise((resolve, reject) => { window.go = (result) => (result instanceof Error ? reject(result) : resolve(result)); });
    const runs = { Send: waits, Refuse: () => false, Fail: () => { throw new Error('Try later.'); }, Odd: () => Promise.reject('just words') };
    window.dialog = openDialog({
      title: 'A title', body: 'Some words', ...options, onClose: () => { window.closes += 1; },
      ...(options.actions && { actions: options.actions.map((action) => ({ ...action, run: runs[action.label] })) }),
    });
  }, options);
  return page;
}
const isOpen = (page) => page.evaluate(() => document.querySelector('dialog.ui-dialog')?.open ?? false);
const closes = (page) => page.evaluate(() => window.closes);
const button = (page, name) => page.getByRole('button', { name });

test('it shows a title, a body and its buttons in their looks; without actions, a Close button', async () => {
  const page = await dialogPage({ actions: [{ label: 'Cancel' }, { label: 'Send', kind: 'primary' }, { label: 'Delete', kind: 'danger' }] });
  assert.equal(await page.getByRole('dialog', { name: 'A title' }).count(), 1);
  assert.deepEqual(await texts(page, '.ui-dialog-body'), ['Some words']);
  assert.deepEqual(await page.locator('.ui-dialog-actions button').evaluateAll((all) => all.map((b) => `${b.textContent} ${b.className} ${b.type}`)),
    ['Cancel ui-btn ui-btn--ghost button', 'Send ui-btn ui-btn--primary button', 'Delete ui-btn ui-btn--danger button']);
  assert.deepEqual(await texts(await dialogPage(), '.ui-dialog-actions button'), ['Close']);
});

test('a button with nothing to run, Esc, a click outside and close() each close it, once, and it is gone', async () => {
  const ways = {
    button: (page) => button(page, 'Close').click(), Esc: (page) => page.keyboard.press('Escape'),
    outside: (page) => page.mouse.click(5, 5), code: (page) => page.evaluate(() => window.dialog.close()),
  };
  for (const [way, close] of Object.entries(ways)) {
    const page = await dialogPage();
    await close(page);
    await page.waitForFunction(() => window.closes > 0);
    assert.deepEqual([await closes(page), await page.locator('dialog').count()], [1, 0], way);
  }
});

test('a click inside it, on its text or its edge, leaves it open', async () => {
  const page = await dialogPage();
  await page.locator('.ui-dialog-body').click();
  await page.locator('.ui-dialog-box').click({ position: { x: 3, y: 3 } });
  assert.equal(await isOpen(page), true);
});

test('while an action runs no button can be pressed; when it is done the dialog closes', async () => {
  const page = await dialogPage({ actions: [{ label: 'Cancel' }, { label: 'Send' }] });
  await button(page, 'Send').click();
  assert.deepEqual([await button(page, 'Send').isDisabled(), await button(page, 'Cancel').isDisabled(), await isOpen(page)], [true, true, true]);
  await page.evaluate(() => window.go());
  await page.waitForFunction(() => window.closes === 1);
  assert.equal(await page.locator('dialog').count(), 0);
});

test('an action that fails says why in the dialog, which stays open; trying again clears it', async () => {
  const page = await dialogPage({ actions: [{ label: 'Send' }, { label: 'Fail' }, { label: 'Odd' }] });
  const alert = page.getByRole('alert');
  assert.equal(await alert.isVisible(), false);
  await button(page, 'Fail').click();
  assert.deepEqual([await alert.textContent(), await isOpen(page), await button(page, 'Send').isEnabled()], ['Try later.', true, true]);
  await button(page, 'Send').click();
  assert.equal(await alert.isVisible(), false);
  await page.evaluate(() => window.go(new Error('Still away.')));
  await alert.waitFor();
  assert.equal(await alert.textContent(), 'Still away.');
  await button(page, 'Odd').click();
  await page.waitForFunction(() => document.querySelector('[role="alert"]').textContent === 'just words');
});

test('while an action runs neither Esc nor a click outside closes it, so its failure is seen', async () => {
  const page = await dialogPage({ actions: [{ label: 'Send' }] });
  await button(page, 'Send').click();
  for (let press = 0; press < 4; press++) await page.keyboard.press('Escape'); // Chrome lets a page refuse only the first few
  await page.mouse.click(5, 5);
  assert.equal(await isOpen(page), true);
  await page.evaluate(() => window.go(new Error('Not sent.')));
  await page.getByRole('alert').waitFor();
  assert.deepEqual([await page.getByRole('alert').textContent(), await closes(page)], ['Not sent.', 0]);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.closes === 1);
});

test('the site can still close it while an action runs', async () => {
  const page = await dialogPage({ actions: [{ label: 'Send' }] });
  await button(page, 'Send').click();
  await page.evaluate(() => { window.dialog.close(); window.go(); });
  await page.waitForFunction(() => window.closes === 1);
  assert.deepEqual([await page.locator('dialog').count(), page.errors], [0, []]);
});

test('an action that answers false keeps the dialog open and says nothing', async () => {
  const page = await dialogPage({ actions: [{ label: 'Refuse' }] });
  await button(page, 'Refuse').click();
  await page.waitForFunction(() => !document.querySelector('.ui-btn').disabled);
  assert.deepEqual([await isOpen(page), await page.getByRole('alert').isVisible(), await closes(page)], [true, false, 0]);
});
