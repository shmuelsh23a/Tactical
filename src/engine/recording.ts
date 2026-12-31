import { SHELL_COVERS, type Fuze, type ShellCover } from "./data/explosives.js";
import type { Point } from "./geometry.js";
import type {
  BreachTarget,
  Echelon,
  Mine,
  MovementMode,
  ObservationSector,
  PendingFireMission,
  PortalRef,
  Side,
  SmokeScreen,
  Unit,
} from "./types.js";
import type { SmokeSource } from "./data/smoke.js";
import type { InteriorPlan, InteriorReport } from "./interior/coupling.js";
import type { AmmunitionReport } from "./ammunition.js";
import type {
  DirectFireOptions,
  DirectFireResult,
  WeaponClass,
} from "./combat/directFire.js";
import type { DirectExplosiveResult } from "./combat/explosives.js";
import type { IndirectFireResult } from "./combat/indirectFire.js";
import type { AssaultResult } from "./combat/assault.js";
import type { DetectionResult, Observation } from "./combat/detection.js";
import {
  Game,
  type BelowMoveReport,
  type ChargeWorkReport,
  type MoveResult,
  type Phase,
  type RegisteredTarget,
  type FireAllotment,
  type ReinforcementOption,
  type FireMethod,
  type FireMission,
  type SmokeOrder,
  type WithCoveringFire,
  type DisengagementPlan,
} from "./game.js";
import { stateDigest } from "./digest.js";
import type { MoraleReport } from "./morale.js";
import type { RuleVariants } from "./data/variants.js";
import type { StandingOrder, StandingOrderExecution } from "./orders.js";
import type { MapLineKind, Terrain, TunnelMobility } from "./terrain.js";
import { OBJECT_HEIGHT_M, SLOPE } from "./data/terrain.js";
import { ATTACKER_BREAK_BEFORE_66, NERVE_IN_OPEN_BEFORE_66 } from "./data/morale.js";
import { LETHALITIES, type Lethality } from "./data/lethality.js";
import { ARMOUR_FIGURES, VEHICLE_CLASSES, type ArmourFigures, type VehicleClass } from "./data/armor.js";

/**
 * Battle recording (הקלטת קרב).
 *
 * A game is fully determined by its seed and the ordered list of actions taken
 * on it — that is the whole point of drawing every random outcome from one
 * seeded {@link Rng}. So a recording stores exactly that, and replaying it
 * reproduces the game state for state, down to the generated ids.
 *
 * This is the foundation for the debrief tool, and the same property is what
 * will let networked clients agree on an outcome without shipping state.
 */

export type RecordedAction =
  | { kind: "addUnit"; unit: Unit }
  | { kind: "addMine"; mine: Omit<Mine, "id"> }
  | { kind: "beginTurn" }
  | { kind: "advancePhase" }
  | { kind: "advanceToPhase"; target: Phase }
  | { kind: "uavSweep"; uavKey: string; footprintCenter: Point; viewer: Side }
  | {
      kind: "queueIndirectFire";
      weaponKey: string;
      side: Side;
      target: Point;
      opts: { firingFrom?: Point; observedByUav?: boolean; rounds?: number; fuze?: Fuze };
    }
  | {
      kind: "callForFire";
      weaponKey: string;
      side: Side;
      target: Point;
      /** `roundsForEffect` is absent only from a recording made before decision 36. */
      opts: { firingFrom?: Point; fuze?: Fuze; observedByUav?: boolean; method?: FireMethod; roundsForEffect?: number };
    }
  | { kind: "checkFire"; side: Side }
  // Mission planning, before the first turn (rules decision 38).
  | { kind: "registerTarget"; side: Side; weapon: string; at: Point }
  | { kind: "designateObservationPost"; unitId: string }
  | { kind: "designateBreachElement"; unitId: string; on: boolean }
  | { kind: "placeCache"; side: Side; at: Point; forUnitId?: string }
  | { kind: "removeCache"; side: Side; cacheId: string }
  | { kind: "designateAmmoBearers"; unitId: string; on: boolean }
  | { kind: "prepareAlternatePosition"; unitId: string; at: Point }
  | { kind: "deployInPosition"; unitId: string; at: Point; front: number }
  /**
   * A commander made a fire team out of part of a force (rules decision
   * 89). The new force's id is recorded rather than derived, so a replay
   * cannot drift from it.
   */
  | { kind: "detachTeam"; unitId: string; soldierIds: string[]; opts: { id: string; name?: string; echelon?: Echelon } }
  | { kind: "moveUnit"; unitId: string; to: Point; mode: MovementMode }
  | { kind: "fire"; attackerId: string; targetId: string; opts: DirectFireOptions }
  | {
      kind: "fireExplosive";
      weaponKey: string;
      attackerId: string;
      targetId: string;
      opts: { hasLineOfSight?: boolean; collateralIds?: string[] };
    }
  | { kind: "assault"; attackerId: string; defenderId: string; grenades: number }
  /** Down a tunnel's portal to clear it (decision 137). */
  | { kind: "clearTunnel"; unitId: string; tunnelId: string; portalId: string }
  | { kind: "moveBelow"; unitId: string; tunnelId: string | null; portalId: string | null }
  | { kind: "deploySmoke"; source: SmokeSource; side: Side; center: Point; radius: number }
  | { kind: "issueOrders"; unitId: string; commanderPosition?: Point }
  | { kind: "setStandingOrder"; unitId: string; order: Omit<StandingOrder, "issuedTurn"> }
  | { kind: "executeStandingOrders"; side: Side }
  | { kind: "setCamouflage"; unitId: string; on: boolean }
  /** Null calls the work off; the charge itself is derived, not recorded. */
  | { kind: "layCharge"; unitId: string; type: Mine["type"] | "breach" | "seal" | null; breach?: BreachTarget; portal?: PortalRef }
  /** חיפוי: the shots it goes on to take are derived by the replay. */
  | { kind: "setCovering"; unitId: string; on: boolean; weapon: WeaponClass }
  | { kind: "setScouting"; unitId: string; on: boolean }
  /** A force's plan for a fight inside a building (rules decision 101). */
  | { kind: "setInteriorPlan"; unitId: string; plan: InteriorPlan }
  /** A defending force's disengagement criteria (rules decision 107); null calls them off. */
  | { kind: "setDisengagement"; unitId: string; plan: DisengagementPlan | null }
  | {
      kind: "setObservationSector";
      unitId: string;
      /** Null releases the force to watch all round. */
      sector: ObservationSector | null;
    };

/**
 * Why a file could not be taken as a recording at all — before any action in
 * it is replayed. Kept as data rather than as a sentence so the app can say it
 * in the player's language; the `message` is for whoever reads a stack trace.
 */
export type RecordingProblem =
  /** Saved by a format this engine does not read. */
  | { kind: "unsupportedVersion"; version: number }
  /** Not shaped like a recording: `field` is missing or of the wrong type. */
  | { kind: "malformed"; field: string }
  /**
   * The ground it carries is damaged: `field` is the path to the first bad
   * value (`terrain.objects[3].footprint`). Checked at load because nothing
   * else reads the whole of it until the debrief draws it.
   */
  | { kind: "malformedTerrain"; field: string };

