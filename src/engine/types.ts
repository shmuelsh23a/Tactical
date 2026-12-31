import type { Fuze } from "./data/explosives.js";
import type { VehicleClass } from "./data/armor.js";
import type { Point } from "./geometry.js";
import type { SmokeSource } from "./data/smoke.js";
import type { CoverState } from "./data/directFire.js";
import type { Facing } from "./interior/floorPlan.js";

/** The two combatant sides. The umpire (מנחה) is not a combatant. */
export type Side = "RED" | "BLUE";

/**
 * Echelon levels referenced by the command-and-control table (פו"ש).
 *
 * `team` is a fire team: a force a commander has made out of part of
 * another one (`Game.detachTeam`, rules decision 89), which from that
 * moment is a force like any other. It is below `squad` because that is
 * where it sits in an order of battle, not because anything treats it
 * specially.
 */
export type Echelon = "team" | "squad" | "platoon" | "company" | "battalion" | "brigade";

/** Movement gait chosen for a unit's move action. */
export type MovementMode = "normal" | "run";

/**
 * A soldier's six traits, each 1–10 (author, 2026-09-22). Wisdom, luck and —
 * for a leader — intelligence and charisma act through morale (rules decision
 * 19); with `GameOptions.traitEffects` each also acts on the man's own
 * actions (decisions 69 and 72; see `traits.ts`).
 */
export interface Traits {
  strength: number;
  intelligence: number;
  wisdom: number;
  agility: number;
  charisma: number;
  luck: number;
}

/** How a soldier is holding up, as his own side is allowed to see it (decision 19). */
export type MoraleState = "steady" | "wavering" | "shaken" | "broken" | "heroic";

/**
 * A soldier's pool of will (rules decision 19). `will` is what he has left;
 * `ceiling` is the most it can ever come back to in this battle, and it only
 * falls — a pool that has been drained is never refilled.
 */
export interface SoldierMorale {
  will: number;
  ceiling: number;
  /**
   * The state as of the last morale step. `broken` and `heroic` are sticky —
   * set by a test, cleared by a rally or by time — and the rest are read off
   * his effective morale.
   */
  state: MoraleState;
  /** Last turn he was tested, for the every-few-turns rule. */
  lastTestTurn?: number;
  /** The turn a heroic response wears off. */
  heroicUntilTurn?: number;
  /** Times a leader has brought him back; each makes the next harder. */
  timesRallied: number;
}

/** How motivated a force is: sets the floor of its men's starting pool. */
export type Motivation = "poor" | "low" | "normal" | "high" | "fanatic";

/** How trained and blooded a force is: steadies its tests and its nerve under fire. */
export type Experience = "green" | "regular" | "veteran" | "elite";

/**
 * How ready a force is for the enemy (rules decision 86): 1 unaware, 2
 * alert, 3 stood to. It decides whether the force can be caught unready.
 */
export type Readiness = 1 | 2 | 3;

/**
 * Force quality (rules decision 83, decision 81's matrix): what kind of force it is — how it was
 * raised, trained and selected…
 */
export type ForceType = "irregular" | "regular" | "elite";

/** …and how much fighting it has seen. The matrix's two axes, 3 × 3. */
export type CombatExperience = "inexperienced" | "experienced" | "veryExperienced";

/** A cell of the force-quality matrix; `forceQuality` maps it onto motivation and experience. */
export interface ForceQuality {
  type: ForceType;
  experience: CombatExperience;
}

/**
 * A single dismounted soldier inside an infantry unit. Damage is tracked in
 * "damage points" (נק"פ) per the casualty rules:
 *   - from 5 nq"p the wound worsens by 1d4 every 5 turns,
 *   - at 8 nq"p the soldier is neutralized.
 */
export interface Soldier {
  id: string;
  damagePoints: number;
  neutralized: boolean;
  /** Turn index on which this soldier first reached the bleeding threshold. */
  bleedingSinceTurn?: number;
  /** Drawn when the game is played with morale (rules decision 19). */
  traits?: Traits;
  /** How tired he is (rules decision 71): see `FATIGUE`. Absent: fresh. */
  fatigue?: number;
  /**
   * The force's leader: a squad's squad leader, a command group's commander.
   * Only a leader has leadership (intelligence + wisdom + charisma).
   */
  leader?: boolean;
  /** His pool of will; present only when the game is played with morale. */
  morale?: SoldierMorale;
  /**
   * How badly he was last hit, by anything (rules decisions 26 and 27).
   * Absent until he is.
   */
  wound?: "light" | "serious" | "killed";
  /** What put him out of the fight, when a hit did (not bleeding). */
  outBy?: "smallArms" | "explosive";
  /** Gave himself up inside a building, broken and cornered (rules decision 103): out of the battle, a prisoner, not hit. */
  captured?: boolean;
  /**
   * His ammunition (rules decision 127, decision 73's "one counter a man"):
   * the rounds for his weapon, and his hand grenades. Absent in a game
   * played without ammunition, where nobody runs out.
   */
  rounds?: number;
  grenades?: number;
}

