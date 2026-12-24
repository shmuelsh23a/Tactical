import { distance, type Echelon, type Point, type Unit } from "../engine/index.js";
import { ORDERED_UNIT, chainOf, superiorOf } from "./unitTree.js";

/**
 * The drawn axis of advance (rules decision 134, step 4; the author,
 * 2026-12-23): "the general area through which the bulk of a unit's combat
 * power must move" (FM 3-90 (2023) para A-48). Any unit down to a squad may
 * have one, and moves by it inside its superiors' ("as long as each company's
 * axis of advance remains within the bounds of the battalion's", para A-49);
 * a unit without one of its own moves by the nearest above it.
 *
 * Geometry and rules only: which force is on the move, and when, is the
 * drill's (`drill.ts`). Plain arithmetic, no rng.
 */

/** The largest enemy an axis lets a force go by outside it; more of the engine's echelons as the game goes up. */
export type BypassSize = Extract<Echelon, "team" | "squad">;
export const BYPASS_SIZES: readonly BypassSize[] = ["team", "squad"];

export interface AxisBounds {
  line: readonly Point[];
  halfWidth: number;
}

export interface Axis extends AxisBounds {
  /** Whose it is, as `unitTree.ts` names a unit. */
  unit: string;
  /** An enemy outside it up to this size is gone by, and a larger one attacked; absent: every enemy outside it is gone by. */
  bypassUpTo?: BypassSize;
  /** Its superiors' axes, which bound it as its own width does. */
  within: readonly AxisBounds[];
  /**
   * A direction of attack, not an axis (FM 3-90 para A-51): "a specific direction or assigned route a force uses and does not
   * deviate from when attacking", whose unit "is not normally allowed to bypass the enemy". No enemy is gone by, and the
   * route is left only for one within {@link AXIS_CLOSE_M}, on it or off it. Also set on an axis inside a direction of attack
   * (`orderTask`): its width is its own, its enemies taken as the direction's.
   */
  direct?: true;
}

/**
 * How wide a direction of attack's route is, in metres: no wider than its unit in formation, which is what makes it "a more
 * restrictive control measure than axis of advance" (FM 3-90 para A-51). The company's, a platoon's, a squad's (⚠️ ours).
 */
export const DIRECTION_WIDTH_M = { company: 150, platoon: 60, squad: 40 } as const;
export const directionWidthM = (unit: string = ORDERED_UNIT): number =>
  unit === ORDERED_UNIT ? DIRECTION_WIDTH_M.company : superiorOf(unit) === ORDERED_UNIT ? DIRECTION_WIDTH_M.platoon : DIRECTION_WIDTH_M.squad;

/** An axis is done with this near its tip, metres along it (ours). */
export const AXIS_END_M = 10;
/** On an axis, a force is closing on an enemy inside it or on the objective from this near: where the drill goes straight in (`COVERED.straightWithinM`). */
export const AXIS_CLOSE_M = 150;
/** And turns aside for an enemy too large to go by from this near: where the drill leaves an axis point for one (ours). */
export const AXIS_TURN_ASIDE_M = 250;
/** Enemies this near one another are one force, to weigh against the bypass size (⚠️ ours). */
export const ONE_FORCE_M = 50;
/** How far apart along a line its points are looked at (ours). */
const LOOK_M = 10;

/** The nearest place to `p` on the drawn stretch of `line`: metres along it from its tail, and metres off it. */
export function whereAlong(line: readonly Point[], p: Point): { s: number; off: number } {
  let best = { s: 0, off: line[0] ? distance(line[0], p) : Infinity };
  let before = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i]!;
    const b = line[i + 1]!;
    const len = distance(a, b);
    if (len === 0) continue;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (len * len)));
    const off = Math.hypot(p.x - (a.x + (b.x - a.x) * t), p.y - (a.y + (b.y - a.y) * t));
    if (off < best.off) best = { s: before + len * t, off };
    before += len;
  }
  return best;
}

export function lengthOf(line: readonly Point[]): number {
  let total = 0;
  for (let i = 0; i + 1 < line.length; i++) total += distance(line[i]!, line[i + 1]!);
  return total;
}

/** The point `s` metres along `line`, `left` metres to its left as drawn (negative: right). */
export function pointAlong(line: readonly Point[], s: number, left = 0): Point {
  let rest = Math.max(0, s);
  let at = { ...line[0]! };
  let n = { x: 0, y: 0 };
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i]!;
    const b = line[i + 1]!;
    const len = distance(a, b);
    if (len === 0) continue;
    const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
    // Left as `polyline.ts` has it: y runs down the map.
    n = { x: u.y, y: -u.x };
    const d = Math.min(rest, len);
    at = { x: a.x + u.x * d, y: a.y + u.y * d };
    if (rest <= len) break;
    rest -= len;
  }
  return { x: at.x + n.x * left, y: at.y + n.y * left };
}

const inBounds = (b: AxisBounds, p: Point): boolean => whereAlong(b.line, p).off <= b.halfWidth + 1e-6;

/** Whether `p` is on the axis: within its own width and its superiors'. */
export const insideAxis = (axis: Axis, p: Point): boolean => inBounds(axis, p) && axis.within.every((b) => inBounds(b, p));

