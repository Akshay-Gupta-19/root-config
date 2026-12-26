/**
 * An SVG group whose elements are matched by id from one step to the next: kept, made, faded out when
 * they go. NodeLinkView has one for its nodes, one for its edges and one for its pointers.
 */
import { playEnter, s } from './dom.js';

export class KeyedGroup {
  readonly el: SVGGElement;
  /** id → its element; what is fading out is no longer here. */
  readonly elements = new Map<string, SVGGElement>();
  /** Made in this step: they fade in once they are in place. */
  private readonly entering = new Set<SVGGElement>();

  constructor(className: string) {
    this.el = s('g', { class: className });
  }

  /** Fades out every element whose id isn't in `ids`, for `duration` ms. */
  keepOnly(ids: ReadonlySet<string>, duration: number): void {
    for (const [id, el] of this.elements) {
      if (ids.has(id)) continue;
      el.classList.add('is-leaving');
      this.elements.delete(id);
      setTimeout(() => el.remove(), duration);
    }
  }

  /** The element drawn for `id`, or a new one from `create`. */
  elementFor(id: string, create: () => SVGGElement): SVGGElement {
    const existing = this.elements.get(id);
    if (existing) return existing;
    const el = create();
    this.elements.set(id, el);
    this.el.appendChild(el);
    this.entering.add(el);
    return el;
  }

  /** Paints the elements in the order of `ids`, touching the DOM only when it differs. */
  paintInOrder(ids: readonly string[]): void {
    const wanted = ids.flatMap((id) => this.elements.get(id) ?? []);
    const current = [...this.el.children].filter((el) => !el.classList.contains('is-leaving'));
    if (current.length === wanted.length && current.every((el, i) => el === wanted[i])) return;
    this.el.append(...wanted);
  }

  /** Fades in what this step made. */
  fadeInNew(): void {
    for (const el of this.entering) playEnter(el);
    this.entering.clear();
  }
}
