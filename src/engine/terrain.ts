import {
  distance,
  distanceToPolygon,
  distanceToSegment,
  lerpPoint,
  nearestParam,
  pointInPolygon,
  segmentCircleCrossings,
  segmentPolygonCrossings,
  type Point,
} from "./geometry.js";
import type { Side, Unit } from "./types.js";
import { stepTowards } from "./orders.js";
import type { CoverState } from "./data/directFire.js";
import { TRENCH } from "./data/interior.js";
import {
  EYE_HEIGHT,
  LOS_SAMPLE_STEP_M,
  OBJECT_COVER,
  OBJECT_COVER_REACH_M,
  OBJECT_HEIGHT_M,
  OWN_OBJECT_SIGHT_M,
  SLOPE,
  type MapObjectKind,
} from "./data/terrain.js";
import {
  STRUCTURE_MIN_SCALE,
  STRUCTURE_POINTS,
  STRUCTURE_REFERENCE_AREA_M2,
  type StructureState,
} from "./data/structures.js";

/**
 * The ground (README rules decision 15).
 *
 * The document plays on a real map and says nothing about terrain; the author
 * settled the shape on 2026-09-06. The game is to scale from a squad up to a
 * brigade with metre-level resolution underneath, so the map carries **real
 * elevation** and **objects** — a building, a tree, a wall — rather than
 * terrain types, and one function answers "how high is the world here". Line
 * of sight is one test over that function, from an observer's eye to a
 * target's silhouette, and it is binary and symmetric: a crest hides a force
 * and blinds it equally, so reverse slope versus crest is the player's choice
 * with no invented number behind it.
 *
 * A map with no terrain plays exactly as before: flat ground at 0 m, nothing
 * on it, every sight line clear but for smoke.
 */

/**
 * Ground elevation on a regular grid, metres above sea level. `heights` is
 * row-major, `rows × columns` long; sample `(row, column)` sits at
 * `origin + (column, row) × spacing`, so row 0 is the northern edge when the
 * map's y axis grows southward, as the hotseat's does. Between samples the
 * ground is interpolated bilinearly; beyond the edge it continues level.
 */
export interface Heightfield {
  /** Map coordinates of sample (0, 0). Defaults to the map origin. */
  origin?: Point;
  /** Metres between samples. */
  spacing: number;
  columns: number;
  rows: number;
  heights: number[];
}

/** Where an object stands: a disc (a tree) or a polygon (a building, a wall). */
export type Footprint =
  | { shape: "circle"; center: Point; radius: number }
  | { shape: "polygon"; points: Point[] };

/** A thing on the ground: something to hide behind, and something that blocks sight. */
export interface MapObject {
  id: string;
  kind: MapObjectKind;
  footprint: Footprint;
  /** Metres above the ground; the kind's usual height when absent. */
  height?: number;
  /**
   * A building HE has damaged (rules decision 76): still full cover, but its
   * roof is holed. Set on the game's live view of the map, never on a map.
   */
  damaged?: boolean;
  /**
   * A bunker above ground (decision 137, question 13 (a)): a building of one
   * room, its loopholes all round but on the face of its exit, fought by
   * Knock Out a Bunker. Reinforced: HE neither holes its roof nor brings it
   * down. A building only.
   */
  bunker?: { exit: "north" | "east" | "south" | "west" };
}

/** The kinds of line a map draws. */
export type MapLineKind = "motorway" | "street" | "track" | "path";

/**
 * A line on the map — a road, a track, a path. **Decoration, not rules**: no
 * rule reads it, it has no height and gives no cover, and a game with none
 * plays exactly as one with them. It lives here rather than in the app so a
 * recording carries the picture the battle was fought on, and the debrief
 * draws the same map the players saw.
 */
export interface MapLine {
  id: string;
  kind: MapLineKind;
  points: Point[];
  /** Drawn width in metres. */
  width: number;
}

/**
 * How a passage lets men move, in ATP 3-21.51's words (2019, para 1-42):
 * restricted, "single file"; semi-restricted, "one or two abreast with all
 * issued personal protective equipment"; unrestricted, more. The widths each
 * stands for are ours (`TUNNEL.widthM`, data/interior.ts).
 */
export type TunnelMobility = "restricted" | "semiRestricted" | "unrestricted";