export class RecordingError extends Error {
  constructor(readonly problem: RecordingProblem) {
    super(
      problem.kind === "unsupportedVersion"
        ? `Unsupported recording version: ${problem.version}`
        : problem.kind === "malformed"
          ? `Not a recording: ${problem.field} is missing or malformed`
          : `The recording's ground is damaged at ${problem.field}`,
    );
  }
}

/**
 * What a fire mission fired for effect before rules decision 36 split the
 * default by weapon. A recording from then carries no number, in its
 * allotments or its calls for fire, and fired this.
 */
const LEGACY_ROUNDS_FOR_EFFECT = 6;

/**
 * Whether a recording was made before rules decision 36: it lacks the
 * decision 37 flag, which every later game writes while the rule is on, and
 * it is on by default. An allotment's own number says nothing either way —
 * one could be set before the decision too — and `withLegacyRounds` fills in
 * only the ones that are missing. What it misreads is a later game played
 * with the rule switched off, which only the harness plays and none is saved
 * from.
 */
function madeBeforeDecision36(recording: GameRecording): boolean {
  return recording.fireSupportByEchelon === undefined;
}

/** Allotments from a recording, with the number a pre-decision-36 one was played with. */
function withLegacyRounds(fireSupport: Partial<Record<Side, FireAllotment[]>>): Partial<Record<Side, FireAllotment[]>> {
  for (const list of Object.values(fireSupport)) {
    if (!Array.isArray(list)) continue;
    for (const a of list) if (a && a.roundsForEffect === undefined) a.roundsForEffect = LEGACY_ROUNDS_FOR_EFFECT;
  }
  return fireSupport;
}

/**
 * The header of a recording, checked before a game is built from it: anything
 * that parses as JSON reaches here, and a field of the wrong type would
 * otherwise surface as a TypeError from deep inside `Game`.
 */
function checkRecording(recording: unknown): asserts recording is GameRecording {
  const r = recording as Partial<Record<keyof GameRecording, unknown>> | null;
  const malformed = (field: string) => new RecordingError({ kind: "malformed", field });
  if (typeof r !== "object" || r === null || Array.isArray(r)) throw malformed("recording");
  // The version first: a newer format may be shaped differently, and saying
  // so is more use than naming the first field it moved.
  if (typeof r.version !== "number") throw malformed("version");
  if (r.version !== 1) throw new RecordingError({ kind: "unsupportedVersion", version: r.version });
  if (typeof r.seed !== "number" || !Number.isFinite(r.seed)) throw malformed("seed");
  if (!Array.isArray(r.sides) || !r.sides.every((s) => s === "RED" || s === "BLUE")) throw malformed("sides");
  if (typeof r.enforceC2 !== "boolean") throw malformed("enforceC2");
  if (r.trackIntel !== undefined && typeof r.trackIntel !== "boolean") throw malformed("trackIntel");
  if (r.morale !== undefined && typeof r.morale !== "boolean") throw malformed("morale");
  if (r.registeredTargets !== undefined && !Array.isArray(r.registeredTargets)) throw malformed("registeredTargets");
  if (r.fireSupport !== undefined && (typeof r.fireSupport !== "object" || r.fireSupport === null || Array.isArray(r.fireSupport))) {
    throw malformed("fireSupport");
  }
  if (r.commandEchelon !== undefined && (typeof r.commandEchelon !== "object" || r.commandEchelon === null || Array.isArray(r.commandEchelon))) {
    throw malformed("commandEchelon");
  }
  if (r.fireSupportByEchelon !== undefined && typeof r.fireSupportByEchelon !== "boolean") throw malformed("fireSupportByEchelon");
  if (r.lethality !== undefined && !LETHALITIES.includes(r.lethality as Lethality)) throw malformed("lethality");
  if (
    r.climbCostPerMetre !== undefined &&
    !(typeof r.climbCostPerMetre === "number" && Number.isFinite(r.climbCostPerMetre) && r.climbCostPerMetre >= 0)
  ) {
    throw malformed("climbCostPerMetre");
  }
  if (r.shellCover !== undefined && !SHELL_COVERS.includes(r.shellCover as ShellCover)) throw malformed("shellCover");
  if (r.suppressionReach !== undefined && typeof r.suppressionReach !== "boolean") throw malformed("suppressionReach");
  if (r.roofsDampSuppression !== undefined && typeof r.roofsDampSuppression !== "boolean") throw malformed("roofsDampSuppression");
  if (r.directHeAsShell !== undefined && typeof r.directHeAsShell !== "boolean") throw malformed("directHeAsShell");
  if (r.structuresTakeDamage !== undefined && typeof r.structuresTakeDamage !== "boolean") throw malformed("structuresTakeDamage");
  if (r.criticalHits !== undefined && typeof r.criticalHits !== "boolean") throw malformed("criticalHits");
  if (r.checkedFigures !== undefined && typeof r.checkedFigures !== "boolean") throw malformed("checkedFigures");
  if (r.aresFigures !== undefined && typeof r.aresFigures !== "boolean") throw malformed("aresFigures");
  if (r.directHeBombards !== undefined && typeof r.directHeBombards !== "boolean") throw malformed("directHeBombards");
  if (r.qualityGap !== undefined && typeof r.qualityGap !== "boolean") throw malformed("qualityGap");
  if (r.directionalCover !== undefined && typeof r.directionalCover !== "boolean") throw malformed("directionalCover");
  if (r.readiness !== undefined && typeof r.readiness !== "boolean") throw malformed("readiness");
  if (r.qualityGapGrenades !== undefined && typeof r.qualityGapGrenades !== "boolean") throw malformed("qualityGapGrenades");
  if (r.qualityBreakpoint !== undefined && typeof r.qualityBreakpoint !== "boolean") throw malformed("qualityBreakpoint");
  if (r.traitEffects !== undefined && typeof r.traitEffects !== "boolean") throw malformed("traitEffects");
  if (r.fatigue !== undefined && typeof r.fatigue !== "boolean") throw malformed("fatigue");
  if (r.agilityFireOrder !== undefined && typeof r.agilityFireOrder !== "boolean") throw malformed("agilityFireOrder");
  if (r.armour !== undefined && !ARMOUR_FIGURES.includes(r.armour as ArmourFigures)) throw malformed("armour");
  if (r.headsDown !== undefined && typeof r.headsDown !== "boolean") throw malformed("headsDown");
  if (r.assaultNerve !== undefined && typeof r.assaultNerve !== "boolean") throw malformed("assaultNerve");
  if (r.pinnedFiresAtRange !== undefined && typeof r.pinnedFiresAtRange !== "boolean") throw malformed("pinnedFiresAtRange");
  if (r.fireOnTheMove !== undefined && (typeof r.fireOnTheMove !== "number" || !(r.fireOnTheMove > 0 && r.fireOnTheMove <= 1)))
    throw malformed("fireOnTheMove");
  if (r.nerveByCover !== undefined && typeof r.nerveByCover !== "boolean") throw malformed("nerveByCover");
  for (const key of ["nerveInOpen", "attackerBreakpoint"] as const) {
    const v = r[key];
    if (v !== undefined && !(typeof v === "number" && Number.isFinite(v) && v >= 0)) throw malformed(key);
  }
  if (r.attackers !== undefined && !Array.isArray(r.attackers)) throw malformed("attackers");
  if (r.locationError !== undefined && typeof r.locationError !== "boolean") throw malformed("locationError");
  if (r.stillDetection !== undefined && typeof r.stillDetection !== "boolean") throw malformed("stillDetection");
  if (r.binoculars !== undefined && typeof r.binoculars !== "boolean") throw malformed("binoculars");
  if (r.keepEyesOn !== undefined && typeof r.keepEyesOn !== "boolean") throw malformed("keepEyesOn");
  if (r.commandSuccession !== undefined && typeof r.commandSuccession !== "boolean") throw malformed("commandSuccession");
  if (r.smokeCostsMission !== undefined && typeof r.smokeCostsMission !== "boolean") throw malformed("smokeCostsMission");
  if (r.smokeNeedsThrower !== undefined && typeof r.smokeNeedsThrower !== "boolean") throw malformed("smokeNeedsThrower");
  if (r.closedTerrain !== undefined && typeof r.closedTerrain !== "boolean") throw malformed("closedTerrain");
  if (r.windowFire !== undefined && typeof r.windowFire !== "boolean") throw malformed("windowFire");
  if (r.joinFights !== undefined && typeof r.joinFights !== "boolean") throw malformed("joinFights");
  if (r.breachingCharges !== undefined && !(Number.isInteger(r.breachingCharges) && (r.breachingCharges as number) >= 0)) throw malformed("breachingCharges");
  if (r.ammunition !== undefined && typeof r.ammunition !== "boolean") throw malformed("ammunition");
  if (r.friendlyFire !== undefined && typeof r.friendlyFire !== "boolean") throw malformed("friendlyFire");
  if (r.charges !== undefined && !(Number.isInteger(r.charges) && (r.charges as number) >= 0)) throw malformed("charges");
  if (r.breakEndsInside !== undefined && typeof r.breakEndsInside !== "boolean") throw malformed("breakEndsInside");
  if (r.moraleInside !== undefined && typeof r.moraleInside !== "boolean") throw malformed("moraleInside");
  if (r.counterattackInside !== undefined && typeof r.counterattackInside !== "boolean") throw malformed("counterattackInside");
  if (r.keepStaleMarks !== undefined && typeof r.keepStaleMarks !== "boolean") throw malformed("keepStaleMarks");
  if (r.suppressionByVolume !== undefined && typeof r.suppressionByVolume !== "boolean") throw malformed("suppressionByVolume");
  if (r.suppressionByChance !== undefined && typeof r.suppressionByChance !== "boolean") throw malformed("suppressionByChance");
  if (r.timeLimit !== undefined && !(Number.isInteger(r.timeLimit) && (r.timeLimit as number) > 0)) throw malformed("timeLimit");
  if (r.delayUntil !== undefined && !(Number.isInteger(r.delayUntil) && (r.delayUntil as number) > 0)) throw malformed("delayUntil");
  if (r.reinforcements !== undefined) {
    const ok = (x: unknown): boolean => {
      const o = x as { side?: unknown; window?: unknown; units?: unknown };
      return (
        typeof o === "object" && o !== null && (o.side === "RED" || o.side === "BLUE") && Array.isArray(o.window) && o.window.length === 2 &&
        Array.isArray(o.units) && o.units.length > 0 &&
        (o.units as unknown[]).every((u) => typeof u === "object" && u !== null && typeof (u as { id?: unknown }).id === "string" && (u as { side?: unknown }).side === o.side)
      );
    };
    if (!Array.isArray(r.reinforcements) || !r.reinforcements.every(ok)) throw malformed("reinforcements");
  }
  if (r.variants !== undefined && (typeof r.variants !== "object" || r.variants === null || Array.isArray(r.variants))) {
    throw malformed("variants");
  }
  if (r.terrain !== undefined) {
    const field = terrainFault(r.terrain);
    if (field) throw new RecordingError({ kind: "malformedTerrain", field });
  }
  if (!Array.isArray(r.actions)) throw malformed("actions");
  // A vehicle's class picks its armour row (rules decision 78): an unknown one
  // would throw mid-replay rather than say what is wrong with the file.
  for (const a of r.actions as { kind?: unknown; unit?: { vehicle?: { vehicleClass?: unknown } } }[]) {
    const cls = a?.kind === "addUnit" ? a.unit?.vehicle?.vehicleClass : undefined;
    if (cls !== undefined && !VEHICLE_CLASSES.includes(cls as VehicleClass)) throw malformed("vehicleClass");
  }
}

