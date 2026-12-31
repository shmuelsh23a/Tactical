import {
  ASSAULT_RANGE_M,
  EXPLOSIVES,
  EYE_HEIGHT,
  FACINGS,
  PHASES,
  facingOf,
  GOES_INSIDE,
  RIFLE_GRENADIERS,
  angleBetween,
  distanceToPolygon,
  pointInPolygon,
  bearingDegrees,
  distance,
  suppressionLevel,
  terrainBlocksSight,
  type Facing,
  type Game,
  type MapObject,
  type MovementMode,
  type Phase,
  type Point,
  type Side,
  type AssaultResult,
  type DirectExplosiveResult,
  type DirectFireResult,
  type StandingOrderExecution,
  type Unit,
  type WithCoveringFire,
  MASKED_BY_FRIENDS,
  groundOf,
} from "../engine/index.js";
import { AXIS_CLOSE_M, AXIS_END_M, AXIS_TURN_ASIDE_M, axesOf, axisStep, bypassedBy, clearOnAxis, insideAxis, lengthOf, whereAlong, type Axis, type AxisStep } from "./axisOfAdvance.js";
import { hasEyesOn, sideView } from "./hotseat.js";
import { HOLD_RELEASES, isHoldRelease, type HoldRelease } from "./order.js";
import { HOLD_SHORT_M, enemyInSightNear, platoonKey, type CompanyOrders } from "./company.js";
import { bestVantages, isDeadGround } from "./deadGround.js";
import { chainOf } from "./unitTree.js";
import { against, hasLength, middleOf, nearestOnLine, offsetLine, spotsInside } from "./polyline.js";

/**
 * The squad drill (backlog 15 and 20): how a simulated subordinate carries out
 * the order it was given — bounds, overwatch, fire sectors, when to open fire,
 * when to assault, when to break contact.
 *
 * **It is data.** A drill is a {@link SquadDrill}, a handful of named numbers
 * and switches, interpreted by the small executor below; nothing about a
 * particular doctrine is written into the code. That is what the TTP editor
 * (backlog 20) will edit, so it must stay a description a form can hold.
 *
 * Three rules it keeps, and must go on keeping:
 * - **It decides; the engine resolves.** It emits the actions a player clicks
 *   — standing orders, fire, assaults, postures, the command group's moves —
 *   and never touches a rule or a roll.
 * - **It sees what its side sees.** Everything it knows of the enemy comes from
 *   `sideView` — where each enemy was **last seen**, not where it is — never
 *   from `game.units`.
 * - **It is measurable.** The balance harness (src/sim/balance.ts) plays any
 *   drill, so a doctrine can be put to numbers.
 */
export interface SquadDrill {
  name: string;
  /**
   * The arc a force takes as its own to shoot into, in degrees, centred on its
   * axis — towards the objective for an attacker, towards the threat for a
   * defender. 360 is "anything in reach". A narrower sector spreads a
   * platoon's fire across the enemy's frontage instead of every squad firing
   * at the nearest enemy.
   */
  sectorWidth: number;
  /** With nothing in its sector, a force may shoot at anything in reach. */
  engageOutsideSector: boolean;
  /** How far a force bounds once in contact, and at what gait. Out of contact it walks. */
  bound: { metres: number; gait: MovementMode };
  /** Bounding overwatch: in contact, half the forces bound while half hold and shoot. */
  overwatch: boolean;
  /** The furthest an attacker shoots, in metres. */
  attackFireRange: number;
  /** A defender holds its fire until the enemy is this close. */
  openFireRange: number;
  /** A defender with nothing to shoot at covers its front (חיפוי). */
  coverWhenIdle: boolean;
  /**
   * Assault inside this range, throwing this many grenades — a man on the
   * research figures (rules decision 46), for the force on the document's.
   */
  assault: { range: number; grenades: number };
  /**
   * The breach (decisions 124–125, the author's rulings of 2026-11-19): an
   * attacking side's breach squad charges a wall of every house it knows an
   * enemy to be in — the wall in reach nearest it, never the front door's
   * face — and does not clear; the squads that would assault that house hold
   * until the charge is set, then go in by it. A second charge on another
   * wall if the first is lost and the squad still fit, then the door. The
   * rest stop waiting after `waitTurns` turns (⚠️ ours). Absent: no breach.
   */
  breach?: { waitTurns: number };
  /**
   * The squad's grenadiers (author, 2026-09-28): one 40 mm launcher for every
   * `menPerLauncher` men still fighting — two in a nine-man squad, one in a
   * fire team, as a NATO squad carries them. Each fires rifle grenades at the
   * force's target, alongside its rifles, once the target is inside the
   * weapon's range (the document's 100 m). Null: a squad of riflemen only.
   */
  grenadiers: { menPerLauncher: number } | null;
  /**
   * Heavy weapons (2026-10-03, ⚠️ ours — a drill, until doctrine gives one).
   * A tank fires its main gun at its target out to `tankGunRange`, as FM
   * 3-06.11 has tanks support infantry against buildings; a squad whose
   * target is a vehicle fires its RPG at it out to `rpgRange`. Absent: a
   * vehicle fires its coaxial gun only, and a squad carries no RPG — as
   * every drill did before buildings and armour were modelled (decisions
   * 76–78).
   */
  heavyWeapons?: { tankGunRange: number; rpgRange: number };
  /**
   * Break contact: a force whose ready men fall below `readyShareBelow` of its
   * strength withdraws `fallBack` metres away from the enemy — before it
   * breaks, rather than after. Null: it fights until morale decides.
   */
  breakContact: { readyShareBelow: number; fallBack: number } | null;
  /** An attacker's command groups follow this far behind the centre of their forces; a defender's stay put. */
  commandGroupBehind: number;
  /**
   * Move off a shelled position (author, 2026-09-23): a defending force whose
   * men have gone to ground under shellfire, with no enemy it knows of within
   * `contactWithin` metres, runs `metres` to the rear — once. It leaves its
   * prepared position, roof and all, for ground the enemy's guns have not
   * registered. Absent: it stays in its hole.
   *
   * `alternateOnly`: only a force with an alternate position prepared for it
   * goes, and to that — "an alternate position … when the primary position
   * becomes untenable" (ATP 3-21.8 (2024), para 5-22; drill audit, D6) —
   * never one holding a house, which leaves only by its commander's order
   * (decision 106).
   *
   * `untenable` (decision 121, the author, 2026-10-24): it goes only when
   * the position "becomes untenable" (para 5-22) — the force shelled this
   * turn or last, pinned, and an enemy seen this turn or last within
   * `enemyWithin` metres of it on any bearing — in place of the
   * `contactWithin` guard, which kept it from going with an enemy near. Any shelling at all moved it too soon: the
   * attack took the post it left (balance.md, the probe of 2026-10-24).
   */
  displace?: { metres: number; contactWithin: number; alternateOnly?: boolean; untenable?: { enemyWithin: number } };
  /**
   * Counterattack (rules decision 60, author 2026-09-30: "a squad in reserve;
   * platoon counterattacks by drill"). A defending platoon's reserve
   * ({@link DrillTask.reserves}) holds its own position until one of the
   * platoon's forward positions is lost, and then retakes it without waiting
   * for an order. A position is lost when the squad that held it is out of
   * the fight or gone from it (not moved on purpose to its alternate
   * position) and an enemy seen this turn or last is within `lostWithin`
   * metres of it. The reserve takes the lost position nearest it, goes at
   * `gait` for the enemy nearest that position, assaults it by the drill's
   * assault rule, and once no enemy is seen on the position it takes the
   * position and holds it. A mark older than that (decision 57) does not
   * count: the enemy may have gone. Null: the reserve stays where it is and
   * fights from there. `holdFire`: until it is committed the reserve does
   * not give itself away — no fire, no assault (the author, 2026-10-21,
   * decision 105: "farther back, holding fire").
   *
   * `flank`: the reserve goes in from the side — first to a point this many
   * metres to one side of the lost post, across the enemy's line of
   * approach, the side nearer it, in the nearest cover there — "from a new
   * or unexpected direction" (ATP 3-21.8 (2024), para 3-105; drill audit,
   * D6). With the enemy already in assault reach, it goes straight in.
   * Absent: straight at him.
   */
  counterattack: { lostWithin: number; gait: MovementMode; holdFire?: boolean; flank?: number } | null;
  /**
   * Shoot back at what is shooting at you (Battle Drill 2 step 11a(1): the
   * squad in contact "destroys or suppresses enemy weapons that are firing
   * most effectively against it"; 2A step 6c(2) puts crew-served weapons
   * first). `since` is how many turns of incoming fire to weigh.
   *
   * Without it a force shoots at the **nearest** enemy in its sector,
   * which is ours and is not a doctrinal rule at all.
   *
   * It reads `Game.fireReceived`, the umpire's record of who fired on this
   * force — and only counts a firer the side actually holds a mark on, so
   * a force does not learn where an unseen enemy is by being shot by it.
   */
  returnFire?: { since: number };
  /**
   * Greatest threat first, and no piling on (drill audit, A6/D2; the
   * author's ruling 6, both sides). In the fire phase a force takes, in
   * order: who is firing on it (`returnFire`'s weight), whatever its sector;
   * then, of the rest, a crew-served weapon or a vehicle before riflemen —
   * "enemy weapons that are firing most effectively against it" (Battle
   * Drill 2 step 11a(1)), "crew-served weapons first" (2A step 6c(2)), "the
   * greatest threat first" (ATP 3-21.8 (2024), para A-3) — in its sector
   * before outside it, the nearest first; and an enemy already pinned only
   * when nothing else is in reach ("avoid target overkill", para A-6). A
   * pinned enemy is something a firer can watch happen, as the suppression
   * gate reads it.
   *
   * Absent: the nearest in the sector (with `returnFire`, whoever is firing
   * on it first, and then only inside the sector).
   */
  threatFirst?: boolean;
  /**
   * A defending platoon opens fire together (drill audit, D4): once one of
   * its forces has fired, the rest fire from the next turn at anything in
   * the drill's attack range — "a trigger line … to initiate and mass fires
   * into an engagement area" (ATP 3-21.8 (2024), para 5-208). Absent: each
   * force holds to `openFireRange` by itself, and the nearest gives itself
   * away alone.
   */
  massedOpening?: boolean;
  /**
   * Flank and rear security (Battle Drill 2 step 10: the squads not in
   * contact observe "to the flanks and rear of the platoon"; step 12b
   * deploys the last squad to it). A platoon the company puts on
   * `security` holds where it stands and watches the reverse of the axis
   * to the objective, in an arc this wide — the one direction the rest of
   * the company has its back to. Absent: a security platoon still holds,
   * but watches all round like anything else.
   */
  security?: { arc: number };
  /**
   * The base of fire shifts rather than stops (Battle Drill 2 step 13b(3):
   * "the prearranged signal for the base-of-fire element to lift **or
   * shift** direct fires to the **opposite flank** of the enemy position",
   * with the warning that "the assault element MUST pick up and maintain
   * effective fires throughout the assault — handover of responsibility
   * for direct fires ... is critical"; step 13b(5) adds that the base of
   * fire "must be able to identify the **near flank** of the assaulting
   * squad(s)").
   *
   * So once the assault is in, a supporting force keeps firing, but takes
   * its targets from the far side of the objective: the enemy further than
   * `clear` metres from the nearest assaulting squad, so its fire falls
   * away from the men going in rather than across their front. With
   * nothing that far out it holds its fire rather than shoot into the
   * assault — which is the handover.
   *
   * Absent: a base of fire shoots at whatever its sector gives it, assault
   * or no assault, which is ours and is how every table before 2026-10-11
   * was measured.
   */
  shiftToFarFlank?: { clear: number };
  /**
   * The leader goes forward (Battle Drill 2 step 4). An attacking command
   * group follows `behind` metres back from whichever of its own forces is
   * nearest the enemy, instead of `commandGroupBehind` from the centre of
   * all of them — so it closes on the contact as the fight develops. It is
   * not free: a command group further forward is a command group that can
   * be lost (decision 55).
   *
   * Absent: it keeps station on the centre, which is ours.
   */
  leaderForward?: { behind: number };
  /**
   * Consolidate on the objective (Battle Drill 2 step 14; 2A step 12). A
   * force that has taken its objective — on it, with no enemy it knows of
   * within `nothingWithin` metres — does not simply stand there:
   *
   * - it takes a **sector of fire** `arc` degrees wide, facing on past the
   *   objective, which is where a counterattack comes from (step 14c, "the
   *   platoon leader assigns sectors of fire for each squad"; step 14d puts
   *   the key weapons on the most dangerous approach);
   * - it **holds** where it is instead of wandering on; and
   * - it **covers** that arc rather than hunting a target (step 14h, the
   *   observation posts "to warn of enemy counterattacks").
   *
   * Not yet the digging. Step 14f has the men take hasty defensive
   * positions, and the engine only prepares a position in the planning
   * phase (`prepareAlternatePosition`), so a force that has just taken an
   * objective cannot improve its cover there. That is the one part of
   * consolidation still missing, and it is the part that would most help
   * against the counterattack.
   *
   * Absent: a force that has taken a position stands on it in the open,
   * facing the way it came — which is ours, and is the asymmetry the
   * defender's reserve has been counterattacking into (decision 60).
   */
  consolidate?: {
    nothingWithin: number;
    arc: number;
    /**
     * Across to the far side (ATP 3-21.10 (2026) para 2-181: the squads
     * "move quickly across the objective. When they reach the far side, they
     * take up hasty fighting positions and continue to fire at the
     * withdrawing enemy"): this many metres past the objective along the
     * line of attack, in the nearest cover there (`coverInPlace`), and no
     * further — a company does not pursue on its own (para 2-3; decision
     * 130). Absent: it consolidates where it stands, as before 2026-11-23.
     */
    farSide?: number;
  };
  /**
   * Halting and bounding into cover (drill audit, A5). Once in contact, a
   * squad that halts takes the nearest cover within `within` metres of
   * where it stands — "the squads not in contact [take up] covered and
   * concealed positions in place" (Battle Drill 2 step 10) — and a bound
   * ends in the nearest cover within `within` of where it would have
   * stopped: "the moving fire team proceeds to the next covered position"
   * (step 13b(6)(e)). With none that near, it stops where it is.
   *
   * Absent: a halt is wherever the squad stood, and a bound ends at a
   * point, in the open or not — ours.
   */
  coverInPlace?: { within: number };
  /**
   * A defender plans its fires in depth (decision 119, the author's ruling
   * of 2026-10-23: for doctrine only): of its five targets, one far out and
   * one behind its positions (`planDefenderFires`). Absent: all five close,
   * as before — the untrained variant's plan.
   */
  fireInDepth?: boolean;
  /**
   * Screening smoke from the squad's own launchers (Battle Drill 2 step
   * 11a(3): the squad in contact "places **screening smoke** (M203 and
   * M320) to prevent the enemy from seeing the manoeuvre element"; 2A step
   * 6c(3) the same). A supporting force whose company has gone in puts a
   * grenade screen on the enemy position it can reach, up to `screens` of
   * them a battle, and not on one already screened.
   *
   * The doctrinal purpose is worth keeping in view: it is there to break
   * the enemy's **sight** of the assault, not to hurt him. Our grenadiers
   * fire HE only (`grenadiers`), and smoke has so far been a mortar
   * mission the company calls — so a squad has had no way to screen its
   * own manoeuvre. Grenade smoke costs no fire mission (decision 56).
   */
  screeningSmoke?: { screens: number };
  /**
   * Fight as fire teams (**Battle Drill 2A**, Conduct a Squad Assault,
   * 07-SQD-D9515). A squad that comes into contact splits itself: the part
   * being shot at stays where it is and becomes the **support by fire**
   * team (step 6b), and the part that is not in contact becomes the
   * **assault** team (the note at step 7) and goes on.
   *
   * This is the drill that could not be expressed at all until a commander
   * could make a team out of his own men (`Game.detachTeam`, decision 89):
   * with a squad as one token there is no such thing as half of it firing
   * while the other half moves.
   *
   * - `splitAt`: how near a known enemy a squad has to be before it
   *   divides — contact, in the drill's terms ("the drill begins when the
   *   enemy initiates direct fire contact").
   * - `minMen`: a squad below this strength does not divide. Two men
   *   fighting as two forces of one is not a fire team, and each would be
   *   finished by its first casualty.
   *
   * ⚠️ Both numbers are ours, and so is the even split: a NATO squad is
   * two fire teams of four, so half the men is the doctrinal shape, but
   * which half is a leader's choice the drill does not standardise.
   */
  fireTeams?: { splitAt: number; minMen: number };
  /**
   * How far a machine gun team engages (rules decision 90, ATP 3-21.8
   * para C-119 and its Appendix C table: the M240-series reaches an area
   * target at **800 m** on its bipod). A force carrying a medium machine
   * gun (`Unit.mediumMg`) shoots this far instead of the drill's rifle
   * ranges, which is the point of having one in a base of fire.
   *
   * Absent: a machine gun team engages at `attackFireRange` /
   * `openFireRange` like everything else.
   */
  machineGuns?: { range: number };
  /**
   * A base of fire needs a **field of fire**, not only cover (ATP 3-21.8
   * (2024) para **3-102**: the base-of-fire element "occupies positions
   * that afford the best possible cover and concealment, **a clear view,
   * and clear fields of fire**").
   *
   * Without this, a supporting platoon halts as soon as it is within
   * `attackFireRange` of the enemy and fires from wherever it happens to
   * be — which, when its company waited in dead ground, is ground chosen
   * for having *no* line of sight to the objective. Measured: zero of
   * fourteen forces firing, turn after turn, with three to six of them in
   * range and unable to see (docs/balance.md, *Does suppression pay?*).
   *
   * With it, a supporting force that cannot see the enemy it knows of
   * moves to the nearest position that can (`bestVantages`, the same
   * finder the scouts' observation points use), no closer than
   * `minRange` to it.
   */
  baseOfFirePosition?: { minRange: number };
  /**
   * How a squad scouts, when its company sends it ahead (rules decisions
   * 52–54; which squads, from where and for how long are the company's, in
   * `company.ts`). A scout walks, looks harder and holds its fire, so what
   * it sees stays on its side's map and its guns have eyes. `watchTurns`:
   * bound and observe — after each 50 m bound it halts and watches this many
   * turns before the next; a force that has stopped is one that looks (rules
   * decision 53), one that walks on finds a still enemy only within 20 m.
   * 0 or absent: it walks on.
   */
  scouting?: { watchTurns?: number };
}

/**
 * How a squad carries its grenadiers (author, 2026-09-28): one 40 mm launcher
 * for every four men still fighting. The drills' default, and the live
 * game's: a player's squad fires its grenadiers with its rifles, as a
 * simulated one does (rules decision 45).
 */
export const SQUAD_GRENADIERS = RIFLE_GRENADIERS; // the engine's figure (data/explosives.ts)

/**
 * A tank's main gun out to 1,500 m, and an RPG at armour out to 300 m.
 * ⚠️ Ours: the RPG-7's table runs to 700 m at 10%, but crews hold their
 * shot to about 300 m, where it hits a quarter of the time or better.
 */
const HEAVY_WEAPONS = { tankGunRange: 1500, rpgRange: 300 } as const;

/**
 * The plain script the balance harness first measured with: everyone shoots
 * the nearest enemy in reach, half bound while half fire, nobody breaks
 * contact. Kept as the baseline a drill is compared against.
 */
export const PLAIN_SCRIPT: SquadDrill = {
  name: "plain script",
  sectorWidth: 360,
  engageOutsideSector: true,
  bound: { metres: 100, gait: "run" },
  overwatch: true,
  attackFireRange: 400,
  openFireRange: 400,
  coverWhenIdle: true,
  assault: { range: 25, grenades: 1 },
  grenadiers: SQUAD_GRENADIERS,
  heavyWeapons: HEAVY_WEAPONS,
  breakContact: null,
  commandGroupBehind: 80,
  counterattack: { lostWithin: 50, gait: "run", holdFire: true },
  // A base of fire goes where it can see (ATP 3-21.8 (2024), para 3-102), and a machine gun
  // shoots as far as it reaches (decision 90): without them a platoon on support sat blind in
  // the dead ground it waited in, and a base of fire lost to massing (decision 112).
  machineGuns: { range: 800 },
  baseOfFirePosition: { minRange: 150 },
};

/**
 * A Western squad drill, in the game's terms (⚠️ ours, a first draft for the
 * author and the TTP editor to correct):
 * - **sectors of fire** — each force engages what is in front of it, in a 60°
 *   arc on its axis, and only strays when its sector is empty;
 * - **bounding overwatch** in pairs, short rushes (50 m) at a run;
 * - the attacker **opens fire at 300 m**, where the rifle table starts to pay;
 * - the defender **holds fire to 200 m** — fire discipline, so the first
 *   volley lands where it is worth most and the position stays hidden until
 *   then;
 * - a force **breaks contact** at half strength rather than waiting to rout;
 * - a defending platoon's reserve **counterattacks** a lost position at a run
 *   (the author's rule, decision 60; the 50 m that makes a position lost is
 *   ours).
 */
export const WESTERN_DRILL: SquadDrill = {
  name: "western drill",
  sectorWidth: 60,
  engageOutsideSector: true,
  bound: { metres: 50, gait: "run" },
  overwatch: true,
  attackFireRange: 300,
  openFireRange: 200,
  coverWhenIdle: true,
  assault: { range: 25, grenades: 1 },
  grenadiers: SQUAD_GRENADIERS,
  heavyWeapons: HEAVY_WEAPONS,
  breakContact: { readyShareBelow: 0.5, fallBack: 150 },
  commandGroupBehind: 80,
  counterattack: { lostWithin: 50, gait: "run", holdFire: true },
};

/**
 * The doctrinal drill: the western drill with every gap from
 * docs/doctrine-gap.md that lives at squad level turned on, so the set can
 * be measured as one thing (rung A of the ladder in that file).
 *
 * The numbers are still ours — the drills give the steps and their order,
 * not thresholds — but each switch now does what a numbered step says
 * rather than what we invented. Cited by option, in `SquadDrill` above.
 *
 * No **`breakContact`** reflex: the Break Contact drill (07-PLT-D9505)
 * starts "on orders", and a squad that cannot go on suppresses (Battle
 * Drill 2 step 13c). A defender breaks on its commander's criteria
 * (decision 107); an attacking squad fights on (drill audit, A4).
 *
 * ⚠️ Not yet doctrinal, and deliberately so:
 * - **`bound.metres`** stays a fixed distance where the drills give the
 *   leader a distance and direction per bound.
 * - **`holdShort`** (the fire plan's, in `company.ts`) is **against** the
 *   drill: the note at step 12 says the platoon leader "does not wait for
 *   indirect fires before continuing". The author ruled on 2026-10-11 that
 *   doctrine wins, so it is no longer a default here — the suppression
 *   gate is the doctrinal reason to hold, and waiting on our own shells is
 *   a recorded variant.
 */
export const DOCTRINAL_DRILL: SquadDrill = {
  ...WESTERN_DRILL,
  name: "doctrinal (rung A)",
  breakContact: null,
  returnFire: { since: 2 },
  threatFirst: true,
  massedOpening: true,
  security: { arc: 120 },
  shiftToFarFlank: { clear: 100 },
  leaderForward: { behind: 50 },
  // Fifty metres across (⚠️ ours, decision 130): inside `nothingWithin`, so the far side is still the objective.
  consolidate: { nothingWithin: 100, arc: 120, farSide: 50 },
  coverInPlace: { within: 25 },
  fireInDepth: true,
  displace: { metres: 100, contactWithin: 300, alternateOnly: true, untenable: { enemyWithin: 50 } },
  counterattack: { lostWithin: 50, gait: "run", holdFire: true, flank: 100 },
  screeningSmoke: { screens: 4 },
  fireTeams: { splitAt: 300, minMen: 6 },
  machineGuns: { range: 800 },
  baseOfFirePosition: { minRange: 150 },
  // Two turns to set a charge, one to reach the wall, a second try: six (⚠️ ours).
  breach: { waitTurns: 6 },
};

/**
 * The drill the game is measured with and the computer fights by (the
 * author's ruling on the drill audit, 2026-10-21: the doctrinal drill,
 * fixed). The plain script stays, as the recorded "untrained" variant to
 * compare against (`--drill plain`).
 */
export const REFERENCE_DRILL: SquadDrill = DOCTRINAL_DRILL;

