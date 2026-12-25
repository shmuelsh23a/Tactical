import { DEPLOY_CLEAR_OF_ENEMY_M, MAX_REGISTERED_TARGETS_PER_WEAPON, type Point, type Side } from "../engine/index.js";
import { BYPASS_SIZES, directionWidthM, lineWithin, type BypassSize } from "./axisOfAdvance.js";
import type { SectorHalf } from "./drill.js";
import { hasGround, hasLength, spotsInside } from "./polyline.js";
import { ORDERED_UNIT, chainOf } from "./unitTree.js";

/**
 * OPORD mode's order (backlog 13, rules decisions 126 and 128): a company
 * commander's order as data — the five paragraphs, the tasks bound to
 * places on the map, and the control measures of ATP 3-21.10 (2026) para
 * 2-134 — compiled to the company plan the engine already carries out
 * (`src/sim/orderCommander.ts`). The structure is the order; the drawn
 * chart and free text come later as layers over it (decision 126's build
 * order).
 *
 * **Language-neutral.** The structured part carries no words; the free
 * text (situation, intent) is the player's own, in Hebrew or English, and
 * the order's wording in both is the UI's.
 *
 * **Nothing silently ignored.** A measure the engine does not carry out yet
 * is refused by {@link validateOrder} with "not yet carried out", never
 * dropped: an order that plays is an order whose every line did something.
 *
 * Plain JSON throughout, so a recording can carry the order as written
 * (decision 126: the order, versioned, and the actions it produced).
 */
export const ORDER_VERSION = "2026-12-08.1";
/**
 * The version before the battle read a drawn measure (decision 134, step 2).
 * An order of it with nothing drawn means what it meant, and is still read;
 * one with a drawing is not, since its drawn measures were given as ignored
 * and would now be acted on.
 */
export const ORDER_VERSION_BEFORE_DRAWN = "2026-11-23.1";

/** A place on the map: a pin, or one the engine offers the commander. */
export type Place =
  | { at: Point }
  /** An outline drawn on the battle chart (decision 134): an objective, a position. */
  | { area: Point[] }
  | { suggested: "startLine" }
  /** Where the tasking puts the enemy: the brief, spoilt by an observer's error (decision 51). */
  | { suggested: "brief" }
  /** The engine's observation points on the objective (`bestVantages`), best first; 1-based. */
  | { suggested: "observationPoint"; rank: number }
  /** A scout sent straight toward the objective, bounding and looking, rather than to a point. */
  | { suggested: "towardObjective" }
  /** Covered ground beside the enemy on a flank (`flankPoints`); either side when not named. */
  | { suggested: "flank"; side?: "west" | "east" }
  /** A scout's observation point, coming in from that side: the first scout's that has one. */
  | { suggested: "scoutPost" }
  /** The last covered ground short of the enemy (`ASSAULT_POSITION_M`). */
  | { suggested: "lastCover" }
  /** Where the base-of-fire drill stops: small-arms reach of the enemy. */
  | { suggested: "smallArmsReach" };

/** A line drawn on the map: a phase line, a boundary, a trigger line. */
export interface Line {
  name: string;
  points: Point[];
}

/**
 * When something happens: H-hour, moving up, opening fire. Read off what the
 * commander's side knows, never the enemy's state.
 */
export type Trigger =
  | { when: "atOnce" }
  | { when: "turn"; turn: number }
  /** The side has the enemy near the objective in sight. */
  | { when: "enemyFound" }
  /** …and has held it in sight this many turns in a row (find, fix, then assault: decision 54). */
  | { when: "enemyFixed"; turns: number }
  | { when: "scoutsLost" }
  /** The free mortar missions are down to this many: the preparation is fired. */
  | { when: "missionsLeft"; atMost: number }
  /** Only on the commander's word: a FRAGORD (decision 126). */
  | { when: "onOrder" }
  | { all: Trigger[] }
  | { any: Trigger[] };

/**
 * What releases a halt at a drawn phase line (decision 134, step 4; the
 * author, 2026-12-23: "each a choice on the line"): every assaulting platoon
 * still able to move has reached it, a set turn, the enemy near the objective
 * in sight, or the commander's word (a button between turns). Not a
 * {@link Trigger}: that is what the company is asked before it goes, while a
 * line is read every turn, so any turn will do.
 */
export type HoldRelease = { when: "allUp" } | { when: "turn"; turn: number } | { when: "enemyFound" } | { when: "onOrder" };

/** What may release a halt, in the order the chart offers them. */
export const HOLD_RELEASES: readonly HoldRelease["when"][] = ["allUp", "turn", "enemyFound", "onOrder"];

/** Whether `x`, read from a file, a save or a draft, is a release a line can have. */
export function isHoldRelease(x: unknown): x is HoldRelease {
  if (!x || typeof x !== "object") return false;
  const { when, turn } = x as { when?: unknown; turn?: unknown };
  if (when === "turn") return Number.isSafeInteger(turn) && (turn as number) >= 1;
  // A turn beside another release would be read by nobody: refused rather than dropped.
  return (HOLD_RELEASES as readonly unknown[]).includes(when) && turn === undefined;
}

/**
 * What a platoon does once the company goes. "attackByFire" fires on the
 * enemy from its drawn attack-by-fire position "without closing with the
 * enemy", and "is not done in conjunction with a maneuvering force" (FM 3-90
 * (2023) para B-3): not the assault's support (decision 134, step 4).
 */
export type OrderTask = "assault" | "support" | "attackByFire" | "reserve" | "security";

/**
 * How the company's mortars are fired (paragraph 3's fires): `doctrine`
 * (decision 93), `opportunity` (ATP 3-21.8 para B-23's targets of
 * opportunity), `sureMarks` (the plan before 2026-10-12.1), `anyMark`.
 * `src/sim/ruleCommander.ts`'s `fireAnswer` says what each does.
 */
export type FirePolicy = "doctrine" | "opportunity" | "sureMarks" | "anyMark";

/** Fire support coordination measures (FM 3-90 (2023) paras A-89–A-95); all drawable (decision 128). */
export type FscmType =
  | "coordinatedFireLine"
  | "fireSupportCoordinationLine"
  | "restrictiveFireLine"
  | "noFireArea"
  | "restrictiveFireArea"
  | "freeFireArea"
  | "killBox";

/** The fire support coordination measures drawn as a line (FM 3-09 (2024) app. B): the rest are areas. */
export const FSCM_LINES: readonly FscmType[] = ["coordinatedFireLine", "fireSupportCoordinationLine", "restrictiveFireLine"];
/** Every type, so a misspelt one in a file is refused. */
export const FSCM_TYPE_LIST: readonly FscmType[] = [...FSCM_LINES, "noFireArea", "restrictiveFireArea", "freeFireArea", "killBox"];
/**
 * The restrictive ones (decision 128): a call into or across them is
 * refused. The rest are permissive: the order's fire may take any mark
 * beyond or inside them.
 */
export const RESTRICTIVE_FSCMS: readonly FscmType[] = ["restrictiveFireLine", "noFireArea", "restrictiveFireArea"];

/**
 * The weapons a trigger line may name (FM 3-90 (2023) para A-85: "separate
 * trigger lines for each weapon or type of weapon system"): the 60 mm, the
 * 81 mm and the battalion's guns, by the engine's keys.
 */
export const TRIGGER_WEAPONS = ["lightMortar", "mortar", "artillery"] as const;
export type TriggerWeapon = (typeof TRIGGER_WEAPONS)[number];

/** The kinds of target a force engages first (FM 3-90 para A-82). */
export type TargetKind = "machineGun" | "infantry" | "command" | "vehicle" | "observer";

/**
 * The control measures of ATP 3-21.10 (2026) para 2-134, with FM 3-90
 * (2023) Appendix A's definitions, and the defence's (decision 126).
 */