/** Parts of an armoured vehicle, per the armour-damage table (טבלת נזק שריון). */
export type TankPart = "turret" | "hullFront" | "hullRear" | "track" | "driver";

/** Crew positions inside an armoured vehicle. */
export interface CrewMember {
  id: string;
  role: "commander" | "gunner" | "loader" | "driver";
  damagePoints: number;
  neutralized: boolean;
}

/** Per-component damage state of an armoured vehicle. */
export interface VehicleState {
  /** Accumulated damage points on each hit location that tracks nq"p. */
  componentDamage: Record<TankPart, number>;
  crew: CrewMember[];
  mobilityKilled: boolean; // engine or track disabled
  destroyed: boolean; // catastrophic (e.g. ammo) kill
  /** Heading in degrees (0 = +x): which side a round strikes (rules decision 78). */
  facing: number;
  /** What kind of vehicle (rules decision 78). Absent: a main battle tank. */
  vehicleClass?: VehicleClass;
}

/**
 * A playable force/unit. Infantry units carry `soldiers`; vehicles carry
 * `vehicle`. A unit occupies a single map point at the tactical scale used.
 */
export interface Unit {
  id: string;
  name: string;
  side: Side;
  echelon: Echelon;
  /**
   * "infantry" / "vehicle" are fighting forces. "command" is the player's own
   * command group (חפ"ק): a movable element that serves as the order-frequency
   * reference for the C2 (פו"ש) rules and can be targeted, but is not a primary
   * fighting force. Command groups carry `soldiers` so they can take casualties.
   */
  kind: "infantry" | "vehicle" | "command";
  position: Point;

  soldiers?: Soldier[];
  vehicle?: VehicleState;

  /** Whole-unit status. */
  neutralized: boolean;
  /** Can only retreat once neutralized by the 50%-attrition rule. */
  canOnlyRetreat: boolean;

  // --- per-turn / cross-turn flags consumed by movement & fire rules ---
  /**
   * Movement budget spent this turn, in metres of flat going. On flat ground
   * that is the distance moved; a climb costs more (rules decision 15). Zero
   * means the force has not moved, which is what "hidden" reads.
   */
  movedThisTurn: number;
  /** True if any of this turn's movement was made at a run (easier to spot). */
  ranThisTurn: boolean;
  /** True if the unit fired/acted during the current turn. */
  firedThisTurn: boolean;
  /**
   * Turns this force has fired, which tire its crews (rules decision 42).
   * Kept only in a game on the research figures; absent, it is fresh.
   */
  turnsFiring?: number;
  /** True if the unit took a hit this turn (blocks movement next turn). */
  hitThisTurn: boolean;
  /** True if the unit was hit last turn (movement currently blocked). */
  movementBlocked: boolean;
  /** True while the unit is under enemy fire (moves at half pace). */
  underFire: boolean;
  /**
   * Its men have gone to ground under shellfire and not moved since (rules
   * decision 30): the next rounds find them lying down.
   */
  downUnderShelling?: boolean;

