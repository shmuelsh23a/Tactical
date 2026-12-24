import { describe, expect, it, vi } from "vitest";
import { Game, makeCommandGroup, makeInfantry, type Point, type Terrain } from "../engine/index.js";
import { askAttackerFire } from "./askedCompany.js";
import { FSCM_TYPES } from "./chart.js";
import { FSCM_MEANING_HE } from "./chartText.js";
import { ScriptedCompany, type CompanyFscm } from "./company.js";
import { CLEARED_BY, type Question } from "./companyQuestions.js";
import { drawnOnlyMeasures, measuresInForce, validateOrder, type CompanyOrder, type ControlMeasure, type FscmType } from "./order.js";
import { orderFscms } from "./orderTask.js";
import { REFERENCE_ORDERS } from "./referenceOrders.js";
import { fireAnswer } from "./ruleCommander.js";

/**
 * The fire support coordination measures (decision 128; decision 134, step
 * 4), as FM 3-09 (2024) appendix B defines them. Restrictive: a no-fire area,
 * "into which fires or their effects are prohibited" (B-33), save "when an
 * enemy force within the NFA engages a friendly force"; a restrictive fire
 * area, into which fires past its restrictions "will not be delivered" (B-36);
 * a restrictive fire line, which "prohibits fires or their effects from
 * crossing" (B-39). Permissive: a coordinated fire line, beyond which fire
 * support "may fire at any time … without additional coordination" (B-2);
 * the FSCL, for "the expeditious attack of surface targets of opportunity
 * beyond" it (B-5); a free-fire area, "into which any weapon system may
 * fire without additional coordination" (B-13); and the kill box (B-25).
 * The company goes up from y 0 to an enemy at y 600.
 */
const flat: Terrain = { objects: [] };
const objective: Point = { x: 0, y: 600 };
const start: Point = { x: 0, y: 0 };
const across = (y: number): Point[] => [
  { x: -500, y },
  { x: 500, y },
];
const box = (c: Point, r: number): Point[] => [
  { x: c.x - r, y: c.y - r },
  { x: c.x + r, y: c.y - r },
  { x: c.x + r, y: c.y + r },
  { x: c.x - r, y: c.y + r },
];
const A = REFERENCE_ORDERS.find((r) => r.key === "A")!.order;
const withM = (...ms: ControlMeasure[]): CompanyOrder => ({ ...A, execution: { ...A.execution, measures: [...A.execution.measures, ...ms] } });
const fscmLine = (type: FscmType, y: number): ControlMeasure => ({ kind: "fscm", type, line: { name: "FSCM", points: across(y) } });
const fscmArea = (type: FscmType, at: Point, r = 60): ControlMeasure => ({ kind: "fscm", type, area: box(at, r) });
const LINES: FscmType[] = ["coordinatedFireLine", "fireSupportCoordinationLine", "restrictiveFireLine"];
const of = (type: FscmType, at: Point): ControlMeasure => (LINES.includes(type) ? fscmLine(type, at.y) : fscmArea(type, at));

describe("the fire support coordination measures: in the order", () => {
  it("are in force, every type and any number of each, a line or an area as the type is drawn", () => {
    const o = withM(...FSCM_TYPES.map((t) => of(t, { x: 0, y: 500 })), fscmArea("noFireArea", { x: 200, y: 200 }));
    expect(validateOrder(o, ["BLUE-1", "BLUE-2", "BLUE-3"])).toEqual([]);
    expect(drawnOnlyMeasures(o)).toEqual([]);
    expect(measuresInForce(o).filter((m) => m.kind === "fscm")).toHaveLength(FSCM_TYPES.length + 1);
  });

  it("are refused drawn the wrong way, or of a type that is none", () => {
    const codes = (m: ControlMeasure) => validateOrder(withM(m), ["BLUE-1", "BLUE-2", "BLUE-3"]).map((p) => p.code);
    expect(codes({ kind: "fscm", type: "coordinatedFireLine", area: box(objective, 50) } as ControlMeasure)).toEqual(["measureNoPlace"]);
    expect(codes({ kind: "fscm", type: "noFireArea", line: { name: "x", points: across(300) } } as ControlMeasure)).toEqual(["measureNoPlace"]);
    expect(codes({ kind: "fscm", type: "noFireArea" } as ControlMeasure)).toEqual(["measureNoPlace"]);
    expect(codes({ kind: "fscm", type: "freeFireLine", line: { name: "x", points: across(300) } } as unknown as ControlMeasure)).toEqual(["shape"]);
  });

  it("reach inside an area, and beyond a line toward the objective; three restrict, four permit", () => {
    const read = orderFscms(withM(fscmArea("noFireArea", { x: 0, y: 300 }), fscmLine("coordinatedFireLine", 400)), start, objective);
    expect(read.map((f) => [f.type, f.restrictive])).toEqual([
      ["noFireArea", true],
      ["coordinatedFireLine", false],
    ]);
    expect([{ x: 0, y: 300 }, { x: 0, y: 380 }, { x: 200, y: 300 }].map((p) => read[0]!.covers(p))).toEqual([true, false, false]);
    expect([390, 400, 410].map((y) => read[1]!.covers({ x: 0, y }))).toEqual([false, false, true]);
    const restrictive = FSCM_TYPES.filter((t) => orderFscms(withM(of(t, { x: 0, y: 500 })), start, objective)[0]!.restrictive);
    expect(restrictive).toEqual(["restrictiveFireLine", "noFireArea", "restrictiveFireArea"]);
  });

  it("each says on the chart what it does", () => {
    for (const t of FSCM_TYPES) expect(FSCM_MEANING_HE[t], t).toBeTruthy();
  });
});

