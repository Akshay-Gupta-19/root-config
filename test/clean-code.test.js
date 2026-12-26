// The clean code rules (eslint.clean-code.js) on small samples: each one fires on what it forbids,
// good code is quiet, and tests skip the size limits only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import cleanCode from '../eslint.clean-code.js';

const eslint = new ESLint({
  overrideConfigFile: true,
  baseConfig: [...cleanCode, { files: ['**/*.ts'], languageOptions: { parser: tseslint.parser } }],
});

/** The names of the rules `code` breaks. */
async function broken(code, filePath = 'src/sample.js') {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.map((message) => message.ruleId ?? message.message);
}

const lines = (count, line) => Array.from({ length: count }, () => line).join('\n');

const SAMPLES = {
  'max-lines': lines(401, 'go();'),
  'max-lines-per-function': `function long() {\n${lines(30, 'go();')}\n}`,
  'max-params': 'function f(a, b, c, d) { return [a, b, c, d]; }',
  'max-depth': 'function f(a) { if (a) { for (;;) { while (a) { if (a.b) { go(); } } } } }',
  complexity: `function f(a) {\n${lines(12, 'if (a) go();')}\n}`,
  eqeqeq: 'if (a == b) go();',
  'no-else-return': 'function f(a) { if (a) { return 1; } else { return 2; } }',
  'no-lonely-if': 'if (a) { go(); } else { if (b) { stop(); } }',
  'no-nested-ternary': 'go(a ? 1 : b ? 2 : 3);',
  'no-param-reassign': 'function f(a) { a = 1; return a; }',
};

for (const [rule, code] of Object.entries(SAMPLES)) {
  test(`${rule} fires on a sample that breaks it`, async () => assert.deepEqual(await broken(code), [rule]));
}

test('a flag argument is refused, whether it has a default or a boolean type', async () => {
  assert.deepEqual(await broken('function draw(shape, filled = false) { return [shape, filled]; }'), ['no-restricted-syntax']);
  assert.deepEqual(await broken('const draw = (filled: boolean) => filled;', 'src/sample.ts'), ['no-restricted-syntax']);
});

test('a module-level variable that changes is refused, exported or not', async () => {
  assert.deepEqual(await broken('let count = 0;'), ['no-restricted-syntax']);
  assert.deepEqual(await broken('export let count = 0;'), ['no-restricted-syntax']);
});

test('small, flat code with an options object is quiet', async () => {
  const good = 'export function draw(shape, { filled = false } = {}) {\n  if (!shape) return null;\n  let size = 0;\n  size += shape.size;\n  return filled ? size : -size;\n}';
  assert.deepEqual(await broken(good), []);
});

test('blank lines and comments do not count towards a function\'s length', async () => {
  assert.deepEqual(await broken(`function f() {\n${lines(40, '// why\n')}\ngo();\n}`), []);
});

test('a test file skips the size limits and keeps every other rule', async () => {
  const file = 'src/test/sample.js';
  assert.deepEqual(await broken(SAMPLES['max-lines-per-function'], file), []);
  assert.deepEqual(await broken(SAMPLES['max-lines'], file), []);
  assert.deepEqual(await broken(SAMPLES['max-params'], file), ['max-params']);
});
