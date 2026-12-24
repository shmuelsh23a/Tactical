import { describe, expect, it } from "vitest";
import type { Question } from "../app/companyQuestions.js";
import { REFERENCE_DRILL } from "../app/drill.js";
import type { CompanyOrder } from "../app/order.js";
import { orderDecider } from "../app/orderCommander.js";
import { REFERENCE_ORDERS } from "../app/referenceOrders.js";
import { telAzekaAssaultListing as listing } from "../app/scenarios/telAzekaAssault.js";
import { DEFAULT_FIRE_CHOICES, runScenarioBattle } from "./scenarioBattle.js";

/** The trigger line in the harness's battle (decision 134, step 4): crossed on the way up, it lifts the fires it names. */
describe("the trigger line, in a battle", () => {
  it("lifts the 81 mm mortars once the assault is past it, and the commander is told", () => {
    const A = REFERENCE_ORDERS.find((r) => r.key === "A")!.order;
    // Across the approach, from BLUE's start (y about 930) to the enemy (about 480).
    const order: CompanyOrder = {
      ...A,
      execution: { ...A.execution, measures: [...A.execution.measures, { kind: "triggerLine", weapon: "mortar", line: { name: "TL 1", points: [{ x: 0, y: 700 }, { x: 1200, y: 700 }] } }] },
    };
    const decide = orderDecider(order, ["BLUE-1", "BLUE-2", "BLUE-3"]);
    const told: number[] = [];
    let crossed = Infinity;
    runScenarioBattle(listing, 1000, {
      drill: REFERENCE_DRILL,
      fire: DEFAULT_FIRE_CHOICES,
      defenderFirePlan: true,
      order,
      decide: Object.assign((q: Question) => {
        if (q.ask.includes("crossed your trigger line for the 81 mm mortars")) told.push(q.turn);
        return decide(q);
      }, decide),
      // Past it: a squad of an assaulting platoon (plan A gives every one the assault), not a scout.
      onTurn: (g, _turn, { company }) => {
        const scouts = company?.scouts ?? new Map();
        if (g.units.some((u) => u.side === "BLUE" && u.kind === "infantry" && !u.neutralized && !scouts.has(u.id) && u.position.y < 700)) crossed = Math.min(crossed, g.turn);
      },
    });
    expect(told.length).toBeGreaterThan(0);
    // Not before a squad was past it.
    expect(Math.min(...told)).toBeGreaterThanOrEqual(crossed);
  }, 60_000);
});
