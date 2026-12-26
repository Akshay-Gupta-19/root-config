/**
 * One node of a `NodeLinkView`: its shape (a circle, a box, a list node, bare text), its label and
 * caption, and the small pictures in and under it (an icon, a badge, a coin).
 */
import { s, setAttrs, setTone } from './dom.js';
import type { Extent } from './edge-geometry.js';
import type { NodeIcon, NodeSpec } from './node-link-state.js';

/** The sizes of a node that doesn't bring its own. */
export interface NodeSizes {
  radius: number;
  boxSize: readonly [number, number];
}

/** How far a node's `ring` sits outside its circle. */
const RING_GAP = 5;
/** A list node's label makes room for its `next` compartment. */
const LIST_LABEL_X = -9;

const part = <E extends SVGElement = SVGGElement>(el: Element, selector: string): E | null => el.querySelector<E>(selector);

const boxOf = ({ w, h }: NodeSpec, { boxSize }: NodeSizes): { width: number; height: number } => ({ width: w ?? boxSize[0], height: h ?? boxSize[1] });

/** Half-size of a node's shape. */
export function extentOf(node: NodeSpec, sizes: NodeSizes): Extent {
  if ((node.shape ?? 'circle') === 'circle') return { r: (node.r ?? sizes.radius) + (node.ring ? RING_GAP : 0) };
  const { width, height } = boxOf(node, sizes);
  return { hw: width / 2, hh: height / 2 };
}

/** A node's element, for `showNode` to fill in: its body (the shape), label and caption. */
export const createNode = (): SVGGElement => s('g', { class: 'nl-node' }, s('g'), s('text', { class: 'nl-label' }), s('text', { class: 'nl-sub' }));

/** Draws the node's shape, unless that is the one drawn already. */
function showShape(el: SVGGElement, node: NodeSpec, sizes: NodeSizes): void {
  const shape = node.shape ?? 'circle';
  const radius = node.r ?? sizes.radius;
  const body = shape === 'circle' ? circle(radius) : box(node, sizes);
  const captionY = shape === 'circle' ? radius + RING_GAP + 16 : boxOf(node, sizes).height / 2 + 16;
  el.classList.remove(...[...el.classList].filter((name) => name.startsWith('nl-node--')));
  el.classList.add(`nl-node--${shape}`);
  part(el, '.nl-sub')?.setAttribute('y', String(captionY));
  if (!el.firstElementChild?.isEqualNode(body)) el.firstElementChild?.replaceWith(body);
}

const circle = (r: number): SVGGElement => s('g', {}, s('circle', { class: 'nl-ring', r: r + RING_GAP }), s('circle', { class: 'nl-shape', r }));

function box(node: NodeSpec, sizes: NodeSizes): SVGGElement {
  const { width, height } = boxOf(node, sizes);
  const body = s('g', {}, s('rect', { class: 'nl-shape', x: -width / 2, y: -height / 2, width, height, rx: 10 }));
  if (node.shape !== 'list') return body;
  // A linked-list node shows its `next` field as a separate compartment.
  const divider = width / 2 - 18;
  body.append(s('line', { class: 'nl-divider', x1: divider, y1: -height / 2, x2: divider, y2: height / 2 }), s('circle', { class: 'nl-dot', cx: width / 2 - 9, cy: 0, r: 3 }));
  return body;
}

/** Everything about a node but its place. */
export function showNode(el: SVGGElement, node: NodeSpec, sizes: NodeSizes): void {
  showShape(el, node, sizes);
  const { width } = boxOf(node, sizes);
  const label = part(el, '.nl-label') as SVGElement;
  label.textContent = String(node.label ?? node.id);
  label.setAttribute('x', String(labelX(node, width)));
  (part(el, '.nl-sub') as SVGElement).textContent = node.sub == null ? '' : String(node.sub);
  showIcon(el, node.icon, width);
  showBadge(el, node.badge, width);
  showCoin(el, node);
  el.classList.toggle('has-ring', !!node.ring);
  setTone(el, node.tone);
}

/** The label is centred in the room an icon (left) and a badge (right) leave. */
function labelX({ icon, badge, shape }: NodeSpec, width: number): number {
  if (!icon && badge == null) return shape === 'list' ? LIST_LABEL_X : 0;
  const left = icon ? -width / 2 + 27 : -width / 2;
  const right = badge != null ? width / 2 - 27 : width / 2;
  return (left + right) / 2;
}

