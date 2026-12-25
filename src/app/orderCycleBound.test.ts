import { describe, expect, it } from "vitest";
import { Game, makeCommandGroup, makeInfantry, type Point } from "../engine/index.js";
import type { CompanyOrders } from "./company.js";
import { DOCTRINAL_DRILL, DrillState, drillMovement, type DrillTask, type SquadDrill } from "./drill.js";

/**
 * Squads whose order cycle is out of step with their bounding (decision 135,
 * ours, 2026-12-25). Squads in contact take turns, bounding on one turn and
 * holding in overwatch on the next; a squad 400 m from its headquarters may
 * be given a new order only every second turn (the פו"ש interval). Told to
 * hold again on its holding turns, it spent its chance on an order that
 * changed nothing and was refused the bound that followed, every time: a
 * whole platoon sat on its start line for the battle (seed 1053 on Tel
 * Azeka, reference order A). A hold it already has is no longer given again.
 */
const drill: SquadDrill = { ...DOCTRINAL_DRILL, fireTeams: undefined };
const OBJECTIVE: Point = { x: 0, y: 600 };
const company = (over: Partial<CompanyOrders> = {}): CompanyOrders => ({
  scouts: new Map(),
  scoutsLieUp: true,
  hold: false,
  waitAt: new Map(),
  fallBackTo: { x: 0, y: 0 },
  ...over,
});

function nextMovement(g: Game) {
  g.advanceToPhase("summary");
  g.advanceToPhase("initiative");
  g.advanceToPhase("movement");
}

/** Squads 400 m in front of their headquarters (one order in two turns), an enemy in sight; at turn 3's movement. */
function field(squads: [string, Point][]) {
  const g = new Game({ seed: 3, trackIntel: false, enforceC2: true });
  for (const [id, at] of squads) g.addUnit(makeInfantry(id, "BLUE", "squad", at, 9));
  g.addUnit(makeCommandGroup("BLUE-HQ", "BLUE", "platoon", { x: -20, y: -200 }, 3));
  g.addUnit(makeInfantry("RED-A-1", "RED", "squad", { x: 150, y: 330 }, 9));
  g.beginTurn();
  nextMovement(g);
  nextMovement(g);
  return g;
}

/** Each squad's metres moved, turn by turn, over `turns` turns of the drill. */
function play(g: Game, task: DrillTask, ids: string[], turns: number): number[][] {
  const state = new DrillState();
  const out: number[][] = [];
  for (let t = 0; t < turns; t++) {
    const before = ids.map((id) => ({ ...g.getUnit(id).position }));
    drillMovement(g, task, drill, state);
    out.push(ids.map((id, k) => Math.hypot(g.getUnit(id).position.x - before[k]!.x, g.getUnit(id).position.y - before[k]!.y)));
    nextMovement(g);
  }
  return out;
}

describe("squads whose order cycle falls on their holding turns (decision 135)", () => {
  it("a lone squad bounds when it may next be told, and gets forward", () => {
    const g = field([["BLUE-1-1", { x: -30, y: 200 }]]);
    expect(g.turn % 2).toBe(1); // a lone squad holds on odd turns
    // Turns 3 to 7: its headquarters, coming up behind, is still over 300 m back, so the cycle stays one order in two.
    const moved = play(g, { side: "BLUE", attacking: true, objective: OBJECTIVE, company: company() }, ["BLUE-1-1"], 5);
    expect(moved.reduce((n, [m]) => n + m!, 0)).toBeGreaterThan(50);
  });

  it("two squads on one cycle still take turns: never both bounding at once, and each bounds at its next chance", () => {
    const g = field([
      ["BLUE-1-1", { x: -30, y: 200 }],
      ["BLUE-1-2", { x: 10, y: 200 }],
    ]);
    const moved = play(g, { side: "BLUE", attacking: true, objective: OBJECTIVE, company: company() }, ["BLUE-1-1", "BLUE-1-2"], 6);
    expect(moved.filter(([a, b]) => a! > 1 && b! > 1)).toEqual([]);
    // Each has had its bound within four turns (two of its order turns), not only once its headquarters has come up.
    for (const k of [0, 1]) expect(moved.slice(0, 4).reduce((n, m) => n + m[k]!, 0)).toBeGreaterThan(40);
  });

  it("two platoons bounding by turns, each one squad: never both at once, and each bounds at its next chance", () => {
    const g = field([
      ["BLUE-1-1", { x: -30, y: 200 }],
      ["BLUE-2-1", { x: 10, y: 200 }],
    ]);
    const platoonOf = new Map([
      ["BLUE-1-1", "BLUE-1"],
      ["BLUE-2-1", "BLUE-2"],
    ]);
    const moved = play(g, { side: "BLUE", attacking: true, objective: OBJECTIVE, company: company({ boundByPlatoon: true, platoonOf }) }, ["BLUE-1-1", "BLUE-2-1"], 6);
    expect(moved.filter(([a, b]) => a! > 1 && b! > 1)).toEqual([]);
    // Each has had its bound within four turns (two of its order turns), not only once its headquarters has come up.
    for (const k of [0, 1]) expect(moved.slice(0, 4).reduce((n, m) => n + m[k]!, 0)).toBeGreaterThan(40);
  });
});

describe("a squad waiting for H-hour, one order in two turns (decision 135)", () => {
  it("is not told to hold again while it waits, and bounds on its first bound turn after H-hour", () => {
    const g = field([["BLUE-1-1", { x: -30, y: 200 }]]);
    const state = new DrillState();
    const waiting: DrillTask = { side: "BLUE", attacking: true, objective: OBJECTIVE, company: company({ hold: true }) };
    // Turns 3 to 5 at its start line under the company's hold: told to hold once, not every turn it may be told.
    for (let t = 0; t < 3; t++) {
      drillMovement(g, waiting, drill, state);
      nextMovement(g);
    }
    expect(g.standingOrderFor("BLUE-1-1")?.issuedTurn).toBe(3);
    // H-hour on turn 6, a lone squad's bound turn: it goes now, not a turn late.
    expect(g.turn).toBe(6);
    const before = { ...g.getUnit("BLUE-1-1").position };
    drillMovement(g, { ...waiting, company: company() }, drill, state);
    const after = g.getUnit("BLUE-1-1").position;
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(20);
  });
});

describe("a squad holding close enough to assault, one order in two turns (decision 135)", () => {
  it("is not told to hold again while it waits to assault, and goes on as soon as the enemy is gone", () => {
    const g = field([["BLUE-1-1", { x: -30, y: 200 }]]);
    const red = g.getUnit("RED-A-1");
    red.position = { x: -30, y: 200 + DOCTRINAL_DRILL.assault.range - 10 };
    const state = new DrillState();
    const task: DrillTask = { side: "BLUE", attacking: true, objective: OBJECTIVE, company: company() };
    // Turns 3 to 5 within assault range: it holds, to assault in the fire phase (not played here), told so once.
    for (let t = 0; t < 3; t++) {
      drillMovement(g, task, drill, state);
      nextMovement(g);
    }
    expect(g.standingOrderFor("BLUE-1-1")?.issuedTurn).toBe(3);
    // The enemy gone on turn 6: it may be told to go on at once.
    red.surrendered = true;
    const before = { ...g.getUnit("BLUE-1-1").position };
    drillMovement(g, task, drill, state);
    const after = g.getUnit("BLUE-1-1").position;
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(20);
  });
});
