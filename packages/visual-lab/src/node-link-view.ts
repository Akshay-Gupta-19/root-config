/**
 * NodeLinkView: the generic SVG node–edge diagram. Linked lists, trees, graphs and call trees are
 * thin layout adapters over it, so they share node styling, tones, edge drawing (directed,
 * weighted, curved, self-loops), pointer labels and animation. Node positions and the viewBox are
 * tweened in JS so edges stay attached to nodes while they move. Styles: `.nl-*` in
 * `css/visual-lab.css`.
 *
 * Its state: `node-link-state.ts`. A node's shape and pictures: `node-drawing.ts`; where edges go:
 * `edge-geometry.ts`; matching elements from step to step: `keyed-group.ts`.
 */
import { s, setAttrs, setTone } from './dom.js';
import { edgeGeometry, loopGeometry, type EdgeEnd, type EdgeGeometry, type Point } from './edge-geometry.js';
import { KeyedGroup } from './keyed-group.js';
import { createNode, extentOf, showNode, type NodeSizes } from './node-drawing.js';
import type { EdgeSpec, Id, NodeLinkOptions, NodeLinkState, NodeSpec } from './node-link-state.js';
import { normalizePointers, type Pointer } from './pointers.js';
import { lerp, tween } from './tween.js';
import type { UpdateContext } from './update-context.js';

export type { EdgeSpec, Id, NodeIcon, NodeLinkOptions, NodeLinkState, NodeSpec } from './node-link-state.js';
export type { UpdateContext } from './update-context.js';

interface DrawnEdge extends EdgeSpec {
  id: string;
  bend: number;
}

/** A pointer, its place in the stack on its side of the node, and where it glides from (null: it is new). */
interface DrawnPointer extends Pointer {
  isAbove: boolean;
  level: number;
  from: Point | null;
}

/** One step, ready to draw. */
interface Scene {
  nodes: ReadonlyMap<string, NodeSpec>;
  edges: readonly DrawnEdge[];
  pointers: readonly DrawnPointer[];
}

const PLAIN_BOX = [0, 0, 400, 240];
/** The bend that keeps two edges running opposite ways apart. */
const OPPOSITE_BEND = 0.18;

export class NodeLinkView {
  readonly el: SVGSVGElement;
  readonly svg: SVGSVGElement;
  private readonly sizes: NodeSizes;
  private readonly nodes = new KeyedGroup('nl-nodes');
  private readonly edges = new KeyedGroup('nl-edges');
  private readonly pointers = new KeyedGroup('nl-pointers');
  /** id → a node's element: pages of a site look nodes up here. */
  private readonly nodeEls = this.nodes.elements;
  /** id → position as currently drawn. */
  private readonly positions = new Map<string, Point>();
  /** name → a pointer's tip as currently drawn. */
  private readonly tips = new Map<string, Point>();
  private viewBox: readonly number[] | null = null;
  private cancel: () => void = () => undefined;

  constructor({ radius = 22, boxSize = [64, 40], maxHeight = 360, ariaLabel = 'Diagram' }: NodeLinkOptions = {}) {
    this.sizes = { radius, boxSize };
    this.svg = s('svg', { class: 'nl', role: 'img', 'aria-label': ariaLabel }, this.edges.el, this.nodes.el, this.pointers.el);
    this.svg.style.maxHeight = `${maxHeight}px`;
    this.el = this.svg;
  }

  update(state: NodeLinkState = {}, { duration = 0 }: UpdateContext = {}): void {
    this.cancel();
    const nodes = new Map((state.nodes ?? []).map((node) => [String(node.id), node]));
    const edges = drawnEdges(state.edges ?? []);
    this.showNodes(nodes, duration);
    this.showEdges(edges, duration);
    const pointers = this.showPointers(normalizePointers(state.pointers).filter(({ at }) => nodes.has(String(at))), duration);
    this.animate({ scene: { nodes, edges, pointers }, viewBox: state.viewBox, duration });
    for (const group of [this.nodes, this.edges, this.pointers]) group.fadeInNew(); // their geometry is drawn by now
  }