/** Whether the straight way from `a` to `b` stays on the axis. */
export function clearOnAxis(axis: Axis, a: Point, b: Point): boolean {
  const n = Math.max(1, Math.ceil(distance(a, b) / LOOK_M));
  for (let i = 0; i <= n; i++) if (!insideAxis(axis, { x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n })) return false;
  return true;
}

/** The most places a drawn line is looked at in {@link lineWithin}: a file is untrusted input, and its line may be as long as it likes. */
const MOST_LOOKS = 400;

/** Whether a drawn line stays within `bounds` all the way. Its line, not its width: a wider arrow is cut to its superior's (ours). */
export function lineWithin(line: readonly Point[], bounds: AxisBounds): boolean {
  if (!line.every((p) => inBounds(bounds, p))) return false;
  const total = lengthOf(line);
  const n = Math.min(MOST_LOOKS, Math.ceil(total / LOOK_M));
  for (let i = 1; i < n; i++) if (!inBounds(bounds, pointAlong(line, (total * i) / n))) return false;
  return true;
}

/** The axes `id` moves by, its own unit's first and then each superior's; empty with none. */
export function axesOf(axes: readonly Axis[] | undefined, id: string): Axis[] {
  if (!axes?.length) return [];
  return chainOf(id).flatMap((k) => axes.filter((a) => a.unit === k));
}

/** The place `s` metres along the axis for a force `share` of the way out to its left (-1 to 1), drawn in to where the superiors' bounds have it. */
function placeOn(axis: Axis, s: number, share: number): Point {
  const room = Math.max(0, axis.halfWidth - Math.min(LOOK_M, axis.halfWidth / 4));
  for (const part of [1, 0.75, 0.5, 0.25]) {
    const p = pointAlong(axis.line, s, share * room * part);
    if (insideAxis(axis, p)) return p;
  }
  return pointAlong(axis.line, s);
}

/** Where a force goes next by its axes, and the axis it is on (undefined: still on its way onto one). */
export interface AxisStep {
  to: Point;
  on?: Axis;
}

/**
 * The next place for a force at `from` moving by `axes` (its own first, then
 * its superiors', {@link axesOf}), at most `step` metres on; undefined once
 * it is `upTo` metres along its own, or at its tip.
 *
 * Off its axis it goes to the nearest place on it — its tail, for a force
 * that has not passed the tail (the author, 2026-12-23) — and by its
 * superior's axis as far as that place, where its superior has one. On it, it
 * goes as far as it can straight without leaving it, so a bend is gone round.
 */
export function axisStep(axes: readonly Axis[], from: Point, shareOn: (axis: Axis) => number, step: number, upTo = Infinity): AxisStep | undefined {
  const axis = axes[0];
  if (!axis) return undefined;
  const end = Math.min(upTo, lengthOf(axis.line));
  const { s } = whereAlong(axis.line, from);
  if (s >= end - AXIS_END_M) return undefined;
  if (!insideAxis(axis, from)) {
    const join = placeOn(axis, s, shareOn(axis));
    const above = axes.slice(1);
    return (above[0] && axisStep(above, from, shareOn, step, whereAlong(above[0].line, join).s)) ?? { to: join };
  }
  const share = shareOn(axis);
  for (let on = Math.min(s + step, end); on > s + LOOK_M; on -= LOOK_M) {
    const to = placeOn(axis, on, share);
    if (clearOnAxis(axis, from, to)) return { to, on: axis };
  }
  return { to: placeOn(axis, Math.min(s + LOOK_M, end), share), on: axis };
}

/** A force's size in fire teams, two to a squad and three squads to a platoon; a command group or an observer is a team, whatever it commands. */
const TEAMS: Readonly<Record<Echelon, number>> = { team: 1, squad: 2, platoon: 6, company: 18, battalion: 54, brigade: 162 };
const teamsIn = (u: Unit): number => (u.kind === "command" ? 1 : TEAMS[u.echelon]);

/**
 * Which of the enemies a side knows of a force on `axis` goes by (FM 3-90
 * paras A-49 and 12-27; the author, 2026-12-23: the size is set on the axis):
 * those outside it and not on the objective, whose force — everyone within
 * {@link ONE_FORCE_M} of the next — is no larger than the axis lets by. On a
 * direction of attack, none (FM 3-90 para A-51).
 */
export function bypassedBy(axis: Axis, enemies: readonly Unit[], onObjective: (p: Point) => boolean): Set<string> {
  const out = new Set<string>();
  if (axis.direct) return out;
  const seen = new Set<string>();
  for (const first of enemies) {
    if (seen.has(first.id)) continue;
    const force = [first];
    seen.add(first.id);
    for (const u of force)
      for (const e of enemies)
        if (!seen.has(e.id) && distance(u.position, e.position) <= ONE_FORCE_M) {
          seen.add(e.id);
          force.push(e);
        }
    if (axis.bypassUpTo && force.reduce((t, u) => t + teamsIn(u), 0) > TEAMS[axis.bypassUpTo]) continue;
    for (const e of force) if (!insideAxis(axis, e.position) && !onObjective(e.position)) out.add(e.id);
  }
  return out;
}
