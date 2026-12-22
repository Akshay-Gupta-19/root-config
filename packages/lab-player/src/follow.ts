/**
 * Where fullscreen scrolls to at each step when the stage keeps its size (`fit: 'width'`): a view
 * marks what the step changes with the class `vz-follow`, and the visualizer keeps it in sight.
 * Pure maths, so it is tested without a browser.
 */

/** A vertical span, in the scrolled content's pixels. */
export interface Span { top: number; bottom: number }

/** The room kept above and below a mark, so it never touches the edge. */
const MARGIN = 48;

/**
 * The scroll position that shows the marks: unchanged when they are all in view, centred on them
 * when they fit together, else the first one at the top. With no mark, the top of the drawing.
 */
export function followScroll(marks: readonly Span[], view: { scroll: number; height: number }): number {
  if (!marks.length) return 0;
  const top = Math.min(...marks.map((m) => m.top));
  const bottom = Math.max(...marks.map((m) => m.bottom));
  if (top >= view.scroll && bottom <= view.scroll + view.height) return view.scroll;
  const fits = bottom - top + 2 * MARGIN <= view.height;
  return Math.max(0, Math.round(fits ? (top + bottom - view.height) / 2 : top - MARGIN));
}
