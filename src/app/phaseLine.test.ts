import { describe, expect, it } from "vitest";
import { Game, makeInfantry, stateDigest, type Point } from "../engine/index.js";
import { chartMeasure, chartOf, isChart, type ChartMeasure } from "./chart.js";
import { enemyInSightNear, type CompanyOrders } from "./company.js";
import { ComputerDefender } from "./computerSide.js";
import { phaseLineEventHe } from "./debriefText.js";
import {
  DOCTRINAL_DRILL,
  DrillState,
  HELD_AT_LINE_M,
  drillCombat,
  drillMovement,
  isPhaseLineEvent,
  pastLimit,
  phaseLineAlong,
  phaseLinesOnOrder,
  releasePhaseLine,
  type DrillReport,
  type DrillTask,
  type PhaseLineEvent,
  type SquadDrill,
} from "./drill.js";
import { buildActivations } from "./hotseat.js";
import { drawnOnlyMeasures, validateOrder, type CompanyOrder, type HoldRelease } from "./order.js";
import { OrderedAttacker } from "./orderedAttacker.js";
import { defaultChoices, orderOf, type OrderChoices } from "./orderForm.js";
import { orderTask } from "./orderTask.js";
import { eventsAgainstOrder, orderParagraphsHe, phaseLineReports, recordedOrder, type RecordedOrder } from "./orderText.js";
import { REFERENCE_ORDERS } from "./referenceOrders.js";
import { isDrillSnapshot } from "./session.js";
import { telAzekaAssaultListing as listing } from "./scenarios/telAzekaAssault.js";

/**
 * The drawn phase line (rules decision 134, step 4; the author's rulings of
 * 2026-12-23): each platoon reports crossing it once, when its first squad
 * crosses, and nobody stops — unless the line's halt says so, and then until
 * one of four things releases it.
 *
 * Here the company goes up from y 100 to an objective at y 700, and the line
 * is across its way at y 300.
 */
const start: Point = { x: 0, y: 100 };
const objective: Point = { x: 0, y: 700 };
const LINE_Y = 300;
const across = (y: number): Point[] => [{ x: -400, y }, { x: 400, y }];
const trained: SquadDrill = { ...DOCTRINAL_DRILL, fireTeams: undefined };
const company = (ids: readonly string[], over: Partial<CompanyOrders> = {}): CompanyOrders => ({
  scouts: new Map(),
  scoutsLieUp: true,
  hold: false,
  waitAt: new Map(),
  fallBackTo: start,
  arriveTogether: false,
  platoonOf: new Map(ids.map((id) => [id, id.split("-").slice(0, 2).join("-")])),
  ...over,
});

function field(blue: [string, Point][], red: Point[] = [], trackIntel = false) {
  const g = new Game({ seed: 3, trackIntel, enforceC2: false });
  const us = blue.map(([id, at]) => g.addUnit(makeInfantry(id, "BLUE", "squad", at, 9)));
  const them = red.map((at, i) => g.addUnit(makeInfantry(`R${i + 1}`, "RED", "squad", at, 9)));
  g.beginTurn();
  return { g, us, them };
}
const taskOf = (ids: readonly string[], holdUntil?: HoldRelease, over: Partial<CompanyOrders> = {}): DrillTask => ({
  side: "BLUE",
  attacking: true,
  objective,
  company: company(ids, over),
  phaseLines: [{ name: "PL", limit: phaseLineAlong(across(LINE_Y), start, objective), ...(holdUntil ? { holdUntil } : {}) }],
});
/** `turns` movement phases, `each` after every one; the events told, in order. */
function run(g: Game, task: DrillTask, state: DrillState, turns: number, each: () => void = () => {}): PhaseLineEvent[] {
  const told: PhaseLineEvent[] = [];
  for (let t = 0; t < turns; t++) {
    g.advanceToPhase("movement");
    drillMovement(g, task, trained, state, { phaseLine: (e) => told.push(e) });
    each();
    g.advanceToPhase("initiative");
  }
  return told;
}
const brief = (es: readonly PhaseLineEvent[]) => es.map((e) => (e.what === "crossed" ? `${e.platoon} crossed` : e.what === "released" ? `released ${e.why}` : "halted"));

