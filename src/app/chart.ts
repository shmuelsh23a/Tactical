import type { Point } from "../engine/index.js";
import { BYPASS_SIZES, type BypassSize } from "./axisOfAdvance.js";
import { MAX_DRAWN_POINTS, MAX_MEASURES, MAX_NAME_LENGTH, TRIGGER_WEAPONS, drawnGeometry, isHoldRelease, measureRefusals, type ControlMeasure, type OrderProblem, type OrderTaskKind, type FscmType, type HoldRelease, type MeasureKind, type TriggerWeapon } from "./order.js";
import { against, hasGround, hasLength } from "./polyline.js";
import { ORDERED_UNIT, chainOf, superiorOf } from "./unitTree.js";

/**
 * The battle chart (מפת קרב, rules decision 134): the order's control
 * measures drawn on the map by the player — every measure of ATP 3-21.10
 * para 2-134 that has a place (the author, 2026-11-30), as a point, a line or
 * an outline, the way doctrine draws each.
 *
 * A drawn measure is part of the order: `chartMeasures` writes the chart into
 * the order's measures and `chartOf` reads it back, so a recording that holds
 * the order holds the chart. Whether the battle carries a drawn measure out
 * is the order's own check (`carriedOut`), never decided here.
 *
 * Language-neutral, like the order: a measure's name is the player's text,
 * and the default one is worded by the UI (`chartText.ts`).
 */

export type ChartShape = "point" | "line" | "area";

/** The measures with a place on the map; engagement criteria and priorities are words, not graphics. */
export type ChartKind = Exclude<MeasureKind, "engagementCriteria" | "engagementPriority">;

/** How doctrine draws each measure (FM 1-02.2; the author, 2026-11-30). A fire support coordination measure is a line or an area by its type. */
export const CHART_SHAPE: Readonly<Record<Exclude<ChartKind, "fscm">, ChartShape>> = {
  lineOfDeparture: "line",
  phaseLine: "line",
  boundary: "line",
  probableLineOfDeployment: "line",
  finalCoordinationLine: "line",
  limitOfAdvance: "line",
  triggerLine: "line",
  axisOfAdvance: "line",
  directionOfAttack: "line",
  checkpoint: "point",
  pointOfDeparture: "point",
  targetReferencePoint: "point",
  objective: "area",
  assaultPosition: "area",
  attackByFirePosition: "area",
  supportByFirePosition: "area",
  battlePosition: "area",
  engagementArea: "area",
  sectorOfFire: "area",
};

export const FSCM_SHAPE: Readonly<Record<FscmType, ChartShape>> = {
  coordinatedFireLine: "line",
  fireSupportCoordinationLine: "line",
  restrictiveFireLine: "line",
  noFireArea: "area",
  restrictiveFireArea: "area",
  freeFireArea: "area",
  killBox: "area",
};

/** The kinds the chart offers, in the toolbar's order. */
export const CHART_KINDS = Object.keys(CHART_SHAPE) as Exclude<ChartKind, "fscm">[];
export const FSCM_TYPES = Object.keys(FSCM_SHAPE) as FscmType[];

/** The measures given to one platoon: the chart asks which. */
const PLATOON_KINDS: readonly ChartKind[] = ["pointOfDeparture", "supportByFirePosition", "attackByFirePosition", "battlePosition", "sectorOfFire"];
export const needsPlatoon = (kind: ChartKind): boolean => PLATOON_KINDS.includes(kind);

/** An axis of advance's width unless set, in metres: the whole company's, a platoon's (both the author's, 2026-12-23) and a squad's (⚠️ ours; measured, docs/balance.md). */
export const COMPANY_AXIS_WIDTH_M = 400;
export const PLATOON_AXIS_WIDTH_M = 200;
export const SQUAD_AXIS_WIDTH_M = 60;
/** How wide an axis of advance is: as set, else by whose it is. */
export const axisWidthM = (m: { widthM?: number; unit?: string }): number =>
  m.widthM ?? (!m.unit ? COMPANY_AXIS_WIDTH_M : superiorOf(m.unit) === ORDERED_UNIT ? PLATOON_AXIS_WIDTH_M : SQUAD_AXIS_WIDTH_M);