export type ControlMeasure =
  // The minimum (2-134): "a PL as the LD … and point of departure; the time to initiate the operation; and the objective".
  /**
   * The scenario's start line, or a line drawn on the battle chart (decision
   * 134, step 4; the author, 2026-12-09): the main body waits behind it until
   * H-hour or until it moves up, whichever is first, and only the scouts
   * cross it before; a force already past it at the start counts as across.
   */
  | { kind: "lineOfDeparture"; at: Place | Line }
  /**
   * A platoon's own crossing (ADP 3-90: "the point where the unit crosses the
   * line of departure"; the author, 2026-12-09): the platoon waits at it
   * before H-hour and leaves from it at H-hour, going by it first if it is
   * not there yet. One with no platoon is drawn only.
   */
  | { kind: "pointOfDeparture"; name?: string; platoon?: string; at: Place }
  | { kind: "objective"; name: string; at: Place }
  // Maneuver.
  | { kind: "checkpoint"; name: string; at: Place }
  /**
   * Drawn on the battle chart, any number of them (decision 134, step 4; the
   * author, 2026-12-23): each platoon reports crossing it once, and nobody
   * stops at it (FM 3-90 (2023) para A-33: units "normally report crossing
   * PLs, but do not halt unless specifically directed") unless `holdUntil`
   * says so — then the main body halts short of it until released.
   */
  | { kind: "phaseLine"; line: Line; holdUntil?: HoldRelease }
  /**
   * Drawn on the battle chart (decision 134, step 4; the author, 2026-12-23):
   * `unit`'s — any unit down to a squad, named as `unitTree.ts` names it;
   * absent, the whole company's — and every unit under it with none of its
   * own moves by it. One a unit, its line inside its superiors' (FM 3-90
   * para A-49); one that is not is drawn only. `bypass` is the largest enemy
   * outside it that is gone by; absent, every one is.
   */
  | { kind: "axisOfAdvance"; name?: string; via: Place[]; widthM: number; unit?: string; bypass?: BypassSize }
  /**
   * Drawn on the battle chart (decision 134, step 4): `unit`'s, as an axis of
   * advance is, and in place of one — a commander "can use either an axis of
   * advance or a direction of attack" (ATP 3-21.10 (2026) para 2-134). A
   * route its unit "does not deviate from when attacking" and on which it is
   * "not normally allowed to bypass the enemy" (FM 3-90 (2023) para A-51).
   */
  | { kind: "directionOfAttack"; name?: string; via: Place[]; unit?: string }
  /**
   * One a company (decision 132): the line of attack from the start line to
   * 100 m short of the objective, and each named platoon's lane, west or
   * east of it; a platoon not named moves freely. `line` is one drawn on the
   * battle chart (decision 134), and then the lanes are its two `sides`: the
   * platoons given its left and its right as drawn, first point to last,
   * whichever way it bends (the author, 2026-12-08), with `lanes` empty.
   */
  | { kind: "boundary"; lanes: Record<string, SectorHalf>; line?: Line; sides?: BoundarySides }
  // The final stage (2-134: "between the probable line of deployment and the objective").
  | { kind: "probableLineOfDeployment"; line: Line }
  /**
   * The engine's last cover, or an outline drawn on the battle chart
   * (decision 134). With `occupy` the company moves up to it before H-hour
   * on that trigger and assaults from there (decision 128; the author,
   * 2026-12-08: the same of a drawn one); a drawn one without is gone by on
   * the way in, and halted in only while the assault is held (ATP 3-21.8
   * (2024) para 4-114).
   */
  | { kind: "assaultPosition"; name?: string; at: Place; occupy?: Trigger }
  /** Lift or shift the supporting fires (ATP 3-21.10 para 2-171); no line: the drill's hold-short distance from the enemy. A drawn line always holds (FM 3-90 A-52). */
  | { kind: "finalCoordinationLine"; line?: Line; holdUntilLifted: boolean }
  | { kind: "supportByFirePosition"; name: string; platoon: string; at: Place }
  | { kind: "attackByFirePosition"; name: string; platoon: string; at: Place }
  /** A drawn line, or (for now, decision 130) `beyondM` metres past the objective, square to the line of attack. */
  | { kind: "limitOfAdvance"; line?: Line; beyondM?: number }
  // Direct fire control (FM 3-90 paras A-80–A-88).
  /**
   * A platoon's primary sector (A-83; decision 131): for now a half of the
   * objective, split by the line of attack through its centre; its secondary
   * is the other half, which fire shifts to when nothing in the primary is in reach.
   * `area` is a sector drawn on the battle chart (decision 134) instead of a half.
   */
  | { kind: "sectorOfFire"; name?: string; platoon: string; primary?: SectorHalf; area?: Point[] }
  | { kind: "targetReferencePoint"; name: string; at: Place }
  /** Whose crossing lifts the fires, and which weapon's; absent: any assaulting squad's, every weapon's (decision 134, step 4). */
  | { kind: "triggerLine"; platoon?: string; weapon?: TriggerWeapon; line: Line }
  | { kind: "engagementCriteria"; platoon?: string; openFire: Trigger }
  | { kind: "engagementPriority"; platoon?: string; order: TargetKind[] }
  // Fire support coordination.
  | { kind: "fscm"; name?: string; type: FscmType; line?: Line; area?: Point[] }
  // The defence's.
  | { kind: "engagementArea"; name: string; area: Point[] }
  | { kind: "battlePosition"; name: string; platoon: string; area: Point[] };

export type MeasureKind = ControlMeasure["kind"];

/** The platoons given each side of a drawn boundary: its left and its right as drawn, first point to last. */
export interface BoundarySides {
  left: string[];
  right: string[];
}

/** Every kind of measure, so a misspelt one in a file is told apart from one not yet carried out. */
const MEASURE_KINDS: Record<MeasureKind, true> = {
  lineOfDeparture: true, pointOfDeparture: true, objective: true, checkpoint: true, phaseLine: true, axisOfAdvance: true,
  directionOfAttack: true, boundary: true, probableLineOfDeployment: true, assaultPosition: true, finalCoordinationLine: true,
  supportByFirePosition: true, attackByFirePosition: true, limitOfAdvance: true, sectorOfFire: true, targetReferencePoint: true,
  triggerLine: true, engagementCriteria: true, engagementPriority: true, fscm: true, engagementArea: true, battlePosition: true,
};

/** The measures placed by an `at`. */
const PLACED: readonly MeasureKind[] = [
  "lineOfDeparture", "pointOfDeparture", "objective", "checkpoint", "assaultPosition", "supportByFirePosition", "attackByFirePosition", "targetReferencePoint",
];

const TRIGGER_WHENS = ["atOnce", "turn", "enemyFound", "enemyFixed", "scoutsLost", "missionsLeft", "onOrder"] as const;
const FIRE_POLICIES: readonly FirePolicy[] = ["doctrine", "opportunity", "sureMarks", "anyMark"];
const PRIORITY_TARGETS = ["centre", "west", "east", "none"] as const;
// Keyed by the type, so a task added there cannot be left out here (a save with a new platoon task was once refused as broken).
const TASK_KEYS: Readonly<Record<OrderTask, true>> = { assault: true, support: true, attackByFire: true, reserve: true, security: true };
const TASKS = Object.keys(TASK_KEYS) as readonly OrderTask[];

/**
 * While it waits unseen, the company is asked whether to go every fifth
 * turn (`askGo`); every turn once it holds the enemy in sight. An H-hour by
 * the clock is one of those turns, or it would slip unannounced.
 */
export const GO_ASKED_EVERY = 5;

/** A company commander's order, in the five paragraphs (ATP 3-21.10 (2026) Fig B-6). */
export interface CompanyOrder {
  version: string;
  /** The scenario it was written for, and the side that gives it. */
  scenario: string;
  side: Side;
  /** 1. Situation: the player's own words; not compiled. */
  situation?: { enemy?: string; friendly?: string; ground?: string };
  /** 2. Mission: the task and its deadline, as the tasking gives them. */
  mission: { task: "attack"; objective: string; byTurn?: number; purpose?: string };
  /** 3. Execution. */
  execution: {
    /** The commander's intent (ADP 6-0 paras 1-64–1-66): read when the plan stops fitting. */
    intent: { purpose: string; endState: string; keyTasks?: string[] };
    /** Reconnaissance: who goes ahead to find the enemy, from where, and where the rest wait. */
    recon: {
      squads: number | "onePerPlatoon";
      /** Each scout's post, in turn; a scout not named takes the engine's next-best observation point. */
      posts?: Place[];
      waitIn: "place" | "deadGround";
      /** When the company goes, the scouts open fire from their posts as a base of fire. */
      baseOfFireOnGo: boolean;
    };
    /** H-hour (FM 3-90 para A-59): when the main body crosses the line of departure. */
    timeOfAttack: Trigger;
    /** Each platoon's task once the company goes, by platoon (`platoonKey`); a platoon not named assaults. */
    tasks: Record<string, OrderTask>;
    /** The assaulting platoons bound in turn once in contact. */
    boundByPlatoon: boolean;
    fires: {
      priorityTarget: "centre" | "west" | "east" | "none";
      policy: FirePolicy;
      /** No mission before H-hour. */
      holdUntilTimeOfAttack: boolean;
    };
    measures: ControlMeasure[];
  };
  /** 4. Sustainment; 5. Command and signal: the player's own words, not compiled yet. */
  sustainment?: string;
  command?: string;
}


