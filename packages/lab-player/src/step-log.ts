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
 * This is the recorder, without a DOM (tested in Node); its button in the controls: `step-log-button.ts`.
 */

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
export const createStepLog = (now: () => number = Date.now): StepLogRecorder => new Recorder(now);

type LoggedRun = StepLog['runs'][number];

class Recorder implements StepLogRecorder {
  private run: LoggedRun = { name: '', titles: [] };
  private index = 0;
  private log: StepLog | null = null;

  constructor(private readonly now: () => number) {}

  get running(): boolean {
    return this.log !== null;
  }

  get count(): number {
    return this.log?.steps.length ?? 0;
  }

  load(name: string, titles: readonly string[]): void {
    this.run = { name, titles: [...titles] };
    this.index = 0;
  }

  show(index: number): void {
    this.index = index;
    if (this.log) this.add(this.log);
  }

  start(): void {
    if (this.log) return;
    const at = this.now();
    this.log = { version: 1, startedAt: at, endedAt: at, runs: [], steps: [] };
    this.add(this.log);
  }

  stop(): StepLog | null {
    const done = this.log;
    this.log = null;
    if (done) done.endedAt = this.now();
    return done;
  }

  /** Notes the step on screen, unless it is the one noted last. */
  private add(log: StepLog): void {
    const { run, index } = this;
    if (!run.titles.length) return;
    const place = placeOf(run, log.runs);
    const step = index + 1;
    const last = log.steps.at(-1);
    if (last?.run === place && last.step === step) return;
    log.steps.push({ run: place, step, title: run.titles[index] ?? '', at: this.now() });
  }
}

/** The run's place in `runs`, where it is put when it isn't there yet. */
function placeOf(run: LoggedRun, runs: LoggedRun[]): number {
  const place = runs.findIndex((other) => isSameRun(other, run));
  if (place >= 0) return place;
  runs.push({ name: run.name, titles: [...run.titles] });
  return runs.length - 1;
}

const isSameRun = (a: LoggedRun, b: LoggedRun): boolean =>
  a.name === b.name && a.titles.length === b.titles.length && a.titles.every((title, i) => title === b.titles[i]);