/**
 * The most measures a chart holds. Below the order's own limit (`MAX_MEASURES`) by more than the form can write
 * beside it (its line of departure, objective and the rest: two a platoon and a handful), so a chart the screen
 * let the player draw is never an order the check refuses for its size.
 */
export const MAX_CHART_MEASURES = MAX_MEASURES - 50;
/** How many charts back the planning screen can go (undo). */
export const CHART_HISTORY = 40;

/** One measure drawn on the chart. */
export interface ChartMeasure {
  /** Its own in the chart ("m1", "m2", …); not part of the order. */
  id: string;
  kind: ChartKind;
  name: string;
  /** One point; a line's bends, two or more; an outline's corners, three or more. */
  points: Point[];
  /** The platoon it is given to, where its kind has one. */
  platoon?: string;
  /** A fire support coordination measure's type. */
  fscm?: FscmType;
  /** An axis of advance's width, in metres. */
  widthM?: number;
  /** Whose axis of advance or direction of attack it is, down to a squad; absent: the company's. And the largest enemy outside it that is gone by; absent: every one (decision 134, step 4). */
  unit?: string;
  bypass?: BypassSize;
  /**
   * A boundary's two sides (decision 134, step 2; the author, 2026-12-08): the
   * platoons given its left and its right as it was drawn, first point to
   * last, whichever way it bends. A platoon on neither moves freely.
   */
  left?: string[];
  right?: string[];
  /** A phase line's halt: what releases it (decision 134, step 4); absent: nobody stops at it. */
  holdUntil?: HoldRelease;
  /** The weapon whose fires a trigger line lifts (decision 134, step 4); absent: every weapon's. */
  weapon?: TriggerWeapon;
}

export function shapeOf(m: Pick<ChartMeasure, "kind" | "fscm">): ChartShape {
  return m.kind === "fscm" ? FSCM_SHAPE[m.fscm ?? "coordinatedFireLine"] : CHART_SHAPE[m.kind];
}

/** The fewest points a shape is drawn with. */
export const minPoints = (shape: ChartShape): number => (shape === "point" ? 1 : shape === "line" ? 2 : 3);

/** The next free id in a chart. */
export function nextChartId(chart: readonly ChartMeasure[]): string {
  const used = chart.map((m) => Number(/^m(\d+)$/.exec(m.id)?.[1] ?? 0));
  return `m${Math.max(0, ...used) + 1}`;
}

/** The next free number for a default name: one past the measures of the same kind (and type) already drawn. */
export function nextNumber(chart: readonly ChartMeasure[], kind: ChartKind, fscm?: FscmType): number {
  return chart.filter((m) => m.kind === kind && (kind !== "fscm" || m.fscm === fscm)).length + 1;
}

const copy = (points: readonly Point[]): Point[] => points.map((p) => ({ x: p.x, y: p.y }));