/**
 * The defending company's order (the author, 2026-12-24; decision 128's
 * second half): the player writes it, the computer attacks, and the engine
 * carries it out with the computer defender's drill. Its paragraph 3 is the
 * commander's intent and the measures drawn on the battle chart: a battle
 * position, "a defensive location oriented on a likely enemy avenue of
 * approach" (FM 1-02.2 para 5-17), sets the platoon given it there before the
 * battle, dug in; an engagement area, "where the commander intends to trap
 * and destroy an enemy force using massed fires" (ATP 4-90 para 2-89), takes
 * the company's registered mortar targets and opens its fire; a trigger line
 * opens the fire "into an engagement area" (ATP 3-21.10 (2026) para 3-60).
 * The rest of the attack's measures are not carried out in the defence yet.
 */
export interface DefenceOrder {
  version: string;
  scenario: string;
  side: Side;
  situation?: { enemy?: string; friendly?: string; ground?: string };
  mission: { task: "defend"; purpose?: string };
  execution: {
    intent: { purpose: string; endState: string; keyTasks?: string[] };
    measures: ControlMeasure[];
  };
  sustainment?: string;
  command?: string;
}

/** An order of either task: what a reader of its measures, or a recording, takes. */
export type AnyOrder = CompanyOrder | DefenceOrder;

/** Whether an order is the defence's. */
export const isDefenceOrder = (o: AnyOrder): o is DefenceOrder => o.mission?.task === "defend";

/**
 * What is wrong with an order, as data (AGENTS.md: the engine says what went
 * wrong as data, the app words it). `code` is what the app words, in Hebrew,
 * in `debriefText.ts` (`orderProblemHe`); `text` is the English for tools and
 * tests; `where`, `kind`, `n`, `m` and `name` are what either wording needs.
 */
export interface OrderProblem {
  code: OrderProblemCode;
  text: string;
  /** Where in the order: "timeOfAttack", "assaultPosition.occupy", a field's path. */
  where?: string;
  kind?: string;
  name?: string;
  n?: number;
  m?: number;
}

export type OrderProblemCode =
  // A file that is not an order in shape.
  | "shape"
  | "measureUnknown"
  | "measureNoPlace"
  | "version"
  // 2-134's minimum.
  | "noLineOfDeparture"
  | "noObjective"
  | "objectiveUnplaced"
  // Measures.
  | "notCarriedOut"
  | "formNotYet"
  | "onlyOneCheckpoint"
  | "oneObjective"
  | "oneAssaultPosition"
  | "oneFinalCoordinationLine"
  | "oneLimitOfAdvance"
  | "oneSectorAPlatoon"
  | "oneBoundary"
  | "boundaryEmpty"
  // Triggers.
  | "triggerMissing"
  | "triggerEmpty"
  | "triggerUnknown"
  | "onOrderNeedsFragord"
  | "turnWhole"
  | "turnOffCadence"
  | "fixedWhole"
  | "missionsWhole"
  | "noScoutsToFind"
  // Reconnaissance.
  | "reconSquads"
  | "postOnlyOffered"
  | "postRank"
  | "postsTooMany"
  // Fires, tasks.
  | "priorityNeverCalled"
  | "noSuchPlatoon"
  | "noSuchWeapon"
  | "oneLineOfDeparture"
  | "securityNotOffered"
  | "supportNotTasked"
  | "attackByFireNotTasked"
  | "attackByFireNoPosition"
  // The defence's.
  | "battlePositionForward";

const problem = (code: OrderProblemCode, text: string, more: Omit<OrderProblem, "code" | "text"> = {}): OrderProblem => ({ code, text, ...more });

/**
 * Target reference points a company's order registers (decision 134, step
 * 4): a tube holds {@link MAX_REGISTERED_TARGETS_PER_WEAPON} registered
 * targets, and the attacker's plan registers three of its own
 * (`attackerPlan`), so the first three drawn are registered and any more
 * drawn only. A test holds the two together.
 */
export const TRPS_A_COMPANY = MAX_REGISTERED_TARGETS_PER_WEAPON - 3;

/**
 * The measures the engine carries out today, and in what form. Grows a
 * measure at a time (decision 128's order of work); everything else is
 * refused, so an order never plays as if a line of it had been read.
 */
const CARRIED_OUT: Partial<Record<MeasureKind, (m: ControlMeasure) => string | undefined>> = {
  lineOfDeparture: (m) => (m.kind === "lineOfDeparture" && (isSuggested(m.at, "startLine") || "points" in m.at) ? undefined : "only the start line the scenario gives, or a line drawn"),
  pointOfDeparture: (m) => (m.kind === "pointOfDeparture" && m.platoon && isForm(m.at, "at") ? undefined : "only a point drawn and given a platoon"),
  // Since decision 134's step 2 the seven below are carried out as the chart draws them too: an outline, a pin, a line.
  objective: (m) => (m.kind === "objective" && (isSuggested(m.at, "brief") || isForm(m.at, "area")) ? undefined : "only the objective the tasking gives, or an outline drawn"),
  checkpoint: (m) =>
    m.kind === "checkpoint" && (isSuggested(m.at, "flank") || isSuggested(m.at, "scoutPost") || isForm(m.at, "at")) ? undefined : "only a flank or a scout's post the engine offers, or a point drawn",
  assaultPosition: (m) => (m.kind === "assaultPosition" && (isSuggested(m.at, "lastCover") || isForm(m.at, "area")) ? undefined : "only the last cover the engine finds, or an outline drawn"),
  finalCoordinationLine: () => undefined,
  probableLineOfDeployment: () => undefined,
  // Any number a company, each carried out (decision 134, step 4): where the fires lift as the assault crosses.
  triggerLine: () => undefined,
  // Any number a company, each carried out (decision 128; decision 134, step 4): a line or an area, as its type is drawn.
  fscm: () => undefined,
  // Any number a company, each carried out (decision 134, step 4).
  phaseLine: () => undefined,
  axisOfAdvance: (m) => (m.kind === "axisOfAdvance" && m.via.length > 0 && m.via.every((p) => isForm(p, "at")) ? undefined : "only an axis drawn"),
  directionOfAttack: (m) => (m.kind === "directionOfAttack" && m.via.length > 0 && m.via.every((p) => isForm(p, "at")) ? undefined : "only a direction drawn"),
  supportByFirePosition: (m) =>
    m.kind === "supportByFirePosition" && (isSuggested(m.at, "smallArmsReach") || isForm(m.at, "area")) ? undefined : "only where the base-of-fire drill stops, or an outline drawn",
  attackByFirePosition: (m) => (m.kind === "attackByFirePosition" && isForm(m.at, "area") ? undefined : "only an outline drawn"),
  targetReferencePoint: (m) => (m.kind === "targetReferencePoint" && isForm(m.at, "at") ? undefined : "only a point drawn"),
  limitOfAdvance: (m) =>
    m.kind === "limitOfAdvance" && (m.line || (Number.isInteger(m.beyondM) && m.beyondM! >= LOA_RANGE_M.min && m.beyondM! <= LOA_RANGE_M.max))
      ? undefined
      : `only a line drawn, or a distance past the objective, ${LOA_RANGE_M.min} to ${LOA_RANGE_M.max} m`,
  sectorOfFire: () => undefined,
  boundary: () => undefined,
};

/**
 * The measures the defence carries out (the author, 2026-12-24): a battle
 * position a platoon, the company's engagement area, and a trigger line that
 * opens the direct fire; and (2026-12-25) target reference points and a
 * platoon's sector of fire, drawn. A trigger line for one weapon or one
 * platoon is the attack's form (decision 134, step 4), not built for the
 * defence yet.
 */
