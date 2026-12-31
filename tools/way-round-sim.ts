/**
 * What an unseen way round does to a defence (README decision 137;
 * docs/underground-design.md, step 6, question 5 (c)).
 *
 * One RED squad dug in on open ground, its position facing east, the way the
 * attack is expected; one BLUE squad of eight attacks it from 275 m east.
 * Either:
 *
 * - **over the top**: BLUE walks at it, 50 m a turn, until in the assault's
 *   last bound, and assaults; or
 * - **round under it**: BLUE goes down its own tunnel by its start line and
 *   comes up a portal RED does not know, 25 m behind the position, then
 *   assaults from there.
 *
 * Every combat phase RED fires at BLUE if it can, then BLUE assaults if it
 * is close enough. BLUE never fires: the measure is the way in, not the fire
 * and movement that a real attack would add. Research figures, morale and
 * directional cover on (decision 85). Many seeds per row.
 *
 *   npm run way-round-sim
 *   npm run way-round-sim -- --n 200 --mobility semiRestricted
 */
import { ASSAULT_RANGE_M, Game, bearingDegrees, distance, fitSoldiers, makeInfantry, type Point, type Tunnel, type TunnelMobility } from "../src/engine/index.js";

const args = process.argv.slice(2);
const value = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const N = Number(value("--n") ?? 200);
const MOBILITY = (value("--mobility") ?? "unrestricted") as TunnelMobility;
const TURNS = 30;
const RED_AT: Point = { x: 0, y: 0 };
const BLUE_AT: Point = { x: 275, y: 0 };

/** BLUE's tunnel: from beside its start line, round to 25 m behind RED's position. */
const TUNNEL: Tunnel = {
  id: "t1",
  side: "BLUE",
  legs: [{ points: [{ x: 275, y: 0 }, { x: 275, y: 40 }, { x: -25, y: 40 }, { x: -25, y: 0 }], mobility: MOBILITY }],
  portals: [{ id: "start", at: { x: 275, y: 0 } }, { id: "behind", at: { x: -25, y: 0 } }],
};

interface Run { won: boolean; turns: number; blueDown: number; redDown: number; seen: boolean }

function run(seed: number, round: boolean): Run {
  const g = new Game({ seed, morale: true, lethality: "research", enforceC2: false, terrain: { objects: [], tunnels: [TUNNEL] } });
  const red = makeInfantry("RED-1", "RED", "squad", RED_AT, 8, "RED-1");
  red.baseCover = "full";
  red.cover = "full";
  red.front = bearingDegrees(RED_AT, BLUE_AT);
  g.addUnit(red);
  g.addUnit(makeInfantry("BLUE-1", "BLUE", "squad", BLUE_AT, 8, "BLUE-1"));
  g.beginTurn();
  let won = false, turn = 0;
  for (turn = 1; turn <= TURNS; turn++) {
    const r = g.getUnit("RED-1"), b = g.getUnit("BLUE-1");
    if (b.neutralized || r.neutralized) break;
    g.advanceToPhase("movement");
    if (round && turn === 1) g.moveBelow("BLUE-1", { tunnelId: "t1", portalId: "behind" });
    else if (!b.below) {
      const d = distance(b.position, r.position);
      if (d > ASSAULT_RANGE_M) {
        const step = Math.min(50, d - ASSAULT_RANGE_M + 5);
        const to = { x: b.position.x + ((r.position.x - b.position.x) * step) / d, y: b.position.y + ((r.position.y - b.position.y) * step) / d };
        try { g.moveUnit("BLUE-1", to, "normal"); } catch { /* pinned or out of nerve: it stays */ }
      }
    }
    g.advanceToPhase("combat");
    if (!b.below && !r.neutralized && g.canEngage(r, b)) {
      try { g.fire("RED-1", "BLUE-1", { weapon: "smallArms" }); } catch { /* heads down */ }
    }
    if (!b.below && !b.neutralized && distance(b.position, r.position) <= ASSAULT_RANGE_M) {
      try { if (g.assault("BLUE-1", "RED-1", 0).defenderNeutralized) won = true; } catch { /* refused: tries again next turn */ }
    }
    if (won || g.getUnit("RED-1").neutralized) { won = true; break; }
    g.advanceToPhase("initiative");
  }
  const down = (id: string) => 8 - fitSoldiers(g.getUnit(id));
  return { won, turns: turn, blueDown: down("BLUE-1"), redDown: down("RED-1"), seen: g.knowsPortal("RED", { tunnelId: "t1", portalId: "behind" }) };
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
console.log(`${N} runs a row: a RED squad dug in facing the attack, a BLUE squad of eight from ${BLUE_AT.x} m; the tunnel ${MOBILITY}, research figures.\n`);
console.log("| Way in | Won | Turns to win | BLUE men down | RED men down | Portal found by RED |");
console.log("|---|---|---|---|---|---|");
for (const round of [false, true]) {
  const runs: Run[] = [];
  for (let s = 1; s <= N; s++) runs.push(run(7000 + s, round));
  const wins = runs.filter((r) => r.won);
  console.log(
    `| ${round ? "round under it" : "over the top"} | ${((100 * wins.length) / N).toFixed(0)}% | ${wins.length ? mean(wins.map((r) => r.turns)).toFixed(1) : "—"} | ${mean(runs.map((r) => r.blueDown)).toFixed(2)} | ${mean(runs.map((r) => r.redDown)).toFixed(2)} | ${round ? `${((100 * runs.filter((r) => r.seen).length) / N).toFixed(0)}%` : "—"} |`,
  );
}
