import { distance, pointInPolygon, type Point } from "../geometry.js";
import { suppressionAccuracy, unitSeed } from "../morale.js";
import { Rng } from "../rng.js";
import { nearestOnTrench, trenchAt, type MapObject, type Terrain, type Trench, type Tunnel } from "../terrain.js";
import { MOVEMENT_PROFILES } from "../data/movement.js";
import type { Side, Soldier, Unit } from "../types.js";
import { refreshUnitStatus } from "../units.js";
import { CASUALTY_RULES } from "../data/casualties.js";
import { BUNKER, CLOSE_QUARTERS, STOREY_HEIGHT_M, TRENCH } from "../data/interior.js";
import { EYE_HEIGHT } from "../data/terrain.js";
import { TURN_SECONDS } from "../data/lethality.js";
import { CELL_KIND, FACINGS, breachCell, generateFloorPlan, groundOf, type Facing, type FloorPlan } from "./floorPlan.js";
import { InteriorFight, defaultDefence, plannedDefence, type DefenderPost, type InteriorFrame, type InteriorOutcome } from "./resolver.js";
import { generateTrenchPlan, generateTunnelPlan, openTrench, trapSites } from "./tunnel.js";

/**
 * The fight inside a building, coupled to the turn (README, rules decision
 * 96; docs/urban-design.md, step 3b). On the map a force inside a building is
 * where it always was; when an enemy force assaults a force inside it — only
 * an assault order goes in, and a force at the walls fights from outside
 * (the author, 2026-10-20) — the two fight it out room by room on the
 * building's floor plan — a minute of it a turn, as the turn closes — and
 * what that does to their men comes back onto the map.
 *
 * **This first slice** couples men and time: who goes in, the minute a turn,
 * wounds and losses, men who withdraw out of the front door. **The second**
 * (decision 98) couples the windows: a defender at one fires out and is seen
 * through it, and a round that gets in bursts in one room (`shown`,
 * `roomBurst`; the fire itself is `Game.throughWindows`). Not yet: forces
 * joining a fight already going on, and the players' own plans inside —
 * until then the author's defaults, "unless otherwise planned": the
 * attacker by the front door with a grenade into each room, in teams of
 * four; the defender one man a room. In the product the plan comes from the
 * OPORD and the battle plan on the map (README, *Design principles*).
 */

/** One building's fight in progress. */
export interface InteriorEngagement {
  buildingId: string;
  fight: InteriorFight;
  attackerSide: Side;
  attackerUnits: string[];
  defenderUnits: string[];
  startedTurn: number;
  /** The street point the attackers went in by, when it was a breach (decision 124); else the front door. */
  way?: Point;
  /** The wall cell of that breach. */
  wayCell?: number;
  /** The wall they went in through, when it was a breach: blown as they went in, or a hole already there. */
  breached?: { facing: Facing; blown: boolean };
  /**
   * In a trench (decision 137, question 14 (c)): the segment the assault
   * went into, cleared to its first corner or intersection, the foothold
   * (Enter a Trench, step 5d: "announces, CLEAR"); and whether it is held.
   */
  foothold?: { room: number; held: boolean };
}

/** A breaching charge against a house's wall, or the hole it blew (decision 124). */
interface Breach {
  side: Side;
  cell: number;
  facing: Facing;
  blown: boolean;
  /** The force that set it: a charge taken off the wall by the other side's hole goes back to it. */
  setBy: string;
}

/** What a building's fight did this turn, for the log and the debrief. */
export interface InteriorReport {
  buildingId: string;
  attackerSide: Side;
  attackerUnits: string[];
  defenderUnits: string[];
  /** True on the turn the fight began. */
  began: boolean;
  /** Forces of the attacking side that came in to join it this turn (decision 99). */
  joined?: string[];
  /** Forces of the defending side that came in to counterattack this turn (decision 104). */
  counterattacked?: string[];
  /** On the turn it began by a breach (decision 124): the wall, and whether the charge was blown as they went in. */
  breached?: { facing: Facing; blown: boolean };
  /** Forces that joined this turn by a breach of their own (the author, 2026-11-17): the wall, and whether blown as they went in. */
  joinBreached?: { facing: Facing; blown: boolean }[];
  /** Men put out this turn, each side. */
  attackersOut: number;
  defendersOut: number;
  /** Defenders who left the building this turn: fell back out of its front door, or their force broke or gave up. */
  defendersWithdrew: number;
  /** Attackers who left the fight this turn: their force broke, gave up or was spent, or they broke themselves (decision 103). */
  attackersWithdrew: number;
  /** Defenders who broke and, cornered, gave themselves up inside this turn (decision 103). */
  defendersYielded?: number;
  /**
   * On the turn a fight below began (decision 137): the portal it went down
   * by, on the map. Both sides in it know that portal. Here because a fight
   * can end in the turn it began, and its engagement with it.
   */
  portalAt?: Point;
  /**
   * On the turn a fight in a trench began (decision 137, question 14 (c)):
   * where the assault went in over its side, on the map. Here for the same
   * reason as `portalAt`.
   */
  entryAt?: Point;
  /** Below ground (decision 137, question 11): the defender's traps found and made safe this turn, and gone off. */
  traps?: { found: number; fired: number };
  /** In a trench (decision 137, question 14 (c)): set on the turn the foothold was secured, the segment gone in by cleared. */
  foothold?: true;
  roomsCleared: number;
  rooms: number;
  /** Set on the turn the fight ended. */
  outcome?: InteriorOutcome;
  /**
   * The minute second by second, for the hand-played screen (urban design,
   * step 5): the fight as it stood when the minute began, then after each
   * second. Only with `InteriorBattles.playback` on.
   */
  frames?: InteriorFrame[];
  /** It ended because this side broke (decision 102): its men inside gave up, or left. */
  brokeOff?: Side;
}

/** Why a force may not act outside: it is fighting inside a building; or may not go in from the roof as planned. */
export const INTERIOR_REFUSAL = {
  fightingInside: "fighting inside a building",
  /** The same, in a trench (decision 137, question 14 (c)). */
  fightingInTrench: "fighting in a trench",
  noWayFromRoof: "no way in from the roof",
  /** A fight entered from the roof is joined only by its hatch, which is not modelled (decision 101). */
  enteredFromRoof: "the fight inside went in from the roof",
} as const;

/**
 * A force's plan for a fight inside a building (rules decision 101): what a
 * commander writes in an order, never where each man stands. Anything left
 * out is the author's default, "unless otherwise planned" (2026-10-20).
 */
export interface InteriorPlan {
  /**
   * Attacking: by the front door (the default); from the roof and down, which
   * needs stairs; or in by the door and up the inside stairs to the top, then
   * down (decision 124) — by the door, in a house of one storey. Fixed once
   * the fight begins.
   */
  entry?: "door" | "top" | "stair";
  /** Attacking: a grenade into each room before entering it (the default). May change at any turn. */
  grenades?: boolean;
  /** Defending: the storeys its men hold, from 0 for the ground floor, -1 a basement (decision 137, question 16). All, by default. */
  holdStoreys?: number[];
  /** Defending: at the windows facing the enemy (the default), or back in the rooms. */
  atWindows?: boolean;
  /** Defending: where the attack is expected from: below (the default) or above. */
  expects?: "below" | "above";
  /** Defending: fall back from a room whose neighbour is taken (the default), or hold to the last. May change at any turn. */
  fallBack?: boolean;
}

/** A plan's own copy: its one array too. Spelled out, not `structuredClone`, because the engine assumes no platform (`tsconfig.engine.json`). */
function copyPlan(plan: InteriorPlan): InteriorPlan {
  return { ...plan, ...(plan.holdStoreys ? { holdStoreys: [...plan.holdStoreys] } : {}) };
}

/** The reason an assault gives when it goes into the building rather than being resolved outside. */
export const GOES_INSIDE = "goes inside";

/** Why an order about a tunnel is refused (decision 137). Short keys, shown to a Hebrew player through `reasonHe`. */
export const TUNNEL_REFUSAL = {
  /** A force below ground does not move on the map, only under it (question 5). */
  below: "below ground",
  /** An enemy below ground is not assaulted on the map: his tunnel is cleared. */
  enemyBelow: "the enemy is below ground",
  noPortal: "no such portal",
  unknownPortal: "portal not known",
  sealed: "portal sealed",
  ownTunnel: "its own side's tunnel",
  tooFar: "too far from the portal",
  notInfantry: "only men on foot go below",
  /** A game without closed terrain (decision 96) plays no fight below. */
  notPlayed: "closed terrain is not played",
  /** Movement under the map only through its own side's tunnel, or one it has cleared (question 5 (c)). */
  notPassable: "a tunnel its side may not pass",
  /** A move under the map ends at another portal than the one it goes down. */
  samePortal: "the portal it would go down",
  /** A fight below already on: joined by its own side, never by the other. */
  fightingBelow: "the other side is fighting below",
} as const;

/** A portal's key: `tunnel/portal`. */
export function portalKey(tunnelId: string, portalId: string): string {
  return `${tunnelId}/${portalId}`;
}

/** The id a tunnel's fight goes by, where a house's is its building's: `tunnel:<id>`. */
export function tunnelPlace(tunnelId: string): string {
  return `tunnel:${tunnelId}`;
}

/** The id a trench's fight goes by (decision 137, question 14 (c)): `trench:<id>`. */
export function trenchPlace(trenchId: string): string {
  return `trench:${trenchId}`;
}

/** The end of a trench's legs farthest from `from`: where its defenders fall back to. The first, in the map's order, of equals. */
function farEnd(trench: Trench, from: Point | undefined): Point | undefined {
  let best: Point | undefined;
  let far = -1;
  for (const leg of trench.legs) {
    for (const p of [leg.points[0]!, leg.points[leg.points.length - 1]!]) {
      const d = from ? (p.x - from.x) * (p.x - from.x) + (p.y - from.y) * (p.y - from.y) : 0;
      if (d > far) { far = d; best = p; }
    }
  }
  return best && { ...best };
}

/**
 * Where a defender breaking out of a trench's fight goes: toward the end of
 * its legs farthest from the attack, as far as a run takes him in a turn
 * (`MOVEMENT_PROFILES.run`), and on the trench's line. ⚠️ Ours: the end, the
 * bound, and the bound measured straight.
 */