const CARRIED_OUT_IN_DEFENCE: Partial<Record<MeasureKind, (m: ControlMeasure) => string | undefined>> = {
  battlePosition: () => undefined,
  engagementArea: () => undefined,
  triggerLine: (m) => (m.kind === "triggerLine" && m.weapon === undefined && m.platoon === undefined ? undefined : "in the defence, only a line for every weapon and platoon: where the company's fire opens"),
  // The author, 2026-12-25: carried out in the defence before the drawn-only rule goes. A point drawn, registered for every tube
  // (ATP 3-09.23 para 7-104: "to control fires, and for use of indirect fires"), up to {@link TRPS_IN_DEFENCE}.
  targetReferencePoint: (m) => (m.kind === "targetReferencePoint" && isForm(m.at, "at") ? undefined : "in the defence, only a point drawn"),
  // A platoon's primary sector, an outline drawn (ATP 3-21.10 para 3-37: "Rifle platoons orient on their respective sectors of fire").
  sectorOfFire: (m) => (m.kind === "sectorOfFire" && m.area !== undefined ? undefined : "in the defence, only a sector drawn"),
};

/**
 * Target reference points a defence's order registers: the defender's plan
 * holds "not more than three to five targets" (ATP 3-21.10 (2026), note at
 * D-20; `DOCTRINAL_DEFENDER_TARGETS`), the first two its final protective
 * fire and its priority target, and the points drawn take the places after
 * them, ahead of the plan's own. A test holds the two together.
 */
export const TRPS_IN_DEFENCE = 3;

/** An order's task, as the readers of its measures take it. */
export type OrderTaskKind = AnyOrder["mission"]["task"];

const carriedOutFor = (task: OrderTaskKind) => (task === "defend" ? CARRIED_OUT_IN_DEFENCE : CARRIED_OUT);

/** Whether the battle carries `m` out as it is written, in an order of `task`: false for a kind not built yet, or a form of it (a drawn line) not built yet. */
export function carriedOut(m: ControlMeasure, task: OrderTaskKind = "attack"): boolean {
  const check = carriedOutFor(task)[m.kind];
  return !!check && check(m) === undefined;
}

/**
 * A measure drawn on the battle chart that the battle does not carry out yet
 * (decision 134; the author, 2026-11-30): the order is given with it, it is
 * shown marked "drawn only" through the battle and the debrief, and the
 * battle ignores it. ⚠️ Temporary, until the chart's measures are all carried
 * out: decision 128's rule is that a measure the battle does not read is
 * refused, and it still holds for a measure with no drawing. Every reader of
 * the order's measures reads them through {@link measuresInForce}.
 */
export function drawnOnly(m: ControlMeasure, task: OrderTaskKind = "attack"): boolean {
  return drawnGeometry(m) !== undefined && !carriedOut(m, task);
}

/** How far a drawn point of departure may lie from the drawn line of departure and still be where its platoon crosses it (ours; the author, 2026-12-09: "must be on the LD"). */
export const PD_OFF_LINE_M = 50;

/** Metres from `p` to the drawn stretch of `line`. */
function distanceToLine(line: readonly Point[], p: Point): number {
  let best = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i]!;
    const b = line[i + 1]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
    best = Math.min(best, Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t)));
  }
  return best;
}

/** The measures the battle carries out one of to a company, for now; a support-by-fire position and a sector of fire, one to a platoon. */
const ONE_A_COMPANY: readonly MeasureKind[] = ["lineOfDeparture", "assaultPosition", "finalCoordinationLine", "probableLineOfDeployment", "limitOfAdvance", "boundary"];

/** An axis of advance or a direction of attack: what a unit moves by, one or the other (ATP 3-21.10 para 2-134). */
type WayOfAdvance = Extract<ControlMeasure, { kind: "axisOfAdvance" | "directionOfAttack" }>;
export const isWayOfAdvance = (m: ControlMeasure): m is WayOfAdvance => m.kind === "axisOfAdvance" || m.kind === "directionOfAttack";
/** The unit one is given to; the one the order is given to where it names none. */
const axisUnit = (m: WayOfAdvance): string => m.unit ?? ORDERED_UNIT;
/** Half the width a force moving by it has. */
export const halfWidthOf = (m: WayOfAdvance): number => (m.kind === "axisOfAdvance" ? m.widthM : directionWidthM(m.unit)) / 2;

/**
 * The drawn axes of advance and directions of attack in force, by their places
 * in the list (the author, 2026-12-23; FM 3-90 para A-49): one a unit, of
 * either kind, the first drawn that may be, and each unit's line within the axis of every unit above it that
 * has one. Superiors first, whatever order they were drawn in.
 */
function axesInForce(measures: readonly ControlMeasure[]): Set<number> {
  const drawn = measures.flatMap((m, at) => {
    if (!m || typeof m !== "object" || !isWayOfAdvance(m) || !drawnGeometry(m) || !carriedOut(m)) return [];
    const chain = chainOf(axisUnit(m));
    return [{ at, unit: axisUnit(m), above: chain.slice(1), line: drawnGeometry(m)!.points, halfWidth: halfWidthOf(m) }];
  });
  const byUnit = new Map<string, (typeof drawn)[number]>();
  for (const a of [...drawn].sort((x, y) => x.above.length - y.above.length || x.at - y.at))
    if (!byUnit.has(a.unit) && a.above.every((k) => !byUnit.has(k) || lineWithin(a.line, byUnit.get(k)!))) byUnit.set(a.unit, a);
  return new Set([...byUnit.values()].map((a) => a.at));
}

/**
 * Which of `measures` are drawn only, each by its place in the list: one
 * whose drawn form the battle does not carry out ({@link drawnOnly}), and —
 * of the drawn measures it does carry out — every one past the first where
 * the battle carries out one only (the same temporary rule: given, marked,
 * ignored): a second assault position, limit of advance, final coordination
 * line or boundary; a platoon's second support-by-fire position or sector;
 * a unit's second axis of advance or direction of attack, or one outside its
 * superior's; every target reference point past the first
 * {@link TRPS_A_COMPANY};
 * and every drawn objective but the first the mission names. Checkpoints are
 * all carried out, as a route in the order drawn.
 */
export function drawnOnlyAmong(measures: readonly ControlMeasure[], missionObjective: string | undefined, task: OrderTaskKind = "attack"): boolean[] {
  if (task === "defend") return drawnOnlyInDefence(measures);
  const seen = new Set<string>();
  let trps = 0;
  // The line of departure drawn and in force — the first drawn — that a drawn point of departure must lie on (the author, 2026-12-09).
  const ld = measures.find((m): m is Extract<ControlMeasure, { kind: "lineOfDeparture" }> => !!m && typeof m === "object" && m.kind === "lineOfDeparture" && !!m.at && typeof m.at === "object" && "points" in m.at && carriedOut(m));
  const ldPoints = ld && "points" in ld.at ? ld.at.points : undefined;
  const axes = axesInForce(measures);
  return measures.map((m, at) => {
    if (!m || typeof m !== "object" || drawnGeometry(m) === undefined) return false;
    if (!carriedOut(m)) return true;
    if (isWayOfAdvance(m)) return !axes.has(at);
    // A point of departure off the drawn line is not where the platoon crosses it (ADP 3-90: "the point where the unit crosses the
    // line of departure"; the author, 2026-12-09): drawn only. With no line drawn, any point stands in for one (ATP 3-21.10 2-164).
    if (m.kind === "pointOfDeparture" && ldPoints && "at" in m.at && distanceToLine(ldPoints, m.at.at) > PD_OFF_LINE_M) return true;
    // Registered for every tube beside the plan's own points, as many as a tube may hold (decision 134, step 4).
    if (m.kind === "targetReferencePoint") return ++trps > TRPS_A_COMPANY;
    const one =
      m.kind === "objective"
        ? m.name === missionObjective
          ? "objective"
          : null
        : ONE_A_COMPANY.includes(m.kind)
          ? m.kind
          : m.kind === "supportByFirePosition" || m.kind === "attackByFirePosition" || m.kind === "sectorOfFire" || m.kind === "pointOfDeparture"
            ? `${m.kind}:${m.platoon}`
            : undefined;
    // An objective the mission does not name is not the one the company is sent to.
    if (one === null) return true;
    if (one === undefined) return false;
    if (seen.has(one)) return true;
    seen.add(one);
    return false;
  });
}

/**
 * {@link drawnOnlyAmong} for the defence's order: a drawn measure the defence
 * does not carry out, and — of those it does — every one past the first
 * where it carries out one only: the company's second engagement area or
 * trigger line, a platoon's second battle position (the same temporary rule).
 */
