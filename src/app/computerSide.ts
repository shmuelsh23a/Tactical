import { ADJUSTMENT_RADIUS_M, CE_PER_SIGMA, DEPLOY_CLEAR_OF_ENEMY_M, EYE_HEIGHT, PREPARED_POSITION_REACH_M, RESUPPLY, bearingDegrees, distance, pointInPolygon, type AmmoCache, type Game, type Point, type Side, type Unit } from "../engine/index.js";
import { ScriptedCompany, platoonKey, type CompanyPlan, type CompanySnapshot } from "./company.js";
import { battlePositionSpots } from "./order.js";
import { centreOf, spotsInside } from "./polyline.js";
import { isDeadGround } from "./deadGround.js";
import {
  DrillState,
  REFERENCE_DRILL,
  designateBreachSquads,
  drillCombat,
  drillMovement,
  type DrillReport,
  type DrillStateSnapshot,
  type DrillTask,
  type LimitOfAdvance,
  type SectorsOfFire,
  type SquadDrill,
  phaseLineAlong,
} from "./drill.js";
import type { DefenceMeasures } from "./orderTask.js";
import { sideView } from "./hotseat.js";

/**
 * A side the computer plays: the defending company's fire plan and fire
 * calls, moved here from the headless runner (src/sim/scenarioBattle.ts) so
 * that the browser game and the harness play the same defender. Every choice
 * reads the side's own picture (`sideView`, its contacts) and the ground,
 * never where the enemy truly is.
 */

const MORTAR = "mortar";

const mean = (us: readonly Unit[]): Point => ({
  x: us.reduce((t, u) => t + u.position.x, 0) / us.length,
  y: us.reduce((t, u) => t + u.position.y, 0) / us.length,
});

/**
 * The tubes, lightest first: the mortars (rules decision 93 adds the 60 and
 * 120 mm to the 81 mm), then the guns — a side's only when allotted to it
 * (decision 95), as `tubesOf` reads them.
 */
const TUBE_ORDER = ["lightMortar", "mortar", "heavyMortar", "artillery"] as const;

/**
 * The tubes `side` fires (rules decisions 93 and 95): those it was allotted,
 * lightest first, the guns last; a side not on missions, the 81 mm as before.
 */
export function tubesOf(g: Game, side: Side): string[] {
  const allotted = g.fireSupport[side]?.map((a) => a.weapon);
  return TUBE_ORDER.filter((w) => (allotted ? allotted.includes(w) : w === MORTAR) && g.mayCall(side, w));
}

/**
 * How near its own squads a tube may be called (decision 63 S4: danger
 * close accepted), measured at the call: the mortars at {@link LIFT_AT_M};
 * the 155 mm at its risk-estimate distance for 0.1% incapacitation at a
 * third of its range, 300 m (TC 3-21.76, 2025, Table 3-3; decision 95),
 * **at landing** — two turns after the call, so two turns' walk (100 m) is
 * added at the call. ⚠️ The guns' choice of row ours.
 */
export function liftFor(weapon: string): number {
  return weapon === "artillery" ? ARTILLERY_LIFT_M + ARTILLERY_CLOSING_M : LIFT_AT_M;
}
export const ARTILLERY_LIFT_M = 300;

/**
 * Whether `side`'s own forces are clear of a round of `weapon` at `p`
 * (decisions 63 S4, 95): its moving squads beyond the tube's lift at the
 * call ({@link liftFor}); for the guns, every other force of it too —
 * scouts at their posts, command groups — beyond the 300 m it must have at
 * landing, since a force that stands still does not close.
 */
export function ownClearOf(g: Game, side: Side, squads: readonly Unit[], p: Point, weapon: string): boolean {
  if (!squads.every((u) => distance(u.position, p) > liftFor(weapon))) return false;
  if (weapon !== "artillery") return true;
  return g.units.filter((u) => u.side === side && !u.neutralized).every((u) => distance(u.position, p) > ARTILLERY_LIFT_M);
}
/** What the squads may close in the two turns the guns' rounds take to land: two turns' walk. */
const ARTILLERY_CLOSING_M = 100;

/**
 * How far out the attacker calls its priority target with a tube: the
 * mortars at {@link PRIORITY_CALL_M}; the guns, whose rounds land two turns
 * after the call, from 600 m (⚠️ ours: 400 m plus two turns' walk).
 */
export function priorityCallFor(weapon: string): number {
  return weapon === "artillery" ? 600 : PRIORITY_CALL_M;
}

/** Whether `side` may call `weapon` now: allowed, missions left, and none of it still adjusting. */
export function tubeFree(g: Game, side: Side, weapon: string): boolean {
  if (!g.mayCall(side, weapon)) return false;
  if ((g.fireMissionsLeft(side, weapon) ?? 1) <= 0) return false;
  return !g.fireMissions.some((m) => m.side === side && m.weapon === weapon && m.status === "adjusting");
}

/** Whether `side` may call any of its tubes now. */
export function mortarFree(g: Game, side: Side): boolean {
  return tubesOf(g, side).some((w) => tubeFree(g, side, w));
}

/**
 * Missions held back for the fires doctrine sets ammunition aside for
 * (rules decision 93; ⚠️ the counts are ours — doctrine says "a specific
 * amount of ammunition is always designated, prepared, and set aside", ATP
 * 3-21.10 D-24, and gives no amount): the defender's final protective fire
 * and its priority target, and the attacker's priority target.
 */
export const FIRE_RESERVE = { fpf: 3, defenderPriority: 2, attackerPriority: 4 } as const;
/** The attacker fires its priority target once its lead squad is this close to it (⚠️ ours). */
export const PRIORITY_CALL_M = 400;

/**
 * Missions of `weapon` that `side` has called on the point `at` itself — a
 * reserved target's own data, not a mark that happened to be near it: what a
 * reserve held for it has spent. Read off the game, so a saved battle resumes
 * with the same reserve.
 */
function firedAt(g: Game, side: Side, weapon: string, at: Point, within = 0.5): number {
  return g.fireMissions.filter((m) => m.side === side && m.weapon === weapon && distance(m.target, at) <= within).length;
}

/**
 * The attacker's reserve (decision 93): its heaviest tube, and the missions
 * of it still held for its priority target, the plan's first point.
 */
export function attackerReserve(g: Game, side: Side, planned: readonly Point[]): { tube?: string; held: number } {
  return priorityReserve(g, side, planned[0]);
}

/**
 * The reserve held for a priority target at `priority` (decision 93): on the
 * side's heaviest tube, {@link FIRE_RESERVE}'s missions less those fired on it.
 * No priority target, no reserve.
 */
export function priorityReserve(g: Game, side: Side, priority: Point | undefined): { tube?: string; held: number } {
  const tubes = tubesOf(g, side);
  const tube = tubes[tubes.length - 1];
  if (!tube || !priority) return { held: 0 };
  // Fired on the target where it was found, within reach of the point (drill audit, A8), counts against it too.
  return { tube, held: Math.max(0, FIRE_RESERVE.attackerPriority - firedAt(g, side, tube, priority, ADJUSTMENT_RADIUS_M)) };
}

/**
 * Where the priority target is fired: on the enemy the side has found within
 * reach of the point — fresh, and placed to within `aimWithin` if given —
 * else on the point itself. "Final adjustments to supporting fires are
 * necessary to reflect the actual versus the planned tactical situation"
 * (ATP 3-21.10 (2026), para 2-173; drill audit, A8). Within reach of a
 * registered point the tube is still on the mark, so nothing is lost in
 * accuracy by it.
 */
export function priorityAim(g: Game, side: Side, priority: Point, aimWithin?: number): Point {
  const view = sideView(g, side);
  const sure = (id: string) => aimWithin === undefined || (view.spreads.get(id) ?? 0) * CE_PER_SIGMA <= aimWithin;
  const fresh = (id: string) => (g.contactFor(side, id)?.lastSeenTurn ?? -Infinity) >= g.turn - 1;
  const found = view.units
    .filter((u) => u.side !== side && !u.neutralized && !u.surrendered && fresh(u.id) && sure(u.id))
    .filter((u) => distance(u.position, priority) <= ADJUSTMENT_RADIUS_M)
    .sort((a, b) => distance(a.position, priority) - distance(b.position, priority))[0];
  return found ? { ...found.position } : priority;
}

