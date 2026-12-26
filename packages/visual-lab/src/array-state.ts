/**
 * What `ArrayView` and `layoutArray` draw: the array's options and its state for one step.
 *
 * Options: { cellSize = 56, minCell = 30, gap = 8, lift = false, arrows = false, minCells = 0, pointerRows = 1, showIndices = true, headroom = 26, filled = false }
 *   lift     reserve a row above the cells for `floating` values
 *   arrows   reserve room above the cells for `arrows`
 *   headroom space above the cells for window labels (with `arrows`: for the arrows, at least 46)
 *   filled   fill a toned cell with its colour (for cells whose colour is the point, not their value)
 *
 * State (`ArrayState`):
 *   values   [3, 8, null]              plain values; null draws an empty slot. Items are keyed by index.
 *   items    [{ id, value } | null]     use instead of `values` when elements should *move* (swap, shift)
 *   tones    { 2: "current" }           tone per index (the slot and the value in it)
 *   dim      [lo, hi]                   dims every index outside lo..hi
 *   pointers { i: 0, j: 3 }             see pointers.ts; an index of -1 or n is allowed; `long: true`
 *                                      draws a longer stem, its name one row lower
 *   window   { from, to, label, tone, icon }  or `windows: [...]`; `icon` is SVG markup before the label
 *   floating [{ id, value, at, tone }]  a value hovering above index `at` (needs `lift`)
 *   icons    [svg | null]              a picture per index (SVG markup), drawn above the value
 *   arrows   [{ from, to, label, tone }]
 *   flash    [indices]                  one-shot pulse on these cells every time the frame is shown
 *   indexLabels [..]                    text under each cell in place of its index
 *   filled   true / false              overrides the `filled` option for this frame
 *   hideEmpty true                     empty slots (and their indices) are not drawn
 */
import type { PointersState } from './pointers.js';

export type Value = string | number | boolean;

export interface ArrayItem {
  id: string | number;
  value: Value;
}

export interface ArrayWindow {
  from: number;
  to: number;
  label?: string;
  tone?: string;
  icon?: string | null;
  key?: string | number;
}

export interface ArrayState {
  values?: readonly (Value | null)[];
  items?: readonly (ArrayItem | null)[];
  tones?: Readonly<Record<number, string | null | undefined>>;
  dim?: readonly [number, number];
  pointers?: PointersState | null;
  window?: ArrayWindow | null;
  windows?: readonly ArrayWindow[];
  floating?: readonly (ArrayItem & { at: number; tone?: string | null })[];
  icons?: readonly (string | null)[];
  arrows?: readonly { from: number; to: number; label?: string; tone?: string }[];
  flash?: readonly number[];
  indexLabels?: readonly (string | number)[];
  filled?: boolean;
  hideEmpty?: boolean;
}

export interface ArrayOptions {
  cellSize?: number;
  minCell?: number;
  gap?: number;
  lift?: boolean;
  arrows?: boolean;
  minCells?: number;
  pointerRows?: number;
  showIndices?: boolean;
  headroom?: number;
  filled?: boolean;
}
