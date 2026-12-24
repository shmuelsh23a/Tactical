import { describe, expect, it } from "vitest";
import { Game, makeInfantry, pointInPolygon, type Point, type Terrain } from "../engine/index.js";
import { insideAxis, type Axis } from "./axisOfAdvance.js";
import { ScriptedCompany, type CompanyOrders } from "./company.js";
import { DOCTRINAL_DRILL, DrillState, drillCombat, drillMovement, type DrillTask, type SquadDrill } from "./drill.js";
import { drawnOnlyMeasures, validateOrder, type CompanyOrder, type ControlMeasure, type OrderTask } from "./order.js";
import { orderTask } from "./orderTask.js";
import { REFERENCE_ORDERS } from "./referenceOrders.js";

/**
 * The attack-by-fire position (decision 134, step 4): "the general position
 * from which a unit performs the tactical task of attack by fire" (FM 3-90
 * (2023) para A-46), which engages "without closing with the enemy" and "is
 * not done in conjunction with a maneuvering force" (para B-3). The company
 * goes up from y 0 to an enemy at y 600.
 */
const flat: Terrain = { objects: [] };
const objective: Point = { x: 0, y: 600 };
const start: Point = { x: 0, y: 0 };
const trained: SquadDrill = { ...DOCTRINAL_DRILL, fireTeams: undefined };
const box = (x: number, y: number): Point[] => [
  { x: x - 60, y: y - 40 },
  { x: x + 60, y: y - 40 },
  { x: x + 60, y: y + 40 },
  { x: x - 60, y: y + 40 },
];

describe("the attack-by-fire position: in the order", () => {
  const A = REFERENCE_ORDERS.find((r) => r.key === "A")!.order;
  const abf = (platoon: string, name = `ABF ${platoon}`): ControlMeasure => ({ kind: "attackByFirePosition", name, platoon, at: { area: box(250, 300) } });
  const withM = (tasks: Record<string, OrderTask>, ...ms: ControlMeasure[]): CompanyOrder => ({
    ...A,
    execution: { ...A.execution, tasks: { ...A.execution.tasks, ...tasks }, measures: [...A.execution.measures, ...ms] },
  });
  const codes = (o: CompanyOrder) => validateOrder(o, ["BLUE-1", "BLUE-2", "BLUE-3"]).map((p) => p.code);

  it("is in force, one a platoon, the first drawn", () => {
    const [first, second] = [abf("BLUE-1"), abf("BLUE-1", "ABF 2")];
    expect(drawnOnlyMeasures(withM({ "BLUE-1": "attackByFire" }, first))).toEqual([]);
    expect(drawnOnlyMeasures(withM({ "BLUE-1": "attackByFire" }, first, second))).toEqual([second]);
  });

  it("goes with the attack-by-fire task, each wanting the other", () => {
    expect(codes(withM({ "BLUE-1": "attackByFire" }, abf("BLUE-1")))).toEqual([]);
    expect(codes(withM({}, abf("BLUE-1")))).toEqual(["attackByFireNotTasked"]);
    expect(codes(withM({ "BLUE-1": "support" }, abf("BLUE-1")))).toEqual(["attackByFireNotTasked"]);
    expect(codes(withM({ "BLUE-1": "attackByFire" }))).toEqual(["attackByFireNoPosition"]);
  });

  it("reaches the drill as its platoon's outline", () => {
    const task = orderTask(withM({ "BLUE-1": "attackByFire" }, abf("BLUE-1")), start, objective);
    expect(task.attackByFirePositions).toEqual({ "BLUE-1": box(250, 300) });
    expect(task.supportPositions).toBeUndefined();
  });
});

describe("the attack-by-fire position: not the assault's support", () => {
  // BLUE-1 out of reach of the enemy; BLUE-2 the assault, under fire, near him.
  function field(task: "support" | "attackByFire") {
    const g = new Game({ seed: 3, trackIntel: true, enforceC2: false });
    g.addUnit(makeInfantry("BLUE-1-1", "BLUE", "squad", { x: 0, y: 0 }, 9));
    const assault = g.addUnit(makeInfantry("BLUE-2-1", "BLUE", "squad", { x: 60, y: 420 }, 9));
    const red = g.addUnit(makeInfantry("R", "RED", "squad", { x: 0, y: 600 }, 9));
    const c = new ScriptedCompany(g, "BLUE", objective, [objective], {}, { terrain: flat, width: 1000, height: 1000 });
    g.beginTurn();
    g.advanceToPhase("combat");
    g.fire(red.id, assault.id, { weapon: "smallArms" });
    g.advanceToPhase("initiative");
    c.setPlatoonTask("BLUE-1", task);
    return { g, c };
  }

  it("does not hold the assault short for it to be set, as a support platoon does", () => {
    const supported = field("support");
    expect(supported.c.orders(supported.g, { go: true }).holdShort).toBe(true);
    const byFire = field("attackByFire");
    expect(byFire.c.orders(byFire.g, { go: true }).holdShort).toBeUndefined();
  });
});