  private showNodes(nodes: ReadonlyMap<string, NodeSpec>, duration: number): void {
    this.nodes.keepOnly(new Set(nodes.keys()), duration);
    for (const [id, node] of nodes) {
      const el = this.nodes.elementFor(id, () => {
        this.positions.set(id, { x: node.x, y: node.y });
        return createNode(node, this.sizes);
      });
      showNode(el, node, this.sizes);
    }
    this.nodes.paintInOrder([...nodes.keys()]);
  }

  private showEdges(edges: readonly DrawnEdge[], duration: number): void {
    const ids = edges.map(({ id }) => id);
    this.edges.keepOnly(new Set(ids), duration);
    for (const edge of edges) showEdge(this.edges.elementFor(edge.id, createEdge), edge);
    this.edges.paintInOrder(ids);
  }

  /** Pointers on the same side of the same node stack up. */
  private showPointers(pointers: readonly Pointer[], duration: number): DrawnPointer[] {
    this.pointers.keepOnly(new Set(pointers.map(({ name }) => name)), duration);
    for (const name of this.tips.keys()) if (!this.pointers.elements.has(name)) this.tips.delete(name);
    const heights = new Map<string, number>();
    return pointers.map((pointer) => {
      const isAbove = (pointer.side ?? 'top') === 'top';
      const place = `${pointer.at}:${isAbove}`;
      const level = heights.get(place) ?? 0;
      heights.set(place, level + 1);
      const el = this.pointers.elementFor(pointer.name, createPointer);
      el.style.setProperty('--ptr', pointer.color);
      partOf(el, 'text').textContent = pointer.label;
      return { ...pointer, isAbove, level, from: this.tips.get(pointer.name) ?? null };
    });
  }

  /** Moves everything from where it is drawn now to where `scene` has it. */
  private animate({ scene, viewBox, duration }: { scene: Scene; viewBox: readonly number[] | undefined; duration: number }): void {
    const from = new Map(this.positions);
    const fromBox = this.viewBox ?? viewBox;
    const toBox = viewBox ?? fromBox ?? PLAIN_BOX;
    this.cancel = tween(duration, (t) => {
      for (const [id, node] of scene.nodes) this.positions.set(id, between(from.get(id) ?? node, node, t));
      // A Bouncy spring passes t = 1; the nodes may overshoot, the zoom shouldn't.
      this.viewBox = toBox.map((end, i) => lerp(fromBox?.[i] ?? end, end, Math.min(t, 1)));
      this.svg.setAttribute('viewBox', this.viewBox.join(' '));
      this.draw(scene, t);
    });
  }

  /** Places every element for the positions of this moment; `t` is how far the step has come. */
  private draw({ nodes, edges, pointers }: Scene, t: number): void {
    for (const id of nodes.keys()) {
      const { x, y } = this.positions.get(id) as Point;
      this.nodeEls.get(id)?.setAttribute('transform', `translate(${x} ${y})`);
    }
    for (const edge of edges) this.drawEdge(edge, nodes);
    for (const pointer of pointers) this.drawPointer(pointer, nodes, t);
  }

  private drawEdge(edge: DrawnEdge, nodes: Scene['nodes']): void {
    const el = this.edges.elements.get(edge.id);
    const [from, to] = [this.endAt(edge.from, nodes), this.endAt(edge.to, nodes)];
    if (!el || !from || !to) return;
    const { bend, directed, labelAt, angle } = edge;
    placeEdge(el, edge.from === edge.to ? loopGeometry(from, angle ?? -90) : edgeGeometry(from, to, { bend, directed: !!directed, labelAt: labelAt ?? 0.5 }));
  }

  private endAt(id: Id, nodes: Scene['nodes']): EdgeEnd | null {
    const at = this.positions.get(String(id));
    const node = nodes.get(String(id));
    return at ? { at, extent: node ? extentOf(node, this.sizes) : { r: this.sizes.radius } } : null;
  }

