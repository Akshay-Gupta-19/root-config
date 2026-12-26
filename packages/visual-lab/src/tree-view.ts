/**
 * TreeView: a rooted tree, laid out automatically and drawn by NodeLinkView. Binary trees keep
 * left / right children on their own side even when a sibling is missing, so the shape stays truthful.
 *
 * State (`TreeState`):
 *   nodes     [{ id, value, left?, right? }]   binary tree (children by id, null for none)
 *             [{ id, value, children: [] }]    or an n-ary tree
 *   root      id (defaults to the first node)
 *   tones     { id: tone }
 *   edgeTones { "parent>child": tone }
 *   pointers  { curr: id }
 *   subs      { id: "text" }                   small caption under a node (depth, height, …)
 *   rings     { id: true }                     a second ring around a node (a trie's word ending)
 *   cols, depth  optional: the whole run's leaf columns and deepest level, so the drawing keeps
 *             one size as the tree grows (the tree is centred in it) instead of rescaling
 *
 * Options: { levelGap = 78, nodeGap = 58, maxHeight = 380, radius = 22 }
 */
import { NodeLinkView, type EdgeSpec, type Id, type NodeSpec, type UpdateContext } from './node-link-view.js';
import type { PointersState } from './pointers.js';
import { layoutTree, type TreeLayout, type TreePlace } from './tree-layout.js';

export interface TreeNode {
  id: Id;
  value?: string | number;
  left?: Id | null;
  right?: Id | null;
  children?: readonly Id[];
}

export interface TreeState {
  nodes?: readonly TreeNode[];
  root?: Id;
  tones?: Readonly<Record<string, string | null | undefined>>;
  edgeTones?: Readonly<Record<string, string | null | undefined>>;
  pointers?: PointersState | null;
  subs?: Readonly<Record<string, string | number | null | undefined>>;
  rings?: Readonly<Record<string, boolean | undefined>>;
  cols?: number;
  depth?: number;
}

export interface TreeOptions {
  levelGap?: number;
  nodeGap?: number;
  maxHeight?: number;
  radius?: number;
}

const PAD = 40;
/** Room over the root for a pointer's name. */
const HEADROOM = 14;

export class TreeView {
  readonly el: SVGSVGElement;
  private readonly levelGap: number;
  private readonly nodeGap: number;
  private readonly view: NodeLinkView;

  constructor({ levelGap = 78, nodeGap = 58, maxHeight = 380, radius = 22 }: TreeOptions = {}) {
    this.levelGap = levelGap;
    this.nodeGap = nodeGap;
    this.view = new NodeLinkView({ radius, maxHeight, ariaLabel: 'Tree' });
    this.el = this.view.el;
  }

  update(state: TreeState = {}, ctx?: UpdateContext): void {
    const nodes = state.nodes ?? [];
    const layout = layoutTree(nodes, state.root ?? nodes[0]?.id);
    const columns = Math.max(layout.columns, state.cols ?? 0);
    const depth = Math.max(layout.depth, state.depth ?? 0);
    const width = PAD * 2 + Math.max(0, columns - 1) * this.nodeGap;
    const height = PAD * 2 + HEADROOM * 2 + depth * this.levelGap;
    this.view.update({ viewBox: [0, 0, Math.max(width, 200), height], nodes: this.nodesOf(state, layout), edges: edgesOf(state, layout), pointers: state.pointers }, ctx);
  }

  private nodesOf({ cols, tones, subs, rings }: TreeState, { places, columns, isBinary }: TreeLayout<TreeNode>): NodeSpec[] {
    // A binary tree keeps its columns; any other is centred in the run's.
    const shift = isBinary ? 0 : (Math.max(columns, cols ?? 0) - columns) / 2;
    const toSpec = ({ node: { id, value }, column, depth }: TreePlace<TreeNode>): NodeSpec => ({
      id, label: value ?? null, tone: tones?.[id], sub: subs?.[id], ring: !!rings?.[id],
      x: PAD + (shift + column) * this.nodeGap, y: PAD + HEADROOM + depth * this.levelGap,
    });
    return [...places.values()].map(toSpec);
  }
}

const edgesOf = ({ edgeTones }: TreeState, { places }: TreeLayout<TreeNode>): EdgeSpec[] =>
  [...places.values()].flatMap(({ node, children }) => children
    .filter((child) => places.has(String(child)))
    .map((child) => ({ id: `${node.id}>${child}`, from: node.id, to: child, tone: edgeTones?.[`${node.id}>${child}`] })));