describe("the attack-by-fire position: the drill's", () => {
  const area = box(250, 300);
  function march(job: "attackByFire" | "support", turns = 14, axes?: Axis[]) {
    const g = new Game({ seed: 3, trackIntel: false, enforceC2: false });
    const squad = g.addUnit(makeInfantry("BLUE-1-1", "BLUE", "squad", { x: 100, y: 60 }, 9));
    g.addUnit(makeInfantry("BLUE-2-1", "BLUE", "squad", { x: 0, y: 100 }, 9));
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
      platoonTasks: new Map([["BLUE-1", job]]),
    };
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company, attackByFirePositions: { "BLUE-1": area }, ...(axes ? { axes } : {}) };
    const state = new DrillState();
    const way: Point[] = [];
    for (let t = 0; t < turns; t++) {
      g.advanceToPhase("movement");
      drillMovement(g, task, trained, state);
      way.push({ ...squad.position });
      g.advanceToPhase("initiative");
    }
    return way;
  }

  it("is gone into by its platoon, which stays in it", () => {
    const way = march("attackByFire");
    const inside = way.findIndex((p) => pointInPolygon(p, area));
    expect(inside).toBeGreaterThanOrEqual(0);
    expect(way.slice(inside).every((p) => pointInPolygon(p, area))).toBe(true);
  });

  it("is gone to by its platoon's axis of advance, as a support-by-fire position is", () => {
    // Out to the left of the straight way, then across to the position.
    const axis: Axis = { unit: "BLUE-1", line: [{ x: 100, y: 60 }, { x: -60, y: 200 }, { x: 250, y: 300 }], halfWidth: 30, within: [] };
    const way = march("attackByFire", 20, [axis]);
    expect(way.some((p) => pointInPolygon(p, area))).toBe(true);
    expect(way.filter((p) => !pointInPolygon(p, area) && !insideAxis(axis, p))).toEqual([]);
    // Straight there, with none drawn: well off that way.
    expect(march("attackByFire").some((p) => !insideAxis(axis, p) && !pointInPolygon(p, area))).toBe(true);
  });

  it("is not read by a platoon with another task", () => {
    expect(march("support").some((p) => pointInPolygon(p, area))).toBe(false);
  });
});

describe("the attack-by-fire position: the drill's fire", () => {
  // BLUE-1 on its task at `at`, BLUE-2 assaulting near the objective.
  function shoot(job: "attackByFire" | "support" | "assault", at: Point, enemies: Point[]) {
    const g = new Game({ seed: 3, trackIntel: false, enforceC2: false });
    g.addUnit(makeInfantry("BLUE-1-1", "BLUE", "squad", at, 9));
    g.addUnit(makeInfantry("BLUE-2-1", "BLUE", "squad", { x: 0, y: 560 }, 9));
    enemies.forEach((p, i) => g.addUnit(makeInfantry(`R${i + 1}`, "RED", "squad", p, 9)));
    g.beginTurn();
    g.advanceToPhase("combat");
    const company: CompanyOrders = {
      scouts: new Map(),
      scoutsLieUp: true,
      hold: false,
      waitAt: new Map(),
      fallBackTo: start,
      platoonOf: new Map([
        ["BLUE-2-1", "BLUE-2"],
        ["BLUE-1-1", "BLUE-1"],
      ]),
      platoonTasks: new Map([["BLUE-1", job]]),
    };
    const did: string[] = [];
    drillCombat(g, { side: "BLUE", attacking: true, objective, company }, trained, new DrillState(), {
      assaulted: (u, t) => u.id === "BLUE-1-1" && did.push(`assault ${t.id}`),
      fired: (u, t) => u.id === "BLUE-1-1" && did.push(`fire ${t.id}`),
    });
    return did;
  }

  it("never closes, whoever comes within an assault's reach: it fires", () => {
    expect(shoot("attackByFire", { x: 300, y: 300 }, [{ x: 300, y: 315 }])).toEqual(["fire R1"]);
    expect(shoot("support", { x: 300, y: 300 }, [{ x: 300, y: 315 }])).toEqual(["assault R1"]);
  });

  it("keeps its fire off the enemy beside the company's assault, as a base of fire does", () => {
    // R1 40 m from the assault and nearer; R2 well clear of it.
    const near = { x: 40, y: 590 };
    const clear = { x: 260, y: 610 };
    expect(shoot("attackByFire", { x: 150, y: 400 }, [near, clear])).toEqual(["fire R2"]);
    expect(shoot("assault", { x: 150, y: 400 }, [near, clear])).toEqual(["fire R1"]);
  });
});