/** A passage of a tunnel: a line on the map, its turns the line's points. */
export interface TunnelLeg {
  /** Map points, in metres, at least two; a junction is a point that ends three legs or more. */
  points: Point[];
  mobility: TunnelMobility;
  /** Metres; drawn from the mobility's widths on the tunnel's own stream when absent. */
  widthM?: number;
  /** A leg drawn as a line, given turns of its own on the tunnel's stream (decision 137, question 1 (c)). */
  wander?: boolean;
}

/** A chamber dug out of the network: a rectangle on the map, centred on a point of a leg. */
export interface TunnelChamber {
  at: Point;
  widthM: number;
  depthM: number;
}

/** A way in from the surface: a leg's end. */
export interface TunnelPortal {
  id: string;
  at: Point;
  /**
   * The other side, when the scenario says it knows the portal from
   * intelligence (decision 137, question 3 (c)). The tunnel's own side always
   * knows every portal of it.
   */
  knownToEnemy?: boolean;
  /**
   * A buried bunker at this portal (decision 137, question 13 (b), and the
   * author's follow-up of 2026-12-31): the tunnel's chamber here fires out
   * through loopholes round the portal, all round but the face of `exit`,
   * the way its passage leads in.
   */
  bunker?: { exit: "north" | "east" | "south" | "west" };
}

/**
 * A tunnel (README decision 137; docs/underground-design.md): category 1, a
 * dug network with chambers, drawn by hand in a scenario's spec (question 1).
 * Nothing on the map shows it: what a side sees of it is its portals, and only
 * those it knows.
 */
export interface Tunnel {
  id: string;
  /** Whose network it is: the side that dug it knows all of it. */
  side: Side;
  legs: TunnelLeg[];
  chambers?: TunnelChamber[];
  portals: TunnelPortal[];
}

/**
 * A trench (decision 137, question 14 (c)): dug in the open, its legs lines
 * on the map that meet at their ends. On the map it is cover for a force in
 * it, as a position dug in is; assaulted into, it is fought on its own grid
 * by Enter a Trench to Secure a Foothold (ATP 3-21.71 (2024), app. C).
 */
export interface Trench {
  id: string;
  /** Whose position it is. Only a scenario's reading: a force of either side in it has its cover. */
  side: Side;
  legs: TrenchLeg[];
}

/** A run of a trench: map points, in metres, at least two. */
export interface TrenchLeg {
  points: Point[];
  /** Metres; `TRENCH.widthM` when absent. */
  widthM?: number;
}

/** Everything a map says about the ground. */
export interface Terrain {
  heightfield?: Heightfield;
  objects: MapObject[];
  /** Lines drawn on the map; absent means none. Never read by a rule. */
  roads?: MapLine[];
  /** Tunnels under the ground (decision 137); absent means none. */
  tunnels?: Tunnel[];
  /** Trenches in it (decision 137, question 14); absent means none. */
  trenches?: Trench[];
}

/** The ground of a game built without one: flat, and empty. */
export const FLAT_GROUND: Terrain = { objects: [] };

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

/** Ground elevation at `p`, bilinearly interpolated; 0 m with no heightfield. */
export function groundHeight(terrain: Terrain, p: Point): number {
  const hf = terrain.heightfield;
  if (!hf) return 0;
  const ox = hf.origin?.x ?? 0;
  const oy = hf.origin?.y ?? 0;
  const gx = clamp((p.x - ox) / hf.spacing, 0, hf.columns - 1);
  const gy = clamp((p.y - oy) / hf.spacing, 0, hf.rows - 1);
  const c0 = Math.floor(gx);
  const r0 = Math.floor(gy);
  const c1 = Math.min(c0 + 1, hf.columns - 1);
  const r1 = Math.min(r0 + 1, hf.rows - 1);
  const fx = gx - c0;
  const fy = gy - r0;
  const h = (r: number, c: number) => hf.heights[r * hf.columns + c] ?? 0;
  return (
    (h(r0, c0) * (1 - fx) + h(r0, c1) * fx) * (1 - fy) +
    (h(r1, c0) * (1 - fx) + h(r1, c1) * fx) * fy
  );
}

/** The height of an object above the ground. */
export function objectHeight(o: MapObject): number {
  return o.height ?? OBJECT_HEIGHT_M[o.kind];
}

/** True when `p` is inside the object's footprint. */
export function footprintContains(f: Footprint, p: Point): boolean {
  return f.shape === "circle" ? distance(f.center, p) <= f.radius : pointInPolygon(p, f.points);
}