/** Every kind of line a map may draw — a `Record` so a new kind cannot be missed. */
const LINE_KINDS: Record<MapLineKind, true> = { motorway: true, street: true, track: true, path: true };

const isFiniteNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPoint = (v: unknown): boolean => {
  const p = v as { x?: unknown; y?: unknown } | null;
  return typeof p === "object" && p !== null && isFiniteNumber(p.x) && isFiniteNumber(p.y);
};

/**
 * The path to the first value in a recording's ground that the engine or the
 * map could not use, or null for sound ground. Everything the sight rule and
 * the debrief read is checked — the grid against its own size, since a short
 * `heights` would read as sea level rather than fail — and nothing more, so a
 * recording saved with a field this engine does not know still loads.
 */
function terrainFault(terrain: unknown): string | null {
  const t = terrain as Partial<Record<keyof Terrain, unknown>> | null;
  if (typeof t !== "object" || t === null || Array.isArray(t)) return "terrain";

  if (t.heightfield !== undefined) {
    const at = "terrain.heightfield";
    const hf = t.heightfield as Partial<Record<string, unknown>> | null;
    if (typeof hf !== "object" || hf === null) return at;
    if (hf.origin !== undefined && !isPoint(hf.origin)) return `${at}.origin`;
    if (!isFiniteNumber(hf.spacing) || hf.spacing <= 0) return `${at}.spacing`;
    for (const side of ["columns", "rows"] as const) {
      const n = hf[side];
      if (!isFiniteNumber(n) || !Number.isInteger(n) || n < 1) return `${at}.${side}`;
    }
    const cells = (hf.columns as number) * (hf.rows as number);
    if (!Array.isArray(hf.heights) || hf.heights.length !== cells || !hf.heights.every(isFiniteNumber)) {
      return `${at}.heights`;
    }
  }

  if (!Array.isArray(t.objects)) return "terrain.objects";
  for (const [i, o] of (t.objects as unknown[]).entries()) {
    const at = `terrain.objects[${i}]`;
    const obj = o as Partial<Record<string, unknown>> | null;
    if (typeof obj !== "object" || obj === null) return at;
    if (typeof obj.id !== "string") return `${at}.id`;
    if (typeof obj.kind !== "string" || !Object.hasOwn(OBJECT_HEIGHT_M, obj.kind)) return `${at}.kind`;
    if (obj.height !== undefined && (!isFiniteNumber(obj.height) || obj.height < 0)) return `${at}.height`;
    const f = obj.footprint as Partial<Record<string, unknown>> | null;
    const round = f?.shape === "circle" && isPoint(f.center) && isFiniteNumber(f.radius) && f.radius >= 0;
    const drawn =
      f?.shape === "polygon" && Array.isArray(f.points) && f.points.length >= 3 && f.points.every(isPoint);
    if (!round && !drawn) return `${at}.footprint`;
  }

  if (t.roads !== undefined) {
    if (!Array.isArray(t.roads)) return "terrain.roads";
    for (const [i, r] of (t.roads as unknown[]).entries()) {
      const at = `terrain.roads[${i}]`;
      const line = r as Partial<Record<string, unknown>> | null;
      if (typeof line !== "object" || line === null) return at;
      if (typeof line.id !== "string") return `${at}.id`;
      if (typeof line.kind !== "string" || !Object.hasOwn(LINE_KINDS, line.kind)) return `${at}.kind`;
      if (!isFiniteNumber(line.width) || line.width < 0) return `${at}.width`;
      if (!Array.isArray(line.points) || line.points.length < 2 || !line.points.every(isPoint)) {
        return `${at}.points`;
      }
    }
  }

  // Tunnels and trenches (decision 137): their shape. Whether a network's
  // spaces join is the plan's to find, and scenarioCatalogue.test.ts digs every one.
  const line = (leg: unknown, at: string): string | null => {
    const l = leg as Partial<Record<string, unknown>> | null;
    if (typeof l !== "object" || l === null) return at;
    if (!Array.isArray(l.points) || l.points.length < 2 || !l.points.every(isPoint)) return `${at}.points`;
    if (l.widthM !== undefined && (!isFiniteNumber(l.widthM) || l.widthM <= 0)) return `${at}.widthM`;
    return null;
  };
  const sideAndLegs = (x: Partial<Record<string, unknown>> | null, at: string): string | null => {
    if (typeof x !== "object" || x === null) return at;
    if (typeof x.id !== "string") return `${at}.id`;
    if (x.side !== "RED" && x.side !== "BLUE") return `${at}.side`;
    if (!Array.isArray(x.legs) || x.legs.length === 0) return `${at}.legs`;
    return null;
  };
  for (const key of ["trenches", "tunnels"] as const) {
    const list = t[key];
    if (list === undefined) continue;
    if (!Array.isArray(list)) return `terrain.${key}`;
    for (const [i, item] of (list as unknown[]).entries()) {
      const at = `terrain.${key}[${i}]`;
      const x = item as Partial<Record<string, unknown>> | null;
      const fault = sideAndLegs(x, at);
      if (fault) return fault;
      for (const [j, leg] of (x!.legs as unknown[]).entries()) {
        const legAt = `${at}.legs[${j}]`;
        const bad = line(leg, legAt);
        if (bad) return bad;
        if (key === "tunnels" && !TUNNEL_MOBILITIES.includes((leg as { mobility?: unknown }).mobility as never)) return `${legAt}.mobility`;
      }
      if (key === "tunnels") {
        if (!Array.isArray(x!.portals) || x!.portals.length === 0) return `${at}.portals`;
        for (const [j, p] of (x!.portals as unknown[]).entries()) {
          const portal = p as Partial<Record<string, unknown>> | null;
          if (typeof portal !== "object" || portal === null || typeof portal.id !== "string" || !isPoint(portal.at)) return `${at}.portals[${j}]`;
          const exit = (portal.bunker as { exit?: unknown } | undefined)?.exit;
          if (portal.bunker !== undefined && !["north", "east", "south", "west"].includes(exit as string)) return `${at}.portals[${j}].bunker`;
        }
        if (x!.chambers !== undefined) {
          if (!Array.isArray(x!.chambers)) return `${at}.chambers`;
          for (const [j, c] of (x!.chambers as unknown[]).entries()) {
            const ch = c as Partial<Record<string, unknown>> | null;
            const ok = typeof ch === "object" && ch !== null && isPoint(ch.at) && isFiniteNumber(ch.widthM) && ch.widthM > 0 && isFiniteNumber(ch.depthM) && ch.depthM > 0;
            if (!ok) return `${at}.chambers[${j}]`;
          }
        }
      }
    }
  }
  return null;
}

