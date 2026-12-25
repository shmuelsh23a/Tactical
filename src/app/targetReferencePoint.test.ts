import { describe, expect, it } from "vitest";
import { ADJUSTMENT_RADIUS_M, MAX_REGISTERED_TARGETS_PER_WEAPON, type Point } from "../engine/index.js";
import { DRAWN_MEANING_HE } from "./chartText.js";
import { attackerPlan, ComputerDefender, tubesOf } from "./computerSide.js";
import { TRPS_A_COMPANY, refusedMeasures, validateOrder, type CompanyOrder, type ControlMeasure } from "./order.js";
import { OrderedAttacker } from "./orderedAttacker.js";
import { orderTargetReferencePoints } from "./orderTask.js";
import { REFERENCE_ORDERS } from "./referenceOrders.js";
import { telAzekaAssaultListing as listing } from "./scenarios/telAzekaAssault.js";

/**
 * The target reference point (decision 134, step 4): "an easily recognizable
 * point on the ground … used to initiate, distribute, and control fires",
 * which, approved, is designated an indirect fire target (FM 3-90 (2023) para
 * A-84): registered before the battle for every tube, beside the plan's own.
 */
const A = REFERENCE_ORDERS.find((r) => r.key === "A")!.order;
const trp = (x: number, y: number, n = 1): ControlMeasure => ({ kind: "targetReferencePoint", name: `TRP ${n}`, at: { at: { x, y } } });
const withM = (...ms: ControlMeasure[]): CompanyOrder => ({ ...A, execution: { ...A.execution, measures: [...A.execution.measures, ...ms] } });

describe("the target reference point: in the order", () => {
  it("is carried out as a point drawn, as many a company as a tube may still register; one more is refused", () => {
    expect(TRPS_A_COMPANY + attackerPlan({ x: 0, y: 0 }).planned.length).toBe(MAX_REGISTERED_TARGETS_PER_WEAPON);
    const drawn = Array.from({ length: TRPS_A_COMPANY + 1 }, (_, i) => trp(100 * i, 200, i + 1));
    const o = withM(...drawn.slice(0, TRPS_A_COMPANY));
    expect(validateOrder(o)).toEqual([]);
    expect(orderTargetReferencePoints(o)).toEqual(drawn.slice(0, TRPS_A_COMPANY).map((m) => ("at" in m && "at" in m.at ? m.at.at : undefined)));
    // Decision 128: nothing in an order is ignored, so a point past the count is refused, never dropped.
    const more = withM(...drawn);
    expect(validateOrder(more).map((p) => [p.code, p.n])).toEqual([["tooManyTargetReferencePoints", TRPS_A_COMPANY]]);
    expect(refusedMeasures(more)).toEqual(drawn.slice(TRPS_A_COMPANY));
  });

  it("is carried out as a point only: an outline is refused", () => {
    const outline = { kind: "targetReferencePoint", name: "TRP", at: { area: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }] } } as ControlMeasure;
    const o = withM(outline);
    expect(validateOrder(o).map((p) => p.code)).toEqual(["formNotYet"]);
    expect(refusedMeasures(o)).toEqual([outline]);
  });

  it("is refused with no place", () => {
    expect(validateOrder(withM({ kind: "targetReferencePoint", name: "TRP" } as unknown as ControlMeasure)).map((p) => p.code)).toEqual(["measureNoPlace"]);
  });

  it("says on the chart what it does, and how many", () => {
    expect(DRAWN_MEANING_HE.targetReferencePoint).toContain(`${ADJUSTMENT_RADIUS_M} מ'`);
    expect(DRAWN_MEANING_HE.targetReferencePoint).toContain(`עד ${TRPS_A_COMPANY}`);
  });
});

describe("the target reference point: in the battle", () => {
  function begin(order: CompanyOrder) {
    const built = listing.build(1000);
    const g = built.game;
    new ComputerDefender(g, "RED", built).plan(g);
    new OrderedAttacker(g, "BLUE", order, built, listing.brief, built.reserves ?? []);
    return g;
  }
  const marks = (g: ReturnType<typeof begin>, w: string) => g.marksHeld.filter((t) => t.side === "BLUE" && t.weapon === w).map((t) => t.at);

  it("is registered for every tube before the battle, beside the plan's points: a mission there fires for effect at once", () => {
    const at: Point[] = [
      { x: 300, y: 300 },
      { x: 800, y: 250 },
    ];
    const plain = begin(A);
    const g = begin(withM(...at.map((p, i) => trp(p.x, p.y, i + 1))));
    const tubes = tubesOf(g, "BLUE");
    expect(tubes.length).toBeGreaterThan(0);
    for (const w of tubes) {
      expect(marks(g, w)).toEqual([...marks(plain, w), ...at]);
      for (const p of at) expect(g.isOnTheMark("BLUE", w, p)).toBe(true);
    }
  });

  it("registers as many as a tube may hold with every point the order takes, and the order with one more does not play", () => {
    const points = (n: number) => withM(...Array.from({ length: n }, (_, i) => trp(200 + 100 * i, 250, i + 1)));
    const g = begin(points(TRPS_A_COMPANY));
    for (const w of tubesOf(g, "BLUE")) expect(marks(g, w)).toHaveLength(MAX_REGISTERED_TARGETS_PER_WEAPON);
    expect(() => begin(points(TRPS_A_COMPANY + 1))).toThrow();
  });
});
