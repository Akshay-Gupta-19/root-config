/**
 * Pure headless layout calculator for `ArrayState`: turns plain algorithm array snapshots into
 * positioned slots, items, pointers, sliding windows and arc arrows with concrete Midnight colours,
 * for non-DOM GPU renderers (e.g. Skia on mobile). The positions are `ArrayView`'s own (`array-geometry.ts`).
 */
import {
  ARRAY_DEFAULTS, arrowCurve, fittingCell, heightWithPointers, isDimmed, itemsOf, measureArray, stackPointers, windowBox, windowsOf,
  type LayoutMetrics, type ResolvedArrayOptions, type StackedPointer,
} from './array-geometry.js';
import type { ArrayItem, ArrayOptions, ArrayState } from './array-state.js';
import { MIDNIGHT_PALETTE, resolvePointerColor, resolveToneColor } from './palette.js';
import { pointerOffset } from './pointers.js';

export type { LayoutMetrics } from './array-geometry.js';

export interface ArrayLayoutOptions extends ArrayOptions {
  /** Available viewport width in px; when omitted, `cellSize` is used verbatim (infinite canvas). */
  width?: number;
}

export interface ArraySlotLayout {
  index: number;
  x: number;
  y: number;
  label: string;
  empty: boolean;
  hidden: boolean;
  dim: boolean;
  tone: string | undefined;
  color: string | undefined;
}

export interface ArrayItemLayout {
  id: string;
  value: string;
  x: number;
  y: number;
  dim: boolean;
  floating: boolean;
  tone: string | undefined;
  color: string | undefined;
  flashed: boolean;
}

export interface ArrayPointerLayout {
  name: string;
  label: string;
  x: number;
  y: number;
  color: string;
  level: number;
  long: boolean;
}

export interface ArrayWindowLayout {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  label: string | undefined;
  tone: string;
  color: string;
}

export interface ArrayArrowLayout {
  fromX: number;
  toX: number;
  y: number;
  controlX: number;
  controlY: number;
  headAngle: number;
  label: string | undefined;
  tone: string;
  color: string;
}

export interface ArraySceneLayout {
  width: number;
  height: number;
  cellSize: number;
  gap: number;
  pitch: number;
  top: number;
  cellsY: number;
  pointersY: number;
  filled: boolean;
  slots: readonly ArraySlotLayout[];
  items: readonly ArrayItemLayout[];
  pointers: readonly ArrayPointerLayout[];
  windows: readonly ArrayWindowLayout[];
  arrows: readonly ArrayArrowLayout[];
}

/** Computes the complete, deterministic scene layout for one `ArrayState` snapshot. */
export function layoutArray(state: ArrayState = {}, { width, ...options }: ArrayLayoutOptions = {}): ArraySceneLayout {
  const resolved: ResolvedArrayOptions = { ...ARRAY_DEFAULTS, ...options };
  const items = itemsOf(state);
  const count = Math.max(items.length, resolved.minCells);
  const cellSize = width && width > 0 ? fittingCell(count, { width, maxCell: resolved.cellSize, options: resolved }) : resolved.cellSize;
  const metrics = measureArray(count, { cellSize, options: resolved });
  const { pointers, rows } = stackPointers(state.pointers, metrics.pointerRows);
  const { gap, pitch, top, cellsY, pointersY } = metrics;
  return {
    width: metrics.width, height: heightWithPointers(metrics, rows), cellSize, gap, pitch, top, cellsY, pointersY,
    filled: state.filled ?? Boolean(resolved.filled),
    slots: layoutSlots(state, items, { count, metrics, showIndices: resolved.showIndices }),
    items: layoutItems(state, items, metrics),
    pointers: pointers.map((pointer) => layoutPointer(pointer, metrics)),
    windows: layoutWindows(state, metrics),
    arrows: layoutArrows(state.arrows ?? [], metrics),
  };
}

function layoutSlots(
  state: ArrayState,
  items: readonly (ArrayItem | null)[],
  ctx: { count: number; metrics: LayoutMetrics; showIndices: boolean },
): ArraySlotLayout[] {
  const tones = state.tones ?? {};
  return Array.from({ length: ctx.count }, (_, index) => {
    const empty = !items[index];
    const tone = tones[index] ?? undefined;
    return {
      index,
      x: index * ctx.metrics.pitch,
      y: ctx.metrics.cellsY,
      label: ctx.showIndices ? String(state.indexLabels?.[index] ?? index) : '',
      empty,
      hidden: empty && Boolean(state.hideEmpty),
      dim: isDimmed(index, state.dim),
      tone,
      color: resolveToneColor(tone),
    };
  });
}

function layoutItems(state: ArrayState, items: readonly (ArrayItem | null)[], metrics: LayoutMetrics): ArrayItemLayout[] {
  const tones = state.tones ?? {};
  const flashed = new Set(state.flash ?? []);
  const placed = items.flatMap<ArrayItemLayout>((item, index) => {
    if (!item) return [];
    const tone = tones[index] ?? undefined;
    return [{
      id: String(item.id),
      value: String(item.value),
      x: index * metrics.pitch,
      y: metrics.cellsY,
      dim: isDimmed(index, state.dim),
      floating: false,
      tone,
      color: resolveToneColor(tone),
      flashed: flashed.has(index),
    }];
  });
  const floating = (state.floating ?? []).map((item) => layoutFloatingItem(item, metrics));
  return [...placed, ...floating];
}

function layoutFloatingItem(item: NonNullable<ArrayState['floating']>[number], metrics: LayoutMetrics): ArrayItemLayout {
  const tone = item.tone ?? undefined;
  return {
    id: String(item.id),
    value: String(item.value),
    x: item.at * metrics.pitch,
    y: metrics.top,
    dim: false,
    floating: true,
    tone,
    color: resolveToneColor(tone),
    flashed: false,
  };
}

function layoutPointer({ name, label, at, tone, level, long }: StackedPointer, metrics: LayoutMetrics): ArrayPointerLayout {
  return {
    name, label, level,
    x: Number(at) * metrics.pitch + metrics.cellSize / 2,
    y: metrics.pointersY + pointerOffset(level),
    color: resolvePointerColor(name, tone),
    long: Boolean(long) && level === 0,
  };
}

const layoutWindows = (state: ArrayState, metrics: LayoutMetrics): ArrayWindowLayout[] =>
  windowsOf(state).map((win, index) => {
    const { x, y, width, height } = windowBox(win, metrics);
    const tone = win.tone ?? 'discovered';
    return { key: String(win.key ?? index), x, y, width, height, label: win.label, tone, color: resolveToneColor(tone) ?? MIDNIGHT_PALETTE.cyan };
  });

const layoutArrows = (arrows: NonNullable<ArrayState['arrows']>, metrics: LayoutMetrics): ArrayArrowLayout[] =>
  arrows.map((arrow) => {
    const { fromX, toX, y, controlX, controlY, headAngle } = arrowCurve(arrow, metrics);
    const tone = arrow.tone ?? 'current';
    return { fromX, toX, y, controlX, controlY, headAngle, label: arrow.label, tone, color: resolveToneColor(tone) ?? MIDNIGHT_PALETTE.amber };
  });