function fallBackIn(trench: Trench, from: Point | undefined, at: Point | undefined): Point | undefined {
  const end = farEnd(trench, from);
  if (!end || !at) return end;
  const d = distance(at, end), reach = MOVEMENT_PROFILES.run.maxDistance;
  if (d <= reach) return end;
  return nearestOnTrench(trench, { x: at.x + ((end.x - at.x) * reach) / d, y: at.y + ((end.y - at.y) * reach) / d });
}

/** The trench a fight's place names, if it is one. */
function trenchOf(world: { terrain: Terrain }, place: string): Trench | undefined {
  return place.startsWith("trench:") ? world.terrain.trenches?.find((t) => `trench:${t.id}` === place) : undefined;
}

/** The tunnel a fight's place names, if it is one. */
function tunnelOf(world: { terrain: Terrain }, place: string): Tunnel | undefined {
  return place.startsWith("tunnel:") ? world.terrain.tunnels?.find((t) => `tunnel:${t.id}` === place) : undefined;
}

/** What the coupling needs of the game. */
export interface InteriorWorld {
  readonly units: Unit[];
  readonly terrain: Terrain;
  readonly turn: number;
  readonly seed: number;
  /** Two forces that meet inside a building have each other in sight from then on (decision 12). */
  readonly contact?: (a: Unit, b: Unit) => void;
  /** Decision 98: the defenders stand at the windows facing the enemy, unless otherwise planned. */
  readonly windowFire?: boolean;
  /** Decision 103: a man broken outside's judgement stops fighting inside. */
  readonly moraleInside?: boolean;
  /** Decision 104: defenders inside retake rooms, and the defending side counterattacks in. */
  readonly counterattackInside?: boolean;
  /**
   * Ammunition counted (rules decision 127): men go in with the grenades they
   * have, and up the open lane come their own force's from outside the
   * fight, then one from `ammoSupply.outside` — a cache or bearer of the side by the
   * house — while it gives one.
   */
  readonly ammoSupply?: { outside: (side: Side, buildingId: string) => boolean };
  /** Decision 137: a side comes to know a tunnel's portal, by clearing its way to it. */
  readonly portalFound?: (side: Side, tunnelId: string, portalId: string) => void;
  /** Decision 137: is this portal sealed? */
  readonly portalSealed?: (tunnelId: string, portalId: string) => boolean;
  /** A side has cleared a tunnel (decision 137): its men may move through it after (question 5 (c)). */
  readonly tunnelCleared?: (side: Side, tunnelId: string) => void;
}

/** A man of a force fighting inside whom the street can see, and who can see it (decision 98). */
export interface ShownMan {
  soldierId: string;
  /** Where he is seen from outside: his window, or the street by the door. */
  point: Point;
  /** His eye, and the height he is seen at, above the ground. */
  height: number;
  /** The way his window faces, on the map; absent in the street, where he is seen from every side. */
  facing?: Point;
}

/** The point of a polygon's outline nearest `p`. */
function nearestOnOutline(pts: readonly Point[], p: Point): Point | undefined {
  let best: Point | undefined, bestD = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
    const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
    const q = { x: a.x + t * dx, y: a.y + t * dy };
    const d = distance(q, p);
    if (d < bestD) { bestD = d; best = q; }
  }
  return best;
}

/** A man's eye above his floor, as outside (decision 15). */
const STREET_EYE_M = EYE_HEIGHT.infantry;

const fit = (u: Unit) => (u.soldiers ?? []).filter((s) => !s.neutralized);

/** A force carried to `to` by the fight — into a door, out of one: a move, and counted as one (decision 12). */
function moveTo(u: Unit, to: Point): void {
  const d = distance(u.position, to);
  u.position = { ...to };
  u.movedThisTurn += d;
}

export class InteriorBattles {
  readonly engagements: InteriorEngagement[] = [];
  /**
   * Keep each fight's minute second by second in its report (`frames`), for
   * the hand-played screen. Not a rule and not recorded: the fight comes out
   * the same either way, and the headless harness leaves it off.
   */
  playback = false;
  /** Each force's plan for a fight inside, as last given (decision 101): set only by `Game.setInteriorPlan`, which journals it. */
  private readonly orders = new Map<string, InteriorPlan>();

  /** A force's plan, as last given (decision 101): a copy. */
  orderFor(unitId: string): InteriorPlan | undefined {
    const o = this.orders.get(unitId);
    return o ? copyPlan(o) : undefined;
  }

  /** Keep a force's plan (decision 101). The game's, which journals it. `turn`: when it was given, for the men below (decision 137). */
  setOrder(unitId: string, plan: InteriorPlan, turn = 0): void {
    this.orders.set(unitId, copyPlan(plan));
    const log = this.orderLog.get(unitId) ?? [];
    log.push({ plan: copyPlan(plan), turn });
    this.orderLog.set(unitId, log);
  }

  /** Each force's plans as given, and when: men below get a change a turn late (decision 137, question 12). */
  private readonly orderLog = new Map<string, { plan: InteriorPlan; turn: number }[]>();

  /**
   * The plan a force fights by this minute. Below ground, a plan changed
   * reaches the men a turn late (decision 137, question 12; radios fail
   * below, para 6-91, and runners take time, para 6-94): the last given
   * before this turn. ⚠️ Ours, the turn. A force that went down this turn
   * goes with the plan it had on the surface.
   */
  private planNow(unitId: string, below: boolean, turn: number): InteriorPlan | undefined {
    if (!below) return this.orders.get(unitId);
    const log = this.orderLog.get(unitId) ?? [];
    for (let k = log.length - 1; k >= 0; k--) if (log[k]!.turn < turn) return log[k]!.plan;
    return undefined;
  }

  /** What each fight's traps had come to by the last turn (decision 137), so a report counts the turn's own. */
  private readonly trapsSeen = new WeakMap<InteriorEngagement, { found: number; fired: number }>();

  /** The turn each attacking force went below (decision 137): its first minute there goes by its plan on the surface. */
  private readonly wentBelow = new Map<string, number>();

  /** Forces going below this turn, by the portal they go down (decision 137). */
  private readonly byPortal = new Map<string, string>();

  /** A tunnel's plan, built once a game from the game's seed (decision 137). */
  tunnelPlan(world: InteriorWorld, tunnel: Tunnel): FloorPlan {
    const key = tunnelPlace(tunnel.id);
    let p = this.plans.get(key);
    if (!p) { p = generateTunnelPlan(tunnel, world.seed); this.plans.set(key, p); }
    return p;
  }

  /** A force goes down a tunnel's portal to clear it, as the turn closes (decision 137, question 6). */
  goBelow(attacker: Unit, tunnel: Tunnel, portalId: string, aperture = false): void {
    const portal = tunnel.portals.find((p) => p.id === portalId);
    if (!portal) throw new Error(TUNNEL_REFUSAL.noPortal);
    moveTo(attacker, portal.at);
    this.entering.set(attacker.id, tunnelPlace(tunnel.id));
    this.byPortal.set(attacker.id, portalId);
    if (aperture) this.aperture.add(attacker.id);
  }
  /** A trench's plan, built once a game (decision 137, question 14 (c)); an assault opens it where it goes in (`openTrench`). */
  trenchPlan(world: InteriorWorld, trench: Trench): FloorPlan {
    const key = trenchPlace(trench.id);
    let p = this.plans.get(key);
    if (!p) { p = generateTrenchPlan(trench); this.plans.set(key, p); }
    return p;
  }

  /**
   * A force assaults into a trench, as the turn closes (decision 137,
   * question 14 (c); Enter a Trench to Secure a Foothold, ATP 3-21.71
   * (2024), app. C): to the entry point `at`, on the trench's line, from
   * where it stood.
   */
  goInTrench(attacker: Unit, trench: Trench, at: Point): void {
    const from = { ...attacker.position };
    moveTo(attacker, at);
    this.entering.set(attacker.id, trenchPlace(trench.id));
    this.trenchEntry.set(attacker.id, { at: { ...at }, from });
  }
  /** Forces going into a trench this turn (decision 137): its entry point, and where they came from. */
  private readonly trenchEntry = new Map<string, { at: Point; from: Point }>();

  /** Forces going in on a buried bunker this turn (decision 137): a grenade in through its aperture first. */
  private readonly aperture = new Set<string>();

  /** A force comes up out of the ground at a portal (decision 137). */
  private surface(u: Unit, at: Point | undefined): void {
    delete u.below;
    this.wentBelow.delete(u.id);
    if (at) moveTo(u, at);
  }

  /**
   * An attacker comes up the portal nearest the one it went down (decision
   * 137) that nobody has sealed since: a sealed portal lets nobody out. With
   * every portal sealed it stays below.
   */
  private surfaceAttacker(world: InteriorWorld, tunnel: Tunnel, u: Unit, way: Point | undefined): void {
    let best: Point | undefined, near = Infinity;
    for (const p of tunnel.portals) {
      if (world.portalSealed?.(tunnel.id, p.id)) continue;
      const d = way ? distance(way, p.at) : 0;
      if (d < near) { near = d; best = p.at; }
    }
    if (best) this.surface(u, { ...best });
  }
  /** Forces that assaulted into a building this turn: they go in as it closes. */
  private readonly entering = new Map<string, string>();
  private readonly plans = new Map<string, FloorPlan>();
  /** The tunnels' portals under a house, by the house (decision 137, question 15 (c)): found by clearing it, every one. */
  private readonly portalUnder = new Map<string, { tunnelId: string; portalId: string }[]>();
  /**
   * Breaching charges placed against a house's walls (decision 124), by
   * building: whose, the wall cell, and the force that set it. Blown as that
   * force's side next goes in by it; the hole stays a way in for everyone
   * after. **One a wall** (the author, 2026-11-17): a house takes a charge or
   * a hole on each of its walls, by either side, and a side as many as it
   * has charges. An enemy's charge, unseen, does not stop a side setting its
   * own on the same wall; the first blown there sends the other's back to the
   * force that set it.
   */
  private readonly breaches = new Map<string, Breach[]>();
  /** Forces going in this turn by a breach rather than the front door (decision 124): which. */
  private readonly byHole = new Map<string, Breach>();

  /** Is this force in a fight inside a building? */
  inFight(unitId: string): boolean {
    return this.engagements.some((e) => e.attackerUnits.includes(unitId) || e.defenderUnits.includes(unitId));
  }

