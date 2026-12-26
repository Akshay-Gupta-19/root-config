/**
 * Unit tests for @akshayanimateddsa/visual-lab's motion curves and pure `stepMs()` timing helper.
 * Ensures web and native renderers share the exact same transition lengths and non-bouncy Smooth curve.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { MOTIONS, stepMs } from '../dist/index.js';

test('stepMs uses 650ms base at 1x Smooth and halves at 2x and 4x', () => {
  const smooth = MOTIONS.find((m) => m.id === 'smooth');
  assert.ok(smooth);
  assert.equal(stepMs({ intervalMs: 1700, speed: 1, motion: smooth }), 650);
  assert.equal(stepMs({ intervalMs: 1700, speed: 2, motion: smooth }), 325);
  assert.equal(stepMs({ intervalMs: 1700, speed: 4, motion: smooth }), 163);
});

test('stepMs respects MOTIONS scales for Crisp and Bouncy', () => {
  const crisp = MOTIONS.find((m) => m.id === 'crisp');
  const bouncy = MOTIONS.find((m) => m.id === 'bouncy');
  assert.ok(crisp && bouncy);
  assert.equal(stepMs({ intervalMs: 1700, speed: 1, motion: crisp }), 390);
  assert.equal(stepMs({ intervalMs: 1700, speed: 1, motion: bouncy }), 845);
});

test('stepMs caps the transition at 80% of the step interval at that speed', () => {
  assert.equal(stepMs({ intervalMs: 400 }), 320);
  assert.equal(stepMs({ intervalMs: 400, speed: 2 }), 160);
});

test('stepMs falls back to 1x for non-positive speed and clamps negative interval to 0', () => {
  assert.equal(stepMs({ intervalMs: 1700, speed: 0 }), 650);
  assert.equal(stepMs({ intervalMs: 1700, speed: -2 }), 650);
  assert.equal(stepMs({ intervalMs: -100, speed: 1 }), 0);
});

test('Smooth motion curve maps 0 to 0 and 1 to 1 monotonically without overshooting', () => {
  const smooth = MOTIONS.find((m) => m.id === 'smooth');
  assert.ok(smooth);
  assert.equal(smooth.ease(0), 0);
  assert.equal(smooth.ease(1), 1);
  let prev = 0;
  for (let i = 1; i <= 100; i++) {
    const val = smooth.ease(i / 100);
    assert.ok(val >= prev, `expected monotonic increase at step ${i}`);
    assert.ok(val <= 1, `expected no overshoot at step ${i}`);
    prev = val;
  }
});