  // --- posture: how well protected, and how hard to find (decision 12) ---
  /**
   * Consecutive turns the force has stayed put. A force that holds still is
   * **hidden** (looked for in the 20 m band, not the 300 m one) and, past the
   * dig-in threshold, works on its position.
   */
  stationaryTurns: number;
  /**
   * Protection the ground gives it: what it started with (terrain, a prepared
   * position) raised by whatever it has dug. Recomputed each turn's upkeep, so
   * a force that gets up and moves loses what it dug.
   */
  cover: CoverState;
  /** Protection it holds without digging — terrain, or a prepared position. */
  baseCover: CoverState;
  /**
   * The force is a machine gun team: it carries a crew-served **medium
   * machine gun** and fires `MEDIUM_MG_BANDS` out to the published 800 m
   * (rules decision 90), where a rifle squad stops at 400 m. Absent: it
   * fires נק"ל\u05deקלעים like any other infantry.
   */
  mediumMg?: boolean;
  /** True while the force is working on its camouflage (הסוואה). */
  camouflaging: boolean;
  /** True while the force is scouting (סיור): looks better, walks only. */
  scouting: boolean;
  /** Turns of camouflage work banked; moving throws them away. */
  camouflageTurns: number;
  /**
   * The arc the force has been told to watch (גזרת תצפית), if it has been given
   * one. Absent means all-round observation: no better anywhere, no worse
   * anywhere (rules decision 14).
   */
  observationSector?: ObservationSector;
  /**
   * The bearing its position faces (rules decision 85): set when it digs in
   * or from a prepared position's spec, toward the arc it watches or the
   * enemy it knows of, and given up when it moves. A dug or prepared
   * position's cover counts in full only toward it. Absent: all-round.
   * Fixed once set: a position is dug one way, so re-pointing the force's
   * observation sector later changes where it looks (and can be caught
   * from), not which way its parapet faces.
   */
  front?: number;
  /**
   * Caught unready (rules decision 85): fired on from outside the arc it
   * watched by an enemy its side had not seen. Its own fire is cut until the
   * end of this turn.
   */
  surprisedUntilTurn?: number;
  /**
   * Its readiness (rules decision 86): set by the scenario, raised by what it
   * sees — an indication of the enemy a level, the enemy itself or its fire
   * all the way. Absent: {@link READINESS}'s default, alert.
   */
  readiness?: Readiness;
  /**
   * An observation post (תצפית), put out in mission planning (rules decision
   * 38): while it stays put it sees a force on the move out to
   * `OBSERVATION_POST_RANGE_M`. Moving or firing ends it — it has given itself
   * away, or gone to do something else.
   */
  observationPost?: boolean;

  // --- engineering (rules decision 16) ---
  /**
   * Whether this force may lay a charge during play. Off for an ordinary
   * force: the work belongs to an **insurgent or special force**, and until
   * force *types* exist — they arrive with echelon scaling (backlog 3) — this
   * flag is how a scenario says which force is one.
   */
  canLayCharges?: boolean;
  /**
   * Breaching charges carried (decision 125): kit of its own, apart from
   * the mines and IEDs above. A squad the player names its platoon's breach
   * element in planning carries them, and so does any engineer force a
   * scenario gives them to. Each breach set, or lost with the work, spends one.
   */
  breachingCharges?: number;
  /** Named its platoon's breach element in planning (decision 125). */
  breachElement?: boolean;
  /**
   * Decision 16's mines and IEDs it carries, in a game played with
   * ammunition (rules decision 127): the scenario's number, 2 when it says
   * nothing. Absent: unbounded, as before.
   */
  charges?: number;
  /**
   * What the squad carries apart from its men's own (rules decision 127),
   * until weapons move to the man (decision 73): its 40 mm and its rockets.
   */
  ammo?: SquadAmmo;
  /** Named its side's ammunition bearers in planning (decision 127): it carries `carried` forward. */
  ammoBearer?: boolean;
  /** The ammunition a bearer squad carries for others (decision 127). */
  carried?: AmmoStock;
  /** The charge this force is laying, while it is laying one. */
  layingCharge?: ChargeWork;
  /**
   * Below ground, in this tunnel (decision 137): its mark stays where it went
   * down, and nothing on the map sees it, fires at it or reaches it.
   */
  below?: string;

  // --- covering fire (חיפוי, rules decision 18) ---
  /**
   * Set while the force is holding its fire ready for the enemy to act rather
   * than shooting at something now. Declared in advance, spends the force's
   * action for the turn, and is consumed the moment it fires.
   */
  covering?: CoveringPosture;

  // --- morale (rules decision 19) — absent unless the game plays it ---
  /** How motivated the force is; "normal" when not given. */
  motivation?: Motivation;
  /** How experienced the force is; "regular" when not given. */
  experience?: Experience;
  /**
   * Its cell of the force-quality matrix (rules decision 83), which set the
   * two above; regular, experienced when not given. Read again by the
   * quality gap (rules decision 84) between two forces in a firefight.
   */
  quality?: ForceQuality;
  /**
   * Which of the traits' rules act on this force's men (rules decisions 69
   * and 71): set by the game at `addUnit` from `GameOptions.traitEffects`
   * and `GameOptions.fatigue`, so the combat functions read the switch off
   * the force rather than having it threaded through each of them. Absent:
   * the traits act through morale only, as before.
   */
  traitRules?: { effects?: true; fatigue?: true };
  /**
   * How hard it is being shot at (דיכוי): added as fire arrives, halved at the
   * end of every turn. Suppressed at 15, pinned at 40.
   */
  suppression?: number;
  /**
   * Of {@link suppression}, the share its own side's strays put on it (rules
   * decision 133): halved with it, never more than it. Absent: none.
   */
  strayedSuppression?: number;
  /**
   * The force broke and is running. The engine has taken it — it runs to its
   * commander, does not fire and cannot be given orders — until a leader
   * rallies enough of it.
   */
  routing?: boolean;
  /** The force broke with the enemy on top of it and gave itself up. */
  surrendered?: boolean;
}

