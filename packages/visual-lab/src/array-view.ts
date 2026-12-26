/**
 * ArrayView: an array with indexed cells, values, tones, pointers, sliding windows, floating values
 * (lifted above a cell) and arc arrows between cells. HTML cells moved by CSS transitions (keyed by
 * index, or by `id` when items should travel); styles `.av-*` in `css/visual-lab.css`. Where everything
 * goes: `array-geometry.ts`.
 *
 * Options and state: `array-state.ts`.
 */
import type { ArrayItem, ArrayOptions, ArrayState, ArrayWindow } from './array-state.js';
import {
  ARRAY_DEFAULTS, arrowCurve, fittingCell, heightWithPointers, isDimmed, itemsOf, measureArray, stackPointers, windowBox, windowsOf,
  type LayoutMetrics, type ResolvedArrayOptions, type StackedPointer,
} from './array-geometry.js';
import { h, s, onResize, replayClass, setTone, syncKeyed, withoutTransitions } from './dom.js';
import { pointerOffset } from './pointers.js';
import type { UpdateContext } from './update-context.js';

export type { ArrayItem, ArrayOptions, ArrayState, ArrayWindow, Value } from './array-state.js';

/** One drawing: the state, its cells' items, where things go, and how long what leaves takes (ms). */
interface Scene {
  state: ArrayState;
  items: readonly (ArrayItem | null)[];
  /** The number of cells, empty ones included. */
  count: number;
  metrics: LayoutMetrics;
  exitMs: number;
}

/** A value on the drawing: in the cell at index `at`, or floating above it. */
interface DrawnItem extends ArrayItem {
  at: number;
  tone?: string | null | undefined;
  isDim?: boolean;
  isFloating?: boolean;
}

export class ArrayView {
  readonly el: HTMLDivElement;
  private readonly opts: ResolvedArrayOptions;
  private readonly slots = h('div', { class: 'av-layer' });
  private readonly windowsLayer = h('div', { class: 'av-layer' });
  private readonly itemsLayer = h('div', { class: 'av-layer' });
  private readonly pointersLayer = h('div', { class: 'av-layer' });
  private readonly arrowsSvg = s('svg', { class: 'av-arrows', 'aria-hidden': 'true' });
  private readonly track: HTMLDivElement;
  private state: ArrayState = {};
  private width = 0;

  constructor(options: ArrayOptions = {}) {
    this.opts = { ...ARRAY_DEFAULTS, ...options };
    this.track = h('div', { class: 'av-track' }, this.slots, this.windowsLayer, this.arrowsSvg, this.itemsLayer, this.pointersLayer);
    this.el = h('div', { class: `av${this.opts.filled ? ' av--filled' : ''}`, role: 'img', 'aria-label': 'Array' }, this.track);
    onResize(this.el, (width) => {
      this.width = width;
      withoutTransitions(this.el, () => this.render({ duration: 0 }));
    });
  }

  update(state: ArrayState = {}, ctx: UpdateContext = {}): void {
    this.state = state;
    this.render(ctx);
    for (const index of state.flash ?? []) {
      const slot = this.slots.querySelector(`[data-key="${index}"]`);
      if (slot) replayClass(slot, 'is-flash');
    }
  }

  private render({ duration }: UpdateContext): void {
    const { state } = this;
    const items = itemsOf(state);
    const count = Math.max(items.length, this.opts.minCells);
    const metrics = this.measure(count);
    const scene: Scene = { state, items, count, metrics, exitMs: duration ?? 400 };
    const { pointers, rows } = stackPointers(state.pointers, metrics.pointerRows);
    this.el.classList.toggle('av--filled', state.filled ?? !!this.opts.filled);
    this.el.style.setProperty('--cell', `${metrics.cellSize}px`);
    this.el.style.height = `${heightWithPointers(metrics, rows)}px`;
    this.track.style.width = `${metrics.width}px`;
    this.renderSlots(scene);
    this.renderItems(scene);
    this.renderWindows(scene);
    this.renderPointers(pointers, scene);
    this.renderArrows(state.arrows ?? [], metrics);
  }

  /** Geometry for the current width and number of cells. */
  private measure(count: number): LayoutMetrics {
    const { opts: options, width } = this;
    // Cells may grow a little when the visualization is shown fullscreen.
    const maxCell = this.el.closest('.is-fullscreen') ? Math.round(options.cellSize * 1.4) : options.cellSize;
    return measureArray(count, { cellSize: fittingCell(count, { width, maxCell, options }), options });
  }

  /** One slot per index: the index label and the empty / tone state. */
  private renderSlots({ state, items, count, metrics, exitMs }: Scene): void {
    const { showIndices } = this.opts;
    syncKeyed(this.slots, Array.from({ length: count }, (_, i) => i), {
      key: (i) => i,
      exitMs,
      create: () => h('div', { class: 'av-slot' }, showIndices ? h('small', { class: 'av-index' }) : null),
      update: (el, i) => {
        const isEmpty = !items[i];
        if (el.firstChild) el.firstChild.textContent = String(state.indexLabels?.[i] ?? i);
        el.style.translate = `${i * metrics.pitch}px ${metrics.cellsY}px`;
        el.classList.toggle('is-empty', isEmpty);
        el.classList.toggle('is-hidden', isEmpty && !!state.hideEmpty);
        el.classList.toggle('is-dim', isDimmed(i, state.dim));
        setTone(el, state.tones?.[i]);
      },
    });
  }

