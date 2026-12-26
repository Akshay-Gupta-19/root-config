// The animated form (src/form/form.ts) in a real browser: the control each kind of field gets, the
// ticks and marks as a person types, and what the site is told. Forms written by hand work too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser, texts } from '../../../../test/browser/harness.js';

const open = await startBrowser();
const FIELDS = [
  { name: 'who', label: 'Your name', type: 'text', required: true, min: 2, max: 20, placeholder: 'Asha' },
  { name: 'level', label: 'Level', type: 'select', required: true, options: [{ value: 'new', label: 'Just starting' }, { value: 'some', label: 'Some practice' }] },
  { name: 'goal', label: 'Goal', type: 'textarea', max: 50 },
];

/** A page with a watched form of `fields` (or the form in `html`); every event is in `window.calls`. */
async function formPage({ fields = FIELDS, values = {}, html, watch = {} } = {}) {
  const page = await open({ css: ['site-ui/css/form.css'], html: html ?? '<form></form>' });
  await page.evaluate(async ({ fields, values, isByHand, watch }) => {
    const { createField, watchForm } = await import('/packages/site-ui/dist/form/form.js');
    const form = document.querySelector('form');
    if (!isByHand) form.append(...fields.map((field) => createField(field, values[field.name])));
    window.calls = [];
    window.watcher = watchForm(form, { ...(isByHand ? {} : { fields }), onEvent: (event) => window.calls.push(event), ...watch });
  }, { fields, values, isByHand: Boolean(html), watch });
  return page;
}
const classes = (page, name) => page.locator(`[name="${name}"]`).evaluate((control) => [...control.closest('.uf-field').classList].sort().join(' '));
const calls = (page) => page.evaluate(() => window.calls.splice(0));

test('each kind of field gets its own control, with its limits and what a browser may fill in', async () => {
  const kinds = ['text', 'tel', 'email', 'url', 'year', 'select', 'textarea'];
  const page = await formPage({ fields: kinds.map((type) => ({ name: type, label: type, type, min: 1, max: 9, placeholder: 'p', options: [{ value: 'a', label: 'A' }] })), values: { text: 'hi', select: 'a' } });
  const controls = await page.locator('.uf-field > :last-child').evaluateAll((all) => all.map((control) => [
    control.localName, ...['type', 'min', 'max', 'maxlength', 'inputmode', 'autocomplete', 'rows', 'placeholder'].flatMap((name) => (control.hasAttribute(name) ? [`${name}=${control.getAttribute(name)}`] : [])), control.value,
  ].join(' ').trim()));
  assert.deepEqual(controls, [
    'input type=text maxlength=9 placeholder=p hi', 'input type=tel maxlength=9 autocomplete=tel placeholder=p', 'input type=email maxlength=9 autocomplete=email placeholder=p',
    'input type=url maxlength=9 autocomplete=url placeholder=p', 'input type=number min=1 max=9 inputmode=numeric placeholder=p', 'select a', 'textarea maxlength=9 rows=2 placeholder=p',
  ]);
  assert.deepEqual(await texts(page, 'option'), ['Choose…', 'A']);
});

test('a field shows its name, "(optional)" when it is, and its width', async () => {
  const page = await formPage({ fields: [...FIELDS, { name: 'x', label: 'X', type: 'text', wide: true }, { name: 'y', label: 'Y', type: 'textarea', wide: false }] });
  assert.deepEqual(await texts(page, '.uf-label'), ['Your name✓', 'Level✓', 'Goal (optional)✓', 'X (optional)✓', 'Y (optional)✓']);
  assert.deepEqual(await page.locator('.uf-field').evaluateAll((all) => all.map((f) => `${f.dataset.field}${f.classList.contains('uf-wide') ? ' wide' : ''} ${f.lastChild.required}`)),
    ['who true', 'level true', 'goal wide false', 'x wide false', 'y false']);
});

test('fields rise one after another, and one with an answer already has its tick', async () => {
  const page = await formPage({ values: { who: 'Asha', level: 'nope' } });
  assert.deepEqual(await page.locator('form > *').evaluateAll((all) => all.map((el) => el.style.getPropertyValue('--uf-i'))), ['0', '1', '2']);
  assert.equal(await page.locator('form').getAttribute('class'), 'uf-form uf-live');
  assert.deepEqual([await classes(page, 'who'), await classes(page, 'level')], ['is-ok uf-field', 'uf-field']);
});