/** What one side has been told to do: attack towards a point, or hold facing one. */
export interface DrillTask {
  side: Side;
  attacking: boolean;
  /**
   * The map's extent, for the drill's own position-finding — a base of fire
   * looking for a field of fire (`baseOfFirePosition`). Absent: it makes do
   * with where it stands.
   */
  extent?: { width: number; height: number };
  /** For an attacker, where it is going; for a defender, where the threat comes from. */
  objective: Point;
  /**
   * The company's orders for the turn (`company.ts`): which forces scout and
   * from where, and whether the rest hold. A scout bounds and observes to its
   * observation point and lies up there; if it sees nothing from it for
   * {@link SCOUT_GIVE_UP_TURNS} turns it goes on toward the objective,
   * unless its commander decides that (`scoutsStay`). Absent: every force fights by the drill alone.
   */
  company?: CompanyOrders;
  /**
   * A defender's reserves (rules decision 60, `Scenario.reserves`): each
   * holds until a forward position of its own platoon ({@link platoonKey})
   * is lost, then retakes it by the drill's `counterattack`. Every other
   * defending squad holds a forward position: the one it stood on when the
   * drill first saw it.
   */
  reserves?: ReadonlySet<string>;
  /**
   * The defence's order (the author, 2026-12-24; ATP 3-21.10 (2026) para
   * 3-60: a trigger line is "used to initiate and mass fires into an
   * engagement area"): its engagement area, and its trigger line with the
   * defender's side past it. With either, every force of the side holds its
   * fire to the drill's `openFireRange` — its machine guns too — until an
   * enemy it has seen this turn or last is inside the area or across the
   * line; then every platoon's fire is open, each force to its weapon's
   * reach. ⚠️ Ours: the hold at `openFireRange` is the drill's own, kept as
   * self-defence, so an enemy coming another way is not let into the
   * position unopposed. Absent: the drill's fire discipline, as before.
   */
  engagementArea?: readonly Point[];
  openFireLine?: LimitOfAdvance;
  /**
   * An attacker's limit of advance (FM 3-90 (2023) para A-53; decision 130):
   * no force of it goes past the line, and once the objective is seized one
   * fresh squad is pushed out to it as security. Absent: none, as before.
   */
  limitOfAdvance?: LimitOfAdvance;
  /**
   * The order's sectors of fire (FM 3-90 (2023) para A-83; decision 131):
   * each named platoon engages first in its half of the objective, and
   * shifts to the other half — its secondary, the other platoon's primary —
   * only when nothing is in reach there. Absent, or a platoon not named:
   * the drill's own arc, as before.
   */
  sectors?: SectorsOfFire;
  /**
   * The order's boundary (FM 3-90 (2023) para A-16; decision 132): each named
   * platoon moves only in its lane, west or east of the line of attack, from
   * the start line to {@link BOUNDARY_SHORT_M} short of the objective; it may
   * fire across only where no friend can be hit, and asks the commander to
   * redraw the line when it holds it back. Mutable: a granted request moves it.
   */
  boundary?: Boundary;
  /**
   * The objective as an outline drawn on the battle chart (decision 134; FM
   * 3-90 (2023) para B-57: seize is taking "possession of a designated
   * area"): it is taken when an assaulting force is inside the outline with
   * no known enemy inside it, in place of the drill's radius round
   * {@link objective}, which is then the outline's centre — where the company
   * heads. Absent: the radius, as before.
   */
  objectiveArea?: readonly Point[];
  /**
   * The order's drawn checkpoints, in the order drawn (decision 134): once
   * the company goes, a force passes each in turn on its way to the
   * objective. Absent: the company's own axis (`CompanyOrders.attackVia`), or
   * straight.
   */
  route?: readonly Point[];
  /**
   * The order's drawn assault position (decision 134; ATP 3-21.8 (2024)
   * paras 4-114 and 4-148, ATP 3-21.10 (2026) para 2-172): the assaulting
   * squads go by it on the way in, each to covered ground inside it, and halt
   * there only while the assault is held (`CompanyOrders.holdShort`: the
   * support not yet set, the fires not yet lifted). Absent: none.
   */
  assaultPosition?: readonly Point[];
  /**
   * The order's drawn support-by-fire positions, by platoon (decision 134;
   * FM 3-90 (2023) para A-58: as a control measure "the position of the
   * symbol dictates the actual location of the position"): a platoon on
   * "support" goes into its outline, each squad to the spot inside with the
   * best view of the enemy, and stays inside it. Absent, or a platoon not
   * named: the drill's own firing position, as before.
   */
  supportPositions?: Readonly<Record<string, readonly Point[]>>;
  /**
   * Each platoon's drawn attack-by-fire position (decision 134, step 4; FM
   * 3-90 (2023) paras A-46, B-3): a platoon on "attackByFire" goes into it,
   * each squad to the spot that sees the enemy best, and fires from it for
   * the rest of the battle, never closing and never moving up onto the
   * objective.
   */
  attackByFirePositions?: Readonly<Record<string, readonly Point[]>>;
  /**
   * The order's drawn final coordination line (decision 134; FM 3-90 (2023)
   * para A-52: "final adjustments to supporting fires ... take place before
   * crossing the FCL"): while the assault is held (`CompanyOrders.holdShort`)
   * no assaulting squad short of it crosses it, in place of the drill's
   * {@link HOLD_SHORT_M} from the enemy. Absent: that distance, as before.
   */
  finalCoordinationLine?: LimitOfAdvance;
  /**
   * The order's drawn probable line of deployment (decision 134, step 4):
   * "a phase line that designates the location where the commander intends
   * to deploy the unit into assault formation before beginning the assault"
   * (ATP 3-21.10 (2026), para 2-166). While the assault waits for its support
   * to be set (`CompanyOrders.supportNotSet`) no assaulting squad short of it
   * crosses it; once set, nobody stops at it.
   */
  probableLineOfDeployment?: LimitOfAdvance;
  /**
   * The order's drawn line of departure (decision 134, step 4; the author,
   * 2026-12-09), its "past" side the objective's (`departureAlong`): before
   * H-hour the main body waits behind it — in the nearest dead ground behind
   * it where the order says to wait in dead ground, else at the line — and
   * only the scouts cross it; a force past it at the start counts as across
   * and waits where the order puts it. Moving up to the assault position is
   * the crossing (the author). Absent: the scenario's start line, as before.
   */
  lineOfDeparture?: LimitOfAdvance;
  /**
   * Each platoon's drawn point of departure (decision 134, step 4; the
   * author, 2026-12-09: "a platoon's crossing"): the platoon waits at it
   * before H-hour and, once let go, goes by it before anything else, unless
   * the enemy is already close ({@link DEPARTURE_ENEMY_NEAR_M}).
   */
  pointsOfDeparture?: Readonly<Record<string, Point>>;
  /**
   * The order's drawn phase lines, in the order drawn (decision 134, step 4;
   * the author, 2026-12-23): each platoon reports each line once, when its
   * first squad crosses, and at a line with a halt the main body stops short
   * until it is released. A line's place in the list is its name in the
   * drill's memory. Absent: none.
   */
  phaseLines?: readonly PhaseLine[];
  /**
   * The order's drawn axes of advance (decision 134, step 4; the author,
   * 2026-12-23) and directions of attack (`Axis.direct`), one a unit at most: once the company goes, or moves up, each
   * assaulting or supporting force moves by its own unit's, inside its
   * superiors', else by the nearest above it, until it closes on an enemy it
   * does not go by or reaches the tip. In place of the checkpoints beside it
   * and of {@link CompanyOrders.attackVia}. Absent: none.
   */
  axes?: readonly Axis[];
  /**
   * The order's own task for each platoon, beside its phase lines: the company
   * is given its tasks only as it goes, and a halt before H-hour that waits
   * for every assaulting platoon must know by then who they are.
   */
  orderedTasks?: Readonly<Record<string, string>>;
}

/** A drawn phase line as the drill reads it ({@link DrillTask.phaseLines}). */
export interface PhaseLine {
  name: string;
  /** The line, its "past" side the way the company is going (`phaseLineAlong`). */
  limit: LimitOfAdvance;
  /** What releases a halt at it; absent: nobody stops. */
  holdUntil?: HoldRelease;
}

/** Whether a point is on the objective: inside its drawn outline, or with none within `within` metres of its centre. */
export function onObjective(task: DrillTask, p: Point, within: number): boolean {
  return task.objectiveArea ? pointInPolygon(p, task.objectiveArea) : distance(p, task.objective) <= within;
}

/**
 * A boundary as the drill reads it: the line of attack from `from`, moved
 * `shiftWestM` metres toward the west by granted requests, ending `endAlong`
 * metres along it. Past the end a force is in no lane.
 */
export interface Boundary {
  from: Point;
  /** Unit vector along the line of attack. */
  along: Point;
  /** Unit vector square to it, into the west lane (as `SectorsOfFire.west`). */
  west: Point;
  endAlong: number;
  shiftWestM: number;
  /** Each laned platoon's lane, by `platoonKey`. */
  byPlatoon: Readonly<Record<string, SectorHalf>>;
  /**
   * A boundary drawn on the battle chart (decision 134), from its end nearer
   * the start line: the line itself, in place of the straight one above. Its
   * lanes are its two sides as drawn, whichever way it bends — "west" here is
   * its left and "east" its right, the drill's names for the two lanes and
   * never shown as a compass side. It ends where it was drawn to; back from
   * its first point it runs on straight.
   */
  line?: readonly Point[];
}

/** The boundary ends this far short of the objective's centre: the objective itself is not split (A-16; the author, decision 132). */
export const BOUNDARY_SHORT_M = 100;

/** The boundary of an order, on the line from `from` (the start line) toward `objective`. */
export function boundaryFrom(from: Point, objective: Point, byPlatoon: Readonly<Record<string, SectorHalf>>): Boundary {
  const d = distance(from, objective) || 1;
  const along = { x: (objective.x - from.x) / d, y: (objective.y - from.y) / d };
  const square = { x: -along.y, y: along.x };
  const west = square.x <= 0 ? square : { x: -square.x, y: -square.y };
  return { from, along, west, endAlong: Math.max(0, d - BOUNDARY_SHORT_M), shiftWestM: 0, byPlatoon: { ...byPlatoon } };
}

/**
 * A boundary drawn on the battle chart (decision 134): `line` as drawn, and
 * the platoons given each of its sides in planning (the author, 2026-12-08:
 * "this side is this force's side, no matter the direction the line curves
 * to"). Read from its end nearer `from` (the start line), so the far end is
 * where the lanes stop.
 */