/** Whether `side` may lay a mortar screen: the 81 mm allotted with a mission to spare — beyond a reserve held on it. */
function smokeSpare(g: Game, side: Side, reserve: { tube?: string; held: number }): boolean {
  if (!g.mayCall(side, MORTAR)) return false;
  const left = g.fireMissionsLeft(side, MORTAR) ?? Infinity;
  return left > (reserve.tube === MORTAR ? reserve.held : 0);
}

/** The ids of the enemy forces that fired on any of `side`'s since last turn: the marks immediate suppression answers. */
export function firingOnUs(g: Game, side: Side): Set<string> {
  const ids = new Set<string>();
  for (const u of g.units) {
    if (u.side !== side) continue;
    for (const f of g.fireReceived(u.id, g.turn - 1)) if (f.firerId && f.kind !== "indirect") ids.add(f.firerId);
  }
  return ids;
}

/** Registered targets the defending company plans (decision 38 allows six a weapon). */
export const DEFENDER_TARGETS = 6;
/**
 * The same under doctrine (rules decision 93): "not more than three to five
 * targets" (ATP 3-21.10, 2026, note at D-20) — the first its final protective
 * fire, the second its priority target.
 */
export const DOCTRINAL_DEFENDER_TARGETS = 5;
/** Where it looks for them: this far in front of its positions (ours). */
const DEFENDER_PLAN_BAND_M = { near: 100, far: 400 } as const;
/** No two closer than this: each covers its 100 m on-the-mark radius (ours). */
const DEFENDER_TARGET_SPACING_M = 120;
/**
 * The plan in depth (decision 119, drill audit D6): one target far out on
 * ground the positions watch, "engaging the enemy at long-range by
 * supporting fires disrupts the momentum" (ATP 3-21.8 (2024), para 5-123),
 * within this band; and one just behind the positions, "behind positions"
 * (para B-17), to fire on a penetration and support the counterattack.
 * ⚠️ Ours: the band and the 50 m.
 */
export const DEFENDER_DEPTH_M = { longNear: 500, longFar: 800, behind: 50 } as const;
// The target behind fires on a penetration of the forward positions once its men are clear of it —
// the mortars' lift holds it off our own, so it prepares the counterattack rather than going in with it.

/**
 * The defending company's fire plan (a harness policy, ours; rules decision 38
 * lets it register six targets a weapon in planning). It covers with fire what
 * its squads cannot see: the dead ground 100–400 m in front of its positions,
 * toward where the attack comes from, the nearest its positions first — where
 * an assault forms up and closes; if there is too
 * little dead ground, points on the line itself fill the plan. It reads its own
 * positions, the ground and the direction of the attack (the brief's tasking,
 * taken as the attacker's start line) — never where the attacker is.
 */
export function planDefenderFires(
  g: Game,
  side: Side,
  attackFrom: Point,
  width: number,
  height: number,
  prefer: "deadGround" | "open" = "deadGround",
  count = DEFENDER_TARGETS,
  /** In depth (decision 119): the last two of `count` are a long-range target and one behind the positions. */
  depth = false,
  /** Forces not on the forward positions (the reserve): left out of where "behind the positions" is. */
  rear: readonly string[] = [],
  /**
   * The defence's order's engagement area (the author, 2026-12-24: "its
   * registered mortar targets go in the area instead of on the dead
   * ground"): every target inside it, dead ground first and the nearest the
   * positions first, so its final protective fire is the nearest; none in
   * depth. Absent: the band in front of the positions, as before.
   */
  within?: readonly Point[],
): Point[] {
  const own = g.units.filter((u) => u.side === side && u.kind === "infantry");
  if (!own.length || !g.terrain) return [];
  const centre = mean(own);
  const range = distance(centre, attackFrom);
  if (range === 0) return [];
  const ux = (attackFrom.x - centre.x) / range;
  const uy = (attackFrom.y - centre.y) / range;
  const query = { terrain: g.terrain, watchers: own.map((u) => u.position), watcherEye: EYE_HEIGHT.fullCover, reach: Infinity };
  const candidates: { at: Point; dead: boolean; along: number; off: number }[] = [];
  const far: { at: Point; along: number; off: number }[] = [];
  for (let x = 0; x <= width; x += 20) {
    for (let y = 0; y <= height; y += 20) {
      const dx = x - centre.x;
      const dy = y - centre.y;
      const along = dx * ux + dy * uy;
      const off = Math.abs(dx * uy - dy * ux);
      const at = { x, y };
      // In the engagement area wherever it is drawn, by how far from the positions.
      if (within) {
        if (pointInPolygon(at, within)) candidates.push({ at, dead: isDeadGround(query, at), along: Math.hypot(dx, dy), off });
        continue;
      }
      if (off > along) continue; // within 45° of the line of attack
      if (depth && along >= DEFENDER_DEPTH_M.longNear && along <= DEFENDER_DEPTH_M.longFar && !isDeadGround(query, at)) far.push({ at, along, off });
      if (along < DEFENDER_PLAN_BAND_M.near || along > DEFENDER_PLAN_BAND_M.far) continue;
      candidates.push({ at, dead: isDeadGround(query, at), along, off });
    }
  }
  // Dead ground first (or open ground, `prefer`), the nearest the positions
  // first — where an assault forms up and closes; then nearest the line of
  // attack; ties by position.
  const first = prefer === "open" ? -1 : 1;
  candidates.sort(
    (a, b) => first * (Number(b.dead) - Number(a.dead)) || a.along - b.along || a.off - b.off || a.at.y - b.at.y || a.at.x - b.at.x,
  );
  const chosen: Point[] = [];
  const near = depth && !within ? Math.max(2, count - 2) : count;
  for (const c of candidates) {
    if (chosen.length >= near) break;
    if (chosen.every((p) => distance(p, c.at) >= DEFENDER_TARGET_SPACING_M)) chosen.push(c.at);
  }
  if (depth && !within && count > near) {
    // The farthest watched ground in the band, nearest the line of attack; ties by position.
    const long = far
      .sort((a, b) => b.along - a.along || a.off - b.off || a.at.y - b.at.y || a.at.x - b.at.x)
      .find((c) => chosen.every((p) => distance(p, c.at) >= DEFENDER_TARGET_SPACING_M));
    if (long) chosen.push(long.at);
    // Just behind the forward positions (the reserve left out), on the line of attack.
    if (chosen.length < count) {
      const forward = own.filter((u) => !rear.includes(u.id));
      const front = forward.length ? mean(forward) : centre;
      const behind = { x: front.x - ux * DEFENDER_DEPTH_M.behind, y: front.y - uy * DEFENDER_DEPTH_M.behind };
      if (behind.x >= 0 && behind.y >= 0 && behind.x <= width && behind.y <= height) chosen.push(behind);
    }
  }
  return chosen;
}

/**
 * Where the computer defender's alternate positions go (decision 120, the
 * author, 2026-10-23): 50–100 m from the post to its flank or rear, never
 * forward, on ground with cover outside every building, from which the
 * force still sees the point `watch` metres in front of its post toward the
 * attack — "the alternate position covers the same area as the primary
 * position … slightly to the front, flank, or rear" (ATP 3-21.8 (2024),
 * para 5-22). ⚠️ Ours: the 50–100 m, the 200 m, and the 5 m it searches by.
 */
export const ALTERNATE_POSITION_M = { near: 50, far: 100, watch: 200, step: 5 } as const;

