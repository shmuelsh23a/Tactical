// The trigger line trace (docs/balance.md, *The trigger line*): what a line lifting every weapon `short` m short of the objective takes away and spares,
// against the same battles with none: the attacker's missions, its men its own indirect fire hits, and the enemy's men that fire hits.
// npx vite-node tools/tl-trace.ts -- <plan> <m short> <first seed> <battles>, e.g. A 250 1000 40
// With a fire support coordination measure's type after them (and an area's half side, 150 m unless given), that measure is drawn there in the
// line's place (docs/balance.md, *The fire support coordination measures*), as `jev-sim --fscm <type>:<m short>[:<half side>]` draws it:
// npx vite-node tools/tl-trace.ts -- A 300 1000 200 coordinatedFireLine
import { REFERENCE_DRILL } from "../src/app/drill.js";
import { FSCM_LINES, FSCM_TYPE_LIST, type CompanyOrder, type ControlMeasure, type FscmType } from "../src/app/order.js";
import { orderDecider } from "../src/app/orderCommander.js";
import { orderGround } from "../src/app/orderedAttacker.js";
import { REFERENCE_ORDERS } from "../src/app/referenceOrders.js";
import { telAzekaAssaultListing as listing } from "../src/app/scenarios/telAzekaAssault.js";
import { DEFAULT_FIRE_CHOICES, runScenarioBattle } from "../src/sim/scenarioBattle.js";
import type { Game } from "../src/engine/index.js";
const args = process.argv.slice(2).filter((a) => a !== "--");
const key = args[0] ?? "A", short = Number(args[1] ?? 250), from = Number(args[2] ?? 1000), n = Number(args[3] ?? 40);
const fscm = args[4] as FscmType | undefined, half = Number(args[5] ?? 150);
if (fscm !== undefined && !FSCM_TYPE_LIST.includes(fscm)) throw new Error(`tl-trace: the fifth argument is one of ${FSCM_TYPE_LIST.join(", ")}`);
const R = REFERENCE_ORDERS.find((r) => r.key === key)!.order;
for (const withLine of [false, true]) {
  let wins = 0, missions = 0, own = 0, enemy = 0;
  for (let seed = from; seed < from + n; seed++) {
    const built = listing.build(seed);
    const ground = orderGround(built.game, "BLUE", built, built.reserves ?? []);
    const d = Math.hypot(ground.objective.x - ground.startLine.x, ground.objective.y - ground.startLine.y);
    const al = { x: (ground.objective.x - ground.startLine.x) / d, y: (ground.objective.y - ground.startLine.y) / d };
    const at = (k: number, left: number) => ({ x: ground.startLine.x + al.x * k + al.y * left, y: ground.startLine.y + al.y * k - al.x * left });
    const c = d - short;
    const drawn: ControlMeasure = !fscm
      ? { kind: "triggerLine", line: { name: "TL", points: [at(c, 450), at(c, -450)] } }
      : FSCM_LINES.includes(fscm)
        ? { kind: "fscm", type: fscm, line: { name: fscm, points: [at(c, 450), at(c, -450)] } }
        : { kind: "fscm", type: fscm, area: [at(c - half, half), at(c - half, -half), at(c + half, -half), at(c + half, half)] };
    const order: CompanyOrder = withLine ? { ...R, execution: { ...R.execution, measures: [...R.execution.measures, drawn] } } : R;
    let tapped: Game | undefined;
    const r = runScenarioBattle(listing, seed, {
      drill: { ...REFERENCE_DRILL, scouting: { watchTurns: 1 } },
      fire: DEFAULT_FIRE_CHOICES,
      defenderFirePlan: true,
      order,
      decide: orderDecider(order, ["BLUE-1", "BLUE-2", "BLUE-3"]),
      // Tapped from the first turn's close: the attacker fires nothing in the first turn.
      onTurn: (g) => {
        if (tapped) return;
        tapped = g;
        const advance = g.advanceToPhase.bind(g);
        g.advanceToPhase = ((phase: Parameters<Game["advanceToPhase"]>[0]) => {
          const out = advance(phase);
          for (const f of out.resolved ?? [])
            if (f.side === "BLUE")
              for (const t of f.blast.targets) {
                if (!t.newCasualties) continue;
                if (g.getUnit(t.unitId).side === "BLUE") own += t.newCasualties;
                else enemy += t.newCasualties;
              }
          return out;
        }) as Game["advanceToPhase"];
      },
    });
    if (r.winner === "BLUE") wins++;
    missions += r.missions.BLUE;
  }
  const a = (x: number) => (x / n).toFixed(2);
  console.log(`${key} ${withLine ? `${fscm ?? "line"} ${short} m short` : "none"}, seeds ${from}-${from + n - 1}: won ${wins}/${n}; BLUE missions ${a(missions)} a battle; BLUE's men hit by its own indirect fire ${a(own)}, RED's ${a(enemy)}`);
}
