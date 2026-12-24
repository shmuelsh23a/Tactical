import { describe, expect, it } from "vitest";
import { REFERENCE_DRILL, limitAlong, pastLimit } from "../app/drill.js";
import type { CompanyOrder, ControlMeasure } from "../app/order.js";
import { orderDecider } from "../app/orderCommander.js";
import { orderGround } from "../app/orderedAttacker.js";
import { REFERENCE_ORDERS } from "../app/referenceOrders.js";
import { telAzekaAssaultListing as listing } from "../app/scenarios/telAzekaAssault.js";
import { DEFAULT_FIRE_CHOICES, runScenarioBattle } from "./scenarioBattle.js";

/**
 * The probable line of deployment in a whole battle (decision 134, step 4):
 * plan B's support platoon, and its assault waiting for it at the line drawn
 * 300 m short of the objective, where with none drawn it waits 200 m short of
 * the enemy.
 */
describe("the probable line of deployment, in a battle", () => {
  it("is where an order's assault waits for its support, from the order to the company", () => {
    const seed = 1000;
    const built = listing.build(seed);
    const ground = orderGround(built.game, "BLUE", built, built.reserves ?? []);
    const d = Math.hypot(ground.objective.x - ground.startLine.x, ground.objective.y - ground.startLine.y);
    const along = { x: (ground.objective.x - ground.startLine.x) / d, y: (ground.objective.y - ground.startLine.y) / d };
    const at = (m: number, left: number) => ({ x: ground.startLine.x + along.x * m + along.y * left, y: ground.startLine.y + along.y * m - along.x * left });
    const points = [at(d - 300, 450), at(d - 300, -450)];
    const B = REFERENCE_ORDERS.find((r) => r.key === "B")!.order;
    const pld: ControlMeasure = { kind: "probableLineOfDeployment", line: { name: "PLD", points } };
    const order: CompanyOrder = { ...B, execution: { ...B.execution, measures: [...B.execution.measures, pld] } };
    const line = limitAlong(points, ground.startLine, ground.objective);
    let waited = 0;
    let crossedWaiting = 0;
    const short = new Set<string>();
    runScenarioBattle(listing, seed, {
      drill: { ...REFERENCE_DRILL, scouting: { watchTurns: 1 } },
      fire: DEFAULT_FIRE_CHOICES,
      defenderFirePlan: true,
      order,
      decide: orderDecider(order, ["BLUE-1", "BLUE-2", "BLUE-3"]),
      onTurn: (g, _turn, { company }) => {
        const assault = g.units.filter((u) => u.side === "BLUE" && u.kind !== "command" && company?.platoonTasks?.get(u.id.split("-").slice(0, 2).join("-")) !== "support");
        if (company?.supportNotSet) {
          waited++;
          // None short of it at the turn before crosses it while the wait holds.
          crossedWaiting += assault.filter((u) => short.has(u.id) && pastLimit(line, u.position) > 0).length;
        }
        short.clear();
        for (const u of assault) if (pastLimit(line, u.position) <= 0) short.add(u.id);
      },
    });
    expect(waited).toBeGreaterThan(0);
    expect(crossedWaiting).toBe(0);
  }, 60_000);
});