/**
 * Prepare an alternate position for each of `side`'s forward forces, in
 * planning (decision 120): every infantry force and machine-gun team but
 * its reserves (`rear`) and any force in a building (it leaves only by
 * order, decision 106), at the nearest point that meets
 * {@link ALTERNATE_POSITION_M}; none where there is no such point. Only for
 * a drill that moves to one (`displace.alternateOnly`). Returns them, by force.
 */
export function prepareAlternatePositions(
  g: Game,
  side: Side,
  attackFrom: Point,
  drill: SquadDrill,
  rear: readonly string[] = [],
  extent?: { width: number; height: number },
): Map<string, Point> {
  const out = new Map<string, Point>();
  if (!drill.displace?.alternateOnly || !g.terrain) return out;
  const houses = g.terrain.objects.filter((o) => o.kind === "building" && o.footprint.shape === "polygon");
  const inHouse = (p: Point) => houses.some((o) => o.footprint.shape === "polygon" && pointInPolygon(p, o.footprint.points));
  const own = g.units.filter((o) => o.side === side && !o.neutralized);
  for (const u of g.units) {
    // Forward squads and guns: not the reserve, not a force in a house, not an observation post or a scout.
    if (u.side !== side || u.kind !== "infantry" || rear.includes(u.id) || inHouse(u.position) || u.observationPost || u.scouting) continue;
    if (g.alternatePositionFor(u.id)) continue; // one already: a player's, or a plan made before
    const d = distance(u.position, attackFrom);
    if (d === 0) continue;
    const ux = (attackFrom.x - u.position.x) / d, uy = (attackFrom.y - u.position.y) / d;
    const watch = { x: u.position.x + ux * ALTERNATE_POSITION_M.watch, y: u.position.y + uy * ALTERNATE_POSITION_M.watch };
    // Ring by ring outward, every few metres of arc, so no stand of cover is stepped over; on a ring,
    // the rearmost first, then by bearing. The eye is a man's in full cover, the strictest: a point
    // passed sees as well or better once it is occupied.
    let best: Point | undefined;
    for (let r = ALTERNATE_POSITION_M.near; r <= ALTERNATE_POSITION_M.far && !best; r += ALTERNATE_POSITION_M.step) {
      const n = Math.ceil((2 * Math.PI * r) / ALTERNATE_POSITION_M.step);
      let bestAlong = Infinity;
      for (let k = 0; k < n; k++) {
        const a = (2 * Math.PI * k) / n;
        const q = { x: u.position.x + r * Math.cos(a), y: u.position.y + r * Math.sin(a) };
        const along = (q.x - u.position.x) * ux + (q.y - u.position.y) * uy;
        if (along > 0 || along >= bestAlong) continue; // never forward; the rearmost on the ring
        if (extent && (q.x < 0 || q.y < 0 || q.x > extent.width || q.y > extent.height)) continue;
        if (inHouse(q) || g.groundCoverAt(q) === "none") continue;
        // Its prepared cover reaches any force of the side within its reach (preparedCoverAt): not beside another.
        if (own.some((o) => o.id !== u.id && distance(o.position, q) <= PREPARED_POSITION_REACH_M)) continue;
        if (isDeadGround({ terrain: g.terrain, watchers: [q], watcherEye: EYE_HEIGHT.fullCover, reach: Infinity }, watch)) continue;
        best = q;
        bestAlong = along;
      }
    }
    if (!best) continue;
    g.prepareAlternatePosition(u.id, best);
    out.set(u.id, best);
  }
  return out;
}

/**
 * How the defence's order sets a platoon in its battle position (the author,
 * 2026-12-24: "starts in it, dug in"). ⚠️ Ours, all of it: the forces keep
 * {@link BATTLE_POSITION.gaps} metres apart, the first the outline has room
 * for — doctrine gives no figure, only mutual support by "weapon ranges and
 * terrain" (ATP 3-21.8 (2024) para 3-90), and the scenario's own positions
 * are 100–112 m apart — else any spot; the ground they watch is sampled every
 * {@link BATTLE_POSITION.watchStep} metres, and with no engagement area drawn
 * it is the fan {@link BATTLE_POSITION.fan} toward where the enemy comes from.
 */
export const BATTLE_POSITION = { gaps: [80, 40, 15], nearlyBest: 0.8, backBand: 20, watchStep: 40, fan: { near: 100, far: 400, step: 50, spreadDeg: 30 } } as const;

/** Where in `area` a force may be set: `battlePositionSpots`, on the map. */
function roomIn(area: readonly Point[], enemy: readonly Point[], extent?: { width: number; height: number }): Point[] {
  return battlePositionSpots(area, enemy).filter((q) => !extent || (q.x >= 0 && q.y >= 0 && q.x <= extent.width && q.y <= extent.height));
}

/**
 * The platoons of `positions` that {@link deployBattlePositions} leaves where
 * they stand, for want of ground in their outline clear of the enemy: told to
 * their side when the order is given, since the player drew them knowing only
 * the direction the enemy comes from (the author, 2026-12-25).
 */
export function battlePositionsWithoutRoom(
  g: Game,
  side: Side,
  positions: Readonly<Record<string, readonly Point[]>>,
  extent?: { width: number; height: number },
): string[] {
  const enemy = g.units.filter((u) => u.side !== side).map((u) => u.position);
  return Object.keys(positions)
    .sort()
    .filter((key) => !roomIn(positions[key]!, enemy, extent).length);
}

/**
 * The defence's order's battle positions, set before the battle (the author,
 * 2026-12-24): each platoon given one is moved into it, dug in as the
 * scenario prepared it (`Game.deployInPosition`), its parapets facing its
 * engagement area — else where the enemy comes from. Inside the outline, out
 * of houses and `DEPLOY_CLEAR_OF_ENEMY_M` clear of the enemy, its
 * machine guns are placed first, then its squads — each on the spot that sees
 * most of the engagement area within its weapon's reach ("position
 * subordinate forces and weapons systems", the fourth step of ATP 3-21.10
 * (2026) para 3-61), the nearest its own post among the best — then its
 * reserves, and last its command group, on the spots furthest back along the
 * line of the attack, the nearest its own post among them. Returns
 * where each force was set; a platoon whose outline has no room is left
 * where it stands ({@link battlePositionsWithoutRoom}; the headless order's
 * check refuses it first, `battlePositionForward`).
 */