/** A drawn measure as the order holds it. */
export function chartMeasure(m: ChartMeasure): ControlMeasure {
  const pts = copy(m.points);
  const line = { name: m.name, points: pts };
  const at = { at: pts[0]! };
  const platoon = m.platoon ?? "";
  switch (m.kind) {
    case "lineOfDeparture":
      return { kind: m.kind, at: line };
    case "phaseLine":
      return { kind: m.kind, line, ...(m.holdUntil ? { holdUntil: { ...m.holdUntil } } : {}) };
    case "probableLineOfDeployment":
      return { kind: m.kind, line };
    case "triggerLine":
      return { kind: m.kind, line, ...(m.platoon ? { platoon: m.platoon } : {}), ...(m.weapon ? { weapon: m.weapon } : {}) };
    case "boundary":
      return { kind: m.kind, lanes: {}, line, sides: { left: [...(m.left ?? [])], right: [...(m.right ?? [])] } };
    case "finalCoordinationLine":
      return { kind: m.kind, line, holdUntilLifted: true };
    case "limitOfAdvance":
      return { kind: m.kind, line };
    case "axisOfAdvance":
      return { kind: m.kind, name: m.name, via: pts.map((p) => ({ at: p })), widthM: axisWidthM(m), ...(m.unit ? { unit: m.unit } : {}), ...(m.bypass ? { bypass: m.bypass } : {}) };
    case "directionOfAttack":
      return { kind: m.kind, name: m.name, via: pts.map((p) => ({ at: p })), ...(m.unit ? { unit: m.unit } : {}) };
    case "checkpoint":
    case "targetReferencePoint":
      return { kind: m.kind, name: m.name, at };
    case "pointOfDeparture":
      // A platoon's own crossing (decision 134, step 4).
      return { kind: m.kind, name: m.name, ...(m.platoon ? { platoon: m.platoon } : {}), at };
    case "objective":
      return { kind: m.kind, name: m.name, at: { area: pts } };
    case "assaultPosition":
      // Gone by on the way in (decision 134, step 2) unless the order form says to move up to it: `orderOf` adds that `occupy`.
      return { kind: m.kind, name: m.name, at: { area: pts } };
    case "supportByFirePosition":
    case "attackByFirePosition":
      return { kind: m.kind, name: m.name, platoon, at: { area: pts } };
    case "battlePosition":
      return { kind: m.kind, name: m.name, platoon, area: pts };
    case "engagementArea":
      return { kind: m.kind, name: m.name, area: pts };
    case "sectorOfFire":
      return { kind: m.kind, name: m.name, platoon, area: pts };
    case "fscm": {
      const type = m.fscm ?? "coordinatedFireLine";
      return FSCM_SHAPE[type] === "line" ? { kind: m.kind, type, line } : { kind: m.kind, name: m.name, type, area: pts };
    }
  }
}

/** The chart as the order's measures, in the chart's order. */
export function chartMeasures(chart: readonly ChartMeasure[]): ControlMeasure[] {
  return chart.map(chartMeasure);
}

/**
 * The chart an order holds: every measure of it that was drawn, in the
 * order's order. A measure placed by the engine's suggestion is the form's,
 * not the chart's.
 */
export function chartOf(measures: readonly ControlMeasure[]): ChartMeasure[] {
  const out: ChartMeasure[] = [];
  for (const m of measures) {
    const g = drawnGeometry(m);
    if (!g || m.kind === "engagementCriteria" || m.kind === "engagementPriority") continue;
    const kind: ChartKind = m.kind;
    const fscm = m.kind === "fscm" ? m.type : undefined;
    // A shape the chart does not draw this kind in is not one of its measures.
    if (g.shape !== shapeOf({ kind, ...(fscm ? { fscm } : {}) })) continue;
    // Nor is one with too few points to draw, or a point that is not one: nothing the screen draws from is taken on trust.
    if (g.points.length < minPoints(g.shape) || g.points.length > MAX_DRAWN_POINTS || !g.points.every(isXY)) continue;
    const platoon = (m as { platoon?: string }).platoon;
    out.push({
      id: `m${out.length + 1}`,
      kind,
      name: g.name ?? "",
      points: copy(g.points),
      ...(platoon ? { platoon } : {}),
      ...(fscm ? { fscm } : {}),
      ...(m.kind === "axisOfAdvance" ? { widthM: m.widthM, ...(m.unit ? { unit: m.unit } : {}), ...(m.bypass ? { bypass: m.bypass } : {}) } : {}),
      ...(m.kind === "directionOfAttack" && m.unit ? { unit: m.unit } : {}),
      ...(m.kind === "boundary" && m.sides ? { left: [...m.sides.left], right: [...m.sides.right] } : {}),
      ...(m.kind === "phaseLine" && m.holdUntil ? { holdUntil: { ...m.holdUntil } } : {}),
      ...(m.kind === "triggerLine" && m.weapon ? { weapon: m.weapon } : {}),
    });
  }
  return out;
}

const isXY = (p: unknown): p is Point => !!p && typeof p === "object" && Number.isFinite((p as Point).x) && Number.isFinite((p as Point).y);

