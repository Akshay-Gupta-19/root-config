// Verifies inferStepEvent derives accurate semantic cues for native haptics and motion from frames.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inferStepEvent } from '../dist/index.js';

const frame = (overrides = {}) => ({ note: '', line: null, vars: {}, tone: 'info', state: {}, ...overrides });

test('an explicit event on the next frame wins over tone and state inference', () => {
  assert.equal(inferStepEvent(frame(), frame({ tone: 'error', event: 'swap' })), 'swap');
});

test('error and success tones infer error and found events', () => {
  assert.equal(inferStepEvent(frame(), frame({ tone: 'error' })), 'error');
  assert.equal(inferStepEvent(frame(), frame({ tone: 'success' })), 'found');
});

test('swapping, shifting, inserting and removing stable item ids infer distinct events', () => {
  const a = frame({ state: { arr: { items: [{ id: '1', value: 1 }, { id: '2', value: 2 }] } } });
  const swapped = frame({ state: { arr: { items: [{ id: '2', value: 2 }, { id: '1', value: 1 }] } } });
  assert.equal(inferStepEvent(a, swapped), 'swap');

  const shifted = frame({ state: { arr: { items: [null, { id: '1', value: 1 }, { id: '2', value: 2 }] } } });
  assert.equal(inferStepEvent(a, shifted), 'shift');

  const inserted = frame({ state: { arr: { items: [{ id: '1', value: 1 }, { id: '2', value: 2 }, { id: '3', value: 3 }] } } });
  assert.equal(inferStepEvent(a, inserted), 'insert');

  const removed = frame({ state: { arr: { items: [{ id: '1', value: 1 }] } } });
  assert.equal(inferStepEvent(a, removed), 'remove');
});

test('flashed indices or compare tones infer compare, and plain steps fall back to step', () => {
  assert.equal(inferStepEvent(frame(), frame({ state: { nums: { flash: [2] } } })), 'compare');
  assert.equal(inferStepEvent(frame(), frame({ state: { nums: { tones: { 0: 'compare' } } } })), 'compare');
  assert.equal(inferStepEvent(frame(), frame({ state: { nums: { values: [1, 2] } } })), 'step');
  assert.equal(inferStepEvent(undefined, undefined), 'step');
});