export function deployBattlePositions(
  g: Game,
  side: Side,
  positions: Readonly<Record<string, readonly Point[]>>,
  attackFrom: Point,
  drill: SquadDrill,
  opts: { engagementArea?: readonly Point[]; reserves?: readonly string[]; extent?: { width: number; height: number } } = {},
): Map<string, Point> {
  const out = new Map<string, Point>();
  if (!g.terrain) return out;
  const terrain = g.terrain;
  const houses = terrain.objects.filter((o) => o.kind === "building" && o.footprint.shape === "polygon");
  const inHouse = (p: Point) => houses.some((o) => o.footprint.shape === "polygon" && pointInPolygon(p, o.footprint.points));
  const enemy = g.units.filter((u) => u.side !== side).map((u) => u.position);
  const reserves = new Set(opts.reserves ?? []);
  const ea = opts.engagementArea;
  for (const key of Object.keys(positions).sort()) {
    const area = positions[key]!;
    const inside = roomIn(area, enemy, opts.extent);
    const open = inside.filter((q) => !inHouse(q));
    const spots = open.length ? open : inside;
    if (!spots.length) continue;
    const centre = centreOf(spots);
    const watch = ea ? spotsInside(ea, BATTLE_POSITION.watchStep, 0) : fanToward(centre, attackFrom);
    const facing = ea ? centreOf(ea) : attackFrom;
    // What each spot sees of the watched ground, by range: worked out once, read for every force.
    const seen = new Map<Point, number[]>();
    const sightFrom = (q: Point) => {
      let d = seen.get(q);
      if (!d) seen.set(q, (d = watch.filter((t) => !isDeadGround({ terrain, watchers: [q], watcherEye: EYE_HEIGHT.fullCover, reach: Infinity }, t)).map((t) => distance(q, t))));
      return d;
    };
    const forces = g.units.filter((u) => u.side === side && platoonKey(u.id) === key && u.kind !== "vehicle" && !u.neutralized);
    const rank = (u: Unit) => (u.kind === "command" ? 3 : reserves.has(u.id) ? 2 : u.mediumMg ? 0 : 1);
    const ordered = [...forces].sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id));
    // A force whose prepared post is already inside the outline keeps it: the platoon occupies the positions it prepared.
    const stays = new Set(ordered.filter((u) => pointInPolygon(u.position, area) && enemy.every((e) => distance(e, u.position) >= DEPLOY_CLEAR_OF_ENEMY_M)).map((u) => u.id));
    const taken: Point[] = ordered.filter((u) => stays.has(u.id)).map((u) => ({ ...u.position }));
    // How far back a spot is: along the line from the enemy through the position, so the rear is behind it, not a far corner.
    const toward = { x: attackFrom.x - centre.x, y: attackFrom.y - centre.y };
    const len = Math.hypot(toward.x, toward.y) || 1;
    // By the spot grid's step, so a slant in the line does not throw the rear into a corner.
    const back = (q: Point) => Math.round(-((q.x - centre.x) * toward.x + (q.y - centre.y) * toward.y) / len / BATTLE_POSITION.backBand);
    for (const u of ordered) {
      if (stays.has(u.id)) continue;
      const free = (gap: number) => spots.filter((q) => taken.every((t) => distance(t, q) >= gap));
      const room = [...BATTLE_POSITION.gaps.map(free), spots].find((l) => l.length)!;
      const tie = (a: Point, b: Point) => distance(a, u.position) - distance(b, u.position) || a.y - b.y || a.x - b.x;
      let at: Point;
      if (rank(u) >= 2) at = [...room].sort((a, b) => back(b) - back(a) || tie(a, b))[0]!;
      else {
        const reach = u.mediumMg && drill.machineGuns ? Math.max(drill.attackFireRange, drill.machineGuns.range) : drill.attackFireRange;
        const sees = (q: Point) => sightFrom(q).filter((d) => d <= reach).length;
        const best = Math.max(...room.map(sees));
        at = room.filter((q) => sees(q) >= BATTLE_POSITION.nearlyBest * best).sort(tie)[0]!;
      }
      taken.push(at);
      g.deployInPosition(u.id, at, bearingDegrees(at, facing));
      out.set(u.id, at);
    }
  }
  return out;
}

/** The ground a battle position watches with no engagement area drawn: a fan toward the enemy (`BATTLE_POSITION.fan`). */
function fanToward(from: Point, toward: Point): Point[] {
  const { near, far, step, spreadDeg } = BATTLE_POSITION.fan;
  const base = Math.atan2(toward.y - from.y, toward.x - from.x);
  const out: Point[] = [];
  for (const deg of [-spreadDeg, 0, spreadDeg])
    for (let r = near; r <= far; r += step) {
      const a = base + (deg * Math.PI) / 180;
      out.push({ x: from.x + r * Math.cos(a), y: from.y + r * Math.sin(a) });
    }
  return out;
}

/**
 * An attacker's ammunition caches in mission planning (rules decision 127):
 * one a platoon, where its squads stand at the start (⚠️ ours: the computer
 * names no bearers, and its squads go back to no cache; they refill only
 * where they are). A defender's need no placing: the engine stocks its
 * positions as planning ends. Returns the caches.
 */
export function placeCaches(g: Game, side: Side): AmmoCache[] {
  if (!g.ammunition || !g.attackers.includes(side)) return [];
  const out: AmmoCache[] = [];
  const squads = g.units.filter((u) => u.side === side && u.kind === "infantry" && u.echelon === "squad" && !u.neutralized);
  const allowed = Math.max(1, Math.ceil(squads.length / 3)) - g.cachesOf(side).length;
  for (let k = 0; k < allowed && k * 3 < squads.length; k++) {
    const group = squads.slice(k * 3, k * 3 + 3);
    const at = { x: group.reduce((t, u) => t + u.position.x, 0) / group.length, y: group.reduce((t, u) => t + u.position.y, 0) / group.length };
    if (g.units.some((u) => u.side === side && distance(u.position, at) <= RESUPPLY.placeWithinM)) out.push(g.placeCache(side, at));
  }
  return out;
}

/** What the defender's fire went on: its FPF, its priority target, a planned target, a mark firing on it, or (before decision 93) the nearest. */
export type DefenderCall = "fpf" | "priority" | "plan" | "cover" | "suppress" | "nearest";

/**
 * How near an enemy must be to a force of ours breaking contact or
 * counterattacking for the mortars to fire on him to cover it: small arms'
 * reach, the enemy who can shoot at it on the move. ⚠️ Ours.
 */
export const COVER_MOVE_M = 400;

/**
 * The defender's fire. Under doctrine (rules decision 93; the author,
 * 2026-10-12): its registered targets are its plan — the first its final
 * protective fire, the second its priority target, each with missions of its
 * lightest tube held back for it ({@link FIRE_RESERVE}) — and it fires, for
 * effect, on a mark it saw this turn or last within the on-the-mark radius
 * of its FPF (on the FPF, "until … ammunition is exhausted", ATP 3-21.10
 * D-25), of its priority target, or of a planned target; and otherwise only
 * on a mark firing on its forces (immediate suppression, TC 3-22.91 4-11).
 * Nothing else: no mission on a sighting off its plan.
 *
 * `legacy`, every table before decision 93: the nearest planned target with
 * a fresh mark on it, else the nearest attacker it knows of, until the
 * missions are gone.
 */
export function callDefenderFire(
  g: Game,
  side: Side,
  registered: readonly Point[] = [],
  legacy = false,
  moving: readonly Point[] = [],
  /** How many of `registered`, from the first, are its final protective fire and priority target (`planRoles`). */
  roles = planRoles(registered),
): DefenderCall | undefined {
  if (!mortarFree(g, side)) return undefined;
  if (!legacy) return callDoctrinalDefenderFire(g, side, registered, moving, roles);
  const tube = tubesOf(g, side).find((w) => tubeFree(g, side, w))!;
  const view = sideView(g, side);
  const own = view.units.filter((u) => u.side === side && u.kind !== "command" && !u.neutralized);
  const foes = view.units.filter((u) => u.side !== side && !u.neutralized && !u.surrendered);
  const fresh = (id: string) => (g.contactFor(side, id)?.lastSeenTurn ?? -Infinity) >= g.turn - 1;
  const nearestOwn = (p: Point) => Math.min(...own.map((u) => distance(u.position, p)));
  const onPlan = foes
    .filter((f) => fresh(f.id) && registered.some((r) => distance(r, f.position) <= ADJUSTMENT_RADIUS_M))
    .sort((a, b) => nearestOwn(a.position) - nearestOwn(b.position))[0];
  if (onPlan && own.length) {
    g.callForFire(side, tube, onPlan.position, { method: "effect" });
    return "plan";
  }
  let best: Point | undefined;
  let bd = Infinity;
  for (const f of foes) {
    for (const u of own) {
      const d = distance(f.position, u.position);
      if (d < bd) {
        bd = d;
        best = f.position;
      }
    }
  }
  if (!best) return undefined;
  g.callForFire(side, tube, best, { method: "effect" });
  return "nearest";
}