/** A chart read from a save or a draft, checked as untrusted input: every field the screen and the order read. */
export function isChart(x: unknown): x is ChartMeasure[] {
  if (!Array.isArray(x) || x.length > MAX_CHART_MEASURES) return false;
  const ids = new Set<string>();
  for (const m of x as unknown[]) {
    if (!m || typeof m !== "object") return false;
    const c = m as Record<string, unknown>;
    if (typeof c.id !== "string" || ids.has(c.id) || typeof c.name !== "string" || c.name.length > MAX_NAME_LENGTH) return false;
    ids.add(c.id);
    if (typeof c.kind !== "string" || !(c.kind === "fscm" || Object.hasOwn(CHART_SHAPE, c.kind))) return false;
    if (c.kind === "fscm" ? !(typeof c.fscm === "string" && Object.hasOwn(FSCM_SHAPE, c.fscm)) : c.fscm !== undefined) return false;
    if (c.platoon !== undefined && typeof c.platoon !== "string") return false;
    if (c.holdUntil !== undefined && !(c.kind === "phaseLine" && isHoldRelease(c.holdUntil))) return false;
    if (c.weapon !== undefined && !(c.kind === "triggerLine" && (TRIGGER_WEAPONS as readonly unknown[]).includes(c.weapon))) return false;
    if (c.unit !== undefined && !((c.kind === "axisOfAdvance" || c.kind === "directionOfAttack") && typeof c.unit === "string" && c.unit !== "" && c.unit.length <= MAX_NAME_LENGTH)) return false;
    if (c.bypass !== undefined && !(c.kind === "axisOfAdvance" && (BYPASS_SIZES as readonly unknown[]).includes(c.bypass))) return false;
    if (c.widthM !== undefined && !(Number.isFinite(c.widthM) && (c.widthM as number) > 0)) return false;
    for (const side of [c.left, c.right]) if (side !== undefined && !(Array.isArray(side) && side.length <= MAX_MEASURES && side.every((k) => typeof k === "string" && k.length <= MAX_NAME_LENGTH))) return false;
    const shape = shapeOf(c as unknown as ChartMeasure);
    const pts = c.points;
    if (!Array.isArray(pts) || !pts.every(isXY) || pts.length > MAX_DRAWN_POINTS) return false;
    if (shape === "point" ? pts.length !== 1 : pts.length < minPoints(shape)) return false;
    if (!soundPoints(shape, pts as Point[])) return false;
  }
  return true;
}

/**
 * Whether a drawing is one an order takes (`validateOrder`): a line that
 * goes somewhere, an outline with ground inside it. The chart finishes and
 * keeps no other, so the order made of it is never refused for its shape.
 */
export function soundPoints(shape: ChartShape, points: readonly Point[]): boolean {
  return shape === "point" ? points.length === 1 : shape === "line" ? points.length >= 2 && hasLength(points) : hasGround(points);
}

// ---- geometry: drawing, smoothing, snapping, picking ----

export const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The nearest point to `p` on the segment a–b. */
export function nearestOnSegment(p: Point, a: Point, b: Point): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return { x: a.x, y: a.y };
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return { x: a.x + dx * t, y: a.y + dy * t };
}

/** How far `p` is from a line through `points`, closed back to its start for an outline. */
export function distanceToPath(p: Point, points: readonly Point[], closed: boolean): number {
  if (points.length === 1) return dist(p, points[0]!);
  let best = Infinity;
  const n = closed ? points.length : points.length - 1;
  for (let i = 0; i < n; i++) best = Math.min(best, dist(p, nearestOnSegment(p, points[i]!, points[(i + 1) % points.length]!)));
  return best;
}

/** Whether `p` is inside the outline `points` (even–odd). */
export function insideArea(p: Point, points: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i]!;
    const b = points[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** The middle of an outline's corners, where its name is written. */
export function centroid(points: readonly Point[]): Point {
  const n = Math.max(1, points.length);
  return { x: points.reduce((t, p) => t + p.x, 0) / n, y: points.reduce((t, p) => t + p.y, 0) / n };
}

/**
 * A hand-drawn stroke reduced to its bends (Ramer–Douglas–Peucker): every
 * point dropped lies within `tolerance` metres of the line kept.
 */
export function simplify(points: readonly Point[], tolerance: number): Point[] {
  if (points.length <= 2) return copy(points);
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = keep[points.length - 1] = true;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [from, to] = stack.pop()!;
    let worst = 0;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const d = dist(points[i]!, nearestOnSegment(points[i]!, points[from]!, points[to]!));
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (at >= 0 && worst > tolerance) {
      keep[at] = true;
      stack.push([from, at], [at, to]);
    }
  }
  return points.filter((_, i) => keep[i]).map((p) => ({ x: p.x, y: p.y }));
}