describe("a phase line nobody halts at", () => {
  const ids = ["BLUE-1-1", "BLUE-1-2", "BLUE-2-1"];
  const from: [string, Point][] = [["BLUE-1-1", { x: -60, y: 230 }], ["BLUE-1-2", { x: -20, y: 150 }], ["BLUE-2-1", { x: 60, y: 110 }]];

  it("is reported once a platoon, when its first squad crosses, and changes no move", () => {
    const { g, us } = field(from);
    const crossedOn: Record<string, number> = {};
    const told = run(g, taskOf(ids), new DrillState(), 8, () => us.forEach((u) => u.position.y > LINE_Y && (crossedOn[u.id] ??= g.turn)));
    expect(brief(told)).toEqual(["BLUE-1 crossed", "BLUE-2 crossed"]);
    // Each on the turn its first squad was over; BLUE-1's second squad, over later, is no second report.
    expect(told.map((e) => e.turn)).toEqual([crossedOn["BLUE-1-1"], crossedOn["BLUE-2-1"]]);
    expect(crossedOn["BLUE-1-2"]).toBeGreaterThan(crossedOn["BLUE-1-1"]!);
    // FM 3-90 A-33: units "do not halt unless specifically directed" — the battle is the one with no line drawn.
    const plain = field(from);
    const { phaseLines: _none, ...bare } = taskOf(ids);
    run(plain.g, bare, new DrillState(), 8);
    expect(stateDigest(g)).toBe(stateDigest(plain.g));
  });

  it("is not reported by a force that began past it, by the scouts, or by a platoon going back over it", () => {
    const { g, us } = field([["BLUE-1-1", { x: -60, y: 350 }], ["BLUE-2-1", { x: 60, y: 230 }], ["BLUE-3-1", { x: 0, y: 330 }]]);
    const task = taskOf(["BLUE-1-1", "BLUE-2-1", "BLUE-3-1"], undefined, { scoutsLieUp: false, scouts: new Map([["BLUE-2-1", { x: 60, y: 500 }]]), platoonTasks: new Map([["BLUE-3", "withdraw"]]) });
    expect(run(g, task, new DrillState(), 6)).toEqual([]);
    // The scout did cross, and the withdrawing platoon did go back.
    expect(us[1]!.position.y).toBeGreaterThan(LINE_Y);
    expect(us[2]!.position.y).toBeLessThan(LINE_Y);
  });

  it("counts a team split off a squad as its squad, whether the squad began short of the line or past it", () => {
    const { g, us } = field([["BLUE-1-1", { x: 0, y: 270 }], ["BLUE-2-1", { x: 60, y: 350 }]]);
    const state = new DrillState();
    const task = taskOf(["BLUE-1-1", "BLUE-2-1"]);
    g.advanceToPhase("movement");
    for (const u of us) g.setStandingOrder(u.id, { gait: "normal" });
    // Looked at once with nobody moving: the squads are known short of the line, and past it.
    drillMovement(g, { ...task, company: company(["BLUE-1-1", "BLUE-2-1"], { platoonTasks: new Map([["BLUE-1", "halt"], ["BLUE-2", "halt"]]) }) }, trained, state);
    const teams = us.map((u) => g.getUnit(g.detachTeam(u.id, u.soldiers!.slice(5).map((m) => m.id)).id));
    // Each team is found past it in the fire phase (a squad going into a house is moved there), neither ever looked at short of it.
    for (const t of teams) t.position = { x: t.position.x, y: 360 };
    g.advanceToPhase("combat");
    drillCombat(g, task, trained, state);
    expect(state.phaseLineEvents.map((e) => (e.what === "crossed" ? e.platoon : e.what))).toEqual(["BLUE-1"]);
  });
});

