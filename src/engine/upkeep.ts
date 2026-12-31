import { Rng } from "./rng.js";
import { roll } from "./dice.js";
import type { SmokeScreen, Unit } from "./types.js";
import type { Point } from "./geometry.js";
import { CASUALTY_RULES } from "./data/casualties.js";
import { DIG_IN, RESEARCH_DIG_IN } from "./data/concealment.js";
import type { Lethality } from "./data/lethality.js";
import type { CoverState } from "./data/directFire.js";
import { refreshUnitStatus } from "./units.js";
import { betterCover } from "./terrain.js";

/**
 * Advance a wounded soldier's bleeding: from 5 nq"p the wound worsens by 1d4
 * every 5 turns. Returns total worsening damage applied across the force.
 */
export function applyBleeding(rng: Rng, units: Unit[], currentTurn: number): number {
  let applied = 0;
  for (const unit of units) {
    if (!unit.soldiers) continue;
    for (const s of unit.soldiers) {
      if (s.neutralized) continue;
      if (s.bleedingSinceTurn == null) continue;
      const elapsed = currentTurn - s.bleedingSinceTurn;
      if (elapsed > 0 && elapsed % CASUALTY_RULES.bleedingIntervalTurns === 0) {
        const dmg = roll(rng, CASUALTY_RULES.bleedingWorsenDice);
        s.damagePoints += dmg;
        applied += dmg;
        if (s.damagePoints >= CASUALTY_RULES.neutralizeThreshold) s.neutralized = true;
      }
    }
    refreshUnitStatus(unit);
  }
  return applied;
}

/** Dissipate smoke screens by one turn; returns the survivors. */
export function decaySmoke(smoke: SmokeScreen[]): SmokeScreen[] {
  for (const s of smoke) s.turnsRemaining -= 1;
  return smoke.filter((s) => s.turnsRemaining > 0);
}

/**
 * The protection a force has dug itself, after `stationaryTurns` in place.
 *
 * A force that stays put starts work after the third turn and improves a level
 * every two turns, up to the protection of a force that was behind cover to
 * begin with (rules decision 12). Nothing is dug in less time than that, and a
 * force that gets up and moves leaves the hole behind. On the research figures
 * the work takes minutes — 30 turns to a prone shelter, 90 to a foxhole
 * (decision 50).
 */
export function digInCover(stationaryTurns: number, lethality: Lethality = "document"): CoverState {
  if (lethality === "research") {
    // Minutes of digging, not turns of it (decision 50): see RESEARCH_DIG_IN.
    const work = stationaryTurns - RESEARCH_DIG_IN.startsAfterTurns;
    let reached: CoverState = "none";
    for (const l of RESEARCH_DIG_IN.levels) if (work >= l.afterWorkTurns) reached = l.cover;
    return reached;
  }
  const working = stationaryTurns - DIG_IN.startsAfterTurns;
  if (working < DIG_IN.turnsPerLevel) return "none";
  const level = Math.floor(working / DIG_IN.turnsPerLevel);
  return DIG_IN.levels[Math.min(level, DIG_IN.levels.length) - 1] ?? "none";
}

/**
 * End-of-turn unit upkeep:
 *   - a unit that was hit this turn cannot move next turn,
 *   - a unit that stayed put has another turn in position: it works on its
 *     camouflage if it was told to, and digs in once it has been there long
 *     enough. One that moved loses both (rules decision 12),
 *   - per-turn flags reset for the next turn.
 *
 * `groundCover` is what the map offers at a point — the object a force is in
 * or against (rules decision 15). A game with no map offers nothing.
 */
export function endTurnUnitUpkeep(
  units: Unit[],
  /** The ground's cover where a force stands; given the force, for what holds only for it (a buried bunker, decision 137). */
  groundCover: (at: Point, u: Unit) => CoverState = () => "none",
  preparedCover: (u: Unit) => CoverState = () => "none",
  lethality: Lethality = "document",
  /**
   * Which way a position faces once it has one (rules decision 85); absent,
   * no position is given a front. Asked only of a force with a position and
   * no front yet.
   */
  frontFor?: (u: Unit) => number | undefined,
): void {
  for (const u of units) {
    u.movementBlocked = u.hitThisTurn;

    if (u.movedThisTurn === 0) {
      u.stationaryTurns += 1;
      if (u.camouflaging) u.camouflageTurns += 1;
    } else {
      // Up and moving: the position is abandoned, and everything that was
      // *about the position* goes with it — the camouflage worked up, the hole
      // dug, and the position prepared before the battle (author, 2026-09-16;
      // rules decision 12). A prepared position is ground a force made ready,
      // not a property it carries, so it cannot be walked away with: before
      // this, a force could leave the shoulder it had prepared and take
      // partial cover 800 m into the open with it.
      u.stationaryTurns = 0;
      u.camouflageTurns = 0;
      u.camouflaging = false;
      u.baseCover = "none";
      // …and the way it faced.
      delete u.front;
    }
    // …unless it has come to ground its side prepared: an alternate position
    // (rules decision 38) is as ready as the one it left.
    u.baseCover = betterCover(u.baseCover, preparedCover(u));
    // An observation post that moved or fired is not watching any more.
    if (u.movedThisTurn > 0 || u.firedThisTurn) delete u.observationPost;
    // Whatever the ground already gave it — a prepared position, or the
    // object it stands against — or better if it has dug.
    u.cover = betterCover(
      betterCover(u.baseCover, groundCover(u.position, u)),
      digInCover(u.stationaryTurns, lethality),
    );
    if (frontFor && u.front === undefined && betterCover(u.baseCover, digInCover(u.stationaryTurns, lethality)) !== "none") {
      const front = frontFor(u);
      if (front !== undefined) u.front = front;
    }

    // Men who got up and moved are on their feet for the next shell (rules
    // decision 30); men who stayed down are still down.
    if (u.movedThisTurn > 0 && u.downUnderShelling) delete u.downUnderShelling;
    u.movedThisTurn = 0;
    u.ranThisTurn = false;
    u.firedThisTurn = false;
    u.hitThisTurn = false;
    u.underFire = false;
  }
}
