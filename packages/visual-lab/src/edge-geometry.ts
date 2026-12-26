/**
 * Where an edge between two nodes goes: its line from border to border, its arrowhead and its label's
 * place; and a self-loop's. No DOM (tested in Node).
 */

export interface Point {
  x: number;
  y: number;
}

/** Half-size of a node's shape, used to clip edges at its border: a circle's radius, or half a box's sides. */
export type Extent = { r: number; hw?: undefined; hh?: undefined } | { r?: undefined; hw: number; hh: number };

/** A node as an edge sees it. */
export interface EdgeEnd {
  at: Point;
  extent: Extent;
}

/** `d` of the line, `points` of the arrowhead, and where the label sits. */
export interface EdgeGeometry {
  d: string;
  head: string;
  mid: Point;
}

export interface EdgeLook {
  /** How far the edge bows to one side, relative to its length; 0 is straight. */
  bend: number;
  /** A directed edge stops a little short, for its arrowhead. */
  directed: boolean;
  /** Where along the edge its label sits, 0 (from) to 1 (to). */
  labelAt: number;
}

const HEAD_GAP = 3;

export function edgeGeometry(from: EdgeEnd, to: EdgeEnd, { bend, directed, labelAt }: EdgeLook): EdgeGeometry {
  const control = controlPoint(from.at, to.at, bend);
  const start = borderPoint(from, { towards: control, gap: 0 });
  const end = borderPoint(to, { towards: control, gap: directed ? HEAD_GAP : 0 });
  return {
    d: bend ? `M${start.x},${start.y} Q${control.x},${control.y} ${end.x},${end.y}` : `M${start.x},${start.y} L${end.x},${end.y}`,
    head: arrowhead(end, bend ? control : start),
    mid: bend ? pointOnCurve([start, control, end], labelAt) : pointOnLine([start, end], labelAt),
  };
}

/** A self-loop: a teardrop leaving the node's border and coming back, pointing at `angle` degrees. */
export function loopGeometry({ at, extent }: EdgeEnd, angle: number): EdgeGeometry {
  const r = extent.r ?? Math.min(extent.hw, extent.hh);
  const around = (degrees: number, distance: number): Point => {
    const radians = (degrees * Math.PI) / 180;
    return { x: at.x + Math.cos(radians) * distance, y: at.y + Math.sin(radians) * distance };
  };
  const [start, end] = [around(angle - 28, r), around(angle + 28, r + HEAD_GAP)];
  const [out, back] = [around(angle - 38, r + 48), around(angle + 38, r + 48)];
  return { d: `M${start.x},${start.y} C${out.x},${out.y} ${back.x},${back.y} ${end.x},${end.y}`, head: arrowhead(end, back), mid: around(angle, r + 38) };
}

/** The curve's control point: off to one side of the middle (0 = on it). */
function controlPoint(a: Point, b: Point, bend: number): Point {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const length = Math.hypot(dx, dy) || 1;
  return { x: (a.x + b.x) / 2 - (dy / length) * bend * length, y: (a.y + b.y) / 2 + (dx / length) * bend * length };
}

/** Where a line from the node's centre `towards` a point leaves its border, `gap` further out. */
function borderPoint({ at, extent }: EdgeEnd, { towards, gap }: { towards: Point; gap: number }): Point {
  const out = clip(extent, { x: towards.x - at.x, y: towards.y - at.y });
  const stretch = 1 + gap / (Math.hypot(out.x, out.y) || 1);
  return { x: at.x + out.x * stretch, y: at.y + out.y * stretch };
}

/** The point on a node's border in a direction from its centre. */
function clip(extent: Extent, { x, y }: Point): Point {
  if (extent.r != null) {
    const length = Math.hypot(x, y) || 1;
    return { x: (x / length) * extent.r, y: (y / length) * extent.r };
  }
  const scale = Math.min(extent.hw / Math.abs(x || 1e-9), extent.hh / Math.abs(y || 1e-9));
  return { x: x * scale, y: y * scale };
}

/** The arrowhead at `tip`, for a line arriving from `from`. */
function arrowhead(tip: Point, from: Point): string {
  const direction = Math.atan2(tip.y - from.y, tip.x - from.x);
  const barb = (spread: number): string => `${tip.x - 11 * Math.cos(direction + spread)},${tip.y - 11 * Math.sin(direction + spread)}`;
  return `${tip.x},${tip.y} ${barb(0.42)} ${barb(-0.42)}`;
}

const pointOnLine = ([start, end]: [Point, Point], t: number): Point => ({ x: start.x + t * (end.x - start.x), y: start.y + t * (end.y - start.y) });

const pointOnCurve = ([start, control, end]: [Point, Point, Point], t: number): Point => ({
  x: (1 - t) ** 2 * start.x + 2 * t * (1 - t) * control.x + t * t * end.x,
  y: (1 - t) ** 2 * start.y + 2 * t * (1 - t) * control.y + t * t * end.y,
});
