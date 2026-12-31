import { Game, canObserve, distance, type Side, type Unit } from "../engine/index.js";

/** The engine phases a player acts in, in turn order. */
export type ActivationPhase = "targeting" | "movement" | "combat";

/** One side acting within one phase of a turn. */
export interface Activation {
  phase: ActivationPhase;
  side: Side;
}

/** Both sides, in a fixed order, for anything that has to visit each in turn. */
export const SIDES: readonly Side[] = ["RED", "BLUE"];

/**
 * Who at the table may read a line of the live log (rules decision 17).
 *
 * The hotseat log is one list on one screen that both players read across a
 * handoff, so a line's `side` is a **colour chip, not a filter** — it says who
 * acted. What a side is *entitled* to read is this, and it is a required
 * argument of `pushLog` for the same reason the four `RecordedAction` switches
 * are exhaustive: a new log line cannot be added without saying who may see it.
 *
 * The three cases mirror `debriefView.ts`, so the live log and the debrief
 * draw the same line: the umpire's bookkeeping, a decision taken behind one's
 * own lines, and an exchange both sides were in.
 */
export type Audience =
  /** Turn structure, victory and the operator's own bookkeeping. No chip. */
  | { to: "table" }
  /**
   * Read by one side only. `by` is whose colour it carries, for the copy of a
   * shared event worded for the other side to read — "RED fired" as BLUE is
   * entitled to read it still flies RED's chip.
   */
  | { to: "side"; side: Side; by?: Side }
  /** An exchange both sides were in, in words both are entitled to. */
  | { to: "both"; by: Side };

/** The readers and the colour chip a log line takes from its audience. */
export function disclose(audience: Audience): { readers: readonly Side[]; side?: Side } {
  switch (audience.to) {
    case "table":
      return { readers: SIDES };
    case "side":
      return { readers: [audience.side], side: audience.by ?? audience.side };
    case "both":
      return { readers: SIDES, side: audience.by };
    default: {
      // Exhaustiveness: a new audience must say who reads it (decision 17).
      const never: never = audience;
      throw new Error(`Unhandled audience: ${JSON.stringify(never)}`);
    }
  }
}

/**
 * Whether `reader` may read a line — and `null` means **nobody has claimed the
 * screen yet**: a handoff, or the initiative panel between turns.
 *
 * That case is not a detail. `viewingSide` follows the *incoming* activation,
 * and the handoff screen exists because the player physically holding the
 * device at that moment is the **outgoing** one. Filtering to `viewingSide`
 * there would show him the next side's private log — the same hole, mirrored.
 * Until somebody presses "ready", only what belongs to the table is on screen.
 */
export function readableBy(entry: LogEntry, reader: Side | null): boolean {
  // `SIDES.every` rather than a length test: it says what is meant — readable
  // by everyone — without leaning on `readers` being duplicate-free.
  return reader == null
    ? SIDES.every((side) => entry.readers.includes(side))
    : entry.readers.includes(reader);
}

/** A line in the combat/event log. */
export interface LogEntry {
  id: number;
  turn: number;
  /** Whose colour the line flies — who acted, not who may read it. */
  side?: Side;
  /** The sides entitled to read the line (rules decision 17). Never empty. */
  readers: readonly Side[];
  text: string;
  kind: "info" | "move" | "fire" | "casualty" | "phase";
}

/**
 * Within a turn, every side marks its targets (in initiative order), then every
 * side moves, then every side fights — matching the document's phase order
 * while giving each side a discrete hotseat activation. Indirect fire marked in
 * the targeting phase lands on a later turn, on the way into movement.
 */
export function buildActivations(initiativeOrder: Side[]): Activation[] {
  const phases: ActivationPhase[] = ["targeting", "movement", "combat"];
  return phases.flatMap((phase) => initiativeOrder.map((side): Activation => ({ phase, side })));
}

/** Simplified spotting range for the slice (the doc's visible-enemy band). */
export const SPOT_RANGE_M = 300;

/**
 * Fog-of-war without the knowledge model: a side knows an enemy unit when any
 * of its own live units is within spotting range. Kept for a game built with
 * `trackIntel: false`, where the engine records no contacts to draw instead.
 */
