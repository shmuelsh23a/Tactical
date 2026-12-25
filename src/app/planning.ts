import type { ScenarioListing } from "./scenarios/types.js";
import { LOCATION_ERROR, Rng, type Game, type Point, type Side, type Unit, distance, locationSigma, unitSeed } from "../engine/index.js";

/**
 * Pre-battle planning intelligence: where a commander is told the enemy is,
 * before anything of his own has seen it.
 *
 * It lives in the app layer because both sides of the game need it — the
 * headless harness (`sim/balance.ts`, `sim/scenarioBattle.ts`) and the
 * computer the browser plays against (`computerSide.ts`) — and the arrow
 * runs from `sim` to `app`, never back. One owner, so a seed puts the plan
 * in the same wrong place in a measured battle and a played one.
 */

/** A standard normal draw (Box–Muller). */
export function normal(rng: Rng): number {
  return Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
}

/**
 * Where an observer at `from` would put a force at `truth` (rules decision
 * 51's figures, an eye's): off along the sight line by a fifth of the range
 * and across it by the compass. Drawn from its own stream so the game's
 * rolls do not move.
 */
export function estimateFrom(rng: Rng, from: Point, truth: Point, rangeShare: number = LOCATION_ERROR.eye.rangeShare): Point {
  const range = distance(from, truth);
  const s = locationSigma(range, { ...LOCATION_ERROR.eye, rangeShare });
  const along = normal(rng) * s.along;
  const across = normal(rng) * s.across;
  const ux = range > 0 ? (truth.x - from.x) / range : 1;
  const uy = range > 0 ? (truth.y - from.y) / range : 0;
  return { x: truth.x + along * ux - across * uy, y: truth.y + along * uy + across * ux };
}

/** The mean position of a set of forces. */
const mean = (us: readonly Unit[]): Point => ({
  x: us.reduce((t, u) => t + u.position.x, 0) / us.length,
  y: us.reduce((t, u) => t + u.position.y, 0) / us.length,
});

/**
 * Where the attacking computer is told the defence is: the position's
 * centre, spoilt by an observer's error from its own start line (rules
 * decision 51), drawn from the planning stream so the battle's own rolls do
 * not move. The same brief the harness hands its attacker, so the computer
 * that comes on in the browser is the one the tables measure — and a wrong
 * plan is part of the opposition, not a handicap we invented.
 *
 * `rangeShare` is the harness's `FirePlanChoices.planningError`; left out,
 * decision 51's own figure stands. `reserves`, the scenario's (required,
 * so no caller briefs on a reserve by leaving it out): left out of where
 * the defence is (decision 105).
 */
export function briefedObjective(game: Game, attacker: Side, defender: Side, rangeShare: number | undefined, reserves: readonly string[]): Point {
  // The position held, not a reserve kept hidden behind it (decision 105): nobody briefs the attacker on that.
  const held = game.units.filter((u) => u.side === defender && u.kind !== "command" && !reserves.includes(u.id));
  const own = game.units.filter((u) => u.side === attacker && u.kind !== "command");
  if (!held.length || !own.length) return { x: 0, y: 0 };
  return estimateFrom(new Rng(unitSeed(game.seed, "#planning-error")), mean(own), mean(held), rangeShare);
}

/**
 * Where the defender is told the attack will come from: the middle of the
 * map edge its brief names (`ScenarioListing.approach`; the author,
 * 2026-12-25: the brief gives the direction only). The defence is planned
 * on it, not on where the enemy stands: "Identify likely enemy avenues of
 * approach" is the first step of building an engagement area (ATP 3-21.10
 * para 3-61). ⚠️ Ours: the edge's middle, for want of a drawn avenue.
 */
export function briefedApproach(edge: Edge, width: number, height: number): Point {
  const middle: Readonly<Record<Edge, Point>> = { north: { x: width / 2, y: 0 }, south: { x: width / 2, y: height }, west: { x: 0, y: height / 2 }, east: { x: width, y: height / 2 } };
  return { ...middle[edge] };
}

type Edge = NonNullable<ScenarioListing["approach"]>;
