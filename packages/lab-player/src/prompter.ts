/**
 * The prompter: a band across the top of the box with the presenter's own points for the step on
 * screen, to glance at while recording or teaching (`createVisualizer(root, { prompter: true })`).
 * T or its button shows and hides it, and the choice is remembered; it is off until the first time. A
 * click on the band, or E, opens a text box for this step: one point per line, saved while typing. A
 * step with no points shows an empty band. A step can bring points of its own (its frame's `prompt`): they show
 * until the presenter writes others, and again once those are cleared. A page made to be presented can
 * open with the band shown (`prompter: { open: true }`); hiding it there is remembered for such pages alone.
 *
 * - It never shows in the recording frame (V, B): a video made from the lab stays clean.
 * - The band keeps one height for the whole run, so the drawing never jumps between steps; the
 *   points shrink to fit it.
 * - The points stay in this browser (localStorage, per page): nothing is sent anywhere.
 *
 * This file is the band and its text box. What each step shows, and saving it: `run-points.ts`; which
 * step a point belongs to, also after the run's steps changed: `points.ts`. Styles: `.vz-prompter*` in
 * `css/player.css`.
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { fitText } from './fit-text.js';
import { ICONS } from './icons.js';
import { pointLines } from './points.js';
import { RunPoints, type StepPrompt } from './run-points.js';
import { readStored, store } from './storage.js';
import { createToolButton, setLabel } from './tool-button.js';

/** The prompter's keys, for the visualizer's "?" list. */
export const PROMPTER_SHORTCUTS = [
  { keys: ['T'], label: 'Teleprompter: your points, on / off' },
  { keys: ['E'], label: "Edit this step's points" },
];

export interface Prompter {
  /** The button for the controls bar. */
  button: HTMLButtonElement;
  /** The band, placed at the top of the visualizer's frame. */
  band: HTMLElement;
  /** A run was loaded: its name, each step's note and the points it brings. */
  load(run: string, notes: readonly string[], prompts: readonly StepPrompt[]): void;
  /** The step on screen changed. */
  show(index: number): void;
  /** Handles T or E; true when the key was the prompter's. */
  handleKey(key: string): boolean;
}

/** Whether the band is shown: shared by every page of the site, like the theme; pages that open with it share their own. */
const SHOWN_KEY = 'vz-prompter';
const OPEN_KEY = 'vz-prompter-open';
const TEXT_SIZES = { min: 14, max: 40 };

export interface PrompterOptions {
  /** The band takes or gives back room (the stage re-fits). */
  onResize: () => void;
  /** The text box opens (the player pauses). */
  onEdit: () => void;
  /** The band shows until the viewer hides it (default: hidden until they show it). */
  open?: boolean;
}

/** `target`: the visualizer (`.vz`), which gets the focus back after editing, so its keys work. */
export const createPrompter = (target: HTMLElement, options: PrompterOptions): Prompter => new PrompterBand(target, options);

class PrompterBand implements Prompter {
  readonly button = createToolButton({ tool: 'prompter', icon: ICONS.prompter });
  readonly band: HTMLElement;
  private readonly list = h('ul', { class: 'vz-prompter-points' });
  private readonly hint = h('p', { class: 'vz-prompter-hint' }, 'Click or press E: a word or two per point');
  private readonly status = h('p', { class: 'vz-prompter-status', role: 'status' });
  private readonly input = h('textarea', {
    class: 'vz-prompter-input', rows: '4', spellcheck: 'false', placeholder: 'One point per line', 'aria-label': "This step's points, one per line", hidden: true,
  });
  private readonly points = new RunPoints(`vz-points:${location.pathname}`);
  private readonly shownKey: string;
  private shown: boolean;
  private step = 0;