/** Distance from `p` to the footprint's edge; zero inside it. */
export function distanceToFootprint(f: Footprint, p: Point): number {
  return f.shape === "circle"
    ? Math.max(0, distance(f.center, p) - f.radius)
    : distanceToPolygon(p, f.points);
}

/**
 * The cover a force presents right now, as fire and sight both read it: full
 * cover counts as partial for a force that fired this turn, since firing from
 * a position exposes it — the document's own "-10% when firing while in
 * cover" (rules decision 7). One function, so a force cannot be exposed to a
 * shot while still crouching out of sight.
 */
export function effectiveCover(unit: Unit): CoverState {
  if (unit.cover === "full" && unit.firedThisTurn) return "partial";
  return unit.cover;
}

/**
 * How high a force's eyes — and its silhouette — sit above the ground where it
 * stands. A vehicle looks out from its hatches; a force in full cover keeps
 * its head down, and is that much harder to see over a rise (author,
 * 2026-09-06). The same figure serves both ends of a sight line, and it reads
 * {@link effectiveCover}: a force that stood up to fire is standing.
 */
export function eyeHeight(unit: Unit): number {
  if (unit.kind === "vehicle") return EYE_HEIGHT.vehicle;
  return effectiveCover(unit) === "full" ? EYE_HEIGHT.fullCover : EYE_HEIGHT.infantry;
}

const COVER_RANK: Record<CoverState, number> = { none: 0, partial: 1, full: 2 };

/** The better of two cover states. */
export function betterCover(a: CoverState, b: CoverState): CoverState {
  return COVER_RANK[a] >= COVER_RANK[b] ? a : b;
}

/**
 * The cover the ground offers a force standing at `p`: that of the best object
 * it is in or against, within {@link OBJECT_COVER_REACH_M}, or of a trench it
 * is in (decision 137, question 14 (c): `TRENCH.cover`, a position dug in).
 * Nothing in the open — what a force does about that is dig (rules decision 12).
 */
export function coverFromObjects(terrain: Terrain, p: Point): CoverState {
  let best: CoverState = trenchAt(terrain, p) ? TRENCH.cover : "none";
  for (const o of terrain.objects) {
    if (distanceToFootprint(o.footprint, p) <= OBJECT_COVER_REACH_M) {
      best = betterCover(best, OBJECT_COVER[o.kind]);
    }
  }
  return best;
}

/** How far `p` is from a trench's line, in metres. */
export function distanceToTrench(tr: Trench, p: Point): number {
  let best = Infinity;
  for (const leg of tr.legs) for (let k = 1; k < leg.points.length; k++) best = Math.min(best, distanceToSegment(p, leg.points[k - 1]!, leg.points[k]!));
  return best;
}

/** The point of a trench's line nearest `p`. */
export function nearestOnTrench(tr: Trench, p: Point): Point {
  let best: Point = tr.legs[0]!.points[0]!, bestD = Infinity;
  for (const leg of tr.legs) {
    for (let k = 1; k < leg.points.length; k++) {
      const a = leg.points[k - 1]!, b = leg.points[k]!;
      const q = lerpPoint(a, b, Math.max(0, Math.min(1, nearestParam(a, b, p))));
      const d = distance(q, p);
      if (d < bestD) { bestD = d; best = q; }
    }
  }
  return { ...best };
}

/**
 * The trench a force at `p` is in (decision 137, question 14 (c)): the first,
 * in the map's order, whose line is within its half-width and
 * `TRENCH.reachM` of the point.
 */
export function trenchAt(terrain: Terrain, p: Point): Trench | undefined {
  return terrain.trenches?.find((tr) => distanceToTrench(tr, p) <= TRENCH.reachM + Math.max(...tr.legs.map((l) => (l.widthM ?? TRENCH.widthM) / 2)));
}

/** The area a footprint covers, in square metres. */
export function footprintArea(f: Footprint): number {
  if (f.shape === "circle") return Math.PI * f.radius * f.radius;
  let twice = 0;
  for (let i = 0; i < f.points.length; i++) {
    const a = f.points[i]!;
    const b = f.points[(i + 1) % f.points.length]!;
    twice += a.x * b.y - b.x * a.y;
  }
  return Math.abs(twice) / 2;
}

/**
 * What `points` of damage leave of a building (rules decision 76): its
 * thresholds scale with its footprint against a reference house, so a large
 * building takes more to bring down.
 */