describe("a halt at a phase line", () => {
  const near: [string, Point] = ["BLUE-1-1", { x: -60, y: 230 }];
  const far: [string, Point] = ["BLUE-2-1", { x: 60, y: -150 }];
  const ids = ["BLUE-1-1", "BLUE-2-1"];
  /** How far past the line the furthest force is. */
  const most = (us: readonly { position: Point }[]) => Math.max(...us.map((u) => u.position.y - LINE_Y));

  it("waits until every assaulting platoon has reached it, then lets them all go", () => {
    const { g, us } = field([near, far]);
    const state = new DrillState();
    let overWhileHeld = -Infinity;
    const told = run(g, taskOf(ids, { when: "allUp" }), state, 14, () => {
      if (!state.phaseLineEvents.some((e) => e.what === "released")) overWhileHeld = Math.max(overWhileHeld, most(us));
    });
    expect(brief(told).slice(0, 2)).toEqual(["halted", "released allUp"]);
    expect(brief(told).slice(2).sort()).toEqual(["BLUE-1 crossed", "BLUE-2 crossed"]);
    // The first up stood at the line, not over it, for the turns the other took to come.
    expect(overWhileHeld).toBeLessThanOrEqual(0);
    expect(overWhileHeld).toBeGreaterThan(-HELD_AT_LINE_M);
    expect(told[1]!.turn - told[0]!.turn).toBeGreaterThanOrEqual(2);
    expect(most(us)).toBeGreaterThan(50);
  });

  it("does not wait for a platoon that cannot move, for one not assaulting, or for one gone", () => {
    for (const how of ["pinned", "reserve", "out"] as const) {
      const { g, us } = field([near, far]);
      const task = taskOf(ids, { when: "allUp" }, how === "reserve" ? { platoonTasks: new Map([["BLUE-2", "reserve"]]) } : {});
      if (how === "out") us[1]!.neutralized = true;
      const told = run(g, task, new DrillState(), 4, () => how === "pinned" && (us[1]!.suppression = 100));
      expect(brief(told), how).toContain("released allUp");
      expect(told.find((e) => e.what === "released")!.turn, how).toBeLessThanOrEqual(3);
    }
    // Nobody assaulting at all: a support platoon at the line is not held there for good.
    const { g } = field([near]);
    const told = run(g, taskOf(["BLUE-1-1"], { when: "allUp" }, { platoonTasks: new Map([["BLUE-1", "support"]]) }), new DrillState(), 4);
    expect(brief(told)).toContain("released nobodyLeft");
  });

  it("waits until the turn set — any turn — and holds a supporting platoon as it holds an assaulting one", () => {
    const { g, us } = field([near, ["BLUE-2-1", { x: 60, y: 230 }]]);
    const state = new DrillState();
    const at: number[] = [];
    const told = run(g, taskOf(ids, { when: "turn", turn: 7 }, { platoonTasks: new Map([["BLUE-2", "support"]]) }), state, 9, () => at.push(most(us)));
    expect(told.find((e) => e.what === "released")).toMatchObject({ turn: 7, why: "turn" });
    expect(Math.max(...at.slice(0, 6))).toBeLessThanOrEqual(0);
    expect(us[1]!.position.y).toBeGreaterThan(LINE_Y);
  });

  it("waits for the enemy near the objective in sight, and one seen before anybody was at the line, and lost again, does not release it", () => {
    // RED on the objective gives itself away only by firing: at BLUE-3-1, a scout, whom no line counts.
    const battle = (squadAt: Point) => {
      const { g, us, them } = field([["BLUE-1-1", squadAt], ["BLUE-3-1", { x: 0, y: 560 }]], [{ x: 0, y: 700 }], true);
      const shows = () => {
        g.advanceToPhase("combat");
        g.fire(them[0]!.id, us[1]!.id, { weapon: "smallArms" });
      };
      return { g, squad: us[0]!, shows, state: new DrillState(), task: taskOf(["BLUE-1-1", "BLUE-3-1"], { when: "enemyFound" }, { scouts: new Map([["BLUE-3-1", null]]) }) };
    };
    // In sight as the squad comes up to the line: released there, and it never halts.
    const seen = battle({ x: -60, y: 230 });
    seen.shows();
    seen.g.advanceToPhase("initiative");
    expect(brief(run(seen.g, seen.task, seen.state, 4, seen.shows))).toEqual(["released enemyFound", "BLUE-1 crossed"]);
    // In sight while the squad was far back, and not since: it halts at the line all the same.
    const lost = battle({ x: -60, y: -50 });
    lost.shows();
    lost.g.advanceToPhase("initiative");
    expect(enemyInSightNear(lost.g, "BLUE", objective)).toBe(true);
    expect(run(lost.g, lost.task, lost.state, 1)).toEqual([]);
    expect(brief(run(lost.g, lost.task, lost.state, 12))).toEqual(["halted"]);
    expect(enemyInSightNear(lost.g, "BLUE", objective)).toBe(false);
    expect(lost.squad.position.y).toBeLessThanOrEqual(LINE_Y);
  });

  it("waits for the commander's word, given before anybody is there or after, and only once", () => {
    const { g, us } = field([near]);
    const state = new DrillState();
    const task = taskOf(["BLUE-1-1"], { when: "onOrder" });
    expect(phaseLinesOnOrder(task, state)).toEqual([{ line: 0, name: "PL", halted: false }]);
    expect(brief(run(g, task, state, 6))).toEqual(["halted"]);
    expect(us[0]!.position.y).toBeLessThanOrEqual(LINE_Y);
    expect(phaseLinesOnOrder(task, state)).toEqual([{ line: 0, name: "PL", halted: true }]);
    expect(releasePhaseLine(g, task, state, 0)).toMatchObject({ what: "released", why: "onOrder", turn: g.turn });
    expect(releasePhaseLine(g, task, state, 0)).toBeUndefined();
    expect(releasePhaseLine(g, task, state, 1)).toBeUndefined();
    expect(phaseLinesOnOrder(task, state)).toEqual([]);
    expect(brief(run(g, task, state, 2))).toEqual(["BLUE-1 crossed"]);
    // A word nobody asked for releases nothing.
    expect(releasePhaseLine(g, taskOf(["BLUE-1-1"], { when: "turn", turn: 40 }), new DrillState(), 0)).toBeUndefined();
    // Given ahead: the company is never stopped.
    const ahead = field([near]);
    const s2 = new DrillState();
    releasePhaseLine(ahead.g, task, s2, 0);
    expect(brief(run(ahead.g, task, s2, 4))).toEqual(["BLUE-1 crossed"]);
  });

  it("holds before H-hour too, lets the scouts by, and leaves alone a force already over it", () => {
    const { g, us } = field([near, ["BLUE-2-1", { x: 60, y: 230 }], ["BLUE-3-1", { x: 0, y: 350 }]]);
    const task = taskOf(["BLUE-1-1", "BLUE-2-1", "BLUE-3-1"], { when: "onOrder" }, {
      hold: true,
      scouts: new Map([["BLUE-2-1", { x: 60, y: 500 }]]),
      waitAt: new Map([["BLUE-1-1", { x: -60, y: 400 }], ["BLUE-3-1", { x: 0, y: 420 }]]),
    });
    run(g, task, new DrillState(), 6);
    expect(us[0]!.position.y).toBeLessThanOrEqual(LINE_Y);
    expect(us[1]!.position.y).toBeGreaterThan(LINE_Y);
    expect(us[2]!.position.y).toBeCloseTo(420, 0);
  });

  it("holds an assault too: nobody goes in over the line, and with it released they do", () => {
    const assault = (released: boolean) => {
      const { g, us } = field([["BLUE-1-1", { x: 0, y: LINE_Y - 5 }]], [{ x: 0, y: LINE_Y + 10 }]);
      const state = new DrillState();
      const task = taskOf(["BLUE-1-1"], { when: "onOrder" });
      if (released) releasePhaseLine(g, task, state, 0);
      g.advanceToPhase("movement");
      drillMovement(g, { ...task, company: company(["BLUE-1-1"], { platoonTasks: new Map([["BLUE-1", "halt"]]) }) }, trained, state);
      let went = 0;
      let fired = 0;
      g.advanceToPhase("combat");
      drillCombat(g, task, trained, state, { assaulted: () => went++, fired: () => fired++ });
      return { went, fired, y: us[0]!.position.y };
    };
    // Halted, it fires on him from its own side; let go, it goes in.
    expect(assault(false)).toEqual({ went: 0, fired: 1, y: LINE_Y - 5 });
    expect(assault(true)).toMatchObject({ went: 1, fired: 0 });
  });

  it("is released for everyone when the enemy who opened it is put out by the first squad in over it", () => {
    // RED, a few metres past the line and unseen, shows himself by firing; BLUE-1-1 goes in at once, and nobody is in sight after.
    const { g, us, them } = field([["BLUE-1-1", { x: 0, y: LINE_Y - 6 }], ["BLUE-2-1", { x: 60, y: LINE_Y - 60 }]], [{ x: 0, y: LINE_Y + 12 }], true);
    them[0]!.soldiers!.forEach((m, i) => i >= 3 && (m.neutralized = true));
    const task: DrillTask = { ...taskOf(["BLUE-1-1", "BLUE-2-1"], { when: "enemyFound" }), objective: { x: 0, y: LINE_Y + 100 } };
    const state = new DrillState();
    const told: PhaseLineEvent[] = [];
    let went = 0;
    const report: DrillReport = { phaseLine: (e) => told.push(e), assaulted: () => went++ };
    g.advanceToPhase("movement");
    drillMovement(g, task, trained, state, report);
    expect(brief(told)).toEqual(["halted"]);
    g.advanceToPhase("combat");
    g.fire(them[0]!.id, us[0]!.id, { weapon: "smallArms" });
    drillCombat(g, task, trained, state, report);
    expect(went).toBe(1);
    expect(enemyInSightNear(g, "BLUE", task.objective)).toBe(false);
    expect(brief(told)).toEqual(["halted", "released enemyFound"]);
  });

  it("waits, before H-hour, only for the platoons the order sends to assault", () => {
    const { g } = field([near, ["BLUE-2-1", { x: 60, y: -200 }]]);
    const held = taskOf(["BLUE-1-1", "BLUE-2-1"], { when: "allUp" }, { hold: true, waitAt: new Map([["BLUE-1-1", { x: -60, y: 400 }]]) });
    // The company's own tasks are given as it goes: until then the order's say who assaults.
    expect(brief(run(g, { ...held, orderedTasks: { "BLUE-1": "assault", "BLUE-2": "reserve" } }, new DrillState(), 6))).toContain("released allUp");
    const all = field([near, ["BLUE-2-1", { x: 60, y: -200 }]]);
    expect(brief(run(all.g, { ...held, orderedTasks: { "BLUE-1": "assault", "BLUE-2": "assault" } }, new DrillState(), 6))).toEqual(["halted"]);
  });

  it("holds at the nearer of two lines, and then at the next", () => {
    const { g, us } = field([near]);
    const state = new DrillState();
    const one = taskOf(["BLUE-1-1"], { when: "turn", turn: 5 });
    const task: DrillTask = { ...one, phaseLines: [{ name: "far", limit: phaseLineAlong(across(400), start, objective), holdUntil: { when: "onOrder" } }, ...one.phaseLines!] };
    const ys: number[] = [];
    const told = run(g, task, state, 12, () => ys.push(us[0]!.position.y));
    expect(told.map((e) => [e.name, e.what])).toEqual([["PL", "halted"], ["PL", "released"], ["PL", "crossed"], ["far", "halted"]]);
    expect(Math.max(...ys.slice(0, 4))).toBeLessThanOrEqual(LINE_Y);
    expect(Math.max(...ys)).toBeLessThanOrEqual(400);
    expect(Math.max(...ys)).toBeGreaterThan(400 - HELD_AT_LINE_M);
  });
});