function callDoctrinalDefenderFire(g: Game, side: Side, registered: readonly Point[], moving: readonly Point[], roles: number): DefenderCall | undefined {
  const tubes = tubesOf(g, side);
  // The roles are the plan's alone: a point the player drew is a planned target, held off our own men, wherever it stands in the list.
  const fpf = roles >= 1 ? registered[0] : undefined;
  const priority = roles >= 2 ? registered[1] : undefined;
  const planned = registered.slice(Math.min(roles, 2));
  // The reserves are held on its lightest tube: the company's own section.
  const reserveTube = tubes[0];
  const held = (w: string): number =>
    w !== reserveTube
      ? 0
      : (fpf ? Math.max(0, FIRE_RESERVE.fpf - firedAt(g, side, w, fpf)) : 0) +
        (priority ? Math.max(0, FIRE_RESERVE.defenderPriority - firedAt(g, side, w, priority)) : 0);
  const free = tubes.filter((w) => tubeFree(g, side, w));
  const spare = free.filter((w) => (g.fireMissionsLeft(side, w) ?? Infinity) > held(w));
  const view = sideView(g, side);
  const own = view.units.filter((u) => u.side === side && u.kind !== "command" && !u.neutralized);
  const fresh = (id: string) => (g.contactFor(side, id)?.lastSeenTurn ?? -Infinity) >= g.turn - 1;
  const foes = view.units.filter((u) => u.side !== side && !u.neutralized && !u.surrendered && fresh(u.id));
  if (!foes.length || !own.length) return undefined;
  const on = (p: Point) => foes.some((f) => distance(f.position, p) <= ADJUSTMENT_RADIUS_M);
  const nearestOwn = (p: Point) => Math.min(...own.map((u) => distance(u.position, p)));
  // The FPF on the assault reaching it, from any tube, until the rounds run out.
  if (fpf && on(fpf) && free.length) {
    g.callForFire(side, free.includes(reserveTube!) ? reserveTube! : free[0]!, fpf, { method: "effect" });
    return "fpf";
  }
  if (priority && on(priority)) {
    const tube = reserveTube && free.includes(reserveTube) && firedAt(g, side, reserveTube, priority) < FIRE_RESERVE.defenderPriority ? reserveTube : spare[0];
    if (tube) {
      g.callForFire(side, tube, priority, { method: "effect" });
      return "priority";
    }
  }
  const tube = spare[0];
  if (!tube) return undefined;
  // Our own forces breaking contact or counterattacking: fire on the enemy
  // who can shoot at them, the nearest to them first — fires "disrupt the
  // enemy to enable friendly forces to displace or counterattack" (ATP 3-21.8
  // (2024), para 5-72; drill audit, D3). Clear of our own, as every mission.
  const nearestMoving = (p: Point) => Math.min(...moving.map((m) => distance(m, p)));
  const threat = moving.length
    ? foes
        .filter((f) => nearestMoving(f.position) <= COVER_MOVE_M && nearestOwn(f.position) > LIFT_AT_M)
        .sort((a, b) => nearestMoving(a.position) - nearestMoving(b.position))[0]
    : undefined;
  if (threat) {
    g.callForFire(side, tube, threat.position, { method: "effect" });
    return "cover";
  }
  // Clear of its own forces, as every mission (decision 119: the target behind its positions is
  // fired on only once its men are out of the way).
  const onPlan = foes
    .filter((f) => planned.some((r) => distance(r, f.position) <= ADJUSTMENT_RADIUS_M) && nearestOwn(f.position) > LIFT_AT_M)
    .sort((a, b) => nearestOwn(a.position) - nearestOwn(b.position))[0];
  if (onPlan) {
    g.callForFire(side, tube, onPlan.position, { method: "effect" });
    return "plan";
  }
  const firing = firingOnUs(g, side);
  const shooter = foes.filter((f) => firing.has(f.id)).sort((a, b) => nearestOwn(a.position) - nearestOwn(b.position))[0];
  if (shooter) {
    g.callForFire(side, tube, shooter.position, { method: "effect" });
    return "suppress";
  }
  return undefined;
}


/**
 * The computer holding a position in the browser game: the harness's
 * defender, one phase at a time. It plans its mortars on the dead ground in
 * front of it before the battle, calls them on what it has seen, and its
 * squads fight by the drill — holding fire to the drill's range, covering
 * when idle, and the reserve retaking a lost position (decision 60). The
 * direction of the attack is where the enemy started, the brief's tasking,
 * as the harness reads it — under the player's defence's order, the edge the
 * brief names (`ground.approach`), the only direction the player was given;
 * nothing after that is read off the truth.
 */
export class ComputerDefender {
  private readonly task: DrillTask;
  private state = new DrillState();
  private targets: Point[] = [];
  /** How many of {@link targets}, from the first, its plan made its final protective fire and priority target. */
  private roles = 0;

  constructor(
    g: Game,
    readonly side: Side,
    private readonly ground: {
      mapWidth: number;
      mapHeight: number;
      reserves?: readonly string[];
      /** Where the brief says the attack comes from (`briefedApproach`): the direction the defence's order is carried out toward. */
      approach?: Point;
    },
    private readonly drill: SquadDrill = REFERENCE_DRILL,
    /** The defence's order, the player's (the author, 2026-12-24): carried out as {@link plan} says. Absent: the computer's own defence. */
    private readonly measures?: DefenceMeasures,
  ) {
    const enemy = g.units.filter((u) => u.side !== side && u.kind !== "command");
    // Under the player's order, the brief's direction where it gives one: the player planned on nothing else.
    const startLine = measures && ground.approach ? { ...ground.approach } : enemy.length ? mean(enemy) : mean(g.units.filter((u) => u.side === side));
    this.task = { side, attacking: false, objective: startLine, reserves: new Set(ground.reserves ?? []), extent: { width: ground.mapWidth, height: ground.mapHeight } };
  }

  /**
   * What the computer carries from turn to turn, as plain data, so a saved
   * battle resumes with the same defender: where it took the attack to come
   * from (read once, from the start line — never again from the enemy), its
   * registered targets and the drill's memory.
   */
  snapshot(): ComputerSnapshot {
    return {
      side: this.side,
      objective: { ...this.task.objective },
      reserves: [...(this.task.reserves ?? [])],
      targets: this.targets.map((t) => ({ ...t })),
      ...(this.roles !== planRoles(this.targets) ? { roles: this.roles } : {}),
      drill: this.state.snapshot(),
      ...(this.task.engagementArea ? { engagementArea: this.task.engagementArea.map((p) => ({ ...p })) } : {}),
      ...(this.task.openFireLine ? { openFireLine: structuredClone(this.task.openFireLine) } : {}),
      ...(this.task.sectors?.areas ? { sectors: structuredClone(this.task.sectors.areas) as Record<string, Point[]> } : {}),
    };
  }

  /** The defender a saved battle left, on the game replayed from its recording. */
  static restore(g: Game, snap: ComputerSnapshot, ground: { mapWidth: number; mapHeight: number }, drill: SquadDrill = REFERENCE_DRILL): ComputerDefender {
    const ai = new ComputerDefender(g, snap.side, { ...ground, reserves: snap.reserves }, drill);
    ai.task.objective = { ...snap.objective };
    ai.targets = snap.targets.map((t) => ({ ...t }));
    ai.roles = snap.roles ?? planRoles(ai.targets);
    ai.state = DrillState.restore(snap.drill);
    if (snap.engagementArea) ai.task.engagementArea = snap.engagementArea.map((p) => ({ ...p }));
    if (snap.openFireLine) ai.task.openFireLine = structuredClone(snap.openFireLine);
    if (snap.sectors) ai.task.sectors = defenceSectors(ai.task.objective, snap.sectors);
    return ai;
  }

  /**
   * Mission planning (decision 38): its mortar targets, registered; returns
   * them. With the defence's order (the author, 2026-12-24), first its
   * platoons are set in their battle positions (`deployBattlePositions`), its
   * mortar targets go in its engagement area, and its fire is held until the
   * enemy is in the area or across its trigger line (`DrillTask.engagementArea`).
   */
  plan(g: Game): readonly Point[] {
    if (this.measures) setDefence(g, this.task, this.measures, this.drill);
    // Its alternate positions, where its drill moves to them (decision 120).
    prepareAlternatePositions(g, this.side, this.task.objective, this.drill, [...(this.task.reserves ?? [])], this.task.extent);
    const tubes = tubesOf(g, this.side);
    if (!tubes.length) return [];
    const plan = planDefenderFires(
      g,
      this.side,
      this.task.objective,
      this.ground.mapWidth,
      this.ground.mapHeight,
      "deadGround",
      DOCTRINAL_DEFENDER_TARGETS,
      !!this.drill.fireInDepth,
      [...(this.task.reserves ?? [])],
      this.task.engagementArea,
    );
    this.roles = planRoles(plan);
    this.targets = withTargetReferencePoints(plan, this.measures?.targetReferencePoints, DOCTRINAL_DEFENDER_TARGETS);
    for (const w of tubes) for (const t of this.targets) g.registerTarget(this.side, w, t);
    return this.targets;
  }