export function stateOfStructure(o: MapObject, points: number): StructureState {
  const scale = Math.max(STRUCTURE_MIN_SCALE, footprintArea(o.footprint) / STRUCTURE_REFERENCE_AREA_M2);
  if (points >= STRUCTURE_POINTS.rubble * scale) return "rubble";
  if (points >= STRUCTURE_POINTS.damaged * scale) return points > 0 ? "damaged" : "intact";
  return "intact";
}

/**
 * Whether a force at `p` has a roof over it: it is in or against a building,
 * the object whose full cover is a roof rather than a hole (rules decision
 * 31). The same reach as the cover it takes from the building.
 */
export function underRoof(terrain: Terrain, p: Point): boolean {
  return terrain.objects.some(
    (o) => o.kind === "building" && !o.damaged && distanceToFootprint(o.footprint, p) <= OBJECT_COVER_REACH_M,
  );
}

/**
 * Metres climbed along the straight line `from`→`to`: the sum of every rise
 * between one ground sample and the next, descents ignored. Zero on flat
 * ground.
 */
export function climbAlong(terrain: Terrain, from: Point, to: Point): number {
  if (!terrain.heightfield) return 0;
  const length = distance(from, to);
  if (length === 0) return 0;
  const steps = Math.max(1, Math.ceil(length / LOS_SAMPLE_STEP_M));
  let climb = 0;
  let previous = groundHeight(terrain, from);
  for (let i = 1; i <= steps; i++) {
    const z = groundHeight(terrain, lerpPoint(from, to, i / steps));
    if (z > previous) climb += z - previous;
    previous = z;
  }
  return climb;
}

/**
 * The steepest grade met along `from`→`to`, in degrees, up **or down** — a
 * vehicle refuses a 30° descent as it refuses a 30° climb. Zero on flat
 * ground.
 */
export function steepestGradeAlong(terrain: Terrain, from: Point, to: Point): number {
  if (!terrain.heightfield) return 0;
  const length = distance(from, to);
  if (length === 0) return 0;
  const steps = Math.max(1, Math.ceil(length / LOS_SAMPLE_STEP_M));
  const run = length / steps;
  let steepest = 0;
  let previous = groundHeight(terrain, from);
  for (let i = 1; i <= steps; i++) {
    const z = groundHeight(terrain, lerpPoint(from, to, i / steps));
    steepest = Math.max(steepest, Math.abs(z - previous) / run);
    previous = z;
  }
  return (Math.atan(steepest) * 180) / Math.PI;
}

/**
 * What a bound from `from` to `to` costs against a gait's budget, in metres
 * of flat going: the distance, plus `perMetre` for every metre climbed (the
 * game's `climbCostPerMetre`; {@link SLOPE.climbCostPerMetre} unless given).
 * On flat ground it is the distance, exactly.
 */
export function boundCost(terrain: Terrain, from: Point, to: Point, perMetre: number = SLOPE.climbCostPerMetre): number {
  return distance(from, to) + climbAlong(terrain, from, to) * perMetre;
}

/**
 * The furthest point along `from`→`towards` a force can reach for `budget`
 * metres of flat going — the destination itself when it is within reach.
 * Where the bound climbs nothing the answer is the plain step, computed
 * exactly, so a game on flat ground lands where it always landed; where it
 * climbs, the cost only grows along the line and a bisection finds the point.
 *
 * The invariant `moveUnit` relies on: the point returned costs no more than
 * `budget`, **measured over the bound itself**. The climb test is therefore
 * made on the step, not on the whole order line — the two are sampled at
 * different places, and a short line can catch a rise a long one stepped
 * over. The first cut tested the long line, and on the real map one order in
 * 260 threw out of the execution loop for a rise of a few millimetres.
 */
export function reachAlong(
  terrain: Terrain,
  from: Point,
  towards: Point,
  budget: number,
  perMetre: number = SLOPE.climbCostPerMetre,
): Point {
  if (budget <= 0) return { ...from };
  const step = stepTowards(from, towards, budget);
  if (climbAlong(terrain, from, step) === 0) return step;
  if (boundCost(terrain, from, towards, perMetre) <= budget) return { ...towards };
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (boundCost(terrain, from, lerpPoint(from, towards, mid), perMetre) <= budget) lo = mid;
    else hi = mid;
  }
  return lerpPoint(from, towards, lo);
}