  /** The building a force stands inside, if any. */
  buildingAt(terrain: Terrain, p: Point): MapObject | undefined {
    return terrain.objects.find((o) => o.kind === "building" && o.footprint.shape === "polygon" && pointInPolygon(p, o.footprint.points));
  }

  /** A building's plan, built once a game from its seed. */
  plan(world: InteriorWorld, building: MapObject): FloorPlan {
    let p = this.plans.get(building.id);
    if (!p) {
      // A basement where a tunnel's portal lies in the house (decision 137, question 15 (c)): the first such, in the map's order.
      // Every portal in the house is under it, and found by clearing it; the basement is the first's.
      let basement: { tunnelId: string; portalId: string; side: Side; at: Point } | undefined;
      const under: { tunnelId: string; portalId: string }[] = [];
      if (building.footprint.shape === "polygon" && !building.bunker) {
        const pts = building.footprint.points;
        for (const t of world.terrain.tunnels ?? []) {
          for (const q of t.portals) {
            if (!pointInPolygon(q.at, pts)) continue;
            under.push({ tunnelId: t.id, portalId: q.id });
            basement ??= { tunnelId: t.id, portalId: q.id, side: t.side, at: q.at };
          }
        }
      }
      p = generateFloorPlan(building, world.seed, basement ? { basement } : {});
      this.plans.set(building.id, p);
      if (under.length) this.portalUnder.set(building.id, under);
    }
    return p;
  }

  /**
   * The point on the map just outside where a breach on that face would go
   * (decision 124): what a force laying the charge must be within reach of.
   * Undefined where the face has no wall to breach.
   */
  breachPoint(world: InteriorWorld, building: MapObject, facing: Facing): Point | undefined {
    const plan = this.plan(world, building);
    const cell = breachCell(plan, facing);
    return cell === undefined ? undefined : this.streetPoint(plan, cell);
  }

  /**
   * Where a force goes into a building from the street (decision 124): by a
   * breach — a charge it set itself (the nearest, if it set several; the
   * author, 2026-11-17), else the nearest of its side's charges and the holes already blown;
   * a hole, when the side has no charge on the house, only where it is
   * nearer than the door (⚠️ ours) — and from the roof never; else, into a
   * fight already on, by the way that fight went in; else by the front door.
   * The defending side's counterattack goes in by the front door.
   */
  wayIn(world: InteriorWorld, building: MapObject, force: Unit): Point | undefined {
    const door = this.frontDoor(world, building);
    const e = this.engagements.find((x) => x.buildingId === building.id);
    if (e && e.attackerSide !== force.side) return door;
    const hole = this.holeFor(world, building, force);
    return hole ? this.streetPoint(this.plan(world, building), hole.cell) : (e?.way ?? door);
  }

  /**
   * The breach a force would go in by (see {@link wayIn}), if any: none into
   * a fight its side defends or one entered from the roof, nor for a force
   * whose plan is the roof.
   */
  private holeFor(world: InteriorWorld, building: MapObject, force: Unit): Breach | undefined {
    if (this.orders.get(force.id)?.entry === "top") return undefined;
    const e = this.engagements.find((x) => x.buildingId === building.id);
    if (e && (e.attackerSide !== force.side || e.fight.entryWay === "top")) return undefined;
    const plan = this.plan(world, building);
    const known = this.breachesOf(building.id).filter((b) => b.blown || b.side === force.side);
    if (!known.length) return undefined;
    const far = (b: Breach) => distance(force.position, this.streetPoint(plan, b.cell));
    const nearest = (list: Breach[]) => list.reduce((a, b) => (far(b) < far(a) ? b : a));
    // A force that set a charge goes in by it, blowing it, wherever it stands (the author, 2026-11-17).
    const set = known.filter((b) => !b.blown && b.setBy === force.id);
    if (set.length) return nearest(set);
    const best = nearest(known);
    // With a charge of its own, or into a fight that went in by a hole (that hole is among them), the nearest.
    if (known.some((b) => !b.blown) || e?.way) return best;
    const door = this.frontDoor(world, building);
    return !door || far(best) < distance(force.position, door) ? best : undefined;
  }

  private breachesOf(buildingId: string): Breach[] {
    return this.breaches.get(buildingId) ?? [];
  }

  /**
   * The breach a force chose as it went in, as it stands now: itself, or —
   * if that wall was opened by the other side in between and its charge came
   * off — the hole there.
   */
  private liveHole(buildingId: string, chosen: Breach | undefined): Breach | undefined {
    if (!chosen) return undefined;
    const list = this.breachesOf(buildingId);
    return list.includes(chosen) ? chosen : list.find((x) => x.cell === chosen.cell && x.blown);
  }

  /**
   * Blow a charge as its side goes in by it (decision 124): the wall cell a
   * way through, and the other side's charge on that wall, not yet blown,
   * back to the force that set it (the author, 2026-11-17). True when it was
   * a charge just now — the room behind stunned — not a hole already there.
   */
  private blow(world: InteriorWorld, building: MapObject, hole: Breach): boolean {
    if (hole.blown) return false;
    const plan = this.plan(world, building);
    plan.storeys[groundOf(plan)]!.cells[hole.cell] = CELL_KIND.door;
    hole.blown = true;
    const kept: Breach[] = [];
    for (const b of this.breachesOf(building.id)) {
      if (b === hole || b.cell !== hole.cell) { kept.push(b); continue; }
      const owner = world.units.find((u) => u.id === b.setBy);
      if (owner) owner.breachingCharges = (owner.breachingCharges ?? 0) + 1;
    }
    this.breaches.set(building.id, kept);
    return true;
  }

  /**
   * The breaches placed or blown, for the state's digest: by building in id
   * order, then by wall cell, then by side (one a house reads as it always
   * did). Both sides' charges — the umpire's view: a player reads
   * {@link breachesIn} with his side.
   */
  breachList(): { buildingId: string; side: Side; cell: number; blown: boolean }[] {
    return [...this.breaches.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .flatMap(([buildingId, list]) => [...list].sort((a, b) => a.cell - b.cell || (a.side < b.side ? -1 : a.side > b.side ? 1 : 0)).map((b) => ({ buildingId, side: b.side, cell: b.cell, blown: b.blown })));
  }

  /** A breaching charge in place against the wall, waiting for its side to go in (decision 124). */
  placeBreach(world: InteriorWorld, building: MapObject, facing: Facing, side: Side, setBy: string): void {
    const cell = breachCell(this.plan(world, building), facing);
    if (cell === undefined) return;
    const all = this.breachesOf(building.id);
    if (all.some((b) => b.cell === cell && b.blown)) return; // that wall is open already: the caller refunds a charge set too late
    const list = all.filter((b) => !(b.cell === cell && b.side === side));
    list.push({ side, cell, facing, blown: false, setBy });
    this.breaches.set(building.id, list);
  }

  /**
   * The breach on one wall of a building as a side knows it: a hole blown
   * there, else its own charge; an enemy's charge not yet blown is not told.
   * By the face, or by the wall cell it names now, as charges are set and
   * blown — on a house turned 45° two faces can name one cell. (Once blown,
   * the hole is a door and the face names another cell: hence both.)
   */
  breachOn(world: InteriorWorld, building: MapObject, facing: Facing, side: Side): { side: Side; facing: Facing; blown: boolean } | undefined {
    const cell = breachCell(this.plan(world, building), facing);
    const on = this.breachesOf(building.id).filter((b) => b.facing === facing || b.cell === cell);
    const b = on.find((x) => x.blown) ?? on.find((x) => x.side === side);
    return b && { side: b.side, facing: b.facing, blown: b.blown };
  }

  /** Every breach in a building's walls as a side knows it — the holes blown, and its own charges — in compass order. */
  breachesIn(world: InteriorWorld, building: MapObject, side: Side): { side: Side; facing: Facing; blown: boolean }[] {
    const known = this.breachesOf(building.id).filter((b) => b.blown || b.side === side);
    return FACINGS.flatMap((f) => known.filter((b) => b.facing === f).map((b) => ({ side: b.side, facing: b.facing, blown: b.blown })));
  }

  /** The street cell beside a ground-floor wall or door cell, on the map. */
  private streetPoint(plan: FloorPlan, cell: number): Point {
    const cells = plan.storeys[groundOf(plan)]!.cells, w = plan.width;
    const x0 = cell % w, y0 = (cell - x0) / w;
    let gx = x0, gy = y0;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const x = x0 + dx, y = y0 + dy;
      if (x < 0 || y < 0 || x >= w || y >= plan.height || cells[y * w + x] === 0) { gx = x; gy = y; break; }
    }
    const lx = (gx + 0.5) * plan.cellM, ly = (gy + 0.5) * plan.cellM;
    return { x: plan.origin.x + lx * plan.axis.x - ly * plan.axis.y, y: plan.origin.y + lx * plan.axis.y + ly * plan.axis.x };
  }

