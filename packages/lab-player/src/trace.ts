/**
 * Records the frames of an algorithm run: the demo runs its algorithm once, calling `step` at each
 * moment worth showing, and hands `frames` to the visualizer (or a player).
 *
 *   const t = createTrace({ arr: { values } });
 *   t.step('Compare arr[0] and arr[1]', { line: 4, vars: { i: 0 }, arr: { values, tones: { 0: 'compare' } } });
 *   viz.load(t.frames);
 *
 * Every step stores a deep copy, so the algorithm can keep mutating its own variables. A panel's
 * state carries over from the previous step until a step passes a new one for that key; state is
 * replaced, never merged, so a highlight disappears as soon as a step stops mentioning it. State
 * must be cloneable (`structuredClone`, with a plain-value fallback for runtimes without it such
 * as Hermes): no functions, DOM nodes or class instances with methods.
 *
 * `op` names the operation a step belongs to, e.g. "add(5)" or "sumRange(0, 2)": the visualizer
 * pops it up above the drawing and keeps it there while the following steps carry the same `op`.
 * It carries over like panel state; `null` hides it. Steps recorded before any `op` leave it out,
 * so the run's own call (`load(frames, { op })`) shows instead.
 *
 * `prompt` is the step's own points for the teleprompter, a few words each: they show until the presenter
 * writes others for that step. They don't carry over: a step without them has none.
 *
 * `event` is an optional semantic cue (e.g. 'compare', 'swap', 'found') for native haptics and
 * animation emphasis; renderers can infer one when omitted (`inferStepEvent`).
 */

import { withoutUndefined } from './without-undefined.js';

/** The colour of a step's explanation. */
export type NoteTone = 'info' | 'success' | 'warn' | 'error';

/** Semantic event emitted by a step, used for native haptics and motion cues. */
export type StepEvent = 'step' | 'compare' | 'swap' | 'shift' | 'insert' | 'remove' | 'found' | 'error';

/** One recorded step: a complete snapshot, so showing it never depends on the step before. */
export interface Frame {
  /** The explanation shown for this step (`code` and **bold** allowed). */
  note: string;
  /** 1-based line(s) of the code panel's source to highlight. */
  line: number | number[] | null;
  /** With several files in the code panel: the title of the one this step opens, which `line` counts in (default: the first). */
  file?: string;
  /** Variables in scope, shown in the variables panel. */
  vars: Record<string, unknown>;
  tone: NoteTone;
  /** The operation being run (left out before the first one; `null` hides it). */
  op?: string | null;
  /** The teleprompter's points for this step, until the presenter writes their own. */
  prompt?: string[];
  /** Optional event cue for haptics and animation emphasis (inferred when omitted). */
  event?: StepEvent;
  /** Each panel's state, by panel key. */
  state: Record<string, unknown>;
}

/** What `step` takes besides the note: the fields below, and any other key is a panel's new state. */
export interface StepOptions {
  line?: number | number[] | null;
  file?: string;
  vars?: Record<string, unknown>;
  tone?: NoteTone;
  op?: string | null;
  prompt?: readonly string[];
  event?: StepEvent;
  [panel: string]: unknown;
}

export interface Trace {
  /** The frames recorded so far (pass to `load`). */
  readonly frames: Frame[];
  /** Records a step; returns its index. */
  step(note: string, options?: StepOptions): number;
  /** Sets the operation for the steps that follow, without recording a step (null hides it). */
  op(text: string | null): void;
  /** A panel's state as of the last step (a copy you may change for the next one). */
  current(key: string): unknown;
}

function clonePlain<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item: unknown) => clonePlain(item)) as T;
  if (value instanceof Date) return new Date(value.getTime()) as T;
  if (value instanceof Map) return new Map([...value.entries()].map(([k, v]) => [clonePlain(k), clonePlain(v)])) as T;
  if (value instanceof Set) return new Set([...value.values()].map((v) => clonePlain(v))) as T;
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    out[key] = clonePlain(entry);
  }
  return out as T;
}

/** Deep-clones a value using `structuredClone` when available, else a plain-value clone for Hermes. */
export function deepClone<T>(value: T): T {
  if (value === undefined) return value;
  return typeof globalThis.structuredClone === 'function' ? globalThis.structuredClone(value) : clonePlain(value);
}

/** Starts recording; `initialState` is each panel's state before the first step. */
export function createTrace(initialState: Record<string, unknown> = {}): Trace {
  const frames: Frame[] = [];
  let state = deepClone(initialState);
  let op: string | null | undefined;

  return {
    frames,
    step(note, { line = null, file, vars = {}, tone = 'info', op: nextOp, prompt, event, ...panelStates } = {}) {
      state = { ...state, ...deepClone(panelStates) };
      if (nextOp !== undefined) op = nextOp;
      const given = withoutUndefined({ file, op, prompt: prompt && [...prompt], event });
      frames.push({ note, line, vars: deepClone(vars), tone, ...given, state } as Frame);
      return frames.length - 1;
    },
    op(text) {
      op = text;
    },
    current(key) {
      return deepClone(state[key]);
    },
  };
}
