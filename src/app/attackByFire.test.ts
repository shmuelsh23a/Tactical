import { describe, expect, it } from "vitest";
import { Game, makeInfantry, pointInPolygon, type MapObject, type Point, type Terrain } from "../engine/index.js";
import { insideAxis, type Axis } from "./axisOfAdvance.js";
import { ScriptedCompany, type CompanyOrders } from "./company.js";
import { DOCTRINAL_DRILL, DrillState, REFERENCE_DRILL, designateBreachSquads, drillCombat, drillMovement, type DrillTask, type SquadDrill } from "./drill.js";
import { refusedMeasures, validateOrder, type CompanyOrder, type ControlMeasure, type OrderTask } from "./order.js";
import { DRAWN_MEANING_HE } from "./chartText.js";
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

  it("is carried out one a platoon: a second is refused", () => {
    const [first, second] = [abf("BLUE-1"), abf("BLUE-1", "ABF 2")];
    expect(refusedMeasures(withM({ "BLUE-1": "attackByFire" }, first))).toEqual([]);
    expect(refusedMeasures(withM({ "BLUE-1": "attackByFire" }, first, second))).toEqual([second]);
    expect(codes(withM({ "BLUE-1": "attackByFire" }, first, second))).toEqual(["onePositionAPlatoon"]);
  });

  it("goes with the attack-by-fire task, each wanting the other", () => {
    expect(codes(withM({ "BLUE-1": "attackByFire" }, abf("BLUE-1")))).toEqual([]);
    expect(codes(withM({}, abf("BLUE-1")))).toEqual(["attackByFireNotTasked"]);
    expect(codes(withM({ "BLUE-1": "support" }, abf("BLUE-1")))).toEqual(["attackByFireNotTasked"]);
    expect(codes(withM({ "BLUE-1": "attackByFire" }))).toEqual(["attackByFireNoPosition"]);
  });

  it("tells the player on the chart how far its squads and machine guns fire from it, as the drill does", () => {
    expect(DRAWN_MEANING_HE.attackByFirePosition).toContain(`הכיתות יורות עד ${REFERENCE_DRILL.attackFireRange} מ'`);
    expect(REFERENCE_DRILL.machineGuns).toBeDefined();
    expect(DRAWN_MEANING_HE.attackByFirePosition).toContain(`המקלעים עד ${REFERENCE_DRILL.machineGuns!.range} מ'`);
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

describe("the attack-by-fire position: a house in reach", () => {
  // An enemy in a house east of the way up; BLUE-1's squads beside it, BLUE-2's further back.
  const house: MapObject = { id: "house", kind: "building", height: 6, footprint: { shape: "polygon", points: [{ x: 60, y: 300 }, { x: 76, y: 300 }, { x: 76, y: 312 }, { x: 60, y: 312 }] } };
  const area: Point[] = [
    { x: -20, y: 250 },
    { x: 45, y: 250 },
    { x: 45, y: 330 },
    { x: -20, y: 330 },
  ];
  function field(job: "attackByFire" | "assault", blue: Record<string, Point>, breach: (g: Game) => void) {
    const g = new Game({ seed: 3, trackIntel: false, enforceC2: false, terrain: { objects: [house] } });
    for (const [id, at] of Object.entries(blue)) g.addUnit(makeInfantry(id, "BLUE", "squad", at, 9));
    g.addUnit(makeInfantry("R", "RED", "squad", { x: 68, y: 306 }, 9));
    breach(g);
    g.beginTurn();
    const company: CompanyOrders = {
      scouts: new Map(),
      scoutsLieUp: true,
      hold: false,
      waitAt: new Map(),
      fallBackTo: start,
      platoonOf: new Map(Object.keys(blue).map((id) => [id, id.slice(0, id.lastIndexOf("-"))])),
      platoonTasks: new Map([["BLUE-1", job]]),
    };
    const task: DrillTask = { side: "BLUE", attacking: true, objective: { x: 68, y: 306 }, company, attackByFirePositions: { "BLUE-1": area } };
    return { g, task, state: new DrillState() };
  }
  const squads = { "BLUE-1-1": { x: 30, y: 300 }, "BLUE-1-2": { x: 30, y: 290 }, "BLUE-2-1": { x: 20, y: 200 }, "BLUE-2-2": { x: 10, y: 200 } };

  it("lays no charge on it: its breach squad stays in the position, and another platoon's goes", () => {
    const run = (job: "attackByFire" | "assault") => {
      const { g, task, state } = field(job, squads, (game) => void designateBreachSquads(game, "BLUE", trained));
      const way: Point[] = [];
      for (let t = 0; t < 6; t++) {
        g.advanceToPhase("movement");
        drillMovement(g, task, trained, state);
        way.push({ ...g.getUnit("BLUE-1-2")!.position });
        // The house is BLUE-2's to breach once BLUE-1's squad is not (one squad a house).
        if (t === 0 && job === "attackByFire") expect([...state.breachJobs.keys()].some((id) => id.startsWith("BLUE-2-"))).toBe(true);
        g.advanceToPhase("initiative");
      }
      return { jobs: [...state.breachJobs.keys()], way };
    };
    const byFire = run("attackByFire");
    expect(byFire.jobs.filter((id) => id.startsWith("BLUE-1-"))).toEqual([]);
    expect(byFire.way.every((p) => pointInPolygon(p, area))).toBe(true);
    // On the assault, the same squad goes to the wall.
    expect(run("assault").way.some((p) => !pointInPolygon(p, area))).toBe(true);
  });

  it("holds nobody's assault on the house for a charge its breach squad will never lay", () => {
    // Only BLUE-1's squad can breach; BLUE-2-1 is close enough to assault the house's defender.
    const assaulted = (job: "attackByFire" | "assault") => {
      const { g, task, state } = field(job, { "BLUE-1-1": { x: 30, y: 300 }, "BLUE-1-2": { x: 30, y: 290 }, "BLUE-2-1": { x: 50, y: 296 } }, (game) => void game.designateBreachElement("BLUE-1-2"));
      g.advanceToPhase("combat");
      const did: string[] = [];
      drillCombat(g, task, trained, state, { assaulted: (u) => u.id === "BLUE-2-1" && did.push("assault") });
      return did;
    };
    expect(assaulted("attackByFire")).toEqual(["assault"]);
    expect(assaulted("assault")).toEqual([]);
  });
});