  /** The targeting phase: a mortar mission, if it has one to call (doctrine's, decision 93). */
  targeting(g: Game): DefenderCall | undefined {
    return callDefenderFire(g, this.side, this.targets, false, this.state.movingUnderFire(g, this.side), this.roles);
  }

  movement(g: Game, report?: DrillReport): void {
    drillMovement(g, this.task, this.drill, this.state, report);
  }

  combat(g: Game, report?: DrillReport): void {
    drillCombat(g, this.task, this.drill, this.state, report);
  }
}

/**
 * The defence's order carried out before the battle (the author, 2026-12-24),
 * by the browser's defender and the harness alike: its platoons set in their
 * battle positions (`deployBattlePositions`), and `task` given its engagement
 * area and trigger line, the line's far side the enemy's as the positions
 * stand once set, and its platoons' drawn sectors of fire (2026-12-25), read
 * by the drill as the attack's are (`sectorOf`). `task.objective` is where
 * the attack comes from.
 */
export function setDefence(g: Game, task: DrillTask, measures: DefenceMeasures, drill: SquadDrill): void {
  const extent = task.extent;
  deployBattlePositions(g, task.side, measures.battlePositions, task.objective, drill, {
    reserves: [...(task.reserves ?? [])],
    ...(measures.engagementArea ? { engagementArea: measures.engagementArea } : {}),
    ...(extent ? { extent } : {}),
  });
  if (measures.engagementArea) task.engagementArea = measures.engagementArea.map((p) => ({ ...p }));
  const own = g.units.filter((u) => u.side === task.side && u.kind !== "command");
  if (measures.openFireLine && own.length) task.openFireLine = phaseLineAlong(measures.openFireLine, task.objective, mean(own));
  if (measures.sectors && Object.keys(measures.sectors).length) task.sectors = defenceSectors(task.objective, measures.sectors);
}

/** The defence's drawn sectors as the drill reads them: outlines only, no halves (`SectorsOfFire.areas`). */
function defenceSectors(attackFrom: Point, areas: Readonly<Record<string, readonly Point[]>>): SectorsOfFire {
  return { objective: { ...attackFrom }, west: { x: -1, y: 0 }, byPlatoon: {}, areas: Object.fromEntries(Object.entries(areas).map(([k, a]) => [k, a.map((p) => ({ ...p }))])) };
}

/**
 * The defender's targets with the order's target reference points (the
 * author, 2026-12-25): its final protective fire and priority target first,
 * as its plan chose them, then the points drawn, in the order drawn, then the
 * plan's own — no more than the plan had room for (`count`; "not more than
 * three to five targets", ATP 3-21.10 (2026) note at D-20). Without points,
 * the plan as it was.
 */
export function withTargetReferencePoints(plan: readonly Point[], trps: readonly Point[] | undefined, count: number): Point[] {
  // The plan's final protective fire and priority target keep their places: the points go after them, never into them (`planRoles`).
  if (!trps?.length) return [...plan];
  return [...plan.slice(0, 2), ...trps, ...plan.slice(2)].slice(0, count).map((p) => ({ ...p }));
}

/**
 * How many of a defender plan's targets, from the first, are its final
 * protective fire and its priority target: the first two, or as many as it
 * found. Fixed when the plan is made, so a drawn point that follows a plan
 * of fewer is never one of them (`withTargetReferencePoints`).
 */
export function planRoles(plan: readonly Point[]): number {
  return Math.min(2, plan.length);
}

/** {@link ComputerDefender} as plain data, for a saved battle. */
export interface ComputerSnapshot {
  side: Side;
  objective: Point;
  reserves: string[];
  targets: Point[];
  /** How many of `targets` are its final protective fire and priority target, where that is not the first two of them (`planRoles`). */
  roles?: number;
  drill: DrillStateSnapshot;
  /** The defence's order's engagement area and trigger line, as its drill reads them; absent without one. */
  engagementArea?: Point[];
  openFireLine?: LimitOfAdvance;
  /** The defence's order's sectors of fire, each platoon's outline (2026-12-25); absent without one. */
  sectors?: Record<string, Point[]>;
}

/**
 * The scripted company keeps its guns on a mark until its own squads are
 * this close to it, then lifts them (decision 63, S4; ours). A pinned
 * defender is free three turns after the fire stops, so the fire has to
 * stay on until the assault is nearly there.
 */
export const LIFT_AT_M = 100;
/** The scripted company screens its crossing from this far out (ours; decision 63's pinned defender sees little inside it anyway). */
const SCREEN_FROM_M = 450;

/**
 * The attacking commander's fire and plan (the scripted stand-in for Jev):
 * where it thinks the enemy is, and when its guns fire.
 */
export interface FirePlanChoices {
  /**
   * How far off the plan puts the defence: that share of the range from the
   * start line, one standard deviation (rules decision 51). 0.2 is an eye's.
   */
  planningError: number;
  /** Register the plan's three points for the mortars in planning (decision 38). */
  register: boolean;
  /**
   * Fire only on what the side has seen, never on the plan (decision 52);
   * and, with `aimWithin`, only on a mark the side is that sure of, in metres
   * of the ring the map draws (decision 54).
   */
  waitForContact: boolean;
  aimWithin?: number;
  /**
   * Which mark the guns take first when the scouts have found several: the
   * squads that hold the position, the command groups that direct it (rules
   * decision 55 gives losing one its effect), or whichever is nearest the
   * objective (the default, and every table before 2026-09-29).
   */
  targetFirst?: "squads" | "command" | "nearest";
  /**
   * Smoke (a harness policy, ours): once the company goes and its lead squads
   * are crossing — {@link SCREEN_FROM_M} to {@link LIFT_AT_M} from the
   * objective — it keeps a mortar screen on the enemy marks nearest its squads
   * (else on its plan's points), up to this many smoke missions, each one of
   * its fire missions (decision 56). Absent or 0: no smoke.
   */
  smokeMissions?: number;
  /**
   * Fires on the plan (a harness policy, ours): once the company goes, with no
   * mark it is sure of, it fires on its registered plan points in turn — on
   * the mark, needing no observer — to keep the defence under fire while it
   * crosses, until its squads are {@link LIFT_AT_M} from them.
   */
  prepFires?: boolean;
  /**
   * The fire policy every table before rules decision 93 was taken with: a
   * full mission on any mark it is sure of, until the missions are gone.
   * Absent: doctrine's — a priority target with missions held back for it,
   * the planned targets, and immediate suppression of a mark firing on its
   * squads ({@link callAttackerFire}).
   */
  legacyFirePlan?: boolean;
}

export const DEFAULT_FIRE_CHOICES: FirePlanChoices = {
  planningError: 0.2,
  register: true,
  waitForContact: false,
};

/**
 * What the attacking company has fired, which its own fire policy reads:
 * the plan's registered points are taken in turn by the count, and the
 * smoke allowance is spent against it.
 */
export interface AttackerFireTally {
  /** Fire missions it has called, smoke among them. */
  missions: number;
  /** Smoke missions it has called. */
  smoke: number;
}

