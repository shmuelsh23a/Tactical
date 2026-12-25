import { describe, expect, it } from "vitest";
import { Game, makeInfantry, type Point, type Terrain } from "../engine/index.js";
import { HOLD_SHORT_M, SUPPORT_SET_MAX_TURNS, ScriptedCompany, type CompanyOrders } from "./company.js";
import { DRAWN_MEANING_HE } from "./chartText.js";
import { DOCTRINAL_DRILL, DrillState, drillMovement, limitAlong, pastLimit, type DrillTask, type SquadDrill } from "./drill.js";
import { refusedMeasures, validateOrder, type CompanyOrder, type ControlMeasure } from "./order.js";
import { orderDeploymentLine, orderHoldLine, orderTask } from "./orderTask.js";
import { REFERENCE_ORDERS } from "./referenceOrders.js";

/**
 * The probable line of deployment (decision 134, step 4): "All forces
 * supporting the assault force should be set in their support by fire
 * positions before the assault force crosses the probable line of deployment"
 * (ATP 3-21.10 (2026), para 2-170). The company goes up from y 0 to an enemy
 * at y 600.
 */
const flat: Terrain = { objects: [] };
const objective: Point = { x: 0, y: 600 };
const start: Point = { x: 0, y: 0 };
const trained: SquadDrill = { ...DOCTRINAL_DRILL, fireTeams: undefined };
const lineAt = (y: number): Point[] => [
  { x: -400, y },
  { x: 400, y },
];

describe("the probable line of deployment: the company's wait for its support", () => {
  // BLUE-1 on support, out of reach of the enemy; BLUE-2 the assault, `at`.
  function field(at: Point) {
    const g = new Game({ seed: 3, trackIntel: true, enforceC2: false });
    g.addUnit(makeInfantry("BLUE-1-1", "BLUE", "squad", { x: 0, y: 0 }, 9));
    const assault = g.addUnit(makeInfantry("BLUE-2-1", "BLUE", "squad", at, 9));
    const red = g.addUnit(makeInfantry("R", "RED", "squad", { x: 0, y: 600 }, 9));
    const c = new ScriptedCompany(g, "BLUE", objective, [objective], {}, { terrain: flat, width: 1000, height: 1000 });
    g.beginTurn();
    g.advanceToPhase("combat");
    g.fire(red.id, assault.id, { weapon: "smallArms" });
    g.advanceToPhase("initiative");
    c.setPlatoonTask("BLUE-1", "support");
    return { g, c };
  }
  const turn = (g: Game, c: ScriptedCompany): CompanyOrders => {
    const o = c.orders(g, { go: true });
    g.advanceToPhase("summary");
    g.advanceToPhase("movement");
    return o;
  };

  it("is waited at, and the hold short of the enemy still given, for a squad already past it", () => {
    const { g, c } = field({ x: 60, y: 420 });
    c.setDeploymentLine(() => false);
    const o = c.orders(g, { go: true });
    expect(o.supportNotSet).toBe(true);
    expect(o.holdShort).toBe(true);
    // With none drawn, the wait is the hold short, as before.
    c.setDeploymentLine(undefined);
    expect(c.orders(g, { go: true })).toMatchObject({ holdShort: true });
    expect(c.orders(g, { go: true }).supportNotSet).toBeUndefined();
  });

  it("counts the turns waited by a squad at the line, far from the enemy, and gives up as before", () => {
    const pld = limitAlong(lineAt(310), start, objective);
    const run = (atIt: boolean) => {
      const { g, c } = field({ x: 60, y: 300 });
      c.setDeploymentLine(atIt ? orderDeploymentLine({ probableLineOfDeployment: pld }) : () => false);
      return Array.from({ length: SUPPORT_SET_MAX_TURNS + 1 }, () => !!turn(g, c).supportNotSet);
    };
    expect(run(true).at(-1)).toBe(false);
    expect(run(true).slice(0, SUPPORT_SET_MAX_TURNS)).toEqual(Array(SUPPORT_SET_MAX_TURNS).fill(true));
    // Not at a line the order draws, and 300 m from the enemy: not waiting at the line, so no turn counts.
    expect(run(false).at(-1)).toBe(true);
  });
});