/**
 * A line smoothed by cutting its corners (Chaikin), then reduced to its
 * bends again so smoothing twice does not double its points without end. A
 * line's two ends stay where they are; an outline is smoothed all the way
 * round.
 */
export function smooth(points: readonly Point[], closed: boolean, tolerance = 1): Point[] {
  if (points.length < 3) return copy(points);
  let pts = copy(points);
  for (let pass = 0; pass < 2; pass++) {
    const out: Point[] = [];
    const n = pts.length;
    const last = closed ? n : n - 1;
    if (!closed) out.push(pts[0]!);
    for (let i = 0; i < last; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % n]!;
      out.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    if (!closed) out.push(pts[n - 1]!);
    pts = out;
  }
  const reduced = closed ? simplifyClosed(pts, tolerance) : simplify(pts, tolerance);
  return reduced.length > MAX_DRAWN_POINTS ? simplify(reduced, tolerance * 2).slice(0, MAX_DRAWN_POINTS) : reduced;
}

function simplifyClosed(points: readonly Point[], tolerance: number): Point[] {
  // Reduced as an open line from its first corner back to itself, then that repeated corner dropped.
  const out = simplify([...points, points[0]!], tolerance);
  out.pop();
  return out.length >= 3 ? out : copy(points);
}

/** What a drawn point may be pulled onto. */
export interface SnapSources {
  /** The grid's step in metres (its lines and the points between them). */
  grid?: number;
  /** Contour segments, four numbers each (`contourSegments`). */
  contours?: readonly number[];
  /** Roads, streets and tracks, each a line. */
  roads?: readonly (readonly Point[])[];
  /** Terrain features with an outline (buildings, walls), each closed. */
  features?: readonly (readonly Point[])[];
  /** Terrain features that are a spot (a tree's trunk). */
  spots?: readonly Point[];
}

export type SnapKind = "feature" | "road" | "contour" | "grid";

/**
 * `p` pulled onto the nearest thing within `radius` metres: a terrain
 * feature's corner or edge, a road, a contour line, the grid. The nearest
 * wins; of two equally near, the one earlier in that list. Nothing in reach:
 * `p` as it is.
 */
export function snapPoint(p: Point, sources: SnapSources, radius: number): { point: Point; to: SnapKind | null } {
  let best: { point: Point; to: SnapKind; d: number } | null = null;
  const offer = (point: Point, to: SnapKind) => {
    const d = dist(p, point);
    if (d <= radius && (!best || d < best.d - 1e-9)) best = { point, to, d };
  };
  for (const outline of sources.features ?? []) {
    // A corner first, where one is in reach: the edge's nearest point would otherwise always tie it or beat it.
    let corner: Point | null = null;
    for (const c of outline) if (dist(p, c) <= radius * 0.6 && (!corner || dist(p, c) < dist(p, corner))) corner = c;
    if (corner) offer({ x: corner.x, y: corner.y }, "feature");
    else for (let i = 0; i < outline.length; i++) offer(nearestOnSegment(p, outline[i]!, outline[(i + 1) % outline.length]!), "feature");
  }
  for (const s of sources.spots ?? []) offer({ x: s.x, y: s.y }, "feature");
  for (const road of sources.roads ?? []) for (let i = 0; i + 1 < road.length; i++) offer(nearestOnSegment(p, road[i]!, road[i + 1]!), "road");
  const c = sources.contours;
  if (c) for (let i = 0; i + 3 < c.length; i += 4) offer(nearestOnSegment(p, { x: c[i]!, y: c[i + 1]! }, { x: c[i + 2]!, y: c[i + 3]! }), "contour");
  if (sources.grid) {
    const g = sources.grid;
    offer({ x: Math.round(p.x / g) * g, y: Math.round(p.y / g) * g }, "grid");
  }
  const found = best as { point: Point; to: SnapKind } | null;
  return found ? { point: found.point, to: found.to } : { point: { x: p.x, y: p.y }, to: null };
}

