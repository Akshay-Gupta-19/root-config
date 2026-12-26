/**
 * CallTreeView: a recursion's call tree, growing as the calls happen, drawn by NodeLinkView. Every
 * node has a fixed slot computed from the whole run (leaf order across, depth down), so nodes never
 * move as the tree grows.
 *
 * Options: { colGap = 80, levelGap = 104, boxSize = [70, 34], maxHeight = 520, note = [] }
 *   note   lines of text above the root, e.g. ["(currIndex, remSum)", "returns: …"]: what a call means
 * State (`CallTreeState`):
 *   nodes  [{ id, parent, x, depth, label, sub, tone, edge, edgeTone, icon, badge, subIcon }]   the
 *          calls made so far; `x` is the slot across (leaf order), `edge` labels the branch from the
 *          parent, `icon` / `badge` / `subIcon` are NodeLinkView's
 *   cols   slots across the whole tree, depth   its deepest level: fixed for a run, so it never rescales
 *   links  [{ from, to, tone }]   dashed arrows between calls (a memo hit → the call that solved it)
 */
import { NodeLinkView, type EdgeSpec, type Id, type NodeSpec, type UpdateContext } from './node-link-view.js';

export interface CallNode {
  id: Id;
  parent?: Id | null;
  x: number;
  depth: number;
  label?: string | number;
  sub?: string | number | null;
  tone?: string | null;
  edge?: string | number | null;
  edgeTone?: string | null;
  icon?: NodeSpec['icon'];
  badge?: NodeSpec['badge'];
  subIcon?: NodeSpec['subIcon'];
}

export interface CallTreeState {
  nodes?: readonly CallNode[];
  cols?: number;
  depth?: number;
  links?: readonly { from: Id; to: Id; tone?: string | null }[];
}

export interface CallTreeOptions {
  colGap?: number;
  levelGap?: number;
  boxSize?: readonly [number, number];
  maxHeight?: number;
  note?: readonly string[];
}

const PAD = 44;
const NOTE_LINE = 22;
/** Bends a link clearly to one side, even between neighbours (a bend is relative to the distance). */
const LINK_ARC = 46;

type CallSpec = NodeSpec & { id: Id };

export class CallTreeView {
  readonly el: SVGSVGElement;
  private readonly colGap: number;
  private readonly levelGap: number;
  private readonly note: readonly string[];
  private readonly view: NodeLinkView;

  constructor({ colGap = 80, levelGap = 104, boxSize = [70, 34], maxHeight = 520, note = [] }: CallTreeOptions = {}) {
    this.colGap = colGap;
    this.levelGap = levelGap;
    this.note = note;
    this.view = new NodeLinkView({ boxSize, maxHeight, ariaLabel: 'Call tree' });
    this.el = this.view.el;
  }

  update(state: CallTreeState = {}, ctx?: UpdateContext): void {
    const calls = state.nodes ?? [];
    const nodes = calls.map((call) => this.nodeOf(call));
    const root = nodes[calls.findIndex((call) => call.parent == null)];
    const note = root ? this.noteOver(root) : [];
    const right = Math.max(PAD * 2 + (Math.max(1, state.cols ?? 1) - 1) * this.colGap, 240);
    // The root's slot is fixed for the run, so the note over it is too: widen the view to fit it.
    const from = Math.min(0, ...note.map(({ x, w = 0 }) => x - w / 2));
    const to = Math.max(right, ...note.map(({ x, w = 0 }) => x + w / 2));
    const height = this.rootY() + PAD + (state.depth ?? 0) * this.levelGap + 16;
    this.view.update({ viewBox: [from, 0, to - from, height], nodes: [...nodes, ...note], edges: [...branchesOf(calls), ...linksOf(state.links ?? [], nodes)] }, ctx);
  }

  /** The root's centre, under the note. */
  private rootY(): number {
    return PAD + (this.note.length ? this.note.length * NOTE_LINE + 6 : 0);
  }

  private nodeOf({ id, label, sub, tone, icon, badge, subIcon, x, depth }: CallNode): CallSpec {
    return { id, label: label ?? null, sub, tone, icon, badge, subIcon, shape: 'box', x: PAD + x * this.colGap, y: this.rootY() + depth * this.levelGap };
  }

  private noteOver({ x }: NodeSpec): NodeSpec[] {
    const half = Math.max(...this.note.map((line) => line.length)) * 4.4 + 12;
    return this.note.map((line, i) => ({ id: `note:${i}`, label: line, shape: 'text', w: half * 2, h: NOTE_LINE, x, y: PAD - 14 + i * NOTE_LINE, tone: i ? 'muted' : null }));
  }
}

/** The edge from each call to the one that made it. */
function branchesOf(calls: readonly CallNode[]): EdgeSpec[] {
  const ids = new Set(calls.map(({ id }) => id));
  return calls.flatMap(({ id, parent, edge, edgeTone }) =>
    (parent != null && ids.has(parent) ? [{ id: `${parent}>${id}`, from: parent, to: id, label: edge, tone: edgeTone }] : []));
}

/** The dashed arrows between calls; one to a call not made yet is left out. */
function linksOf(links: NonNullable<CallTreeState['links']>, nodes: readonly CallSpec[]): EdgeSpec[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  return links.flatMap(({ from, to, tone }) => {
    const [a, b] = [byId.get(from), byId.get(to)];
    if (!a || !b) return [];
    const bend = Math.max(0.25, LINK_ARC / (Math.hypot(b.x - a.x, b.y - a.y) || 1));
    return [{ id: `link:${from}>${to}`, from, to, tone, directed: true, dashed: true, bend }];
  });
}
