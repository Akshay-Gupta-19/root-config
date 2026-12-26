/**
 * What `createVisualizer` takes and gives, as types, and its settings with every default filled in.
 * visualizer.ts exports the types.
 */
import type { CodeFile } from './code-file.js';
import type { CodeMarks } from './code-panel.js';
import type { LegendItem } from './legend.js';
import type { Player } from './player.js';
import type { StepLog } from './step-log.js';
import type { Frame } from './trace.js';
import { withoutUndefined } from './without-undefined.js';

/** What a panel's view gets with each step. */
export interface RenderContext {
  /** ms to animate the change (0 when instant). */
  duration: number;
  /** Draw without transitions (a jump, a load, a measurement). */
  instant: boolean;
  /** 1 forwards, -1 backwards, 0 for a load or jump to the same step. */
  direction: number;
  index: number;
}

/** A view drawn in a panel: any `visual-lab` view, or one of the site's own. */
export interface PanelComponent {
  el: Element;
  update(state: never, ctx: RenderContext): void;
}

export interface PanelSpec {
  /** The key of this panel's state in each frame's `state`. */
  key: string;
  component: PanelComponent;
  title?: string;
  wide?: boolean;
  className?: string;
}

export interface Complexity {
  label: string;
  value: string;
}

/** The code beside the stage: one listing, or several files. */
export interface CodeOptions {
  /** Java source (omit to hide the panel). */
  code?: string;
  codeTitle?: string;
  /** Several files, each a tab; a step opens the one it names (`Frame.file`). In place of `code`. */
  files?: readonly CodeFile[];
}

export interface VisualizerConfig extends CodeOptions {
  title?: string;
  subtitle?: string;
  /** The topic shown top left in fullscreen (defaults to the title). */
  topic?: string;
  complexity?: Complexity[];
  legend?: LegendItem[];
  panels?: PanelSpec[];
  /** Show the variables panel (default true). */
  showVars?: boolean;
  frames?: Frame[];
  /** ms per step at 1× speed. */
  interval?: number;
  /** A denser layout for small showcase widgets. */
  compact?: boolean;
  /**
   * The page's input form: a toolbar button (I) hides and shows it in every mode, and fullscreen
   * moves it inside so a run can be changed there. Defaults to a <form> right before `root`.
   */
  inputs?: HTMLElement | null;
  /**
   * The question (inside `inputs` on the page): in fullscreen it moves to its own bar, with its own
   * button (Q), starting hidden in every mode. Default: none.
   */
  question?: HTMLElement | null;
  /**
   * The webcam button (W) in the controls, with minimise (M) and full screen (Z) once it is on
   * (`webcam.ts`). Default true; the camera itself stays off until the viewer turns it on.
   */
  webcam?: boolean;
  /**
   * The teleprompter (T): a band with the viewer's own points for each step, typed on the page and
   * kept in the browser (`prompter.ts`). `{ open: true }` shows the band until the viewer hides it, for a
   * page made to be presented; a step's `prompt` (`trace.ts`) gives it points to start with. Default false.
   */
  prompter?: boolean | { open?: boolean };
  /**
   * The step log: a button that records which step was on screen when, from its first click to its
   * second, and hands the log to this function (`step-log.ts`). Nothing is sent or saved by the player.
   * Default: none, no button.
   */
  stepLog?: (log: StepLog) => void;
  /**
   * How fullscreen (F) sizes the stage: 'screen' (default) shrinks it until the tallest step fits;
   * 'width' never shrinks it, for drawings that are read (code): it scrolls, and each step scrolls to
   * what its views mark with the class `vz-follow`. The recording frame (V) always fits the screen.
   */
  fit?: 'screen' | 'width';
}

/** What `load` may change besides the frames. */
export interface LoadOptions extends CodeOptions {
  title?: string;
  subtitle?: string;
  complexity?: Complexity[];
  legend?: LegendItem[];
  /** New titles for panels created with a title, by panel key. */
  panelTitles?: Record<string, string>;
  /** Lines drawn red / green for the whole run. */
  marks?: CodeMarks;
  /** The run's call ("minEatingSpeed([3, 6, 7, 11], 8)"), popped up for every step without its own `op`. */
  op?: string | null;
  /** A name for this run that stays when its title changes: what the teleprompter's points are kept under and the step log calls it (default: the title). */
  run?: string;
}

export interface Visualizer {
  el: HTMLDivElement;
  player: Player<Frame>;
  load(frames: Frame[], options?: LoadOptions): void;
}

/** The configuration with its defaults: nothing left to guess. */
export interface VisualizerSettings extends Required<Omit<VisualizerConfig, 'files' | 'prompter' | 'stepLog'>>, Pick<VisualizerConfig, 'files'> {
  /** Null: no teleprompter. */
  prompter: { open: boolean } | null;
  stepLog: ((log: StepLog) => void) | null;
}

const DEFAULTS = {
  title: '', subtitle: '', topic: '', complexity: [], legend: [], panels: [], code: '', codeTitle: 'Java', showVars: true,
  frames: [], interval: 1600, compact: false, question: null, webcam: true, fit: 'screen',
} satisfies VisualizerConfig;

/** `config` with its defaults; the inputs are, unless it says otherwise, a <form> right before `root`. */
export function readConfig(root: HTMLElement, { prompter, stepLog, inputs, ...config }: VisualizerConfig): VisualizerSettings {
  return {
    ...DEFAULTS,
    ...withoutUndefined(config), // a site in plain JavaScript may pass `undefined` for "the default"
    inputs: inputs === undefined ? formBefore(root) : inputs,
    prompter: prompter ? { open: typeof prompter === 'object' && Boolean(prompter.open) } : null,
    stepLog: stepLog ?? null,
  };
}

function formBefore(root: HTMLElement): HTMLElement | null {
  const sibling = root.previousElementSibling;
  return sibling instanceof HTMLElement && sibling.matches('form') ? sibling : null;
}