/** The measure under `p`, the nearest within `reach` metres: a point or a line by its distance, an outline also from inside it. The last drawn wins a tie. */
export function measureAt(chart: readonly ChartMeasure[], p: Point, reach: number): ChartMeasure | undefined {
  let best: { m: ChartMeasure; d: number } | undefined;
  for (const m of chart) {
    const shape = shapeOf(m);
    let d = distanceToPath(p, m.points, shape === "area");
    // Inside an outline counts, but its edge and anything drawn in it are nearer.
    if (d > reach && shape === "area" && insideArea(p, m.points)) d = reach;
    if (d <= reach && (!best || d <= best.d)) best = { m, d };
  }
  return best?.m;
}

/**
 * A chart with one measure changed. A change that would leave its line
 * without length or its outline without ground (a corner pulled onto the
 * others) is not taken: the measure stays as it was.
 */
export function withMeasure(chart: readonly ChartMeasure[], id: string, change: (m: ChartMeasure) => ChartMeasure): ChartMeasure[] {
  return chart.map((m) => {
    if (m.id !== id) return m;
    const next = change(m);
    return next.points === m.points || soundPoints(shapeOf(next), next.points) ? next : m;
  });
}

/** `m` moved bodily. */
export function moved(m: ChartMeasure, dx: number, dy: number): ChartMeasure {
  return { ...m, points: m.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) };
}

/** `m` moved bodily, as far as the map lets the whole of it go: its shape is kept, and none of it leaves the map. */
export function movedWithin(m: ChartMeasure, dx: number, dy: number, width: number, height: number): ChartMeasure {
  const xs = m.points.map((p) => p.x);
  const ys = m.points.map((p) => p.y);
  const held = (d: number, lo: number, hi: number, size: number) => Math.max(Math.min(0, -lo), Math.min(Math.max(0, size - hi), d));
  return moved(m, held(dx, Math.min(...xs), Math.max(...xs), width), held(dy, Math.min(...ys), Math.max(...ys), height));
}

/** `m` with corner `i` taken out, if it can spare one. */
export function withoutPoint(m: ChartMeasure, i: number): ChartMeasure {
  return m.points.length > minPoints(shapeOf(m)) ? { ...m, points: m.points.filter((_, k) => k !== i) } : m;
}

/** Every point held inside the map. */
export function clampToMap(points: readonly Point[], width: number, height: number): Point[] {
  return points.map((p) => ({ x: Math.max(0, Math.min(width, p.x)), y: Math.max(0, Math.min(height, p.y)) }));
}

/** `m` with a corner put in after corner `i`, at `p`. */
export function withPointAfter(m: ChartMeasure, i: number, p: Point): ChartMeasure {
  if (m.points.length >= MAX_DRAWN_POINTS) return m;
  return { ...m, points: [...m.points.slice(0, i + 1), { x: p.x, y: p.y }, ...m.points.slice(i + 1)] };
}

/** `m` with corner `i` moved to `p`. */
export function withPointAt(m: ChartMeasure, i: number, p: Point): ChartMeasure {
  return { ...m, points: m.points.map((q, k) => (k === i ? { x: p.x, y: p.y } : q)) };
}

/**
 * A draft's points as a finished shape's: points on top of the one before
 * them dropped (a double-click's second click), held to the map, no more than
 * a drawing may have. Undefined when too few are left to draw the shape, or
 * what is left is no drawing ({@link soundPoints}): a line a pace long, an
 * outline squashed flat on the map's edge.
 */
