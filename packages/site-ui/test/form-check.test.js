// The form's checks (src/form/check.ts): what passes, what each kind of field refuses and why, and
// the server entry point (`@akshayanimateddsa/site-ui/form-check`) loading on its own without a DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerText, checkAnswers, checkField, isPhone } from '../dist/form/check.js';

const LEVELS = [{ value: 'new', label: 'Just starting out' }, { value: 'some', label: 'Solved some problems' }];
const FIELDS = [
  { name: 'name', label: 'Your name', type: 'text', required: true, min: 2, max: 60 },
  { name: 'phone', label: 'WhatsApp number', type: 'tel', required: true },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'year', label: 'Graduation year', type: 'year', required: true, min: 1980, max: 2040 },
  { name: 'level', label: 'Your level', type: 'select', required: true, options: LEVELS },
  { name: 'profile', label: 'Profile', type: 'url' },
  { name: 'goal', label: 'Your goal', type: 'textarea', max: 10 },
];
const good = (over = {}) => ({ name: 'Riya', phone: '+91 98765 43210', year: '2026', level: 'some', ...over });

test('good answers pass, trimmed, the year as a number, empty optional and unknown fields left out', () => {
  const { answers, error } = checkAnswers(FIELDS, { ...good({ name: '  Riya  ' }), goal: '  ', extra: 'x' });
  assert.equal(error, undefined);
  assert.deepEqual(answers, { name: 'Riya', phone: '+91 98765 43210', year: 2026, level: 'some' });
});

test('the first problem is reported with the field it is about', () => {
  assert.deepEqual(checkAnswers(FIELDS, good({ name: '' })), { error: 'Please fill in: Your name', field: 'name' });
  assert.equal(checkAnswers(FIELDS, good({ name: 'R' })).field, 'name');
  assert.equal(checkAnswers(FIELDS, good({ phone: '12345' })).field, 'phone');
  assert.equal(checkAnswers(FIELDS, good({ email: 'riya@' })).field, 'email');
  assert.equal(checkAnswers(FIELDS, good({ year: '1900' })).field, 'year');
  assert.equal(checkAnswers(FIELDS, good({ year: '20.5' })).field, 'year');
  assert.equal(checkAnswers(FIELDS, good({ level: 'astronaut' })).error, 'Please pick: Your level');
  assert.equal(checkAnswers(FIELDS, good({ profile: 'leetcode.com/u/me' })).field, 'profile');
  assert.equal(checkAnswers(FIELDS, good({ goal: 'x'.repeat(11) })).error, 'Your goal: at most 10 characters');
});

test("a field's own message replaces the generic one for a malformed answer, not for a missing one", () => {
  const phone = { name: 'phone', label: 'Phone', type: 'tel', required: true, error: 'Add your country code' };
  assert.equal(checkField(phone, '123').error, 'Add your country code');
  assert.equal(checkField(phone, '').error, 'Please fill in: Phone');
});

test('no input at all reports the first required field', () => {
  assert.equal(checkAnswers(FIELDS, null).field, 'name');
});

test('phone numbers: 10 to 15 digits, with the usual punctuation', () => {
  assert.ok(isPhone('+91 98765 43210'));
  assert.ok(isPhone('(987) 654-3210'));
  assert.ok(!isPhone('98765'));
  assert.ok(!isPhone('+91 98765 43210 ext 2'));
});

test("a stored answer reads as its option's label, or as itself", () => {
  assert.equal(answerText(FIELDS[4], 'new'), 'Just starting out');
  assert.equal(answerText(FIELDS[3], 2026), '2026');
  assert.equal(answerText(FIELDS[0], undefined), '');
});