/** The mobility classes a tunnel's leg may be drawn as (ATP 3-21.51). */
const TUNNEL_MOBILITIES: readonly TunnelMobility[] = ["restricted", "semiRestricted", "unrestricted"];

export interface GameRecording {
  /** Format version, so an old recording can be recognised and migrated. */
  version: 1;
  seed: number;
  sides: Side[];
  enforceC2: boolean;
  /**
   * Whether the game kept each side's picture of the enemy. Optional, and read
   * as **off** when absent: a recording made before the module existed was
   * played without it, and replaying it with the module on would ask the rng
   * for detection rolls that battle never made.
   */
  trackIntel?: boolean;
  /**
   * Whether the game was played with morale (rules decision 19). Optional, and
   * read as **off** when absent, for the same reason as `trackIntel`: a battle
   * recorded before morale existed made none of its rolls.
   */
  morale?: boolean;
  /**
   * Rule variants on trial (data/variants.ts). Optional, and read as **none**
   * when absent: the rules as they stood.
   */
  variants?: RuleVariants;
  /**
   * Targets registered before the battle (rules decision 32). Optional, and
   * read as **none** when absent.
   */
  registeredTargets?: RegisteredTarget[];
  /** The fire missions each side was assigned (rules decision 34). Absent: none rationed. */
  fireSupport?: Partial<Record<Side, FireAllotment[]>>;
  /** The echelon each side was declared to command (rules decision 37). Absent: read off its forces. */
  commandEchelon?: Partial<Record<Side, Echelon>>;
  /**
   * Whether who may call a weapon depended on the echelon (rules decision 37).
   * Read as **off** when absent: a battle recorded before the rule called
   * whatever it liked, and still replays.
   */
  fireSupportByEchelon?: boolean;
  /**
   * Whose blast and tank-gun figures the battle played (rules decision 41).
   * Read as **`document`** when absent: a battle recorded before the decision
   * was fought on the document's tables.
   */
  lethality?: Lethality;
  /**
   * Metres of a bound each metre climbed cost (rules decision 61). Read as
   * **8** when absent: a battle recorded before it climbed at Naismith's.
   */
  climbCostPerMetre?: number;
  /**
   * What full cover did against a shell (rules decision 62). Read as
   * **`before62`** when absent: a battle recorded before it played decision
   * 31's holes and roofs.
   */
  shellCover?: ShellCover;
  /** Whether a shell suppressed out to its suppression reach (rules decision 63, S1). Read as **off** when absent. */
  suppressionReach?: boolean;
  /** Whether a roof halved a shell's suppression (rules decision 63, S3). Read as **off** when absent. */
  roofsDampSuppression?: boolean;
  /** Whether direct-fire HE followed the shell's rules (rules decision 75). Read as **off** when absent. */
  directHeAsShell?: boolean;
  /** Whether HE wore buildings down (rules decision 76). Read as **off** when absent. */
  structuresTakeDamage?: boolean;
  /** Whether a round could go in through a window, a slit or a roof (rules decision 77). Read as **off** when absent. */
  criticalHits?: boolean;
  /** Whose armour figures (rules decision 78). Read as **`document`** when absent. */
  armour?: ArmourFigures;
  /** Whether the research figures were the checked ones (rules decision 79). Read as **off** when absent. */
  checkedFigures?: boolean;
  /** Whether ARES's indirect-fire figures were played on top (rules decision 80). Read as **off** when absent. */
  aresFigures?: boolean;
  /** Whether direct HE cost a bombardment's nerve (rules decision 81). Read as **off** when absent. */
  directHeBombards?: boolean;
  /** Whether the quality gap acted on small arms and the assault (rules decision 84). Read as **off** when absent. */
  qualityGap?: boolean;
  /** Whether cover was directional and a force could be caught unready (rules decision 85). Read as **off** when absent. */
  directionalCover?: boolean;
  /** Whether forces had a readiness (rules decision 86). Read as **off** when absent. */
  readiness?: boolean;
  /** Whether the quality gap acted on rifle grenades (rules decision 87). Read as **off** when absent. */
  qualityGapGrenades?: boolean;
  /** Whether a side's breakpoint moved with its force type (rules decision 87). Read as **off** when absent. */
  qualityBreakpoint?: boolean;
  /** Whether the traits acted beyond morale (rules decision 69). Read as **off** when absent. */
  traitEffects?: boolean;
  /** Whether men tired (rules decision 71). Read as **off** when absent. */
  fatigue?: boolean;
  /** Whether a side's forces fired in order of agility (rules decision 72). Read as **off** when absent. */
  agilityFireOrder?: boolean;
  /** Whether a pinned force kept its head down (rules decision 63, S2). Read as **off** when absent. */
  headsDown?: boolean;
  /** Whether an assault tested a pinned defender's nerve first (rules decision 63, S5). Read as **off** when absent. */
  assaultNerve?: boolean;
  /** Whether a pinned force fired out to rifle range (rules decision 65). Read as **off** when absent. */
  pinnedFiresAtRange?: boolean;
  /** Fire on the move (`GameOptions.fireOnTheMove`); absent: 1, no penalty. */
  fireOnTheMove?: number;
  /** Whether fire cost nerve by cover (rules decision 64). Read as **off** when absent. */
  nerveByCover?: boolean;
  /** The nerve factor in the open (rules decision 66). Read as **2**, decision 64's, when absent. */
  nerveInOpen?: number;
  /** An attacker's breakpoint (rules decision 66). Read as **0.3**, decision 44's, when absent. */
  attackerBreakpoint?: number;
  /** The sides attacking (rules decision 44). Absent: none named. */
  attackers?: Side[];
  /**
   * Whether a sighting carried location error (rules decision 51). Read as
   * **off** when absent: a battle recorded before it was played with exact
   * sightings.
   */
  locationError?: boolean;
  /**
   * Whether a force in position found a still enemy beyond 20 m (rules
   * decision 53). Read as **off** when absent: a battle recorded before it
   * made none of those rolls.
   */
  stillDetection?: boolean;
  /** Whether scouts carried binoculars (rules decision 54). Read as **off** when absent. */
  binoculars?: boolean;
  /** Whether a force in position kept its eyes on what it found (rules decision 54). Read as **off** when absent. */
  keepEyesOn?: boolean;
  /** Whether losing a command group had effect (rules decision 55). Read as **off** when absent. */
  commandSuccession?: boolean;
  /**
   * Whether tube smoke cost a fire mission (rules decision 56). Read as
   * **off** when absent: a battle recorded before it laid smoke for free.
   */
  smokeCostsMission?: boolean;
  /**
   * Whether a grenade's smoke needed a man to deliver it (2026-10-20). Read
   * as **off** when absent: a battle recorded before it could drop a pot
   * anywhere, and replays as it was played.
   */
  smokeNeedsThrower?: boolean;
  /** Whether closed terrain was fought inside (rules decision 96). Read as **off** when absent: assaults on houses were resolved outside. */
  closedTerrain?: boolean;
  /** Whether a fight inside met the street through its windows (rules decision 98). Read as **off** when absent. */
  windowFire?: boolean;
  /** Whether a second assault joined a fight inside (rules decision 99). Read as **off** when absent: it was refused. */
  joinFights?: boolean;
  /** Breaching charges a breach squad carried (decision 125), when not the default. */
  breachingCharges?: number;
  /** Whether ammunition was counted (rules decision 127). Read as **off** when absent: nobody ran out. */
  ammunition?: boolean;
  /** Whether small arms could hit friends and were masked by them (rules decision 133). Read as **off** when absent. */
  friendlyFire?: boolean;
  /** Mines and IEDs a force that might lay them carried (decision 127), when not the default. */
  charges?: number;
  /** Whether a side's break ended its fights inside (rules decision 102). Read as **off** when absent. */
  breakEndsInside?: boolean;
  /** Whether morale reached inside and the battle waited for a fight inside (rules decision 103). Read as **off** when absent. */
  moraleInside?: boolean;
  /** Whether the defender counterattacked inside (rules decision 104). Read as **off** when absent: the defending side's assault was refused. */
  counterattackInside?: boolean;
  /** Whether marks stayed where last seen (rules decision 57). Read as **off** when absent: they expired after three turns. */
  keepStaleMarks?: boolean;
  /** Whether a burst suppressed by its volume (rules decision 91). Read as **off** when absent. */
  suppressionByVolume?: boolean;
  /** Whether a shell's suppression was a chance (rules decision 92). Read as **off** when absent. */
  suppressionByChance?: boolean;
  /** The mission's deadline, a turn (rules decision 58). Absent: none, as every battle before it. */
  timeLimit?: number;
  /** A delay mission's turn (rules decision 109). */
  delayUntil?: number;
  /** Forces that join a side during the battle, as given (rules decision 122): the replay draws their turns again. Absent: none. */
  reinforcements?: ReinforcementOption[];
  /**
   * The ground the battle was fought on (rules decision 15). Optional, and
   * read as **flat and empty** when absent: a recording made before the map
   * had ground was played with every sight line clear.
   */
  terrain?: Terrain;
  actions: RecordedAction[];
  /**
   * State fingerprint after each action, written when the recording is sealed.
   * Optional: a recording without them still replays, it just cannot be
   * checked for drift. See {@link sealRecording} and {@link verifyRecording}.
   */
  digests?: string[];
}

