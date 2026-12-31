/**
 * What a bunker does to an assault (README decision 137, question 13 (a);
 * docs/underground-design.md, step 8).
 *
 * One RED fire team of four in a 6 × 4 m bunker on open ground, its exit
 * facing south; one BLUE squad of eight attacks it from 200 m. Rows:
 *
 * - **at the exit**: BLUE comes from the south, through the blind spot no
 *   loophole looks into (Knock Out a Bunker, drill 07-SQD-D9406, step 6c);
 * - **at the loopholes**: BLUE comes from the north, the bunker's front;
 * - **a house**: the same outline and the same men, a house, BLUE from the
 *   south;
 * - **buried**: a buried bunker (the author, 2026-12-31): the team below at
 *   a portal, its passage leading south; BLUE from the south (its blind
 *   spot) and from the north (its loopholes). BLUE goes in once it knows the
 *   portal, by RED's fire from it or by finding it.
 *
 * BLUE walks at it, 50 m a turn, until in the assault's last bound, and
 * assaults; the assault goes in by the way in the plan has (the bunker's
 * exit). Every combat phase RED fires at BLUE if it can. BLUE never fires:
 * the measure is the way in, as in way-round-sim. Research figures, morale
 * on. Many seeds per row.
 *
 *   npm run bunker-sim
 *   npm run bunker-sim -- --n 200
 */
import { ASSAULT_RANGE_M, Game, distance, fitSoldiers, makeInfantry, type MapObject, type Point, type Tunnel } from "../src/engine/index.js";

const args = process.argv.slice(2);
const value = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const N = Number(value("--n") ?? 200);
const TURNS = 40;
const AT: Point = { x: 0, y: 0 };

const outline = [{ x: -3, y: -2 }, { x: 3, y: -2 }, { x: 3, y: 2 }, { x: -3, y: 2 }];
const BUNKER: MapObject = { id: "b1", kind: "building", height: 2.5, footprint: { shape: "polygon", points: outline }, bunker: { exit: "south" } };
const HOUSE: MapObject = { id: "b1", kind: "building", height: 2.5, footprint: { shape: "polygon", points: outline } };

const BURIED: Tunnel = {
  id: "t1",
  side: "RED",
  legs: [{ points: [AT, { x: 0, y: 20 }, { x: 25, y: 20 }], mobility: "semiRestricted", widthM: 1 }],
  portals: [{ id: "bunker", at: AT, bunker: { exit: "south" } }, { id: "rear", at: { x: 25, y: 20 } }],
};

interface Run { won: boolean; turns: number; blueDown: number; redDown: number }

function run(seed: number, object: MapObject | "buried", from: Point): Run {
  const buried = object === "buried";
  const g = new Game({ seed, morale: true, lethality: "research", enforceC2: false, terrain: buried ? { objects: [], tunnels: [BURIED] } : { objects: [object] } });
  g.addUnit({ ...makeInfantry("RED-1", "RED", "team", AT, 4, "RED-1"), ...(buried ? { below: "t1" } : {}) });
  g.addUnit(makeInfantry("BLUE-1", "BLUE", "squad", from, 8, "BLUE-1"));
  g.beginTurn();
  let assaulted = false, turn = 0;
  for (turn = 1; turn <= TURNS; turn++) {
    const r = g.getUnit("RED-1"), b = g.getUnit("BLUE-1");
    if (b.neutralized || r.neutralized || r.surrendered || b.routing) break;
    g.advanceToPhase("movement");
    if (!assaulted) {
      const d = distance(b.position, r.position);
      if (d > ASSAULT_RANGE_M) {
        const step = Math.min(50, d - ASSAULT_RANGE_M + 5);
        const to = { x: b.position.x + ((r.position.x - b.position.x) * step) / d, y: b.position.y + ((r.position.y - b.position.y) * step) / d };
        try { g.moveUnit("BLUE-1", to, "normal"); } catch { /* pinned or out of nerve: it stays */ }
      }
    }
    g.advanceToPhase("combat");
    if (!g.interior.inFight("RED-1") && g.canEngage(r, b)) {
      try { g.fire("RED-1", "BLUE-1", { weapon: "smallArms" }); } catch { /* heads down */ }
    }
    if (!assaulted && !b.neutralized && distance(b.position, r.position) <= ASSAULT_RANGE_M) {
      try { g.assault("BLUE-1", "RED-1", 0); assaulted = g.interior.inFight("BLUE-1"); } catch { /* refused: tries again next turn */ }
    }
    g.advanceToPhase("initiative");
    if (assaulted && !g.interior.inFight("BLUE-1")) break;
  }
  const red = g.getUnit("RED-1");
  const won = red.neutralized || !!red.surrendered || fitSoldiers(red) === 0;
  return { won, turns: turn, blueDown: 8 - fitSoldiers(g.getUnit("BLUE-1")), redDown: 4 - fitSoldiers(red) };
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
console.log(`${N} runs a row: a RED fire team of four in a 6 × 4 m work, a BLUE squad of eight from 200 m; research figures.\n`);
console.log("| Case | Won | Turns to win | BLUE men down | RED men down |");
console.log("|---|---|---|---|---|");
const rows: [string, MapObject | "buried", Point][] = [
  ["bunker, at the exit", BUNKER, { x: 0, y: 200 }],
  ["bunker, at the loopholes", BUNKER, { x: 0, y: -200 }],
  ["house of that outline", HOUSE, { x: 0, y: 200 }],
  ["buried, at its passage's way", "buried", { x: 0, y: 200 }],
  ["buried, at the loopholes", "buried", { x: 0, y: -200 }],
];
for (const [name, object, from] of rows) {
  const runs: Run[] = [];
  for (let s = 1; s <= N; s++) runs.push(run(8000 + s, object, from));
  const wins = runs.filter((r) => r.won);
  console.log(`| ${name} | ${((100 * wins.length) / N).toFixed(0)}% | ${wins.length ? mean(wins.map((r) => r.turns)).toFixed(1) : "—"} | ${mean(runs.map((r) => r.blueDown)).toFixed(2)} | ${mean(runs.map((r) => r.redDown)).toFixed(2)} |`);
}