function drawnOnlyInDefence(measures: readonly ControlMeasure[]): boolean[] {
  const seen = new Set<string>();
  let trps = 0;
  return measures.map((m) => {
    if (!m || typeof m !== "object" || drawnGeometry(m) === undefined) return false;
    if (!carriedOut(m, "defend")) return true;
    // Registered up to the defence's own count, each one (decision 134, step 4).
    if (m.kind === "targetReferencePoint") return ++trps > TRPS_IN_DEFENCE;
    const one = m.kind === "battlePosition" || m.kind === "sectorOfFire" ? `${m.kind}:${m.platoon}` : m.kind;
    if (seen.has(one)) return true;
    seen.add(one);
    return false;
  });
}

const drawnOnlyOf = (order: AnyOrder): boolean[] =>
  isDefenceOrder(order) ? drawnOnlyInDefence(order.execution.measures) : drawnOnlyAmong(order.execution.measures, order.mission?.objective);

/** The order's measures the battle reads: all but the drawn-only ones. */
export function measuresInForce(order: AnyOrder): ControlMeasure[] {
  const out = drawnOnlyOf(order);
  return order.execution.measures.filter((_, i) => !out[i]);
}

/** The order's drawn-only measures, for whoever shows the order: never dropped without a word. */
export function drawnOnlyMeasures(order: AnyOrder): ControlMeasure[] {
  const out = drawnOnlyOf(order);
  return order.execution.measures.filter((_, i) => out[i]);
}

/**
 * A measure's geometry where it was drawn on the battle chart (decision 134):
 * a point, a line or an outline, with the name it carries. Undefined for a
 * measure placed by the engine's suggestion or with no place at all.
 */
export function drawnGeometry(m: ControlMeasure): { shape: "point" | "line" | "area"; points: Point[]; name?: string } | undefined {
  const named = (m as { name?: unknown }).name;
  const name = typeof named === "string" ? { name: named } : {};
  const place = (p: Place | Line | undefined) => {
    if (!p || typeof p !== "object") return undefined;
    if ("points" in p) return { shape: "line" as const, points: p.points, name: p.name };
    if ("area" in p) return { shape: "area" as const, points: p.area, ...name };
    if ("at" in p) return { shape: "point" as const, points: [p.at], ...name };
    return undefined;
  };
  const line = (l: Line | undefined) => (l ? { shape: "line" as const, points: l.points, name: l.name } : undefined);
  const area = (a: Point[] | undefined) => (a ? { shape: "area" as const, points: a, ...name } : undefined);
  switch (m.kind) {
    case "lineOfDeparture":
    case "pointOfDeparture":
    case "objective":
    case "checkpoint":
    case "assaultPosition":
    case "supportByFirePosition":
    case "attackByFirePosition":
    case "targetReferencePoint":
      return place(m.at);
    case "phaseLine":
    case "probableLineOfDeployment":
    case "triggerLine":
    case "finalCoordinationLine":
    case "limitOfAdvance":
    case "boundary":
      return line(m.line);
    case "axisOfAdvance":
    case "directionOfAttack": {
      const via = Array.isArray(m.via) ? m.via : [];
      // Drawn when every bend is a pin: a route through the engine's suggested places is not a drawing.
      return via.length && via.every((p) => p && typeof p === "object" && "at" in p) ? { shape: "line", points: via.map((p) => (p as { at: Point }).at), ...name } : undefined;
    }
    case "sectorOfFire":
    case "engagementArea":
    case "battlePosition":
      return area(m.area);
    case "fscm":
      return line(m.line) ?? area(m.area);
    case "engagementCriteria":
    case "engagementPriority":
      return undefined;
    default: {
      // A kind added to the type and not here would read as "not drawn", and be refused or acted on by mistake.
      const unread: never = m;
      return unread;
    }
  }
}

/** The order's lanes, each named platoon's (decision 132); empty with no boundary, or a drawn one (its lanes are its sides). */
export function boundaryLanes(order: CompanyOrder): Record<string, SectorHalf> {
  const m = measuresInForce(order).find((x) => x.kind === "boundary");
  return m && m.kind === "boundary" ? { ...m.lanes } : {};
}

/** The order's sectors of fire, each platoon's primary half (decision 131); empty with none. */
export function sectorsOfFire(order: CompanyOrder): Record<string, SectorHalf> {
  const out: Record<string, SectorHalf> = {};
  for (const m of measuresInForce(order)) if (m.kind === "sectorOfFire" && m.primary) out[m.platoon] = m.primary;
  return out;
}

/** The order's limit of advance, in metres past the objective; undefined with none. */
export function limitOfAdvanceM(order: CompanyOrder): number | undefined {
  const m = measuresInForce(order).find((x) => x.kind === "limitOfAdvance");
  return m && m.kind === "limitOfAdvance" ? m.beyondM : undefined;
}

/** How far past the objective the form offers a limit of advance (the author, decision 130). */
export const LOA_RANGE_M = { min: 100, max: 400 } as const;

function isSuggested(p: Place | Line, what: string): boolean {
  return "suggested" in p && p.suggested === what;
}

/** Whether a place is in the form the chart draws it in: a pin (`at`), an outline (`area`). */
function isForm(p: Place | Line, form: "at" | "area"): boolean {
  return form in p;
}

function triggerProblems(t: Trigger | undefined, where: string): OrderProblem[] {
  if (!t || typeof t !== "object") return [problem("triggerMissing", `${where}: no trigger`, { where })];
  if ("all" in t && !Array.isArray(t.all)) return [problem("shape", `${where}: "all" is a list`, { where })];
  if ("any" in t && !Array.isArray(t.any)) return [problem("shape", `${where}: "any" is a list`, { where })];
  if ("all" in t) return t.all.length ? t.all.flatMap((x) => triggerProblems(x, where)) : [problem("triggerEmpty", `${where}: an empty "all"`, { where })];
  if ("any" in t) return t.any.length ? t.any.flatMap((x) => triggerProblems(x, where)) : [problem("triggerEmpty", `${where}: an empty "any"`, { where })];
  if (!(TRIGGER_WHENS as readonly string[]).includes(t.when))
    return [problem("triggerUnknown", `${where}: "${String(t.when)}" is not one of ${TRIGGER_WHENS.join(", ")}`, { where, name: String(t.when) })];
  if (t.when === "onOrder") return [problem("onOrderNeedsFragord", `${where}: "on order" needs a FRAGORD, not yet carried out`, { where })];
  if (t.when === "turn" && !(Number.isInteger(t.turn) && t.turn >= 1)) return [problem("turnWhole", `${where}: a turn is a whole number from 1`, { where })];
  if (t.when === "turn" && t.turn % GO_ASKED_EVERY !== 0) {
    const slips = Math.ceil(t.turn / GO_ASKED_EVERY) * GO_ASKED_EVERY;
    return [
      problem("turnOffCadence", `${where}: turn ${t.turn} is not one the company is asked on while it waits unseen (every ${GO_ASKED_EVERY}th); it would go on turn ${slips}`, {
        where,
        n: t.turn,
        m: slips,
      }),
    ];
  }
  if (t.when === "enemyFixed" && !(Number.isInteger(t.turns) && t.turns >= 1)) return [problem("fixedWhole", `${where}: held in sight for a whole number of turns from 1`, { where })];
  if (t.when === "missionsLeft" && !(Number.isInteger(t.atMost) && t.atMost >= 0)) return [problem("missionsWhole", `${where}: missions left is a whole number from 0`, { where })];
  return [];
}

/** Whether a trigger can come with no scouts out: by the clock, at once, the scouts lost, or the fires spent. */
function needsNoScouts(t: Trigger): boolean {
  if ("all" in t) return t.all.every(needsNoScouts);
  if ("any" in t) return t.any.some(needsNoScouts);
  return t.when !== "enemyFound" && t.when !== "enemyFixed" && t.when !== "onOrder";
}

/** The furthest from the map's corner a drawn point may be, each way: far past any map, and near enough that no search over a drawing is long. */
export const MAX_DRAWN_COORD_M = 100_000;
const isCoord = (v: unknown): boolean => Number.isFinite(v) && Math.abs(v as number) <= MAX_DRAWN_COORD_M;
const isXY = (p: unknown): p is Point => !!p && typeof p === "object" && isCoord((p as Point).x) && isCoord((p as Point).y);
/** The most bends a drawn line or outline may have: a file is untrusted input, and a chart is drawn by hand. */
export const MAX_DRAWN_POINTS = 400;
/** The most measures an order may hold, and the longest name one may carry: the same limits for a file as for the chart's own screen. */
export const MAX_MEASURES = 200;
export const MAX_NAME_LENGTH = 80;

