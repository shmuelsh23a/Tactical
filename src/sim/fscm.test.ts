import { afterEach, describe, expect, it, vi } from "vitest";
import type { Question } from "../app/companyQuestions.js";
import { REFERENCE_DRILL } from "../app/drill.js";
import type { CompanyOrder, ControlMeasure } from "../app/order.js";
import { orderDecider } from "../app/orderCommander.js";
import { REFERENCE_ORDERS } from "../app/referenceOrders.js";
import { telAzekaAssaultListing as listing } from "../app/scenarios/telAzekaAssault.js";
import { Game, pointInPolygon, type Point } from "../engine/index.js";
import { DEFAULT_FIRE_CHOICES, runScenarioBattle } from "./scenarioBattle.js";

/** The fire support coordination measures in the harness's battle (decision 128; decision 134, step 4). */
describe("the fire support coordination measures, in a battle", () => {
  afterEach(() => vi.restoreAllMocks());
  // Over the whole enemy position: BLUE starts about y 930, the enemy holds about y 480.
  const area: Point[] = [
    { x: -200, y: 150 },
    { x: 1400, y: 150 },
    { x: 1400, y: 650 },
    { x: -200, y: 650 },
  ];
  const A = REFERENCE_ORDERS.find((r) => r.key === "A")!.order;
  function calledInto(...ms: ControlMeasure[]): { into: number; asked: string[] } {
    const order: CompanyOrder = { ...A, execution: { ...A.execution, measures: [...A.execution.measures, ...ms] } };
    const decide = orderDecider(order, ["BLUE-1", "BLUE-2", "BLUE-3"]);
    const calls = vi.spyOn(Game.prototype, "callForFire");
    const asked: string[] = [];
    runScenarioBattle(listing, 1000, {
      drill: REFERENCE_DRILL,
      fire: DEFAULT_FIRE_CHOICES,
      defenderFirePlan: true,
      order,
      decide: Object.assign((q: Question) => {
        if (q.id.startsWith("fire.")) asked.push(q.ask);
        return decide(q);
      }, decide),
    });
    const into = calls.mock.calls.filter(([side, , at]) => side === "BLUE" && pointInPolygon(at, area)).length;
    calls.mockRestore();
    return { into, asked };
  }

  it("calls no fire into a restrictive fire area over the enemy, where without it the fire goes there", () => {
    expect(calledInto().into).toBeGreaterThan(0);
    const refused = calledInto({ kind: "fscm", type: "restrictiveFireArea", name: "RFA 1", area });
    expect(refused.into).toBe(0);
  }, 120_000);
});