describe("the fire support coordination measures: the company's", () => {
  const c = () => new ScriptedCompany(new Game({ seed: 1 }), "BLUE", objective, [objective], {}, { terrain: flat, width: 1000, height: 1000 });
  const set = (...ms: ControlMeasure[]) => {
    const co = c();
    co.setFscms(orderFscms(withM(...ms), start, objective));
    return co;
  };
  const red: Point = { x: 0, y: 600 };

  it("refuses fire into a no-fire area unless the enemy there fires on the squads, into a restrictive fire area, and across a restrictive fire line", () => {
    expect(set(fscmArea("noFireArea", red)).fireRefusedAt(red)).toBe(true);
    expect(set(fscmArea("noFireArea", red)).fireRefusedAt(red, true)).toBe(false);
    expect(set(fscmArea("restrictiveFireArea", red)).fireRefusedAt(red, true)).toBe(true);
    expect(set(fscmLine("restrictiveFireLine", 500)).fireRefusedAt(red, true)).toBe(true);
    expect(set(fscmLine("restrictiveFireLine", 500)).fireRefusedAt({ x: 0, y: 450 })).toBe(false);
    // Nor anywhere else, nor with none drawn.
    expect(set(fscmArea("noFireArea", { x: 300, y: 300 })).fireRefusedAt(red)).toBe(false);
    expect(c().fireRefusedAt(red)).toBe(false);
  });

  it("clears fire beyond a coordinated fire line or an FSCL, inside a free-fire area or a kill box, and only there", () => {
    for (const t of ["coordinatedFireLine", "fireSupportCoordinationLine", "freeFireArea", "killBox"] as FscmType[]) {
      const co = set(of(t, { x: 0, y: 550 }));
      expect(co.fireClearedAt(red), t).toBe(t);
      expect(co.fireRefusedAt(red), t).toBe(false);
      expect(co.fireClearedAt({ x: 0, y: 300 }), t).toBeUndefined();
    }
    expect(set(fscmArea("noFireArea", red)).fireClearedAt(red)).toBeUndefined();
  });

  it("never opens a restrictive measure by a permissive one over it", () => {
    for (const restrictive of [fscmArea("restrictiveFireArea", red, 40), fscmArea("noFireArea", red, 40), fscmLine("restrictiveFireLine", 500)]) {
      const co = set(fscmArea("freeFireArea", red, 200), restrictive);
      expect(co.fireRefusedAt(red)).toBe(true);
    }
  });
});