/**
 * What is wrong with a measure's drawn geometry, read from a file: every
 * place it may carry is checked where it is, so nothing later meets a point
 * that is not one.
 */
function geometryProblem(m: ControlMeasure): string | undefined {
  const raw = m as unknown as Record<string, unknown>;
  const points = (v: unknown, least: number): v is Point[] => Array.isArray(v) && v.length >= least && v.length <= MAX_DRAWN_POINTS && v.every(isXY);
  const nameOk = (v: unknown) => typeof v === "string" && v.length <= MAX_NAME_LENGTH;
  // A line goes somewhere and an outline holds ground: every point on one spot has no sides, and an outline of no area is never entered.
  // The chart holds its own drawings to the same two rules (`soundPoints`), so nothing drawn in the app is refused here.
  const lineOk = (v: unknown) => !!v && typeof v === "object" && nameOk((v as Line).name) && points((v as Line).points, 2) && hasLength((v as Line).points);
  const outlineOk = (v: unknown) => points(v, 3) && hasGround(v);
  const FORMS = ["points", "area", "at", "suggested"] as const;
  const placeOk = (v: unknown): boolean => {
    if (!v || typeof v !== "object") return false;
    const p = v as Record<string, unknown>;
    // One form a place: a pin that is also a suggestion would be read one way by the battle and another by the chart.
    if (FORMS.filter((f) => f in p).length !== 1) return false;
    if ("points" in p) return lineOk(p);
    if ("area" in p) return outlineOk(p.area);
    if ("at" in p) return isXY(p.at);
    return typeof p.suggested === "string";
  };
  const isPin = (v: unknown) => !!v && typeof v === "object" && "at" in (v as object);
  if (raw.name !== undefined && !nameOk(raw.name)) return `a name is text, ${MAX_NAME_LENGTH} characters at most`;
  if (raw.at !== undefined && !placeOk(raw.at)) return "a place is a point, a drawn line with length or an outline with ground inside it, or one the engine suggests";
  if (raw.line !== undefined && !lineOk(raw.line)) return "a line has a name and two points or more, not all on one spot";
  if (raw.area !== undefined && !outlineOk(raw.area)) return "an outline has three points or more and ground inside it";
  if (raw.via !== undefined && !(Array.isArray(raw.via) && raw.via.length <= MAX_DRAWN_POINTS && raw.via.every(placeOk))) return "a route is a list of places";
  // A route of pins is a drawn line (`drawnGeometry`), and a line has two points.
  if (Array.isArray(raw.via) && raw.via.length === 1 && isPin(raw.via[0])) return "a drawn route has two points or more";
  if (raw.widthM !== undefined && !(Number.isFinite(raw.widthM) && (raw.widthM as number) > 0)) return "a width in metres";
  if (raw.platoon !== undefined && typeof raw.platoon !== "string") return "a platoon is named by its key";
  return undefined;
}

/** A drawn boundary's sides as a file may give them: two lists of platoon keys, no platoon on both. */
function sidesOk(s: unknown): s is BoundarySides {
  if (!s || typeof s !== "object") return false;
  const { left, right } = s as BoundarySides;
  const keys = (v: unknown): v is string[] => Array.isArray(v) && v.length <= MAX_MEASURES && v.every((k) => typeof k === "string" && k.length <= MAX_NAME_LENGTH);
  return keys(left) && keys(right) && new Set([...left, ...right]).size === left.length + right.length;
}

/** The shape a file must have: the type's promises checked at run time, for an order read from JSON. */
function shapeProblems(order: AnyOrder): OrderProblem[] {
  const out: OrderProblem[] = [];
  const shape = (where: string, text: string) => out.push(problem("shape", `${where}: ${text}`, { where }));
  const ex = order?.execution;
  if (!ex || typeof ex !== "object") return [problem("shape", "no execution paragraph", { where: "execution" })];
  if (!order.mission || (order.mission.task !== "attack" && order.mission.task !== "defend")) shape("mission.task", '"attack" or "defend"');
  else if (isDefenceOrder(order)) {
    // The defence's paragraph 3 is its intent and its measures: anything of the attack's in it would be read by nobody.
    const extra = Object.keys(ex).filter((k) => k !== "intent" && k !== "measures");
    if (extra.length) shape(`execution.${extra[0]}`, "the defence's order has its intent and its measures only, for now");
    if (Object.keys(order.mission).some((k) => k !== "task" && k !== "purpose")) shape("mission", "the defence's mission is its task and purpose");
    measureShapeProblems(ex.measures, out);
    return out;
  }
  return attackShapeProblems(order as CompanyOrder, out);
}

/** The attack's paragraph 3 in shape. */
function attackShapeProblems(order: CompanyOrder, out: OrderProblem[]): OrderProblem[] {
  const shape = (where: string, text: string) => out.push(problem("shape", `${where}: ${text}`, { where }));
  const ex = order.execution;
  if (!ex.recon || typeof ex.recon !== "object") shape("execution.recon", "missing");
  else {
    const posts: unknown = ex.recon.posts;
    if (posts !== undefined && (!Array.isArray(posts) || posts.some((p) => !p || typeof p !== "object"))) shape("recon.posts", "a list of places");
    if (typeof ex.recon.baseOfFireOnGo !== "boolean") shape("recon.baseOfFireOnGo", "true or false");
    if (ex.recon.waitIn !== "place" && ex.recon.waitIn !== "deadGround") shape("recon.waitIn", '"place" or "deadGround"');
  }
  if (typeof ex.boundByPlatoon !== "boolean") shape("boundByPlatoon", "true or false");
  if (!ex.fires || typeof ex.fires !== "object") shape("execution.fires", "missing");
  else {
    if (!FIRE_POLICIES.includes(ex.fires.policy)) shape("fires.policy", `one of ${FIRE_POLICIES.join(", ")}`);
    if (!(PRIORITY_TARGETS as readonly string[]).includes(ex.fires.priorityTarget)) shape("fires.priorityTarget", `one of ${PRIORITY_TARGETS.join(", ")}`);
    if (typeof ex.fires.holdUntilTimeOfAttack !== "boolean") shape("fires.holdUntilTimeOfAttack", "true or false");
  }
  if (!ex.tasks || typeof ex.tasks !== "object") shape("execution.tasks", "missing");
  else for (const [k, t] of Object.entries(ex.tasks)) if (!TASKS.includes(t)) shape(`tasks.${k}`, `one of ${TASKS.join(", ")}`);
  measureShapeProblems(ex.measures, out);
  return out;
}

