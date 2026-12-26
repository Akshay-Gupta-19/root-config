// Verifies MIDNIGHT_PALETTE and TONE_HEX match css/tokens.css so web and native colours never drift.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MIDNIGHT_PALETTE, TONE_HEX, POINTER_HEX, resolveToneColor, resolvePointerColor, pointerColor } from '../dist/index.js';

const tokensCss = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');

function cssVar(name) {
  const match = tokensCss.match(new RegExp(`--${name}:\\s*([^;]+);`));
  return match?.[1]?.trim();
}

test('Midnight palette matches css/tokens.css defaults', () => {
  const map = {
    bg: 'bg',
    bgElevated: 'bg-elevated',
    surface: 'surface',
    surface2: 'surface-2',
    border: 'border',
    borderStrong: 'border-strong',
    text: 'text',
    textMuted: 'text-muted',
    textDim: 'text-dim',
    cyan: 'cyan',
    green: 'green',
    amber: 'amber',
    pink: 'pink',
    violet: 'violet',
    red: 'red',
    indigo: 'indigo',
    orange: 'orange',
    onAccent: 'on-accent',
  };
  for (const [key, varName] of Object.entries(map)) {
    assert.equal(MIDNIGHT_PALETTE[key], cssVar(varName), `MIDNIGHT_PALETTE.${key} matches --${varName}`);
  }
});

test('every semantic tone in css/tokens.css has a matching concrete hex colour in TONE_HEX', () => {
  const matches = [...tokensCss.matchAll(/\.tone-([\w-]+)(?:\s*,\s*\.tone-([\w-]+))*\s*\{\s*--tone:\s*var\(--([\w-]+)\);\s*\}/g)];
  assert.ok(matches.length > 0, 'expected tone rules in css/tokens.css');
  for (const block of tokensCss.matchAll(/((?:\.tone-[\w-]+,?\s*)+)\{\s*--tone:\s*var\(--([\w-]+)\);\s*\}/g)) {
    const names = [...block[1].matchAll(/\.tone-([\w-]+)/g)].map((m) => m[1]);
    const expected = cssVar(block[2]);
    assert.ok(expected, `missing --${block[2]} value`);
    for (const name of names) {
      assert.equal(TONE_HEX[name], expected, `TONE_HEX.${name} matches --${block[2]}`);
    }
  }
});

test('pointer colours resolve to the concrete hex of pointers.ts CSS variables', () => {
  for (const [name, hex] of Object.entries(POINTER_HEX)) {
    const cssRef = pointerColor(name);
    const varName = cssRef.match(/^var\(--([\w-]+)\)$/)?.[1];
    assert.ok(varName, `pointer ${name} maps to a var()`);
    assert.equal(hex, cssVar(varName), `POINTER_HEX.${name} matches --${varName}`);
  }
  assert.equal(resolveToneColor(undefined), undefined);
  assert.equal(resolveToneColor('done'), MIDNIGHT_PALETTE.green);
  assert.equal(resolvePointerColor('mid'), MIDNIGHT_PALETTE.amber);
  assert.equal(resolvePointerColor('mid', 'error'), MIDNIGHT_PALETTE.red);
});