export function boundaryAlong(line: readonly Point[], sides: { left: readonly string[]; right: readonly string[] }, from: Point): Boundary {
  const flip = distance(from, line[line.length - 1]!) < distance(from, line[0]!);
  const pts = (flip ? [...line].reverse() : [...line]).map((p) => ({ x: p.x, y: p.y }));
  // Read the other way round, the line's left is its right.
  const [left, right] = flip ? [sides.right, sides.left] : [sides.left, sides.right];
  const byPlatoon: Record<string, SectorHalf> = {};
  for (const k of left) byPlatoon[k] = "west";
  for (const k of right) byPlatoon[k] = "east";
  const a = pts[0]!;
  const b = pts[1] ?? a;
  const d = distance(a, b) || 1;
  const along = { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
  let length = 0;
  for (let i = 0; i + 1 < pts.length; i++) length += distance(pts[i]!, pts[i + 1]!);
  return { from: a, along, west: against(pts, a).normal, endAlong: length, shiftWestM: 0, byPlatoon, line: pts };
}

/** How far west of the boundary a point is with the line where it was first put (no granted request counted). */
function westOfDrawn(b: Boundary, p: Point): number {
  return b.line ? against(b.line, p).left : (p.x - b.from.x) * b.west.x + (p.y - b.from.y) * b.west.y;
}

/** The unit vector into the west lane, square to the boundary where it is nearest `p`. */
function westAt(b: Boundary, p: Point): Point {
  return b.line ? against(b.line, p).normal : b.west;
}

/** How far west of the boundary a point is (negative: east of it). */
export function westOfBoundary(b: Boundary, p: Point): number {
  return westOfDrawn(b, p) - b.shiftWestM;
}

/** Which lane a point is in; undefined past the boundary's end, where there are none. */
export function laneOf(b: Boundary, p: Point): SectorHalf | undefined {
  if (b.line ? against(b.line, p).past : (p.x - b.from.x) * b.along.x + (p.y - b.from.y) * b.along.y > b.endAlong) return undefined;
  return westOfBoundary(b, p) >= 0 ? "west" : "east";
}

/** The ends of the boundary as it now runs, for drawing. */
export function boundaryEnds(b: Boundary): [Point, Point] {
  const at = (t: number): Point => ({ x: b.from.x + b.along.x * t + b.west.x * b.shiftWestM, y: b.from.y + b.along.y * t + b.west.y * b.shiftWestM });
  return [at(0), at(b.endAlong)];
}

/** The boundary as it now runs, for drawing: a drawn one's every bend, moved as granted requests have moved it. */
export function boundaryPath(b: Boundary): Point[] {
  return b.line ? offsetLine(b.line, b.shiftWestM) : boundaryEnds(b);
}

/** A half of the objective, split by the line of attack through its centre (decision 131). */
export type SectorHalf = "west" | "east";

/**
 * Sectors of fire as the drill reads them: the line of attack through the
 * objective splits the ground in two, and `west` is the unit vector square
 * to it on the side of the lesser x (the map's west, as a flank's side is).
 */
export interface SectorsOfFire {
  objective: Point;
  /** Square to the line of attack, pointing into the west half. */
  west: Point;
  /** Each sectored platoon's primary half, by `platoonKey`. */
  byPlatoon: Readonly<Record<string, SectorHalf>>;
  /**
   * A platoon's primary sector drawn on the battle chart (decision 134), by
   * `platoonKey`: an enemy inside the outline is in it, and its secondary is
   * everything outside. A platoon has a half or an outline, never both.
   */
  areas?: Readonly<Record<string, readonly Point[]>>;
}

/** The sectors of an order, on the line from `from` (the start line) through `objective`. */
export function sectorsFrom(from: Point, objective: Point, byPlatoon: Readonly<Record<string, SectorHalf>>, areas?: Readonly<Record<string, readonly Point[]>>): SectorsOfFire {
  const d = distance(from, objective) || 1;
  const along = { x: (objective.x - from.x) / d, y: (objective.y - from.y) / d };
  // Square to the line of attack; of its two senses, the one toward the lesser x is west.
  const square = { x: -along.y, y: along.x };
  const west = square.x <= 0 ? square : { x: -square.x, y: -square.y };
  return { objective, west, byPlatoon: { ...byPlatoon }, ...(areas && Object.keys(areas).length ? { areas } : {}) };
}

/** Which half of the objective a point is in (on the line itself: west). */
export function halfOf(s: SectorsOfFire, p: Point): SectorHalf {
  return (p.x - s.objective.x) * s.west.x + (p.y - s.objective.y) * s.west.y >= 0 ? "west" : "east";
}

/**
 * A limit of advance as the drill reads it: a line through `at`, square to
 * `beyond`, the unit vector pointing past it, away from the attacker.
 * `halfWidth` is only how much of it is drawn.
 */
export interface LimitOfAdvance {
  at: Point;
  beyond: Point;
  halfWidth: number;
  /**
   * A line drawn on the battle chart (decision 134), in place of the straight
   * one: `side` says which of its sides is past it (1 its left as drawn, -1
   * its right). `at` is then its point nearest the objective and `beyond`
   * the way past it there. Both its ends run on straight, so it stops a force
   * anywhere, as the straight one does.
   */
  line?: readonly Point[];
  side?: 1 | -1;
}

/** Half the drawn width of a limit of advance: it stops a force anywhere along it, so it is drawn across the map. */
export const LOA_HALF_WIDTH_M = 1500;

/** The limit of advance `metres` past `objective` on the line from `from`, square to it. */
export function limitOfAdvanceFrom(from: Point, objective: Point, metres: number): LimitOfAdvance {
  const d = distance(from, objective) || 1;
  const beyond = { x: (objective.x - from.x) / d, y: (objective.y - from.y) / d };
  return { at: { x: objective.x + beyond.x * metres, y: objective.y + beyond.y * metres }, beyond, halfWidth: LOA_HALF_WIDTH_M };
}

/**
 * A drawn line of departure as the drill reads it (decision 134, step 4): its
 * "past" side the one the objective is on — not the one the company starts
 * on, since a line drawn behind the company still has the objective beyond it.
 */
export function departureAlong(line: readonly Point[], objective: Point): LimitOfAdvance {
  const pts = line.map((p) => ({ x: p.x, y: p.y }));
  const side = against(pts, objective).left >= 0 ? 1 : -1;
  const at = nearestOnLine(pts, objective);
  const n = against(pts, at).normal;
  return { at, beyond: { x: n.x * side, y: n.y * side }, halfWidth: LOA_HALF_WIDTH_M, line: pts, side };
}

/** How far behind a drawn line of departure the main body waits when it waits at the line itself (ours). */
export const DEPARTURE_BEHIND_M = 15;
/** A point of departure is not gone back to by a force with a known enemy nearer than this (ours: the drill's own 250 m for leaving its axis). */
export const DEPARTURE_ENEMY_NEAR_M = 250;
/** How far from its platoon's point of departure a squad waits: its place in the platoon at the start, at most this (ours). */
export const DEPARTURE_SPREAD_M = 25;
/** How far further a squad's place by its point of departure may move to be clear of another squad's (ours). */
export const DEPARTURE_CLEAR_M = 30;

/**
 * Where `u` waits for H-hour by the order's drawn line or point of departure
 * (decision 134, step 4), chosen the first time it is asked and kept: at its
 * platoon's point of departure, at its own place in the platoon there; else
 * behind the drawn line — in the nearest dead ground behind it out of sight
 * of where the plan puts the enemy, where the order says to wait in dead
 * ground, else {@link DEPARTURE_BEHIND_M} behind the line's nearest point.
 * Null: past the line already (the author: "already crossed"), or neither
 * drawn — it waits where the order puts it.
 */
function departurePostFor(game: Game, task: DrillTask, state: DrillState, u: Unit, company: CompanyOrders): Point | null {
  if (state.departurePosts.has(u.id)) return state.departurePosts.get(u.id)!;
  let post: Point | null = null;
  const taken = [...state.departurePosts.values()].filter((p): p is Point => p !== null);
  const platoon = platoonIn(company, u.id);
  const pd = platoon ? task.pointsOfDeparture?.[platoon] : undefined;
  const ld = task.lineOfDeparture;
  if (pd) {
    // Its place in the platoon: the squad's offset from the platoon's middle at the start, no further than the spread.
    const own = game.units.filter((o) => o.side === u.side && o.kind !== "command" && platoonIn(company, o.id) === platoon);
    const mid = own.length ? { x: own.reduce((t, o) => t + o.position.x, 0) / own.length, y: own.reduce((t, o) => t + o.position.y, 0) / own.length } : u.position;
    const off = { x: u.position.x - mid.x, y: u.position.y - mid.y };
    const d = Math.hypot(off.x, off.y);
    const k = d > DEPARTURE_SPREAD_M ? DEPARTURE_SPREAD_M / d : 1;
    const at = { x: pd.x + off.x * k, y: pd.y + off.y * k };
    // Not on top of another squad's place there: the nearest clear spot (two squads may start on one spot).
    post = clearSpot(at, taken, task.extent, DEPARTURE_CLEAR_M, 10, () => true) ?? at;
  } else if (ld?.line && pastLimit(ld, u.position) < 0) {
    const on = nearestOnLine(ld.line, u.position);
    const back = beyondAt(ld, on);
    const from = { x: on.x - back.x * DEPARTURE_BEHIND_M, y: on.y - back.y * DEPARTURE_BEHIND_M };
    const behind = (p: Point) => pastLimit(ld, p) <= -DEPARTURE_BEHIND_M;
    const watchers = company.suspected ?? [task.objective];
    const terrain = game.terrain;
    const hidden =
      company.waitInDeadGround && terrain && watchers.length ? clearSpot(from, taken, task.extent, 300, 20, (p) => behind(p) && isDeadGround({ terrain, watchers }, p)) : undefined;
    post = hidden ?? clearSpot(from, taken, task.extent, 300, 20, behind) ?? from;
  }
  state.departurePosts.set(u.id, post);
  return post;
}

/**
 * The spot nearest `from` within `radius`, on a grid of `step`, on the map,
 * that `ok` takes and that is {@link DRAWN_POST_GAP_M} or more from every
 * place `taken` — so squads waiting by a line or a point of departure are not
 * stacked on one spot; undefined when there is none.
 */
function clearSpot(from: Point, taken: readonly Point[], extent: { width: number; height: number } | undefined, radius: number, step: number, ok: (p: Point) => boolean): Point | undefined {
  const spots: Point[] = [];
  for (let dy = -radius; dy <= radius; dy += step)
    for (let dx = -radius; dx <= radius; dx += step) {
      const p = { x: from.x + dx, y: from.y + dy };
      if (Math.hypot(dx, dy) > radius) continue;
      if (extent && (p.x < 0 || p.y < 0 || p.x > extent.width || p.y > extent.height)) continue;
      spots.push(p);
    }
  spots.sort((a, b) => distance(a, from) - distance(b, from) || a.y - b.y || a.x - b.x);
  return spots.find((p) => taken.every((t) => distance(t, p) >= DRAWN_POST_GAP_M) && ok(p));
}

/**
 * Whether `id` has crossed by moving up (the author, 2026-12-09: "moving up is
 * crossing"): the whole company into a drawn assault position, or a squad the
 * company gave a place to when it moved up with none drawn — not one it found
 * no place for, which keeps where it waited.
 */
export function movedUpPast(company: CompanyOrders, id: string): boolean {
  if (!company.movedUp) return false;
  if (company.upToDrawn) return true;
  return inherited(id, (k) => company.movedUpSquads?.has(k) || undefined) ?? false;
}

/**
 * A line drawn on the battle chart as a limit (decision 134): the limit of
 * advance, or the final coordination line. Past it is the side away from
 * `from`, where the company starts; `toward` (the objective) says where on
 * it the line of attack crosses.
 */
export function limitAlong(line: readonly Point[], from: Point, toward: Point): LimitOfAdvance {
  const pts = line.map((p) => ({ x: p.x, y: p.y }));
  const side = against(pts, from).left > 0 ? -1 : 1;
  const at = nearestOnLine(pts, toward);
  const n = against(pts, at).normal;
  return { at, beyond: { x: n.x * side, y: n.y * side }, halfWidth: LOA_HALF_WIDTH_M, line: pts, side };
}

/**
 * A drawn phase line as the drill reads it (decision 134, step 4): past it is
 * the objective's side — for a line drawn behind the company's middle too, so
 * its rear squads cross it going forward — or, for a line drawn beyond the
 * objective (both on one side of it, the objective nearer), the side away
 * from where the company starts, `from`. ⚠️ Ours.
 */
export function phaseLineAlong(line: readonly Point[], from: Point, objective: Point): LimitOfAdvance {
  const ahead = departureAlong(line, objective);
  return pastLimit(ahead, from) < pastLimit(ahead, objective) ? ahead : limitAlong(line, from, objective);
}

/** A squad this far short of a drawn line that holds it, or nearer, is at it (ours: the drill stops it 5 m short, and the next squad a bound behind). */
export const HELD_AT_LINE_M = 30;

/** Whether an enemy is in `u`'s primary sector, when the order gave its platoon one; undefined when not. */
export function sectorOf(task: DrillTask, u: Unit): ((e: Unit) => boolean) | undefined {
  const s = task.sectors;
  const area = s?.areas?.[platoonKey(u.id)];
  if (area) return (e: Unit) => pointInPolygon(e.position, area);
  const half = s?.byPlatoon[platoonKey(u.id)];
  return s && half ? (e: Unit) => halfOf(s, e.position) === half : undefined;
}

/** How far past the limit a point is, in metres; negative short of it. */
export function pastLimit(loa: LimitOfAdvance, p: Point): number {
  if (loa.line) return (loa.side ?? 1) * against(loa.line, p).left;
  return (p.x - loa.at.x) * loa.beyond.x + (p.y - loa.at.y) * loa.beyond.y;
}

/** The way past the limit where it is nearest `p`: a drawn line's own there, the straight one's everywhere. */
function beyondAt(loa: LimitOfAdvance, p: Point): Point {
  if (!loa.line) return loa.beyond;
  const n = against(loa.line, p).normal;
  const side = loa.side ?? 1;
  return { x: n.x * side, y: n.y * side };
}

/** Kept this far short of the limit, so a force stopped at it stands on its own side (ours). */
const LOA_SHORT_M = 5;

/** How many steps a move toward a bent limit is walked in, looking for where it first crosses: one every {@link LOA_SHORT_M}, within these. */
const SHORT_STEPS_LEAST = 16;
const SHORT_STEPS_MOST = 1024;

/** A destination held short of the limit: moved back along the way from `from` to stop at it. */
export function shortOfLimit(loa: LimitOfAdvance, from: Point, to: Point): Point {
  const over = pastLimit(loa, to) + LOA_SHORT_M;
  if (over <= 0) return to;
  const along = pastLimit(loa, to) - pastLimit(loa, from);
  // Going across the line: stop on the way at it. Already at it or going along it: square back onto it.
  const short = (p: Point) => pastLimit(loa, p) + LOA_SHORT_M <= 1e-6;
  const on = (k: number): Point => ({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
  let stop: Point;
  if (along > 0 && pastLimit(loa, from) + LOA_SHORT_M <= 0) stop = on((-LOA_SHORT_M - pastLimit(loa, from)) / along);
  else {
    const beyond = beyondAt(loa, to);
    stop = { x: to.x - beyond.x * over, y: to.y - beyond.y * over };
  }
  // A straight line: that is the place. A bent one is not straight along the move, so the sum above may land past it — or short
  // of it again on the far side of a bend the move has already crossed.
  if (!loa.line || loa.line.length <= 2) return stop;
  if (!short(from)) {
    // At the line already: squared back again from where the last landed, the line's own way there each time, and the place the
    // force stands on kept if that still ends further past the line than it is.
    for (let i = 0; i < 4 && !short(stop); i++) {
      const back = beyondAt(loa, stop);
      const by = pastLimit(loa, stop) + LOA_SHORT_M;
      stop = { x: stop.x - back.x * by, y: stop.y - back.y * by };
    }
    return short(stop) || pastLimit(loa, stop) <= pastLimit(loa, from) ? stop : from;
  }
  // Short of it: the stop is found on the way — walked a few metres at a time to the first step past the line (a line that zigs
  // across the move is crossed once, at the first place), then halved down to the last point still short of it.
  const steps = Math.min(SHORT_STEPS_MOST, Math.max(SHORT_STEPS_LEAST, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / LOA_SHORT_M)));
  let lo = 0;
  let hi = 1;
  for (let i = 1; i <= steps; i++) {
    if (!short(on(i / steps))) {
      hi = i / steps;
      break;
    }
    lo = i / steps;
  }
  if (lo === 1) return to;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (short(on(mid))) lo = mid;
    else hi = mid;
  }
  return on(lo);
}

/** Turns scouts watch from their observation point, seeing nothing, before they go on. */
export const SCOUT_GIVE_UP_TURNS = 6;

/**
 * What a drilled side did, for whoever has to tell a player about it: the
 * browser game's computer opponent words each action into the live log as a
 * player's own would be. Every hook is optional, and a drill run without a
 * reporter (the headless harness) acts exactly as it always has.
 */
export interface DrillReport {
  /** Its forces' standing orders, carried out in the movement phase. */
  executed?(done: StandingOrderExecution[]): void;
  fired?(u: Unit, target: Unit, r: WithCoveringFire<DirectFireResult>): void;
  /** A tank round or an RPG; a squad's rifle grenades come as `grenadiers`. */
  explosive?(u: Unit, target: Unit, weapon: "tankRound" | "rpgVsArmor", r: WithCoveringFire<DirectExplosiveResult>): void;
  grenadiers?(u: Unit, target: Unit, volleys: WithCoveringFire<DirectExplosiveResult>[]): void;
  assaulted?(u: Unit, target: Unit, grenades: number, r: WithCoveringFire<AssaultResult>): void;
  /** A platoon's report of crossing a phase line, or a halt at one begun or released (decision 134, step 4): its own side's to know. */
  phaseLine?(e: PhaseLineEvent): void;
  /** The defence's fire opened by its order (the author, 2026-12-24): the enemy in its engagement area, or across its trigger line. Its own side's to know. */
  fireOpened?(why: "engagementArea" | "triggerLine"): void;
}

/**
 * What happened at a drawn phase line (decision 134, step 4; the author,
 * 2026-12-23), `line` its place among the order's phase lines: a platoon
 * reported crossing it — once a platoon — the main body first halted at it, or
 * the halt was released, and why (`nobodyLeft`: no assaulting platoon is left
 * that could reach it).
 */
export type PhaseLineEvent =
  | (AtPhaseLine & { what: "crossed"; platoon: string })
  | (AtPhaseLine & { what: "halted"; until: HoldRelease })
  | (AtPhaseLine & { what: "released"; why: HoldRelease["when"] | "nobodyLeft" });

/** Which line, by its place and its name in the order, and when: the phase too, so the debrief tells nothing before the step that brought it about. */
interface AtPhaseLine {
  line: number;
  name: string;
  turn: number;
  phase: Phase;
}

const copyPhaseLineEvent = (e: PhaseLineEvent): PhaseLineEvent => (e.what === "halted" ? { ...e, until: { ...e.until } } : { ...e });

/** Whether `x`, read from a save or a recording, is an event the drill, the log and the debrief can read. */
export function isPhaseLineEvent(x: unknown): x is PhaseLineEvent {
  if (!x || typeof x !== "object") return false;
  const e = x as Record<string, unknown>;
  const whole = (v: unknown, least: number) => Number.isSafeInteger(v) && (v as number) >= least;
  if (!whole(e.line, 0) || typeof e.name !== "string" || !whole(e.turn, 1) || !(PHASES as readonly unknown[]).includes(e.phase)) return false;
  if (e.what === "crossed") return typeof e.platoon === "string";
  if (e.what === "halted") return isHoldRelease(e.until);
  return e.what === "released" && (e.why === "nobodyLeft" || (HOLD_RELEASES as readonly unknown[]).includes(e.why));
}

/**
 * A squad breaking contact by the drill (rules decision 107): Break Contact,
 * TC 3-21.76 (2025), 07-SQD-D9505. One team suppresses while the other
 * bounds back, screened by smoke where it has it, then they change over,
 * until both are at the position the commander named.
 */
export interface BreakingContact {
  /** The team split off it to bound by turns with it; absent for a squad too small to split, which goes whole. */
  team?: string;
  /** Its next position: where the commander's criteria send it. */
  to: Point;
  /** The force bounding now; the other suppresses. */
  mover: string;
  /** Where this bound ends. */
  bound?: Point;
  /** This bound's smoke is fired. */
  smoked?: boolean;
  /** Screens fired in this break, against {@link BREAK_CONTACT_SCREENS}. */
  screens?: number;
  /** Smoke first (decision 107): split and screening this turn, it bounds the next. */
  waiting?: boolean;
}

function copyBreak(b: BreakingContact): BreakingContact {
  return { ...b, to: { ...b.to }, ...(b.bound ? { bound: { ...b.bound } } : {}) };
}

/**
 * Rifle-grenade screens a break may fire (decision 107, ⚠️ ours): the moving
 * team "employs smoke" (step 5), but a squad carries a few rounds, not one
 * a bound; decision 101's screening smoke is likewise capped.
 */
export const BREAK_CONTACT_SCREENS = 2;

/**
 * How far a bound goes (decision 107, ⚠️ ours): Break Contact's note, the
 * distance "should not exceed small arms range to ensure supporting fire"
 * (TC 3-21.76 (2025), 07-SQD-D9505, step 3).
 */
export const BREAK_CONTACT_BOUND_M = 100;
/** Fewer fit men than this and a squad goes back whole rather than in two teams (⚠️ ours: a team of two each). */
const BREAK_CONTACT_MIN_MEN = 4;

/**
 * Break contact on the commander's criteria (decision 107): a defending
 * squad whose disengagement criteria are met — an enemy its side has seen
 * past its line, or its losses at its share — breaks contact by the drill,
 * to its next position. Not once it is fighting inside a house (too late:
 * the criteria are to go before being decisively engaged, ATP 3-21.8
 * (2024), para 5-35), and never under a plan to hold to the last.
 */
function breakContact(game: Game, task: DrillTask, state: DrillState, forces: Unit[], enemies: Unit[]): Set<string> {
  const inBreak = new Set<string>();
  if (task.attacking) return inBreak;
  const seen = enemies.map((e) => e.position);
  for (const u of forces) {
    if (u.kind !== "infantry" || !inPlay(u) || state.breaking.has(u.id) || [...state.breaking.values()].some((b) => b.team === u.id)) continue;
    if (state.brokeContact.has(u.id) || state.counterattacking.has(u.id)) continue; // broken contact once already, or committed
    if (game.interior.inFight(u.id) || game.interior.orderFor(u.id)?.fallBack === false) continue;
    if (!game.disengagementMet(u.id, seen)) continue;
    const to = game.disengagementPosition(u.id);
    if (!to) continue;
    const men = (u.soldiers ?? []).filter((m) => !m.neutralized);
    let team: string | undefined;
    if (men.length >= BREAK_CONTACT_MIN_MEN) {
      try {
        // The team in contact stays to suppress (step 2); the rest moves first.
        team = game.detachTeam(u.id, men.slice(Math.ceil(men.length / 2)).map((m) => m.id)).id;
      } catch {
        // A force that cannot split (its nerve gone, say) goes back whole.
      }
    }
    state.breaking.set(u.id, { ...(team ? { team } : {}), to, mover: team ?? u.id, waiting: true });
    // It leaves its post on purpose: no reserve counterattacks it (decision 60).
    state.displaced.add(u.id);
    if (team) state.displaced.add(team);
  }
  for (const [id, b] of [...state.breaking]) {
    const live = [id, b.team].filter((x): x is string => !!x && game.units.some((u) => u.id === x && inPlay(u)));
    if (live.length === 0) { state.breaking.delete(id); continue; }
    const there = (x: string) => distance(game.getUnit(x).position, b.to) <= 5;
    if (live.every(there)) {
      // In its assigned position (step 9b): it holds there.
      for (const x of live) { state.posts.set(x, { ...b.to }); state.brokeContact.add(x); game.setStandingOrder(x, { gait: "normal" }); }
      state.breaking.delete(id);
      continue;
    }
    for (const x of live) inBreak.add(x);
    if (b.waiting) {
      // Smoke first (the author, 2026-10-21; step 5, the moving team "employs smoke"): the turn it is
      // triggered the squad splits and screens; it bounds the next, under its own smoke.
      b.waiting = false;
      for (const x of live) if (game.standingOrderFor(x)?.destination || game.standingOrderFor(x)?.gait !== "normal") game.setStandingOrder(x, { gait: "normal" });
      continue;
    }
    // The first bound is the moving team's (step 5); after each, the team that bounded overwatches and the
    // other goes (step 8) — unless it is already there, or gone.
    const first = !b.bound && live.includes(b.mover);
    const done = first || !live.includes(b.mover) || distance(game.getUnit(b.mover).position, b.bound!) <= 2 || there(b.mover);
    if (done) {
      const other = live.find((x) => x !== b.mover && !there(x));
      const next = first ? b.mover : (other ?? live.find((x) => !there(x))!);
      const from = game.getUnit(next).position;
      const d = distance(from, b.to);
      b.mover = next;
      b.bound = d <= BREAK_CONTACT_BOUND_M ? { ...b.to } : toward(from, b.to, BREAK_CONTACT_BOUND_M);
      b.smoked = false;
    }
    for (const x of live) {
      const now = game.standingOrderFor(x);
      if (x === b.mover) {
        const going = now?.gait === "run" && now.withdraw === true && !!now.destination && distance(now.destination, b.bound!) < 1e-6;
        if (!going) game.setStandingOrder(x, { gait: "run", destination: { ...b.bound! }, withdraw: true });
      } else if (!(now?.gait === "normal" && !now.destination && !now.withdraw)) {
        game.setStandingOrder(x, { gait: "normal" });
      }
    }
  }
  return inBreak;
}

/**
 * What the drill remembers between turns: each force's strength at the start,
 * and which forces have already broken contact — a force falls back once, and
 * then holds where it fell back to.
 */
export class DrillState {
  private readonly strength = new Map<string, number>();
  readonly fellBack = new Set<string>();
  readonly displaced = new Set<string>();
  /** Turns each scout has halted to watch since its last bound. */
  readonly watched = new Map<string, number>();
  /** The turn each scout reached its observation point. */
  readonly arrivedOn = new Map<string, number>();
  /** Forces that have passed their company's axis point and go on to the objective. */
  readonly passedVia = new Set<string>();
  /** Each defending squad's forward position: where it stood when the drill first saw it. */
  readonly posts = new Map<string, Point>();
  /** Each reserve committed to a counterattack, and the position it is retaking. */
  readonly counterattacking = new Map<string, Point>();
  /** Turns each attacking platoon has waited at the last cover for the others to come level. */
  readonly levelWaits = new Map<string, { turn: number; count: number }>();
  /** Grenade screens the company has laid (`screeningSmoke`). */
  screens = 0;
  /** Squads already divided into fire teams (`fireTeams`), so each divides once. */
  readonly divided = new Set<string>();
  /** Forces holding as the support-by-fire team of a divided squad. */
  readonly baseOfFire = new Set<string>();
  /** The next squad following into each house its side is clearing (decision 100): building to squad. */
  readonly following = new Map<string, string>();
  /** Squads breaking contact by the drill on their disengagement criteria (decision 107). */
  readonly breaking = new Map<string, BreakingContact>();
  /** Forces that have broken contact and hold their next position (decision 107): each breaks once. */
  readonly brokeContact = new Set<string>();
  /** Where each reinforcement that has arrived waits as a reserve (decision 122). */
  readonly reinforcementPosts = new Map<string, Point>();
  /** Reserves that have reached their flank and go in from it (`counterattack.flank`). */
  readonly flanked = new Set<string>();
  /** The flank point each counterattacking reserve is going to, chosen once. */
  readonly flankVia = new Map<string, Point>();
  /** A defending side's platoons whose fire has been opened (`massedOpening`): the rest of each fires with it. */
  readonly opened = new Set<string>();
  /** The attacker has found the enemy at its objective: only then can it seize it (`consolidate`). */
  objectiveFound = false;
  /** Each breach squad's house and how its charges there have gone (`breach`). */
  readonly breachJobs = new Map<string, BreachJob>();
  /** Each platoon's open request to the commander to redraw the boundary (decision 132), by `platoonKey`. */
  readonly boundaryRequests = new Map<string, BoundaryRequest>();
  /** The turn each platoon's last request was refused: it asks again no sooner than {@link BOUNDARY_ASK_AGAIN_TURNS} after. */
  readonly boundaryRefused = new Map<string, number>();
  /** Every answer given, in order: what changed the order (decision 126). */
  readonly boundaryAnswers: BoundaryAnswer[] = [];
  /** Every boundary the player redrew in the battle, in order (decision 134, step 3): the last is the one in force, as any granted request since has moved it. */
  readonly boundaryRedraws: BoundaryRedrawn[] = [];
  /** Houses the breach was given up on: the door it is (`breach`). */
  readonly breachGaveUp = new Set<string>();
  /** Where each consolidating squad holds on the far side of the objective, chosen once (decision 130). */
  readonly farSide = new Map<string, Point>();
  /** The squad pushed out to the limit of advance as security, and where it holds; chosen once (decision 130). */
  securityPush: { id: string; at: Point } | undefined;
  /** How many of the order's drawn checkpoints each force has passed (`DrillTask.route`). */
  readonly routeAt = new Map<string, number>();
  /** Each assaulting squad's place in the drawn assault position, chosen once, and the squads that have gone on from it (`DrillTask.assaultPosition`). */
  readonly assaultPosts = new Map<string, Point>();
  readonly passedAssaultPosition = new Set<string>();
  /**
   * Where each of the main body waits for H-hour by the order's drawn line or
   * point of departure, chosen once (null: past the line at the start, so it
   * waits where the order puts it), and the squads that have gone by their
   * platoon's point of departure (decision 134, step 4).
   */
  readonly departurePosts = new Map<string, Point | null>();
  readonly passedDeparture = new Set<string>();
  /** The axes of advance each force has reached the tip of, by {@link axisKey}, and how far out to its left (-1 to 1) each moves on one (decision 134, step 4). */
  readonly pastAxis = new Set<string>();
  readonly axisShares = new Map<string, number>();
  /** Everything that has happened at the drawn phase lines, in order (decision 134, step 4): who has reported, and which halts are released, is read from it. */
  readonly phaseLineEvents: PhaseLineEvent[] = [];
  /** The forces seen short of each phase line, by {@link shortKey}: a force first seen past one was across from the start, and is no crossing. */
  readonly shortOfPhaseLine = new Set<string>();
  /** Each supporting squad's place in its platoon's drawn support-by-fire position (`DrillTask.supportPositions`). */
  readonly supportPosts = new Map<string, Point>();
  /** The objective has been taken once: the drawn support-by-fire positions are done with, whatever happens to it after. */
  supportReleased = false;

  /**
   * Where `side`'s forces are moving under the enemy's eyes on the drill's
   * account: breaking contact (decision 107) or counterattacking (decision
   * 60) — what its mortars cover (drill audit, D3).
   */
  movingUnderFire(game: Game, side: Side): Point[] {
    const ids = new Set<string>([...this.counterattacking.keys()]);
    for (const [id, b] of this.breaking) {
      ids.add(id);
      if (b.team) ids.add(b.team);
    }
    return game.units.filter((u) => u.side === side && ids.has(u.id) && inPlay(u)).map((u) => ({ ...u.position }));
  }

  startingStrength(u: Unit): number {
    let n = this.strength.get(u.id);
    if (n == null) {
      n = u.soldiers?.length ?? 0;
      this.strength.set(u.id, n);
    }
    return n;
  }

  /** Everything the drill remembers, as plain data: what a saved battle keeps of it. */
  snapshot(): DrillStateSnapshot {
    return {
      strength: [...this.strength],
      fellBack: [...this.fellBack],
      displaced: [...this.displaced],
      watched: [...this.watched],
      arrivedOn: [...this.arrivedOn],
      passedVia: [...this.passedVia],
      posts: [...this.posts],
      counterattacking: [...this.counterattacking],
      levelWaits: [...this.levelWaits],
      screens: this.screens,
      divided: [...this.divided],
      baseOfFire: [...this.baseOfFire],
      following: [...this.following],
      breaking: [...this.breaking].map(([k, v]) => [k, copyBreak(v)]),
      brokeContact: [...this.brokeContact],
      ...(this.opened.size ? { opened: [...this.opened] } : {}),
      ...(this.objectiveFound ? { objectiveFound: true } : {}),
      ...(this.flanked.size ? { flanked: [...this.flanked] } : {}),
      ...(this.reinforcementPosts.size ? { reinforcementPosts: [...this.reinforcementPosts].map(([k, p]) => [k, { ...p }] as [string, Point]) } : {}),
      ...(this.flankVia.size ? { flankVia: [...this.flankVia].map(([k, p]) => [k, { ...p }] as [string, Point]) } : {}),
      ...(this.breachJobs.size ? { breachJobs: [...this.breachJobs].map(([k, j]) => [k, copyJob(j)] as [string, BreachJob]) } : {}),
      ...(this.breachGaveUp.size ? { breachGaveUp: [...this.breachGaveUp] } : {}),
      ...(this.farSide.size ? { farSide: [...this.farSide].map(([k, p]) => [k, { ...p }] as [string, Point]) } : {}),
      ...(this.securityPush ? { securityPush: { id: this.securityPush.id, at: { ...this.securityPush.at } } } : {}),
      ...(this.boundaryRequests.size ? { boundaryRequests: [...this.boundaryRequests].map(([k, r]) => [k, { ...r, wanted: { ...r.wanted } }] as [string, BoundaryRequest]) } : {}),
      ...(this.boundaryRefused.size ? { boundaryRefused: [...this.boundaryRefused] } : {}),
      ...(this.boundaryAnswers.length ? { boundaryAnswers: this.boundaryAnswers.map((a) => ({ ...a })) } : {}),
      ...(this.boundaryRedraws.length ? { boundaryRedraws: this.boundaryRedraws.map(copyRedrawn) } : {}),
      ...(this.routeAt.size ? { routeAt: [...this.routeAt] } : {}),
      ...(this.assaultPosts.size ? { assaultPosts: [...this.assaultPosts].map(([k, p]) => [k, { ...p }] as [string, Point]) } : {}),
      ...(this.passedAssaultPosition.size ? { passedAssaultPosition: [...this.passedAssaultPosition] } : {}),
      ...(this.departurePosts.size ? { departurePosts: [...this.departurePosts].map(([k, p]) => [k, p ? { ...p } : null] as [string, Point | null]) } : {}),
      ...(this.passedDeparture.size ? { passedDeparture: [...this.passedDeparture] } : {}),
      ...(this.pastAxis.size ? { pastAxis: [...this.pastAxis] } : {}),
      ...(this.axisShares.size ? { axisShares: [...this.axisShares] } : {}),
      ...(this.phaseLineEvents.length ? { phaseLineEvents: this.phaseLineEvents.map(copyPhaseLineEvent) } : {}),
      ...(this.shortOfPhaseLine.size ? { shortOfPhaseLine: [...this.shortOfPhaseLine] } : {}),
      ...(this.supportPosts.size ? { supportPosts: [...this.supportPosts].map(([k, p]) => [k, { ...p }] as [string, Point]) } : {}),
      ...(this.supportReleased ? { supportReleased: true } : {}),
    };
  }

  /** The drill's memory as a saved battle left it. */
  static restore(snap: DrillStateSnapshot): DrillState {
    const s = new DrillState();
    const fill = <K, V>(into: Map<K, V>, from: readonly (readonly [K, V])[]) => from.forEach(([k, v]) => into.set(k, v));
    fill(s.strength, snap.strength);
    snap.fellBack.forEach((id) => s.fellBack.add(id));
    snap.displaced.forEach((id) => s.displaced.add(id));
    fill(s.watched, snap.watched);
    fill(s.arrivedOn, snap.arrivedOn);
    snap.passedVia.forEach((id) => s.passedVia.add(id));
    fill(s.posts, snap.posts);
    fill(s.counterattacking, snap.counterattacking);
    fill(s.levelWaits, snap.levelWaits);
    s.screens = snap.screens ?? 0;
    (snap.divided ?? []).forEach((id) => s.divided.add(id));
    (snap.baseOfFire ?? []).forEach((id) => s.baseOfFire.add(id));
    fill(s.following, snap.following ?? []);
    // Copied: the drill changes a break in place, which must not reach back into the save (decision 107).
    (snap.breaking ?? []).forEach(([k, v]) => s.breaking.set(k, copyBreak(v)));
    (snap.brokeContact ?? []).forEach((id) => s.brokeContact.add(id));
    (snap.opened ?? []).forEach((k) => s.opened.add(k));
    s.objectiveFound = snap.objectiveFound ?? false;
    (snap.flanked ?? []).forEach((id) => s.flanked.add(id));
    (snap.reinforcementPosts ?? []).forEach(([k, p]) => s.reinforcementPosts.set(k, { ...p }));
    (snap.flankVia ?? []).forEach(([k, p]) => s.flankVia.set(k, { ...p }));
    (snap.breachJobs ?? []).forEach(([k, j]) => s.breachJobs.set(k, copyJob(j)));
    (snap.breachGaveUp ?? []).forEach((b) => s.breachGaveUp.add(b));
    (snap.farSide ?? []).forEach(([k, p]) => s.farSide.set(k, { ...p }));
    if (snap.securityPush) s.securityPush = { id: snap.securityPush.id, at: { ...snap.securityPush.at } };
    (snap.boundaryRequests ?? []).forEach(([k, r]) => s.boundaryRequests.set(k, { ...r, wanted: { ...r.wanted } }));
    fill(s.boundaryRefused, snap.boundaryRefused ?? []);
    (snap.boundaryAnswers ?? []).forEach((a) => s.boundaryAnswers.push({ ...a }));
    (snap.boundaryRedraws ?? []).forEach((r) => s.boundaryRedraws.push(copyRedrawn(r)));
    fill(s.routeAt, snap.routeAt ?? []);
    (snap.assaultPosts ?? []).forEach(([k, p]) => s.assaultPosts.set(k, { ...p }));
    (snap.passedAssaultPosition ?? []).forEach((id) => s.passedAssaultPosition.add(id));
    (snap.departurePosts ?? []).forEach(([k, p]) => s.departurePosts.set(k, p ? { ...p } : null));
    (snap.passedDeparture ?? []).forEach((id) => s.passedDeparture.add(id));
    (snap.pastAxis ?? []).forEach((k) => s.pastAxis.add(k));
    fill(s.axisShares, snap.axisShares ?? []);
    (snap.phaseLineEvents ?? []).forEach((e) => s.phaseLineEvents.push(copyPhaseLineEvent(e)));
    (snap.shortOfPhaseLine ?? []).forEach((k) => s.shortOfPhaseLine.add(k));
    (snap.supportPosts ?? []).forEach(([k, p]) => s.supportPosts.set(k, { ...p }));
    s.supportReleased = snap.supportReleased ?? false;
    return s;
  }
}

/** {@link DrillState} as plain data, for a saved battle. */
export interface DrillStateSnapshot {
  strength: [string, number][];
  fellBack: string[];
  displaced: string[];
  /** Grenade screens laid by the drill (`screeningSmoke`). */
  screens?: number;
  /** Squads divided into fire teams, and the teams holding as a base of fire. */
  divided?: string[];
  baseOfFire?: string[];
  /** The next squad following into each house (decision 100). */
  following?: [string, string][];
  /** Squads breaking contact, and those that have (decision 107). */
  breaking?: [string, BreakingContact][];
  brokeContact?: string[];
  /** Platoons whose fire has been opened (`massedOpening`). */
  opened?: string[];
  /** The attacker has found the enemy at its objective. */
  objectiveFound?: boolean;
  /** Reserves that have reached their flank, and where each is going. */
  flanked?: string[];
  /** Where each arrived reinforcement waits (decision 122). */
  reinforcementPosts?: [string, Point][];
  flankVia?: [string, Point][];
  /** Each breach squad's house, and the houses given up on (`breach`). */
  breachJobs?: [string, BreachJob][];
  breachGaveUp?: string[];
  /** The far side each consolidating squad holds, and the squad pushed out to the limit of advance (decision 130). */
  farSide?: [string, Point][];
  securityPush?: { id: string; at: Point };
  /** The boundary's requests waiting on the commander, the turn each refused one may ask again from, and every answer (decision 132). */
  boundaryRequests?: [string, BoundaryRequest][];
  boundaryRefused?: [string, number][];
  boundaryAnswers?: BoundaryAnswer[];
  /** Every boundary the player redrew in the battle (decision 134, step 3). */
  boundaryRedraws?: BoundaryRedrawn[];
  /** The drawn route, assault position and support positions as each force has got on with them (decision 134). */
  routeAt?: [string, number][];
  assaultPosts?: [string, Point][];
  passedAssaultPosition?: string[];
  /** Where each waits by the drawn line or point of departure, and who has gone by its point (decision 134, step 4). */
  departurePosts?: [string, Point | null][];
  passedDeparture?: string[];
  /** Who has reached the tip of each drawn axis of advance, and each one's place across its width (decision 134, step 4). */
  pastAxis?: string[];
  axisShares?: [string, number][];
  /** What has happened at the drawn phase lines, and who was seen short of each (decision 134, step 4). */
  phaseLineEvents?: PhaseLineEvent[];
  shortOfPhaseLine?: string[];
  supportPosts?: [string, Point][];
  supportReleased?: boolean;
  watched: [string, number][];
  arrivedOn: [string, number][];
  passedVia: string[];
  posts: [string, Point][];
  counterattacking: [string, Point][];
  levelWaits: [string, { turn: number; count: number }][];
}

const inPlay = (u: Unit) => !u.neutralized && !u.routing && !u.surrendered;

function toward(from: Point, to: Point, d: number): Point {
  const r = distance(from, to);
  if (r <= d) return { ...to };
  // On the point itself there is no way toward it or away from it: stay
  // (a negative `d` steps back, and from the point there is no "back").
  if (r === 0) return { ...from };
  return { x: from.x + ((to.x - from.x) / r) * d, y: from.y + ((to.y - from.y) / r) * d };
}

/** Arriving together (ours): a platoon this near the enemy waits while another is this much further back, for so many turns at most. */
const TOGETHER = { waitWithinM: 300, gapM: 100, maxWaitTurns: 5 } as const;

/** Covered routes (ours): straight in from this close; a step off the line must still close this share of it. */
const COVERED = { straightWithinM: 150, minProgress: 0.4 } as const;

/**
 * A step of `d` metres toward `to` through ground out of sight of `watchers`,
 * where some step that still closes on it is: the straight one if it is
 * covered, else the one nearest it, up to 60° off. Undefined when none is.
 * With `may`, only to a place it allows.
 */
function coveredStep(terrain: NonNullable<Game["terrain"]>, from: Point, to: Point, d: number, watchers: Point[], may?: (p: Point) => boolean): Point | undefined {
  const r = distance(from, to);
  if (r <= d) return undefined;
  const bearing = Math.atan2(to.y - from.y, to.x - from.x);
  for (const off of [0, 20, -20, 40, -40, 60, -60]) {
    const a = bearing + (off * Math.PI) / 180;
    const p = { x: from.x + Math.cos(a) * d, y: from.y + Math.sin(a) * d };
    if (r - distance(p, to) < COVERED.minProgress * d) continue;
    if (may && !may(p)) continue;
    if (isDeadGround({ terrain, watchers }, p)) return p;
  }
  return undefined;
}

/** `d` metres from `from`, directly away from `threat`. */
function awayFrom(from: Point, threat: Point, d: number): Point {
  const r = distance(from, threat);
  if (r === 0) return { ...from };
  return { x: from.x + ((from.x - threat.x) / r) * d, y: from.y + ((from.y - threat.y) / r) * d };
}

/**
 * The next squad, following the one clearing a house (rules decision 100,
 * ATP 3-06.11 (2024)): "at least one Infantry squad per floor to maintain
 * momentum" (para C-3), and "the platoon sergeant must follow close behind
 * with the next squad ready to reinforce the clearing squad" (para C-107),
 * whose men are spent on doorways and casualties after a few rooms.
 *
 * For each house its side is clearing, the nearest other squad of the
 * clearing squad's platoon — not a scout, not a base of fire, not in a
 * fight of its own — follows: it waits in cover near the door, and goes in
 * (an assault, which joins the fight: decision 99) while the house has
 * more storeys than squads still fit to clear in it. A squad counts as no
 * longer fit once half the men it took in are out (⚠️ ours, the author's
 * choice: doctrine names no number). Never more than a squad a floor
 * (para C-107: more "can become unwieldy").
 */
interface Follow {
  door: Point;
  /** A defender in the fight, for the assault that takes it in. */
  defenderId: string;
  /** Where it waits, in cover near the door. */
  wait: Point;
  goIn: boolean;
}

/** Of the men a squad took in, the share that may be out before it is spent (decision 100, ⚠️ ours). */
const SPENT_SHARE = 0.5;

function followers(game: Game, task: DrillTask, drill: SquadDrill, byAxis: AxisEnemies, state?: DrillState): Map<string, Follow> {
  const out = new Map<string, Follow>();
  if (!task.attacking) return out;
  const company = task.company;
  const platoonOf = (id: string) => platoonIn(company, id) ?? platoonKey(id);
  // A house no longer being fought for has nobody following into it.
  if (state) for (const b of [...state.following.keys()]) if (!game.interior.fightIn(b)) state.following.delete(b);
  // Squads already following a house are kept for it: no other house takes them first.
  const keptFor = new Map([...(state?.following ?? [])].map(([b, id]) => [id, b]));
  for (const e of game.interior.engagements) {
    if (e.attackerSide !== task.side || e.fight.finished) continue;
    const building = game.terrain.objects.find((o) => o.id === e.buildingId);
    const door = building ? game.interior.frontDoor(game, building) : undefined;
    if (!building || building.footprint.shape !== "polygon" || !door) continue;
    // The defender nearest the door: the assault that takes the next squad in is made on him.
    const defender = e.defenderUnits
      .map((id) => game.getUnit(id))
      .filter((d) => !d.neutralized && !d.surrendered)
      .sort((a, b) => distance(a.position, door) - distance(b.position, door) || (a.id < b.id ? -1 : 1))[0];
    if (!defender) continue;
    const defenderId = defender.id;
    const men = new Map(e.fight.soldiers.map((m) => [m.id, m]));
    const fitToClear = e.attackerUnits.filter((id) => {
      const mine = (game.getUnit(id).soldiers ?? []).map((s) => men.get(s.id)).filter((m) => m !== undefined);
      const gone = mine.filter((m) => m!.out || m!.withdrew).length;
      return mine.length > 0 && gone < mine.length * SPENT_SHARE;
    }).length;
    const platoon = platoonOf(e.attackerUnits[0]!);
    // Not a scout, a base of fire, a machine gun team, a supporting platoon,
    // a squad in a fight of its own, or one that has broken contact or is
    // about to: the drill's own test for that, before it is sent in.
    const eligible = (u: Unit) =>
      u.side === task.side &&
      u.kind === "infantry" &&
      !u.mediumMg &&
      inPlay(u) &&
      !u.routing &&
      !game.interior.inFight(u.id) &&
      !out.has(u.id) &&
      (keptFor.get(u.id) ?? e.buildingId) === e.buildingId &&
      !company?.scouts.has(u.id) &&
      !state?.baseOfFire.has(u.id) &&
      !state?.fellBack.has(u.id) &&
      !(drill.breakContact && state && readyShare(u, state) < drill.breakContact.readyShareBelow) &&
      (company?.platoonTasks?.get(platoon) ?? "assault") !== "support" &&
      company?.platoonTasks?.get(platoon) !== "attackByFire" &&
      platoonOf(u.id) === platoon &&
      // Nor one that goes by the house's defender on its axis of advance (decision 134, step 4).
      !byAxis.goesBy(u, defenderId);
    // The squad already following stays the one, while it may (no switching turn by turn).
    const kept = state?.following.get(e.buildingId);
    const keptUnit = kept ? game.units.find((u) => u.id === kept) : undefined;
    const next =
      keptUnit && eligible(keptUnit)
        ? keptUnit
        : game.units.filter(eligible).sort((a, b) => distance(a.position, door) - distance(b.position, door) || (a.id < b.id ? -1 : 1))[0];
    if (!next) { state?.following.delete(e.buildingId); continue; }
    // Somewhere it can go in from: within assault reach of the door and of the defender. None, no follower.
    const wait = waitNear(game, door, defender.position, building.footprint.points, next.position);
    if (!wait) { state?.following.delete(e.buildingId); continue; }
    state?.following.set(e.buildingId, next.id);
    // Squads for the storeys seen from outside: not a basement it has not found (decision 137, question 15 (c)).
    out.set(next.id, { door, defenderId, wait, goIn: fitToClear < e.fight.plan.storeys.length - groundOf(e.fight.plan) });
  }
  return out;
}

/**
 * Where the next squad waits (decision 100, the author: "near the door, in
 * cover"): the nearest point to it with cover, outside every building,
 * within assault reach of both the door and the defender's mark. Without
 * one, the open ground short of the door, if that is within reach of both;
 * else nowhere — the house is too deep to go in after its defender from
 * outside.
 */
function waitNear(game: Game, door: Point, defender: Point, house: readonly Point[], from: Point): Point | undefined {
  const reach = ASSAULT_RANGE_M - 4; // inside the assault's reach by more than the 3 m a squad may stop short
  let best: Point | undefined, bestD = Infinity;
  for (let r = 6; r <= reach; r += 4) {
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      const p = { x: door.x + r * Math.cos(a), y: door.y + r * Math.sin(a) };
      if (pointInPolygon(p, house) || distance(p, defender) > reach) continue;
      if (game.terrain.objects.some((o) => o.kind === "building" && o.footprint.shape === "polygon" && pointInPolygon(p, o.footprint.points))) continue;
      if (game.groundCoverAt(p) === "none") continue;
      const d = distance(p, from);
      if (d < bestD) { bestD = d; best = p; }
    }
  }
  if (best) return best;
  const open = toward(door, from, Math.min(reach / 2, distance(door, from)));
  return distance(open, defender) <= reach && distance(open, door) <= reach ? open : undefined;
}

