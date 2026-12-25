import { describe, expect, it } from "vitest";
import type { ChartMeasure } from "./chart.js";
import { IGNORED_THEN_HE } from "./chartText.js";
import { orderProblemHe } from "./debriefText.js";
import { measureRefusals, validateOrder, type CompanyOrder, type ControlMeasure } from "./order.js";
import { defaultChoices, orderOf } from "./orderForm.js";
import { ignoredOnTheChart, orderParagraphsHe } from "./orderText.js";
import { REFERENCE_ORDERS } from "./referenceOrders.js";

/** The refusals that took the drawn-only rule's place (decision 128; the author, 2026-12-25), as a player is told them. */
const PLATOONS = ["BLUE-1", "BLUE-2", "BLUE-3"];
const order = (chart: ChartMeasure[]): CompanyOrder => orderOf({ ...defaultChoices(REFERENCE_ORDERS), chart }, "telAzekaAssault", "BLUE");
const axis = (id: string, x: number): ChartMeasure => ({ id, kind: "axisOfAdvance", name: `ציר ${id}`, points: [{ x, y: 900 }, { x, y: 400 }] });
const loa = (id: string, y: number): ChartMeasure => ({ id, kind: "limitOfAdvance", name: `קו ${id}`, points: [{ x: 200, y }, { x: 900, y }] });

describe("what a refusal says", () => {
  it("names the company's own second axis as the company's, not an empty name", () => {
    const [p] = validateOrder(order([axis("a1", 400), axis("a2", 600)]), PLATOONS);
    expect(p?.code).toBe("wayOfAdvanceNotInForce");
    expect(orderProblemHe(p!)).toContain("של כל הפלוגה");
    expect(orderProblemHe(p!)).not.toMatch(/של\s*:/);
  });

  it("tells the attack a defence's measure is the defence's", () => {
    const area = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }];
    const [p] = measureRefusals([{ kind: "battlePosition", name: "BP", platoon: "BLUE-1", area }], undefined);
    expect(orderProblemHe(p!)).toContain("אמצעי של הגנה");
  });

  it("says a fault once, though each surplus measure is refused", () => {
    const three = order([loa("l1", 300), loa("l2", 280), loa("l3", 260)]);
    expect(validateOrder(three, PLATOONS).map((p) => p.code)).toEqual(["oneLimitOfAdvance"]);
    expect(measureRefusals(three.execution.measures, three.mission.objective).filter(Boolean)).toHaveLength(2);
  });
});

describe("which objective is the company's", () => {
  const area = (x: number) => ({ area: [{ x, y: 300 }, { x: x + 80, y: 300 }, { x: x + 80, y: 380 }] });
  const objectives: ControlMeasure[] = [
    { kind: "objective", name: "FIRST", at: area(100) },
    { kind: "objective", name: "NAMED", at: area(500) },
  ];

  it("is the one the mission names, wherever it is drawn: the other is the one refused", () => {
    expect(measureRefusals(objectives, "NAMED").map((p) => p?.code)).toEqual(["oneObjective", undefined]);
    expect(measureRefusals(objectives, "NONE").map((p) => p?.code)).toEqual([undefined, "oneObjective"]);
  });
});

describe("an old recording's order, made under the drawn-only rule", () => {
  it("is shown with the measures its battle ignored marked, and an order given today with none", () => {
    const ea: ChartMeasure = { id: "e1", kind: "engagementArea", name: "שטח השמדה 1", points: [{ x: 400, y: 400 }, { x: 600, y: 400 }, { x: 600, y: 500 }] };
    const old = order([loa("l1", 300), ea]);
    expect(ignoredOnTheChart(old).size).toBe(1);
    const lines = orderParagraphsHe(old).find((p) => p.title === "מפת קרב")!.lines;
    expect(lines.filter((l) => l.includes(IGNORED_THEN_HE))).toEqual([expect.stringContaining("שטח השמדה 1")]);
    const today = order([loa("l1", 300)]);
    expect(validateOrder(today, PLATOONS)).toEqual([]);
    expect(ignoredOnTheChart(today).size).toBe(0);
    expect(orderParagraphsHe(today).find((p) => p.title === "מפת קרב")!.lines.join()).not.toContain(IGNORED_THEN_HE);
  });
});
