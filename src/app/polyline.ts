import { pointInPolygon, type Point } from "../engine/index.js";

/**
 * A line drawn on the battle chart, as the battle reads it (rules decision
 * 134, step 2): which side of it a point is on, and how far.
 *
 * A drawn line stops where the player stopped drawing, and a force may stand
 * anywhere on the map, so both ends run on straight: the first stretch back
 * from the first point and the last on from the last. A line's two sides are
 * its **left** and its **right** as it was drawn, first point to last — never
 * a compass side, which a bent line does not have (the author, 2026-12-08).
 *
 * Plain arithmetic, no rng: the same answer on every device and every replay.
 */
export interface Against {
  /** Metres to the line; positive on its left as drawn, negative on its right. */
  left: number;
  /** Unit vector square to the line where it is nearest, pointing into its left. */
  normal: Point;
  /** Off the first end: the nearest point is on the stretch run back from the first point. */
  before: boolean;
  /** Off the last end: the nearest point is on the stretch run on from the last point. */
  past: boolean;
}

/**
 * Left is the side a walker along the line has on the left hand on the map as
 * it is shown: x to the east, y to the south (`MapView` draws y downward).
 */
const cross = (ax: number, ay: number, bx: number, by: number): number => ay * bx - ax * by;

/** Where `p` is against `line` (two points or more). */
export function against(line: readonly Point[], p: Point): Against {
  const last = line.length - 2;
  let best: { d: number; i: number; t: number; q: Point } | undefined;
  for (let i = 0; i <= last; i++) {
    const a = line[i]!;
    const b = line[i + 1]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) continue;
    const raw = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    // The ends run on: the first stretch is not held at 0, nor the last at 1.
    const t = Math.max(i === 0 ? -Infinity : 0, Math.min(i === last ? Infinity : 1, raw));
    const q = { x: a.x + dx * t, y: a.y + dy * t };
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    if (!best || d < best.d) best = { d, i, t, q };
  }
  // A line of one place only (every point the same): nothing to be beside.
  if (!best) return { left: 0, normal: { x: 0, y: -1 }, before: false, past: false };
  const a = line[best.i]!;
  const b = line[best.i + 1]!;
  let tx = b.x - a.x;
  let ty = b.y - a.y;
  // At a bend the nearest point is the corner, and the two stretches may disagree about the side: the corner's own direction decides.
  const corner = best.t === 0 && best.i > 0 ? best.i : best.t === 1 && best.i < last ? best.i + 1 : undefined;
  if (corner !== undefined) {
    const unit = (from: Point, to: Point) => {
      const l = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      return { x: (to.x - from.x) / l, y: (to.y - from.y) / l };
    };
    const into = unit(line[corner - 1]!, line[corner]!);
    const out = unit(line[corner]!, line[corner + 1]!);
    // A line doubling straight back has no direction at its corner: the stretch found stands.
    if (Math.hypot(into.x + out.x, into.y + out.y) > 1e-9) {
      tx = into.x + out.x;
      ty = into.y + out.y;
    }
  }
  const len = Math.hypot(tx, ty) || 1;
  const side = cross(tx, ty, p.x - best.q.x, p.y - best.q.y) >= 0 ? 1 : -1;
  const normal = best.d > 1e-9 ? { x: (side * (p.x - best.q.x)) / best.d, y: (side * (p.y - best.q.y)) / best.d } : { x: ty / len, y: -tx / len };
  return { left: side * best.d, normal, before: best.i === 0 && best.t < 0, past: best.i === last && best.t > 1 };
}

/** The point of `line` (its drawn stretch, ends not run on) nearest `p`. */
export function nearestOnLine(line: readonly Point[], p: Point): Point {
  let best: { d: number; q: Point } | undefined;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i]!;
    const b = line[i + 1]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
    const q = { x: a.x + dx * t, y: a.y + dy * t };
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    if (!best || d < best.d) best = { d, q };
  }
  return best?.q ?? { ...line[0]! };
}

/** `line` moved `metres` to its left (negative: to its right), every point square to the line there. */
export function offsetLine(line: readonly Point[], metres: number): Point[] {
  if (metres === 0) return line.map((p) => ({ x: p.x, y: p.y }));
  return line.map((p, i) => {
    const from = line[Math.max(0, i - 1)]!;
    const to = line[Math.min(line.length - 1, i + 1)]!;
    const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    return { x: p.x + ((to.y - from.y) / len) * metres, y: p.y - ((to.x - from.x) / len) * metres };
  });
}