describe("the probable line of deployment: the drill's", () => {
  const pld = limitAlong(lineAt(350), start, objective);
  function march(orders: Partial<CompanyOrders>, turns = 8) {
    const g = new Game({ seed: 3, trackIntel: false, enforceC2: false });
    const assault = g.addUnit(makeInfantry("BLUE-2-1", "BLUE", "squad", { x: 0, y: 200 }, 9));
    const support = g.addUnit(makeInfantry("BLUE-1-1", "BLUE", "squad", { x: 150, y: 300 }, 9));
    g.addUnit(makeInfantry("R", "RED", "squad", { x: 0, y: 650 }, 9));
    g.beginTurn();
    const company: CompanyOrders = {
      scouts: new Map(),
      scoutsLieUp: true,
      hold: false,
      waitAt: new Map(),
      fallBackTo: start,
      arriveTogether: false,
      platoonOf: new Map([
        ["BLUE-2-1", "BLUE-2"],
        ["BLUE-1-1", "BLUE-1"],
      ]),
      platoonTasks: new Map([["BLUE-1", "support"]]),
      ...orders,
    };
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company, probableLineOfDeployment: pld };
    const state = new DrillState();
    let furthest = -Infinity;
    for (let t = 0; t < turns; t++) {
      g.advanceToPhase("movement");
      drillMovement(g, task, trained, state);
      furthest = Math.max(furthest, pastLimit(pld, assault.position));
      g.advanceToPhase("initiative");
    }
    return { furthest, assault, support };
  }

  it("is not crossed by the assault while its support is not set", () => {
    const held = march({ supportNotSet: true });
    expect(held.furthest).toBeLessThanOrEqual(0);
    expect(pastLimit(pld, held.assault.position)).toBeGreaterThan(-40);
  });

  it("is gone on over without a stop once it is set, or by a company that never waits", () => {
    expect(march({}).furthest).toBeGreaterThan(50);
  });

  it("holds no supporting force", () => {
    const { support } = march({ supportNotSet: true });
    const alone = march({});
    expect(support.position).toEqual(alone.support.position);
  });
});

describe("the probable line of deployment: in the order", () => {
  const A = REFERENCE_ORDERS.find((r) => r.key === "A")!.order;
  const pld = (y: number, name = "PLD"): ControlMeasure => ({ kind: "probableLineOfDeployment", line: { name, points: lineAt(y) } });
  const withM = (...ms: ControlMeasure[]): CompanyOrder => ({ ...A, execution: { ...A.execution, measures: [...A.execution.measures, ...ms] } });

  it("is refused with no line, as a phase line is: there is nothing to hold the assault at", () => {
    const bare = { kind: "probableLineOfDeployment" } as unknown as ControlMeasure;
    expect(validateOrder(withM(bare)).map((p) => p.code)).toEqual(["measureNoPlace"]);
    for (const [i, points] of [[], [{ x: 0, y: 350 }]].entries())
      expect(validateOrder(withM({ kind: "probableLineOfDeployment", line: { name: `PLD ${i}`, points } })).length, `${points.length} points`).toBeGreaterThan(0);
    expect(validateOrder(withM(pld(350)))).toEqual([]);
  });

  it("says on the chart how long the assault waits at it, as the company does", () => {
    expect(DRAWN_MEANING_HE.probableLineOfDeployment).toContain(`${SUPPORT_SET_MAX_TURNS} תורות`);
    expect(DRAWN_MEANING_HE.probableLineOfDeployment).toContain(`${HOLD_SHORT_M} מ'`);
  });

  it("is carried out one a company: a second is refused", () => {
    const [first, second] = [pld(350), pld(400, "PLD 2")];
    expect(refusedMeasures(withM(first))).toEqual([]);
    expect(refusedMeasures(withM(first, second))).toEqual([second]);
    expect(validateOrder(withM(first, second)).map((p) => [p.code, p.kind])).toEqual([["oneACompany", "probableLineOfDeployment"]]);
  });

  it("reaches the drill as a line past which is the enemy's side, and holds the assault at it for its support only", () => {
    const task = orderTask(withM(pld(350)), start, objective);
    expect(task.probableLineOfDeployment?.line).toEqual(lineAt(350));
    expect(pastLimit(task.probableLineOfDeployment!, { x: 0, y: 400 })).toBeGreaterThan(0);
    const at = orderDeploymentLine(task)!;
    expect([at({ x: 0, y: 340 }), at({ x: 0, y: 300 }), at({ x: 0, y: 360 })]).toEqual([true, false, false]);
    // Not where the assault waits for the fires to lift: a squad at it is not asked to lift them.
    expect(orderHoldLine(task)).toBeUndefined();
  });
});
