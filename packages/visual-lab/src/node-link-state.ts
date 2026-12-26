/**
 * What `NodeLinkView` draws: its options and its state for one step.
 *
 * State (`NodeLinkState`):
 *   viewBox  [x, y, w, h]
 *   nodes    [{ id, x, y, label, tone, shape: "circle"|"box"|"list"|"text", sub, w, h, r, icon, badge, subIcon, ring }]
 *            icon     { kind: "bag"|"jar", fill: 0..1, cross }: a small picture inside a box, left of
 *                     the label, filled from the bottom; `cross` marks it with an ✕
 *            badge    a short value on a gold coin inside the box, right of the label
 *            subIcon  "coin": a small coin left of `sub`
 *            ring     true: a second ring around a circle (a trie node where a word ends)
 *   edges    [{ id?, from, to, directed, weight, label, labelAt, tone, dashed, bend, loop, angle }]
 *            an edge to or from a node that isn't in `nodes` is left out
 *            labelAt  where along the edge its label sits, 0 (from) to 1 (to); default 0.5
 *            an edge from a node to itself is drawn only with `loop: true` (at `angle` degrees,
 *            default -90 = above); otherwise it is left out
 *   pointers { curr: nodeId } or [{ name, at: nodeId, tone, label, side: "top"|"bottom" }]
 */
import type { PointersState } from './pointers.js';

export type Id = string | number;

export interface NodeIcon {
  kind: 'bag' | 'jar';
  fill?: number;
  cross?: boolean;
}

export interface NodeSpec {
  id: Id;
  x: number;
  y: number;
  label?: string | number | null;
  tone?: string | null | undefined;
  shape?: 'circle' | 'box' | 'list' | 'text' | undefined;
  sub?: string | number | null | undefined;
  w?: number;
  h?: number;
  r?: number;
  icon?: NodeIcon | null | undefined;
  badge?: string | number | null | undefined;
  subIcon?: 'coin' | null | undefined;
  ring?: boolean;
}

export interface EdgeSpec {
  id?: Id | undefined;
  from: Id;
  to: Id;
  directed?: boolean | undefined;
  weight?: string | number | null | undefined;
  label?: string | number | null | undefined;
  labelAt?: number;
  tone?: string | null | undefined;
  dashed?: boolean | undefined;
  bend?: number | undefined;
  loop?: boolean;
  angle?: number | undefined;
}

export interface NodeLinkState {
  viewBox?: readonly number[];
  nodes?: readonly NodeSpec[];
  edges?: readonly EdgeSpec[];
  pointers?: PointersState | null | undefined;
}

export interface NodeLinkOptions {
  radius?: number;
  boxSize?: readonly [number, number];
  maxHeight?: number;
  ariaLabel?: string;
}
