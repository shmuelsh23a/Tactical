import { describe, expect, it, vi } from "vitest";
import { Game, makeCommandGroup, makeInfantry, type Point, type Terrain } from "../engine/index.js";
import { askAttackerFire, LIFTED_CLEAR_M } from "./askedCompany.js";
import { chartMeasure, chartOf, isChart, type ChartMeasure } from "./chart.js";
import { DRAWN_MEANING_HE } from "./chartText.js";
import { ScriptedCompany, triggerWeaponsOf, type CompanyTriggerLine } from "./company.js";
import { orderProblemHe } from "./debriefText.js";
import type { Question } from "./companyQuestions.js";
import { drawnOnlyMeasures, measuresInForce, validateOrder, type CompanyOrder, type ControlMeasure } from "./order.js";
import { orderTriggerLines } from "./orderTask.js";
import { REFERENCE_ORDERS } from "./referenceOrders.js";

/**
 * The trigger line (decision 134, step 4; the author, 2026-12-24: "lift fires
 * on crossing"): "a phase line used to initiate and mass fires into an
 * engagement area or an objective" (FM 3-90 (2023) para A-85), read for the
 * attack as ATP 3-21.10 (2026) para D-76 has it: "As the maneuver unit closes
 * the distance en route to the objective, the fires cease or shift." The
 * company goes up from y 0 to an enemy at y 600.
 */
const flat: Terrain = { objects: [] };
const objective: Point = { x: 0, y: 600 };
const start: Point = { x: 0, y: 0 };
const across = (y: number): Point[] => [
  { x: -500, y },
  { x: 500, y },
];
const A = REFERENCE_ORDERS.find((r) => r.key === "A")!.order;
const withM = (...ms: ControlMeasure[]): CompanyOrder => ({ ...A, execution: { ...A.execution, measures: [...A.execution.measures, ...ms] } });
const trigger = (y: number, more: Partial<Extract<ControlMeasure, { kind: "triggerLine" }>> = {}): ControlMeasure => ({
  kind: "triggerLine",
  line: { name: "קו פתיחה באש 1", points: across(y) },
  ...more,
});

describe("the trigger line: in the order", () => {
  it("is in force as a line drawn, any number a company, each with its platoon and its weapon", () => {
    const o = withM(trigger(300), trigger(400, { weapon: "lightMortar", platoon: "BLUE-2" }));
    expect(validateOrder(o, ["BLUE-1", "BLUE-2", "BLUE-3"])).toEqual([]);
    expect(drawnOnlyMeasures(o)).toEqual([]);
    expect(measuresInForce(o).filter((m) => m.kind === "triggerLine")).toHaveLength(2);
    const lines = orderTriggerLines(o, start, objective);
    expect(lines.map(({ crossed: _c, ...l }) => l)).toEqual([{ name: "קו פתיחה באש 1" }, { name: "קו פתיחה באש 1", platoon: "BLUE-2", weapon: "lightMortar" }]);
    // Crossed past it, toward the objective: not short of it, nor on it.
    expect([290, 300, 310].map((y) => lines[0]!.crossed({ x: 0, y }))).toEqual([false, false, true]);
  });

  it("is refused with no line, a weapon it does not know, or a platoon the side does not have", () => {
    const codes = (m: ControlMeasure) => validateOrder(withM(m), ["BLUE-1", "BLUE-2", "BLUE-3"]).map((p) => p.code);
    expect(codes({ kind: "triggerLine" } as ControlMeasure)).toEqual(["measureNoPlace"]);
    expect(codes(trigger(300, { weapon: "rifle" } as unknown as Partial<Extract<ControlMeasure, { kind: "triggerLine" }>>))).toEqual(["shape"]);
    expect(codes(trigger(300, { platoon: "BLUE-9" }))).toEqual(["noSuchPlatoon"]);
    // A weapon the side was not given, where the check is given the side's: it would lift nothing.
    const guns = withM(trigger(300, { weapon: "artillery" }));
    expect(validateOrder(guns, ["BLUE-1", "BLUE-2", "BLUE-3"], undefined, ["lightMortar", "mortar"]).map((p) => p.code)).toEqual(["noSuchWeapon"]);
    expect(validateOrder(guns, ["BLUE-1", "BLUE-2", "BLUE-3"], undefined, ["lightMortar", "mortar", "artillery"])).toEqual([]);
    expect(validateOrder(guns, ["BLUE-1", "BLUE-2", "BLUE-3"])).toEqual([]);
    expect(validateOrder(guns, undefined, undefined, ["mortar"]).map(orderProblemHe)).toEqual(["קו פתיחה באש: אין לצד ארטילריה"]);
  });

  it("names the weapons a side's line may lift: its allotment, the 81 mm alone with none", () => {
    const side = (fireSupport?: ConstructorParameters<typeof Game>[0]["fireSupport"]) => triggerWeaponsOf(new Game({ seed: 1, ...(fireSupport ? { fireSupport } : {}) }), "BLUE");
    expect(side()).toEqual(["mortar"]);
    expect(side({ BLUE: [{ weapon: "artillery", missions: 4, roundsForEffect: 6, tubes: 6 }, { weapon: "lightMortar", missions: 4, roundsForEffect: 8, tubes: 2 }] })).toEqual(["lightMortar", "artillery"]);
    expect(side({ BLUE: [{ weapon: "heavyMortar", missions: 4, roundsForEffect: 8, tubes: 2 }] })).toEqual([]);
  });

  it("keeps its weapon from the chart to the order and back, and a file's chart is checked for it", () => {
    const drawn: ChartMeasure = { id: "m1", kind: "triggerLine", name: "קו פתיחה באש 1", points: across(300), weapon: "mortar", platoon: "BLUE-1" };
    const m = chartMeasure(drawn);
    expect(m).toEqual({ kind: "triggerLine", line: { name: "קו פתיחה באש 1", points: across(300) }, platoon: "BLUE-1", weapon: "mortar" });
    expect(chartOf([m])).toEqual([drawn]);
    expect(isChart([drawn])).toBe(true);
    expect(isChart([{ ...drawn, weapon: "rifle" }])).toBe(false);
    expect(isChart([{ ...drawn, kind: "phaseLine" }])).toBe(false);
  });

  it("says on the chart what it does, and how far the fires shift", () => {
    expect(DRAWN_MEANING_HE.triggerLine).toContain(`${LIFTED_CLEAR_M} מ'`);
  });
});

