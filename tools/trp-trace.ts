// The target reference point trace (docs/balance.md, *The target reference point*): where the attacker's calls for fire land, against the plan's points and three TRPs (200 m past the objective, 150 m to either side).
// npx vite-node tools/trp-trace.ts -- <plan> <first seed> <battles>, e.g. D 1000 40
import { REFERENCE_DRILL } from "../src/app/drill.js";
import type { CompanyOrder, ControlMeasure } from "../src/app/order.js";
import { orderDecider } from "../src/app/orderCommander.js";
import { orderGround } from "../src/app/orderedAttacker.js";
import { attackerPlan } from "../src/app/computerSide.js";
import { REFERENCE_ORDERS } from "../src/app/referenceOrders.js";
import { telAzekaAssaultListing as listing } from "../src/app/scenarios/telAzekaAssault.js";
import { DEFAULT_FIRE_CHOICES, runScenarioBattle } from "../src/sim/scenarioBattle.js";
import type { Game, Point } from "../src/engine/index.js";
const args = process.argv.slice(2).filter((a) => a !== "--");
const key = args[0] ?? "D", from = Number(args[1] ?? 1000), n = Number(args[2] ?? 40);
const R = REFERENCE_ORDERS.find((r) => r.key === key)!.order;
const near = (a: Point, b: Point, r = 100) => Math.hypot(a.x - b.x, a.y - b.y) <= r;
let calls = 0, atPlan = 0, atTrp = [0, 0, 0], redNear = [0, 0, 0], redNearTurns = [0, 0, 0];
for (let seed = from; seed < from + n; seed++) {
  const built = listing.build(seed);
  const ground = orderGround(built.game, "BLUE", built, built.reserves ?? []);
  const d = Math.hypot(ground.objective.x - ground.startLine.x, ground.objective.y - ground.startLine.y);
  const al = { x: (ground.objective.x - ground.startLine.x) / d, y: (ground.objective.y - ground.startLine.y) / d };
  const at = (k: number, left: number) => ({ x: ground.startLine.x + al.x * k + al.y * left, y: ground.startLine.y + al.y * k - al.x * left });
  const trps = [at(d + 200, 0), at(d, 150), at(d, -150)];
  const ms: ControlMeasure[] = trps.map((p, i) => ({ kind: "targetReferencePoint", name: `TRP ${i}`, at: { at: p } }));
  const order: CompanyOrder = { ...R, execution: { ...R.execution, measures: [...R.execution.measures, ...ms] } };
  const plan = attackerPlan(ground.objective).planned;
  let game: Game | undefined; const seen = [false, false, false];
  runScenarioBattle(listing, seed, { drill: { ...REFERENCE_DRILL, scouting: { watchTurns: 1 } }, fire: DEFAULT_FIRE_CHOICES, defenderFirePlan: true, order, decide: orderDecider(order, ["BLUE-1", "BLUE-2", "BLUE-3"]),
    onTurn: (g) => { game = g; trps.forEach((p, i) => { if (g.units.some((u) => u.side === "RED" && !u.neutralized && near(u.position, p))) { redNearTurns[i]++; seen[i] = true; } }); } });
  seen.forEach((s, i) => s && redNear[i]++);
  for (const a of game!.toRecording().actions as any[]) {
    if (a.kind !== "callForFire" || a.side !== "BLUE") continue;
    calls++;
    if (plan.some((p) => near(p, a.target))) atPlan++;
    trps.forEach((p, i) => near(p, a.target) && atTrp[i]++);
  }
}
console.log(`${key} ${n} battles: BLUE calls ${calls}, within 100 m of a plan point ${atPlan}, of each TRP (200 past, 150 left, 150 right) ${atTrp.join(" ")}`);
console.log(`battles with a RED force within 100 m of each TRP ${redNear.join(" ")}; turns ${redNearTurns.join(" ")}`);
