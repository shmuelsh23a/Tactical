import { describe, expect, it } from "vitest";
import { pointInPolygon, type Point } from "../engine/index.js";
import { REFERENCE_DRILL } from "../app/drill.js";
import type { CompanyOrder, ControlMeasure } from "../app/order.js";
import { orderDecider } from "../app/orderCommander.js";
import { orderGround } from "../app/orderedAttacker.js";
import { REFERENCE_ORDERS } from "../app/referenceOrders.js";
import { telAzekaAssaultListing as listing } from "../app/scenarios/telAzekaAssault.js";
import { DEFAULT_FIRE_CHOICES, runScenarioBattle } from "./scenarioBattle.js";

/**
 * The attack-by-fire position in a whole battle (decision 134, step 4): plan
 * D's support platoon given the attack-by-fire task, and its position drawn
 * 300 m short of the objective and 250 m to its left.
 */
describe("the attack-by-fire position, in a battle", () => {
  it("is where its platoon fires from to the end, the task offered and taken from the order", () => {
    const seed = 1000;
    const built = listing.build(seed);
    const ground = orderGround(built.game, "BLUE", built, built.reserves ?? []);
    const d = Math.hypot(ground.objective.x - ground.startLine.x, ground.objective.y - ground.startLine.y);
    const along = { x: (ground.objective.x - ground.startLine.x) / d, y: (ground.objective.y - ground.startLine.y) / d };
    const at = (m: number, left: number): Point => ({ x: ground.startLine.x + along.x * m + along.y * left, y: ground.startLine.y + along.y * m - along.x * left });
    const m = d - 300;
    const area = [at(m - 40, 310), at(m - 40, 190), at(m + 40, 190), at(m + 40, 310)];
    const D = REFERENCE_ORDERS.find((r) => r.key === "D")!.order;
    const abf: ControlMeasure = { kind: "attackByFirePosition", name: "ABF", platoon: "BLUE-1", at: { area } };
    const order: CompanyOrder = {
      ...D,
      execution: {
        ...D.execution,
        tasks: { ...D.execution.tasks, "BLUE-1": "attackByFire" },
        measures: [...D.execution.measures.filter((x) => !(x.kind === "supportByFirePosition" && x.platoon === "BLUE-1")), abf],
      },
    };
    let tasked = 0;
    const reached = new Set<string>();
    let leftIt = 0;
    let nearest = Infinity;
    const r = runScenarioBattle(listing, seed, {
      drill: { ...REFERENCE_DRILL, scouting: { watchTurns: 1 } },
      fire: DEFAULT_FIRE_CHOICES,
      defenderFirePlan: true,
      order,
      decide: orderDecider(order, ["BLUE-1", "BLUE-2", "BLUE-3"]),
      onTurn: (g, _turn, { company }) => {
        if (company?.platoonTasks?.get("BLUE-1") !== "attackByFire") return;
        tasked++;
        const mine = g.units.filter((u) => u.side === "BLUE" && u.id.startsWith("BLUE-1-") && !u.neutralized && !u.routing && !u.surrendered);
        for (const u of mine) if (pointInPolygon(u.position, area)) reached.add(u.id);
        // A squad once in it does not leave it.
        leftIt += mine.filter((u) => reached.has(u.id) && !pointInPolygon(u.position, area)).length;
        for (const u of mine) nearest = Math.min(nearest, Math.hypot(u.position.x - ground.objective.x, u.position.y - ground.objective.y));
      },
    });
    expect(r.turns).toBeGreaterThan(0);
    expect(tasked).toBeGreaterThan(0);
    expect(reached.size).toBeGreaterThan(1);
    // Once there it stays, the objective taken or not; and never closes on it.
    expect(leftIt).toBe(0);
    expect(nearest).toBeGreaterThan(200);
  }, 60_000);
});