  /** Pointers glide from their previous node to the new one. */
  private drawPointer(pointer: DrawnPointer, nodes: Scene['nodes'], t: number): void {
    const target = this.tipOf(pointer, nodes.get(String(pointer.at)) as NodeSpec);
    const tip = pointer.from ? between(pointer.from, target, t) : target;
    this.tips.set(pointer.name, tip);
    placePointer(this.pointers.elements.get(pointer.name) as SVGGElement, { tip, isAbove: pointer.isAbove });
  }

  /** Where a pointer's arrow touches: over its node or under it, further out up the stack. */
  private tipOf({ isAbove, level }: DrawnPointer, node: NodeSpec): Point {
    const { x, y } = this.positions.get(String(node.id)) as Point;
    const { r, hh } = extentOf(node, this.sizes);
    const distance = (r ?? hh) + 6 + 18 * level;
    return { x, y: isAbove ? y - distance : y + distance };
  }
}

const between = (a: Point, b: Point, t: number): Point => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

const partOf = (el: Element, selector: string): SVGElement => el.querySelector(selector) as SVGElement;

/** The id of an undirected edge between a and b, the same either way round. */
export function undirectedKey(a: Id, b: Id): string {
  return String(a) < String(b) ? `${a}-${b}` : `${b}-${a}`;
}

/** The edges that are drawn, each with its id and its bend. */
function drawnEdges(edges: readonly EdgeSpec[]): DrawnEdge[] {
  const shown = edges.filter(({ from, to, loop }) => from !== to || loop);
  const pairs = new Set(shown.map(({ from, to }) => `${from}>${to}`));
  return shown.map((edge) => {
    const { from, to, directed } = edge;
    const id = String(edge.id ?? (directed ? `${from}>${to}` : undirectedKey(from, to)));
    const hasOpposite = !!directed && pairs.has(`${to}>${from}`);
    return { ...edge, id, bend: edge.bend ?? (hasOpposite ? OPPOSITE_BEND : 0) };
  });
}

function createEdge(): SVGGElement {
  const weight = s('g', { class: 'nl-weight' }, s('rect', { x: -13, y: -10, width: 26, height: 20, rx: 6 }), s('text'));
  return s('g', { class: 'nl-edge' }, s('path', { class: 'nl-line' }), s('polygon', { class: 'nl-head' }), weight);
}

/** Everything about an edge that a step may change, but its place. */
function showEdge(el: SVGGElement, edge: DrawnEdge): void {
  const label = edge.label ?? edge.weight;
  const text = String(label ?? '');
  const badge = partOf(el, '.nl-weight');
  setTone(el, edge.tone);
  el.classList.toggle('is-dashed', !!edge.dashed);
  partOf(el, '.nl-head').style.display = edge.directed ? '' : 'none';
  badge.style.display = label == null ? 'none' : '';
  partOf(badge, 'text').textContent = text;
  // Wider labels ("leave", "take") get a wider badge; short weights keep the 26px one.
  const width = Math.max(26, text.length * 8 + 10);
  setAttrs(partOf(badge, 'rect'), { x: -width / 2, width });
}

function placeEdge(el: SVGGElement, { d, head, mid }: EdgeGeometry): void {
  partOf(el, '.nl-line').setAttribute('d', d);
  partOf(el, '.nl-head').setAttribute('points', head);
  partOf(el, '.nl-weight').setAttribute('transform', `translate(${mid.x} ${mid.y})`);
}

const createPointer = (): SVGGElement => s('g', { class: 'nl-pointer' }, s('text'), s('path'));

/** The arrow points down at a tip under it, or up at one over it; the name is on its far side. */
function placePointer(el: SVGGElement, { tip: { x, y }, isAbove }: { tip: Point; isAbove: boolean }): void {
  const back = isAbove ? y - 6 : y + 6;
  setAttrs(partOf(el, 'text'), { x, y: isAbove ? y - 10 : y + 18 });
  partOf(el, 'path').setAttribute('d', `M${x - 5},${back} L${x + 5},${back} L${x},${y}Z`);
}
