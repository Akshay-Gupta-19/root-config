/**
 * Where a rooted tree's nodes stand, in columns and levels: a binary tree by in-order position, so a
 * lone child stays on its own side; any other by leaf order, a parent midway over its children. No DOM
 * (tested in Node).
 */
import type { Id } from './node-link-state.js';

/** What the layout needs of a node. */
export interface TreeLink {
  id: Id;
  left?: Id | null;
  right?: Id | null;
  children?: readonly Id[];
}

export interface TreePlace<N> {
  node: N;
  /** Its children in order, there or not. */
  children: readonly Id[];
  column: number;
  depth: number;
}

export interface TreeLayout<N> {
  /** id → its node and place; a node the root doesn't reach has none. */
  places: ReadonlyMap<string, TreePlace<N>>;
  columns: number;
  /** The deepest level (the root's is 0). */
  depth: number;
  isBinary: boolean;
}

export function layoutTree<N extends TreeLink>(nodes: readonly N[], root: Id | undefined): TreeLayout<N> {
  const isBinary = nodes.some((node) => 'left' in node || 'right' in node);
  const walk = isBinary ? new InOrderWalk(nodes) : new LeafOrderWalk(nodes);
  if (root != null) walk.visit(root, 0);
  const depths = [...walk.places.values()].map(({ depth }) => depth);
  return { places: walk.places, columns: walk.columns, depth: Math.max(0, ...depths), isBinary };
}

const isId = (id: Id | null | undefined): id is Id => id != null;

abstract class Walk<N extends TreeLink> {
  readonly places = new Map<string, TreePlace<N>>();
  columns = 0;
  private readonly byId: ReadonlyMap<string, N>;

  constructor(nodes: readonly N[]) {
    this.byId = new Map(nodes.map((node) => [String(node.id), node]));
  }

  /** Places the tree under `id`; its column, or null when there is no such node (or it stands already). */
  visit(id: Id, depth: number): number | null {
    const node = this.byId.get(String(id));
    if (!node || this.places.has(String(id))) return null;
    const children = this.childrenOf(node);
    const column = this.columnOf(node, depth);
    this.places.set(String(id), { node, children, column, depth });
    return column;
  }

  protected abstract childrenOf(node: N): readonly Id[];
  protected abstract columnOf(node: N, depth: number): number;
}

class InOrderWalk<N extends TreeLink> extends Walk<N> {
  protected childrenOf({ left, right }: N): Id[] {
    return [left, right].filter(isId);
  }

  protected columnOf({ left, right }: N, depth: number): number {
    if (left != null) this.visit(left, depth + 1);
    const column = this.columns++;
    if (right != null) this.visit(right, depth + 1);
    return column;
  }
}

class LeafOrderWalk<N extends TreeLink> extends Walk<N> {
  protected childrenOf({ children }: N): Id[] {
    return (children ?? []).filter(isId);
  }

  protected columnOf(node: N, depth: number): number {
    const below = this.childrenOf(node).map((child) => this.visit(child, depth + 1)).filter((column) => column !== null);
    const [first] = below;
    const last = below.at(-1);
    return first === undefined || last === undefined ? this.columns++ : (first + last) / 2;
  }
}