/** Each measure in shape, read from a file. */
function measureShapeProblems(measures: unknown, out: OrderProblem[]): void {
  const shape = (where: string, text: string) => out.push(problem("shape", `${where}: ${text}`, { where }));
  const ex = { measures: measures as ControlMeasure[] };
  if (!Array.isArray(ex.measures)) shape("execution.measures", "a list");
  else if (ex.measures.length > MAX_MEASURES) shape("execution.measures", `${MAX_MEASURES} measures at most`);
  else
    for (const m of ex.measures) {
      if (!m || typeof m.kind !== "string" || !Object.hasOwn(MEASURE_KINDS, m.kind))
        out.push(problem("measureUnknown", `measure "${String(m?.kind)}": not a control measure`, { name: String(m?.kind) }));
      else if (PLACED.includes(m.kind) && (!(m as { at?: unknown }).at || typeof (m as { at?: unknown }).at !== "object"))
        out.push(problem("measureNoPlace", `${m.kind}: no place ("at")`, { kind: m.kind }));
      else if (m.kind === "finalCoordinationLine" && typeof m.holdUntilLifted !== "boolean") shape("finalCoordinationLine.holdUntilLifted", "true or false");
      // A drawn line is where the fires are lifted for the assault (FM 3-90 A-52): one that does not hold is not a final coordination line.
      else if (m.kind === "finalCoordinationLine" && m.line !== undefined && m.holdUntilLifted !== true) shape("finalCoordinationLine.holdUntilLifted", "a drawn line always holds: true");
      // Carried out as a drawn line: with none, nothing to hold the assault at (the review of b613713).
      else if ((m.kind === "phaseLine" || m.kind === "probableLineOfDeployment" || m.kind === "triggerLine") && !m.line)
        out.push(problem("measureNoPlace", `${m.kind}: no line`, { kind: m.kind }));
      else if (m.kind === "triggerLine" && m.weapon !== undefined && !(TRIGGER_WEAPONS as readonly unknown[]).includes(m.weapon))
        shape("triggerLine.weapon", `one of ${TRIGGER_WEAPONS.join(", ")}; none for every weapon`);
      else if (m.kind === "triggerLine" && m.platoon !== undefined && !(typeof m.platoon === "string" && m.platoon !== "" && m.platoon.length <= MAX_NAME_LENGTH))
        shape("triggerLine.platoon", "a platoon by its name; none for any assaulting squad");
      else if (m.kind === "fscm" && !FSCM_TYPE_LIST.includes(m.type)) shape("fscm.type", `one of ${FSCM_TYPE_LIST.join(", ")}`);
      else if (m.kind === "fscm" && (FSCM_LINES.includes(m.type) ? !m.line || m.area !== undefined : !m.area || m.line !== undefined))
        out.push(problem("measureNoPlace", `fscm ${m.type}: ${FSCM_LINES.includes(m.type) ? "a line" : "an area"}, and only that`, { kind: m.kind }));
      else if (m.kind === "phaseLine" && m.holdUntil !== undefined && !isHoldRelease(m.holdUntil))
        shape("phaseLine.holdUntil", `one of ${HOLD_RELEASES.join(", ")}, and for a turn a whole number from 1`);
      else if (isWayOfAdvance(m) && !Array.isArray(m.via)) out.push(problem("measureNoPlace", `${m.kind}: no line`, { kind: m.kind }));
      else if (m.kind === "axisOfAdvance" && m.widthM === undefined) shape("axisOfAdvance.widthM", "a width in metres");
      else if (isWayOfAdvance(m) && m.unit !== undefined && !(typeof m.unit === "string" && m.unit !== ORDERED_UNIT && m.unit.length <= MAX_NAME_LENGTH))
        shape(`${m.kind}.unit`, "a unit by its name; none for the company's");
      else if (m.kind === "axisOfAdvance" && m.bypass !== undefined && !BYPASS_SIZES.includes(m.bypass)) shape("axisOfAdvance.bypass", `one of ${BYPASS_SIZES.join(", ")}`);
      else if (m.kind === "limitOfAdvance" && m.line !== undefined && m.beyondM !== undefined) shape("limitOfAdvance", "a line drawn, or a distance past the objective: not both");
      else if (m.kind === "sectorOfFire" && (typeof m.platoon !== "string" || (m.area === undefined ? m.primary !== "west" && m.primary !== "east" : m.primary !== undefined)))
        shape("sectorOfFire", 'a platoon and its primary half, "west" or "east", or a drawn sector');
      else if (
        m.kind === "boundary" &&
        (!m.lanes || typeof m.lanes !== "object" || Array.isArray(m.lanes) || Object.values(m.lanes).some((v) => v !== "west" && v !== "east"))
      )
        shape("boundary", 'each platoon\'s lane, "west" or "east"');
      else if (m.kind === "boundary" && (m.line === undefined) !== (m.sides === undefined)) shape("boundary.sides", "a drawn boundary has its two sides, and only a drawn one");
      else if (m.kind === "boundary" && m.sides !== undefined && (!sidesOk(m.sides) || Object.keys(m.lanes).length > 0))
        shape("boundary.sides", "the platoons on its left and on its right, each on one side, and no west or east lane");
      // An outline is what either is: with none there is nothing to hold or to fire into.
      else if ((m.kind === "engagementArea" || m.kind === "battlePosition") && !m.area) out.push(problem("measureNoPlace", `${m.kind}: no outline`, { kind: m.kind }));
      else if (m.kind === "battlePosition" && !(typeof m.platoon === "string" && m.platoon !== "" && m.platoon.length <= MAX_NAME_LENGTH))
        shape("battlePosition.platoon", "a platoon by its name");
      else {
        const why = geometryProblem(m);
        if (why) shape(m.kind, why);
      }
    }
}

/**
 * What is wrong with an order; empty when it plays. `platoons`, where given,
 * are the platoons the side has (`platoonKey`), and `forces` its squads and
 * other forces; `enemy`, for the defence's order, where the enemy's forces
 * stand before the battle (a battle position must leave room clear of them).
 */
export function validateOrder(
  order: AnyOrder,
  platoons?: readonly string[],
  forces?: readonly string[],
  weapons?: readonly TriggerWeapon[],
  enemy?: readonly Point[],
): OrderProblem[] {
  // A file that is not an order in shape is not read further: the checks below trust the type.
  const shape = shapeProblems(order);
  if (shape.length) return shape;
  if (isDefenceOrder(order)) return defenceProblems(order, platoons, enemy);
  const out: OrderProblem[] = [];
  out.push(...versionProblems(order));
  const ex = order.execution;
  // The measures the battle reads: one only drawn on the chart is kept and ignored (`drawnOnly`), so nothing below is asked of it.
  const measures = measuresInForce(order);
  return attackProblems(order, ex, measures, out, platoons, forces, weapons);
}

/** The version an order is written in: the engine's own, or one it still reads as written. */
function versionProblems(order: AnyOrder): OrderProblem[] {
  // An order from before the battle read a drawing is read as written while it has none (`ORDER_VERSION_BEFORE_DRAWN`).
  const asBefore = order.version === ORDER_VERSION_BEFORE_DRAWN && !order.execution.measures.some((m) => drawnGeometry(m) !== undefined);
  return order.version !== ORDER_VERSION && !asBefore ? [problem("version", `version ${order.version}: this engine reads orders of version ${ORDER_VERSION}`, { name: order.version })] : [];
}

/**
 * Where in a drawn battle position a force may be set before the battle:
 * the spots inside it no nearer than {@link DEPLOY_CLEAR_OF_ENEMY_M} to any
 * of the enemy's forces (`Game.deployInPosition`'s own rule).
 */
export function battlePositionSpots(area: readonly Point[], enemy: readonly Point[] = []): Point[] {
  return spotsInside(area).filter((q) => enemy.every((e) => Math.hypot(e.x - q.x, e.y - q.y) >= DEPLOY_CLEAR_OF_ENEMY_M));
}

/** What is wrong with the defence's order (the author, 2026-12-24); empty when it plays. */
function defenceProblems(order: DefenceOrder, platoons?: readonly string[], enemy?: readonly Point[]): OrderProblem[] {
  const out = versionProblems(order);
  const measures = measuresInForce(order);
  // A drawn measure the defence does not carry out, or not in the form drawn, is drawn only (`drawnOnlyInDefence`); one with no
  // drawing is in force, and refused here (decision 128: nothing in an order is ignored): a kind the defence does not carry out, or
  // an undrawn form of one it does (a target reference point the engine would place, a sector of fire by halves).
  for (const m of measures) {
    const check = CARRIED_OUT_IN_DEFENCE[m.kind];
    const why = check ? check(m) : undefined;
    if (!check) out.push(problem("notCarriedOut", `${m.kind}: not yet carried out in the defence`, { kind: m.kind }));
    else if (why) out.push(problem("formNotYet", `${m.kind}: ${why}`, { kind: m.kind }));
  }
  for (const m of measures) {
    if (m.kind === "sectorOfFire" && platoons && !platoons.includes(m.platoon))
      out.push(problem("noSuchPlatoon", `sectorOfFire: the side has no platoon ${m.platoon}`, { name: m.platoon }));
    if (m.kind !== "battlePosition") continue;
    if (platoons && !platoons.includes(m.platoon)) out.push(problem("noSuchPlatoon", `battlePosition: the side has no platoon ${m.platoon}`, { name: m.platoon }));
    // A position is prepared behind one's own lines: one drawn onto the enemy's leaves its platoon nowhere to be set.
    else if (enemy && !battlePositionSpots(m.area, enemy).length)
      out.push(problem("battlePositionForward", `battlePosition ${m.name}: no ground inside it ${DEPLOY_CLEAR_OF_ENEMY_M} m clear of the enemy`, { name: m.name, n: DEPLOY_CLEAR_OF_ENEMY_M }));
  }
  return out;
}