/** What a squad carries on the squad rather than on a man (rules decision 127). */
export interface SquadAmmo {
  rifleGrenades: number;
  rockets: number;
}

/** A stock of ammunition: a cache's, or what a bearer squad carries (rules decision 127). */
export interface AmmoStock {
  rounds: number;
  grenades: number;
  rifleGrenades: number;
  rockets: number;
}

/**
 * An ammunition cache put out in mission planning (rules decision 127):
 * "a pre-positioned and concealed supply point" (ATP 3-21.10 (2026), para
 * 4-46). Its side's only: the enemy never sees one, and takes it by
 * reaching it unguarded.
 */
export interface AmmoCache {
  id: string;
  side: Side;
  position: Point;
  stock: AmmoStock;
  /** A defender's, at a squad's position or its alternate: whose. */
  forUnitId?: string;
  /**
   * Taken by the enemy (decision 127): gone from play, but still on its
   * side's map until one of its own forces comes to it and finds it gone.
   */
  taken?: boolean;
}

/**
 * A force watching for the enemy to move, fire or assault (חיפוי, rules
 * decision 18). It is a posture rather than an order: the force has spent its
 * action on it, and holds it until it fires, moves, or is told otherwise.
 */
export interface CoveringPosture {
  /** What it will shoot with when the moment comes. */
  weapon: "smallArms" | "sustainedMg";
  /** The turn it was declared, for the narration. */
  declaredTurn: number;
}

/** Where a breaching charge goes (decision 124): a face of a house, named from outside. */
export interface BreachTarget {
  buildingId: string;
  facing: Facing;
}

/** A tunnel's portal, as the map knows it (decision 137). */
export interface PortalRef {
  tunnelId: string;
  portalId: string;
}

/**
 * A charge being laid during play (rules decision 16).
 *
 * The position is stamped when the work is begun, not read when it finishes:
 * a force cannot move without losing the work, so the two are the same place —
 * but the charge belongs to the ground that was prepared, not to wherever the
 * unit object happens to be by the time the turn ends.
 */
export interface ChargeWork {
  /**
   * A charge for the ground, a breaching charge against a house's wall
   * (decision 124), or the work of sealing a tunnel's portal (decision 137).
   */
  type: Mine["type"] | "breach" | "seal";
  /** The breaching charge's wall. */
  breach?: BreachTarget;
  /** The portal being sealed. */
  portal?: PortalRef;
  position: Point;
  /** Turns of work banked. Counted at the end of each turn it survived. */
  turnsWorked: number;
  /** The turn the work was begun, for the narration. */
  startedTurn: number;
}

/**
 * A sector of observation (גזרת תצפית): where a force has been told to look.
 * An arc, not a line — a squad watches a frontage, not a bearing.
 */
export interface ObservationSector {
  /**
   * Centre of the arc, in degrees, 0 along +x — the same convention as
   * `VehicleState.facing`.
   */
  bearing: number;
  /** Total width of the arc in degrees, split evenly either side of `bearing`. */
  width: number;
}

/** Smoke / obscuration screen present on the map. */
export interface SmokeScreen {
  id: string;
  center: Point;
  radius: number;
  /** Turns remaining before it dissipates. */
  turnsRemaining: number;
}

/** A laid charge/mine on the map (מטען נ"א / נ"ט). */
export interface Mine {
  id: string;
  side: Side;
  type: "antiPersonnel" | "antiTank";
  position: Point;
  armed: boolean;
  detected: boolean;
}

/**
 * A smoke screen called for but still in flight. Grenade smoke never queues —
 * it is in place the moment it is thrown — so only mortar and artillery screens
 * appear here, waiting out the delivering weapon's שיהוי.
 */
export interface PendingSmokeMission {
  id: string;
  source: SmokeSource;
  side: Side;
  target: Point;
  radius: number;
  /** Turn index on which the screen appears. */
  resolvesOnTurn: number;
}

/** A queued indirect-fire mission awaiting its impact-delay resolution. */
export interface PendingFireMission {
  id: string;
  weapon: string; // key into the explosives table
  side: Side;
  target: Point;
  /** Turn index on which the mission resolves. */
  resolvesOnTurn: number;
  /** Whether a UAV footprint covers the target (improves accuracy). */
  observedByUav: boolean;
  /** Rounds fired together, landing at once. Absent: one. */
  rounds?: number;
  /** How the rounds are fuzed (rules decision 31). Absent: impact. */
  fuze?: Fuze;
}
