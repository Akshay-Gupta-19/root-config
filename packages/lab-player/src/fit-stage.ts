/**
 * How the drawing fits the screen in fullscreen. By default (`fit: 'screen'`) the stage shrinks until
 * the tallest step of the run fits; with `fit: 'width'` it keeps its size in fullscreen (F) and scrolls
 * to what each step marks (follow.ts). In a window, and in the code modes, nothing is done.
 */
import { followScroll } from './follow.js';
import type { Player } from './player.js';
import type { Stage } from './stage.js';
import type { Frame } from './trace.js';
import { isCodeMode, type FullscreenMode } from './view-toggles.js';
import type { VisualizerSettings } from './visualizer-config.js';

/** After the views have measured their new width. */
const SETTLE_MS = 80;
const RESIZE_MS = 120;
const MAX_ATTEMPTS = 4;
const MIN_ZOOM = 0.5;
/** Kept free, so rounding never brings a scrollbar back. */
const ZOOM_MARGIN = 0.005;
/** A long run is measured on about this many of its steps. */
const MEASURED_STEPS = 80;

/** The parts of the box that take part. */
export interface FitParts {
  box: HTMLElement;
  /** What scrolls: the main part and the side column. */
  body: HTMLElement;
  /** What is zoomed: the stage with the operation, legend and note. */
  main: HTMLElement;
  side: HTMLElement;
  stage: Stage;
  player: Player<Frame>;
  fit: VisualizerSettings['fit'];
}

/** Draws without transitions: they are off while `draw` runs and come back on the next frame. */
export function drawInstantly(box: HTMLElement, draw: () => void): void {
  box.classList.add('is-instant');
  draw();
  void box.offsetWidth; // commit the un-animated styles before transitions come back
  requestAnimationFrame(() => box.classList.remove('is-instant'));
}

export class StageFit {
  private mode: FullscreenMode = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly parts: FitParts) {
    window.addEventListener('resize', () => this.after(RESIZE_MS, () => this.start()));
  }

  /** Fits again once things have settled; asking twice fits once. */
  soon(): void {
    this.after(SETTLE_MS, () => this.start());
  }

  enterMode(mode: FullscreenMode): void {
    this.mode = mode;
  }

  /** With `fit: 'width'` in fullscreen: scrolls to what the step marks. */
  follow(behavior: ScrollBehavior): void {
    if (this.keepsSize()) scrollToMarks(this.parts, behavior);
  }

  private after(ms: number, run: () => void): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(run, ms);
  }

  private keepsSize(): boolean {
    return this.parts.fit === 'width' && this.mode === 'wide';
  }

  private isInFullscreen(): boolean {
    const { box, player } = this.parts;
    return box.classList.contains('is-fullscreen') && !isCodeMode(this.mode) && player.frames.length > 0;
  }

  private start(): void {
    this.parts.main.style.zoom = '';
    if (!this.isInFullscreen()) return;
    if (this.keepsSize()) this.follow('instant');
    else this.shrink(MAX_ATTEMPTS);
  }

  /** Zooming changes the views' width, and so their layout: it measures again a few times. */
  private shrink(attemptsLeft: number): void {
    const { style } = this.parts.main;
    const share = shareThatFits(this.parts);
    if (share >= 1 || attemptsLeft === 0) return;
    const zoom = (Number.parseFloat(style.zoom) || 1) * share;
    style.zoom = String(Math.max(MIN_ZOOM, zoom - ZOOM_MARGIN));
    this.after(SETTLE_MS, () => (this.isInFullscreen() ? this.shrink(attemptsLeft - 1) : this.start()));
  }
}

/** The room there is for the stage, as a share of what the tallest step takes (1 or more: it fits). */
function shareThatFits(parts: FitParts): number {
  const { body, main, side } = parts;
  // On narrow screens the code sits below the stage and takes a fixed share of the height.
  const below = !side.hidden && side.offsetLeft === main.offsetLeft ? side.offsetHeight : 0;
  const available = body.clientHeight - below;
  const tallest = tallestStep(parts) - below;
  return tallest <= available + 1 ? 1 : available / tallest;
}

/** The tallest the body gets over the run: its steps are drawn one after the other, unseen. */
function tallestStep({ box, body, stage, player }: FitParts): number {
  const { frames, index } = player;
  const drawStep = (i: number): void => stage.draw(frames[i]?.state, { duration: 0, instant: true, direction: 0, index: i });
  let tallest = 0;
  drawInstantly(box, () => {
    for (const i of stepsToMeasure(frames.length)) {
      drawStep(i);
      tallest = Math.max(tallest, body.scrollHeight);
    }
    drawStep(index);
  });
  return tallest;
}

/** Every step of a short run, evenly spread ones of a long run; the last one always. */
export function stepsToMeasure(total: number): number[] {
  const stride = Math.max(1, Math.ceil(total / MEASURED_STEPS));
  const spread = Array.from({ length: Math.ceil(total / stride) }, (_, i) => i * stride);
  return spread.at(-1) === total - 1 ? spread : [...spread, total - 1];
}

function scrollToMarks({ body, stage }: FitParts, behavior: ScrollBehavior): void {
  const origin = body.getBoundingClientRect().top - body.scrollTop;
  const marks = stage.marks().map((mark) => {
    const { top, bottom } = mark.getBoundingClientRect();
    return { top: top - origin, bottom: bottom - origin };
  });
  body.scrollTo({ top: followScroll(marks, { scroll: body.scrollTop, height: body.clientHeight }), behavior });
}