export function computeRevealed(game: Game, side: Side, spotRange = SPOT_RANGE_M): Set<string> {
  const friendly = game.units.filter((u) => u.side === side && !isGone(u));
  const revealed = new Set<string>();
  for (const enemy of game.units) {
    if (enemy.side === side || isGone(enemy)) continue;
    if (friendly.some((f) => distance(f.position, enemy.position) <= spotRange)) {
      revealed.add(enemy.id);
    }
  }
  return revealed;
}

/**
 * Whether `side` has **eyes on** `unit` — any live force of its own with an
 * unobstructed line to it (rules decision 15's one sight test).
 *
 * Weaker than holding a contact, and deliberately so: seeing is not the same as
 * having *found* a force, which is a detection roll (decision 12). It is the
 * right test for something a side watches happen rather than searches out —
 * a charge it laid going off under somebody (rules decision 17).
 */
export function hasEyesOn(game: Game, side: Side, unit: Unit): boolean {
  // `canObserve` rather than `isGone`: the engine's detection roll already owns
  // the question of whether a force is in any state to be looking — a
  // neutralised squad is still drawn on the map but is not watching anything —
  // and asking it a second way here is how the two halves of one rule drift.
  return game.units.some(
    // Through the windows where either fights inside a building (decision 98).
    (u) => u.side === side && canObserve(u) && game.spots(u, unit),
  );
}

/** The board as one side is entitled to see it. */
export interface SideView {
  /**
   * What to draw: this side's own forces as they are, and each enemy force it
   * has picked up — drawn **where it was last seen**, which is not necessarily
   * where it is. Anything never detected is simply absent.
   */
  units: Unit[];
  /** Contacts whose last report is older than this turn: marks, not sightings. */
  staleIds: Set<string>;
  /**
   * How far each enemy's report may be off, in metres (one standard
   * deviation), when sightings carry location error (rules decision 51).
   * The side's own knowledge of its own estimate: it narrows as the side
   * keeps watching (decision 54). Empty without location error.
   */
  spreads: Map<string, number>;
}

/**
 * What `side` may be shown. With the knowledge model on this is the engine's
 * contact ledger — the document's own detections, reflected onto that player's
 * map — and an enemy that has moved since it was last seen keeps its mark
 * where the report put it. Without it, the flat spotting radius stands and
 * every revealed enemy is shown where it truly is.
 */
export function sideView(game: Game, side: Side): SideView {
  const own = game.units.filter((u) => u.side === side && !isGone(u));
  const staleIds = new Set<string>();

  if (!game.trackIntel) {
    const revealed = computeRevealed(game, side);
    return {
      units: [
        ...own,
        ...game.units
          .filter((u) => u.side !== side && !isGone(u) && revealed.has(u.id))
          .map((u) => outsideView(u, true)),
      ],
      staleIds,
      spreads: new Map(),
    };
  }

  const enemies: Unit[] = [];
  const spreads = new Map<string, number>();
  for (const contact of game.contactsFor(side)) {
    const truth = game.units.find((u) => u.id === contact.unitId);
    if (!truth || isGone(truth)) continue;
    const seenNow = contact.lastSeenTurn >= game.turn;
    if (!seenNow) staleIds.add(truth.id);
    const spread = game.reportSpread(side, truth.id);
    if (spread !== undefined) spreads.set(truth.id, spread);
    // With location error (rules decision 51) even a force in sight this turn
    // is drawn where its observers judged it to be, not where it stands.
    const placed = game.locationError ? { ...truth, position: { ...contact.lastKnownPosition } } : truth;
    // A copy of the *report*, not of the force: an old contact carries where it
    // was and how it looked when it was last seen, so a player cannot read a
    // force's current position — or its collapse — off a stale mark.
    enemies.push(
      outsideView(
        seenNow
          ? placed
          : {
              ...truth,
              position: { ...contact.lastKnownPosition },
              neutralized: contact.lastKnownNeutralized,
            },
        seenNow,
      ),
    );
  }
  return { units: [...own, ...enemies], staleIds, spreads };
}

/**
 * An enemy force as the other side may see it (rules decision 19): a force
 * running or giving itself up is behaviour, and can be watched; how its men
 * are holding up, what they are made of and how hard it is being suppressed
 * is not. A stale mark shows neither — the rout may have happened since.
 *
 * Without morale the force carries none of it, and is returned as it is.
 */