/**
 * Where a counterattack comes in from (`counterattack.flank`): `metres` to
 * the side of the lost `post`, square to the line from where the enemy came
 * (`from`), the side nearer the reserve (ties to the left), in the nearest
 * cover within 25 m of it if there is any — on the map and out of every
 * house, else the other side; neither, none (it goes straight in).
 */
function flankOf(game: Game, at: Point, post: Point, from: Point, metres: number, extent?: { width: number; height: number }): Point | undefined {
  const d = distance(post, from);
  if (d === 0) return undefined;
  const px = -(from.y - post.y) / d, py = (from.x - post.x) / d;
  const sides = [1, -1]
    .map((k) => ({ x: post.x + k * px * metres, y: post.y + k * py * metres }))
    .sort((a, b) => distance(at, a) - distance(at, b));
  // On the map and out of every house (one is gone into by its door, decision 104), the nearer side first.
  const onMap = (q: Point) => !extent || (q.x >= 0 && q.y >= 0 && q.x <= extent.width && q.y <= extent.height);
  const inHouse = (q: Point) => game.terrain.objects.some((o) => o.kind === "building" && o.footprint.shape === "polygon" && pointInPolygon(q, o.footprint.points));
  for (const side of sides) {
    if (!onMap(side) || inHouse(side)) continue;
    const hide = coverNear(game, side, 25);
    return hide && onMap(hide) ? hide : side;
  }
  return undefined;
}

/**
 * Whether the attack has seized its objective, for consolidation (Battle
 * Drill 2 step 14): the side has found the enemy there (`found`), an
 * assaulting force of ours is on it, and no enemy the side knows of is now
 * within the drill's `consolidate.nothingWithin` of it. A position never
 * found is not seized: without that, a company stood consolidating outside
 * a house whose defender it had not yet seen (the drill audit's re-measure:
 * `yokneamHouse` 0%, every battle out of time). Never without `consolidate`.
 */
export function seizedBy(task: DrillTask, drill: SquadDrill, enemies: readonly Unit[], forces: readonly Unit[], company: CompanyOrders | undefined, found: boolean): boolean {
  const c = drill.consolidate;
  if (!c || !task.attacking || company?.hold || !found) return false;
  if (enemies.some((e) => onObjective(task, e.position, c.nothingWithin))) return false;
  return forces.some((o) => {
    if (!inPlay(o) || o.kind === "command" || company?.scouts.has(o.id) || !onObjective(task, o.position, c.nothingWithin)) return false;
    const k = platoonIn(company, o.id);
    return ((k && company?.platoonTasks?.get(k)) ?? "assault") === "assault";
  });
}

/**
 * The nearest point with ground cover within `within` metres of `p`
 * (`p` itself if it has some, a house included), else never one inside a
 * building — going into one is a fight of its own (decision 96) — and,
 * given `notNearer`, never nearer any of those points than `p` is. None
 * that near: undefined.
 */
function coverNear(game: Game, p: Point, within: number, notNearer: readonly Point[] = [], may?: (q: Point) => boolean): Point | undefined {
  const houses = game.terrain.objects.filter((o) => o.kind === "building" && o.footprint.shape === "polygon");
  const inHouse = (q: Point) => houses.some((o) => o.footprint.shape === "polygon" && pointInPolygon(q, o.footprint.points));
  // No nearer any of `notNearer` (the enemy) than `p` is: cover is not bought by closing on him.
  const gap = (q: Point) => Math.min(...notNearer.map((e) => distance(q, e)));
  const keep = notNearer.length ? gap(p) : -Infinity;
  // Where it stands, if that is cover: a house it is already in included (the flank point is kept out of houses by its caller).
  if (game.groundCoverAt(p) !== "none") return p;
  for (let r = 5; r <= within; r += 5) {
    let best: Point | undefined;
    let bestD = Infinity;
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      const q = { x: p.x + r * Math.cos(a), y: p.y + r * Math.sin(a) };
      if (inHouse(q)) continue;
      if (may && !may(q)) continue;
      if (game.groundCoverAt(q) === "none") continue;
      if (notNearer.length && gap(q) < keep) continue;
      const d = distance(q, p);
      if (d < bestD) { bestD = d; best = q; }
    }
    if (best) return best;
  }
  return undefined;
}

/** The enemies `side` knows of, where it last saw them — never where they are. */
function knownEnemies(game: Game, side: Side): Unit[] {
  return sideView(game, side).units.filter((u) => u.side !== side && !u.neutralized && !u.surrendered);
}

/**
 * The enemy a force should shoot at: the nearest known one inside its sector
 * and in reach, else — if the drill allows — the nearest in reach anywhere.
 * `sector`, the order's (decision 131), first narrows the targets to its
 * primary half while one there is in reach; the drill ranks the rest.
 */
function pickTarget(
  u: Unit,
  enemies: Unit[],
  axis: number,
  drill: SquadDrill,
  reach: number,
  hurting?: ReadonlyMap<string, number>,
  game?: Game,
  sector?: (e: Unit) => boolean,
): Unit | undefined {
  // Whoever is hurting us most, then the nearest: the drill's priority
  // (`returnFire`) if it has one, else ours, which is nearest-first.
  const weight = (e: Unit) => hurting?.get(e.id) ?? 0;
  let inReach = enemies
    .filter((e) => distance(u.position, e.position) <= reach)
    .sort((a, b) => weight(b) - weight(a) || distance(u.position, a.position) - distance(u.position, b.position));
  // **Something it can actually shoot at.** A mark on the map is not a
  // target: the drill used to take the nearest enemy its side knew of
  // whether or not this force could see it, and on broken ground against a
  // dug-in defence the nearest is usually the one it cannot see. The
  // engine then refused the shot — `fired: false`, silently — and the
  // force stood there aiming at a hillside. Measured before the fix: zero
  // of fourteen forces firing, turn after turn, with line of sight to
  // something the whole time (docs/balance.md).
  if (game) {
    const seen = inReach.filter((e) => {
      try {
        return game.canEngage(u, game.getUnit(e.id));
      } catch {
        return false;
      }
    });
    if (seen.length) inReach = seen;
  }
  // **An ordered sector of fire** (FM 3-90 (2023) para A-83; decision 131): only
  // what is in the force's primary half is a target while anything there is in
  // reach — and whoever is firing on it (decision 115, A-16's "clearly identified
  // enemy targets") or is close enough to assault (⚠️ ours), wherever they are;
  // with nothing of its half in reach, every enemy in reach, as if it had no
  // sector: the other half is its secondary. The drill then ranks what is left
  // exactly as it would without a sector, so a sector whose half holds every
  // enemy, or none, changes nothing. Its arc no longer refuses a target: the order's
  // sector covers both halves.
  if (sector && inReach.some(sector)) {
    inReach = inReach.filter((e) => sector(e) || weight(e) > 0 || distance(u.position, e.position) <= drill.assault.range);
  }
  const mayStray = drill.engageOutsideSector || !!sector;
  const inArc = (e: Unit) => drill.sectorWidth >= 360 || angleBetween(bearingDegrees(u.position, e.position), axis) <= drill.sectorWidth / 2;
  if (drill.threatFirst && game) {
    const near = (e: Unit) => distance(u.position, e.position);
    const ranked = [...inReach].sort(
      (a, b) =>
        weight(b) - weight(a) ||
        threatOrder(game, u, a, b) ||
        Number(inArc(b)) - Number(inArc(a)) ||
        near(a) - near(b),
    );
    const first = ranked[0];
    // Shooting back needs no sector; anything else outside it only if the drill strays.
    return first && (weight(first) > 0 || inArc(first) || mayStray) ? first : undefined;
  }
  const inSector = inReach.find(inArc);
  return inSector ?? (mayStray ? inReach[0] : undefined);
}

/**
 * Greatest threat first, and no piling on (`threatFirst`, decision 115): an
 * enemy not pinned before one that is, as `u`'s side can watch it (the
 * suppression gate's `hasEyesOn`); then a crew-served weapon or a vehicle
 * before riflemen. A comparator: negative puts `a` first.
 */
function threatOrder(game: Game, u: Unit, a: Unit, b: Unit): number {
  const heavy = (e: Unit) => (e.mediumMg || e.kind === "vehicle" ? 1 : 0);
  const pinned = (e: Unit) => {
    try {
      const it = game.getUnit(e.id);
      return hasEyesOn(game, u.side, it) && suppressionLevel(it) === "pinned" ? 1 : 0;
    } catch {
      return 0;
    }
  };
  return pinned(a) - pinned(b) || heavy(b) - heavy(a);
}

/** The position of whichever of our own forces is nearest an enemy we know of. */
function nearestOwnToEnemy(own: readonly Unit[], enemies: readonly Unit[]): Point | undefined {
  let best: Point | undefined;
  let bd = Infinity;
  for (const u of own) {
    for (const e of enemies) {
      const d = distance(u.position, e.position);
      if (d < bd) {
        bd = d;
        best = u.position;
      }
    }
  }
  return best;
}

/**
 * The enemy a supporting force may shoot at once the assault has gone in:
 * only those well clear of the nearest assaulting squad (Battle Drill 2
 * step 13b(3), fires shifted "to the opposite flank of the enemy
 * position", and 13b(5), the base of fire "must be able to identify the
 * near flank of the assaulting squad(s)").
 *
 * Returns the enemy unchanged unless this force really is supporting an
 * assault that has gone in — before that there is no near flank to keep
 * clear of. An empty list is the handover: with nothing on the far side,
 * the base of fire stops rather than shoot across its own men.
 */
function farFlankOnly(game: Game, u: Unit, task: DrillTask, enemies: Unit[], clear: number, state?: DrillState): Unit[] {
  const company = task.company;
  if (!company || company.hold) return enemies;
  // The support-by-fire team of a divided squad shifts off its own assault
  // team the same way (Battle Drill 2A step 8c: "shifts direct fire to the
  // opposite flank").
  if (state?.baseOfFire.has(u.id)) {
    const team = game.units.filter((o) => o.id.startsWith(`${u.id}/`) && inPlay(o));
    return enemies.filter((e) => team.every((o) => distance(o.position, e.position) > clear));
  }
  const platoon = platoonIn(company, u.id);
  // A platoon attacking by fire keeps clear of the company's assault as a base of fire does (ours: B-3 has it on its own).
  if (!["support", "attackByFire"].includes((platoon && company.platoonTasks?.get(platoon)) ?? "assault")) return enemies;
  // Where our own assault is. A side knows where its own forces are, so
  // this is read off the live units and not through `sideView`. A command
  // group is in no platoon, and is not the assault.
  const assaulting = game.units.filter((o) => {
    if (o.side !== u.side || o.id === u.id || o.kind === "command" || !inPlay(o)) return false;
    const key = platoonIn(company, o.id);
    return ((key && company.platoonTasks?.get(key)) ?? "assault") === "assault";
  });
  if (!assaulting.length) return enemies;
  return enemies.filter((e) => assaulting.every((o) => distance(o.position, e.position) > clear));
}

/**
 * Whether `id` is of a platoon on the attack-by-fire task (decision 134, step
 * 4): it fires from its position "without closing with the enemy" (FM 3-90
 * (2023) para B-3), so nothing of the drill sends it on, its breach squad
 * included.
 */
function attacksByFire(company: CompanyOrders | undefined, id: string): boolean {
  const k = platoonIn(company, id);
  return k !== undefined && company?.platoonTasks?.get(k) === "attackByFire";
}

/**
 * The platoon a force is in by its company's orders. A fire team split off
 * a squad (decision 89) is in its squad's platoon: the company's map was
 * drawn before the team existed, and without this the team fell to the
 * default task, "assault", whatever its squad was doing (drill audit, A3).
 */
export function platoonIn(company: CompanyOrders | undefined, id: string): string | undefined {
  for (let k: string | undefined = id; k !== undefined; ) {
    const p = company?.platoonOf?.get(k);
    if (p) return p;
    const slash = k.lastIndexOf("/");
    k = slash > 0 ? k.slice(0, slash) : undefined;
  }
  return undefined;
}

/**
 * Who has been firing on `u`, by how many times, as far as this side can
 * tell: the umpire's record (`Game.fireReceived`) keeps a firer's id only
 * where there is one on the map, and this counts only firers the side
 * holds a mark on — so being shot at by an enemy nobody has seen teaches
 * the force nothing about where it is.
 */
function hurtingUs(game: Game, side: Side, u: Unit, known: readonly Unit[], since: number): Map<string, number> {
  const out = new Map<string, number>();
  if (since <= 0) return out;
  const seen = new Set(known.map((e) => e.id));
  for (const f of game.fireReceived(u.id, game.turn - since)) {
    if (!f.firerId || !seen.has(f.firerId)) continue;
    out.set(f.firerId, (out.get(f.firerId) ?? 0) + 1);
  }
  return out;
}

/**
 * Where a consolidating squad holds on the far side of the objective
 * (decision 130): `farSide` metres past it along the line of attack — from
 * the company's start line where its orders give one, else from where the
 * squad came — in the nearest cover within `coverInPlace` of that, and short
 * of any limit of advance. Chosen once, so the squad does not wander.
 */
function farSideFor(game: Game, task: DrillTask, drill: SquadDrill, state: DrillState, company: CompanyOrders | undefined, u: Unit): Point | undefined {
  const held = state.farSide.get(u.id);
  if (held) return held;
  // The line of attack: the LOA's own where there is one, so the far side and the limit agree; else from the start line.
  let ahead = task.limitOfAdvance?.beyond;
  if (!ahead) {
    const from = company?.fallBackTo;
    if (!from) return undefined; // no start line to cross from: it consolidates where it stands
    const d = distance(from, task.objective);
    if (d < 1) return undefined;
    ahead = { x: (task.objective.x - from.x) / d, y: (task.objective.y - from.y) / d };
  }
  // Its place across the line of attack, as it came: squads that came side by side stay side by side.
  const across = { x: -ahead.y, y: ahead.x };
  const reach = drill.consolidate!.nothingWithin / 2;
  const lateral = Math.max(-reach, Math.min(reach, (u.position.x - task.objective.x) * across.x + (u.position.y - task.objective.y) * across.y));
  const metres = drill.consolidate!.farSide!;
  // Squads that converged on one enemy keep a gap all the same: along the far side in steps until clear of the others (⚠️ ours).
  const taken = [...state.farSide.values()];
  const clear = (q: Point) => taken.every((t) => distance(t, q) >= FAR_SIDE_GAP_M);
  const place = (shift: number) => ({
    x: task.objective.x + ahead!.x * metres + across.x * (lateral + shift),
    y: task.objective.y + ahead!.y * metres + across.y * (lateral + shift),
  });
  // Still the objective: inside its `nothingWithin` with a margin, or the squad would fall out of consolidation there.
  const within = drill.consolidate!.nothingWithin - FAR_SIDE_MARGIN_M;
  const fits = (q: Point) => clear(q) && onObjective(task, q, within) && !inBuilding(game, q) && (!task.limitOfAdvance || pastLimit(task.limitOfAdvance, q) <= 0);
  const shifts = [0, 1, -1, 2, -2, 3, -3, 4, -4].map((k) => k * FAR_SIDE_STEP_M);
  const shift = shifts.find((k) => fits(place(k)));
  // No room on the far side (houses, other squads, the limit): it consolidates where it stands, and that is kept too.
  let at = shift === undefined ? { ...u.position } : place(shift);
  if (shift !== undefined) {
    const cover = coverNear(game, at, drill.coverInPlace?.within ?? 25);
    // Never into a house (a fight of its own, decision 96), past the LOA, off the objective, or onto another squad's spot.
    if (cover && fits(cover)) at = cover;
  }
  state.farSide.set(u.id, at);
  return at;
}

/** The gap kept between squads on the far side, and the step taken along it to find one (⚠️ ours). */
const FAR_SIDE_GAP_M = 12;
/** How far inside the objective's `nothingWithin` a far-side point stays (ours). */
const FAR_SIDE_MARGIN_M = 5;
const FAR_SIDE_STEP_M = 15;

/** A force has passed an axis point or a checkpoint once it is this near it (ours). */
const VIA_PASSED_M = 60;
/** A force is at its place in a drawn position once it is this near it (ours). */
const DRAWN_POST_REACHED_M = 10;
/** The gap kept between squads in a drawn position, where it has the room (⚠️ ours). */
const DRAWN_POST_GAP_M = 15;

/**
 * What a force has on record, or the force it was split off has: a fire team
 * (`X/t1`) starts from its squad's (`X`), a team split off that team from the
 * team's — one step up at a time, as {@link platoonIn} reads a platoon.
 */
function inherited<T>(id: string, read: (id: string) => T | undefined): T | undefined {
  for (let k: string | undefined = id; k !== undefined; ) {
    const v = read(k);
    if (v !== undefined) return v;
    const slash = k.lastIndexOf("/");
    k = slash > 0 ? k.slice(0, slash) : undefined;
  }
  return undefined;
}

/**
 * The next of the order's drawn checkpoints a force has still to pass, each
 * counted as it comes within reach; undefined past the last — or past the
 * first `upTo` of them, when only those are asked for — or with none.
 * A team split off a squad goes on from where the squad was on the route,
 * not from its start.
 */
function routeNext(state: DrillState, u: Unit, route: readonly Point[] | undefined, upTo = route?.length ?? 0): Point | undefined {
  if (!route?.length) return undefined;
  const end = Math.min(upTo, route.length);
  let k = inherited(u.id, (id) => state.routeAt.get(id)) ?? 0;
  while (k < end && distance(u.position, route[k]!) <= VIA_PASSED_M) k += 1;
  if (k) state.routeAt.set(u.id, k);
  return k < end ? route[k] : undefined;
}

/**
 * How many of the order's drawn checkpoints lead to its drawn assault
 * position (ours): those drawn before the first that is nearer the objective
 * than the position's middle. The rest are on the way from the position to
 * the objective — a force is not marched past its assault position to one of
 * them and back.
 */
const middles = new WeakMap<readonly Point[], Point>();
function checkpointsBefore(task: DrillTask): number {
  const route = task.route ?? [];
  const area = task.assaultPosition;
  if (!area) return route.length;
  // The same outline every phase of a battle, as for `spotsOf`: its middle is worked out once.
  let middle = middles.get(area);
  if (!middle) middles.set(area, (middle = middleOf(area)));
  const position = distance(middle, task.objective);
  const past = route.findIndex((p) => distance(p, task.objective) < position);
  return past < 0 ? route.length : past;
}

/** A force on one of the order's axes of advance, in the drill's memory. */
const axisKey = (axis: Axis, id: string): string => `${axis.unit}:${id}`;

/**
 * The axes of advance a force moves by now, its own unit's first (decision
 * 134, step 4): those it has not reached the tip of. Empty for a force that
 * is not on the move with the company — a scout, one still waiting, one kept
 * back in reserve or for security.
 */
function axesNow(task: DrillTask, state: DrillState | undefined, u: Unit): Axis[] {
  const company = task.attacking ? task.company : undefined;
  if (!company || !state || !task.axes?.length || u.kind === "command" || company.scouts.has(u.id)) return [];
  if (company.hold && !movedUpPast(company, u.id)) return [];
  const platoon = platoonIn(company, u.id);
  const job = (platoon && company.platoonTasks?.get(platoon)) ?? "assault";
  if (!company.hold && job !== "assault" && job !== "support" && job !== "attackByFire") return [];
  const all = axesOf(task.axes, u.id);
  const left = (a: Axis) => inherited(u.id, (id) => state.pastAxis.has(axisKey(a, id)) || undefined);
  return all.filter((a) => !left(a));
}

/**
 * How far out to its left a force moves on an axis (-1 to 1): the forces that
 * move by it side by side across its width, in the order they stood across it
 * when the first of them set out (⚠️ ours), not all on its middle line. A team
 * keeps its squad's place.
 */
function axisShare(game: Game, task: DrillTask, state: DrillState, axis: Axis, u: Unit): number {
  const known = inherited(u.id, (id) => state.axisShares.get(axisKey(axis, id)));
  if (known !== undefined) return known;
  const across = game.units
    .filter((o) => o.side === task.side && o.kind !== "command" && !o.id.includes("/") && chainOf(o.id).includes(axis.unit))
    .map((o) => ({ id: o.id, left: against(axis.line, o.position).left }))
    .sort((a, b) => a.left - b.left || (a.id < b.id ? -1 : 1));
  across.forEach((o, i) => state.axisShares.set(axisKey(axis, o.id), across.length > 1 ? (2 * i) / (across.length - 1) - 1 : 0));
  return inherited(u.id, (id) => state.axisShares.get(axisKey(axis, id))) ?? 0;
}

/**
 * How the forces on an axis of advance take the enemies their side knows of
 * (the author, 2026-12-23): which each goes by — fired on in reach and never
 * closed with — and which it may leave its axis for now, being close to him.
 * A force on no axis goes by nobody. Made once a phase.
 */
class AxisEnemies {
  private readonly passed = new Map<Axis, Set<string>>();
  constructor(
    private readonly task: DrillTask,
    private readonly drill: SquadDrill,
    private readonly state: DrillState | undefined,
    private readonly enemies: readonly Unit[],
  ) {}
  private onObjective(p: Point): boolean {
    return onObjective(this.task, p, this.drill.consolidate?.nothingWithin ?? 100);
  }
  goesBy(u: Unit, enemyId: string, axis = axesNow(this.task, this.state, u)[0]): boolean {
    if (!axis) return false;
    let ids = this.passed.get(axis);
    if (!ids) this.passed.set(axis, (ids = bypassedBy(axis, this.enemies, (p) => this.onObjective(p))));
    return ids.has(enemyId);
  }
  closesOn(u: Unit, e: Unit, axis = axesNow(this.task, this.state, u)[0]): boolean {
    if (!axis) return true;
    if (this.goesBy(u, e.id, axis)) return false;
    // A direction of attack is not deviated from for an enemy further off, whoever he is (FM 3-90 para A-51).
    const inItsWay = !!axis.direct || insideAxis(axis, e.position) || this.onObjective(e.position);
    return distance(u.position, e.position) <= (inItsWay ? AXIS_CLOSE_M : AXIS_TURN_ASIDE_M);
  }
}

/** The drawn checkpoints beside an axis of advance are passed with it: the first one left is the first drawn after the last beside it (⚠️ ours). */
function passCheckpointsBeside(task: DrillTask, state: DrillState, axis: Axis, u: Unit): void {
  const route = task.route ?? [];
  let k = inherited(u.id, (id) => state.routeAt.get(id)) ?? 0;
  route.forEach((p, i) => {
    if (whereAlong(axis.line, p).s < lengthOf(axis.line) - AXIS_END_M) k = Math.max(k, i + 1);
  });
  if (k) state.routeAt.set(u.id, k);
}

/**
 * A force's next step by its axes of advance (`axes`, {@link axesNow}), at most
 * `metres` on and no further along than abreast of `upTo`: by its own, and from
 * its own tip by the next axis above it that goes further (ours). Undefined
 * abreast of `upTo`, and past the last tip, where it is free (the author,
 * 2026-12-23: until it "reaches the arrow's tip"); a tip reached is remembered,
 * and its axis taken off `axes`.
 */
