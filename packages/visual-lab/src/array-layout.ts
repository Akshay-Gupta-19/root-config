/**
 * Pure headless layout calculator for `ArrayState`: turns plain algorithm array snapshots into
 * positioned slots, items, pointers, sliding windows and arc arrows with concrete Midnight colours.
 * Shared by non-DOM GPU renderers (e.g. Skia on mobile) without duplicating `ArrayView`'s geometry.
 */
import type { ArrayItem, ArrayOptions, ArrayState } from './array-view.js';
import { MIDNIGHT_PALETTE, resolvePointerColor, resolveToneColor } from './palette.js';
import { normalizePointers, pointerOffset, pointersHeight, POINTER_EDGE } from './pointers.js';

export interface ArrayLayoutOptions extends ArrayOptions {
  /** Available viewport width in px; when omitted, `cellSize` is used verbatim (infinite canvas). */
  width?: number;
}

export interface LayoutMetrics {
  cellSize: number;
  gap: number;
  pitch: number;
  top: number;
  cellsY: number;
  pointersY: number;
  pointerRows: number;
  width: number;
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

type ResolvedOptions = Required<Omit<ArrayOptions, 'filled'>> & { filled?: boolean | undefined; width?: number | undefined };

const DEFAULT_ARRAY_OPTIONS = {
  cellSize: 56,
  minCell: 30,
  gap: 8,
  lift: false,
  arrows: false,
  minCells: 0,
  pointerRows: 1,
  showIndices: true,
  headroom: 26,
};

/** Computes the complete, deterministic scene layout for one `ArrayState` snapshot. */
export function layoutArray(state: ArrayState = {}, options: ArrayLayoutOptions = {}): ArraySceneLayout {
  const opts: ResolvedOptions = { ...DEFAULT_ARRAY_OPTIONS, ...options };
  const items = normalizeItems(state);
  const metrics = computeMetrics(Math.max(items.length, opts.minCells), opts);
  const pointerData = layoutPointers(state, metrics);
  const height = metrics.pointersY + pointersHeight(pointerData.rows) + 6;
  return {
    width: metrics.width,
    height,
    cellSize: metrics.cellSize,
    gap: metrics.gap,
    pitch: metrics.pitch,
    top: metrics.top,
    cellsY: metrics.cellsY,
    pointersY: metrics.pointersY,
    filled: state.filled ?? Boolean(opts.filled),
    slots: layoutSlots(state, items, { count: Math.max(items.length, opts.minCells), metrics, showIndices: opts.showIndices }),
    items: layoutItems(state, items, metrics),
    pointers: pointerData.items,
    windows: layoutWindows(state, metrics),
    arrows: layoutArrows(state.arrows ?? [], metrics),
  };
}

function normalizeItems(state: ArrayState): readonly (ArrayItem | null)[] {
  if (state.items) return state.items;
  return (state.values ?? []).map((value, index) => (value === null ? null : { id: `#${index}`, value }));
}

function computeMetrics(count: number, opts: ResolvedOptions): LayoutMetrics {
  const fit = opts.width && opts.width > 0 && count > 0 ? (opts.width - 2 * POINTER_EDGE - (count - 1) * opts.gap) / count : opts.cellSize;
  const cellSize = opts.width && opts.width > 0 ? Math.max(opts.minCell, Math.min(opts.cellSize, Math.floor(fit))) : opts.cellSize;
  const pitch = cellSize + opts.gap;
  const top = opts.arrows ? Math.max(46, opts.headroom) : opts.headroom;
  const liftHeight = opts.lift ? cellSize + 22 : 0;
  const cellsY = top + liftHeight;
  const pointersY = cellsY + cellSize + (opts.showIndices ? 26 : 10);
  const width = Math.max(0, count * pitch - opts.gap);
  return { cellSize, gap: opts.gap, pitch, top, cellsY, pointersY, pointerRows: opts.pointerRows, width };
}

function isDimmed(index: number, dim?: readonly [number, number]): boolean {
  if (!dim) return false;
  return index < dim[0] || index > dim[1];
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

function layoutPointers(state: ArrayState, metrics: LayoutMetrics): { items: ArrayPointerLayout[]; rows: number } {
  const levels: Record<string, number> = {};
  const items = normalizePointers(state.pointers).map<ArrayPointerLayout>((pointer) => {
    const atKey = String(pointer.at);
    const level = levels[atKey] ?? 0;
    levels[atKey] = level + 1;
    const isLong = Boolean(pointer.long) && level === 0;
    return {
      name: pointer.name,
      label: pointer.label,
      x: Number(pointer.at) * metrics.pitch + metrics.cellSize / 2,
      y: metrics.pointersY + pointerOffset(level),
      color: resolvePointerColor(pointer.name, pointer.tone),
      level,
      long: isLong,
    };
  });
  const minLongRows = items.some((pointer) => pointer.long) ? 2 : 0;
  const rows = Math.max(metrics.pointerRows, ...Object.values(levels), minLongRows);
  return { items, rows };
}

function layoutWindows(state: ArrayState, metrics: LayoutMetrics): ArrayWindowLayout[] {
  const windows = state.windows ?? (state.window ? [state.window] : []);
  return windows.map((win, index) => {
    const span = Math.max(0, win.to - win.from + 1);
    const tone = win.tone ?? 'discovered';
    return {
      key: String(win.key ?? index),
      x: win.from * metrics.pitch - 6,
      y: metrics.cellsY - 7,
      width: Math.max(0, span * metrics.pitch - metrics.gap) + 12,
      height: metrics.cellSize + 14,
      label: win.label,
      tone,
      color: resolveToneColor(tone) ?? MIDNIGHT_PALETTE.cyan,
    };
  });
}

function layoutArrows(arrows: NonNullable<ArrayState['arrows']>, metrics: LayoutMetrics): ArrayArrowLayout[] {
  const center = (index: number): number => index * metrics.pitch + metrics.cellSize / 2;
  return arrows.map((arrow) => {
    const fromX = center(arrow.from);
    const toX = center(arrow.to);
    const y = metrics.cellsY - 6;
    const lift = Math.min(metrics.cellsY - 14, 18 + Math.abs(arrow.to - arrow.from) * 6);
    const controlX = (fromX + toX) / 2;
    const controlY = y - lift * 2;
    const tone = arrow.tone ?? 'current';
    return {
      fromX,
      toX,
      y,
      controlX,
      controlY,
      headAngle: Math.atan2(y - controlY, toX - controlX),
      label: arrow.label,
      tone,
      color: resolveToneColor(tone) ?? MIDNIGHT_PALETTE.amber,
    };
  });
}