export function outsideView(unit: Unit, seenNow: boolean): Unit {
  if (
    !unit.soldiers?.some((s) => s.morale || s.traits) &&
    unit.suppression == null &&
    !unit.motivation &&
    !unit.experience &&
    !unit.quality &&
    !unit.observationPost &&
    unit.readiness === undefined &&
    unit.surprisedUntilTurn === undefined &&
    unit.front === undefined &&
    !unit.observationSector &&
    // Its ammunition is its own (decision 127).
    !unit.ammo &&
    !unit.ammoBearer &&
    !unit.carried &&
    unit.charges === undefined &&
    !unit.soldiers?.some((s) => s.rounds !== undefined || s.grenades !== undefined)
  ) {
    return unit;
  }
  // Nor that it is an observation post: that is its side's plan (decision 38).
  // Nor how ready it is, whether it was caught unready, or which way its
  // position faces (decisions 85 and 86): all its own.
  const {
    suppression: _s,
    // How much of it its own side's strays put on it (decision 133).
    strayedSuppression: _ss,
    motivation: _mo,
    experience: _ex,
    quality: _q,
    observationPost: _op,
    readiness: _r,
    surprisedUntilTurn: _su,
    front: _f,
    // The arc it watches is its own plan too (decision 14), and since
    // decision 85 the arc it can be caught from outside.
    observationSector: _os,
    // What it carries, and what it carries for others (decision 127).
    ammo: _am,
    ammoBearer: _ab,
    carried: _ca,
    charges: _ch,
    routing,
    surrendered,
    ...rest
  } = unit;
  return {
    ...rest,
    ...(seenNow && routing ? { routing } : {}),
    ...(seenNow && surrendered ? { surrendered } : {}),
    soldiers: unit.soldiers?.map(({ traits: _t, morale: _m, leader: _l, rounds: _rd, grenades: _gr, ...s }) => s),
  };
}

/** A destroyed vehicle is removed from play; neutralised infantry stays visible. */
export function isGone(u: Unit): boolean {
  return u.kind === "vehicle" && !!u.vehicle?.destroyed;
}

/**
 * True when `side` has no **fighting** forces left — a command group with
 * nobody to command does not keep a battle going (author, 2026-09-23; before
 * that a hidden HQ could hold a battle open for ever, docs/balance.md) — or,
 * played with morale, when it has broken (rules decision 19). A side fielding
 * nothing but command groups is judged on those. A reinforcement that came
 * this turn is not counted until the turn is under way (rules decision 123).
 */
export function sideDefeated(game: Game, side: Side): boolean {
  const units = game.judgedUnits(side);
  const fighting = units.filter((u) => u.kind !== "command");
  const judged = fighting.length > 0 ? fighting : units;
  // A force shut in below every portal sealed (decision 137) is out of the battle as surely as one put out.
  return units.length > 0 && (judged.every((u) => u.neutralized || isGone(u) || game.shutBelow(u)) || game.sideBroken(side));
}

/**
 * The defending side whose delay mission is done (rules decision 109): it was
 * to hold the attack until the end of turn `delayUntil`, that turn has
 * closed, and it has not been beaten. Null with no delay mission, or turns
 * still to hold. Called once a turn is closed, after the side-defeated check.
 */
export function delayHeld(game: Game): Side | null {
  const attacker = game.attackers[0];
  if (game.delayUntil === undefined || attacker === undefined || game.turn <= game.delayUntil) return null;
  const defender: Side = attacker === "BLUE" ? "RED" : "BLUE";
  return sideDefeated(game, defender) ? null : defender;
}

/**
 * The attacking side whose time has run out (rules decision 58): the mission
 * gave it until the end of turn `timeLimit` to win, that turn has closed, and
 * it has not. Null with no deadline, no attacker, or time still left. Called
 * once a turn is closed, after the side-defeated check: a win on the last turn
 * stands.
 */
export function outOfTime(game: Game): Side | null {
  if (game.timeLimit === undefined || game.turn <= game.timeLimit) return null;
  return game.attackers[0] ?? null;
}