/** The part of a node matching `selector`, put before its label by `create` when it isn't there yet. */
function partBeforeLabel(el: SVGGElement, selector: string, create: () => SVGGElement): SVGGElement {
  const existing = part(el, selector);
  if (existing) return existing;
  const created = create();
  el.insertBefore(created, part(el, '.nl-label'));
  return created;
}

/** The small picture inside a box, left of the label, filled from the bottom. */
function showIcon(el: SVGGElement, icon: NodeIcon | null | undefined, width: number): void {
  const existing = part(el, '.nl-icon');
  if (existing && existing.dataset.kind !== icon?.kind) existing.remove();
  if (!icon) return;
  const { bottom, height } = ICONS[icon.kind];
  const drawn = partBeforeLabel(el, '.nl-icon', () => createIcon(icon.kind));
  const fill = Math.min(1, Math.max(0, icon.fill ?? 0));
  drawn.setAttribute('transform', `translate(${-width / 2 + 16} 0) scale(1.35)`);
  setAttrs(part(drawn, '.nl-icon-fill') as SVGElement, { y: bottom - fill * height, height: fill * height });
  drawn.classList.toggle('is-full', fill >= 1);
  drawn.classList.toggle('is-crossed', !!icon.cross);
}

/** A coin with a value, inside the box on the right. */
function showBadge(el: SVGGElement, badge: NodeSpec['badge'], width: number): void {
  if (badge == null) return part(el, '.nl-badge')?.remove();
  const drawn = partBeforeLabel(el, '.nl-badge', () => s('g', { class: 'nl-coin nl-badge' }, s('circle', { r: 11 }), s('text')));
  drawn.setAttribute('transform', `translate(${width / 2 - 15} 0)`);
  (part(drawn, 'text') as SVGElement).textContent = String(badge);
}

/** The small coin left of the caption. */
function showCoin(el: SVGGElement, { sub, subIcon }: NodeSpec): void {
  const existing = part(el, '.nl-coin:not(.nl-badge)');
  if (subIcon !== 'coin' || sub == null || sub === '') return existing?.remove();
  const drawn = existing ?? el.appendChild(s('g', { class: 'nl-coin' }, s('circle', { r: 8 }), s('circle', { class: 'nl-coin-rim', r: 4.5 })));
  // 14px mono digits are ~8.4px wide; the coin sits just left of the centred text.
  const captionY = Number((part(el, '.nl-sub') as SVGElement).getAttribute('y'));
  drawn.setAttribute('transform', `translate(${-(String(sub).length * 8.4) / 2 - 11} ${captionY - 5})`);
}

interface IconShape {
  body: string;
  extra: string;
  bottom: number;
  height: number;
}

/**
 * Icon shapes, about 16 × 18 before scaling, centred on 0,0: `body` is outlined and clips the fill,
 * which rises from `bottom` by up to `height`; `extra` is outlined only.
 */
const ICONS: Readonly<Record<NodeIcon['kind'], IconShape>> = {
  // A sack tied at the neck (a knapsack's bag).
  bag: {
    body: 'M-2.5,-6 C-7,-4.5 -8,-0.5 -8,3 C-8,7 -5,9 0,9 C5,9 8,7 8,3 C8,-0.5 7,-4.5 2.5,-6 Z',
    extra: 'M-2.5,-6 L-4,-9.5 L4,-9.5 L2.5,-6',
    bottom: 9,
    height: 15,
  },
  // A jar with a lid (an amount still to be made).
  jar: {
    body: 'M-6,-5 L6,-5 Q8,-5 8,-3 L8,7 Q8,9 6,9 L-6,9 Q-8,9 -8,7 L-8,-3 Q-8,-5 -6,-5 Z',
    extra: 'M-5,-9.5 L5,-9.5 L5,-5 L-5,-5 Z',
    bottom: 9,
    height: 14,
  },
};

function createIcon(kind: NodeIcon['kind']): SVGGElement {
  const { body, extra } = ICONS[kind];
  const clipId = `nl-clip-${Math.random().toString(36).slice(2)}`; // one id per icon in the whole page
  return s('g', { class: 'nl-icon', 'data-kind': kind },
    s('clipPath', { id: clipId }, s('path', { d: body })),
    s('rect', { class: 'nl-icon-fill', x: -8, width: 16, 'clip-path': `url(#${clipId})` }),
    s('path', { class: 'nl-icon-line', d: body }),
    s('path', { class: 'nl-icon-line', d: extra }),
    // Shown only with `cross` (a call that failed).
    s('path', { class: 'nl-icon-cross', d: 'M-5,-1 L5,8 M5,-1 L-5,8' }),
  );
}