test('focus, every keystroke and the finished answer are told, with whether it is a good one', async () => {
  const page = await formPage();
  const who = page.locator('[name="who"]');
  await who.focus();
  await page.keyboard.type(' As');
  const short = (event) => `${event.kind} ${event.name}@${event.index} "${event.value}" "${event.text}" ${event.answered}`;
  assert.deepEqual((await calls(page)).map(short), ['focus who@0 "" "" false', 'input who@0 " " "" false', 'input who@0 " A" "A" false', 'input who@0 " As" "As" true']);
  assert.equal(await classes(page, 'who'), 'is-ok uf-field');
  await page.locator('[name="level"]').focus(); // leaving a text field finishes its answer
  await page.locator('[name="level"]').selectOption('some');
  assert.deepEqual((await calls(page)).map(short).filter((line) => !line.startsWith('focus')), ['commit who@0 " As" "As" true', 'input level@1 "some" "Some practice" true', 'commit level@1 "some" "Some practice" true']);
  await who.fill('A');
  assert.equal(await classes(page, 'who'), 'uf-field', 'no longer good');
});

test('a field marked invalid shakes and takes the focus until it is changed; clear takes every mark off', async () => {
  const page = await formPage({ values: { who: 'Asha' } });
  await page.evaluate(() => window.watcher.markInvalid('goal'));
  assert.deepEqual([await classes(page, 'goal'), await page.evaluate(() => document.activeElement.name)], ['is-invalid uf-field uf-wide', 'goal']);
  await page.keyboard.type('x');
  assert.equal(await classes(page, 'goal'), 'is-ok uf-field uf-wide');
  await page.evaluate(() => { window.watcher.markInvalid('level'); window.watcher.markInvalid('nobody'); window.watcher.clear(); });
  assert.deepEqual([await classes(page, 'who'), await classes(page, 'level'), await classes(page, 'goal')], ['uf-field', 'uf-field', 'uf-field uf-wide']);
});

test('the site can ask which fields there are and which are answered; destroyed, it tells nothing more', async () => {
  const page = await formPage({ values: { who: 'Asha', level: 'nope' } });
  const answers = await page.evaluate(() => [window.watcher.names, ...['who', 'level', 'goal', 'nobody'].map((name) => window.watcher.answered(name))]);
  assert.deepEqual(answers, [['who', 'level', 'goal'], true, false, false, false]);
  await page.evaluate(() => window.watcher.destroy());
  await page.locator('[name="goal"]').fill('x');
  assert.deepEqual([await calls(page), await classes(page, 'goal')], [[], 'uf-field uf-wide']);
});

test('a form written by hand gets the ticks, by the browser\'s own rules; only its answers are watched', async () => {
  const page = await formPage({ html: `<form>
    <label class="uf-field"><span class="uf-label">Mail</span><input name="mail" type="email"></label>
    <label class="uf-field"><span class="uf-label">Has one<span class="uf-tick">✓</span></span><input name="any"></label>
    <p><input name="bare"></p><input type="hidden" name="h" value="1"><input type="checkbox" name="c"><input type="radio" name="r"><input value="no name"></form>` });
  assert.equal(await page.locator('.uf-tick').count(), 2);
  assert.deepEqual(await page.evaluate(() => window.watcher.names), ['mail', 'any', 'bare']);
  await page.locator('[name="mail"]').fill('asha');
  assert.equal(await classes(page, 'mail'), 'uf-field');
  await page.locator('[name="mail"]').fill('asha@example.com');
  assert.equal(await classes(page, 'mail'), 'is-ok uf-field');
  await page.locator('[name="bare"]').fill('x');
  assert.equal(await page.locator('p').getAttribute('class'), 'is-ok');
  await page.keyboard.press('Tab');
  await calls(page);
  await page.locator('[name="c"]').check();
  assert.deepEqual(await calls(page), []);
});

test('told its fields, it watches those alone, and works with no one listening', async () => {
  const page = await formPage({ watch: { fields: FIELDS.slice(0, 1), onEvent: undefined } });
  assert.deepEqual(await page.evaluate(() => window.watcher.names), ['who']);
  await page.locator('[name="goal"]').fill('x');
  await page.locator('[name="who"]').fill('Asha');
  assert.deepEqual([await classes(page, 'who'), await classes(page, 'goal'), page.errors], ['is-ok uf-field', 'uf-field uf-wide', []]);
});