describe("the trigger line: the company's", () => {
  // BLUE-1 assaults, BLUE-2 supports; each has a squad at `at`.
  function company(lines: CompanyTriggerLine[], at: Record<string, Point>) {
    const g = new Game({
      seed: 3,
      trackIntel: true,
      enforceC2: false,
      fireSupport: {
        BLUE: [
          { weapon: "lightMortar", missions: 20, roundsForEffect: 8, tubes: 2 },
          { weapon: "mortar", missions: 20, roundsForEffect: 8, tubes: 4 },
        ],
      },
    });
    g.addUnit(makeCommandGroup("BLUE-COY", "BLUE", "company", { x: 0, y: 0 }));
    for (const [id, p] of Object.entries(at)) g.addUnit(makeInfantry(id, "BLUE", "squad", p, 9));
    const c = new ScriptedCompany(g, "BLUE", objective, [objective], {}, { terrain: flat, width: 1000, height: 1000 });
    c.setPlatoonTask("BLUE-2", "support");
    c.setTriggerLines(lines);
    g.beginTurn();
    return { g, c };
  }
  const line = (y: number, more: Partial<CompanyTriggerLine> = {}): CompanyTriggerLine => ({ name: `TL ${y}`, crossed: (p) => p.y > y, ...more });

  it("lifts its weapon's fires once an assaulting squad is past it, and only that weapon's, once", () => {
    const { g, c } = company([line(300, { weapon: "lightMortar" })], { "BLUE-1-1": { x: 0, y: 250 } });
    expect(c.crossTriggerLines(g, ["lightMortar", "mortar"])).toEqual([]);
    expect(c.weaponLifted("lightMortar")).toBe(false);
    g.getUnit("BLUE-1-1").position = { x: 0, y: 320 };
    expect(c.crossTriggerLines(g, ["lightMortar", "mortar"])).toEqual([{ line: 0, name: "TL 300", turn: g.turn, platoon: "BLUE-1", weapon: "lightMortar" }]);
    expect([c.weaponLifted("lightMortar"), c.weaponLifted("mortar"), c.firesLifted]).toEqual([true, false, false]);
    expect(c.crossTriggerLines(g, ["lightMortar", "mortar"])).toEqual([]);
    expect(c.triggerEvents).toHaveLength(1);
  });

  it("is crossed by an assaulting platoon, or by the one it names", () => {
    const at = { "BLUE-2-1": { x: 0, y: 320 } };
    expect(company([line(300)], at).c.crossTriggerLines(company([line(300)], at).g, [])).toEqual([]);
    const named = company([line(300, { platoon: "BLUE-2" })], at);
    expect(named.c.crossTriggerLines(named.g, []).map((e) => e.platoon)).toEqual(["BLUE-2"]);
    // Not by a squad out of the fight: gone, running, or given up.
    for (const out of [{ neutralized: true }, { routing: true }, { surrendered: true }]) {
      const { g, c } = company([line(300)], { "BLUE-1-1": { x: 0, y: 320 } });
      Object.assign(g.getUnit("BLUE-1-1"), out);
      expect(c.crossTriggerLines(g, [])).toEqual([]);
    }
  });

  it("is not read where it names a weapon the side was not given: it would lift nothing", () => {
    const { g, c } = company([line(300, { weapon: "artillery" }), line(300, { weapon: "mortar" })], { "BLUE-1-1": { x: 0, y: 320 } });
    expect(c.crossTriggerLines(g, ["lightMortar", "mortar"]).map((e) => e.weapon)).toEqual(["mortar"]);
    expect(c.weaponLifted("artillery")).toBe(false);
  });

  it("lifts every fire where it names no weapon, and once each tube is lifted by its own: the assault held short goes in", () => {
    const all = company([line(300)], { "BLUE-1-1": { x: 0, y: 320 } });
    all.c.crossTriggerLines(all.g, ["lightMortar", "mortar"]);
    expect(all.c.firesLifted).toBe(true);
    const each = company([line(300, { weapon: "lightMortar" }), line(350, { weapon: "mortar" })], { "BLUE-1-1": { x: 0, y: 320 } });
    each.c.crossTriggerLines(each.g, ["lightMortar", "mortar"]);
    expect(each.c.firesLifted).toBe(false);
    each.g.getUnit("BLUE-1-1").position = { x: 0, y: 360 };
    each.c.crossTriggerLines(each.g, ["lightMortar", "mortar"]);
    expect(each.c.firesLifted).toBe(true);
  });

  it("is kept through a save: what was crossed, and what it lifted", () => {
    const { g, c } = company([line(300, { weapon: "mortar" })], { "BLUE-1-1": { x: 0, y: 320 } });
    c.crossTriggerLines(g, ["lightMortar", "mortar"]);
    const back = ScriptedCompany.restored(g, "BLUE", objective, [objective], {}, { terrain: flat, width: 1000, height: 1000 }, JSON.parse(JSON.stringify(c.snapshot())));
    back.setTriggerLines([line(300, { weapon: "mortar" })]);
    expect(back.weaponLifted("mortar")).toBe(true);
    expect(back.triggerEvents).toEqual(c.triggerEvents);
    expect(back.crossTriggerLines(g, ["lightMortar", "mortar"])).toEqual([]);
  });
});