/**
 * The ground a force can reach this turn, as a fan of points around it: on
 * each of `bearings` evenly spaced headings, how far `budget` metres of flat
 * going carries it over the ground there — the true shape of a bound, which
 * on flat ground is the circle it always was and uphill falls short of it. A
 * vehicle's fan also stops where the grade it will not take begins.
 *
 * Advisory: the map draws it so the player sees the cost before a move is
 * refused. `moveUnit` remains the judge of any particular bound.
 */
export function reachFan(
  terrain: Terrain,
  from: Point,
  budget: number,
  opts: { vehicle?: boolean; bearings?: number; climbCostPerMetre?: number } = {},
): Point[] {
  const n = opts.bearings ?? 72;
  const fan: Point[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    const towards = { x: from.x + budget * Math.cos(a), y: from.y + budget * Math.sin(a) };
    let p = reachAlong(terrain, from, towards, budget, opts.climbCostPerMetre);
    if (opts.vehicle && steepestGradeAlong(terrain, from, p) > SLOPE.vehicleMaxGradeDeg) {
      // Back off to the furthest point along the bound the grade allows.
      let lo = 0;
      let hi = 1;
      for (let k = 0; k < 20; k++) {
        const mid = (lo + hi) / 2;
        if (steepestGradeAlong(terrain, from, lerpPoint(from, p, mid)) <= SLOPE.vehicleMaxGradeDeg) lo = mid;
        else hi = mid;
      }
      p = lerpPoint(from, p, lo);
    }
    fan.push(p);
  }
  return fan;
}

/**
 * Whether the ground or anything on it stands between an eye `fromEye` metres
 * above `from` and a silhouette `toEye` metres above `to`. Binary, and
 * symmetric in its two ends.
 *
 * The ground is sampled every {@link LOS_SAMPLE_STEP_M} along the line and
 * blocks where it rises above it. Objects are tested exactly where the line
 * enters and leaves their footprint, so a thin wall cannot slip between two
 * samples. Where either end is **in or against** an object — inside its
 * footprint, or within {@link OBJECT_COVER_REACH_M} of it, the same reach that
 * gives the force its cover — that object's faces within
 * {@link OWN_OBJECT_SIGHT_M} of that end are ignored: a force looks out of its
 * building and over its wall, not at them. Without that, a squad lying behind
 * a chest-high wall on a forward slope was blinded by its own wall the moment
 * it looked downhill. Only the *near* faces, though: a force against the west
 * wall of a building is still hidden by its east wall from the east, and a
 * force inside it is seen only from the side it faces. A shared endpoint has
 * no line to obstruct.
 */
export function terrainBlocksSight(
  terrain: Terrain,
  from: Point,
  fromEye: number,
  to: Point,
  toEye: number,
): boolean {
  const length = distance(from, to);
  if (length === 0) return false;
  const zFrom = groundHeight(terrain, from) + fromEye;
  const zTo = groundHeight(terrain, to) + toEye;
  const lineHeight = (t: number) => zFrom + (zTo - zFrom) * t;

  if (terrain.heightfield) {
    const steps = Math.ceil(length / LOS_SAMPLE_STEP_M);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (groundHeight(terrain, lerpPoint(from, to, t)) > lineHeight(t)) return true;
    }
  }

  for (const o of terrain.objects) {
    const f = o.footprint;
    const crossings =
      f.shape === "circle"
        ? segmentCircleCrossings(from, to, f.center, f.radius)
        : segmentPolygonCrossings(from, to, f.points);
    if (crossings.length === 0) continue;
    // Test where the line enters and leaves, and the point of closest approach
    // for a disc it merely clips…
    const ts = [...crossings];
    if (f.shape === "circle") ts.push(nearestParam(from, to, f.center));
    // …except the faces of a force's own object, next to it.
    const ownAtFrom = distanceToFootprint(f, from) <= OBJECT_COVER_REACH_M;
    const ownAtTo = distanceToFootprint(f, to) <= OBJECT_COVER_REACH_M;
    for (const t of ts) {
      const p = lerpPoint(from, to, t);
      if (ownAtFrom && distance(p, from) <= OWN_OBJECT_SIGHT_M) continue;
      if (ownAtTo && distance(p, to) <= OWN_OBJECT_SIGHT_M) continue;
      if (groundHeight(terrain, p) + objectHeight(o) > lineHeight(t)) return true;
    }
  }
  return false;
}