export function finishedPoints(draft: readonly Point[], shape: ChartShape, width: number, height: number, apart = 0.5): Point[] | undefined {
  const pts: Point[] = [];
  for (const p of clampToMap(draft, width, height)) if (!pts.length || dist(pts[pts.length - 1]!, p) > apart) pts.push(p);
  // An outline's last corner on its first is the same corner.
  if (shape === "area" && pts.length > 1 && dist(pts[0]!, pts[pts.length - 1]!) <= apart) pts.pop();
  const kept = pts.length > MAX_DRAWN_POINTS ? simplify(pts, apart * 4).slice(0, MAX_DRAWN_POINTS) : pts;
  if (shape === "point") return kept.length ? [kept[0]!] : undefined;
  return kept.length >= minPoints(shape) && soundPoints(shape, kept) ? kept : undefined;
}

/** The objective a chart sends the company to: the first one drawn, by its name; undefined with none drawn. */
export function chartObjective(chart: readonly ChartMeasure[]): ChartMeasure | undefined {
  return chart.find((m) => m.kind === "objective");
}

/**
 * The measures of `chart` an order would be refused for, by id, each with its
 * reason (`measureRefusals`; decision 128): drawn, and not carried out in the
 * order's task, or one more of a kind than the battle carries out. Asked of
 * the whole chart, since a second limit of advance is refused only because
 * there is a first. The one place the chart's screens ask it. `missionObjective`
 * is the objective an order names, where the chart is read back from one.
 */
export function chartRefusals(chart: readonly ChartMeasure[], missionObjective?: string, task: OrderTaskKind = "attack"): Map<string, OrderProblem> {
  // The objective the mission names: the first drawn, as the form writes it, unless an order written elsewhere says another.
  const out = measureRefusals(chartMeasures(chart), missionObjective ?? chartObjective(chart)?.name ?? "", task);
  return new Map(chart.flatMap((m, i) => (out[i] ? [[m.id, out[i]!] as const] : [])));
}

/**
 * Whether `m`, an axis of advance the battle reads, lies inside a direction of attack it reads: one of a unit above its own.
 * Then it bypasses nobody, whatever its bypass size (decision 134, step 4; `orderTask`).
 */
export function underDirection(chart: readonly ChartMeasure[], m: ChartMeasure, missionObjective?: string): boolean {
  if (m.kind !== "axisOfAdvance") return false;
  const ignored = chartRefusals(chart, missionObjective);
  if (ignored.has(m.id)) return false;
  const above = chainOf(m.unit ?? ORDERED_UNIT).slice(1);
  return chart.some((d) => d.kind === "directionOfAttack" && !ignored.has(d.id) && above.includes(d.unit ?? ORDERED_UNIT));
}

/** The measures of `chart` an order would not be refused for: the first of each the battle carries out one of. */
export function chartInForce(chart: readonly ChartMeasure[]): ChartMeasure[] {
  const ignored = chartRefusals(chart);
  return chart.filter((m) => !ignored.has(m.id));
}

/**
 * The sides a boundary just drawn opens with (⚠️ ours): each platoon on the
 * side of the line it starts on (`starts`, by platoon), so the line splits
 * the company as it stands until the player says otherwise.
 */
export function sidesByStart(line: readonly Point[], starts: Readonly<Record<string, Point>>): { left: string[]; right: string[] } {
  const left: string[] = [];
  const right: string[] = [];
  for (const [platoon, at] of Object.entries(starts)) (against(line, at).left >= 0 ? left : right).push(platoon);
  return { left, right };
}

/** Which side of a boundary a platoon is given: its left as drawn, its right, or neither (it moves freely). */
export function sideOf(m: ChartMeasure, platoon: string): "left" | "right" | "" {
  return m.left?.includes(platoon) ? "left" : m.right?.includes(platoon) ? "right" : "";
}

/** `m`, a boundary, with `platoon` given `side`, or neither. */
export function withSide(m: ChartMeasure, platoon: string, side: "left" | "right" | ""): ChartMeasure {
  const without = (list: readonly string[] | undefined) => (list ?? []).filter((p) => p !== platoon);
  const left = without(m.left);
  const right = without(m.right);
  return { ...m, left: side === "left" ? [...left, platoon] : left, right: side === "right" ? [...right, platoon] : right };
}