describe("the phase line in the order, the chart, the save and the debrief", () => {
  const choices = (chart: ChartMeasure[]): OrderChoices => ({ ...defaultChoices(REFERENCE_ORDERS), hHour: { kind: "fixed", turns: 8 }, chart });
  const order = (chart: ChartMeasure[]): CompanyOrder => orderOf(choices(chart), listing.id, "BLUE", 60);
  const pl = (id: string, y: number, holdUntil?: HoldRelease): ChartMeasure => ({ id, kind: "phaseLine", name: `קו בקרה ${id}`, points: [{ x: 50, y }, { x: 950, y }], ...(holdUntil ? { holdUntil } : {}) });
  const RELEASES: HoldRelease[] = [{ when: "allUp" }, { when: "turn", turn: 13 }, { when: "enemyFound" }, { when: "onOrder" }];
  const NOT_ONE: unknown[] = [null, "allUp", {}, { when: "atOnce" }, { when: "turn" }, { when: "turn", turn: 0 }, { when: "turn", turn: 2.5 }, { when: "turn", turn: "7" }, { when: "allUp", turn: 3 }, { all: [{ when: "allUp" }] }];

  it("is carried out, every one drawn, and its halt goes from the chart to the drill and back", () => {
    const chart = [pl("m1", 700), ...RELEASES.map((r, i) => pl(`m${i + 2}`, 690 - i * 20, r))];
    expect(isChart(chart)).toBe(true);
    const o = order(chart);
    expect(validateOrder(o)).toEqual([]);
    expect(drawnOnlyMeasures(o)).toEqual([]);
    expect(chartOf(o.execution.measures).map((m) => m.holdUntil)).toEqual([undefined, ...RELEASES]);
    const lines = orderTask(o, { x: 500, y: 900 }, { x: 520, y: 445 }).phaseLines!;
    expect(orderTask(o, { x: 500, y: 900 }, { x: 520, y: 445 }).orderedTasks).toEqual(o.execution.tasks);
    expect(lines.map((l) => l.holdUntil)).toEqual([undefined, ...RELEASES]);
    expect(lines.every((l) => pastLimit(l.limit, { x: 500, y: 500 }) > 0 && pastLimit(l.limit, { x: 500, y: 850 }) < 0)).toBe(true);
    // An order with no phase line gives the drill none.
    expect(orderTask(order([]), { x: 500, y: 900 }, { x: 520, y: 445 }).phaseLines).toBeUndefined();
  });

  it("refuses a halt no line can have, in a file, a chart and a save, and one on another measure's chart", () => {
    for (const bad of NOT_ONE) {
      const m = { ...pl("m1", 700), holdUntil: bad as HoldRelease };
      expect(isChart([m]), JSON.stringify(bad)).toBe(false);
      const o = order([pl("m1", 700)]);
      const measures = o.execution.measures.map((x) => (x.kind === "phaseLine" ? { ...x, holdUntil: bad as HoldRelease } : x));
      expect(validateOrder({ ...o, execution: { ...o.execution, measures } }).map((p) => [p.code, p.where]), JSON.stringify(bad)).toEqual([["shape", "phaseLine.holdUntil"]]);
    }
    expect(isChart([{ ...pl("m1", 700), kind: "triggerLine", holdUntil: { when: "allUp" } }])).toBe(false);
    expect(chartMeasure({ ...pl("m1", 700), kind: "probableLineOfDeployment", holdUntil: { when: "allUp" } })).not.toHaveProperty("holdUntil");
    const o = order([]);
    expect(validateOrder({ ...o, execution: { ...o.execution, measures: [...o.execution.measures, { kind: "phaseLine" } as never] } }).map((p) => p.code)).toEqual(["measureNoPlace"]);
  });

  it("has the objective's side past it, drawn behind the company's middle too, and the far side for one beyond the objective", () => {
    for (const y of [50, 150, 400, 690]) {
      expect(pastLimit(phaseLineAlong(across(y), start, objective), { x: 0, y: y + 20 }), `line at ${y}`).toBeGreaterThan(0);
      expect(pastLimit(phaseLineAlong([...across(y)].reverse(), start, objective), { x: 0, y: y - 20 }), `line at ${y}`).toBeLessThan(0);
    }
    expect(pastLimit(phaseLineAlong(across(800), start, objective), { x: 0, y: 820 })).toBeGreaterThan(0);
  });

  /** A battle on the tel, seed 1001: BLUE's order against the computer, `word` between turns. */
  function battle(o: CompanyOrder, turns: number, word: (a: OrderedAttacker, g: Game) => void = () => {}, restoreOn?: number) {
    const b = listing.build(1001);
    const g = b.game;
    const defender = new ComputerDefender(g, "RED", b);
    defender.plan(g);
    let us = new OrderedAttacker(g, "BLUE", o, b, listing.brief, b.reserves ?? []);
    const told: PhaseLineEvent[] = [];
    g.beginTurn();
    for (let turn = 1; turn <= turns; turn++) {
      for (const act of buildActivations(g.initiativeOrder)) {
        if (g.phase !== act.phase) us.heard(g.advanceToPhase(act.phase).resolved);
        const side = act.side === "BLUE" ? us : defender;
        if (act.phase === "targeting") side.targeting(g);
        else if (act.phase === "movement") side.movement(g, { phaseLine: (e) => told.push(e) });
        else side.combat(g, { phaseLine: (e) => told.push(e) });
      }
      us.heard(g.advanceToPhase("initiative").resolved);
      word(us, g);
      if (turn === restoreOn) {
        const text = JSON.stringify(us.snapshot());
        expect(isDrillSnapshot(JSON.parse(text).drill)).toBe(true);
        us = OrderedAttacker.restore(g, JSON.parse(text), b, listing.brief);
      }
    }
    return { g, us, told };
  }

  it("is halted at and released by the commander in a battle, and a battle saved at the halt goes on the same", () => {
    const front = Math.min(...listing.build(1001).game.units.filter((u) => u.side === "BLUE").map((u) => u.position.y));
    const o = order([pl("m1", front - 60, { when: "onOrder" })]);
    let since = 0;
    const word = () => {
      since = 0;
      return (a: OrderedAttacker, g: Game) => {
        for (const l of a.linesOnOrder()) if (l.halted && ++since === 3) a.releaseLine(g, l.line);
      };
    };
    const straight = battle(o, 26, word());
    const events = straight.us.phaseLineEvents;
    expect(events.map((e) => e.what)).toEqual(expect.arrayContaining(["halted", "released", "crossed"]));
    const [halted, released] = [events.find((e) => e.what === "halted")!, events.find((e) => e.what === "released")!];
    expect(events.filter((e) => e.what === "crossed").every((e) => e.turn >= released.turn)).toBe(true);
    // Every platoon at most once, and each told to its side as it happened — all but the commander's own word.
    const who = events.flatMap((e) => (e.what === "crossed" ? [e.platoon] : []));
    expect(new Set(who).size).toBe(who.length);
    expect(straight.told).toEqual(events.filter((e) => e.what !== "released"));
    // Never halted at a line with no halt on it, though it is crossed.
    const free = battle(order([pl("m1", front - 60)]), 26);
    expect(new Set(free.us.phaseLineEvents.map((e) => e.what))).toEqual(new Set(["crossed"]));
    const saved = battle(o, 26, word(), halted.turn);
    expect(saved.us.phaseLineEvents).toEqual(events);
    expect(stateDigest(saved.g)).toBe(stateDigest(straight.g));
  });

  const events: PhaseLineEvent[] = [
    { what: "halted", line: 0, name: "קו בקרה 1", turn: 6, phase: "movement", until: { when: "onOrder" } },
    { what: "released", line: 0, name: "קו בקרה 1", turn: 8, phase: "initiative", why: "onOrder" },
    { what: "crossed", line: 0, name: "קו בקרה 1", turn: 8, phase: "movement", platoon: "BLUE-1" },
    { what: "crossed", line: 0, name: "קו בקרה 1", turn: 9, phase: "combat", platoon: "BLUE-2" },
  ];

  it("is refused in a save or a recording that is not one", () => {
    const state = new DrillState();
    state.phaseLineEvents.push(...events);
    state.shortOfPhaseLine.add("0:BLUE-1-1");
    const snap = JSON.parse(JSON.stringify(state.snapshot()));
    expect(isDrillSnapshot(snap)).toBe(true);
    expect(DrillState.restore(snap).phaseLineEvents).toEqual(events);
    expect([...DrillState.restore(snap).shortOfPhaseLine]).toEqual(["0:BLUE-1-1"]);
    // A battle saved before the phase line was carried out has neither.
    expect(new DrillState().snapshot()).not.toHaveProperty("phaseLineEvents");
    expect(isDrillSnapshot({ ...snap, shortOfPhaseLine: [3] })).toBe(false);
    const o = order([pl("m1", 700, { when: "onOrder" })]);
    expect(recordedOrder({ opord: { order: o, byIntent: [], phaseLines: events } })).toMatchObject({ phaseLines: events });
    for (const bad of [{ ...events[0], until: { when: "atOnce" } }, { ...events[1], why: "bored" }, { ...events[2], platoon: 1 }, { ...events[2], line: -1 }, { ...events[2], turn: "8" }, { ...events[2], phase: "later" }, { ...events[2], name: undefined }, { ...events[2], what: "seen" }, null]) {
      expect(isPhaseLineEvent(bad), JSON.stringify(bad)).toBe(false);
      expect(isDrillSnapshot({ ...snap, phaseLineEvents: [bad] })).toBe(false);
      expect(recordedOrder({ opord: { order: o, byIntent: [], phaseLines: [bad] } })).toBe("unreadable");
    }
  });

  it("is worded in the order and told in the debrief, no step before it happened, apart from what was done against the order", () => {
    const o = order([pl("m1", 700, { when: "turn", turn: 13 }), pl("m2", 650)]);
    const words = orderParagraphsHe(o).flatMap((p) => p.lines);
    expect(words.find((l) => l.includes("קו בקרה m1"))).toContain("עד תור 13");
    expect(words.find((l) => l.includes("קו בקרה m2"))).not.toContain("עוצרים");
    const recorded: RecordedOrder = { order: o, byIntent: [], boundaryRequests: [], boundaryRedraws: [], phaseLines: events };
    const at = (turn: number, phase: Parameters<typeof phaseLineReports>[2], ended = false) => phaseLineReports(recorded, turn, phase, ended).length;
    expect([at(6, "movement"), at(6, "combat"), at(8, "initiative"), at(8, "movement"), at(8, "combat")]).toEqual([0, 1, 2, 2, 3]);
    // One in the combat phase waits for it to be over, or for the battle to be.
    expect([at(9, "combat"), at(10, "initiative"), at(9, "combat", true)]).toEqual([3, 4, 4]);
    expect(eventsAgainstOrder(recorded, 20, "summary", (id) => id)).toEqual([]);
    expect(events.map(phaseLineEventHe)).toEqual([
      "הפלוגה נעצרה לפני קו בקרה 1 — עד פקודת המפקד",
      "העצירה לפני קו בקרה 1 הוסרה: בפקודת המפקד",
      "מחלקה BLUE-1 מדווחת: חצתה את קו בקרה 1",
      "מחלקה BLUE-2 מדווחת: חצתה את קו בקרה 1",
    ]);
    // A line named without the word is given its kind.
    expect(phaseLineEventHe({ ...events[2]!, name: "שושנה" } as PhaseLineEvent)).toContain('קו בקרה "שושנה"');
    // The word itself, not its letters inside another.
    expect(phaseLineEventHe({ ...events[2]!, name: "קורל" } as PhaseLineEvent)).toContain('קו בקרה "קורל"');
  });
});