function nextByAxis(game: Game, task: DrillTask, state: DrillState, axes: Axis[], u: Unit, metres: number, upTo?: Point): AxisStep | undefined {
  while (axes[0]) {
    const { line } = axes[0];
    const way = axisStep(axes, u.position, (a) => axisShare(game, task, state, a, u), metres, upTo && whereAlong(line, upTo).s);
    if (way) return way;
    if (whereAlong(line, u.position).s < lengthOf(line) - AXIS_END_M) return undefined;
    passCheckpointsBeside(task, state, axes[0], u);
    state.pastAxis.add(axisKey(axes[0], u.id));
    axes.shift();
  }
  return undefined;
}

/**
 * Whether a force is at its place in a drawn position: near it and inside
 * the outline, or on the place itself (an outline too narrow to have a place
 * clear of its own edge). Near it and still outside is not there yet: the
 * position is the outline (the author, 2026-12-08).
 */
function atDrawnPost(at: Point, post: Point, area: readonly Point[]): boolean {
  const d = distance(at, post);
  return d <= 1 || (d <= DRAWN_POST_REACHED_M && pointInPolygon(at, area));
}

/** The spots of a drawn position a squad may take: inside it, out of houses, clear of the other squads' places where any is. */
const spotsOf = new WeakMap<readonly Point[], Point[]>();
function freeSpots(game: Game, area: readonly Point[], taken: readonly Point[]): Point[] {
  // The same outline every phase of a battle (`orderTask` builds it once): its grid is worked out once.
  let inside = spotsOf.get(area);
  if (!inside) spotsOf.set(area, (inside = spotsInside(area)));
  const open = inside.filter((q) => !inBuilding(game, q));
  const spots = open.length ? open : inside;
  const clear = spots.filter((q) => taken.every((t) => distance(t, q) >= DRAWN_POST_GAP_M));
  return clear.length ? clear : spots;
}

/**
 * A squad's place in the order's drawn assault position (decision 134): of
 * the spots inside the outline, the nearest it out of sight of the enemy the
 * side knows of — of where the plan puts him, while it knows of none ("a
 * covered and concealed position short of the objective", FM 3-90 A-44) —
 * and with no such spot the nearest of any. Chosen once.
 */
function assaultPostFor(game: Game, task: DrillTask, state: DrillState, u: Unit, area: readonly Point[], known: readonly Point[]): Point {
  const held = state.assaultPosts.get(u.id);
  if (held) return held;
  const spots = freeSpots(game, area, [...state.assaultPosts.values()]);
  const near = (a: Point, b: Point) => distance(a, u.position) - distance(b, u.position) || a.y - b.y || a.x - b.x;
  const watchers = known.length ? known : [task.objective];
  const hidden = spots.filter((q) => isDeadGround({ terrain: game.terrain, watchers }, q));
  const at = [...(hidden.length ? hidden : spots)].sort(near)[0]!;
  state.assaultPosts.set(u.id, at);
  return at;
}

/**
 * A squad's place in its platoon's drawn support-by-fire position (decision
 * 134): the spot inside the outline that sees the most of the enemy the side
 * knows of within its weapon's reach — of where the plan puts him, while it
 * knows of none — the nearest it among the best (FM 3-90 B-60: "good
 * observation, and clear fields of fire"). It keeps its place while that
 * sees any of them, and looks again inside the outline when it sees none;
 * with nothing to see from anywhere inside it stays, blind (the author,
 * 2026-12-08: a badly drawn position is the plan's mistake).
 */
function supportPostFor(game: Game, task: DrillTask, drill: SquadDrill, state: DrillState, u: Unit, area: readonly Point[], known: readonly Unit[]): Point {
  const reach = u.mediumMg && drill.machineGuns ? Math.max(drill.attackFireRange, drill.machineGuns.range) : drill.attackFireRange;
  const targets = known.length ? known.map((e) => e.position) : [task.objective];
  const sees = (q: Point) => targets.filter((t) => distance(q, t) <= reach && !terrainBlocksSight(game.terrain, q, EYE_HEIGHT.infantry, t, EYE_HEIGHT.fullCover)).length;
  const held = state.supportPosts.get(u.id);
  if (held && sees(held) > 0) return held;
  const others = [...state.supportPosts].filter(([id]) => id !== u.id).map(([, p]) => p);
  const scored = freeSpots(game, area, others).map((q) => ({ q, n: sees(q) }));
  const best = Math.max(...scored.map((s) => s.n));
  // Nothing better inside: it stays where it is.
  if (held && best === 0) return held;
  const at = scored.filter((s) => s.n === best).map((s) => s.q).sort((a, b) => distance(a, u.position) - distance(b, u.position) || a.y - b.y || a.x - b.x)[0]!;
  state.supportPosts.set(u.id, at);
  return at;
}

/** Whether a point is inside a building's footprint. */
function inBuilding(game: Game, p: Point): boolean {
  return game.terrain.objects.some((o) => o.kind === "building" && o.footprint.shape === "polygon" && pointInPolygon(p, o.footprint.points));
}

/**
 * The squad pushed out to the limit of advance (decision 130: "one fresh
 * squad"): of the assaulting squads on the objective, not a scout, not in a
 * fight inside, the one with the most fit men (by id on a tie); where it
 * goes, the nearest cover to the limit on the line of attack, short of it.
 */