/** A ring of `n` corners `radius` metres round `centre`: a place the game suggests, as an outline to move. */
export function ringRound(centre: Point, radius: number, n = 12): Point[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    return { x: centre.x + Math.cos(a) * radius, y: centre.y + Math.sin(a) * radius };
  });
}

/**
 * An outline round several places, `margin` metres clear of each: the least
 * outline without a dent that holds a ring of `n` corners round every one of
 * them (their convex hull). One place gives its ring. Wound as
 * {@link ringRound} winds.
 */
export function hullRound(places: readonly Point[], margin: number, n = 8): Point[] {
  const pts = places.flatMap((p) => ringRound(p, margin, n)).sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 3) return pts;
  const turn = (o: Point, a: Point, b: Point): number => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (from: readonly Point[]): Point[] => {
    const out: Point[] = [];
    for (const p of from) {
      while (out.length >= 2 && turn(out[out.length - 2]!, out[out.length - 1]!, p) <= 1e-9) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(pts), ...half([...pts].reverse())];
}

/**
 * An outline cut to the map (Sutherland–Hodgman against its four edges), its
 * shape kept where it is on the map; empty when none of it is.
 */
export function clipAreaToMap(area: readonly Point[], width: number, height: number): Point[] {
  type Edge = { inside: (p: Point) => boolean; cut: (a: Point, b: Point) => Point };
  const atX = (x: number) => (a: Point, b: Point): Point => ({ x, y: a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x) });
  const atY = (y: number) => (a: Point, b: Point): Point => ({ x: a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y), y });
  const edges: Edge[] = [
    { inside: (p) => p.x >= 0, cut: atX(0) },
    { inside: (p) => p.x <= width, cut: atX(width) },
    { inside: (p) => p.y >= 0, cut: atY(0) },
    { inside: (p) => p.y <= height, cut: atY(height) },
  ];
  let out = area.map((p) => ({ x: p.x, y: p.y }));
  for (const e of edges) {
    const from = out;
    out = [];
    for (let i = 0; i < from.length; i++) {
      const a = from[i]!;
      const b = from[(i + 1) % from.length]!;
      if (e.inside(a)) out.push(a);
      if (e.inside(a) !== e.inside(b)) out.push(e.cut(a, b));
    }
  }
  return out;
}