  constructor(private readonly target: HTMLElement, private readonly options: PrompterOptions) {
    this.shownKey = options.open ? OPEN_KEY : SHOWN_KEY;
    this.shown = (readStored(this.shownKey) ?? (options.open ? 'on' : 'off')) === 'on';
    this.band = h('div', { class: 'vz-prompter' }, this.list, this.hint, this.input, this.status);
    this.button.addEventListener('click', () => this.toggle());
    this.listenToBand();
    this.listenToInput();
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.fit()).observe(this.band);
    this.render();
  }

  load(run: string, notes: readonly string[], prompts: readonly StepPrompt[]): void {
    this.closeEditor(); // while the points are still those of the run being edited
    this.points.load({ run, notes, prompts });
    this.step = 0;
    this.render();
  }

  show(step: number): void {
    if (step === this.step) return;
    this.closeEditor();
    this.step = step;
    this.render();
  }

  handleKey(key: string): boolean {
    const letter = key.toLowerCase();
    if ((letter !== 't' && letter !== 'e') || this.target.classList.contains('is-recording')) return false;
    if (letter === 't') this.toggle();
    else this.edit();
    return true;
  }

  private listenToBand(): void {
    this.band.addEventListener('click', () => this.edit());
    // A press beside the open text box keeps the typing going, instead of closing and reopening it.
    this.band.addEventListener('mousedown', (event) => {
      if (this.isEditing() && event.target !== this.input) event.preventDefault();
    });
  }

  private listenToInput(): void {
    const { input } = this;
    input.addEventListener('input', () => this.points.write(this.step, input.value));
    input.addEventListener('blur', () => {
      // Another window taking the focus isn't the end of the edit: the text box still has it here.
      if (document.activeElement !== input) this.closeEditor();
    });
    // Typing never reaches the player's keys. Esc and Ctrl + Enter finish; Esc also leaves the browser's own fullscreen.
    input.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (!isFinishing(event)) return;
      event.preventDefault();
      this.closeEditor();
    });
  }

  private isEditing(): boolean {
    return !this.input.hidden;
  }

  private toggle(): void {
    this.closeEditor();
    this.shown = !this.shown;
    store(this.shownKey, this.shown ? 'on' : 'off');
    this.render();
    this.options.onResize();
  }

  private edit(): void {
    if (!this.points.hasSteps || this.isEditing()) return;
    this.shown = true;
    this.input.value = this.points.textAt(this.step);
    this.input.hidden = false;
    this.options.onEdit();
    this.render();
    this.options.onResize();
    this.input.focus();
  }

  private closeEditor(): void {
    if (!this.isEditing()) return;
    this.points.write(this.step, this.input.value); // also when nothing was typed: points looked at on a changed step are its own now
    const hadFocus = document.activeElement === this.input;
    this.input.hidden = true;
    this.render();
    this.options.onResize();
    if (hadFocus) this.target.focus({ preventScroll: true });
  }

  private render(): void {
    const { band, button, list, hint, points, step } = this;
    band.hidden = !this.shown;
    band.classList.toggle('is-editing', this.isEditing());
    band.classList.toggle('is-moved', points.isMoved(step));
    button.setAttribute('aria-pressed', String(this.shown));
    setLabel(button, this.shown ? 'Hide the teleprompter (T)' : 'Teleprompter: your points (T)');
    list.hidden = this.isEditing();
    list.replaceChildren(...pointLines(points.textAt(step)).map((point) => h('li', {}, point)));
    // The hint stays until the run has its first point; after that an empty step is just empty.
    hint.hidden = this.isEditing() || points.hasAny;
    this.status.textContent = this.statusText();
    this.fit();
  }

  private statusText(): string {
    if (this.points.isUnsaved) return "This browser can't save them: they last until you leave the page";
    return this.points.isMoved(this.step) ? 'This step changed: check' : '';
  }

  private fit(): void {
    fitText(this.list, TEXT_SIZES);
  }
}

const isFinishing = ({ key, ctrlKey, metaKey }: KeyboardEvent): boolean => key === 'Escape' || (key === 'Enter' && (ctrlKey || metaKey));