export function callAttackerFire(
  g: Game,
  side: Side,
  planned: readonly Point[],
  objective: Point,
  plan: FirePlanChoices,
  company: ScriptedCompany,
  tally: AttackerFireTally,
): void {
  if (!mortarFree(g, side)) return;
  const tubes = tubesOf(g, side);
  // Before decision 93: one tube, the heaviest free — the guns only where their lift allows (decision 95).
  const legacyTube = (at: Point) => [...tubes].reverse().find((w) => tubeFree(g, side, w) && ownClearOf(g, side, squads, at, w));
  const squads = g.units.filter((u) => u.side === side && u.kind === "infantry" && !u.neutralized && !company.isScout(u));
  if (!squads.length) return;
  // Danger close is a risk it takes (decision 63, S4): its fire stays on
  // until its squads are LIFT_AT_M from the mark.
  const safe = (p: Point) => squads.every((u) => distance(u.position, p) > LIFT_AT_M);
  const going = company.released !== undefined;
  // Smoke while it crosses: a screen on the enemy it knows of nearest its
  // squads, else on the plan, kept up as each one clears (two turns).
  const lead = Math.min(...squads.map((u) => distance(u.position, objective)));
  // Smoke is the 81 mm's (the 60 mm's is not modelled), and never from the priority target's reserve.
  const reserve = plan.legacyFirePlan ? { held: 0 } : attackerReserve(g, side, planned);
  if (going && lead <= SCREEN_FROM_M && lead > LIFT_AT_M && tally.smoke < (plan.smokeMissions ?? 0) && smokeSpare(g, side, reserve)) {
    const screened = (p: Point) =>
      g.smoke.some((s) => distance(s.center, p) < s.radius) ||
      g.pendingSmoke.some((m) => m.side === side && distance(m.target, p) < m.radius);
    const nearestOwn = (p: Point) => Math.min(...squads.map((u) => distance(u.position, p)));
    const marks = sideView(g, side).units.filter((u) => u.side !== side && !u.neutralized && !u.surrendered).map((u) => u.position);
    const screen = (marks.length ? marks : [...planned])
      .filter(safe)
      .sort((a, b) => nearestOwn(a) - nearestOwn(b))
      .find((p) => !screened(p));
    if (screen) {
      g.deploySmoke(MORTAR, side, screen);
      tally.smoke++;
      return;
    }
  }
  if (!plan.legacyFirePlan) {
    callDoctrinalAttackerFire(g, side, planned, plan, tally, { squads, safe, going, lead: Math.min(...squads.map((u) => distance(u.position, planned[0] ?? objective))) });
    return;
  }
  let aim: Point | undefined;
  if (plan.waitForContact) {
    const view = sideView(g, side);
    const sure = (id: string) => plan.aimWithin === undefined || (view.spreads.get(id) ?? 0) * CE_PER_SIGMA <= plan.aimWithin;
    // Fresh: seen this turn or last. The guns are called before this turn's
    // looking is done (on the way into the fire phase), so last turn's report
    // is the newest there is — the drill's own test for holding a contact.
    const fresh = (id: string) => (g.contactFor(side, id)?.lastSeenTurn ?? -Infinity) >= g.turn - 1;
    const rank = (u: Unit) =>
      plan.targetFirst === "squads" ? (u.kind === "command" ? 1 : 0) : plan.targetFirst === "command" ? (u.kind === "command" ? 0 : 1) : 0;
    aim = view.units
      .filter((u) => u.side !== side && !u.neutralized && fresh(u.id) && sure(u.id) && safe(u.position))
      .sort((a, b) => rank(a) - rank(b) || distance(a.position, objective) - distance(b.position, objective))[0]?.position;
  } else {
    const open = planned.filter(safe);
    aim = open[tally.missions % Math.max(1, open.length)];
  }
  // Nothing sure to fire on: once it goes, keep the defence under fire on the plan.
  if (!aim && plan.prepFires && going) {
    const open = planned.filter(safe);
    aim = open[tally.missions % Math.max(1, open.length)];
  }
  const tube = aim && legacyTube(aim);
  if (!aim || !tube) return;
  g.callForFire(side, tube, aim, { method: "effect" });
  tally.missions++;
}

/**
 * The attacker's fire under doctrine (rules decision 93; the author,
 * 2026-10-12). Its plan's first point is its **priority target**, with
 * missions of its heaviest tube held back ({@link FIRE_RESERVE}) and fired
 * as the assault closes — "short, violent preparations targeted against
 * forward defenses … lifted or shifted at the last possible moment" (ATP
 * 3-21.90 3-71) — from its tube's call distance ({@link priorityCallFor})
 * until its squads are within the tube's lift ({@link liftFor}). Otherwise it fires on a mark it is sure of
 * within the on-the-mark radius of a planned target (heaviest tube first),
 * on a mark firing on its squads (immediate suppression, lightest first),
 * or on its plan while it crosses with `prepFires`; nothing else.
 */
function callDoctrinalAttackerFire(
  g: Game,
  side: Side,
  planned: readonly Point[],
  plan: FirePlanChoices,
  tally: AttackerFireTally,
  at: { squads: readonly Unit[]; safe: (p: Point) => boolean; going: boolean; lead: number },
): void {
  const tubes = tubesOf(g, side);
  const priority = planned[0];
  const reserve = attackerReserve(g, side, planned);
  const reserveTube = reserve.tube;
  const held = (w: string) => (w === reserveTube ? reserve.held : 0);
  const free = tubes.filter((w) => tubeFree(g, side, w));
  const spare = free.filter((w) => (g.fireMissionsLeft(side, w) ?? Infinity) > held(w));
  const call = (w: string, p: Point) => {
    g.callForFire(side, w, p, { method: "effect" });
    tally.missions++;
  };
  // The priority target as the assault closes, by its tube's call and lift
  // distances — on the enemy where the side has found him near it ({@link priorityAim}).
  const clearOf = (p: Point, w: string) => ownClearOf(g, side, at.squads, p, w);
  const aimed = priority ? priorityAim(g, side, priority, plan.aimWithin) : undefined;
  if (
    aimed &&
    reserveTube &&
    at.going &&
    at.lead <= priorityCallFor(reserveTube) &&
    clearOf(aimed, reserveTube) &&
    free.includes(reserveTube) &&
    held(reserveTube) > 0
  ) {
    call(reserveTube, aimed);
    return;
  }
  if (!spare.length) return;
  const view = sideView(g, side);
  const sure = (id: string) => plan.aimWithin === undefined || (view.spreads.get(id) ?? 0) * CE_PER_SIGMA <= plan.aimWithin;
  const fresh = (id: string) => (g.contactFor(side, id)?.lastSeenTurn ?? -Infinity) >= g.turn - 1;
  const marks = view.units.filter((u) => u.side !== side && !u.neutralized && !u.surrendered && fresh(u.id) && sure(u.id) && at.safe(u.position));
  const nearestOwn = (p: Point) => Math.min(...at.squads.map((u) => distance(u.position, p)));
  const onPlan = marks
    .filter((u) => planned.some((p) => distance(p, u.position) <= ADJUSTMENT_RADIUS_M))
    .sort((a, b) => nearestOwn(a.position) - nearestOwn(b.position))[0];
  // The heaviest spare tube that may fire there: the guns not within their lift distance of the squads.
  // Not the reserve's tube within reach of the priority target while its reserve is held: fire there is
  // the priority target's, and is counted against it (priorityReserve) — the reserve stays for the assault.
  const kept = (p: Point, w: string) => !!priority && w === reserveTube && held(w) > 0 && distance(p, priority) <= ADJUSTMENT_RADIUS_M;
  const tubeFor = (p: Point) => [...spare].reverse().find((w) => clearOf(p, w) && !kept(p, w));
  if (onPlan && tubeFor(onPlan.position)) {
    call(tubeFor(onPlan.position)!, onPlan.position);
    return;
  }
  // Immediate suppression is area fire on a firer the squads know of: it
  // asks a fresh mark, not one sure to `aimWithin` (TC 3-22.91 4-11).
  const firing = firingOnUs(g, side);
  const shooter = view.units
    .filter((u) => u.side !== side && !u.neutralized && !u.surrendered && fresh(u.id) && at.safe(u.position) && firing.has(u.id))
    .sort((a, b) => nearestOwn(a.position) - nearestOwn(b.position))[0];
  const suppressWith = shooter ? spare.find((w) => clearOf(shooter.position, w) && !kept(shooter.position, w)) : undefined;
  if (shooter && suppressWith) {
    call(suppressWith, shooter.position);
    return;
  }
  if (plan.prepFires && at.going) {
    // Not on the priority target while its reserve is held: that is the reserve's.
    const open = planned.filter((p) => at.safe(p) && (p !== priority || reserve.held === 0));
    const aim = open[tally.missions % Math.max(1, open.length)];
    if (aim && tubeFor(aim)) call(tubeFor(aim)!, aim);
  }
}


