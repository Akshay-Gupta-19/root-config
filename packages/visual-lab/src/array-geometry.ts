/**
 * Where everything in an array drawing goes, in px: the numbers `ArrayView` draws in the page and
 * `layoutArray` gives to other renderers. No DOM and no colours.
 */
import type { ArrayItem, ArrayOptions, ArrayState, ArrayWindow } from './array-state.js';
import { normalizePointers, pointersHeight, POINTER_EDGE, type Pointer, type PointersState } from './pointers.js';

/** An array's options with the ones left out filled in. */
export type ResolvedArrayOptions = Required<Omit<ArrayOptions, 'filled'>> & { filled?: boolean | undefined };

export const ARRAY_DEFAULTS = {
  cellSize: 56, minCell: 30, gap: 8, lift: false, arrows: false, minCells: 0, pointerRows: 1, showIndices: true, headroom: 26,
} satisfies ArrayOptions;

export interface LayoutMetrics {
  cellSize: number;
  gap: number;
  /** From one cell's left edge to the next one's. */
  pitch: number;
  /** The top of a floating value. */
  top: number;
  cellsY: number;
  pointersY: number;
  pointerRows: number;
  width: number;
}

/** The largest cell, up to `maxCell`, at which `count` cells fit `width`; never under the smallest one allowed. */
export function fittingCell(count: number, { width, maxCell, options }: { width: number; maxCell: number; options: ResolvedArrayOptions }): number {
  const { cellSize, minCell, gap } = options;
  // Keep a little room at each side for a pointer name wider than its cell.
  const share = count ? (width - 2 * POINTER_EDGE - (count - 1) * gap) / count : cellSize;
  return Math.max(minCell, Math.min(maxCell, Math.floor(share)));
}

export function measureArray(count: number, { cellSize, options }: { cellSize: number; options: ResolvedArrayOptions }): LayoutMetrics {
  const { gap, lift, arrows, headroom, showIndices, pointerRows } = options;
  const pitch = cellSize + gap;
  const top = arrows ? Math.max(46, headroom) : headroom;
  const cellsY = top + (lift ? cellSize + 22 : 0);
  const pointersY = cellsY + cellSize + (showIndices ? 26 : 10);
  return { cellSize, gap, pitch, top, cellsY, pointersY, pointerRows, width: Math.max(0, count * pitch - gap) };
}

/** The drawing's height with `rows` rows of pointer names under the cells. */
export const heightWithPointers = ({ pointersY }: LayoutMetrics, rows: number): number => pointersY + pointersHeight(rows) + 6;

/** The cells' items; plain values are keyed by their index. */
export function itemsOf({ items, values }: ArrayState): readonly (ArrayItem | null)[] {
  return items ?? (values ?? []).map((value, i) => (value === null ? null : { id: `#${i}`, value }));
}

export const isDimmed = (index: number, dim: ArrayState['dim']): boolean => !!dim && (index < dim[0] || index > dim[1]);

/** A pointer and its place in the stack at its index (0: the one with the arrow). */
export interface StackedPointer extends Pointer {
  level: number;
}

/** Pointers sharing an index stack up; `rows` is how many rows of names that takes, at least `minRows`. */
export function stackPointers(state: PointersState | null | undefined, minRows: number): { pointers: StackedPointer[]; rows: number } {
  const heights = new Map<string, number>();
  const pointers = normalizePointers(state).map((pointer) => {
    const at = String(pointer.at);
    const level = heights.get(at) ?? 0;
    heights.set(at, level + 1);
    return { ...pointer, level };
  });
  const longRows = pointers.some((pointer) => pointer.long) ? 2 : 0;
  return { pointers, rows: Math.max(minRows, longRows, ...heights.values()) };
}

export const windowsOf = ({ windows, window }: ArrayState): readonly ArrayWindow[] => windows ?? (window ? [window] : []);

/** The box round a window's cells, a little larger than they are; `span` is how many it covers. */
export function windowBox({ from, to }: ArrayWindow, { pitch, gap, cellsY, cellSize }: LayoutMetrics): { x: number; y: number; width: number; height: number; span: number } {
  const span = Math.max(0, to - from + 1);
  return { x: from * pitch - 6, y: cellsY - 7, width: Math.max(0, span * pitch - gap) + 12, height: cellSize + 14, span };
}

export interface ArrowCurve {
  fromX: number;
  toX: number;
  /** Both ends, just above the cells. */
  y: number;
  /** The curve's quadratic control point. */
  controlX: number;
  controlY: number;
  /** The highest point of the curve. */
  peakY: number;
  /** The direction the curve arrives in. */
  headAngle: number;
}

/** An arc from one cell's middle to another's, higher the further it goes. */
export function arrowCurve({ from, to }: { from: number; to: number }, { pitch, cellSize, cellsY }: LayoutMetrics): ArrowCurve {
  const [fromX = 0, toX = 0] = [from, to].map((index) => index * pitch + cellSize / 2);
  const y = cellsY - 6;
  const rise = Math.min(cellsY - 14, 18 + Math.abs(to - from) * 6);
  const controlX = (fromX + toX) / 2;
  const controlY = y - rise * 2; // the curve peaks halfway to its control point
  return { fromX, toX, y, controlX, controlY, peakY: y - rise, headAngle: Math.atan2(y - controlY, toX - controlX) };
}