/**
 * What an action produced when it was applied.
 *
 * Outcomes are **derived, never stored**: the recording holds decisions only,
 * and these come back out of the resolvers as replay re-applies them. That is
 * what keeps them honest — an outcome cannot disagree with the engine, because
 * the engine just computed it. It also means replaying the same decisions under
 * a different seed answers the question a debrief is for: bad plan, or bad luck?
 */
export type ActionOutcome =
  | { kind: "setup" }
  | {
      kind: "beginTurn";
      turn: number;
      initiativeOrder: Side[];
      /** Reinforcements that came onto the map as the turn began (rules decision 122). */
      arrived?: { side: Side; unitIds: string[] }[];
    }
  | {
      kind: "phase";
      phase: Phase;
      resolved: IndirectFireResult[];
      smokeArrived: SmokeScreen[];
      /** What the forces in position saw on the way into the fire phase. */
      observed: Observation[];
      /**
       * Charge-laying work that finished or was lost as the turn closed
       * (rules decision 16). Optional: a step that crossed no end of turn
       * carries none, and a recording replayed before the module existed
       * produces none either.
       */
      chargeWork?: ChargeWorkReport[];
      /** What movement under the map did as the turn closed (decision 137). Optional: none with no move below. */
      below?: BelowMoveReport[];
      /**
       * What morale did as the turn closed (rules decision 19): men broken,
       * heroes, rallies, routs, surrenders. Optional for the same reason.
       */
      morale?: MoraleReport[];
      /** What the fights inside buildings did as the turn closed (rules decision 96). */
      interior?: InteriorReport[];
      /** What ammunition did as the turn closed (rules decision 127). */
      ammunition?: AmmunitionReport[];
      /**
       * Reinforcements that came onto the map as the next turn began (rules
       * decision 122) — an arrival is not an action, so it rides on the step
       * whose turn it opened.
       */
      arrived?: { side: Side; unitIds: string[] }[];
    }
  | { kind: "uavSweep"; detection: DetectionResult }
  | { kind: "queueIndirectFire"; mission: PendingFireMission }
  | { kind: "callForFire"; mission: FireMission }
  | { kind: "checkFire" }
  | { kind: "moveUnit"; move: MoveResult }
  | { kind: "fire"; result: WithCoveringFire<DirectFireResult> }
  | { kind: "fireExplosive"; result: WithCoveringFire<DirectExplosiveResult> }
  | { kind: "assault"; result: WithCoveringFire<AssaultResult> }
  | { kind: "clearTunnel" }
  | { kind: "moveBelow" }
  | { kind: "deploySmoke"; order: SmokeOrder }
  | { kind: "issueOrders"; accepted: boolean }
  | { kind: "setStandingOrder"; accepted: boolean }
  | { kind: "executeStandingOrders"; executions: StandingOrderExecution[] }
  | { kind: "setCamouflage"; on: boolean }
  | { kind: "layCharge"; type: Mine["type"] | "breach" | "seal" | null }
  | { kind: "setCovering"; on: boolean; weapon: WeaponClass }
  | { kind: "setScouting"; on: boolean }
  | { kind: "setInteriorPlan"; plan: InteriorPlan }
  | { kind: "setDisengagement"; plan: DisengagementPlan | null }
  | { kind: "setObservationSector"; sector: ObservationSector | null };