/** The plan's frontage: its centre and this far to either side (the browser tool's). */
const PLAN_SPREAD_M = 90;

/**
 * The attacking commander's plan, from where he is told the enemy is: the
 * three points his mortars register (decision 38) across the position's
 * frontage, and the five his scouts look for, his observation points must
 * see and his waiting squads must be out of sight of — the frontage and its
 * depth. One owner, so the harness and the browser plan alike.
 */
export function attackerPlan(objective: Point): { planned: Point[]; suspected: Point[] } {
  const planned = [objective, { x: objective.x - PLAN_SPREAD_M, y: objective.y }, { x: objective.x + PLAN_SPREAD_M, y: objective.y }];
  return { planned, suspected: [...planned, { x: objective.x, y: objective.y - 80 }, { x: objective.x, y: objective.y + 80 }] };
}

/**
 * How the computer attacks in the browser, and how the harness measures a
 * competent attack: two scouts to observation points that overlook the
 * objective, the rest waiting out of sight, the guns held until the scouts
 * have a mark they are sure of to 40 m, a screen while the company crosses,
 * and the plan kept under fire when nothing is sure.
 *
 * Not the harness's bare defaults. Those fire on the plan's points from
 * turn 1 with nobody looking, and the company then walks into its own
 * danger-close rounds (decision 63, S4) and breaks without the defender
 * firing a shot — measured at 0% attacker wins, which is no opponent at
 * all. With these, the same measurement gives 10% on `telAzekaAssault`
 * (balance.md's rounds; `npm run scenario-sim -- --recon 2 …`).
 */
export const BROWSER_ATTACK_PLAN: CompanyPlan = {
  recon: { scouts: 2, lookTurns: 4, scoutFrom: "vantage" },
  waitIn: "deadGround",
  // Its scouts, already watching from their vantage points, become the base
  // of fire the assault waits on (drill audit, A1; ATP 3-21.10 para 2-170).
  scoutsSupport: true,
};
export const BROWSER_ATTACK_FIRE: FirePlanChoices = {
  ...DEFAULT_FIRE_CHOICES,
  waitForContact: true,
  aimWithin: 40,
  smokeMissions: 4,
  prepFires: true,
};

/**
 * The computer attacking in the browser: the harness's attacker, one phase
 * at a time. It is the counterpart of {@link ComputerDefender} — a
 * {@link ScriptedCompany} deciding the company's business (which squads
 * scout, from where, where the rest wait, when they go) and the squad drill
 * carrying it out, with the company's mortars fired by the same policy the
 * harness measures.
 *
 * Like the defender, it reads only its own side's picture and its plan:
 * where it is *told* the enemy is (`objective`, spoilt by an observer's
 * error before it is handed over — rules decision 51), never `game.units`
 * of the enemy.
 */
export class ComputerAttacker {
  private readonly task: DrillTask;
  private state = new DrillState();
  private readonly company: ScriptedCompany;
  private readonly planned: readonly Point[];
  private readonly fire: AttackerFireTally = { missions: 0, smoke: 0 };

  constructor(
    g: Game,
    readonly side: Side,
    /** Where the plan puts the defence: the brief, already spoilt by its error. */
    private readonly objective: Point,
    private readonly ground: { mapWidth: number; mapHeight: number },
    private readonly choices: FirePlanChoices = BROWSER_ATTACK_FIRE,
    plan: CompanyPlan = BROWSER_ATTACK_PLAN,
    private readonly drill: SquadDrill = REFERENCE_DRILL,
    /** A saved commander's memory: put back rather than chosen again. */
    restoreWith?: CompanySnapshot,
  ) {
    const { planned, suspected } = attackerPlan(objective);
    this.planned = planned;
    const terrain = {
      // The ground as it stands, buildings brought down included (decision 76).
      get terrain() {
        return g.terrain;
      },
      width: ground.mapWidth,
      height: ground.mapHeight,
    };
    this.company = restoreWith
      ? ScriptedCompany.restored(g, side, objective, suspected, plan, terrain, restoreWith)
      : new ScriptedCompany(g, side, objective, suspected, plan, terrain);
    this.task = { side, attacking: true, objective, extent: { width: ground.mapWidth, height: ground.mapHeight } };
  }

  /**
   * What the computer carries from turn to turn, as plain data, so a saved
   * battle resumes with the same attacker: its brief, what it has fired and
   * the drill's memory. The company commander's own memory is rebuilt from
   * the brief, as it was at the start.
   */
  snapshot(): AttackerSnapshot {
    return {
      side: this.side,
      objective: { ...this.objective },
      fire: { ...this.fire },
      company: this.company.snapshot(),
      drill: this.state.snapshot(),
    };
  }

  /**
   * The attacker a saved battle left, on the game replayed from its
   * recording. The company commander is put back from its own snapshot
   * rather than rebuilt: its scouts and where the rest wait were chosen at
   * the start from positions that have since moved, so building it again
   * here would quietly choose differently.
   */
  static restore(
    g: Game,
    snap: AttackerSnapshot,
    ground: { mapWidth: number; mapHeight: number },
    choices: FirePlanChoices = BROWSER_ATTACK_FIRE,
    plan: CompanyPlan = BROWSER_ATTACK_PLAN,
    drill: SquadDrill = REFERENCE_DRILL,
  ): ComputerAttacker {
    const ai = new ComputerAttacker(g, snap.side, snap.objective, ground, choices, plan, drill, snap.company);
    ai.fire.missions = snap.fire.missions;
    ai.fire.smoke = snap.fire.smoke;
    ai.state = DrillState.restore(snap.drill);
    // The combat phase reads the turn's orders off the task, where the
    // movement phase left them. A battle saved between the two resumes
    // straight into combat, so they are put back here — without deciding
    // anything again (`currentOrders`).
    ai.task.company = ai.company.currentOrders(g);
    return ai;
  }

  /** Mission planning (decision 38): its plan's points, registered; returns them. */
  plan(g: Game): readonly Point[] {
    // Its breach squads, named as a player names them (decision 125), where its drill breaches.
    designateBreachSquads(g, this.side, this.drill, (u) => this.company.isScout(u));
    // Its caches, where its squads start (decision 127).
    placeCaches(g, this.side);
    const tubes = tubesOf(g, this.side);
    if (!this.choices.register || !tubes.length) return [];
    for (const w of tubes) for (const t of this.planned) g.registerTarget(this.side, w, t);
    return this.planned;
  }

  /** The targeting phase: a mortar mission by the harness's fire policy. */
  targeting(g: Game): void {
    callAttackerFire(g, this.side, this.planned, this.objective, this.choices, this.company, this.fire);
  }

  /**
   * The movement phase: the company commander's orders for the turn, then
   * the drill carrying them out. The orders come first because whether the
   * rest are let go is this turn's decision.
   */
  movement(g: Game, report?: DrillReport): void {
    this.task.company = this.company.orders(g);
    drillMovement(g, this.task, this.drill, this.state, report);
  }

  combat(g: Game, report?: DrillReport): void {
    drillCombat(g, this.task, this.drill, this.state, report);
  }
}

/** {@link ComputerAttacker} as plain data, for a saved battle. */
export interface AttackerSnapshot {
  side: Side;
  objective: Point;
  fire: AttackerFireTally;
  /** The company commander's memory (`ScriptedCompany.snapshot`). */
  company: CompanySnapshot;
  drill: DrillStateSnapshot;
}