describe("the trigger line: the fire question", () => {
  // A squad 240 m from the enemy it is assaulting, under fire from him.
  function fired(lines: CompanyTriggerLine[], priority?: Point, lifted = false, blueY = 380) {
    const g = new Game({
      seed: 3,
      trackIntel: true,
      enforceC2: false,
      fireSupport: {
        BLUE: [
          { weapon: "lightMortar", missions: 20, roundsForEffect: 8, tubes: 2 },
          { weapon: "mortar", missions: 20, roundsForEffect: 8, tubes: 4 },
        ],
      },
    });
    g.addUnit(makeCommandGroup("BLUE-COY", "BLUE", "company", { x: 0, y: 100 }));
    const blue = g.addUnit(makeInfantry("BLUE-1-1", "BLUE", "squad", { x: 0, y: blueY }, 9));
    const red = g.addUnit(makeInfantry("R", "RED", "squad", { x: 30, y: 620 }, 9));
    const c = new ScriptedCompany(g, "BLUE", objective, [objective], {}, { terrain: flat, width: 1000, height: 1000 });
    c.setTriggerLines(lines);
    g.beginTurn();
    g.advanceToPhase("combat");
    g.fire(red.id, blue.id, { weapon: "smallArms" });
    g.advanceToPhase("initiative");
    if (priority) c.orders(g, { go: true });
    g.advanceToPhase("targeting");
    c.crossTriggerLines(g, ["lightMortar", "mortar"]);
    if (lifted) c.liftFires();
    const calls = vi.spyOn(g, "callForFire");
    const asked: Question[] = [];
    askAttackerFire(g, "BLUE", c, { missions: 0, smoke: 0 }, (q) => {
      asked.push(q as Question);
      return q.options.find((o) => o.id === "priority" || o.id === "R")?.id ?? "hold";
    }, priority ? [objective] : [], priority);
    return { calls, asked };
  }
  const tl = (weapon?: "lightMortar" | "mortar"): CompanyTriggerLine => ({ name: "TL", crossed: (p) => p.y > 300, ...(weapon ? { weapon } : {}) });

  it("fires the near mark with a tube it has not lifted, and tells the commander which are lifted", () => {
    const plain = fired([]);
    expect(plain.calls.mock.calls.map((c) => c[1])).toEqual(["mortar"]);
    expect(plain.asked[0]!.ask).not.toContain("trigger line");
    const heavy = fired([tl("mortar")]);
    expect(heavy.calls.mock.calls.map((c) => c[1])).toEqual(["lightMortar"]);
    expect(heavy.asked[0]!.ask).toContain(`Your assault has crossed your trigger line for the 81 mm mortars: it fires only on a mark more than ${LIFTED_CLEAR_M} m from your squads.`);
  });

  it("keeps the priority target off a lifted tube while the squads are near it", () => {
    const offered = (f: ReturnType<typeof fired>) => f.asked.some((q) => q.options.some((o) => o.id === "priority"));
    expect(offered(fired([], objective))).toBe(true);
    expect(offered(fired([tl("mortar")], objective))).toBe(false);
  });

  it("says nothing of trigger lines when the commander lifted the fires, with none drawn", () => {
    // The squad 370 m from the enemy: a mark in depth, so there is a question to ask.
    const asked = fired([], undefined, true, 250).asked;
    expect(asked.length).toBeGreaterThan(0);
    expect(asked.every((q) => !q.ask.includes("trigger line"))).toBe(true);
  });

  it("does not offer the near mark once every tube is lifted", () => {
    expect(fired([tl()]).calls).not.toHaveBeenCalled();
    expect(fired([tl("lightMortar"), tl("mortar")]).calls).not.toHaveBeenCalled();
  });
});