/** A decision the replay could not carry out, and why. */
export interface SkippedAction {
  /** Position in the recording's action list. */
  index: number;
  action: RecordedAction;
  reason: string;
}

/** One replayed action and what it produced. */
export interface ReplayStep {
  action: RecordedAction;
  outcome: ActionOutcome;
}

/** Plain-data deep copy — a recording must not alias live game state. */
export function cloneForRecord<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Rebuild a game by replaying its recording. Actions are applied through the
 * ordinary public API, so the replayed game draws the same random numbers in
 * the same order and ends in the same state.
 *
 * Actions that were rejected when the game was played were never recorded, so
 * replay does not have to reproduce failures.
 */
export function replayGame(
  recording: GameRecording,
  opts: {
    /**
     * Stop after this many actions, for stepping through a battle in a
     * debrief. Replaying a prefix is exact for the same reason the whole
     * recording is: the actions before it drew the same random numbers.
     */
    upToAction?: number;
    /** Re-fight the same decisions under other dice — see {@link replayWithOutcomes}. */
    seed?: number;
    skipRejected?: boolean;
  } = {},
): Game {
  return replayWithOutcomes(recording, opts).game;
}

/**
 * Replay a recording and hand back what each action produced along the way —
 * hits, casualties, dispersion, detections, charges set off.
 *
 * These are not read from the recording; they come straight out of the
 * resolvers as the actions are re-applied. See {@link ActionOutcome}.
 */