function securityFor(
  game: Game,
  task: DrillTask,
  drill: SquadDrill,
  state: DrillState,
  company: CompanyOrders | undefined,
  forces: readonly Unit[],
  scouts: ReadonlyMap<string, Point | null>,
  loa: LimitOfAdvance,
): { id: string; at: Point } | undefined {
  const fit = (u: Unit) => (u.soldiers ?? []).filter((m) => !m.neutralized && m.morale?.state !== "broken").length;
  // Only a squad free to go: not on a breach, not following into a house, not fallen back, not a held base of fire, not breaking contact.
  const following = new Set(state.following.values());
  const busy = (u: Unit) =>
    !!u.breachElement || following.has(u.id) || state.fellBack.has(u.id) || state.baseOfFire.has(u.id) || state.breaking.has(u.id) || state.breachJobs.has(u.id);
  const candidates = forces
    .filter((u) => u.kind === "infantry" && u.echelon === "squad" && inPlay(u) && !scouts.has(u.id) && !game.interior.inFight(u.id) && !busy(u))
    .filter((u) => {
      const k = platoonIn(company, u.id);
      return ((k && company?.platoonTasks?.get(k)) ?? "assault") === "assault";
    })
    .filter((u) => onObjective(task, u.position, drill.consolidate!.nothingWithin))
    .sort((a, b) => fit(b) - fit(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // Another stays on the objective: a company of one squad does not empty its objective to watch past it (⚠️ ours).
  if (candidates.length < 2) return undefined;
  const squad = candidates[0]!;
  // The point of the limit on the line of attack through the objective, short of it; the nearest cover there, short of it too, out of houses.
  const k = pastLimit(loa, task.objective) + LOA_SHORT_M;
  // A drawn limit: its point nearest the objective (`limitAlong`), short of it there.
  const onLine = loa.line
    ? { x: loa.at.x - loa.beyond.x * LOA_SHORT_M, y: loa.at.y - loa.beyond.y * LOA_SHORT_M }
    : { x: task.objective.x - loa.beyond.x * k, y: task.objective.y - loa.beyond.y * k };
  const cover = coverNear(game, onLine, SECURITY_COVER_M);
  const at = cover && !inBuilding(game, cover) && pastLimit(loa, cover) <= 0 ? cover : onLine;
  return { id: squad.id, at };
}

/** How far from its point on the limit the security squad looks for cover (⚠️ ours). */
const SECURITY_COVER_M = 40;

/** How the drill's memory names a force seen short of the `line`th phase line. */
const shortKey = (line: number, id: string): string => `${line}:${id}`;

/** The forces a phase line is for (⚠️ ours, as the line of departure): the main body — the scouts go ahead of it, and a command group follows. */
const phaseLineForces = (game: Game, task: DrillTask): Unit[] =>
  game.units.filter((u) => u.side === task.side && u.kind !== "command" && inPlay(u) && inherited(u.id, (id) => task.company?.scouts.has(id) || undefined) === undefined);

/** Whether the halt at the `line`th phase line has been released. */
const phaseLineReleased = (state: DrillState, line: number): boolean => state.phaseLineEvents.some((e) => e.what === "released" && e.line === line);

/** Why a halt at `pl` would be released now; undefined while it holds. The commander's word is given by {@link releasePhaseLine}, and never read here. */
function phaseLineOpen(game: Game, task: DrillTask, pl: PhaseLine): Extract<PhaseLineEvent, { what: "released" }>["why"] | undefined {
  const until = pl.holdUntil!;
  if (until.when === "turn") return game.turn >= until.turn ? "turn" : undefined;
  if (until.when === "enemyFound") return enemyInSightNear(game, task.side, task.objective) ? "enemyFound" : undefined;
  if (until.when === "onOrder") return undefined;
  // Every assaulting platoon still able to move has reached it (the author): by its first squad, as it reports crossing.
  const company = task.company;
  const platoons = new Map<string, Unit[]>();
  for (const u of phaseLineForces(game, task)) {
    const key = platoonIn(company, u.id) ?? platoonKey(u.id);
    if ((company?.platoonTasks?.get(key) ?? task.orderedTasks?.[key] ?? "assault") === "assault") platoons.set(key, [...(platoons.get(key) ?? []), u]);
  }
  const able = [...platoons.values()].filter((us) => us.some((u) => suppressionLevel(u) !== "pinned"));
  if (!able.length) return platoons.size ? undefined : "nobodyLeft";
  return able.every((us) => us.some((u) => pastLimit(pl.limit, u.position) >= -HELD_AT_LINE_M)) ? "allUp" : undefined;
}

/** The halts not released yet, as a phase's acts begin: the lines that hold the main body, and those open, each with why. */
interface PhaseLineHalts {
  holding: PhaseLine[];
  opened: Map<PhaseLine, NonNullable<ReturnType<typeof phaseLineOpen>>>;
}

/**
 * Judged once, before anybody acts, and handed to {@link settlePhaseLines}
 * after: an assault let in over an open line may put out the very enemy that
 * opened it, and the halt is released all the same — not closed again behind
 * the one squad that went.
 */
function phaseLineHalts(game: Game, task: DrillTask, state: DrillState): PhaseLineHalts {
  const out: PhaseLineHalts = { holding: [], opened: new Map() };
  if (!task.attacking) return out;
  (task.phaseLines ?? []).forEach((pl, i) => {
    if (!pl.holdUntil || phaseLineReleased(state, i)) return;
    const why = phaseLineOpen(game, task, pl);
    if (why) out.opened.set(pl, why);
    else out.holding.push(pl);
  });
  return out;
}

/** Before anyone moves: who stands short of each phase line. A force never seen short of one began past it, and reports nothing (as at the line of departure). */
function markShortOfPhaseLines(game: Game, task: DrillTask, state: DrillState): void {
  const lines = task.attacking ? (task.phaseLines ?? []) : [];
  if (!lines.length) return;
  const forces = phaseLineForces(game, task);
  lines.forEach((pl, i) => forces.forEach((u) => pastLimit(pl.limit, u.position) <= 0 && state.shortOfPhaseLine.add(shortKey(i, u.id))));
}

/**
 * After a phase's moves (an assault carries a squad forward too): the halts
 * begun, the halts released — once what releases one holds and a force is at
 * the line or over it, so an enemy seen before anybody got there and lost
 * again releases nothing — and each platoon's one report of crossing.
 * `opened` are the lines open as the phase began, and `heldBack` the forces
 * whose move each line cut short in it.
 */
function settlePhaseLines(
  game: Game,
  task: DrillTask,
  state: DrillState,
  report: DrillReport | undefined,
  opened: PhaseLineHalts["opened"],
  heldBack?: ReadonlyMap<PhaseLine, ReadonlySet<string>>,
): void {
  const lines = task.attacking ? (task.phaseLines ?? []) : [];
  if (!lines.length) return;
  const forces = phaseLineForces(game, task);
  const happened = (e: PhaseLineEvent) => {
    state.phaseLineEvents.push(e);
    report?.phaseLine?.(e);
  };
  lines.forEach((pl, line) => {
    const about = { line, name: pl.name, turn: game.turn, phase: game.phase };
    // A team split off a squad was short of the line if its squad was.
    const wasShort = (u: Unit) => inherited(u.id, (id) => state.shortOfPhaseLine.has(shortKey(line, id)) || undefined) !== undefined;
    const at = (u: Unit) => pastLimit(pl.limit, u.position) >= -HELD_AT_LINE_M;
    const known = (what: PhaseLineEvent["what"]) => state.phaseLineEvents.some((e) => e.what === what && e.line === line);
    if (pl.holdUntil && !known("released")) {
      const back = heldBack?.get(pl);
      if (back && !known("halted") && forces.some((u) => back.has(u.id) && at(u))) happened({ what: "halted", ...about, until: { ...pl.holdUntil } });
      const why = opened.get(pl) ?? phaseLineOpen(game, task, pl);
      if (why && forces.some((u) => wasShort(u) && at(u))) happened({ what: "released", ...about, why });
    }
    for (const u of forces) {
      if (pastLimit(pl.limit, u.position) <= 0 || !wasShort(u)) continue;
      const platoon = platoonIn(task.company, u.id) ?? platoonKey(u.id);
      if (state.phaseLineEvents.some((e) => e.what === "crossed" && e.line === line && e.platoon === platoon)) continue;
      happened({ what: "crossed", ...about, platoon });
    }
  });
}

/**
 * The commander's word at the `line`th phase line (decision 134, step 4; the
 * author: "the commander's word, a button between turns"): the halt there is
 * released from the next move on, whether anybody has reached it or not.
 * Undefined where the line waits for no such word, or it was given already.
 */
export function releasePhaseLine(game: Game, task: DrillTask, state: DrillState, line: number): PhaseLineEvent | undefined {
  const pl = task.phaseLines?.[line];
  if (pl?.holdUntil?.when !== "onOrder" || phaseLineReleased(state, line)) return undefined;
  const e: PhaseLineEvent = { what: "released", line, name: pl.name, turn: game.turn, phase: game.phase, why: "onOrder" };
  state.phaseLineEvents.push(e);
  return e;
}

/** The phase lines that wait for the commander's word, and whether the main body has halted at each yet (decision 134, step 4). */
export function phaseLinesOnOrder(task: DrillTask, state: DrillState): { line: number; name: string; halted: boolean }[] {
  return (task.phaseLines ?? []).flatMap((pl, line) =>
    pl.holdUntil?.when === "onOrder" && !phaseLineReleased(state, line)
      ? [{ line, name: pl.name, halted: state.phaseLineEvents.some((e) => e.what === "halted" && e.line === line) }]
      : [],
  );
}

/** Every move of the side's forces held short of the limit of advance (decision 130), or of another line; the forces it held. */
function holdShortOfLimit(game: Game, forces: readonly Unit[], loa: LimitOfAdvance): Set<string> {
  const held = new Set<string>();
  for (const u of forces) {
    const order = game.standingOrderFor(u.id);
    if (!order?.destination || pastLimit(loa, order.destination) + LOA_SHORT_M <= 0) continue;
    const to = shortOfLimit(loa, u.position, order.destination);
    const { destination: _was, ...rest } = order;
    // Refused (out of command, decision 6): it keeps the order it has, and may go on past the line — it never got the word.
    if (game.setStandingOrder(u.id, distance(to, u.position) < 2 ? rest : { ...rest, destination: to })) held.add(u.id);
  }
  return held;
}

/** A platoon the boundary held back asks the commander to redraw it (decision 132). */
export interface BoundaryRequest {
  platoon: string;
  /** Where the drill wanted to go, across the line. */
  wanted: Point;
  turn: number;
}

/** A request answered: refused, or granted with the line moved from `from` to `to` (`shiftWestM`). */
export interface BoundaryAnswer {
  platoon: string;
  turn: number;
  granted: boolean;
  /** Granted, but the neighbours' lane let the line go only part of the way. */
  partly?: boolean;
  /** Could not be granted: the neighbours stand where the line would have to go. */
  blocked?: boolean;
  from: number;
  to: number;
  /** The boundary is one drawn on the battle chart (decision 134): its move has no compass side. */
  drawn?: boolean;
  /** Granted by the player redrawing the line (decision 134, step 3), not by the game's sideways move: `from` is how far it had been moved, `to` 0. */
  redrawn?: boolean;
  /** Redrawn, but the place asked for is still across the new line: the platoon waits as after a refusal. */
  short?: boolean;
}

/**
 * A boundary the player redrew in the battle (decision 134, step 3; the
 * author, 2026-12-09): in answer to `platoon`'s request, or unasked. The line
 * is read from its end nearer the start line, and `left` and `right` are the
 * platoons given its sides as it is read so.
 */
export interface BoundaryRedrawn {
  turn: number;
  line: Point[];
  left: string[];
  right: string[];
  /** The platoon whose request it answered; absent when the player redrew it unasked. */
  platoon?: string;
}

/** The boundary as it ran from `turn` on, as a line with its sides (`boundaryAsDrawn`); `redrawn` once the player has redrawn it. */
export interface BoundaryOnTurn {
  turn: number;
  line: Point[];
  left: string[];
  right: string[];
  redrawn: boolean;
}

const copyRedrawn = (r: BoundaryRedrawn): BoundaryRedrawn => ({
  turn: r.turn,
  line: r.line.map((p) => ({ x: p.x, y: p.y })),
  left: [...r.left],
  right: [...r.right],
  ...(r.platoon !== undefined ? { platoon: r.platoon } : {}),
});

/** A refused platoon asks again no sooner than this many turns after (the author, decision 132). */
export const BOUNDARY_ASK_AGAIN_TURNS = 5;
/** A force held at the boundary stops this far inside its lane (ours). */
const LANE_INSIDE_M = 5;
/** A redrawn line leaves the place asked for, and every force of the other lane, this far inside their lanes (ours). */
export const BOUNDARY_REDRAW_MARGIN_M = 25;

/** The force's lane, when the boundary holds it now: its platoon has one, it is short of the end, and it is not a scout before H-hour. */
function laneHolding(task: DrillTask, u: Unit): SectorHalf | undefined {
  const b = task.attacking ? task.boundary : undefined;
  const lane = b?.byPlatoon[platoonKey(u.id)];
  if (!b || !lane || u.kind === "command") return undefined;
  // Scouts go to the posts the order gave them until the company goes (the author, decision 132).
  if (task.company?.hold && task.company.scouts.has(u.id)) return undefined;
  return laneOf(b, u.position) === undefined ? undefined : lane;
}

/**
 * Every move of a laned force kept in its lane (decision 132): a destination
 * across the line is brought back to just inside it, and a force that was in
 * its lane and wanted across asks the commander to redraw the line - once,
 * and again no sooner than {@link BOUNDARY_ASK_AGAIN_TURNS} after a refusal.
 * A force standing out of its lane (where the start line put it) is only
 * brought in.
 */
function holdInLane(game: Game, forces: readonly Unit[], task: DrillTask, state: DrillState): void {
  const b = task.boundary!;
  pruneBoundaryRequests(game, task, state);
  for (const u of forces) {
    // Its lane by its platoon, wherever it stands: a force past the end coming back short of it is held too.
    const lane = b.byPlatoon[platoonKey(u.id)];
    if (!lane || !inPlay(u) || (task.company?.hold && task.company.scouts.has(u.id))) continue;
    const order = game.standingOrderFor(u.id);
    const to = order?.destination;
    if (!order || !to) continue;
    const there = laneOf(b, to);
    if (there === undefined || there === lane) continue;
    const sign = lane === "west" ? 1 : -1;
    const over = sign * LANE_INSIDE_M - westOfBoundary(b, to);
    const west = westAt(b, to);
    const held = { x: to.x + west.x * over, y: to.y + west.y * over };
    const { destination: _was, ...rest } = order;
    // Refused (out of command, decision 6): it keeps the order it has and may cross — it never got the word, and asks nothing.
    if (!game.setStandingOrder(u.id, distance(held, u.position) < 2 ? rest : { ...rest, destination: held })) continue;
    const platoon = platoonKey(u.id);
    const refused = state.boundaryRefused.get(platoon);
    // A request only from a force in its lane, short of the end, that wanted well across: not one being brought in, nor a few metres on the line.
    const wasIn = laneOf(b, u.position) !== undefined && sign * westOfBoundary(b, u.position) >= 0;
    const wellAcross = -sign * westOfBoundary(b, to) >= LANE_INSIDE_M;
    if (wasIn && wellAcross && !state.boundaryRequests.has(platoon) && (refused === undefined || game.turn - refused >= BOUNDARY_ASK_AGAIN_TURNS))
      state.boundaryRequests.set(platoon, { platoon, wanted: { ...to }, turn: game.turn });
  }
}

/**
 * Requests nobody needs answered any more, dropped with no refusal against
 * them: the platoon has nobody left in play, or what it asked for is in its
 * lane now (another's grant moved the line), or past the end.
 */
export function pruneBoundaryRequests(game: Game, task: DrillTask, state: DrillState): void {
  const b = task.boundary;
  if (!b) return;
  for (const [platoon, r] of [...state.boundaryRequests]) {
    const lane = b.byPlatoon[platoon];
    const there = laneOf(b, r.wanted);
    const anyone = game.units.some((u) => u.side === task.side && u.kind !== "command" && inPlay(u) && platoonKey(u.id) === platoon);
    if (!lane || !anyone || there === undefined || there === lane) state.boundaryRequests.delete(platoon);
  }
}

/**
 * Where granting `platoon`'s request would move the line (`shiftWestM`): the
 * place it asked for {@link BOUNDARY_REDRAW_MARGIN_M} inside its lane, but no
 * further than leaves every force of the other lane as far inside its own.
 * Undefined when the line cannot move toward it at all.
 */
export function boundaryRedraw(game: Game, task: DrillTask, state: DrillState, platoon: string): { to: number; partly: boolean } | undefined {
  const b = task.boundary;
  const req = state.boundaryRequests.get(platoon);
  const lane = b?.byPlatoon[platoon];
  if (!b || !req || !lane) return undefined;
  const sign = lane === "west" ? 1 : -1;
  const raw = (p: Point) => westOfDrawn(b, p);
  // Granted in full: the place asked for this far inside the lane.
  const full = raw(req.wanted) - sign * BOUNDARY_REDRAW_MARGIN_M;
  const others = game.units.filter((u) => {
    const theirs = b.byPlatoon[platoonKey(u.id)];
    return u.side === task.side && u.kind !== "command" && inPlay(u) && theirs !== undefined && theirs !== lane && laneOf(b, u.position) !== undefined;
  });
  // The other lane's forces keep the margin: the line goes no nearer them.
  const cap = others.length
    ? sign > 0
      ? Math.max(...others.map((u) => raw(u.position))) + BOUNDARY_REDRAW_MARGIN_M
      : Math.min(...others.map((u) => raw(u.position))) - BOUNDARY_REDRAW_MARGIN_M
    : sign > 0
      ? -Infinity
      : Infinity;
  const to = sign > 0 ? Math.max(full, cap) : Math.min(full, cap);
  const gains = sign > 0 ? to < b.shiftWestM : to > b.shiftWestM;
  return gains ? { to, partly: to !== full } : undefined;
}

/**
 * The commander's answer to `platoon`'s request (decision 132): granted, the
 * line is redrawn as {@link boundaryRedraw} says (for the platoon and the
 * neighbours across it); refused, or not grantable, it stays and the platoon
 * waits {@link BOUNDARY_ASK_AGAIN_TURNS} turns before asking again.
 */
export function answerBoundaryRequest(game: Game, task: DrillTask, state: DrillState, platoon: string, grant: boolean): BoundaryAnswer | undefined {
  const b = task.boundary;
  if (!b || !state.boundaryRequests.has(platoon)) return undefined;
  const redraw = grant ? boundaryRedraw(game, task, state, platoon) : undefined;
  const answer: BoundaryAnswer = redraw
    ? { platoon, turn: game.turn, granted: true, ...(redraw.partly ? { partly: true } : {}), from: b.shiftWestM, to: redraw.to, ...(b.line ? { drawn: true } : {}) }
    : { platoon, turn: game.turn, granted: false, ...(grant ? { blocked: true } : {}), from: b.shiftWestM, to: b.shiftWestM };
  const asked = state.boundaryRequests.get(platoon)!.turn;
  state.boundaryRequests.delete(platoon);
  if (redraw) b.shiftWestM = redraw.to;
  // The wait counts from the turn it asked, whenever it is answered (the app and the runner both answer as the next turn opens).
  else state.boundaryRefused.set(platoon, asked);
  state.boundaryAnswers.push(answer);
  return answer;
}

/**
 * The boundary as it now runs, as a line to redraw (decision 134, step 3):
 * every bend, moved as granted requests have moved it, read from its end
 * nearer the start line, and the platoons on each side of it so read. The
 * form's straight line is its two ends, its west lane whichever side of it
 * that is. Redrawn unchanged, it is the same boundary.
 */
export function boundaryAsDrawn(b: Boundary): { line: Point[]; left: string[]; right: string[] } {
  const line = boundaryPath(b).map((p) => ({ x: p.x, y: p.y }));
  const of = (h: SectorHalf) => Object.keys(b.byPlatoon).filter((k) => b.byPlatoon[k] === h);
  // A drawn line's west lane is its left as read (`boundaryAlong`); the form's is the lesser x, its left or its right.
  const leftIsWest = b.line ? true : (() => {
    const n = against(line, line[0]!).normal;
    return n.x * b.west.x + n.y * b.west.y > 0;
  })();
  return leftIsWest ? { line, left: of("west"), right: of("east") } : { line, left: of("east"), right: of("west") };
}

/** The boundary a redraw put in force, as the drill reads a drawn one: read from `from`, the start line. */
export function boundaryOfRedrawn(r: BoundaryRedrawn, from: Point): Boundary {
  return boundaryAlong(r.line, { left: r.left, right: r.right }, from);
}

/**
 * The player redraws the boundary (decision 134, step 3; the author,
 * 2026-12-09): in answer to `platoon`'s request, or unasked at a pause. Any
 * line is taken (the author: "any line"), and so are the sides given on it; a
 * force left on the other side of it is brought back into its own lane as it
 * next moves, as a force out of its lane always is. The request it answers is
 * granted; if the place asked for is still across, the platoon asks again no
 * sooner than {@link BOUNDARY_ASK_AGAIN_TURNS} after it asked (ours), as after
 * a refusal. Requests the new line has answered are dropped.
 */
export function redrawBoundary(
  game: Game,
  task: DrillTask,
  state: DrillState,
  drawn: { line: readonly Point[]; left: readonly string[]; right: readonly string[] },
  from: Point,
  platoon?: string,
): BoundaryAnswer | undefined {
  const was = task.boundary;
  // A line is a metre long or more (the author: "any line"); one with no length is no boundary, and nothing changes.
  if (!was || drawn.line.length < 2 || !hasLength(drawn.line)) return undefined;
  const now = boundaryAlong(drawn.line, { left: drawn.left, right: drawn.right }, from);
  // Kept as it is read — from its end nearer the start line — so a save rebuilds the same boundary.
  const left = Object.keys(now.byPlatoon).filter((k) => now.byPlatoon[k] === "west");
  const right = Object.keys(now.byPlatoon).filter((k) => now.byPlatoon[k] === "east");
  const req = platoon !== undefined ? state.boundaryRequests.get(platoon) : undefined;
  state.boundaryRedraws.push({ turn: game.turn, line: now.line!.map((p) => ({ x: p.x, y: p.y })), left, right, ...(req ? { platoon: req.platoon } : {}) });
  task.boundary = now;
  let answer: BoundaryAnswer | undefined;
  if (req) {
    state.boundaryRequests.delete(req.platoon);
    const lane = now.byPlatoon[req.platoon];
    const there = laneOf(now, req.wanted);
    // Redrawn, and still not where it asked to go: it waits as after a refusal before asking again, and the answer says so.
    const short = !!lane && there !== undefined && there !== lane;
    answer = { platoon: req.platoon, turn: game.turn, granted: true, from: was.shiftWestM, to: 0, drawn: true, redrawn: true, ...(short ? { short } : {}) };
    state.boundaryAnswers.push(answer);
    if (short) state.boundaryRefused.set(req.platoon, req.turn);
  }
  pruneBoundaryRequests(game, task, state);
  return answer;
}

/** A friend of the firer's within this of an enemy across the boundary, or of the line of fire to it, withholds the shot (the author, decision 132). */
export const ACROSS_SAFE = { targetM: 50, lineM: 10, clearOfFirerM: 10 } as const;

/** Whether `u` may fire at `e` across the boundary: no friend within 50 m of it, nor within 10 m of the line of fire short of it (A-16). */
function safeAcross(game: Game, u: Unit, e: Unit): boolean {
  const dx = e.position.x - u.position.x;
  const dy = e.position.y - u.position.y;
  const len = Math.hypot(dx, dy) || 1;
  for (const f of game.units) {
    if (f.side !== u.side || f.id === u.id || !inPlay(f)) continue;
    if (distance(f.position, e.position) <= ACROSS_SAFE.targetM) return false;
    const t = ((f.position.x - u.position.x) * dx + (f.position.y - u.position.y) * dy) / len;
    if (t <= ACROSS_SAFE.clearOfFirerM || t >= len) continue;
    const off = Math.abs((f.position.x - u.position.x) * dy - (f.position.y - u.position.y) * dx) / len;
    if (off <= ACROSS_SAFE.lineM) return false;
  }
  return true;
}

/** Whether a point is across the boundary from a force in `lane`: in the other lane, short of the end. */
function acrossFrom(task: DrillTask, lane: SectorHalf | undefined, p: Point): boolean {
  if (!lane || !task.boundary) return false;
  const there = laneOf(task.boundary, p);
  return there !== undefined && there !== lane;
}

function axisOf(u: Unit, task: DrillTask): number {
  return bearingDegrees(u.position, task.objective);
}

function readyShare(u: Unit, state: DrillState): number {
  const start = state.startingStrength(u);
  if (start === 0) return 1;
  const ready = (u.soldiers ?? []).filter((s) => !s.neutralized && s.morale?.state !== "broken").length;
  return ready / start;
}

/** A squad still holds its post while it is in the fight and within this of it (ours). */
export const HOLDS_POST_M = 25;

/**
 * The enemies seen this turn or last: a mark older than that is drawn as
 * stale (decision 57) and may be where the enemy no longer is, so a
 * counterattack neither starts nor aims on one. Without the knowledge model
 * every enemy in the side's picture is in sight.
 */
function freshEnemies(game: Game, side: Side, enemies: Unit[]): Unit[] {
  if (!game.trackIntel) return enemies;
  const fresh = new Set(game.contactsFor(side).filter((c) => c.lastSeenTurn >= game.turn - 1).map((c) => c.unitId));
  return enemies.filter((e) => fresh.has(e.id));
}

/**
 * The front door of the house where `foe` is clearing `side`'s men out
 * (decision 104): where the counterattack goes in. The defender knows his
 * own house and that it is being fought for.
 */
function counterDoor(game: Game, side: Side, foe: Unit): Point | undefined {
  if (!game.counterattackInside) return undefined;
  const e = game.interior.engagementOf(foe.id);
  if (!e || e.attackerSide === side) return undefined;
  const building = game.terrain.objects.find((o) => o.id === e.buildingId);
  return building ? game.interior.frontDoor(game, building) : undefined;
}

/** The enemy known nearest `post`, if one is within `within` metres of it. */
function enemyOn(post: Point, enemies: Unit[], within: number): Unit | undefined {
  let best: Unit | undefined;
  for (const e of enemies) {
    const d = distance(e.position, post);
    if (d <= within && (!best || d < distance(best.position, post))) best = e;
  }
  return best;
}

/** The ids of `side`'s reinforcements (decision 122), arrived or not. */
function reinforcementIds(game: Game, side: Side): Set<string> {
  return new Set(game.reinforcements.filter((r) => r.side === side).flatMap((r) => r.units.map((u) => u.id)));
}

/** A defender's reserves: its scenario's, and its reinforcements, which join as reserves (decision 122). */
function reservesOf(game: Game, task: DrillTask): Set<string> {
  return new Set([...(task.reserves ?? []), ...reinforcementIds(game, task.side)]);
}

/** How far behind its posts a reinforcement waits when the side has no reserve of its own to wait with (decision 122, ⚠️ ours). */
export const REINFORCEMENT_BEHIND_M = 100;

/**
 * Where an arrived reinforcement waits (decision 122): with the side's own
 * reserve if it has one in play, else {@link REINFORCEMENT_BEHIND_M} behind
 * the middle of its posts, away from where the attack came from; on the map.
 */
function reinforcementPost(game: Game, task: DrillTask, state: DrillState, arrivals: ReadonlySet<string>): Point | undefined {
  // The side's own reserve still waiting: not one already gone in after a lost post.
  const own = game.units.filter((u) => u.side === task.side && (task.reserves?.has(u.id) ?? false) && !arrivals.has(u.id) && inPlay(u) && !state.counterattacking.has(u.id));
  if (own.length) return { x: own.reduce((t, u) => t + u.position.x, 0) / own.length, y: own.reduce((t, u) => t + u.position.y, 0) / own.length };
  const posts = [...state.posts.values()];
  if (!posts.length) return undefined;
  const c = { x: posts.reduce((t, p) => t + p.x, 0) / posts.length, y: posts.reduce((t, p) => t + p.y, 0) / posts.length };
  const back = awayFrom(c, task.objective, REINFORCEMENT_BEHIND_M);
  const e = task.extent;
  return e ? { x: Math.min(Math.max(back.x, 0), e.width), y: Math.min(Math.max(back.y, 0), e.height) } : back;
}

/**
 * Commit a defender's reserves (rules decision 60): each reserve not yet
 * committed goes for the nearest forward position of its own platoon that is
 * lost — its squad out of the fight or gone from it, or its house being
 * cleared round it (decision 104), and an enemy known on it. Once committed
 * it stays committed; its assault on an enemy fighting inside goes in.
 */
function commitReserves(game: Game, task: DrillTask, drill: SquadDrill, state: DrillState, forces: Unit[], enemies: Unit[]): void {
  const counter = drill.counterattack;
  const reserves = reservesOf(game, task);
  const arrivals = reinforcementIds(game, task.side);
  if (!counter || !reserves.size) return;
  const lost = [...state.posts].filter(([id, post]) => {
    // A squad that went to its alternate position left its post on purpose.
    if (state.displaced.has(id)) return false;
    const holder = game.getUnit(id);
    // A squad whose house is being cleared round it is losing its post (decision 104): the reserve goes in, before it is cleared.
    const fight = game.counterattackInside ? game.interior.engagementOf(id) : undefined;
    const beingCleared = fight !== undefined && fight.attackerSide !== holder.side;
    const holds = inPlay(holder) && distance(holder.position, post) <= HOLDS_POST_M && !beingCleared;
    return !holds && enemyOn(post, enemies, counter.lostWithin) !== undefined;
  });
  if (lost.length === 0) return;
  for (const r of forces) {
    if (!reserves.has(r.id) || !inPlay(r) || state.counterattacking.has(r.id)) continue;
    // A reinforcement belongs to no platoon: it answers any lost post (decision 122).
    const mine = lost
      .filter(([id]) => arrivals.has(r.id) || platoonKey(id) === platoonKey(r.id))
      .sort(([, a], [, b]) => distance(r.position, a) - distance(r.position, b));
    if (mine[0]) state.counterattacking.set(r.id, { ...mine[0][1] });
  }
}

/**
 * How near a defending force lets the enemy come before it fires: the
 * drill's `openFireRange`; a machine gun's own trigger line at its reach
 * (drill audit, D1: "separate trigger lines for each weapon or type of
 * weapon system", ATP 3-21.8 (2024), para 5-208; decision 90); and, its
 * platoon's fire opened (`massedOpening`), the drill's attack range.
 */
function triggerLine(u: Unit, drill: SquadDrill, opened: ReadonlySet<string> | undefined, task: DrillTask): number {
  const open = opened?.has(platoonKey(u.id)) ?? false;
  // The defence's order holds every weapon to the drill's range until its engagement opens the fire (`DrillTask.engagementArea`).
  if (engagedByOrder(task)) {
    if (!open) return drill.openFireRange;
    const rifles = Math.max(drill.openFireRange, drill.attackFireRange);
    return u.mediumMg && drill.machineGuns ? Math.max(rifles, drill.machineGuns.range) : rifles;
  }
  const rifles = drill.massedOpening && open ? Math.max(drill.openFireRange, drill.attackFireRange) : drill.openFireRange;
  return u.mediumMg && drill.machineGuns ? Math.max(rifles, drill.machineGuns.range) : rifles;
}

/** Whether a defender's fire is opened by its order's engagement area or trigger line. */
function engagedByOrder(task: DrillTask): boolean {
  return !task.attacking && (task.engagementArea !== undefined || task.openFireLine !== undefined);
}

/**
 * The defence's order springs its engagement (`DrillTask.engagementArea`):
 * an enemy the side has seen this turn or last inside the area, or across
 * the line, opens every platoon's fire. Once open it stays open.
 */
function openOnEngagement(game: Game, task: DrillTask, state: DrillState, report?: DrillReport): void {
  if (!engagedByOrder(task)) return;
  const forces = game.units.filter((u) => u.side === task.side && u.kind !== "command");
  if (forces.every((u) => state.opened.has(platoonKey(u.id)))) return;
  const fresh = freshEnemies(game, task.side, knownEnemies(game, task.side));
  const inArea = task.engagementArea ? fresh.some((e) => pointInPolygon(e.position, task.engagementArea!)) : false;
  const across = !inArea && task.openFireLine ? fresh.some((e) => pastLimit(task.openFireLine!, e.position) > 0) : false;
  if (!inArea && !across) return;
  for (const u of forces) state.opened.add(platoonKey(u.id));
  report?.fireOpened?.(inArea ? "engagementArea" : "triggerLine");
}

/**
 * The movement phase: each force's order for the turn, carried out; then the
 * command groups take their place behind their forces.
 */
export function drillMovement(game: Game, task: DrillTask, drill: SquadDrill, state: DrillState, report?: DrillReport): void {
  const { side } = task;
  openOnEngagement(game, task, state, report);
  const enemies = knownEnemies(game, side);
  const inContact = enemies.length > 0;
  const forces = game.units.filter((u) => u.side === side && u.kind !== "command");
  // The company's orders (company.ts): its scouts out ahead, the rest held or let go.
  const company = task.attacking ? task.company : undefined;
  const scouts = company?.scouts ?? new Map<string, Point | null>();
  const waiting = company?.hold ?? false;
  const reserves = task.attacking ? new Set<string>() : reservesOf(game, task);
  const arrivals = task.attacking ? new Set<string>() : reinforcementIds(game, side);
  if (!task.attacking) {
    for (const u of forces) {
      if (u.kind === "infantry" && !reserves.has(u.id) && !state.posts.has(u.id)) state.posts.set(u.id, { ...u.position });
    }
    // A reinforcement just arrived: where it waits, chosen once (decision 122) — its forces
    // side by side, 15 m apart across the line of the attack, not on one spot.
    const come = forces.filter((u) => arrivals.has(u.id) && !state.reinforcementPosts.has(u.id));
    const at = come.length ? reinforcementPost(game, task, state, arrivals) : undefined;
    if (at) {
      const d = distance(at, task.objective) || 1;
      const px = -(task.objective.y - at.y) / d, py = (task.objective.x - at.x) / d;
      come.forEach((u, k) => {
        const off = (k - (come.length - 1) / 2) * 15;
        state.reinforcementPosts.set(u.id, { x: at.x + px * off, y: at.y + py * off });
      });
    }
    commitReserves(game, task, drill, state, forces, freshEnemies(game, side, enemies));
  }
  // The commander's disengagement criteria (decision 107): those breaking contact move by the drill's bounds.
  const breakingNow = breakContact(game, task, state, forces, enemies);
  const byAxis = new AxisEnemies(task, drill, state, enemies);
  // An enemy a force may close with, as the fire phase's assault may (`mayAssault`): not past the limit of advance, not across
  // the boundary, not over a phase line it is halted at. Judged as the phase begins, as the halts are.
  const heldLines = task.attacking ? phaseLineHalts(game, task, state).holding : [];
  const heldBody = new Set(heldLines.length ? phaseLineForces(game, task).map((u) => u.id) : []);
  const mayCloseWith = (u: Unit, e: Unit): boolean =>
    !(task.attacking && task.limitOfAdvance && pastLimit(task.limitOfAdvance, e.position) > 0) &&
    !acrossFrom(task, laneHolding(task, u), e.position) &&
    !(heldBody.has(u.id) && heldLines.some((pl) => pastLimit(pl.limit, u.position) <= 0 && pastLimit(pl.limit, e.position) > 0));

  // Battle Drill 2A: a squad that has come into contact divides into two
  // fire teams, the part in contact holding as the support-by-fire team
  // and the part that is not going on as the assault team. Done before
  // the orders are executed, so the new team is on the map from this turn
  // — it cannot move until the next one anyway, because it inherits its
  // parent's spent movement.
  if (drill.fireTeams && task.attacking) {
    for (const u of forces) {
      if (u.kind !== "infantry" || u.echelon !== "squad" || !inPlay(u)) continue;
      if (state.divided.has(u.id) || scouts.has(u.id)) continue;
      // A breach squad stays whole while it has a breach to make — a house given it, a charge in
      // hand, or a charge and a house its side knows to breach: none of it clears (the author,
      // 2026-11-19). With none — open ground, its charges spent — it fights as any squad.
      if (
        u.breachElement &&
        (u.layingCharge ||
          state.breachJobs.has(u.id) ||
          (drill.breach && (u.breachingCharges ?? 0) > 0 && enemies.some((e) => !byAxis.goesBy(u, e.id) && breachableHouse(game, state, side, e) !== undefined)))
      )
        continue;
      // Battle Drill 2A is the squad *assault*: a squad on support, security
      // or in reserve fires or waits whole.
      const k = platoonIn(company, u.id);
      if (company && ((k && company.platoonTasks?.get(k)) ?? "assault") !== "assault") continue;
      const men = (u.soldiers ?? []).filter((m) => !m.neutralized);
      if (men.length < drill.fireTeams.minMen) continue;
      // Nor for an enemy it goes by on its axis of advance: there is no assault on him to divide for (decision 134, step 4).
      const near = enemies.some((e) => distance(u.position, e.position) <= drill.fireTeams!.splitAt && !byAxis.goesBy(u, e.id));
      if (!near) continue;
      // The second half goes forward; which half is a leader's choice the
      // drill does not standardise, so it is taken in order and stays
      // deterministic.
      const going = men.slice(Math.ceil(men.length / 2)).map((m) => m.id);
      if (!going.length) continue;
      try {
        game.detachTeam(u.id, going);
        state.divided.add(u.id);
        // A squad of a platoon with a point of departure that divides in contact has left the point behind: neither half goes back to it.
        const own = task.company ? platoonIn(task.company, u.id) : undefined;
        if (own && task.pointsOfDeparture?.[own]) state.passedDeparture.add(u.id);
        // The force already in contact is the one that stays and shoots.
        state.baseOfFire.add(u.id);
      } catch {
        // A force that cannot divide (its nerve gone, the wrong phase)
        // simply fights on whole.
      }
    }
  }
  // How near each assaulting platoon's leading squad is to the enemy it knows of, for the platoons to arrive together.
  const leads = new Map<string, number>();
  if (company && company.arriveTogether !== false && enemies.length) {
    for (const u of forces) {
      const k = platoonIn(company, u.id);
      if (!k || !inPlay(u) || scouts.has(u.id) || (company.platoonTasks?.get(k) ?? "assault") !== "assault") continue;
      // One that goes by every enemy known is not on its way to any, near or far: nobody waits for it.
      const ahead = enemies.filter((e) => !byAxis.goesBy(u, e.id));
      if (!ahead.length) continue;
      const d = Math.min(...ahead.map((e) => distance(u.position, e.position)));
      leads.set(k, Math.min(leads.get(k) ?? Infinity, d));
    }
  }
  const follows = followers(game, task, drill, byAxis, state);
  // The breach squads' work, before the rest (`breach`): theirs is not the drill's march.
  const breaching = drill.breach && task.attacking && !waiting ? breachMoves(game, task, drill.breach, state, forces, enemies, scouts, byAxis) : new Set<string>();
  forces.forEach((u, i) => {
    if (!inPlay(u)) return;
    if (breakingNow.has(u.id)) return; // its order is Break Contact's (decision 107)
    if (breaching.has(u.id)) return;
    state.startingStrength(u);
    const stay = () => holdOn(game, u.id);

    // The next squad behind one clearing a house (decision 100): up to cover
    // near the door, and, when it goes in, no nearer than within reach.
    const follow = follows.get(u.id);
    if (follow) {
      // Going in, it must be within reach of both, wherever it stopped; waiting, near its point will do.
      const inReach = distance(u.position, follow.door) <= ASSAULT_RANGE_M && distance(u.position, game.getUnit(follow.defenderId).position) <= ASSAULT_RANGE_M;
      const there = follow.goIn ? inReach : distance(u.position, follow.wait) <= 3;
      if (there) stay();
      else game.setStandingOrder(u.id, { gait: "normal", destination: { ...follow.wait } });
      return;
    }
    const nearestKnown = pickTarget(u, enemies, axisOf(u, task), drill, Infinity);
    // An enemy a force on an axis of advance goes by neither draws it nor stops it (decision 134, step 4).
    const axes = axesNow(task, state, u);
    const nearest = axes.length ? pickTarget(u, enemies.filter((e) => !byAxis.goesBy(u, e.id, axes[0])), axisOf(u, task), drill, Infinity) : nearestKnown;
    // On an axis, the nearest enemy close enough to leave it for: chosen once, so that the holds and stops below judge the one it
    // would march at, not another the drill would aim at from here.
    const closeFoe = axes.length
      ? enemies.filter((e) => byAxis.closesOn(u, e, axes[0]) && mayCloseWith(u, e)).sort((a, b) => distance(u.position, a.position) - distance(u.position, b.position))[0]
      : undefined;
    const nearerOf = (a: Unit | undefined, b: Unit | undefined) => (a && b ? (distance(u.position, a.position) <= distance(u.position, b.position) ? a : b) : (a ?? b));

    // Break contact: fall back before the force breaks, not after — once.
    if (state.fellBack.has(u.id)) {
      if (game.standingOrderFor(u.id)?.withdraw !== true) game.setStandingOrder(u.id, { gait: "normal" });
      return;
    }
    if (drill.breakContact && nearestKnown && readyShare(u, state) < drill.breakContact.readyShareBelow) {
      const away = awayFrom(u.position, nearestKnown.position, drill.breakContact.fallBack);
      if (game.setStandingOrder(u.id, { gait: "run", destination: away, withdraw: true })) state.fellBack.add(u.id);
      return;
    }
    const retaking = task.attacking ? undefined : state.counterattacking.get(u.id);
    // An arrived reinforcement goes up to where it waits as a reserve, its fire held (decision 122).
    // Not once it has left for its alternate position (decision 121): that order stands.
    const waitAt = task.attacking || retaking || state.displaced.has(u.id) ? undefined : state.reinforcementPosts.get(u.id);
    if (waitAt && distance(u.position, waitAt) > 10) {
      game.setStandingOrder(u.id, { gait: "normal", destination: { ...waitAt }, holdFire: true, engagementRange: triggerLine(u, drill, state.opened, task) });
      return;
    }
    if (retaking && drill.counterattack) {
      // The counterattack (decision 60): at the enemy on the lost position,
      // then onto the position itself; there it holds by the drill below.
      const foe = enemyOn(retaking, freshEnemies(game, side, enemies), drill.counterattack.lostWithin);
      // An enemy clearing the house is gone in after at its door (decision 104), wherever its mark is drawn.
      const door = foe ? counterDoor(game, side, foe) : undefined;
      if (door) {
        game.setStandingOrder(u.id, distance(u.position, door) <= ASSAULT_RANGE_M - 4 ? { gait: "normal" } : { gait: drill.counterattack.gait, destination: { ...door } });
        return;
      }
      // By a flank first (`counterattack.flank`), unless he is already in reach. Chosen once and
      // held to — whether the enemy on the post is in sight or not — until it is reached.
      const close = foe !== undefined && distance(u.position, foe.position) <= drill.assault.range + 5;
      if (drill.counterattack.flank && !close && !state.flanked.has(u.id)) {
        if (!state.flankVia.has(u.id) && foe) {
          const via = flankOf(game, u.position, retaking, task.objective, drill.counterattack.flank, task.extent);
          if (via) state.flankVia.set(u.id, via);
          else state.flanked.add(u.id);
        }
        const via = state.flankVia.get(u.id);
        if (via && distance(u.position, via) > 15) {
          game.setStandingOrder(u.id, { gait: drill.counterattack.gait, destination: { ...via } });
          return;
        }
        if (via) state.flanked.add(u.id);
      }
      if (close) state.flanked.add(u.id);
      if (state.flanked.has(u.id)) state.flankVia.delete(u.id); // reached: nothing left to keep
      if (foe) {
        game.setStandingOrder(
          u.id,
          distance(u.position, foe.position) <= drill.assault.range + 5
            ? { gait: "normal" } // close enough: hold, and assault in the fire phase
            : { gait: drill.counterattack.gait, destination: { ...foe.position } },
        );
        return;
      }
      if (distance(u.position, retaking) > 5) {
        game.setStandingOrder(u.id, { gait: drill.counterattack.gait, destination: { ...retaking } });
        return;
      }
    }
    if (
      !task.attacking &&
      drill.displace &&
      !state.displaced.has(u.id) &&
      (drill.displace.untenable
        ? // Untenable (decision 121): shelled this turn or last — under shellfire, not once long ago —
          // pinned, and an enemy seen this turn or last within reach, whatever its bearing.
          game.fireReceived(u.id, game.turn - 1).some((f) => f.kind === "indirect") &&
          suppressionLevel(u) === "pinned" &&
          enemyOn(u.position, freshEnemies(game, side, enemies), drill.displace.untenable.enemyWithin) !== undefined
        : u.downUnderShelling && !(nearest && distance(u.position, nearest.position) <= drill.displace.contactWithin)) &&
      !(drill.displace.alternateOnly && (!game.alternatePositionFor(u.id) || (game.closedTerrain && game.interior.buildingAt(game.terrain, u.position) !== undefined)))
    ) {
      // A withdrawal, so a pinned force may still go; its fire discipline
      // goes with it.
      // To the alternate position prepared for it, if there is one (rules
      // decision 38); otherwise straight back, into whatever the ground gives.
      const rear = game.alternatePositionFor(u.id)?.at ?? awayFrom(u.position, task.objective, drill.displace.metres);
      const order = { gait: "run" as const, destination: rear, withdraw: true, holdFire: true, engagementRange: triggerLine(u, drill, state.opened, task) };
      if (game.setStandingOrder(u.id, order)) state.displaced.add(u.id);
      return;
    }
    if (!task.attacking && state.displaced.has(u.id)) {
      // Still on its way to the new position: let it get there.
      const going = game.standingOrderFor(u.id);
      if (going?.withdraw && going.destination && distance(u.position, going.destination) > 1) return;
    }
    if (!task.attacking) {
      // Fire discipline as an order, so covering fire keeps it too: the engine
      // holds a force's fire — covering or not — until the enemy is inside
      // the line (rules decision 6's hold-fire order).
      const held = game.standingOrderFor(u.id);
      const line = triggerLine(u, drill, state.opened, task);
      if (held?.holdFire !== true || held.engagementRange !== line || held.withdraw) {
        game.setStandingOrder(u.id, { gait: "normal", holdFire: true, engagementRange: line });
      }
      return;
    }

    if (scouts.has(u.id)) {
      // Out ahead: bound and look — to its observation point if it was given
      // one — until the company says lie up, then go to ground and watch.
      let goal = task.objective;
      const post = scouts.get(u.id);
      let onPost = !post;
      if (post) {
        if (!state.arrivedOn.has(u.id) && distance(u.position, post) <= 10) state.arrivedOn.set(u.id, game.turn);
        // At its point with the enemy in sight, it stays: the give-up clock
        // runs only while it sees nothing.
        if (state.arrivedOn.has(u.id) && company!.scoutsLieUp) state.arrivedOn.set(u.id, game.turn);
        const since = state.arrivedOn.get(u.id);
        onPost = since !== undefined;
        if (since === undefined) goal = post;
        else if (company!.scoutsStay || game.turn - since < SCOUT_GIVE_UP_TURNS) goal = u.position; // lie up and watch
      }
      const watched = state.watched.get(u.id) ?? 0;
      // A scout still on its way to its point goes on when the company has
      // the enemy in sight — somebody else found it — and lies up when the
      // company goes in. One at its point, or sent straight, lies up.
      const lieUp = company!.scoutsLieUp && (onPost || !company!.hold);
      const halt =
        lieUp ||
        watched < (drill.scouting?.watchTurns ?? 0) ||
        distance(u.position, goal) < 1;
      const ordered = game.setStandingOrder(
        u.id,
        halt
          ? { gait: "normal", holdFire: true }
          : { gait: "normal", destination: toward(u.position, goal, 50), holdFire: true },
      );
      // A bound counts only if the order got through: out of the every-turn
      // band of command (rules decision 6) a refused bound is not a bound, and
      // counting it locks bound-and-observe out of step with the order cycle.
      state.watched.set(u.id, halt || !ordered ? watched + 1 : 0);
      return;
    }
    if (waiting) {
      // The main body holds until the scouts report — where its commander
      // told it to wait, or at its start line.
      let at = company!.waitAt.get(u.id);
      // Behind the order's drawn line of departure, or at the platoon's drawn point of departure (decision 134, step 4), until H-hour —
      // or until it moves up: moving up to the assault position is the crossing (the author, 2026-12-09).
      if (!movedUpPast(company!, u.id) && (task.lineOfDeparture || task.pointsOfDeparture)) at = departurePostFor(game, task, state, u, company!) ?? at;
      // Moved up to the assault position the order draws (decision 134; the author, 2026-12-08: the form's "move up", at the
      // drawn place): by the drawn checkpoints, the way the order gives to it, then each squad to its own covered ground inside.
      const upTo = company!.upToDrawn && u.kind === "infantry" ? task.assaultPosition : undefined;
      if (upTo) at = assaultPostFor(game, task, state, u, upTo, enemies.map((e) => e.position));
      // Up by its axis of advance, as far along it as the place it goes to (decision 134, step 4; ours); past its tip, by the
      // checkpoints drawn beyond it.
      const way = at && nextByAxis(game, task, state, axes, u, 100, at);
      if (way) at = way.to;
      else if (upTo && !axes.length) at = routeNext(state, u, task.route, checkpointsBefore(task)) ?? at;
      if (at && distance(u.position, at) > 5) game.setStandingOrder(u.id, { gait: "normal", destination: { ...at } });
      else stay();
      return;
    }
    // The platoon's task once the company has gone (company.ts, PlatoonTask).
    const platoon = platoonIn(company, u.id);
    const job = (platoon && company?.platoonTasks?.get(platoon)) ?? "assault";
    let platoonBounds = false;
    if (company && job === "withdraw") {
      const home = company.fallBackTo;
      if (home && distance(u.position, home) > 20) {
        const going = game.standingOrderFor(u.id);
        if (!going?.withdraw) game.setStandingOrder(u.id, { gait: "normal", destination: { ...home }, withdraw: true });
      } else stay();
      return;
    }
    // The support-by-fire team of a divided squad holds where it is and
    // shoots (Battle Drill 2A step 6: it "becomes the support by fire
    // team" and keeps a sustained rate with no lulls).
    // It is released once its assault team has taken the ground in front of
    // it, or is gone (step 12b: it "moves into designated positions"), and
    // goes on with its platoon — which consolidation then holds (drill
    // audit, A10: it used to hold where it split for the rest of the battle).
    if (state.baseOfFire.has(u.id)) {
      const clearWithin = drill.consolidate?.nothingWithin ?? 100;
      const team = game.units.filter((o) => o.id.startsWith(`${u.id}/`) && inPlay(o));
      const taken = team.every(
        (o) => onObjective(task, o.position, clearWithin) && !enemies.some((e) => distance(o.position, e.position) <= clearWithin),
      );
      if (!taken) {
        stay();
        return;
      }
      state.baseOfFire.delete(u.id);
    }
    if (company && job === "security") {
      // Flank and rear security (Battle Drill 2 steps 10 and 12b): hold
      // where you stand, in cover, and watch the way nobody else is
      // looking — away from the objective. The arc is an absolute bearing,
      // so it keeps pointing back even if the force shifts.
      if (drill.security) {
        const away = (axisOf(u, task) + 180) % 360;
        const now = u.observationSector;
        if (!now || Math.abs(now.bearing - away) > 1 || now.width !== drill.security.arc) {
          try {
            game.setObservationSector(u.id, { bearing: away, width: drill.security.arc });
          } catch {
            // A force that cannot be given an arc (broken, surrendered) just holds.
          }
        }
      }
      stay();
      return;
    }
    if (company && (job === "halt" || job === "reserve")) {
      // Halt: go to ground where it is. Reserve: hold where it waited, out of the fight until committed.
      // A reserve moved up into the drawn assault position waits at its place there.
      // One that has not moved up holds behind the drawn line of departure, where it waited (decision 134, step 4).
      const behindLine = !movedUpPast(company, u.id) ? (state.departurePosts.get(u.id) ?? undefined) : undefined;
      const at = job === "reserve" ? ((company.upToDrawn ? state.assaultPosts.get(u.id) : undefined) ?? behindLine ?? company.waitAt.get(u.id)) : undefined;
      if (at && distance(u.position, at) > 5) game.setStandingOrder(u.id, { gait: "normal", destination: { ...at } });
      else stay();
      return;
    }
    // The platoon's drawn point of departure (decision 134, step 4; the author, 2026-12-09): it crosses there. A squad not yet by it
    // when let go goes by it first — to its own place there — unless a known enemy is already within DEPARTURE_ENEMY_NEAR_M of it.
    const pd = task.attacking && platoon ? task.pointsOfDeparture?.[platoon] : undefined;
    if (pd && company && movedUpPast(company, u.id)) state.passedDeparture.add(u.id);
    if (pd && company && !inherited(u.id, (id) => state.passedDeparture.has(id) || undefined)) {
      // Its place there, chosen now if it never waited (no scouts: the company goes at once — the author, 2026-12-09).
      const post = (state.departurePosts.has(u.id) ? state.departurePosts.get(u.id) : departurePostFor(game, task, state, u, company)) ?? pd;
      if (distance(u.position, post) <= VIA_PASSED_M) state.passedDeparture.add(u.id);
      else if (!enemies.some((e) => distance(u.position, e.position) < DEPARTURE_ENEMY_NEAR_M)) {
        game.setStandingOrder(u.id, { gait: "normal", destination: toward(u.position, post, 100) });
        return;
      } else state.passedDeparture.add(u.id);
    }
    if (drill.consolidate && task.attacking && enemies.some((e) => onObjective(task, e.position, drill.consolidate!.nothingWithin))) state.objectiveFound = true;
    const seized = seizedBy(task, drill, enemies, forces, company, state.objectiveFound);
    if (seized && task.supportPositions) state.supportReleased = true;
    // Security pushed out to the limit of advance (FM 3-90 A-53; decision 130): one fresh squad, chosen once.
    const loa = task.attacking ? task.limitOfAdvance : undefined;
    if (seized && loa && drill.consolidate && !state.securityPush) state.securityPush = securityFor(game, task, drill, state, company, forces, scouts, loa);
    if (state.securityPush?.id === u.id && loa) {
      const at = state.securityPush.at;
      if (distance(u.position, at) > 5) {
        game.setStandingOrder(u.id, { gait: "normal", destination: { ...at } });
        return;
      }
      // There: in its cover, watching on past the limit, where a counterattack or the enemy's reinforcement comes from.
      const out = bearingDegrees(loa.at, { x: loa.at.x + loa.beyond.x, y: loa.at.y + loa.beyond.y });
      const now = u.observationSector;
      if (!now || Math.abs(now.bearing - out) > 1 || now.width !== drill.consolidate!.arc) {
        try {
          game.setObservationSector(u.id, { bearing: out, width: drill.consolidate!.arc });
        } catch {
          // A force that cannot be given an arc just holds the ground.
        }
      }
      stay();
      return;
    }
    if (seized && company && job === "support") {
      // Step 14b: the base of fire moves up onto the objective, and holds it with the rest.
      if (!onObjective(task, u.position, drill.consolidate!.nothingWithin)) {
        game.setStandingOrder(u.id, { gait: "normal", destination: { ...task.objective } });
        return;
      }
    }
    // A support-by-fire position the order drew (decision 134; FM 3-90 A-58): the platoon goes into it and stays in it.
    // Until the objective is taken: then the base of fire moves up onto it and holds it with the rest (step 14b, above) — and the
    // position has done its work. An objective lost again does not send the platoon back to it: it fights from where it stands,
    // as the drill has a base of fire do (ours).
    const drawnSupport = !state.supportReleased && company && job === "support" && platoon ? task.supportPositions?.[platoon] : undefined;
    // An attack-by-fire position (decision 134, step 4): the same, but for good — the objective taken or not, it does not close.
    if (company && job === "attackByFire") {
      const area = platoon ? task.attackByFirePositions?.[platoon] : undefined;
      if (!area) {
        stay();
        return;
      }
      const post = supportPostFor(game, task, drill, state, u, area, freshEnemies(game, side, enemies));
      if (atDrawnPost(u.position, post, area)) stay();
      else game.setStandingOrder(u.id, { gait: "normal", destination: { ...(nextByAxis(game, task, state, axes, u, 100, post)?.to ?? post) } });
      return;
    }
    if (drawnSupport) {
      const post = supportPostFor(game, task, drill, state, u, drawnSupport, freshEnemies(game, side, enemies));
      // By its axis of advance as far along it as the position (decision 134, step 4; ours).
      if (atDrawnPost(u.position, post, drawnSupport)) stay();
      else game.setStandingOrder(u.id, { gait: "normal", destination: { ...(nextByAxis(game, task, state, axes, u, 100, post)?.to ?? post) } });
      return;
    }
    // In reach of the nearest it does not go by, or of one close enough to leave its axis for: a base of fire stops for either.
    const supportFoe = nearerOf(nearest, closeFoe);
    if (company && job === "support" && supportFoe) {
      const gun = u.mediumMg && drill.machineGuns ? Math.max(drill.attackFireRange, drill.machineGuns.range) : drill.attackFireRange;
      const canSee = freshEnemies(game, side, enemies).some((e) => !byAxis.goesBy(u, e.id, axes[0]) && game.canEngage(u, e));
      if (distance(u.position, supportFoe.position) <= gun && (canSee || !drill.baseOfFirePosition)) {
        stay(); // in reach, with something to shoot at: a base of fire
        return;
      }
      // In reach and blind: a firing position is the whole job (para 3-102).
      if (drill.baseOfFirePosition && game.terrain && task.extent) {
        const post = bestVantages(
          {
            terrain: game.terrain,
            targets: enemies.filter((e) => !byAxis.goesBy(u, e.id, axes[0])).map((e) => e.position),
            minRange: drill.baseOfFirePosition.minRange,
            maxRange: gun,
          },
          u.position,
          1,
          { width: task.extent.width, height: task.extent.height, step: 20 },
        )[0];
        if (post && distance(u.position, post) > 10) {
          game.setStandingOrder(u.id, { gait: "normal", destination: { ...post } });
          return;
        }
      }
      // No better post to be had (or no map to search): it holds in reach, as a base of fire, and never charges.
      if (distance(u.position, supportFoe.position) <= gun) {
        stay();
        return;
      }
    }
    // Consolidation (Battle Drill 2 step 14): the objective is taken and
    // nothing is known to be near it, so hold it facing outward rather
    // than press on past it. Taken means "once the assaulting squads have
    // seized the enemy positions": nothing known near the objective as
    // well as near the squad, or a squad 100 m short of a position it has
    // not reached would stop there (drill audit, A7).
    // A squad holding its far side stays in consolidation wherever that is (decision 130).
    if (seized && (job === "assault" || job === "support") && (state.farSide.has(u.id) || onObjective(task, u.position, drill.consolidate!.nothingWithin))) {
      // Judged from where it stood before it crossed: once it holds the far side, an enemy that
      // comes into reach there is left to the fire phase (para 2-181), not chased off the objective.
      const holdsFar = state.farSide.has(u.id);
      const near = holdsFar ? [] : enemies.filter((e) => distance(u.position, e.position) <= drill.consolidate!.nothingWithin);
      if (!near.length) {
        // Across to the far side, into the nearest cover there (para 2-181), chosen once.
        const far = drill.consolidate!.farSide ? farSideFor(game, task, drill, state, company, u) : undefined;
        if (far && distance(u.position, far) > 5) {
          game.setStandingOrder(u.id, { gait: "normal", destination: { ...far } });
          return;
        }
        // Facing on past the objective, along the line of attack — the LOA's, else from the start line — wherever
        // it holds: a squad that found no room on the far side and stands short of it faces on too, not back.
        const ahead = task.limitOfAdvance
          ? { x: task.objective.x + task.limitOfAdvance.beyond.x, y: task.objective.y + task.limitOfAdvance.beyond.y }
          : company?.fallBackTo && distance(company.fallBackTo, task.objective) > 1
            ? { x: 2 * task.objective.x - company.fallBackTo.x, y: 2 * task.objective.y - company.fallBackTo.y }
            : undefined;
        const onward = far && ahead ? bearingDegrees(task.objective, ahead) : axisOf(u, task);
        const now = u.observationSector;
        if (!now || Math.abs(now.bearing - onward) > 1 || now.width !== drill.consolidate!.arc) {
          try {
            game.setObservationSector(u.id, { bearing: onward, width: drill.consolidate!.arc });
          } catch {
            // A force that cannot be given an arc just holds the ground.
          }
        }
        stay();
        return;
      }
    }
    // On its axis — or on a superior's, on the way to it — a force halts on it too, unless it has left it to close on an enemy (decision 134, step 4).
    const onIt = axes.find((a) => insideAxis(a, u.position));
    const haltsIn = onIt ? (q: Point) => insideAxis(onIt, q) : undefined;
    if (company && job === "assault") {
      // Waiting for the fires to lift: stop short of the enemy until they do.
      // A final coordination line the order drew is where it stops instead (decision 134), held at the end of the phase.
      // Short of an enemy it goes by on its axis too: he may be under the fires, and the commander's half of it (`askedCompany.ts`) counts him.
      // On an axis, short of the nearest it knows of, as the commander's half judges it: the drill's choice of a target may be
      // another, further on, while the axis takes it at the near one (`closeFoe`).
      const holdFrom = axes.length ? [...enemies].sort((a, b) => distance(u.position, a.position) - distance(u.position, b.position))[0] : nearestKnown;
      if (company.holdShort && !task.finalCoordinationLine && holdFrom && distance(u.position, holdFrom.position) <= HOLD_SHORT_M) {
        // In the nearest cover (`coverInPlace`): the element "deploys into covered positions"
        // (ATP 3-21.10 (2026), para 2-172; drill audit, A13).
        // Never nearer the enemy than it stopped: the hold line keeps it out of its own shells' danger close.
        const hide = drill.coverInPlace ? coverNear(game, u.position, drill.coverInPlace.within, enemies.map((e) => e.position), haltsIn) : undefined;
        if (hide && distance(hide, u.position) > 1) game.setStandingOrder(u.id, { gait: "normal", destination: hide });
        else stay();
        return;
      }
      // Together (ours, balance.md, forty-fifth round): a platoon that has come
      // to the last cover before the enemy waits there while another is still
      // well behind, so they close together, not one after another — for a few
      // turns at most, so a platoon stopped for good does not hold it back.
      if (platoon && nearest && leads.size > 1 && distance(u.position, nearest.position) <= TOGETHER.waitWithinM) {
        const mine = leads.get(platoon) ?? Infinity;
        const behindMost = Math.max(...[...leads].filter(([k]) => k !== platoon).map(([, d]) => d));
        const w = state.levelWaits.get(platoon) ?? { turn: -1, count: 0 };
        if (behindMost - mine > TOGETHER.gapM && w.count < TOGETHER.maxWaitTurns) {
          if (w.turn !== game.turn) state.levelWaits.set(platoon, { turn: game.turn, count: w.count + 1 });
          stay();
          return;
        }
      }
      // Bounding by platoon: one assaulting platoon moves while the others halt
      // and fire — only within the drill's fire range of a known enemy, where
      // the halted ones can cover it (thirty-seventh round: from the first
      // sighting anywhere it was waiting out of reach).
      if (company.boundByPlatoon && platoon && nearest && distance(u.position, nearest.position) <= drill.attackFireRange) {
        const assaulting = [...new Set([...(company.platoonOf?.entries() ?? [])].map(([, k]) => k))]
          .filter((k) => (company.platoonTasks?.get(k) ?? "assault") === "assault")
          .sort();
        if (assaulting.length > 1) {
          if (assaulting[game.turn % assaulting.length] !== platoon) {
            stay();
            return;
          }
          // The bounding platoon's squads go together: one level of bounding,
          // not squads alternating inside a platoon that already alternates.
          platoonBounds = true;
        }
      }
    }
    if (nearest && distance(u.position, nearest.position) <= drill.assault.range + 5) {
      stay(); // close enough: hold, and assault in the fire phase
      return;
    }
    const bounding = !inContact || !drill.overwatch || platoonBounds || (i + game.turn) % 2 === 0;
    if (!bounding) {
      const hide = drill.coverInPlace ? coverNear(game, u.position, drill.coverInPlace.within, [], haltsIn) : undefined;
      if (hide && distance(hide, u.position) > 1) game.setStandingOrder(u.id, { gait: "normal", destination: hide });
      else stay();
      return;
    }
    // A company moved up into its drawn assault position assaults from there (the author, 2026-12-08): a squad in it has gone by
    // it, whatever checkpoint or axis point is still ahead — it is not brought back to it — and while the assault is held it
    // keeps its place inside.
    if (task.attacking && company?.upToDrawn && task.assaultPosition && job === "assault" && !inherited(u.id, (id) => state.passedAssaultPosition.has(id) || undefined)) {
      const area = task.assaultPosition;
      const post = assaultPostFor(game, task, state, u, area, enemies.map((e) => e.position));
      if (pointInPolygon(u.position, area) || atDrawnPost(u.position, post, area)) {
        if (company.holdShort) {
          if (atDrawnPost(u.position, post, area)) stay();
          else game.setStandingOrder(u.id, { gait: "normal", destination: { ...post } });
          return;
        }
        state.passedAssaultPosition.add(u.id);
      }
    }
    // By the order's drawn checkpoints, each in turn (decision 134); else by the company's axis, if it gave one, until the force has passed it.
    // An assaulting force that has still to go by the drawn assault position takes the checkpoints that lead to it first, and the
    // rest from it.
    const step = inContact ? drill.bound.metres : 100;
    // By its axis of advance (decision 134, step 4; the author, 2026-12-23), before any checkpoint and in place of the company's axis:
    // to the drawn assault position's place along it first, where one is still to go by, and then to its tip.
    // The enemy it leaves its axis for, if any: gone at, not another the drill would aim at from here.
    let leftFor: Unit | undefined;
    if (axes.length) {
      const ap = job !== "assault" || inherited(u.id, (id) => state.passedAssaultPosition.has(id) || undefined) ? undefined : task.assaultPosition;
      let through = ap ? assaultPostFor(game, task, state, u, ap, enemies.map((e) => e.position)) : undefined;
      if (ap && through && !company?.holdShort && (pointInPolygon(u.position, ap) || atDrawnPost(u.position, through, ap))) {
        // Not held in it: gone by, and on along the axis this same phase (as by the checkpoints, below).
        state.passedAssaultPosition.add(u.id);
        through = undefined;
      }
      // Close to an enemy it does not go by, it leaves the axis for him; not on its way to the assault position, whoever is close (as by a
      // checkpoint) — but by a direction of attack, which bypasses nobody (FM 3-90 para A-51). A base of fire with him in reach has
      // stopped above, and never comes here.
      const foe = through && !axes[0]!.direct ? undefined : closeFoe;
      leftFor = foe;
      if (!foe) {
        // Undefined once at the last tip, or abreast of the assault position: into it, below.
        const way = nextByAxis(game, task, state, axes, u, step, through);
        if (way) {
          const { to, on } = way;
          // Covered ground within the axis's width, and always on along it — or, on the way to it, always nearer it.
          const along = on ? whereAlong(on.line, u.position).s : 0;
          const may = on ? (q: Point) => clearOnAxis(on, u.position, q) && whereAlong(on.line, q).s > along + AXIS_END_M : (q: Point) => distance(q, to) < distance(u.position, to) - AXIS_END_M;
          // Judged toward a place well along it, not the step's own end: a step off the straight line is taken on the way somewhere.
          const covered =
            company?.coveredRoutes !== false && game.terrain && nearestKnown && distance(u.position, nearestKnown.position) > COVERED.straightWithinM
              ? coveredStep(game.terrain, u.position, on ? nextByAxis(game, task, state, axes, u, 3 * step, through)!.to : to, step, enemies.map((e) => e.position), may)
              : undefined;
          const end = covered ?? toward(u.position, to, step);
          game.setStandingOrder(u.id, {
            gait: inContact ? drill.bound.gait : "normal",
            destination: (inContact && drill.coverInPlace ? coverNear(game, end, drill.coverInPlace.within, [], may) : undefined) ?? end,
          });
          return;
        }
      }
    }
    const route = task.attacking && company && task.route?.length && !axes.length ? task.route : undefined;
    // The axis stands in for the company's own, for good: from its tip a force is free, not sent back to the company's.
    let via = route || axesOf(task.axes, u.id).length ? undefined : company?.attackVia;
    if (route) {
      const toPosition = job === "assault" && task.assaultPosition && !inherited(u.id, (id) => state.passedAssaultPosition.has(id) || undefined);
      via = routeNext(state, u, route, toPosition ? checkpointsBefore(task) : route.length);
    } else if (via && !state.passedVia.has(u.id) && distance(u.position, via) <= VIA_PASSED_M) state.passedVia.add(u.id);
    let byVia = !!via && (!!route || !state.passedVia.has(u.id));
    // The drawn assault position, once past the checkpoints (decision 134): gone by on the way in, each squad to its own covered ground
    // inside it, and halted in only while the assault is held — the support not yet set, the fires not yet lifted (ATP 3-21.10 para 2-172).
    // …and a team split off a squad that has gone by it has gone by it too: it is not sent back.
    const goneBy = !!inherited(u.id, (id) => state.passedAssaultPosition.has(id) || undefined);
    const position = task.attacking && company && job === "assault" && !byVia && !goneBy ? task.assaultPosition : undefined;
    const post = position ? assaultPostFor(game, task, state, u, position, enemies.map((e) => e.position)) : undefined;
    if (post && position) {
      if (company?.holdShort) {
        // Held: it halts at its own place inside, and goes on to it until it is there.
        if (atDrawnPost(u.position, post, position)) {
          stay();
          return;
        }
      } else if (pointInPolygon(u.position, position) || atDrawnPost(u.position, post, position)) {
        // Not held: gone by once it is inside the outline — it does not close up to its place first — and on, this same
        // phase, by the checkpoints drawn beyond it.
        state.passedAssaultPosition.add(u.id);
        if (route) byVia = !!(via = routeNext(state, u, route));
      }
    }
    const toPost = post && !state.passedAssaultPosition.has(u.id) ? post : undefined; // `post` is undefined once it, or its squad, has gone by
    const goal = byVia ? via! : (toPost ?? task.objective);
    // On the way to the axis point it keeps to the axis, unless the enemy is close; to the assault position, whatever is close.
    const aim = leftFor ? leftFor.position : toPost && !byVia ? toPost : nearest && (!byVia || distance(u.position, nearest.position) < 250) ? nearest.position : goal;
    // By covered ground where it has some (ours, forty-fifth round): out of
    // sight of the enemy the side knows of, until it is close.
    const covered =
      task.attacking && company && company.coveredRoutes !== false && game.terrain && enemies.length && nearest && distance(u.position, nearest.position) > COVERED.straightWithinM
        ? coveredStep(game.terrain, u.position, aim, step, enemies.map((e) => e.position))
        : undefined;
    const end = covered ?? toward(u.position, aim, step);
    game.setStandingOrder(u.id, {
      gait: inContact ? drill.bound.gait : "normal",
      destination: (inContact && drill.coverInPlace ? coverNear(game, end, drill.coverInPlace.within) : undefined) ?? end,
    });
  });
  // The limit of advance (FM 3-90 A-53): no element goes past it — not a chase, not a bound, not a scout (decision 130).
  if (task.attacking && task.limitOfAdvance) holdShortOfLimit(game, forces, task.limitOfAdvance);
  // The drawn final coordination line (FM 3-90 A-52; decision 134): while the assault is held, no assaulting squad short of it crosses it.
  // The drawn probable line of deployment (ATP 3-21.10 para 2-170): while the support is not set, the same.
  const fcl = task.attacking && company?.holdShort ? task.finalCoordinationLine : undefined;
  const pld = task.attacking && company?.supportNotSet ? task.probableLineOfDeployment : undefined;
  for (const line of [fcl, pld]) {
    if (!line) continue;
    const assaulting = forces.filter((u) => {
      if (u.kind === "command" || company!.scouts.has(u.id) || pastLimit(line, u.position) > 0) return false;
      const k = platoonIn(company, u.id);
      return ((k && company!.platoonTasks?.get(k)) ?? "assault") === "assault";
    });
    holdShortOfLimit(game, assaulting, line);
  }
  // The boundary (FM 3-90 A-16): each laned force moves only in its lane, and asks to have the line redrawn (decision 132).
  if (task.attacking && task.boundary) holdInLane(game, forces, task, state);
  // A halt at a drawn phase line (FM 3-90 A-33; decision 134, step 4): no force of the main body short of it crosses until it is
  // released, whatever its task. After the lane, whose sideways move could put it across.
  markShortOfPhaseLines(game, task, state);
  const heldBack = new Map<PhaseLine, Set<string>>();
  const halts = phaseLineHalts(game, task, state);
  for (const pl of halts.holding) {
    const short = phaseLineForces(game, task).filter((u) => pastLimit(pl.limit, u.position) <= 0);
    heldBack.set(pl, holdShortOfLimit(game, short, pl.limit));
  }
  const done = game.executeStandingOrders(side);
  report?.executed?.(done);
  settlePhaseLines(game, task, state, report, halts.opened, heldBack);

  const live = forces.filter(inPlay);
  if (live.length === 0) return;
  const cx = live.reduce((s, u) => s + u.position.x, 0) / live.length;
  const cy = live.reduce((s, u) => s + u.position.y, 0) / live.length;
  // Where a command group follows. Doctrine has the leader close on the
  // point of contact rather than keep a fixed distance (Battle Drill 2 step
  // 4: the platoon leader, RTO, FO, the next squad's leader and a machine
  // gun team "move forward to link up with the squad leader of the squad or
  // section in contact") — which buys him the assessments of steps 8, 11
  // and 12, and exposes him for it (decision 55).
  const lead = drill.leaderForward && task.attacking && enemies.length ? nearestOwnToEnemy(live, enemies) : undefined;
  const anchor = lead ?? { x: cx, y: cy };
  const metres = lead && drill.leaderForward ? drill.leaderForward.behind : drill.commandGroupBehind;
  // Behind is back toward the start line once the company has crossed to the far side (decision 130): measured
  // away from the objective, it would be out in front of a company standing past it. Before then, as it always was.
  const back = task.attacking && state.farSide.size > 0 && company?.fallBackTo ? company.fallBackTo : undefined;
  const raw = back ? toward(anchor, back, metres) : toward(anchor, task.objective, -metres);
  const behind = task.attacking && task.limitOfAdvance ? shortOfLimit(task.limitOfAdvance, anchor, raw) : raw;
  for (const hq of game.units.filter((u) => u.side === side && u.kind === "command" && inPlay(u))) {
    // A defending command group keeps the squads' fire discipline: without it
    // its covering fire springs the ambush at the edge of small-arms reach on
    // anything the side has seen, and gives the position away (balance.md,
    // twelfth round — found through the observation posts, which make the
    // side see the attacker sooner).
    if (!task.attacking) {
      const held = game.standingOrderFor(hq.id);
      if (held?.holdFire !== true || held.engagementRange !== drill.openFireRange) {
        game.setStandingOrder(hq.id, { gait: "normal", holdFire: true, engagementRange: drill.openFireRange });
      }
      // A defending command post stays where it was set up (2026-09-30):
      // following its squads forward walked it out of cover into the
      // attacker's shelling, and a company command group that broke there
      // took the side's fire control with it (rules decision 55) — the
      // defender's mortars fell silent a quarter of the time.
      continue;
    }
    // An observation post holds its ground: moving would end it (decision 38).
    if (hq.observationPost || distance(hq.position, behind) < 5) continue;
    const step = toward(hq.position, behind, 25);
    try {
      game.moveUnit(hq.id, task.attacking && task.limitOfAdvance ? shortOfLimit(task.limitOfAdvance, hq.position, step) : step);
    } catch {
      // Pinned, out of budget, nowhere to go: it stays where it is.
    }
  }
}

/**
 * The fire phase: shoot into the sector, assault what is close, cover when
 * idle. With the drill's `state`, a reserve counterattacking (decision 60)
 * takes the enemy on the position it is retaking before anything else.
 */
export function drillCombat(game: Game, task: DrillTask, drill: SquadDrill, state?: DrillState, report?: DrillReport): void {
  const { side } = task;
  const knownToSide = knownEnemies(game, side);
  const baseReach = task.attacking ? drill.attackFireRange : drill.openFireRange;
  const heavy = drill.heavyWeapons;
  // The defence's order opens its fire as the enemy comes into its engagement area, this phase too.
  if (state) openOnEngagement(game, task, state, report);
  // The platoons whose fire was open before this phase: the rest of one opened now fires with it
  // from the next turn, when its standing order has been widened (`massedOpening`).
  const openedBefore = new Set(state?.opened ?? []);
  const byAxis = new AxisEnemies(task, drill, state, knownToSide);
  const follows = followers(game, task, drill, byAxis, state);
  // The phase lines that hold the main body now: an assault is a move across too, so nobody halted goes in over one (decision 134, step 4).
  const halts = state ? phaseLineHalts(game, task, state) : undefined;
  const holding = halts?.holding ?? [];
  const mainBody = new Set(holding.length ? phaseLineForces(game, task).map((u) => u.id) : []);
  const acrossHeldLine = (u: Unit, to: Point) => mainBody.has(u.id) && holding.some((pl) => pastLimit(pl.limit, u.position) <= 0 && pastLimit(pl.limit, to) > 0);
  // Still forces first, then the quicker (rules decision 72).
  for (const u of game.firingOrder(side).filter(inPlay)) {
    // A force at charge work spends the turn on it: a shot or an assault would throw it away (decision 16).
    if (u.layingCharge) continue;
    // The next squad goes in after the one clearing (decision 100): an
    // assault on the house's defender joins the fight (decision 99).
    const follow = follows.get(u.id);
    const inside = follow ? game.getUnit(follow.defenderId) : undefined;
    const insidePastLoa =
      !!inside &&
      task.attacking &&
      ((!!task.limitOfAdvance && pastLimit(task.limitOfAdvance, inside.position) > 0) || acrossFrom(task, laneHolding(task, u), inside.position) || acrossHeldLine(u, inside.position));
    if (follow?.goIn && inside && !insidePastLoa && distance(u.position, follow.door) <= ASSAULT_RANGE_M && distance(u.position, inside.position) <= ASSAULT_RANGE_M) {
      if (u.covering) game.setCovering(u.id, false); // a posture is no reason not to go in
      const r = game.assault(u.id, inside.id, drill.assault.grenades);
      report?.assaulted?.(u, inside, drill.assault.grenades, r);
      if (r.reason === GOES_INSIDE) continue;
    }
    // A force fighting inside a building fights the enemy in it room by
    // room, and fires out of its windows at the rest (decision 98).
    const fight = game.interior.engagementOf(u.id);
    const enemies = fight ? knownToSide.filter((e) => game.interior.engagementOf(e.id) !== fight) : knownToSide;
    const tank = heavy !== undefined && u.kind === "vehicle" && (u.vehicle?.vehicleClass ?? "mbt") === "mbt";
    // A machine gun team shoots as far as its gun reaches (decision 90):
    // the drill's engagement range is written for rifles, and the whole
    // point of a crew-served gun in a base of fire is that it outranges
    // them (ATP 3-21.8 para C-119).
    const reach = tank
      ? Math.max(baseReach, heavy.tankGunRange)
      : !task.attacking
        ? triggerLine(u, drill, openedBefore, task)
        : u.mediumMg && drill.machineGuns
          ? Math.max(baseReach, drill.machineGuns.range)
          : baseReach;
    // A scout watches and reports; it does not give itself away (decision 52)
    // — unless the company has gone in and told it to give a base of fire.
    if (task.company?.scouts.has(u.id) && !(task.company.scoutsFire && !task.company.hold)) continue;
    const retaking = task.attacking || !drill.counterattack ? undefined : state?.counterattacking.get(u.id);
    // A reserve not yet committed holds its fire (decision 105): it is kept for the counterattack —
    // unless it is itself attacked, shot at or an enemy within assault reach, when it fights
    // ("reserves must be prepared to react to this targeting", ATP 3-21.8 (2024), para 5-67; drill audit, D5).
    const attacked = () =>
      game.fireReceived(u.id, game.turn - 1).length > 0 || enemies.some((e) => distance(u.position, e.position) <= drill.assault.range);
    if (!task.attacking && drill.counterattack?.holdFire && reservesOf(game, task).has(u.id) && !retaking && !attacked()) continue;
    const foe = retaking && enemyOn(retaking, freshEnemies(game, side, enemies), drill.counterattack!.lostWithin);
    // Break Contact (decision 107): smoke where the side can (step 5), at most BREAK_CONTACT_SCREENS a break.
    // ⚠️ Ours: fire comes after movement, so a screen laid as the bound ends covers the changeover and the next bound.
    const breaking = [...(state?.breaking.values() ?? [])].find((b) => b.mover === u.id && !b.smoked && (b.screens ?? 0) < BREAK_CONTACT_SCREENS);
    if (breaking) {
      breaking.smoked = true;
      const mark = enemies.filter((e) => distance(u.position, e.position) <= RIFLE_GRENADE_RANGE).sort((a, b) => distance(u.position, a.position) - distance(u.position, b.position))[0];
      if (mark) {
        try {
          game.deploySmoke("rifleGrenade", side, { ...mark.position });
          breaking.screens = (breaking.screens ?? 0) + 1;
        } catch {
          // No grenadier within reach, or the side may not: it goes unscreened.
        }
      }
    }
    // The counterattack inside (decision 104): at the door of the house being cleared, it goes in.
    const door = foe ? counterDoor(game, side, foe) : undefined;
    if (foe && door && u.kind === "infantry" && !game.interior.inFight(u.id) && distance(u.position, door) <= ASSAULT_RANGE_M) {
      const r = game.assault(u.id, foe.id, drill.assault.grenades);
      report?.assaulted?.(u, foe, drill.assault.grenades, r);
      continue;
    }
    // Screening smoke (Battle Drill 2 step 11a(3)): a supporting force
    // whose company has gone in blinds the position to the assault.
    if (
      drill.screeningSmoke &&
      drill.grenadiers &&
      state &&
      task.attacking &&
      task.company &&
      !task.company.hold &&
      u.kind === "infantry" &&
      state.screens < drill.screeningSmoke.screens
    ) {
      const key = platoonIn(task.company, u.id);
      const job2 = (key && task.company.platoonTasks?.get(key)) ?? "assault";
      const mark = enemies
        .filter((e) => distance(u.position, e.position) <= RIFLE_GRENADE_RANGE)
        .find((e) => !game.smoke.some((sm) => distance(sm.center, e.position) < sm.radius));
      // The support-by-fire team of a divided squad screens too (2A step 6c(3)): it is
      // the one near enough for a rifle grenade, where a platoon's base of fire at
      // 150 m and more never was (drill audit, A14).
      if ((job2 === "support" || state.baseOfFire.has(u.id)) && mark) {
        try {
          game.deploySmoke("rifleGrenade", side, { ...mark.position });
          state.screens += 1;
        } catch {
          // No launcher, wrong phase, or the side may not: it just fires.
        }
      }
    }
    const hurting = drill.returnFire ? hurtingUs(game, side, u, enemies, drill.returnFire.since) : undefined;
    // A force giving a base of fire while the assault is in shoots at the
    // far side of the objective, not across the assault's front.
    const shifted = drill.shiftToFarFlank && task.attacking ? farFlankOnly(game, u, task, enemies, drill.shiftToFarFlank.clear, state) : enemies;
    // Across the boundary only where no friend can be hit (A-16; decision 132).
    const lane = laneHolding(task, u);
    const byFireKey = task.attacking && task.company ? platoonIn(task.company, u.id) : undefined;
    const attackingByFire = !!byFireKey && task.company?.platoonTasks?.get(byFireKey) === "attackByFire";
    const inLane = lane ? shifted.filter((e) => !acrossFrom(task, lane, e.position) || safeAcross(game, u, e)) : shifted;
    // Never through its own men (decision 133): a masked enemy is not a target; the risk to friends beside the line it takes.
    const mine = game.friendlyFire ? inLane.filter((e) => !game.isMasked(u.id, e.id)) : inLane;
    // A foe it is set on, too, unless masked short of the assault: then it takes another it can shoot (the review).
    const foeMasked = !!foe && game.friendlyFire && distance(u.position, foe.position) > drill.assault.range && game.isMasked(u.id, foe.id);
    // A force fighting inside cannot go out to assault: it fires from its windows (decision 98).
    // A defender already in a fight is gone in after only by the next squad (decision 100).
    // A defender holding a house fights from it: leaving it — to reposition, or to go out and
    // attack — is a commander's decision, never the drill's (decision 106; no doctrine prescribes it).
    const holdsHouse = !task.attacking && game.closedTerrain && game.interior.buildingAt(game.terrain, u.position) !== undefined;
    // A force breaking contact fires to get away, and never charges (decision 107).
    const breakingNow = [...(state?.breaking ?? [])].some(([id, b]) => id === u.id || b.team === u.id);
    const mayAssault = (e: Unit): boolean =>
      u.kind !== "command" &&
      !fight &&
      // Attacking by fire it engages "without closing with the enemy" (FM 3-90 B-3; decision 134, step 4): it fires, whoever comes near.
      !attackingByFire &&
      !holdsHouse &&
      !breakingNow &&
      distance(u.position, e.position) <= drill.assault.range &&
      !game.interior.inFight(e.id) &&
      // Not onto an enemy past the limit of advance: it is fired on from short of it (decision 130).
      !(task.attacking && !!task.limitOfAdvance && pastLimit(task.limitOfAdvance, e.position) > 0) &&
      // Nor onto an enemy across the boundary: fired on from its own lane, never closed with (decision 132).
      !acrossFrom(task, lane, e.position) &&
      // Nor over a phase line it is halted at (decision 134, step 4).
      !acrossHeldLine(u, e.position) &&
      // Nor onto one it goes by on its axis of advance (the author, 2026-12-23).
      !byAxis.goesBy(u, e.id) &&
      // A house whose breach is being made is gone into by it, once it is set (`breach`).
      !(task.attacking && waitsForBreach(game, state, side, u, e, !!task.company?.hold, task.company));
    const bestTarget = () => {
      const best = pickTarget(u, mine, axisOf(u, task), drill, reach, hurting, game, sectorOf(task, u));
      if (!best || !byAxis.goesBy(u, best.id)) return best;
      // One it goes by does not keep it from an assault it can make now; short of that it is fired on, in reach (decision 134, step 4).
      return pickTarget(u, mine.filter(mayAssault), axisOf(u, task), drill, drill.assault.range, hurting, game, sectorOf(task, u)) ?? best;
    };
    const target =
      foe && distance(u.position, foe.position) <= reach && !foeMasked
        ? foe
        : bestTarget();
    if (!target) {
      // A consolidating attacker covers its new sector too (step 14h), not
      // only a defender in its own position.
      const consolidating =
        !!drill.consolidate &&
        task.attacking &&
        onObjective(task, u.position, drill.consolidate.nothingWithin);
      if ((!task.attacking || consolidating) && drill.coverWhenIdle && !u.covering && !u.firedThisTurn && u.kind !== "vehicle") {
        try {
          game.setCovering(u.id, true);
        } catch {
          // Nobody fit to cover with, or a force that broke.
        }
      }
      continue;
    }
    if (u.covering) game.setCovering(u.id, false);
    if (mayAssault(target)) {
      const r = game.assault(u.id, target.id, drill.assault.grenades);
      report?.assaulted?.(u, target, drill.assault.grenades, r);
    } else if (tank && fired(game.fireExplosive("tankRound", u.id, target.id), (r) => report?.explosive?.(u, target, "tankRound", r))) {
      // The main gun; the coaxial gun when it could not fire (below its minimum range, say).
    } else if (
      heavy !== undefined &&
      u.kind === "infantry" &&
      target.kind === "vehicle" &&
      distance(u.position, target.position) <= heavy.rpgRange
    ) {
      // Rifles do nothing to armour: the squad's RPG does.
      const r = game.fireExplosive("rpgVsArmor", u.id, target.id);
      report?.explosive?.(u, target, "rpgVsArmor", r);
    } else {
      const r = game.fire(u.id, target.id, { weapon: u.kind === "vehicle" ? "sustainedMg" : "smallArms" });
      report?.fired?.(u, target, r);
      // Nor its grenadiers through its own men (decision 133).
      if (drill.grenadiers && r.reason !== MASKED_BY_FRIENDS) {
        const volleys = fireGrenadiers(game, u, target, drill.grenadiers.menPerLauncher);
        report?.grenadiers?.(u, target, volleys);
      }
    }
    // Its platoon's fire is open once a shot has gone: the rest of it fires with it from the next turn (`massedOpening`).
    if (!task.attacking && drill.massedOpening && u.firedThisTurn) state?.opened.add(platoonKey(u.id));
  }
  // An assault, or a fight carried on inside, may have taken a squad over a line.
  if (state && halts) settlePhaseLines(game, task, state, report, halts.opened);
}

/** Report a tank round only when it went downrange, and say whether it did. */
function fired(r: WithCoveringFire<DirectExplosiveResult>, tell: (r: WithCoveringFire<DirectExplosiveResult>) => void): boolean {
  if (r.fired) tell(r);
  return r.fired;
}

/** The furthest a rifle grenade is fired: the table's last band. */
const RIFLE_GRENADE_RANGE = EXPLOSIVES.rifleGrenade!.toHitBands!.at(-1)!.maxRange;

/**
 * A squad's grenadiers fire at its target, each his launcher's rate for the
 * turn — only inside the weapon's reach, so a shot out of range is never
 * taken (it would still spring the enemy's covering fire). Returns what each
 * launcher fired, for the log; none when it had nothing to fire at.
 */
export function fireGrenadiers(
  game: Game,
  u: Unit,
  target: Unit,
  menPerLauncher: number,
): WithCoveringFire<DirectExplosiveResult>[] {
  const volleys: WithCoveringFire<DirectExplosiveResult>[] = [];
  if (u.kind !== "infantry" || !inPlay(u) || target.neutralized) return volleys;
  if (distance(u.position, target.position) > RIFLE_GRENADE_RANGE) return volleys;
  const ready = (u.soldiers ?? []).filter((s) => !s.neutralized && s.morale?.state !== "broken").length;
  // Fighting inside, only the men at its windows facing the target can fire out (decision 98).
  const atWindows = game.windowShooters(u, target);
  const launchers = Math.min(Math.floor(ready / menPerLauncher), atWindows ?? Infinity);
  for (let i = 0; i < launchers && !target.neutralized; i++) {
    const r = game.fireExplosive("rifleGrenade", u.id, target.id);
    volleys.push(r);
    if (!r.fired) break;
  }
  return volleys;
}

/** A breach squad's house, and how its charges there have gone (`SquadDrill.breach`). */
export interface BreachJob {
  buildingId: string;
  /** The turn it was given the house: the rest wait from then, for `waitTurns`. */
  since: number;
  /** The walls it has started a charge on, in order: a second goes on another (the author, 2026-11-19). */
  faces: Facing[];
  /** The turn its charge was first seen set: the rest go in by it within `waitTurns` of it, or the squad is let go. */
  setOn?: number;
}

function copyJob(j: BreachJob): BreachJob {
  return { buildingId: j.buildingId, since: j.since, faces: [...j.faces], ...(j.setOn !== undefined ? { setOn: j.setOn } : {}) };
}

/**
 * How far off a house an enemy's mark may be drawn and still be taken to be
 * in it (⚠️ ours): a report is drawn with its error (decision 51), and a
 * defender seen at a window is marked beside the wall as often as inside it.
 */
export const HOUSE_MARK_M = 15;

/**
 * The house a known enemy is in, as its side judges from his mark: the
 * building it stands in, else the nearest within {@link HOUSE_MARK_M}, on
 * closed terrain.
 */
function houseOf(game: Game, at: Point): MapObject | undefined {
  if (!game.closedTerrain) return undefined;
  const inIt = game.interior.buildingAt(game.terrain, at);
  if (inIt) return inIt;
  let best: { o: MapObject; d: number } | undefined;
  for (const o of game.terrain.objects) {
    if (o.kind !== "building" || o.footprint.shape !== "polygon") continue;
    const d = distanceToPolygon(at, o.footprint.points);
    if (d <= HOUSE_MARK_M && (!best || d < best.d)) best = { o, d };
  }
  return best?.o;
}

/**
 * The house an enemy's mark makes one to breach (`breach`), for both halves
 * of the rule — the breach squads' work and the rest's wait: an infantry or
 * command force in a house the side is not already fighting in, not a
 * bunker, and not given up on.
 */
function breachableHouse(game: Game, state: DrillState, side: Side, e: Unit): MapObject | undefined {
  if (e.kind !== "infantry" && e.kind !== "command") return undefined;
  const h = houseOf(game, e.position);
  // A bunker is gone into by its exit (decision 137): no breach to blow, nor to wait on.
  return h && !h.bunker && game.interior.attackerSideIn(h.id) !== side && !state.breachGaveUp.has(h.id) ? h : undefined;
}

/**
 * Name each platoon's breach squad at mission planning, as a player may
 * (decision 125): its last squad by the scenario's numbering that is not a
 * scout (⚠️ ours) — a scout goes ahead alone to find the enemy. A platoon
 * that has one named keeps it. Only where the drill breaches.
 */
export function designateBreachSquads(game: Game, side: Side, drill: SquadDrill, scout: (u: Unit) => boolean = () => false): string[] {
  if (!drill.breach) return [];
  const squads = game.units.filter((u) => u.side === side && u.kind === "infantry" && u.echelon === "squad" && !scout(u));
  const platoons = new Map<string, Unit[]>();
  for (const u of squads) platoons.set(platoonKey(u.id), [...(platoons.get(platoonKey(u.id)) ?? []), u]);
  const named: string[] = [];
  for (const list of platoons.values()) {
    if (list.some((u) => u.breachElement)) continue;
    const last = [...list].sort((a, b) => a.id.localeCompare(b.id)).at(-1)!;
    try {
      game.designateBreachElement(last.id);
      named.push(last.id);
    } catch (e) {
      // The side has named all it may (one a platoon, as the engine counts them); anything else is a fault.
      if (!(e instanceof Error) || !e.message.includes("one a platoon")) throw e;
    }
  }
  return named;
}

/**
 * Tells a force to hold where it is, unless it already holds (no destination,
 * no target, no hold of fire, no withdrawal): wherever the drill holds a force
 * (ours, 2026-12-25; decision 135). An order spends the force's order cycle
 * (the פו"ש interval: one new order every second turn, say), and spent on a
 * hold that changes nothing it leaves the next turn's bound, or charge,
 * refused. Its chances falling on its holding turns, a squad was told to hold
 * every time and never set off: a whole platoon on its start line for the
 * battle (seed 1053 on Tel Azeka).
 */
function holdOn(game: Game, id: string): void {
  const held = game.standingOrderFor(id);
  if (held && !held.destination && !held.engage && !held.holdFire && !held.withdraw) return;
  game.setStandingOrder(id, { gait: "normal" });
}

/**
 * The breach squads' turn (`SquadDrill.breach`, the author's rulings of
 * 2026-11-19): each takes the nearest house it knows an enemy in, goes to the
 * wall in reach nearest it — never the front door's face — and sets a charge
 * there. Set, it holds by it: the rest go in by it. Lost, it tries another
 * wall with its second charge; after that, or with none left, or once the
 * rest have waited `waitTurns`, the house is the door's. Returns the squads
 * whose order this was.
 */
function breachMoves(
  game: Game,
  task: DrillTask,
  breach: NonNullable<SquadDrill["breach"]>,
  state: DrillState,
  forces: readonly Unit[],
  enemies: readonly Unit[],
  scouts: ReadonlyMap<string, Point | null>,
  byAxis: AxisEnemies,
): Set<string> {
  const ordered = new Set<string>();
  if (!game.closedTerrain) return ordered;
  const side = task.side;
  // Houses a known enemy is in, that the side is not already fighting in.
  const houses = new Map<string, MapObject>();
  for (const e of enemies) {
    const h = breachableHouse(game, state, side, e);
    if (h) houses.set(h.id, h);
  }
  const giveUp = (u: Unit, job: BreachJob) => {
    state.breachGaveUp.add(job.buildingId);
    state.breachJobs.delete(u.id);
  };
  for (const u of forces) {
    if (!u.breachElement || u.kind !== "infantry" || scouts.has(u.id)) continue;
    // Its platoon attacks by fire: it lays no charge, and a job given before the task is let go — the house is
    // not given up, another breach squad may take it.
    if (attacksByFire(task.company, u.id)) {
      state.breachJobs.delete(u.id);
      continue;
    }
    let job = state.breachJobs.get(u.id);
    if (!inPlay(u) || game.interior.inFight(u.id)) {
      if (job) giveUp(u, job);
      continue;
    }
    const was = job ? game.terrain.objects.find((o) => o.id === job!.buildingId) : undefined;
    // Gone in (by its hole or any way): its work there is done.
    if (job && (!was || game.interior.attackerSideIn(was.id) === side)) {
      state.breachJobs.delete(u.id);
      job = undefined;
    }
    if (!job) {
      if ((u.breachingCharges ?? 0) <= 0) continue;
      const taken = new Set([...state.breachJobs.values()].map((j) => j.buildingId));
      const near = [...houses.values()]
        .filter((h) => !taken.has(h.id))
        // On an axis of advance, only the house of an enemy it is closing on (decision 134, step 4).
        .filter((h) => !task.axes?.length || enemies.some((e) => breachableHouse(game, state, side, e)?.id === h.id && byAxis.closesOn(u, e)))
        .map((h) => ({ h, d: Math.min(...FACINGS.map((f) => game.interior.breachPoint(game, h, f)).filter((p): p is Point => !!p).map((p) => distance(u.position, p))) }))
        .filter((x) => Number.isFinite(x.d))
        .sort((a, b) => a.d - b.d)[0];
      if (!near) continue;
      job = { buildingId: near.h.id, since: game.turn, faces: [] };
      state.breachJobs.set(u.id, job);
    }
    const h = game.terrain.objects.find((o) => o.id === job!.buildingId)!;
    ordered.add(u.id);
    // At work, or its charge set: it holds by the wall.
    const set = game.interior.breachesIn(game, h, side).some((b) => b.side === side && !b.blown);
    if (set) {
      job.setOn ??= game.turn;
      // Set and not gone in by within the wait, or no enemy known in the house any more: its work there
      // is over, and it fights by the drill — by its own charge, if it goes in (the author, 2026-11-19).
      if (game.turn - job.setOn >= breach.waitTurns || !houses.has(h.id)) {
        giveUp(u, job);
        ordered.delete(u.id);
        continue;
      }
    }
    if (u.layingCharge?.type === "breach" || set) {
      holdOn(game, u.id);
      continue;
    }
    // Two tries, charges left, and the rest not waited out.
    if (job.faces.length >= 2 || (u.breachingCharges ?? 0) <= 0 || game.turn - job.since >= breach.waitTurns) {
      giveUp(u, job);
      ordered.delete(u.id);
      continue;
    }
    const face = breachFace(game, h, u, job.faces);
    const wall = face && game.interior.breachPoint(game, h, face);
    if (!face || !wall) {
      giveUp(u, job);
      ordered.delete(u.id);
      continue;
    }
    // A charge is set from the street, never from within the walls (`LAY_CHARGE_REFUSAL.insideIt`).
    const within = h.footprint.shape === "polygon" && pointInPolygon(u.position, h.footprint.points);
    if (!within && distance(u.position, wall) <= ASSAULT_RANGE_M - 2 && u.movedThisTurn === 0) {
      try {
        game.layCharge(u.id, "breach", { buildingId: h.id, facing: face });
        job.faces.push(face);
        continue;
      } catch {
        // Under fire, or not under orders: it holds where it is and tries next turn.
        holdOn(game, u.id);
        continue;
      }
    }
    // Up to the wall: 5 m out from it, on the street side.
    const c = buildingCentre(h);
    const d = distance(wall, c) || 1;
    game.setStandingOrder(u.id, { gait: "normal", destination: { x: wall.x + ((wall.x - c.x) * 5) / d, y: wall.y + ((wall.y - c.y) * 5) / d } });
  }
  return ordered;
}

/** The wall a breach squad charges: in reach of the house, nearest it, never the front door's face, not one tried. */
function breachFace(game: Game, h: MapObject, u: Unit, tried: readonly Facing[]): Facing | undefined {
  const plan = game.interior.plan(game, h);
  const door = plan.outsideDoors[0];
  const doorFace = door === undefined ? undefined : facingOf(plan, door);
  return FACINGS.map((f) => ({ f, p: game.interior.breachPoint(game, h, f) }))
    .filter((x): x is { f: Facing; p: Point } => !!x.p && x.f !== doorFace && !tried.includes(x.f) && !game.interior.breachOn(game, h, x.f, u.side))
    .sort((a, b) => distance(u.position, a.p) - distance(u.position, b.p))[0]?.f;
}

function buildingCentre(h: MapObject): Point {
  const pts = h.footprint.shape === "polygon" ? h.footprint.points : [];
  return pts.length ? { x: pts.reduce((t, p) => t + p.x, 0) / pts.length, y: pts.reduce((t, p) => t + p.y, 0) / pts.length } : { x: 0, y: 0 };
}

/**
 * Whether a force holds off assaulting a house because its side's breach
 * there is being made (`breach`): every force while the charge is not yet
 * set, and the breach squad itself until the hole is blown — it does not
 * clear (the author, 2026-11-19).
 */
function waitsForBreach(game: Game, state: DrillState | undefined, side: Side, u: Unit, target: Unit, holding: boolean, company: CompanyOrders | undefined): boolean {
  if (!state) return false;
  const h = breachableHouse(game, state, side, target);
  if (!h) return false;
  for (const [squadId, job] of state.breachJobs) {
    if (job.buildingId !== h.id) continue;
    const squad = game.getUnit(squadId);
    if (!inPlay(squad) || game.interior.inFight(squadId)) continue;
    if (squadId === u.id) return true;
    return !game.interior.breachesIn(game, h, side).some((b) => b.side === side && !b.blown);
  }
  // Found only this turn: a breach squad free to take it is given it next turn, and the rest hold for it.
  const taken = new Set([...state.breachJobs.keys()]);
  // Only for a house with a wall it can charge, and a company not holding: else no job will
  // ever come (`breachMoves` gives none while it holds), and the wait would never end.
  if (holding) return false;
  return game.units.some(
    (s) =>
      s.side === side &&
      s.breachElement &&
      !taken.has(s.id) &&
      (s.breachingCharges ?? 0) > 0 &&
      inPlay(s) &&
      !game.interior.inFight(s.id) &&
      // A squad of a platoon attacking by fire is given none (`breachMoves`): nobody waits for it.
      !attacksByFire(company, s.id) &&
      breachFace(game, h, s, []) !== undefined,
  );
}