/** A straight stretch a–b cut to the map; undefined when none of it is on the map. */
export function clipSegmentToMap(a: Point, b: Point, width: number, height: number): [Point, Point] | undefined {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  // Liang–Barsky: each edge narrows the part of the stretch that is inside.
  for (const [p, q] of [[-dx, a.x], [dx, width - a.x], [-dy, a.y], [dy, height - a.y]] as const) {
    if (p === 0) {
      if (q < 0) return undefined;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
  }
  if (t0 >= t1) return undefined;
  return [{ x: a.x + dx * t0, y: a.y + dy * t0 }, { x: a.x + dx * t1, y: a.y + dy * t1 }];
}

/** The middle of an outline's corners: where a force sent to it heads. */
export function centreOf(points: readonly Point[]): Point {
  const n = Math.max(1, points.length);
  return { x: points.reduce((t, p) => t + p.x, 0) / n, y: points.reduce((t, p) => t + p.y, 0) / n };
}

/** Twice an outline's signed area (the shoelace sum). */
function twiceArea(area: readonly Point[]): number {
  let sum = 0;
  for (let i = 0; i < area.length; i++) {
    const a = area[i]!;
    const b = area[(i + 1) % area.length]!;
    sum += a.x * b.y - b.x * a.y;
  }
  return sum;
}

/** An outline's area, in square metres. */
export function areaOf(area: readonly Point[]): number {
  return Math.abs(twiceArea(area)) / 2;
}

/** The least a drawn line runs and the least ground a drawn outline holds (ours): under these a line has no sides, and an outline is never entered. */
export const MIN_LINE_M = 1;
export const MIN_GROUND_M2 = 1;

/** Whether a line goes somewhere: some point of it {@link MIN_LINE_M} from its first. */
export function hasLength(line: readonly Point[]): boolean {
  const a = line[0];
  return !!a && line.some((p) => Math.hypot(p.x - a.x, p.y - a.y) >= MIN_LINE_M);
}

/**
 * Whether an outline holds ground: {@link MIN_GROUND_M2} of it. The area is
 * the signed sum, so an outline crossed over itself into two equal lobes
 * holds none — the one drawing with ground to see that is refused.
 */
export function hasGround(area: readonly Point[]): boolean {
  return area.length >= 3 && areaOf(area) >= MIN_GROUND_M2;
}

/**
 * The middle of an outline, a point inside it (decision 134: where a company
 * sent to a drawn objective heads, and what its plan is made round): the
 * centre of its area, and — where that falls outside it, an L or a crescent
 * drawn round a spur — the spot inside it nearest that; in an outline too
 * thin for any spot of the grid, a hair inside the middle of an edge. An
 * outline with no area has the middle of its corners.
 */
export function middleOf(area: readonly Point[]): Point {
  const a2 = twiceArea(area);
  if (Math.abs(a2) < 1e-9) return centreOf(area);
  let x = 0;
  let y = 0;
  for (let i = 0; i < area.length; i++) {
    const a = area[i]!;
    const b = area[(i + 1) % area.length]!;
    const cross = a.x * b.y - b.x * a.y;
    x += (a.x + b.x) * cross;
    y += (a.y + b.y) * cross;
  }
  const centre = { x: x / (3 * a2), y: y / (3 * a2) };
  if (pointInPolygon(centre, area)) return centre;
  const inside = spotsInside(area, 10, 0).filter((p) => pointInPolygon(p, area));
  const near = (p: Point) => Math.hypot(p.x - centre.x, p.y - centre.y);
  if (inside.length) return inside.reduce((best, p) => (near(p) < near(best) ? p : best));
  // Thinner than the grid: just inside the middle of an edge, the nearest such to the centre.
  const hairs: Point[] = [];
  for (let i = 0; i < area.length; i++) {
    const a = area[i]!;
    const b = area[(i + 1) % area.length]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 1e-9) continue;
    const n = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
    for (const off of [0.25, -0.25, 0.02, -0.02]) {
      const p = { x: (a.x + b.x) / 2 + n.x * off, y: (a.y + b.y) / 2 + n.y * off };
      if (pointInPolygon(p, area)) hairs.push(p);
    }
  }
  return hairs.length ? hairs.reduce((best, p) => (near(p) < near(best) ? p : best)) : centre;
}

/** How far a point is from an outline's edge, inside it or out. */
export function fromEdge(area: readonly Point[], p: Point): number {
  if (area.length === 0) return Infinity;
  const q = nearestOnLine([...area, area[0]!], p);
  return Math.hypot(p.x - q.x, p.y - q.y);
}

/** How far in from an outline's edge its spots are kept, where it is wide enough to have any that far in (ours). */
export const SPOT_MARGIN_M = 12;
/** The most grid points an outline is searched over: a wider one is searched on a coarser grid, so no drawing — nor a spoilt file — makes the search long. */
export const MAX_SPOT_GRID = 4000;

/**
 * The spots inside an outline a force may be sent to: a grid `step` metres
 * apart, in (y, x) order — those at least `margin` in from its edge, so a
 * force that has come up to its spot is inside the outline and not on its
 * line; any of the grid's inside it where the outline is too narrow for
 * that; and the outline's centre where the grid finds none (narrower than the
 * step). Never empty.
 */
export function spotsInside(area: readonly Point[], step = 20, margin = SPOT_MARGIN_M): Point[] {
  const xs = area.map((p) => p.x);
  const ys = area.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  if (![x0, x1, y0, y1].every(Number.isFinite)) return [centreOf(area.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y)))];
  // A grid of `MAX_SPOT_GRID` points at most: a map-sized outline is searched more coarsely, never for longer.
  while (((x1 - x0) / step + 1) * ((y1 - y0) / step + 1) > MAX_SPOT_GRID) step *= 2;
  const out: Point[] = [];
  for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step)
    for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) if (pointInPolygon({ x, y }, area)) out.push({ x, y });
  const deep = out.filter((p) => fromEdge(area, p) >= margin);
  return deep.length ? deep : out.length ? out : [centreOf(area)];
}
