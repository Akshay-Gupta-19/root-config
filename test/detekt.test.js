// detekt.yml holds Kotlin to the same size limits eslint.clean-code.js holds JavaScript to: each detekt
// threshold (the count that reports) is ESLint's allowed maximum plus one, and lines are Prettier's
// width, so the files can't drift apart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanCode } from '../eslint.clean-code.js';

const detekt = readFileSync(new URL('../detekt.yml', import.meta.url), 'utf8');
const eslintRules = cleanCode[0].rules;

/** The number after `key:` inside the `rule:` block of detekt.yml. */
function detektThreshold(rule, key) {
  const block = detekt.split(new RegExp(`^ {2}${rule}:$`, 'm'))[1]?.split(/^ {2}\S/m)[0];
  assert.ok(block, `detekt.yml has no ${rule} block`);
  const value = block.match(new RegExp(`^ {4}${key}: (\\d+)$`, 'm'))?.[1];
  assert.ok(value, `detekt.yml's ${rule} has no ${key}`);
  return Number(value);
}

/** ESLint's allowed maximum for `rule`, whether set as a number or as `{ max }`. */
function eslintMaximum(rule) {
  const option = eslintRules[rule][1];
  return typeof option === 'number' ? option : option.max;
}

const PAIRS = [
  ['max-lines-per-function', 'LongMethod', 'threshold'],
  ['max-params', 'LongParameterList', 'functionThreshold'],
  ['max-params', 'LongParameterList', 'constructorThreshold'],
  ['max-depth', 'NestedBlockDepth', 'threshold'],
  ['complexity', 'CyclomaticComplexMethod', 'threshold'],
  ['max-lines', 'LargeClass', 'threshold'],
];

test("detekt's MaxLineLength is Prettier's printWidth", () => {
  const prettier = JSON.parse(readFileSync(new URL('../.prettierrc.json', import.meta.url), 'utf8'));
  assert.equal(detektThreshold('MaxLineLength', 'maxLineLength'), prettier.printWidth);
});

for (const [eslintRule, detektRule, key] of PAIRS) {
  test(`detekt's ${detektRule} ${key} reports one past ESLint's ${eslintRule}`, () => {
    assert.equal(detektThreshold(detektRule, key), eslintMaximum(eslintRule) + 1);
  });
}