export function replayWithOutcomes(
  recording: GameRecording,
  opts: {
    upToAction?: number;
    /** Called after each action is applied, for fingerprinting a replay. */
    onStep?: (game: Game, index: number) => void;
    /**
     * Replay the same decisions under a **different seed**. The recording holds
     * what was decided, not what it produced, so this asks the question a
     * debrief is for: was that a bad plan, or bad luck?
     */
    seed?: number;
    /**
     * Carry on past a decision this history has made impossible instead of
     * stopping on it — a bound now out of budget because the force was slowed
     * differently, a shot at a force already gone. Required for a re-roll,
     * where the alternate battle drifts away from the recorded one; the skipped
     * decisions come back in `skipped`, because a run that dropped half the
     * plan is no longer a fair comparison and the reader must be told.
     */
    skipRejected?: boolean;
  } = {},
): { game: Game; steps: ReplayStep[]; skipped: SkippedAction[] } {
  checkRecording(recording);
  const pre36 = madeBeforeDecision36(recording);
  const game = new Game({
    seed: opts.seed ?? recording.seed,
    sides: recording.sides,
    enforceC2: recording.enforceC2,
    trackIntel: recording.trackIntel ?? false,
    morale: recording.morale ?? false,
    ...(recording.variants ? { variants: cloneForRecord(recording.variants) } : {}),
    ...(recording.registeredTargets ? { registeredTargets: cloneForRecord(recording.registeredTargets) } : {}),
    ...(recording.fireSupport
      ? { fireSupport: pre36 ? withLegacyRounds(cloneForRecord(recording.fireSupport)) : cloneForRecord(recording.fireSupport) }
      : {}),
    ...(recording.commandEchelon ? { commandEchelon: { ...recording.commandEchelon } } : {}),
    fireSupportByEchelon: recording.fireSupportByEchelon ?? false,
    lethality: recording.lethality ?? "document",
    climbCostPerMetre: recording.climbCostPerMetre ?? SLOPE.climbCostBeforeDecision61,
    shellCover: recording.shellCover ?? "before62",
    suppressionReach: recording.suppressionReach ?? false,
    roofsDampSuppression: recording.roofsDampSuppression ?? false,
    directHeAsShell: recording.directHeAsShell ?? false,
    structuresTakeDamage: recording.structuresTakeDamage ?? false,
    criticalHits: recording.criticalHits ?? false,
    armour: recording.armour ?? "document",
    checkedFigures: recording.checkedFigures ?? false,
    aresFigures: recording.aresFigures ?? false,
    directHeBombards: recording.directHeBombards ?? false,
    qualityGap: recording.qualityGap ?? false,
    directionalCover: recording.directionalCover ?? false,
    readiness: recording.readiness ?? false,
    qualityGapGrenades: recording.qualityGapGrenades ?? false,
    qualityBreakpoint: recording.qualityBreakpoint ?? false,
    traitEffects: recording.traitEffects ?? false,
    fatigue: recording.fatigue ?? false,
    agilityFireOrder: recording.agilityFireOrder ?? false,
    headsDown: recording.headsDown ?? false,
    assaultNerve: recording.assaultNerve ?? false,
    pinnedFiresAtRange: recording.pinnedFiresAtRange ?? false,
    fireOnTheMove: recording.fireOnTheMove ?? 1,
    nerveByCover: recording.nerveByCover ?? false,
    nerveInOpen: recording.nerveInOpen ?? NERVE_IN_OPEN_BEFORE_66,
    attackerBreakpoint: recording.attackerBreakpoint ?? ATTACKER_BREAK_BEFORE_66,
    ...(recording.attackers ? { attackers: [...recording.attackers] } : {}),
    ...(recording.locationError ? { locationError: true } : {}),
    ...(recording.stillDetection ? { stillDetection: true } : {}),
    ...(recording.binoculars ? { binoculars: true } : {}),
    ...(recording.keepEyesOn ? { keepEyesOn: true } : {}),
    ...(recording.commandSuccession ? { commandSuccession: true } : {}),
    smokeCostsMission: recording.smokeCostsMission ?? false,
    smokeNeedsThrower: recording.smokeNeedsThrower ?? false,
    closedTerrain: recording.closedTerrain ?? false,
    windowFire: recording.windowFire ?? false,
    joinFights: recording.joinFights ?? false,
    ...(recording.breachingCharges !== undefined ? { breachingCharges: recording.breachingCharges } : {}),
    ammunition: recording.ammunition ?? false,
    friendlyFire: recording.friendlyFire ?? false,
    ...(recording.charges !== undefined ? { charges: recording.charges } : {}),
    breakEndsInside: recording.breakEndsInside ?? false,
    moraleInside: recording.moraleInside ?? false,
    counterattackInside: recording.counterattackInside ?? false,
    keepStaleMarks: recording.keepStaleMarks ?? false,
    suppressionByVolume: recording.suppressionByVolume ?? false,
    suppressionByChance: recording.suppressionByChance ?? false,
    ...(recording.timeLimit !== undefined ? { timeLimit: recording.timeLimit } : {}),
    ...(recording.delayUntil !== undefined ? { delayUntil: recording.delayUntil } : {}),
    ...(recording.reinforcements ? { reinforcements: cloneForRecord(recording.reinforcements) } : {}),
    ...(recording.terrain ? { terrain: cloneForRecord(recording.terrain) } : {}),
  });

  const limit = Math.max(0, Math.min(opts.upToAction ?? recording.actions.length, recording.actions.length));
  const steps: ReplayStep[] = [];
  const skipped: SkippedAction[] = [];

  let index = -1;
  for (const action of recording.actions.slice(0, limit)) {
    index += 1;
    let outcome: ActionOutcome | undefined;
    try {
    switch (action.kind) {
      case "addUnit":
        game.addUnit(cloneForRecord(action.unit));
        outcome = { kind: "setup" };
        break;
      case "addMine":
        game.addMine(cloneForRecord(action.mine));
        outcome = { kind: "setup" };
        break;
      case "beginTurn": {
        const r = game.beginTurn();
        outcome = {
          kind: "beginTurn",
          turn: r.turn,
          initiativeOrder: r.initiativeOrder,
          ...(r.arrived ? { arrived: r.arrived } : {}),
        };
        break;
      }
      case "advancePhase": {
        const r = game.advancePhase();
        outcome = {
          kind: "phase",
          phase: r.phase,
          resolved: r.resolved ?? [],
          smokeArrived: r.smokeArrived ?? [],
          observed: r.observed ?? [],
          chargeWork: r.chargeWork ?? [],
          ...(r.morale ? { morale: r.morale } : {}),
          ...(r.interior ? { interior: r.interior } : {}),
          ...(r.ammunition ? { ammunition: r.ammunition } : {}),
          ...(r.arrived ? { arrived: r.arrived } : {}),
          ...(r.below ? { below: r.below } : {}),
        };
        break;
      }
      case "advanceToPhase": {
        const r = game.advanceToPhase(action.target);
        outcome = {
          kind: "phase",
          phase: r.phase,
          resolved: r.resolved,
          smokeArrived: r.smokeArrived,
          observed: r.observed,
          chargeWork: r.chargeWork ?? [],
          ...(game.morale ? { morale: r.morale } : {}),
          ...(r.interior.length ? { interior: r.interior } : {}),
          ...(r.ammunition.length ? { ammunition: r.ammunition } : {}),
          ...(r.arrived.length ? { arrived: r.arrived } : {}),
          ...(r.below.length ? { below: r.below } : {}),
        };
        break;
      }
      case "uavSweep":
        outcome = {
          kind: "uavSweep",
          detection: game.uavSweep(action.uavKey, action.footprintCenter, action.viewer),
        };
        break;
      case "queueIndirectFire":
        outcome = {
          kind: "queueIndirectFire",
          mission: game.queueIndirectFire(
            action.weaponKey,
            action.side,
            action.target,
            action.opts,
          ),
        };
        break;
      case "callForFire":
        outcome = {
          kind: "callForFire",
          // As it stood when called: the live mission goes on changing.
          mission: cloneForRecord(
            (() => {
              const { roundsForEffect, ...opts } = action.opts;
              if (roundsForEffect !== undefined) {
                return game.replayCallForFire(action.side, action.weaponKey, action.target, opts, roundsForEffect);
              }
              // No number journalled: made before the call carried one.
              // Before decision 36 that is the allotment's or 6; between it
              // and the journalling, the allotment's or the weapon's default.
              return pre36
                ? game.replayCallForFire(
                    action.side, action.weaponKey, action.target, opts,
                    game.fireSupport[action.side]?.find((a) => a.weapon === action.weaponKey)?.roundsForEffect ??
                      LEGACY_ROUNDS_FOR_EFFECT,
                  )
                : game.callForFire(action.side, action.weaponKey, action.target, opts);
            })(),
          ),
        };
        break;
      case "checkFire":
        game.checkFire(action.side);
        outcome = { kind: "checkFire" };
        break;
      case "registerTarget":
        game.registerTarget(action.side, action.weapon, action.at);
        outcome = { kind: "setup" };
        break;
      case "designateObservationPost":
        game.designateObservationPost(action.unitId);
        outcome = { kind: "setup" };
        break;
      case "designateBreachElement":
        game.designateBreachElement(action.unitId, action.on);
        outcome = { kind: "setup" };
        break;
      case "placeCache":
        game.placeCache(action.side, action.at, action.forUnitId);
        outcome = { kind: "setup" };
        break;
      case "removeCache":
        game.removeCache(action.cacheId);
        outcome = { kind: "setup" };
        break;
      case "designateAmmoBearers":
        game.designateAmmoBearers(action.unitId, action.on);
        outcome = { kind: "setup" };
        break;
      case "prepareAlternatePosition":
        game.prepareAlternatePosition(action.unitId, action.at);
        outcome = { kind: "setup" };
        break;
      case "deployInPosition":
        game.deployInPosition(action.unitId, action.at, action.front);
        outcome = { kind: "setup" };
        break;
      case "moveUnit":
        outcome = {
          kind: "moveUnit",
          move: game.moveUnit(action.unitId, action.to, action.mode),
        };
        break;
      case "fire":
        outcome = {
          kind: "fire",
          result: game.fire(action.attackerId, action.targetId, action.opts),
        };
        break;
      case "fireExplosive":
        outcome = {
          kind: "fireExplosive",
          result: game.fireExplosive(
            action.weaponKey,
            action.attackerId,
            action.targetId,
            action.opts,
          ),
        };
        break;
      case "assault":
        outcome = {
          kind: "assault",
          result: game.assault(action.attackerId, action.defenderId, action.grenades),
        };
        break;
      case "clearTunnel":
        game.clearTunnel(action.unitId, { tunnelId: action.tunnelId, portalId: action.portalId });
        outcome = { kind: "clearTunnel" };
        break;
      case "moveBelow":
        game.moveBelow(action.unitId, action.tunnelId !== null && action.portalId !== null ? { tunnelId: action.tunnelId, portalId: action.portalId } : null);
        outcome = { kind: "moveBelow" };
        break;
      case "deploySmoke":
        outcome = {
          kind: "deploySmoke",
          order: game.deploySmoke(action.source, action.side, action.center, action.radius),
        };
        break;
      case "issueOrders":
        outcome = {
          kind: "issueOrders",
          accepted: game.issueOrders(action.unitId, action.commanderPosition),
        };
        break;
      case "setStandingOrder":
        outcome = {
          kind: "setStandingOrder",
          accepted: game.setStandingOrder(action.unitId, cloneForRecord(action.order)),
        };
        break;
      case "setCamouflage":
        game.setCamouflage(action.unitId, action.on);
        outcome = { kind: "setCamouflage", on: action.on };
        break;
      case "setScouting":
        game.setScouting(action.unitId, action.on);
        outcome = { kind: "setScouting", on: action.on };
        break;
      case "setInteriorPlan":
        game.setInteriorPlan(action.unitId, cloneForRecord(action.plan));
        outcome = { kind: "setInteriorPlan", plan: action.plan };
        break;
      case "setDisengagement":
        game.setDisengagement(action.unitId, action.plan && cloneForRecord(action.plan));
        outcome = { kind: "setDisengagement", plan: action.plan };
        break;
      case "layCharge":
        game.layCharge(action.unitId, action.type, action.breach && { buildingId: action.breach.buildingId, facing: action.breach.facing }, action.portal && { tunnelId: action.portal.tunnelId, portalId: action.portal.portalId });
        outcome = { kind: "layCharge", type: action.type };
        break;
      case "setCovering":
        game.setCovering(action.unitId, action.on, action.weapon);
        outcome = { kind: "setCovering", on: action.on, weapon: action.weapon };
        break;
      case "setObservationSector":
        game.setObservationSector(action.unitId, cloneForRecord(action.sector));
        outcome = { kind: "setObservationSector", sector: action.sector };
        break;
      case "executeStandingOrders":
        outcome = {
          kind: "executeStandingOrders",
          executions: game.executeStandingOrders(action.side),
        };
        break;
      case "detachTeam":
        game.detachTeam(action.unitId, action.soldierIds, { ...action.opts });
        outcome = { kind: "setup" };
        break;
      default: {
        // Exhaustiveness: a new action kind must be handled here.
        const never: never = action;
        throw new Error(`Unknown recorded action: ${JSON.stringify(never)}`);
      }
    }
    } catch (err) {
      if (!opts.skipRejected) throw err;
      skipped.push({ index, action, reason: (err as Error).message });
      continue;
    }
    if (!outcome) continue;
    steps.push({ action, outcome });
    opts.onStep?.(game, steps.length - 1);
  }
  // A battle that stopped at a side's break, mid-turn: how its fights inside
  // ended goes with the turn it happened in, the last phase step (decision 102).
  const late = game.takeBrokenInside();
  if (late.length) {
    const last = [...steps].reverse().find((s) => s.outcome.kind === "phase");
    if (last && last.outcome.kind === "phase") last.outcome.interior = [...(last.outcome.interior ?? []), ...late];
  }
  return { game, steps, skipped };
}

