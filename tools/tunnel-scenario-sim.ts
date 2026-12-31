/**
 * The tunnel under the field, played many times (README decision 137;
 * docs/underground-design.md, step 5b). The scenario `yokneamTunnel` as its
 * test plays it: the computer holds the tunnel for RED; BLUE's first squad
 * walks to 10 m of the field portal on a standing order and goes down it to
 * clear the tunnel once in reach. One row of what the fights below came to.
 *
 *   npm run tunnel-scenario-sim
 *   npm run tunnel-scenario-sim -- --seeds 1-100 --turns 60 --charges 0
 *   npm run tunnel-scenario-sim -- --list             (a line a seed)
 *
 * `--charges` sets RED's charges below (the scenario gives two).
 */
import { yokneamTunnelListing } from "../src/app/scenarios/yokneamTunnel.js";
import { ComputerDefender } from "../src/app/computerSide.js";
import { buildActivations } from "../src/app/hotseat.js";
import { fitSoldiers, type InteriorReport } from "../src/engine/index.js";

const args = process.argv.slice(2);
const value = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const [from, to] = (value("--seeds") ?? "1-100").split("-").map(Number) as [number, number];
const TURNS = Number(value("--turns") ?? 60);
const CHARGES = value("--charges");
const LIST = args.includes("--list");
const FIELD = { tunnelId: "t1", portalId: "field" } as const;

interface Played { reports: InteriorReport[]; downOn?: number; redFit: number }

/** One battle, as the scenario's test plays it, to the end of the fight below or `TURNS`. */
function play(seed: number, turns = TURNS, charges?: number): Played {
  const built = yokneamTunnelListing.build(seed);
  const g = built.game;
  if (charges !== undefined) g.getUnit("RED-T-1").charges = charges;
  const ai = new ComputerDefender(g, "RED", built);
  ai.plan(g);
  const portal = g.portal(FIELD)!.portal.at;
  g.setStandingOrder("BLUE-1-1", { gait: "normal", destination: { x: portal.x + 10, y: portal.y } });
  const reports: InteriorReport[] = [];
  let downOn: number | undefined;
  g.beginTurn();
  for (let turn = 0; turn < turns; turn++) {
    for (const act of buildActivations(g.initiativeOrder)) {
      if (g.phase !== act.phase) g.advanceToPhase(act.phase);
      if (act.side === "RED") {
        if (act.phase === "targeting") ai.targeting(g);
        else if (act.phase === "movement") ai.movement(g);
        else ai.combat(g);
      } else if (act.phase !== "targeting") {
        g.executeStandingOrders("BLUE");
        if (act.phase === "combat" && downOn === undefined) {
          const squad = g.getUnit("BLUE-1-1");
          if (Math.hypot(squad.position.x - portal.x, squad.position.y - portal.y) <= 25) {
            g.clearTunnel(squad.id, FIELD);
            downOn = g.turn;
          }
        }
      }
    }
    reports.push(...g.advanceToPhase("initiative").interior.filter((r) => r.buildingId === "tunnel:t1"));
    if (downOn !== undefined && g.interior.engagements.length === 0 && reports.some((r) => r.outcome)) break;
  }
  return { reports, ...(downOn !== undefined ? { downOn } : {}), redFit: fitSoldiers(g.getUnit("RED-T-1")) };
}

const outcomes: Record<string, number> = {};
let blueOut = 0, redOut = 0, found = 0, fired = 0, minutes = 0, fights = 0;
const n = to - from + 1;
for (let seed = from; seed <= to; seed++) {
  const { reports, downOn, redFit } = play(seed, TURNS, CHARGES !== undefined ? Number(CHARGES) : undefined);
  const last = reports.at(-1);
  const outcome = downOn === undefined ? "never went down" : last?.outcome ?? "not over";
  outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
  const b = reports.reduce((a, r) => a + r.attackersOut, 0), r = reports.reduce((a, x) => a + x.defendersOut, 0);
  const tf = reports.reduce((a, x) => a + (x.traps?.found ?? 0), 0), tx = reports.reduce((a, x) => a + (x.traps?.fired ?? 0), 0);
  if (downOn !== undefined) { fights++; blueOut += b; redOut += r; found += tf; fired += tx; minutes += reports.length; }
  if (LIST) console.log(`seed ${seed}: down turn ${downOn ?? "-"}, ${outcome}, ${reports.length} min, BLUE out ${b}, RED out ${r} (fit after ${redFit}), traps found ${tf} fired ${tx}`);
}
const per = (x: number) => (fights ? (x / fights).toFixed(2) : "—");
console.log(`yokneamTunnel, seeds ${from}-${to} (${n}), ${TURNS} turns at most, RED's charges ${CHARGES ?? "as the scenario gives (2)"}.`);
console.log(`Outcomes: ${Object.entries(outcomes).map(([k, v]) => `${k} ${v}`).join(", ")}`);
console.log(`A fight below: ${per(minutes)} minutes, BLUE out ${per(blueOut)}, RED out ${per(redOut)}, traps found ${per(found)}, gone off ${per(fired)}.`);
