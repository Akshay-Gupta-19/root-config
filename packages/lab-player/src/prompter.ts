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
 * Which step a point belongs to, also after the run's steps changed: `points.ts`. Styles:
 * `.vz-prompter*` in `css/player.css`.
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { ICONS } from './icons.js';
import { ownText, placePoints, pointLines, writePoints, type PlacedPoints, type StepPoints } from './points.js';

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
  load(run: string, notes: readonly string[], prompts: readonly (readonly string[] | undefined)[]): void;
  /** The step on screen changed. */
  show(index: number): void;
  /** Handles T or E; true when the key was the prompter's. */
  handleKey(key: string): boolean;
}

/** Whether the band is shown: shared by every page of the site, like the theme; pages that open with it share their own. */
const SHOWN_KEY = 'vz-prompter';
const OPEN_KEY = 'vz-prompter-open';
const MIN_PX = 14;
const MAX_PX = 40;

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage is blocked
  }
};
const write = (key: string, value: string): boolean => {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};

const isStepPoints = (value: unknown): value is StepPoints => {
  const entry = value as Partial<StepPoints> | null;
  return typeof entry?.run === 'string' && typeof entry.note === 'string' && typeof entry.nth === 'number' && typeof entry.step === 'number' && typeof entry.text === 'string';
};

/**
 * @param target   the visualizer (`.vz`): gets the focus back after editing, so its keys work
 * @param onResize runs when the band takes or gives back room (the stage re-fits)
 * @param onEdit   runs when the text box opens (the player pauses)
 * @param open     the band shows until the viewer hides it (default: hidden until they show it)
 */
export function createPrompter(target: HTMLElement, { onResize, onEdit, open = false }: { onResize: () => void; onEdit: () => void; open?: boolean }): Prompter {
  const shownKey = open ? OPEN_KEY : SHOWN_KEY;
  const storageKey = `vz-points:${location.pathname}`;
  const button = h('button', { class: 'vz-btn vz-tool', type: 'button', 'data-tool': 'prompter' });
  button.innerHTML = ICONS.prompter;
  const list = h('ul', { class: 'vz-prompter-points' });
  const hint = h('p', { class: 'vz-prompter-hint' }, 'Click or press E: a word or two per point');
  const status = h('p', { class: 'vz-prompter-status', role: 'status' });
  const input = h('textarea', { class: 'vz-prompter-input', rows: '4', spellcheck: 'false', placeholder: 'One point per line', 'aria-label': "This step's points, one per line", hidden: true });
  const band = h('div', { class: 'vz-prompter' }, list, hint, input, status);

  let shown = (read(shownKey) ?? (open ? 'on' : 'off')) === 'on';
  let run = '';
  let notes: readonly string[] = [];
  let prompts: readonly (readonly string[] | undefined)[] = [];
  let index = 0;
  let saved: StepPoints[] = [];
  let placed: (PlacedPoints | null)[] = [];
  let failed = false;

  /** What storage holds now: another tab may have written since. If it can't be read, what this page has. */
  function readSaved(): StepPoints[] {
    if (failed) return saved;
    try {
      const value: unknown = JSON.parse(read(storageKey) ?? '[]');
      return Array.isArray(value) ? value.filter(isStepPoints) : [];
    } catch {
      return [];
    }
  }

  function save(text: string): void {
    saved = writePoints(readSaved(), run, notes, index, ownText(text, prompts[index]));
    failed = !write(storageKey, JSON.stringify(saved));
    placed = placePoints(saved, run, notes);
  }

  /** What this step shows: the presenter's points, or the ones it brings. */
  const textHere = (): string => placed[index]?.text ?? prompts[index]?.join('\n') ?? '';

  /** The largest size (whole px) at which the step's points fit the band. */
  function fit(): void {
    if (list.hidden || !list.clientHeight) return;
    let low = MIN_PX;
    let high = MAX_PX + 1;
    while (high - low > 1) {
      const size = (low + high) >> 1;
      list.style.fontSize = `${size}px`;
      if (list.scrollHeight <= list.clientHeight + 1 && list.scrollWidth <= list.clientWidth + 1) low = size;
      else high = size;
    }
    list.style.fontSize = `${low}px`;
  }

  function render(): void {
    const editing = !input.hidden;
    const here = placed[index] ?? null;
    band.hidden = !shown;
    button.setAttribute('aria-pressed', String(shown));
    button.title = shown ? 'Hide the teleprompter (T)' : 'Teleprompter: your points (T)';
    button.setAttribute('aria-label', button.title);
    band.classList.toggle('is-editing', editing);
    band.classList.toggle('is-moved', Boolean(here?.moved));
    list.hidden = editing;
    list.replaceChildren(...pointLines(textHere()).map((point) => h('li', {}, point)));
    // The hint stays until the run has its first point; after that an empty step is just empty.
    hint.hidden = editing || placed.some(Boolean) || prompts.some((p) => p?.length);
    status.textContent = failed ? "This browser can't save them: they last until you leave the page" : here?.moved ? 'This step changed: check' : '';
    fit();
  }

  function edit(): void {
    if (!notes.length || !input.hidden) return;
    shown = true;
    input.value = textHere();
    input.hidden = false;
    onEdit();
    render();
    onResize();
    input.focus();
  }

  function closeEditor(): void {
    if (input.hidden) return;
    save(input.value); // also when nothing was typed: points looked at on a changed step are its own now
    const focused = document.activeElement === input;
    input.hidden = true;
    render();
    onResize();
    if (focused) target.focus({ preventScroll: true });
  }

  function toggle(): void {
    closeEditor();
    shown = !shown;
    write(shownKey, shown ? 'on' : 'off');
    render();
    onResize();
  }

  button.addEventListener('click', toggle);
  band.addEventListener('click', edit);
  // A press beside the open text box keeps the typing going, instead of closing and reopening it.
  band.addEventListener('mousedown', (event) => {
    if (!input.hidden && event.target !== input) event.preventDefault();
  });
  input.addEventListener('input', () => save(input.value));
  input.addEventListener('blur', () => {
    // Another window taking the focus isn't the end of the edit: the text box still has it here.
    if (document.activeElement !== input) closeEditor();
  });
  // Typing never reaches the player's keys. Esc and Ctrl + Enter finish; Esc also leaves the browser's own fullscreen.
  input.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'Escape' || (event.key === 'Enter' && (event.ctrlKey || event.metaKey))) {
      event.preventDefault();
      closeEditor();
    }
  });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(band);

  render();
  return {
    button,
    band,
    load(name, stepNotes, stepPrompts) {
      closeEditor(); // while `run` and `notes` are still the ones being edited
      run = name;
      notes = stepNotes;
      prompts = stepPrompts;
      index = 0;
      saved = readSaved();
      placed = placePoints(saved, run, notes);
      render();
    },
    show(next) {
      if (next === index) return;
      closeEditor();
      index = next;
      render();
    },
    handleKey(key) {
      const k = key.toLowerCase();
      if ((k !== 't' && k !== 'e') || target.classList.contains('is-recording')) return false;
      if (k === 't') toggle();
      else edit();
      return true;
    },
  };
}
