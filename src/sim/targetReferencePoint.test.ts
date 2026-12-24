import { describe, expect, it } from "vitest";
import { MAX_REGISTERED_TARGETS_PER_WEAPON, type Point } from "../engine/index.js";
import { REFERENCE_DRILL } from "../app/drill.js";
import type { CompanyOrder } from "../app/order.js";
import { orderDecider } from "../app/orderCommander.js";
import { REFERENCE_ORDERS } from "../app/referenceOrders.js";
import { telAzekaAssaultListing as listing } from "../app/scenarios/telAzekaAssault.js";
import { DEFAULT_FIRE_CHOICES, runScenarioBattle } from "./scenarioBattle.js";

/** The target reference point in the harness's battle (decision 134, step 4): registered as the browser registers it. */
describe("the target reference point, in a battle", () => {
  it("is registered for the attacker's tubes before the first turn, beside the plan's own points", () => {
    const A = REFERENCE_ORDERS.find((r) => r.key === "A")!.order;
    const at: Point = { x: 333, y: 222 };
    const order: CompanyOrder = { ...A, execution: { ...A.execution, measures: [...A.execution.measures, { kind: "targetReferencePoint", name: "TRP 1", at: { at } }] } };
    let marks: Point[] | undefined;
    let held = 0;
    runScenarioBattle(listing, 1000, {
      drill: REFERENCE_DRILL,
      fire: DEFAULT_FIRE_CHOICES,
      defenderFirePlan: true,
      order,
      decide: orderDecider(order, ["BLUE-1", "BLUE-2", "BLUE-3"]),
      onTurn: (g) => {
        if (marks) return;
        const mine = g.registeredTargets.filter((t) => t.side === "BLUE");
        marks = mine.map((t) => t.at);
        held = Math.max(...[...new Set(mine.map((t) => t.weapon))].map((w) => mine.filter((t) => t.weapon === w).length));
      },
    });
    expect(marks).toContainEqual(at);
    expect(held).toBeLessThanOrEqual(MAX_REGISTERED_TARGETS_PER_WEAPON);
    expect(held).toBe(4);
  }, 60_000);
});
