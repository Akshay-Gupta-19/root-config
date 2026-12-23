/**
 * The step log: which step was on screen at what clock time, while the presenter records a lecture
 * (`createVisualizer(root, { stepLog: (log) => … })`; off unless the site asks for it). Its button
 * starts a session and stops it; the finished log goes to the site's function, which decides what to do
 * with it: this package sends and saves nothing. A video of the session can then show each step exactly
 * when it was on screen.
 *
 * - The log opens with the step on screen when it starts, then takes every change: next, previous, a
 *   jump, playing, another run loaded. The same step shown again adds nothing.
 * - Leaving the page ends a running session, so its log still reaches the site.
 *
 * `createStepLog` is the recorder without a DOM (tested in Node); `createStepLogButton` is its button
 * in the controls (styles: `.vz-log*` in `css/player.css`).
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { ICONS } from './icons.js';

/** One step shown while the log ran. */
export interface StepLogEntry {
  /** The run it belongs to: its place in the log's `runs` (from 0). */
  run: number;
  /** The step's number, from 1. */
  step: number;
  /** The step's title: its operation pop-up ('' when it has none). */
  title: string;
  /** When it came on screen (epoch ms, this computer's clock). */
  at: number;
}

/** A finished session. */
export interface StepLog {
  version: 1;
  /** Epoch ms, this computer's clock. */
  startedAt: number;
  endedAt: number;
  /** Each run shown while the log ran, with the title of every one of its steps (step 1 first), shown or not. */
  runs: { name: string; titles: string[] }[];
  /** The steps in the order they were shown, the one on screen at the start first. */
  steps: StepLogEntry[];
}

export interface StepLogRecorder {
  readonly running: boolean;
  /** How many entries the running session has. */
  readonly count: number;
  /** A run was loaded: its name and each step's title. */
  load(name: string, titles: readonly string[]): void;
  /** The step on screen changed (from 0). */
  show(index: number): void;
  /** Starts a session with the step on screen; nothing when one runs already. */
  start(): void;
  /** Ends the session and returns its log; null when none was running. */
  stop(): StepLog | null;
}

/** Records which step was on screen when; `now` is the clock (epoch ms). */
export function createStepLog(now: () => number = Date.now): StepLogRecorder {
  let run = { name: '', titles: [] as string[] };
  let index = 0;
  let log: StepLog | null = null;

  const same = (a: { name: string; titles: string[] }): boolean =>
    a.name === run.name && a.titles.length === run.titles.length && a.titles.every((title, i) => title === run.titles[i]);

  function add(): void {
    if (!log || !run.titles.length) return;
    let at = log.runs.findIndex(same);
    if (at < 0) at = log.runs.push({ name: run.name, titles: [...run.titles] }) - 1;
    const last = log.steps[log.steps.length - 1];
    if (last?.run === at && last.step === index + 1) return;
    log.steps.push({ run: at, step: index + 1, title: run.titles[index] ?? '', at: now() });
  }

  return {
    get running() { return log !== null; },
    get count() { return log?.steps.length ?? 0; },
    load(name, titles) {
      run = { name, titles: [...titles] };
      index = 0;
    },
    show(next) {
      index = next;
      add();
    },
    start() {
      if (log) return;
      const at = now();
      log = { version: 1, startedAt: at, endedAt: at, runs: [], steps: [] };
      add();
    },
    stop() {
      const done = log;
      log = null;
      if (done) done.endedAt = now();
      return done;
    },
  };
}

/**
 * The recorder's button: a click starts a session, the next one ends it and hands its log to `onLog`.
 * While it runs the button shows a red dot and how many steps the log has. It has no key: a slip of the
 * hand must not end a lecture's log.
 */
export function createStepLogButton(recorder: StepLogRecorder, onLog: (log: StepLog) => void): { el: HTMLButtonElement; update(): void } {
  const count = h('span', { class: 'vz-log-count' });
  const el = h('button', { class: 'vz-btn vz-tool vz-log', type: 'button' });
  el.dataset['tool'] = 'step-log';
  el.innerHTML = ICONS.stepLog;
  el.append(count);

  function update(): void {
    const { running } = recorder;
    el.setAttribute('aria-pressed', String(running));
    el.title = running ? 'Stop the step log' : 'Step log: note when each step is on screen';
    el.setAttribute('aria-label', el.title);
    count.textContent = running ? String(recorder.count) : '';
  }

  function finish(): void {
    const log = recorder.stop();
    update();
    if (log) onLog(log);
  }

  el.addEventListener('click', (event) => {
    // The player ignores its keys while a button has the focus: after a mouse click, give it back to the box
    // (first, so a dialog the site opens for the log gives it back there too).
    if (event.detail > 0) el.closest<HTMLElement>('.vz')?.focus({ preventScroll: true });
    if (recorder.running) finish();
    else recorder.start();
    update();
  });
  window.addEventListener('pagehide', finish);
  update();
  return { el, update };
}