/** What is wrong with the attack's order, past its shape and version. */
function attackProblems(
  order: CompanyOrder,
  ex: CompanyOrder["execution"],
  measures: ControlMeasure[],
  out: OrderProblem[],
  platoons?: readonly string[],
  forces?: readonly string[],
  weapons?: readonly TriggerWeapon[],
): OrderProblem[] {
  // 2-134's minimum: the LD and the objective (the time to initiate is `timeOfAttack`).
  if (!measures.some((m) => m.kind === "lineOfDeparture")) out.push(problem("noLineOfDeparture", "no line of departure (ATP 3-21.10 para 2-134: the minimum)"));
  if (measures.filter((m) => m.kind === "lineOfDeparture").length > 1) out.push(problem("oneLineOfDeparture", "lineOfDeparture: one a company"));
  for (const m of measures)
    if ((m.kind === "pointOfDeparture" || m.kind === "triggerLine") && m.platoon && platoons && !platoons.includes(m.platoon))
      out.push(problem("noSuchPlatoon", `${m.kind}: the side has no platoon ${m.platoon}`, { name: m.platoon }));
  // A trigger line lifting a weapon the side was not given lifts nothing (decision 134, step 4): refused, as a platoon it lacks is.
  for (const m of measures)
    if (m.kind === "triggerLine" && m.weapon && weapons && !weapons.includes(m.weapon))
      out.push(problem("noSuchWeapon", `triggerLine: the side has no ${m.weapon}`, { name: m.weapon }));
  // An axis of advance or a direction of attack is any unit's (decision 134, step 4): a platoon, or a squad of one.
  for (const m of measures) {
    if (!isWayOfAdvance(m) || m.unit === undefined || !platoons || platoons.includes(m.unit)) continue;
    const known = forces ? forces.includes(m.unit) : chainOf(m.unit).some((k) => platoons.includes(k));
    if (!known) out.push(problem("noSuchPlatoon", `${m.kind}: the side has no unit ${m.unit}`, { name: m.unit }));
  }
  const objectives = measures.filter((m) => m.kind === "objective");
  if (!objectives.length) out.push(problem("noObjective", "no objective (ATP 3-21.10 para 2-134: the minimum)"));
  if (!objectives.some((m) => m.kind === "objective" && m.name === order.mission.objective))
    out.push(problem("objectiveUnplaced", `the mission names objective "${order.mission.objective}", which no measure places`, { name: order.mission.objective }));
  if (objectives.length > 1) out.push(problem("oneObjective", "objective: one a company, for now"));
  for (const m of measures) {
    const check = CARRIED_OUT[m.kind];
    if (!check) out.push(problem("notCarriedOut", `${m.kind}: not yet carried out`, { kind: m.kind }));
    else {
      const why = check(m);
      if (why) out.push(problem("formNotYet", `${m.kind}: ${why}`, { kind: m.kind }));
    }
  }
  // One checkpoint the engine offers, or a route of drawn ones (decision 134): a route through an offered place is not built.
  const checkpoints = measures.filter((m) => m.kind === "checkpoint");
  if (checkpoints.length > 1 && !checkpoints.every((m) => m.kind === "checkpoint" && isForm(m.at, "at")))
    out.push(problem("onlyOneCheckpoint", "checkpoint: one the engine offers, or drawn ones as a route; not both, for now"));
  if (measures.filter((m) => m.kind === "assaultPosition").length > 1) out.push(problem("oneAssaultPosition", "assaultPosition: one a company"));
  if (measures.filter((m) => m.kind === "finalCoordinationLine").length > 1) out.push(problem("oneFinalCoordinationLine", "finalCoordinationLine: one a company"));
  if (measures.filter((m) => m.kind === "limitOfAdvance").length > 1) out.push(problem("oneLimitOfAdvance", "limitOfAdvance: one a company"));
  const boundaries = measures.filter((m) => m.kind === "boundary");
  if (boundaries.length > 1) out.push(problem("oneBoundary", "boundary: one a company"));
  for (const m of boundaries) {
    if (m.kind !== "boundary") continue;
    const laned = m.sides ? [...m.sides.left, ...m.sides.right] : Object.keys(m.lanes);
    if (!laned.length) out.push(problem("boundaryEmpty", "boundary: no platoon is given a lane"));
    for (const key of laned)
      if (platoons && !platoons.includes(key)) out.push(problem("noSuchPlatoon", `boundary: the side has no platoon ${key}`, { name: key }));
  }
  const sectored = measures.flatMap((m) => (m.kind === "sectorOfFire" ? [m.platoon] : []));
  for (const key of new Set(sectored)) {
    if (sectored.filter((k) => k === key).length > 1) out.push(problem("oneSectorAPlatoon", `sectorOfFire: one primary sector a platoon, and ${key} has more`, { name: key }));
    if (platoons && !platoons.includes(key)) out.push(problem("noSuchPlatoon", `sectorOfFire: the side has no platoon ${key}`, { name: key }));
  }
  out.push(...triggerProblems(ex.timeOfAttack, "timeOfAttack"));
  for (const m of measures) {
    // A drawn one with no trigger is gone by on the way in (decision 134); with one it is moved up to, and the trigger is checked as any.
    if (m.kind !== "assaultPosition" || (isForm(m.at, "area") && m.occupy === undefined)) continue;
    const problems = triggerProblems(m.occupy, "assaultPosition.occupy");
    out.push(...problems);
    if (!problems.length && ex.recon.squads === 0 && !needsNoScouts(m.occupy!))
      out.push(problem("noScoutsToFind", "assaultPosition.occupy: with no scouts it waits for an enemy found that nobody is sent to find", { where: "assaultPosition.occupy" }));
  }
  // Reconnaissance.
  const { squads, posts } = ex.recon;
  if (squads !== "onePerPlatoon" && !(Number.isInteger(squads) && squads >= 0 && squads <= 3)) out.push(problem("reconSquads", "recon.squads: 0 to 3, or one a platoon"));
  for (const [i, p] of (posts ?? []).entries()) {
    if (isSuggested(p, "towardObjective")) continue;
    if (!("suggested" in p) || p.suggested !== "observationPoint")
      out.push(problem("postOnlyOffered", `recon.posts[${i}]: only an observation point the engine offers, or straight toward the objective, for now`, { n: i + 1 }));
    else if (!(Number.isInteger(p.rank) && p.rank >= 1)) out.push(problem("postRank", `recon.posts[${i}]: a rank from 1`, { n: i + 1 }));
  }
  if (typeof squads === "number" && (posts?.length ?? 0) > squads)
    out.push(problem("postsTooMany", `recon.posts: ${posts!.length} posts for ${squads} scouts`, { n: posts!.length, m: squads }));
  // With no scouts out the company is never told it has found the enemy: H-hour has to come some other way.
  if (squads === 0 && !needsNoScouts(ex.timeOfAttack))
    out.push(problem("noScoutsToFind", "timeOfAttack: with no scouts it waits for an enemy found that nobody is sent to find; add a turn, at once, or the scouts lost", { where: "timeOfAttack" }));
  // A priority target the fire policy never calls only holds missions back (FIRE_RESERVE.attackerPriority).
  if (ex.fires.priorityTarget !== "none" && (ex.fires.policy === "sureMarks" || ex.fires.policy === "anyMark"))
    out.push(
      problem(
        "priorityNeverCalled",
        `fires: the ${ex.fires.policy} policy never calls a priority target, so naming one only holds its missions back; name none, or fire by doctrine or opportunity`,
        { name: ex.fires.policy },
      ),
    );
  // Tasks and the positions that go with them.
  for (const [key, task] of Object.entries(ex.tasks)) {
    if (platoons && !platoons.includes(key)) out.push(problem("noSuchPlatoon", `tasks: the side has no platoon ${key}`, { name: key }));
    if (task === "security") out.push(problem("securityNotOffered", `tasks.${key}: security is not offered when the company goes, for now`, { name: key }));
  }
  for (const m of measures) {
    if (m.kind !== "supportByFirePosition") continue;
    if (ex.tasks[m.platoon] !== "support")
      out.push(problem("supportNotTasked", `supportByFirePosition ${m.name}: platoon ${m.platoon} is not given the support task`, { name: m.platoon }));
  }
  // An attack by fire is delivered from "the general area" its position draws (FM 3-90 B-3): each wants the other.
  const abf = new Set(measures.flatMap((m) => (m.kind === "attackByFirePosition" ? [m.platoon] : [])));
  for (const key of abf)
    if (ex.tasks[key] !== "attackByFire") out.push(problem("attackByFireNotTasked", `attackByFirePosition: platoon ${key} is not given the attack-by-fire task`, { name: key }));
  for (const [key, task] of Object.entries(ex.tasks))
    if (task === "attackByFire" && !abf.has(key))
      out.push(problem("attackByFireNoPosition", `tasks.${key}: an attack by fire needs its attack-by-fire position drawn on the battle chart`, { name: key }));
  return out;
}