/**
 * Stamp a recording with the state fingerprint after each action, so a later
 * replay can tell whether it still produces the same battle.
 *
 * The digests are taken from a replay rather than from the live game, which
 * doubles as a check that the recording round-trips at the moment it is saved.
 */
export function sealRecording(recording: GameRecording): GameRecording {
  const digests: string[] = [];
  replayWithOutcomes(recording, {
    onStep: (game, index) => {
      digests[index] = stateDigest(game);
    },
  });
  return { ...cloneForRecord(recording), digests };
}

export interface RecordingVerification {
  /** False when the recording carries no digests — nothing to check against. */
  checked: boolean;
  /** True when every action still produces the state it did when sealed. */
  ok: boolean;
  /** Where the battle first diverges from the one that was recorded. */
  firstDivergence?: {
    index: number;
    action: RecordedAction;
    expected: string;
    actual: string;
  };
}

/**
 * Replay a sealed recording and check it still plays out the way it did.
 *
 * A mismatch does not mean the recording is corrupt — far more likely the
 * rules changed under it, which is exactly what this is for. The decisions
 * still replay; it is the outcomes that have moved. Reporting the *first*
 * divergent action points straight at what the change affected.
 */
export function verifyRecording(recording: GameRecording): RecordingVerification {
  const expected = recording.digests;
  if (!expected?.length) return { checked: false, ok: true };

  let firstDivergence: RecordingVerification["firstDivergence"];
  let applied = 0;
  try {
    replayWithOutcomes(recording, {
      onStep: (game, index) => {
        applied = index + 1;
        if (firstDivergence) return;
        const actual = stateDigest(game);
        const want = expected[index];
        if (want !== undefined && want !== actual) {
          firstDivergence = {
            index,
            action: recording.actions[index]!,
            expected: want,
            actual,
          };
        }
      },
    });
  } catch (err) {
    // A rules change can make a recorded action outright illegal — a move that
    // is now out of budget, an order the C2 table no longer allows. That is
    // drift too, at the action replay stopped on.
    firstDivergence ??= {
      index: applied,
      action: recording.actions[applied]!,
      expected: expected[applied] ?? "",
      actual: `rejected: ${(err as Error).message}`,
    };
  }

  return firstDivergence
    ? { checked: true, ok: false, firstDivergence }
    : { checked: true, ok: true };
}