  /** The point on the map just outside a building's front door: where a force goes in, and comes out. */
  frontDoor(world: InteriorWorld, building: MapObject): Point | undefined {
    const plan = this.plan(world, building);
    const door = plan.outsideDoors[0];
    if (door === undefined) return undefined;
    const cells = plan.storeys[groundOf(plan)]!.cells, w = plan.width;
    // The street cell beside the door.
    const x0 = door % w, y0 = (door - x0) / w;
    let gx = x0, gy = y0;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const j = (y0 + dy) * w + (x0 + dx);
      if (cells[j] === 0) { gx = x0 + dx; gy = y0 + dy; break; }
    }
    const lx = (gx + 0.5) * plan.cellM, ly = (gy + 0.5) * plan.cellM;
    return { x: plan.origin.x + lx * plan.axis.x - ly * plan.axis.y, y: plan.origin.y + lx * plan.axis.y + ly * plan.axis.x };
  }

  /** The fight a force is in, if any. */
  engagementOf(unitId: string): InteriorEngagement | undefined {
    return this.engagements.find((e) => e.attackerUnits.includes(unitId) || e.defenderUnits.includes(unitId));
  }

  /** A cell's centre on the map. */
  private cellPoint(plan: FloorPlan, cell: number): Point {
    const x = cell % plan.width, y = (cell - x) / plan.width;
    const lx = (x + 0.5) * plan.cellM, ly = (y + 0.5) * plan.cellM;
    return { x: plan.origin.x + lx * plan.axis.x - ly * plan.axis.y, y: plan.origin.y + lx * plan.axis.y + ly * plan.axis.x };
  }

  /** The cell under a point of the map, or -1 off the grid. */
  private cellAt(plan: FloorPlan, p: Point): number {
    const dx = p.x - plan.origin.x, dy = p.y - plan.origin.y;
    const x = Math.floor((dx * plan.axis.x + dy * plan.axis.y) / plan.cellM);
    const y = Math.floor((-dx * plan.axis.y + dy * plan.axis.x) / plan.cellM);
    return x < 0 || y < 0 || x >= plan.width || y >= plan.height ? -1 : y * plan.width + x;
  }

  /**
   * The men of a force fighting inside that the street can see (decision
   * 98): those at a window, and those still in the street by the door.
   * Undefined for a force in no fight. With `from`, only those whose window
   * faces it.
   */
  shown(world: InteriorWorld, unitId: string, from?: Point): ShownMan[] | undefined {
    const e = this.engagementOf(unitId);
    if (!e) return undefined;
    const u = this.unit(world, unitId);
    const mine = new Set((u.soldiers ?? []).filter((s) => !s.neutralized).map((s) => s.id));
    const plan = e.fight.plan;
    const out: ShownMan[] = [];
    for (const m of e.fight.atWindows()) {
      if (!mine.has(m.id)) continue;
      const point = this.cellPoint(plan, m.window);
      const facing = { x: m.outward.x * plan.axis.x - m.outward.y * plan.axis.y, y: m.outward.x * plan.axis.y + m.outward.y * plan.axis.x };
      if (from && (from.x - point.x) * facing.x + (from.y - point.y) * facing.y <= 0) continue;
      out.push({ soldierId: m.id, point, height: (m.storey - groundOf(plan)) * STOREY_HEIGHT_M + STREET_EYE_M, facing });
    }
    // In a trench (decision 137, question 14 (c)): open to the sky, every man in it seen from above it, and seeing out.
    if (plan.trench) {
      const street = new Set(e.fight.inStreet());
      for (const m of e.fight.soldiers) {
        if (!mine.has(m.id) || m.out || m.withdrew || street.has(m.id)) continue;
        out.push({ soldierId: m.id, point: this.cellPoint(plan, m.cell), height: TRENCH.eyeM });
      }
    }
    const building = world.terrain.objects.find((o) => o.id === e.buildingId);
    const door = building ? this.frontDoor(world, building) : undefined;
    // In the street: an attacker not yet in, at the way his side went in; a defender fallen out, at the front door.
    const sideOf = new Map(e.fight.soldiers.map((m) => [m.id, m.side]));
    for (const id of e.fight.inStreet()) {
      const at = sideOf.get(id) === e.attackerSide ? (e.way ?? door) : door;
      if (at && mine.has(id)) out.push({ soldierId: id, point: at, height: STREET_EYE_M });
    }
    // On the roof (decision 101, the author: "seen on the roof"): at its edge nearest the one looking, standing on it. ⚠️ Ours: the edge, and his full height.
    if (building && building.footprint.shape === "polygon") {
      const edge = from ? nearestOnOutline(building.footprint.points, from) : (building.footprint.points[0] ?? door);
      for (const id of e.fight.onRoof()) if (mine.has(id) && edge) out.push({ soldierId: id, point: edge, height: (plan.storeys.length - groundOf(plan)) * STOREY_HEIGHT_M + STREET_EYE_M });
    }
    return out;
  }

  /** Every force with men on a roof (decision 101): its own men up there, and the building. Empty where nobody is. */
  roofMen(world: InteriorWorld): Map<string, { men: Set<string>; buildingId: string }> {
    const out = new Map<string, { men: Set<string>; buildingId: string }>();
    for (const e of this.engagements) {
      const up = new Set(e.fight.onRoof());
      if (up.size === 0) continue;
      for (const id of e.attackerUnits) {
        const men = new Set((this.unit(world, id).soldiers ?? []).map((s) => s.id).filter((s) => up.has(s)));
        if (men.size) out.set(id, { men, buildingId: e.buildingId });
      }
    }
    return out;
  }

  /**
   * Where a round that got in bursts (decision 98): the room a man stands
   * in, or the top-storey room under a point the round came through the
   * roof at — the nearest room cell, where the point is on a wall — with
   * every man of both sides in it, by force. Undefined where no fight is
   * going on; with one, every force in it is listed, with nobody where the
   * room is empty or there is none.
   */
  roomBurst(world: InteriorWorld, buildingId: string, at: { soldierId: string } | { roof: Point }): Map<string, Set<string>> | undefined {
    const e = this.engagements.find((x) => x.buildingId === buildingId);
    if (!e) return undefined;
    const plan = e.fight.plan;
    let where: { storey: number; room: number } | undefined;
    if ("soldierId" in at) where = e.fight.roomOfMan(at.soldierId);
    else {
      const storey = plan.storeys.length - 1;
      const room = this.roomNear(plan, storey, at.roof);
      if (room >= 0) where = { storey, room };
    }
    const ids = new Set(where ? e.fight.inRoom(where.storey, where.room) : []);
    const byUnit = new Map<string, Set<string>>();
    for (const id of [...e.attackerUnits, ...e.defenderUnits]) {
      const men = (this.unit(world, id).soldiers ?? []).filter((s) => ids.has(s.id)).map((s) => s.id);
      byUnit.set(id, new Set(men));
    }
    return byUnit;
  }

  /** The room of a storey under a point of the map, or the nearest room cell to it: a wall, a door or the stairs. -1 with none. */
  private roomNear(plan: FloorPlan, storey: number, p: Point): number {
    const roomOf = plan.storeys[storey]!.roomOf;
    const dx = p.x - plan.origin.x, dy = p.y - plan.origin.y;
    const gx = (dx * plan.axis.x + dy * plan.axis.y) / plan.cellM - 0.5, gy = (-dx * plan.axis.y + dy * plan.axis.x) / plan.cellM - 0.5;
    let best = -1, bestD = Infinity;
    for (let i = 0; i < roomOf.length; i++) {
      if (roomOf[i]! < 0) continue;
      const x = i % plan.width, y = (i - x) / plan.width;
      const d = (x - gx) * (x - gx) + (y - gy) * (y - gy);
      if (d < bestD) { bestD = d; best = roomOf[i]!; }
    }
    return best;
  }

  /**
   * A side has broken (rules decision 102, the author, 2026-10-20): its men
   * still fighting inside stop. A defender's forces in a fight give
   * themselves up where they are, and the house is the attacker's; an
   * attacker's withdraw out of the front door, and the attack inside is
   * over. One report a fight, its ending.
   */
  endOnBreak(world: InteriorWorld, broken: ReadonlySet<Side>): { reports: InteriorReport[]; surrendered: string[] } {
    const reports: InteriorReport[] = [];
    const surrendered: string[] = [];
    for (const e of [...this.engagements]) {
      const defenderSide: Side = e.attackerSide === "BLUE" ? "RED" : "BLUE";
      // ⚠️ Ours: both broken in one turn, the attack inside is over and the house stays the defender's.
      const attacking = broken.has(e.attackerSide);
      if (!attacking && !broken.has(defenderSide)) continue;
      const units = attacking ? e.attackerUnits : e.defenderUnits;
      if (units.length === 0) continue;
      const building = world.terrain.objects.find((o) => o.id === e.buildingId);
      for (const id of units) {
        const u = this.unit(world, id);
        if (attacking) {
          e.fight.leave((u.soldiers ?? []).map((s) => s.id));
          const tunnel = tunnelOf(world, e.buildingId);
          const door = e.way ?? (building ? this.frontDoor(world, building) : undefined);
          if (tunnel) this.surfaceAttacker(world, tunnel, u, e.way); // up out of a tunnel (decision 137)
          else if (door) moveTo(u, door);
        } else {
          // As morale's surrender does outside (decision 19); the game does the rest of it.
          u.surrendered = true;
          u.routing = false;
          u.neutralized = true;
          u.canOnlyRetreat = false;
          surrendered.push(id);
        }
      }
      const result = e.fight.result();
      reports.push({
        buildingId: e.buildingId,
        attackerSide: e.attackerSide,
        attackerUnits: [...e.attackerUnits],
        defenderUnits: [...e.defenderUnits],
        began: false,
        attackersOut: 0,
        defendersOut: 0,
        defendersWithdrew: 0,
        attackersWithdrew: 0, // the log says they left: not counted twice
        roomsCleared: result.roomsCleared,
        rooms: result.rooms,
        outcome: attacking ? "repulsed" : "cleared",
        brokeOff: attacking ? e.attackerSide : defenderSide,
      });
      this.engagements.splice(this.engagements.indexOf(e), 1);
    }
    return { reports, surrendered };
  }

  /** The forces fighting in a building. */
  fightersIn(buildingId: string): string[] {
    const e = this.engagements.find((x) => x.buildingId === buildingId);
    return e ? [...e.attackerUnits, ...e.defenderUnits] : [];
  }

  /** Is a fight already being fought in this building? */
  fightIn(buildingId: string): boolean {
    return this.engagements.some((e) => e.buildingId === buildingId);
  }

  /**
   * An assault on a force inside a building is going in: the attacker closes
   * on its front door and stands there, and the fight begins as the turn
   * closes. The way to the door is a move like any other.
   */
  goIn(world: InteriorWorld, attacker: Unit, building: MapObject): void {
    // By a breach where its side has one (decision 124) — into a fight already on as well (the author, 2026-11-17).
    const hole = this.holeFor(world, building, attacker);
    const door = this.wayIn(world, building, attacker);
    if (door) moveTo(attacker, door);
    this.entering.set(attacker.id, building.id);
    if (hole) this.byHole.set(attacker.id, hole);
  }

  /** The turn's minute inside every building where one is being fought. */
  resolveTurn(world: InteriorWorld): InteriorReport[] {
    const reports: InteriorReport[] = [];
    const joinedBy = new Map<InteriorEngagement, { facing: Facing; blown: boolean }[]>();
    const started = new Set([...this.startFights(world, joinedBy), ...this.startTunnelFights(world), ...this.startTrenchFights(world)]);
    const { joined, countered } = this.joinFights(world, joinedBy);
    this.entering.clear();
    this.byHole.clear();
    this.byPortal.clear();
    this.aperture.clear();
    this.trenchEntry.clear();
    // Fighting room by room, each side goes on knowing who it is fighting, minute by minute
    // (decision 104: a reserve commits on what its side knows fresh).
    if (world.counterattackInside && world.contact) {
      for (const e of this.engagements) for (const a of e.attackerUnits) for (const d of e.defenderUnits) world.contact(this.unit(world, a), this.unit(world, d));
    }
    // The plans as they stand this turn: grenades, and fall back or hold (decision 101).
    // Below ground (decision 137): no fragmentation grenades unless the plan asks for them (question 9), and a
    // plan changed reaches the men a turn late (question 12) — the defenders always, the attackers once a turn below.
    for (const e of this.engagements) {
      const below = tunnelOf(world, e.buildingId) !== undefined;
      for (const id of e.attackerUnits) {
        const ids = (this.unit(world, id).soldiers ?? []).map((m) => m.id);
        e.fight.setGrenades(ids, (below ? this.planNow(id, (this.wentBelow.get(id) ?? world.turn) < world.turn, world.turn) : this.orders.get(id))?.grenades ?? !below);
      }
      for (const id of e.defenderUnits) {
        const ids = (this.unit(world, id).soldiers ?? []).map((m) => m.id);
        e.fight.setHolds(ids, (below ? this.planNow(id, true, world.turn) : this.orders.get(id))?.fallBack === false);
      }
    }
    const ticks = Math.round(TURN_SECONDS / CLOSE_QUARTERS.tickSeconds);
    for (const e of [...this.engagements]) {
      const tunnel = tunnelOf(world, e.buildingId);
      const trench = trenchOf(world, e.buildingId);
      const building = tunnel || trench ? undefined : world.terrain.objects.find((o) => o.id === e.buildingId);
      // A building brought down over the fight ends it: rubble is ground outside (decision 76).
      if (!tunnel && !trench && (!building || building.kind !== "building")) {
        this.engagements.splice(this.engagements.indexOf(e), 1);
        continue;
      }
      // The way out: a house's front door; a tunnel's, for a defender, the portal farthest from the attack and not sealed;
      // a trench's, back along it toward the end farthest from where the attack went in, a run's bound at most (⚠️ ours).
      const doorOut = (u?: Unit): Point | undefined => (building ? this.frontDoor(world, building) : tunnel ? this.backPortal(world, tunnel, e.way) : trench ? fallBackIn(trench, e.way, u?.position) : undefined);
      const byId = this.soldierIndex(world, e);
      // What happened to the men outside since the last minute comes in with
      // them: a wound from a shell through the roof, bleeding, a man put out.
      for (const m of e.fight.soldiers) {
        const s = byId.get(m.id)?.soldier;
        if (!s || m.out) continue;
        m.damage = Math.max(m.damage, s.damagePoints);
        if (s.neutralized) m.out = true;
      }
      // Counted before anyone leaves, so a force that leaves is reported leaving.
      const withdrewBefore = new Set(e.fight.soldiers.filter((m) => m.withdrew).map((m) => m.id));
      // A force routed, given up, or spent (it may only fall back) leaves the
      // fight; the rest fight on.
      for (const id of [...e.attackerUnits, ...e.defenderUnits]) {
        const u = this.unit(world, id);
        if (u.routing || u.surrendered || (u.neutralized && u.canOnlyRetreat)) {
          e.fight.leave((u.soldiers ?? []).map((s) => s.id));
          const attacking = e.attackerUnits.includes(id);
          e.attackerUnits = e.attackerUnits.filter((a) => a !== id);
          e.defenderUnits = e.defenderUnits.filter((d) => d !== id);
          // Out the way his side came in (decision 124): the breach for an attacker who went in by one.
          // Below ground (decision 137): an attacker up his portal; a defender stays in his own tunnel.
          if (tunnel) { if (attacking) this.surfaceAttacker(world, tunnel, u, e.way); }
          else { const door = (attacking ? e.way : undefined) ?? doorOut(u); if (door) moveTo(u, door); }
        }
      }
      // Who is broken, as the last morale step left them (decision 103).
      if (world.moraleInside) {
        for (const m of e.fight.soldiers) {
          const s = byId.get(m.id)?.soldier;
          if (s?.morale) e.fight.setBroken([m.id], s.morale.state === "broken");
        }
      }
      const damageBefore = new Map(e.fight.soldiers.map((m) => [m.id, m.damage]));
      const grenadesBefore = new Map(e.fight.soldiers.map((m) => [m.id, m.grenades]));
      const outBefore = new Set(e.fight.soldiers.filter((m) => m.out).map((m) => m.id));
      // The screen's playback, when asked: it reads the fight and draws nothing.
      e.fight.keepFrames = this.playback;
      // In a trench, the fire from outside on the defenders holds down the men in the pieces beside the foothold (step 5e).
      e.fight.heldDown = e.foothold ? this.heldDown(world, e, e.foothold.room) : undefined;
      const frames: InteriorFrame[] | undefined = this.playback ? [{ ...e.fight.frame(), shots: [], grenades: [] }] : undefined;
      for (let k = 0; k < ticks && !e.fight.finished; k++) {
        e.fight.tick();
        frames?.push(e.fight.frame());
      }
      let attackersOut = 0, defendersOut = 0, defendersWithdrew = 0, attackersWithdrew = 0, defendersYielded = 0;
      for (const m of e.fight.soldiers) {
        const entry = byId.get(m.id);
        if (!entry) continue;
        this.writeBack(m, damageBefore.get(m.id) ?? 0, outBefore.has(m.id), entry.soldier, entry.unit, world.turn);
        // What he threw this minute, or was passed up the lane, where it is counted (decision 127): the
        // change only — a defender the fight never armed keeps his, and a grenade a man outside gave stays given.
        if (world.ammoSupply && entry.soldier.grenades !== undefined) {
          entry.soldier.grenades = Math.max(0, entry.soldier.grenades + m.grenades - (grenadesBefore.get(m.id) ?? m.grenades));
        }
        if (m.out && !outBefore.has(m.id)) {
          if (m.yielded) defendersYielded++;
          else if (m.side === e.attackerSide) attackersOut++;
          else defendersOut++;
        }
        if (m.withdrew && !withdrewBefore.has(m.id)) {
          if (m.side === e.attackerSide) attackersWithdrew++;
          else defendersWithdrew++;
        }
      }
      for (const id of [...e.attackerUnits, ...e.defenderUnits]) refreshUnitStatus(this.unit(world, id));
      // A defending force whose every man still fighting has left the
      // building stands outside its front door — and has left its
      // preparations behind it, as a force that walks away does (decision 12).
      for (const id of e.defenderUnits) {
        const u = this.unit(world, id);
        const men = fit(u);
        if (men.length > 0 && men.every((s) => e.fight.soldiers.find((m) => m.id === s.id)?.withdrew)) {
          const door = doorOut(u);
          // Down the basement's portal, where most of its men went (decision 137, question 15; ⚠️ ours, the most).
          const down = men.filter((s) => e.fight.soldiers.find((m) => m.id === s.id)?.down).length;
          const cellar = building ? e.fight.plan.basement : undefined;
          const portal = cellar && world.terrain.tunnels?.find((t) => t.id === cellar.tunnelId)?.portals.find((q) => q.id === cellar.portalId);
          if (tunnel) { if (door) this.surface(u, door); } // up another portal; with every other sealed, still below
          else if (portal && cellar && 2 * down > men.length) { moveTo(u, portal.at); u.below = cellar.tunnelId; this.wentBelow.set(u.id, world.turn); }
          else if (door) moveTo(u, door);
          e.defenderUnits = e.defenderUnits.filter((d) => d !== id);
        }
      }
      // An attacking force whose every man still fit has left the fight —
      // broken, one by one (decision 103) — is out of it, at the front door.
      for (const id of e.attackerUnits) {
        const men = fit(this.unit(world, id));
        if (men.length > 0 && men.every((s) => e.fight.soldiers.find((m) => m.id === s.id)?.withdrew)) {
          e.attackerUnits = e.attackerUnits.filter((a) => a !== id);
          if (tunnel) this.surfaceAttacker(world, tunnel, this.unit(world, id), e.way);
        }
      }
      const result = e.fight.result();
      // The foothold secured (Enter a Trench, step 7: "the foothold is secure"): reported the turn it is.
      const foothold = e.foothold && !e.foothold.held && e.fight.isCleared(0, e.foothold.room);
      if (foothold) e.foothold!.held = true;
      // The traps this turn: the fight counts them from its start.
      const trapsWere = this.trapsSeen.get(e) ?? { found: 0, fired: 0 };
      const trapsNow = result.traps && { found: result.traps.found - trapsWere.found, fired: result.traps.fired - trapsWere.fired };
      if (result.traps) this.trapsSeen.set(e, { ...result.traps });
      reports.push({
        buildingId: e.buildingId,
        attackerSide: e.attackerSide,
        attackerUnits: [...e.attackerUnits],
        defenderUnits: [...e.defenderUnits],
        began: started.has(e),
        ...(started.has(e) && e.breached ? { breached: { ...e.breached } } : {}),
        ...(started.has(e) && e.buildingId.startsWith("tunnel:") && e.way ? { portalAt: { ...e.way } } : {}),
        ...(started.has(e) && e.buildingId.startsWith("trench:") && e.way ? { entryAt: { ...e.way } } : {}),
        ...(joined.get(e)?.length ? { joined: joined.get(e) } : {}),
        ...(countered.get(e)?.length ? { counterattacked: countered.get(e) } : {}),
        ...(joinedBy.get(e)?.length ? { joinBreached: joinedBy.get(e) } : {}),
        attackersOut,
        defendersOut,
        defendersWithdrew,
        attackersWithdrew,
        ...(defendersYielded ? { defendersYielded } : {}),
        ...(trapsNow && (trapsNow.found || trapsNow.fired) ? { traps: trapsNow } : {}),
        ...(foothold ? { foothold: true as const } : {}),
        roomsCleared: result.roomsCleared,
        rooms: result.rooms,
        ...(e.fight.finished ? { outcome: result.outcome } : {}),
        ...(frames ? { frames } : {}),
      });
      if (e.fight.finished) {
        this.engagements.splice(this.engagements.indexOf(e), 1);
        // Below ground (decision 137): the attackers come up their portal; a tunnel cleared is mapped, and
        // mapping it "may reveal other hidden entrances" (ATP 3-21.50 (2025), para 5-141) — all of them, ⚠️ ours.
        if (tunnel) {
          for (const id of e.attackerUnits) this.surfaceAttacker(world, tunnel, this.unit(world, id), e.way);
          if (result.outcome === "cleared") {
            for (const p of tunnel.portals) world.portalFound?.(e.attackerSide, tunnel.id, p.id);
            world.tunnelCleared?.(e.attackerSide, tunnel.id);
          }
        }
        // A house cleared over a tunnel's portal: the portal is found (decision 137, question 15 (c)), in
        // its basement, or on the ground floor of a house with no room for stairs down to one.
        const under = building ? this.portalUnder.get(building.id) : undefined;
        if (under && result.outcome === "cleared") for (const q of under) world.portalFound?.(e.attackerSide, q.tunnelId, q.portalId);
      }
    }
    return reports;
  }

  /**
   * New fights: a building a force assaulted into this turn, with the other
   * side's forces inside it. **Only an assault order goes in** (the author,
   * 2026-10-20: "only an assault order goes in, and a force at the walls
   * fights from outside"). Buildings are taken in map order, so a replay
   * starts the same fights.
   */
  private startFights(world: InteriorWorld, joinedBy: Map<InteriorEngagement, { facing: Facing; blown: boolean }[]>): InteriorEngagement[] {
    const begun: InteriorEngagement[] = [];
    const free = (u: Unit) => !this.inFight(u.id) && !u.surrendered && fit(u).length > 0;
    for (const b of world.terrain.objects) {
      if (b.kind !== "building" || b.footprint.shape !== "polygon") continue;
      if (this.engagements.some((e) => e.buildingId === b.id)) continue;
      const attackers = world.units.filter(
        (u) => this.entering.get(u.id) === b.id && free(u) && u.kind === "infantry" && !u.neutralized && !u.routing,
      );
      if (attackers.length === 0) continue;
      const attackerSide0 = attackers[0]!.side;
      const pts = b.footprint.points;
      const defenders = world.units.filter(
        (u) => free(u) && u.side !== attackerSide0 && (u.kind === "infantry" || u.kind === "command") && pointInPolygon(u.position, pts),
      );
      if (defenders.length === 0) continue;
      const defenderSide: Side = attackerSide0 === "BLUE" ? "RED" : "BLUE";
      const plan = this.plan(world, b);
      // The way in (decision 124): the first assaulting force's, a breach or the front door.
      const hole = this.liveHole(b.id, this.byHole.get(attackers[0]!.id));
      if (plan.outsideDoors.length === 0 && !hole) continue; // no way in
      const rng = new Rng(unitSeed(world.seed, `interior:${b.id}:${world.turn}`));
      // Unless otherwise planned, one defender a room (✅ the author,
      // 2026-10-20). ⚠️ Ours: a defender in a position he prepared (one
      // with a front, decision 85) holds them prepared.
      const prepared = defenders.some((u) => u.front !== undefined);
      // At the windows facing the enemy, unless otherwise planned (decision
      // 98). ⚠️ Ours: the enemy is the assault, where it stands at the door,
      // seen from the building's middle — what the defender has in front of him.
      // A breach blown as they go in catches the defence watching the front door (decision 124: nobody's watch changes).
      const frontDoor = hole && !hole.blown ? this.frontDoor(world, b) : undefined;
      const toward = world.windowFire ? this.toward(b, plan, frontDoor ? [frontDoor] : attackers.map((u) => u.position)) : undefined;
      // A force's orders where it gave any (decision 101); the defaults, drawn as they always were, where none did.
      const defence = defenders.some((u) => this.orders.get(u.id)?.holdStoreys !== undefined || this.orders.get(u.id)?.atWindows === false)
        ? plannedDefence(
            plan,
            defenders.map((u) => {
              const order = this.orders.get(u.id);
              // Storeys as the order counts them, from the ground floor, -1 a basement (the plan's first where there is one).
              const storeys = order?.holdStoreys?.map((k) => k + groundOf(plan)).filter((k) => k >= 0 && k < plan.storeys.length);
              return { ids: fit(u).map((s) => s.id), ...(storeys?.length ? { storeys } : {}), atWindows: order?.atWindows ?? true };
            }),
            rng,
            prepared,
            toward,
          )
        : defaultDefence(plan, defenders.flatMap((u) => fit(u).map((s) => s.id)), rng, prepared, toward);
      // Forces going in at once by a breach of their own on another wall (the
      // author, 2026-11-17) come in by it, as forces joining do; the rest by the first force's way.
      const firstEntry = this.orders.get(attackers[0]!.id)?.entry;
      const ownWay = (u: Unit) => {
        const h = this.liveHole(b.id, this.byHole.get(u.id));
        return h && h.cell !== hole?.cell && firstEntry !== "top" ? h : undefined;
      };
      const apart = new Map(attackers.slice(1).flatMap((u) => { const h = ownWay(u); return h ? [[u.id, h] as const] : []; }));
      const teams: string[][] = [];
      const security: string[] = [];
      const squads: number[] = [];
      attackers.filter((u) => !apart.has(u.id)).forEach((u, k) => {
        const s = this.stackOf(u);
        teams.push(...s.teams);
        squads.push(...s.teams.map(() => k));
        security.push(...s.security);
      });
      const attackerSide: Side = defenderSide === "BLUE" ? "RED" : "BLUE";
      // Unless otherwise planned (✅ the author, 2026-10-20): by the front
      // door, a grenade into each room first (the drill's "FRAG OUT", TC
      // 3-21.76 (2025), 07-SQD-D9509, step 2), in teams of four. Planned
      // (decision 101): the way in is the first assaulting force's
      // (⚠️ ours, when two go in at once with different plans); the roof needs stairs.
      const first = this.orders.get(attackers[0]!.id);
      const stairs = plan.stairwell !== null && plan.storeys.length - groundOf(plan) > 1;
      const entry = stairs && (first?.entry === "top" || first?.entry === "stair") ? first.entry : "door";
      const expects = defenders.map((u) => this.orders.get(u.id)?.expects).find((x) => x !== undefined);
      // The breach (decision 124): blown now if still a charge — the room
      // behind stunned — and gone in by; the hole stays a way in after.
      const breach = hole && entry !== "top" ? hole.cell : undefined;
      const stuns = hole !== undefined && breach !== undefined && this.blow(world, b, hole);
      // The basement's portal (decision 137, question 15): a way out for a defender whose side's tunnel it is, not sealed.
      const cellar = plan.basement;
      const basementOpen = !!cellar && cellar.side === defenderSide && !world.portalSealed?.(cellar.tunnelId, cellar.portalId);
      const fight = new InteriorFight({ plan, attack: { entry, grenades: true, teams, squads, ...(security.length ? { security } : {}), ...(breach !== undefined ? { breach, blast: stuns } : {}) }, defence, attackerSide, ...(basementOpen ? { basementOpen } : {}), ...(expects ? { defenderExpects: expects } : {}), ...(world.counterattackInside ? { defenderRetakes: true } : {}), ...(world.ammoSupply ? { ammo: this.ammoFor(world, b.id) } : {}) }, rng);
      const opened: { facing: Facing; blown: boolean }[] = [];
      for (const u of attackers) {
        const h = apart.get(u.id);
        if (!h) continue;
        const s = this.stackOf(u);
        const blast = this.blow(world, b, h);
        fight.join(s.teams, s.security, { breach: h.cell, blast });
        opened.push({ facing: h.facing, blown: blast });
      }
      // Wounds already taken outside come in with the men.
      const index = this.soldierIndex(world, { attackerUnits: attackers.map((u) => u.id), defenderUnits: defenders.map((u) => u.id) });
      for (const m of fight.soldiers) {
        const s = index.get(m.id)?.soldier;
        if (s) m.damage = s.damagePoints;
      }
      // Fighting room by room, each side knows who it is fighting.
      if (world.contact) for (const a of attackers) for (const d of defenders) world.contact(a, d);
      const e: InteriorEngagement = {
        buildingId: b.id,
        fight,
        attackerSide,
        attackerUnits: attackers.map((u) => u.id),
        defenderUnits: defenders.map((u) => u.id),
        startedTurn: world.turn,
        ...(hole && breach !== undefined ? { way: this.streetPoint(plan, hole.cell), wayCell: hole.cell, breached: { facing: hole.facing, blown: stuns } } : {}),
      };
      this.engagements.push(e);
      begun.push(e);
      if (opened.length) joinedBy.set(e, opened);
    }
    return begun;
  }

  /**
   * New fights below ground (decision 137): a tunnel a force went down to
   * clear this turn, its occupants known or not (question 6, para 5-7: "The
   * size and scope of the underground facility is unknown upon entry"). A
   * tunnel with nobody in it is still cleared, passage by passage. By the
   * portal the first force went down; the defence by default, at the turns,
   * junctions and chambers. Tunnels in the map's order, so a replay starts
   * the same fights.
   */
  private startTunnelFights(world: InteriorWorld): InteriorEngagement[] {
    const begun: InteriorEngagement[] = [];
    const free = (u: Unit) => !this.inFight(u.id) && !u.surrendered && fit(u).length > 0;
    for (const t of world.terrain.tunnels ?? []) {
      const place = tunnelPlace(t.id);
      if (this.engagements.some((e) => e.buildingId === place)) continue;
      const attackers = world.units.filter((u) => this.entering.get(u.id) === place && free(u) && u.kind === "infantry" && !u.neutralized && !u.routing && !u.below);
      if (attackers.length === 0) continue;
      const attackerSide = attackers[0]!.side;
      const defenders = world.units.filter((u) => free(u) && u.side !== attackerSide && u.below === t.id && (u.kind === "infantry" || u.kind === "command"));
      const plan = this.tunnelPlan(world, t);
      const k = t.portals.findIndex((p) => p.id === this.byPortal.get(attackers[0]!.id));
      if (k < 0) continue;
      const rng = new Rng(unitSeed(world.seed, `interior:${place}:${world.turn}`));
      const prepared = defenders.some((u) => u.front !== undefined);
      const atBunker = (u: Unit) => t.portals.findIndex((p) => p.bunker && distance(u.position, p.at) <= BUNKER.buriedReachM);
      const inBunker = defenders.filter((u) => atBunker(u) >= 0);
      const rest = defenders.filter((u) => atBunker(u) < 0);
      // The men at a buried bunker's loopholes fight from its chamber, by the portal (decision 137); the rest as the default posts them.
      const defence = [
        ...inBunker.flatMap((u) => bunkerPosts(plan, plan.underground!.portals[atBunker(u)]!.cell, fit(u).map((m) => m.id))),
        ...defaultDefence(plan, rest.flatMap((u) => fit(u).map((m) => m.id)), rng, prepared),
      ];
      const teams: string[][] = [];
      const security: string[] = [];
      const squads: number[] = [];
      attackers.forEach((u, i) => {
        const st = this.stackOf(u);
        teams.push(...st.teams);
        squads.push(...st.teams.map(() => i));
        security.push(...st.security);
      });
      // Grenades as the plan says, set each minute (resolveTurn); none unless it asks (question 9).
      const traps = this.trapsOf(plan, defenders);
      // A buried bunker gone into by its drill (the author, 2026-12-31): a grenade in through the aperture first.
      const aperture = attackers.some((u) => this.aperture.has(u.id));
      const fight = new InteriorFight({ plan, attack: { entry: "door", grenades: false, teams, squads, ...(security.length ? { security } : {}), breach: plan.outsideDoors[k]!, blast: false, ...(aperture ? { aperture: true } : {}) }, defence, attackerSide, ...(world.counterattackInside ? { defenderRetakes: true } : {}), ...(traps.length ? { traps } : {}) }, rng);
      const index = this.soldierIndex(world, { attackerUnits: attackers.map((u) => u.id), defenderUnits: defenders.map((u) => u.id) });
      for (const m of fight.soldiers) {
        const sd = index.get(m.id)?.soldier;
        if (sd) m.damage = sd.damagePoints;
      }
      for (const u of attackers) { u.below = t.id; this.wentBelow.set(u.id, world.turn); }
      if (world.contact) for (const a of attackers) for (const d of defenders) world.contact(a, d);
      const e: InteriorEngagement = {
        buildingId: place,
        fight,
        attackerSide,
        attackerUnits: attackers.map((u) => u.id),
        defenderUnits: defenders.map((u) => u.id),
        startedTurn: world.turn,
        way: { ...t.portals[k]!.at },
        wayCell: plan.outsideDoors[k]!,
      };
      this.engagements.push(e);
      begun.push(e);
    }
    return begun;
  }

  /**
   * New fights in trenches (decision 137, question 14 (c)): a trench a force
   * assaulted into this turn, with the other side's forces in it — a force
   * within its reach (`trenchAt`). Enter a Trench to Secure a Foothold (ATP
   * 3-21.71 (2024), app. C): over its side at the entry point, the first
   * force's, "FRAG OUT", grenades in first (step 5b), and teams in "back-to-back",
   * clearing "to the first corner or intersection" (step 5b), the foothold;
   * then "NEXT TEAM IN" (step 6). Past the foothold the drill names "the
   * platoon actions to clear a trench line" and does not give them: ⚠️ ours,
   * the house drill's, segment by segment. The defence by default, a man a
   * segment. Trenches in the map's order, so a replay starts the same fights.
   */
  private startTrenchFights(world: InteriorWorld): InteriorEngagement[] {
    const begun: InteriorEngagement[] = [];
    const free = (u: Unit) => !this.inFight(u.id) && !u.surrendered && fit(u).length > 0;
    for (const tr of world.terrain.trenches ?? []) {
      const place = trenchPlace(tr.id);
      if (this.engagements.some((e) => e.buildingId === place)) continue;
      const attackers = world.units.filter((u) => this.entering.get(u.id) === place && free(u) && u.kind === "infantry" && !u.neutralized && !u.routing && !u.below);
      if (attackers.length === 0) continue;
      const attackerSide = attackers[0]!.side;
      const defenders = world.units.filter((u) => free(u) && u.side !== attackerSide && !u.below && (u.kind === "infantry" || u.kind === "command") && trenchAt(world.terrain, u.position)?.id === tr.id);
      if (defenders.length === 0) continue;
      const entry = this.trenchEntry.get(attackers[0]!.id)!;
      const plan = this.trenchPlan(world, tr);
      const door = openTrench(plan, entry.at, entry.from);
      const rng = new Rng(unitSeed(world.seed, `interior:${place}:${world.turn}`));
      const prepared = defenders.some((u) => u.front !== undefined);
      const defence = defaultDefence(plan, defenders.flatMap((u) => fit(u).map((m) => m.id)), rng, prepared);
      const teams: string[][] = [];
      const security: string[] = [];
      const squads: number[] = [];
      attackers.forEach((u, i) => {
        const st = this.stackOf(u);
        teams.push(...st.teams);
        squads.push(...st.teams.map(() => i));
        security.push(...st.security);
      });
      const grenades = this.orders.get(attackers[0]!.id)?.grenades ?? true;
      const fight = new InteriorFight({ plan, attack: { entry: "door", grenades, teams, squads, ...(security.length ? { security } : {}), breach: door, blast: false }, defence, attackerSide, ...(world.counterattackInside ? { defenderRetakes: true } : {}), ...(world.ammoSupply ? { ammo: this.ammoFor(world, place) } : {}) }, rng);
      const index = this.soldierIndex(world, { attackerUnits: attackers.map((u) => u.id), defenderUnits: defenders.map((u) => u.id) });
      for (const m of fight.soldiers) {
        const sd = index.get(m.id)?.soldier;
        if (sd) m.damage = sd.damagePoints;
      }
      if (world.contact) for (const a of attackers) for (const d of defenders) world.contact(a, d);
      const e: InteriorEngagement = {
        buildingId: place,
        fight,
        attackerSide,
        attackerUnits: attackers.map((u) => u.id),
        defenderUnits: defenders.map((u) => u.id),
        startedTurn: world.turn,
        way: this.cellPoint(plan, [door - 1, door + 1, door - plan.width, door + plan.width].find((j) => plan.storeys[0]!.cells[j] === CELL_KIND.outside)!),
        wayCell: door,
        foothold: { room: [door - 1, door + 1, door - plan.width, door + plan.width].map((j) => plan.storeys[0]!.roomOf[j]!).find((r) => r >= 0)!, held: false },
      };
      this.engagements.push(e);
      begun.push(e);
    }
    return begun;
  }

  /**
   * Who in a trench's fight is held down by the fire on the map (decision
   * 137, question 14, the author's ruling of 2027-01-01: "Suppress the
   * corners"): the base of fire "shift[s] fire away from entry point and
   * continues to suppress adjacent enemy positions" (Enter a Trench, step 5e,
   * ATP 3-21.71 (2024), app. C). The pieces that meet the foothold's run, and
   * each defender at his force's aim under suppression (`suppressionAccuracy`,
   * the map's figures). ⚠️ Ours: the pieces, and its aim alone.
   */
  private heldDown(world: InteriorWorld, e: InteriorEngagement, foothold: number): InteriorFight["heldDown"] {
    const accuracy = new Map<string, number>();
    for (const id of e.defenderUnits) {
      const u = this.unit(world, id);
      const factor = suppressionAccuracy(u);
      if (factor < 1) for (const s of u.soldiers ?? []) accuracy.set(s.id, factor);
    }
    if (accuracy.size === 0) return undefined;
    // The pieces met through the cuts (the door cells) at the foothold's ends.
    const plan = e.fight.plan, { roomOf, cells } = plan.storeys[0]!, w = plan.width;
    const around = (i: number) => {
      const x = i % w;
      return [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w].filter((j) => j >= 0 && j < cells.length);
    };
    const seen = new Set<number>(), queue: number[] = [];
    for (let i = 0; i < roomOf.length; i++) {
      if (roomOf[i] === foothold) for (const j of around(i)) if (cells[j] === CELL_KIND.door && !seen.has(j)) { seen.add(j); queue.push(j); }
    }
    const rooms = new Set<number>();
    for (let h = 0; h < queue.length; h++) {
      for (const j of around(queue[h]!)) {
        if (cells[j] === CELL_KIND.door) { if (!seen.has(j)) { seen.add(j); queue.push(j); } }
        else if (roomOf[j]! >= 0 && roomOf[j] !== foothold) rooms.add(roomOf[j]!);
      }
    }
    return { rooms, accuracy };
  }

  /**
   * The booby traps the defenders below have placed (decision 137, question
   * 11): a force that may lay charges (decision 16) puts the charges it
   * carries at the portals and junctions, `trapSites`' order, as the fight
   * begins; they are spent. A force whose charges are not counted
   * (`charges` unset, as without the ammunition rule) fills every site. ⚠️ Ours: placed at the start, and spent
   * whatever becomes of them.
   */
  private trapsOf(plan: FloorPlan, defenders: readonly Unit[]): number[] {
    const sites = trapSites(plan);
    const traps: number[] = [];
    for (const u of defenders) {
      if (!u.canLayCharges) continue;
      const n = Math.min(sites.length - traps.length, u.charges ?? sites.length);
      traps.push(...sites.slice(traps.length, traps.length + n));
      if (u.charges !== undefined) u.charges -= n;
    }
    return traps;
  }

  /** A tunnel's way out for its defender (decision 137): the portal not sealed farthest from the attack's. */
  private backPortal(world: InteriorWorld, tunnel: Tunnel, attack: Point | undefined): Point | undefined {
    let best: Point | undefined, far = -1;
    for (const p of tunnel.portals) {
      if (world.portalSealed?.(tunnel.id, p.id)) continue;
      const d = attack ? distance(attack, p.at) : 0;
      if (d > far) { far = d; best = p.at; }
    }
    return best && { ...best };
  }

  /** The way the enemy is from a building, in its grid's own axes. */
  private toward(b: MapObject, plan: FloorPlan, enemy: readonly Point[]): { x: number; y: number } | undefined {
    if (enemy.length === 0 || b.footprint.shape !== "polygon") return undefined;
    const pts = b.footprint.points;
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const dx = enemy.reduce((s, p) => s + p.x, 0) / enemy.length - cx;
    const dy = enemy.reduce((s, p) => s + p.y, 0) / enemy.length - cy;
    return { x: dx * plan.axis.x + dy * plan.axis.y, y: -dx * plan.axis.y + dy * plan.axis.x };
  }

  /**
   * Forces of the attacking side that assaulted into a building where their
   * side is already clearing it join the fight (decision 99, the author,
   * 2026-10-20): new teams of four at the front door as the turn closes,
   * by the defaults the fight began with. In unit order, so a replay joins
   * the same. A defending side's force counterattacks in (decision 104):
   * new teams at the front door, clearing the attacker's rooms back.
   */
  private joinFights(world: InteriorWorld, joinedBy: Map<InteriorEngagement, { facing: Facing; blown: boolean }[]>): { joined: Map<InteriorEngagement, string[]>; countered: Map<InteriorEngagement, string[]> } {
    const joined = new Map<InteriorEngagement, string[]>();
    const countered = new Map<InteriorEngagement, string[]>();
    for (const u of world.units) {
      const buildingId = this.entering.get(u.id);
      if (buildingId === undefined || this.inFight(u.id)) continue;
      const e = this.engagements.find((x) => x.buildingId === buildingId);
      if (!e || e.fight.finished) continue;
      if (u.kind !== "infantry" || u.neutralized || u.routing || u.surrendered) continue;
      const men = fit(u);
      if (men.length === 0) continue;
      if (u.side !== e.attackerSide) {
        if (!world.counterattackInside) continue;
        e.fight.counterJoin(this.teamsOf(u));
        for (const m of e.fight.soldiers) {
          const s = men.find((x) => x.id === m.id);
          if (s) m.damage = s.damagePoints;
        }
        e.defenderUnits.push(u.id);
        if (world.contact) for (const a of e.attackerUnits) world.contact(u, this.unit(world, a));
        countered.set(e, [...(countered.get(e) ?? []), u.id]);
        continue;
      }
      // A fight entered from the roof is joined only by its hatch, which this does not model (decision 101).
      if (e.fight.entryWay === "top") continue;
      const s = this.stackOf(u);
      // Below ground (decision 137): down the portal it came to.
      const tunnel = tunnelOf(world, e.buildingId);
      if (tunnel) {
        const plan = this.tunnelPlan(world, tunnel);
        const k = tunnel.portals.findIndex((p) => p.id === this.byPortal.get(u.id));
        e.fight.join(s.teams, s.security, k >= 0 ? { breach: plan.outsideDoors[k]!, blast: false } : undefined);
        u.below = tunnel.id;
        this.wentBelow.set(u.id, world.turn);
        for (const m of e.fight.soldiers) {
          const x = men.find((y) => y.id === m.id);
          if (x) m.damage = x.damagePoints;
        }
        e.attackerUnits.push(u.id);
        if (world.contact) for (const d of e.defenderUnits) world.contact(u, this.unit(world, d));
        joined.set(e, [...(joined.get(e) ?? []), u.id]);
        continue;
      }
      // By a breach of its own other than the fight's way (the author, 2026-11-17): blown as it goes in, the room behind stunned.
      const own = this.liveHole(e.buildingId, this.byHole.get(u.id));
      const hole = own && own.cell !== e.wayCell ? own : undefined;
      const building = hole && world.terrain.objects.find((o) => o.id === e.buildingId);
      if (hole && building) {
        const blast = this.blow(world, building, hole);
        e.fight.join(s.teams, s.security, { breach: hole.cell, blast });
        joinedBy.set(e, [...(joinedBy.get(e) ?? []), { facing: hole.facing, blown: blast }]);
      } else e.fight.join(s.teams, s.security);
      // Wounds already taken outside come in with the men.
      for (const m of e.fight.soldiers) {
        const s = men.find((x) => x.id === m.id);
        if (s) m.damage = s.damagePoints;
      }
      e.attackerUnits.push(u.id);
      if (world.contact) for (const d of e.defenderUnits) world.contact(u, this.unit(world, d));
      joined.set(e, [...(joined.get(e) ?? []), u.id]);
    }
    return { joined, countered };
  }

  /**
   * An attacking force's stack (drill audit, I5): its fit men other than
   * its leaders in teams of four, a remainder of three clearing as a team of
   * its own — "the base element … remains the four-Soldier fire team" (ATP
   * 3-06.11 (2024), para C-79). The leaders, who "do not get into stacks,
   * except under extreme circumstances" (C-108), and a remainder of one or
   * two follow as security. A force with no man to stack but its leader
   * stacks him. ⚠️ Ours: three clears, two does not.
   */
  private stackOf(u: Unit): { teams: string[][]; security: string[] } {
    const men = fit(u);
    const rank = men.filter((s) => !s.leader).map((s) => s.id);
    const leaders = men.filter((s) => s.leader).map((s) => s.id);
    if (!rank.length) return { teams: leaders.length ? [leaders] : [], security: [] };
    const teams: string[][] = [];
    for (let k = 0; k < rank.length; k += 4) teams.push(rank.slice(k, k + 4));
    const last = teams[teams.length - 1]!;
    const odd = teams.length > 1 && last.length < 3 ? teams.pop()! : [];
    return { teams, security: [...leaders, ...odd] };
  }

  /**
   * A force's fit men in teams of four: doctrine's stack (TC 3-21.76 (2025),
   * 07-SQD-D9509), for a defender's counterattack (decision 104). Not a
   * plan's to change (the author, 2026-10-20): smaller teams measured
   * quicker for nothing (balance.md).
   */
  private teamsOf(u: Unit): string[][] {
    const size = 4;
    const ids = fit(u).map((s) => s.id);
    const teams: string[][] = [];
    for (let k = 0; k < ids.length; k += size) teams.push(ids.slice(k, k + size));
    return teams;
  }

  /** How a fight going on in a building was entered: by the door, or from the roof. */
  entryIn(buildingId: string): "door" | "top" | "stair" | undefined {
    return this.engagements.find((e) => e.buildingId === buildingId)?.fight.entryWay;
  }

  /** The side attacking in a building's fight, if one is going on there. */
  attackerSideIn(buildingId: string): Side | undefined {
    return this.engagements.find((e) => e.buildingId === buildingId)?.attackerSide;
  }

  /**
   * A fight's ammunition (decision 127): each man's own grenades as he goes
   * in, and the open lane's supply — a grenade from a man of his force who
   * is not in the fight, else from `world.ammoSupply.outside`.
   */
  private ammoFor(world: InteriorWorld, buildingId: string): { grenadesOf: (id: string) => number; laneSupply: (id: string) => boolean } {
    const owner = (id: string) => world.units.find((u) => u.soldiers?.some((s) => s.id === id));
    return {
      grenadesOf: (id) => owner(id)?.soldiers?.find((s) => s.id === id)?.grenades ?? CLOSE_QUARTERS.grenadesEach,
      laneSupply: (id) => {
        const unit = owner(id);
        if (!unit) return false;
        const e = this.engagements.find((x) => x.buildingId === buildingId);
        const inside = new Set((e?.fight.soldiers ?? []).filter((m) => !m.withdrew).map((m) => m.id));
        const donor = (unit.soldiers ?? []).find((s) => !inside.has(s.id) && (s.grenades ?? 0) > 0);
        if (donor) { donor.grenades = (donor.grenades ?? 0) - 1; return true; }
        return world.ammoSupply?.outside(unit.side, buildingId) ?? false;
      },
    };
  }

  private unit(world: InteriorWorld, id: string): Unit {
    return world.units.find((u) => u.id === id)!;
  }

  private soldierIndex(world: InteriorWorld, e: { attackerUnits: string[]; defenderUnits: string[] }): Map<string, { soldier: Soldier; unit: Unit }> {
    const out = new Map<string, { soldier: Soldier; unit: Unit }>();
    for (const id of [...e.attackerUnits, ...e.defenderUnits]) {
      const u = this.unit(world, id);
      for (const s of u.soldiers ?? []) out.set(s.id, { soldier: s, unit: u });
    }
    return out;
  }

  /**
   * A man's wounds this minute inside, onto the man outside — what he took
   * here, added to what he has, as `units.ts` floors a wound (decision 26).
   */
  private writeBack(m: InteriorFight["soldiers"][number], damageBefore: number, wasOut: boolean, s: Soldier, u: Unit, turn: number): void {
    const taken = m.damage - damageBefore;
    if (taken > 0) {
      if (s.damagePoints < CASUALTY_RULES.bleedingThreshold && s.damagePoints + taken >= CASUALTY_RULES.bleedingThreshold) s.bleedingSinceTurn = turn;
      s.damagePoints += taken;
      if (m.wound) s.wound = m.wound;
      u.hitThisTurn = true;
    }
    if (m.out && !wasOut && !m.withdrew && !s.neutralized) {
      s.neutralized = true;
      if (m.yielded) s.captured = true; // a prisoner: out of the battle, not hit (decision 103)
      if (m.wound) s.wound = m.wound;
      if (m.outBy) s.outBy = m.outBy;
      if (!m.yielded) u.hitThisTurn = true;
    }
  }
}

/**
 * Men at a buried bunker's loopholes (decision 137): in the room its portal
 * opens into, nearest the portal first, a man a cell, prepared.
 */
function bunkerPosts(plan: FloorPlan, door: number, ids: readonly string[]): DefenderPost[] {
  const w = plan.width, s = plan.storeys[0]!;
  const into = [door - 1, door + 1, door - w, door + w].find((c) => c >= 0 && c < s.cells.length && s.cells[c] === CELL_KIND.floor);
  if (into === undefined) return [];
  const room = s.roomOf[into]!;
  const dx = door % w, dy = Math.floor(door / w);
  const cells: number[] = [];
  for (let c = 0; c < s.cells.length; c++) if (s.roomOf[c] === room && s.cells[c] === CELL_KIND.floor) cells.push(c);
  const d2 = (c: number) => (c % w - dx) * (c % w - dx) + (Math.floor(c / w) - dy) * (Math.floor(c / w) - dy);
  cells.sort((a, b) => d2(a) - d2(b) || a - b);
  return ids.map((id, i) => ({ id, storey: 0, cell: cells[Math.min(i, cells.length - 1)]!, prepared: true }));
}