  /** Values in cells and floating ones share one keyed layer, so an id can travel between "lifted" and "in a cell". */
  private renderItems({ state, items, metrics, exitMs }: Scene): void {
    const placed: DrawnItem[] = items.flatMap((item, at) => (item ? [{ ...item, at, tone: state.tones?.[at], isDim: isDimmed(at, state.dim) }] : []));
    const floating: DrawnItem[] = (state.floating ?? []).map((item) => ({ ...item, isFloating: true }));
    syncKeyed(this.itemsLayer, [...placed, ...floating], {
      key: (item) => item.id,
      exitMs,
      create: (item) => h('div', { class: 'av-item' }, h('i', { class: 'av-icon', 'aria-hidden': 'true' }), h('span', {}, String(item.value))),
      update: (el, item) => {
        const icon = item.isFloating ? null : (state.icons?.[item.at] ?? null);
        setIcon(el.firstChild as HTMLElement, icon);
        showValue(el, String(item.value));
        el.style.translate = `${item.at * metrics.pitch}px ${item.isFloating ? metrics.top : metrics.cellsY}px`;
        el.classList.toggle('has-icon', !!icon);
        el.classList.toggle('is-floating', !!item.isFloating);
        el.classList.toggle('is-dim', !!item.isDim);
        setTone(el, item.tone);
      },
    });
  }

  /** Sliding windows. */
  private renderWindows({ state, metrics, exitMs }: Scene): void {
    syncKeyed(this.windowsLayer, windowsOf(state), {
      key: (win, i) => win.key ?? i,
      exitMs,
      create: () => h('div', { class: 'av-window' }, h('span', { class: 'av-window-label' }, h('i', { class: 'av-window-icon', 'aria-hidden': 'true' }), h('span'))),
      update: (el, win) => {
        const box = windowBox(win, metrics);
        el.style.translate = `${box.x}px ${box.y}px`;
        el.style.width = `${box.width}px`;
        el.style.height = `${box.height}px`;
        el.classList.toggle('is-empty', box.span === 0);
        showWindowLabel(el.firstChild as HTMLElement, win);
        setTone(el, win.tone ?? 'discovered');
      },
    });
  }

  private renderPointers(pointers: readonly StackedPointer[], { metrics, exitMs }: Scene): void {
    syncKeyed(this.pointersLayer, pointers, {
      key: (pointer) => pointer.name,
      exitMs,
      create: () => h('div', { class: 'av-pointer' }, h('span')),
      update: (el, { label, color, at, level, long }) => {
        (el.firstChild as HTMLElement).textContent = label;
        el.style.setProperty('--ptr', color);
        el.style.translate = `calc(${Number(at) * metrics.pitch + metrics.cellSize / 2}px - 50%) ${metrics.pointersY + pointerOffset(level)}px`;
        el.classList.toggle('is-stacked', level > 0);
        el.classList.toggle('is-long', !!long && level === 0);
      },
    });
  }

  private renderArrows(arrows: NonNullable<ArrayState['arrows']>, metrics: LayoutMetrics): void {
    this.arrowsSvg.setAttribute('width', String(Math.max(metrics.width, 1)));
    this.arrowsSvg.setAttribute('height', String(metrics.cellsY));
    this.arrowsSvg.replaceChildren(...arrows.map((arrow) => createArrow(arrow, metrics)));
  }
}

/** Sets an element's SVG markup, skipping the DOM work when it hasn't changed. */
function setIcon(el: Element & { _svg?: string | null }, svg: string | null): void {
  if (el._svg === svg) return;
  el._svg = svg;
  el.innerHTML = svg ?? '';
}

/** An item's value; a changed one pulses. */
function showValue(el: HTMLElement, text: string): void {
  const value = el.lastChild as HTMLSpanElement;
  if (value.textContent === text) return;
  replayClass(el, 'is-updated');
  value.textContent = text;
}

function showWindowLabel(label: HTMLElement, win: ArrayWindow): void {
  const [icon, text] = [...label.children] as [HTMLElement, HTMLElement];
  setIcon(icon, win.icon ?? null);
  icon.hidden = !win.icon;
  text.textContent = win.label ?? '';
  label.hidden = !win.label && !win.icon;
}

function createArrow(arrow: NonNullable<ArrayState['arrows']>[number], metrics: LayoutMetrics): SVGGElement {
  const { fromX, toX, y, controlX, controlY, peakY, headAngle } = arrowCurve(arrow, metrics);
  const barb = (spread: number): string => `${toX - 9 * Math.cos(headAngle + spread)},${y - 9 * Math.sin(headAngle + spread)}`;
  return s('g', { class: `av-arrow tone-${arrow.tone ?? 'current'}` },
    s('path', { d: `M${fromX},${y} Q${controlX},${controlY} ${toX},${y}` }),
    s('polygon', { points: `${toX},${y} ${barb(0.45)} ${barb(-0.45)}` }),
    arrow.label ? s('text', { x: controlX, y: peakY - 6 }, arrow.label) : null,
  );
}