describe("the fire support coordination measures: the fire question", () => {
  // A squad 240 m from the enemy it is assaulting, under fire from him; `quiet`: fired on a turn before last, so known and not firing now.
  function fired(fscms: CompanyFscm[], opts: { priority?: Point; quiet?: boolean } = {}) {
    const g = new Game({
      seed: 3,
      trackIntel: true,
      enforceC2: false,
      fireSupport: { BLUE: [{ weapon: "mortar", missions: 20, roundsForEffect: 8, tubes: 4 }] },
    });
    g.addUnit(makeCommandGroup("BLUE-COY", "BLUE", "company", { x: 0, y: 100 }));
    const blue = g.addUnit(makeInfantry("BLUE-1-1", "BLUE", "squad", { x: 0, y: 380 }, 9));
    const red = g.addUnit(makeInfantry("R", "RED", "squad", { x: 30, y: 620 }, 9));
    const c = new ScriptedCompany(g, "BLUE", objective, [objective], {}, { terrain: flat, width: 1000, height: 1000 });
    c.setFscms(fscms);
    g.beginTurn();
    g.advanceToPhase("combat");
    g.fire(red.id, blue.id, { weapon: "smallArms" });
    if (opts.quiet) {
      g.advanceToPhase("initiative");
      g.advanceToPhase("combat");
    }
    g.advanceToPhase("initiative");
    if (opts.priority) c.orders(g, { go: true });
    g.advanceToPhase("targeting");
    const calls = vi.spyOn(g, "callForFire");
    const asked: Question[] = [];
    askAttackerFire(g, "BLUE", c, { missions: 0, smoke: 0 }, (q) => {
      asked.push(q as Question);
      return q.options.find((o) => o.id === "priority" || o.id === "R")?.id ?? "hold";
    }, opts.priority ? [objective] : [], opts.priority);
    return { calls, asked, option: (id: string) => asked.flatMap((q) => q.options).find((o) => o.id === id) };
  }
  const read = (...ms: ControlMeasure[]) => orderFscms(withM(...ms), start, objective);

  it("asks as before with none drawn", () => {
    const plain = fired([]);
    expect(plain.calls).toHaveBeenCalledTimes(1);
    expect(plain.asked[0]!.ask).not.toContain("coordination");
    expect(plain.asked.flatMap((q) => q.options).every((o) => !o.label.includes(CLEARED_BY) && !o.label.includes("no-fire area"))).toBe(true);
  });

  it("does not offer a mark in a restrictive fire area or beyond a restrictive fire line, and says why", () => {
    for (const m of [fscmArea("restrictiveFireArea", { x: 30, y: 620 }), fscmLine("restrictiveFireLine", 500)]) {
      const f = fired(read(m));
      expect(f.calls).not.toHaveBeenCalled();
      expect(f.option("R")).toBeUndefined();
    }
    // A restrictive measure somewhere else refuses nothing, and the question says what the measures do.
    const elsewhere = fired(read(fscmArea("restrictiveFireArea", { x: 400, y: 200 })));
    expect(elsewhere.calls).toHaveBeenCalledTimes(1);
    expect(elsewhere.asked[0]!.ask).toContain("fire support coordination measures hold");
  });

  it("offers a mark in a no-fire area only while it fires on the squads, and says so", () => {
    const nfa = read(fscmArea("noFireArea", { x: 30, y: 620 }));
    const defending = fired(nfa);
    expect(defending.option("R")?.label).toContain("in your no-fire area: fire on it only to defend your squads");
    expect(fired(nfa, { quiet: true }).option("R")).toBeUndefined();
    expect(fired([], { quiet: true }).option("R")).toBeDefined();
  });

  it("keeps the priority target out of a restrictive measure, whoever fires from it", () => {
    const offered = (f: ReturnType<typeof fired>) => f.option("priority") !== undefined;
    expect(offered(fired([], { priority: objective }))).toBe(true);
    expect(offered(fired(read(fscmArea("noFireArea", objective)), { priority: objective }))).toBe(false);
    expect(offered(fired(read(fscmLine("restrictiveFireLine", 500)), { priority: objective }))).toBe(false);
  });

  it("does not offer a mark a restrictive measure refuses, though a permissive one over it clears it", () => {
    const f = fired(read(fscmArea("killBox", { x: 30, y: 620 }, 200), fscmArea("restrictiveFireArea", { x: 30, y: 620 }, 40)));
    expect(f.option("R")).toBeUndefined();
    expect(f.calls).not.toHaveBeenCalled();
  });

  it("tags a mark beyond a coordinated fire line as cleared, by the measure's type", () => {
    expect(fired(read(fscmLine("coordinatedFireLine", 500))).option("R")?.label).toContain(`${CLEARED_BY} coordinated fire line`);
    expect(fired(read(fscmArea("killBox", { x: 30, y: 620 }))).option("R")?.label).toContain(`${CLEARED_BY} kill box`);
    expect(fired(read(fscmLine("coordinatedFireLine", 700))).option("R")?.label).not.toContain(CLEARED_BY);
  });
});

describe("the fire support coordination measures: the order's fire", () => {
  // A mark not sure and on no planned target: the doctrine policy holds fire on it, unless a measure clears it.
  const q = (label: string): Question => ({
    id: "fire.5",
    turn: 5,
    kind: "choice",
    ask: "Fire on which?",
    view: "The company has gone in.",
    options: [
      { id: "R", label: label },
      { id: "hold", label: "hold fire this turn" },
    ],
  });
  const unsure = "R (infantry) at (30, 620), sure to ±120 m, last seen turn 3: it may have moved";

  it("fires on a mark a permissive measure clears, planned or not, sure or not", () => {
    expect(fireAnswer(q(unsure), "doctrine")).toBe("hold");
    expect(fireAnswer(q(`${unsure}, ${CLEARED_BY} free-fire area`), "doctrine")).toBe("R");
    expect(fireAnswer(q(unsure), "sureMarks")).toBe("hold");
    expect(fireAnswer(q(`${unsure}, ${CLEARED_BY} coordinated fire line`), "sureMarks")).toBe("R");
  });

  it("still not on its own squads", () => {
    expect(fireAnswer(q(`${unsure}, ${CLEARED_BY} free-fire area — DANGER CLOSE: your nearest squad is 40 m from it`), "doctrine")).toBe("hold");
  });
});
