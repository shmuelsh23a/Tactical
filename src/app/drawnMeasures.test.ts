import { describe, expect, it } from "vitest";
import { Game, makeInfantry, pointInPolygon, stateDigest, type Point } from "../engine/index.js";
import { finishedPoints, isChart, sideOf, sidesByStart, soundPoints, withMeasure, withPointAt, withSide, type ChartMeasure } from "./chart.js";
import type { CompanyOrders } from "./company.js";
import { ComputerDefender } from "./computerSide.js";
import {
  DEPARTURE_BEHIND_M,
  DEPARTURE_CLEAR_M,
  DEPARTURE_SPREAD_M,
  DOCTRINAL_DRILL,
  DrillState,
  PLAIN_SCRIPT,
  boundaryAlong,
  boundaryFrom,
  boundaryPath,
  drillMovement,
  laneOf,
  limitAlong,
  limitOfAdvanceFrom,
  onObjective,
  pastLimit,
  sectorOf,
  sectorsFrom,
  seizedBy,
  shortOfLimit,
  westOfBoundary,
  type DrillTask,
  type SquadDrill,
  HELD_AT_LINE_M,
} from "./drill.js";
import { buildActivations } from "./hotseat.js";
import { MAX_DRAWN_COORD_M, PD_OFF_LINE_M, refusedMeasures, validateOrder, type CompanyOrder, type ControlMeasure } from "./order.js";
import { OrderedAttacker, orderGround } from "./orderedAttacker.js";
import { SUGGESTED, choicesOf, defaultChoices, drawSuggestions, formInForce, formMarks, orderOf, replacedByChart, type OrderChoices } from "./orderForm.js";
import { orderHoldLine, orderObjective, orderTask } from "./orderTask.js";
import { MAX_SPOT_GRID, SPOT_MARGIN_M, against, areaOf, centreOf, clipAreaToMap, clipSegmentToMap, fromEdge, hullRound, middleOf, nearestOnLine, offsetLine, ringRound, spotsInside } from "./polyline.js";
import { isDrillSnapshot } from "./session.js";
import { REFERENCE_ORDERS } from "./referenceOrders.js";
import { telAzekaAssaultListing as listing } from "./scenarios/telAzekaAssault.js";

/**
 * The battle reads the drawn form of the measures it already carried out
 * (rules decision 134, step 2; the author's rulings of 2026-12-08): the
 * boundary by its two sides, the limit of advance and the final coordination
 * line as lines, checkpoints as a route, the assault position gone by on the
 * way in, the support-by-fire position stayed inside, the objective and a
 * sector of fire as their outlines.
 *
 * The map is drawn with y downward, so "left as drawn" of a line running up
 * the map (y falling) is the lesser x. Here the line of attack runs from
 * y 100 to y 500 on open, flat ground.
 */
const start: Point = { x: 0, y: 100 };
const objective: Point = { x: 0, y: 500 };
const company = (over: Partial<CompanyOrders> = {}): CompanyOrders => ({ scouts: new Map(), scoutsLieUp: true, hold: false, waitAt: new Map(), fallBackTo: start, ...over });
const trained: SquadDrill = { ...DOCTRINAL_DRILL, fireTeams: undefined };
const box = (x0: number, y0: number, x1: number, y1: number): Point[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];

/** A game on open ground with BLUE's squads where given, and RED's. */
function field(blue: [string, Point][], red: Point[] = []) {
  const g = new Game({ seed: 3, trackIntel: false, enforceC2: false });
  const us = blue.map(([id, at]) => g.addUnit(makeInfantry(id, "BLUE", "squad", at, 9)));
  const them = red.map((at, i) => g.addUnit(makeInfantry(`R${i + 1}`, "RED", "squad", at, 9)));
  g.beginTurn();
  return { g, us, them };
}
/** `turns` movement phases of the drill, `each` called after every one. */
function run(g: Game, task: DrillTask, drill: SquadDrill, state: DrillState, turns: number, each: () => void = () => {}) {
  for (let t = 0; t < turns; t++) {
    g.advanceToPhase("movement");
    drillMovement(g, task, drill, state);
    each();
    g.advanceToPhase("summary");
  }
}

describe("a drawn line, as the battle reads it", () => {
  // Up the map, then bending to the right of the page.
  const bent: Point[] = [{ x: 0, y: 400 }, { x: 0, y: 200 }, { x: 200, y: 200 }];

  it("has a left and a right as it was drawn, whichever way it bends, and both ends run on straight", () => {
    // Going up the map (y falling), the left hand is the lesser x.
    expect(against(bent, { x: -50, y: 300 }).left).toBeCloseTo(50);
    expect(against(bent, { x: 50, y: 300 }).left).toBeCloseTo(-50);
    // Round the bend the left is the top of the page, though that is no compass side of the first stretch.
    expect(against(bent, { x: 100, y: 150 }).left).toBeCloseTo(50);
    expect(against(bent, { x: 100, y: 250 }).left).toBeCloseTo(-50);
    // Off either end the line runs on: a point behind its first point still has a side.
    const behind = against(bent, { x: -30, y: 600 });
    expect(behind.left).toBeCloseTo(30);
    expect(behind.before).toBe(true);
    expect(behind.past).toBe(false);
    const beyond = against(bent, { x: 500, y: 230 });
    expect(beyond.left).toBeCloseTo(-30);
    expect(beyond.past).toBe(true);
    // Square to the line, into its left.
    expect(against(bent, { x: 50, y: 300 }).normal.x).toBeCloseTo(-1);
    // In the corner's own angle the side is the corner's, not either stretch's guess.
    expect(against(bent, { x: -40, y: 160 }).left).toBeGreaterThan(0);
    expect(against(bent, { x: 40, y: 240 }).left).toBeLessThan(0);
  });

  it("is moved bodily to a side, found the nearest point of, and cut to the map", () => {
    expect(offsetLine([{ x: 0, y: 400 }, { x: 0, y: 200 }], 20)).toEqual([{ x: -20, y: 400 }, { x: -20, y: 200 }]);
    expect(nearestOnLine(bent, { x: 90, y: 150 })).toEqual({ x: 90, y: 200 });
    // Not run on: past its end the nearest point is the end.
    expect(nearestOnLine(bent, { x: 500, y: 230 })).toEqual({ x: 200, y: 200 });
    expect(clipSegmentToMap({ x: -100, y: 50 }, { x: 300, y: 50 }, 200, 100)).toEqual([{ x: 0, y: 50 }, { x: 200, y: 50 }]);
    expect(clipSegmentToMap({ x: -100, y: 500 }, { x: 300, y: 500 }, 200, 100)).toBeUndefined();
    // An outline half off the map keeps the half that is on it.
    const cut = clipAreaToMap(box(-50, 20, 50, 80), 200, 100);
    expect(Math.min(...cut.map((p) => p.x))).toBe(0);
    expect(Math.max(...cut.map((p) => p.x))).toBe(50);
    expect(clipAreaToMap(box(300, 20, 400, 80), 200, 100)).toHaveLength(0);
  });

  it("gives an outline its centre and the spots inside it, never none", () => {
    expect(centreOf(box(0, 0, 100, 60))).toEqual({ x: 50, y: 30 });
    const spots = spotsInside(box(0, 0, 100, 60));
    expect(spots.length).toBeGreaterThan(6);
    // Clear of its edge, so a force come up to its spot is inside the outline and not on its line.
    expect(spots.every((p) => fromEdge(box(0, 0, 100, 60), p) >= SPOT_MARGIN_M)).toBe(true);
    expect(fromEdge(box(0, 0, 100, 60), { x: 50, y: 70 })).toBeCloseTo(10);
    // Too narrow for that, it still has the grid's spots inside it.
    expect(spotsInside(box(0, 0, 100, 20)).every((p) => p.y >= 0 && p.y <= 20)).toBe(true);
    expect(spotsInside(box(0, 0, 100, 20)).length).toBeGreaterThan(3);
    // Narrower than the grid: its centre.
    expect(spotsInside(box(3, 3, 9, 9))).toEqual([{ x: 6, y: 6 }]);
    const ring = ringRound({ x: 100, y: 100 }, 40);
    expect(ring).toHaveLength(12);
    for (const p of ring) expect(Math.hypot(p.x - 100, p.y - 100)).toBeCloseTo(40);
  });
});

describe("a drawn limit of advance and final coordination line (FM 3-90 A-52, A-53)", () => {
  it("reads a straight drawn line as the form's own line at the same place", () => {
    const form = limitOfAdvanceFrom(start, objective, 200);
    const drawn = limitAlong([{ x: -400, y: 700 }, { x: 400, y: 700 }], start, objective);
    for (const p of [{ x: 0, y: 650 }, { x: 250, y: 705 }, { x: -900, y: 100 }, { x: 30, y: 900 }]) expect(pastLimit(drawn, p)).toBeCloseTo(pastLimit(form, p));
    // Drawn the other way round it is the same limit: past it is the side away from the start line, not a side of the pen.
    const reversed = limitAlong([{ x: 400, y: 700 }, { x: -400, y: 700 }], start, objective);
    expect(pastLimit(reversed, { x: 0, y: 750 })).toBeCloseTo(50);
    expect(reversed.at).toEqual({ x: 0, y: 700 });
    expect(reversed.beyond.y).toBeCloseTo(1);
  });

  it("stops a move at a bent line where the move meets it, and past its drawn ends too", () => {
    // A chevron pointing away from the company: nearer on the flanks than on the line of attack.
    const loa = limitAlong([{ x: -300, y: 600 }, { x: 0, y: 700 }, { x: 300, y: 600 }], start, objective);
    expect(pastLimit(loa, { x: 0, y: 690 })).toBeLessThan(0);
    expect(pastLimit(loa, { x: -250, y: 690 })).toBeGreaterThan(0);
    const stop = shortOfLimit(loa, { x: -250, y: 500 }, { x: -250, y: 800 });
    expect(pastLimit(loa, stop)).toBeCloseTo(-5, 0);
    // Wide of where it was drawn to, its last stretch runs on.
    expect(pastLimit(loa, { x: 600, y: 520 })).toBeGreaterThan(0);
  });

  it("stops an untrained squad chasing a fled enemy at the drawn limit, where it would have run on", () => {
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company: company() };
    const chase = field([["BLUE-1-1", { x: 0, y: 495 }]], [{ x: 0, y: 780 }]);
    run(chase.g, task, PLAIN_SCRIPT, new DrillState(), 6);
    expect(chase.us[0]!.position.y).toBeGreaterThan(720);
    const loa = limitAlong([{ x: -300, y: 660 }, { x: 0, y: 700 }, { x: 300, y: 660 }], start, objective);
    const held = field([["BLUE-1-1", { x: 0, y: 495 }]], [{ x: 0, y: 780 }]);
    run(held.g, { ...task, limitOfAdvance: loa }, PLAIN_SCRIPT, new DrillState(), 6, () => expect(pastLimit(loa, held.us[0]!.position)).toBeLessThanOrEqual(0));
    expect(held.us[0]!.position.y).toBeGreaterThan(650); // it went as far as the line
  });

  it("holds the assaulting squads at the drawn final coordination line until the fires lift, in place of the drill's 200 m", () => {
    // 110 m from the enemy: nearer than the drill's own hold-short distance, so stopping there is the line's doing.
    const fcl = limitAlong([{ x: -300, y: 395 }, { x: 300, y: 385 }], start, objective);
    const orders = company({ holdShort: true });
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company: orders, finalCoordinationLine: fcl };
    const { g, us } = field([["BLUE-1-1", { x: -20, y: 120 }], ["BLUE-1-2", { x: 20, y: 120 }]], [objective]);
    const state = new DrillState();
    run(g, task, trained, state, 14, () => {
      for (const u of us) expect(pastLimit(fcl, u.position), u.id).toBeLessThanOrEqual(0);
    });
    // Up against the line, past where the 200 m rule would have stopped them.
    for (const u of us) {
      expect(u.position.y, u.id).toBeGreaterThan(320);
      expect(pastLimit(fcl, u.position), u.id).toBeGreaterThan(-HELD_AT_LINE_M);
    }
    // …and the company counts them as held at its line (how long it waits for its support, when it lifts).
    const holds = orderHoldLine({ finalCoordinationLine: fcl })!;
    expect(us.every((u) => holds(u.position))).toBe(true);
    expect(holds(start)).toBe(false);
    // The fires lifted: in they go.
    task.company = company();
    run(g, task, trained, state, 4);
    expect(us.some((u) => pastLimit(fcl, u.position) > 0)).toBe(true);
  });

  it("without a drawn line the drill's own distance from the enemy still holds the assault", () => {
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company: company({ holdShort: true }) };
    const { g, us } = field([["BLUE-1-1", { x: 0, y: 120 }]], [objective]);
    run(g, task, trained, new DrillState(), 14);
    expect(us[0]!.position.y).toBeLessThan(330);
  });
});

describe("drawn checkpoints: a route, in the order drawn (the author, 2026-12-08)", () => {
  it("takes a force by each checkpoint in turn on its way to the objective", () => {
    const route: Point[] = [{ x: 250, y: 200 }, { x: -200, y: 350 }];
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company: company(), route };
    const { g, us } = field([["BLUE-1-1", { x: 0, y: 100 }]]);
    const state = new DrillState();
    const near: number[] = [Infinity, Infinity];
    const firstAt: number[] = [-1, -1];
    let turn = 0;
    run(g, task, trained, state, 16, () => {
      turn++;
      route.forEach((cp, i) => {
        const d = Math.hypot(us[0]!.position.x - cp.x, us[0]!.position.y - cp.y);
        near[i] = Math.min(near[i]!, d);
        if (d <= 60 && firstAt[i]! < 0) firstAt[i] = turn;
      });
    });
    // By the first, then the second — well off the straight line between the start and the objective — and on to the objective.
    expect(near[0]).toBeLessThanOrEqual(60);
    expect(near[1]).toBeLessThanOrEqual(60);
    expect(firstAt[0]).toBeLessThan(firstAt[1]!);
    expect(state.routeAt.get("BLUE-1-1")).toBe(2);
    expect(Math.hypot(us[0]!.position.x - objective.x, us[0]!.position.y - objective.y)).toBeLessThan(150);
  });

  it("is the drill's, not the company's axis: a saved drill carries where each force is on it", () => {
    const state = new DrillState();
    state.routeAt.set("BLUE-1-1", 1);
    state.assaultPosts.set("BLUE-1-1", { x: 10, y: 20 });
    state.passedAssaultPosition.add("BLUE-1-2");
    state.supportPosts.set("BLUE-2-1", { x: 30, y: 40 });
    const back = DrillState.restore(JSON.parse(JSON.stringify(state.snapshot())) as ReturnType<DrillState["snapshot"]>);
    expect(back.snapshot()).toEqual(state.snapshot());
    expect(back.routeAt.get("BLUE-1-1")).toBe(1);
    expect(back.passedAssaultPosition.has("BLUE-1-2")).toBe(true);
    // A save from before the drill read a drawing has none of it, and restores to none.
    expect(new DrillState().snapshot().routeAt).toBeUndefined();
  });
});

describe("a drawn assault position (ATP 3-21.8 para 4-114; the author, 2026-12-08: on the way in)", () => {
  const position = box(-60, 300, 60, 360);

  it("is gone by on the way in when nothing holds the assault", () => {
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company: company(), assaultPosition: position };
    const { g, us } = field([["BLUE-1-1", { x: 150, y: 100 }]]);
    const state = new DrillState();
    let inside = 0;
    run(g, task, trained, state, 12, () => {
      if (pointInPolygon(us[0]!.position, position)) inside++;
    });
    // Through it — it started well to one side of the straight way in — and on, without waiting there.
    expect(inside).toBeGreaterThan(0);
    expect(inside).toBeLessThan(4);
    expect(state.passedAssaultPosition.has("BLUE-1-1")).toBe(true);
    expect(us[0]!.position.y).toBeGreaterThan(400);
  });

  it("is halted in while the assault is held, each squad at its own place inside, and left when the hold ends", () => {
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company: company({ holdShort: true }), assaultPosition: position };
    const { g, us } = field([["BLUE-1-1", { x: -20, y: 100 }], ["BLUE-1-2", { x: 20, y: 100 }]]);
    const state = new DrillState();
    run(g, task, trained, state, 12);
    for (const u of us) expect(pointInPolygon(u.position, position), u.id).toBe(true);
    const posts = [...state.assaultPosts.values()];
    expect(posts).toHaveLength(2);
    expect(Math.hypot(posts[0]!.x - posts[1]!.x, posts[0]!.y - posts[1]!.y)).toBeGreaterThanOrEqual(15);
    expect(state.passedAssaultPosition.size).toBe(0);
    const holds = orderHoldLine({ assaultPosition: position })!;
    expect(us.every((u) => holds(u.position))).toBe(true);
    // Still there while held, however long.
    run(g, task, trained, state, 4);
    for (const u of us) expect(pointInPolygon(u.position, position), u.id).toBe(true);
    task.company = company();
    run(g, task, trained, state, 6);
    expect(state.passedAssaultPosition.size).toBe(2);
    for (const u of us) expect(u.position.y, u.id).toBeGreaterThan(400);
  });
});

describe("the order form's \"move up\" beside a drawn assault position (the author's second ruling, 2026-12-08: the drawing says where, the form when)", () => {
  const position = box(-60, 300, 60, 360);
  const squads: [string, Point][] = [["BLUE-1-1", { x: -20, y: 100 }], ["BLUE-1-2", { x: 20, y: 100 }]];

  it("takes the company up into the drawn outline before H-hour, each squad to its own place, and it assaults from there", () => {
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company: company({ hold: true, upToDrawn: true }), assaultPosition: position };
    const { g, us } = field(squads);
    const state = new DrillState();
    run(g, task, trained, state, 10);
    for (const u of us) expect(pointInPolygon(u.position, position), u.id).toBe(true);
    const posts = [...state.assaultPosts.values()];
    expect(posts).toHaveLength(2);
    expect(Math.hypot(posts[0]!.x - posts[1]!.x, posts[0]!.y - posts[1]!.y)).toBeGreaterThanOrEqual(15);
    // Waiting there: not gone by, however long.
    const waited = us.map((u) => ({ ...u.position }));
    run(g, task, trained, state, 4);
    expect(us.map((u) => u.position)).toEqual(waited);
    expect(state.passedAssaultPosition.size).toBe(0);
    // A company not moved up waits where it was told to, the drawing or no.
    const still = field(squads);
    run(still.g, { ...task, company: company({ hold: true }) }, trained, new DrillState(), 6);
    expect(still.us.map((u) => u.position)).toEqual(squads.map(([, p]) => p));
    // Sent in: on to the objective from where it stands.
    task.company = company({ upToDrawn: true });
    run(g, task, trained, state, 5);
    expect(state.passedAssaultPosition.size).toBe(2);
    for (const u of us) expect(u.position.y, u.id).toBeGreaterThan(400);
  });

  it("goes up by the drawn checkpoints, and once in the position is not brought back to one, nor to the position by the form's axis", () => {
    const route: Point[] = [{ x: 200, y: 150 }, { x: 100, y: 260 }];
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company: company({ hold: true, upToDrawn: true }), route, assaultPosition: position };
    const { g, us } = field([["BLUE-1-1", { x: 0, y: 100 }]]);
    const state = new DrillState();
    let nearFirst = Infinity;
    run(g, task, trained, state, 12, () => (nearFirst = Math.min(nearFirst, Math.hypot(us[0]!.position.x - 200, us[0]!.position.y - 150))));
    expect(nearFirst).toBeLessThanOrEqual(60);
    expect(state.routeAt.get("BLUE-1-1")).toBe(2);
    expect(pointInPolygon(us[0]!.position, position)).toBe(true);
    // Sent in with the form's axis by a flank: by that point and on — never back into the position it assaulted from.
    const flank = { x: 220, y: 420 };
    task.company = company({ upToDrawn: true, attackVia: flank });
    let left = false;
    let nearFlank = Infinity;
    run(g, { ...task, route: undefined }, trained, state, 9, () => {
      const inside = pointInPolygon(us[0]!.position, position);
      if (left) expect(inside).toBe(false);
      if (!inside) left = true;
      nearFlank = Math.min(nearFlank, Math.hypot(us[0]!.position.x - flank.x, us[0]!.position.y - flank.y));
    });
    expect(left).toBe(true);
    expect(nearFlank).toBeLessThanOrEqual(60);
    expect(us[0]!.position.y).toBeGreaterThan(400);
  });

  it("keeps a moved-up squad at its place while the assault is held, whatever axis point is ahead, and a reserve at its place after", () => {
    const flank = { x: 220, y: 420 };
    const orders = (over: Partial<CompanyOrders>) =>
      company({ upToDrawn: true, platoonOf: new Map([["BLUE-1-1", "BLUE-1"], ["BLUE-2-1", "BLUE-2"]]), platoonTasks: new Map([["BLUE-2", "reserve"]]), ...over });
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company: orders({ hold: true }), assaultPosition: position };
    const { g, us } = field([["BLUE-1-1", { x: -20, y: 100 }], ["BLUE-2-1", { x: 20, y: 100 }]]);
    const state = new DrillState();
    run(g, task, trained, state, 10);
    const places = us.map((u) => ({ ...u.position }));
    for (const p of places) expect(pointInPolygon(p, position)).toBe(true);
    // Sent in, the assault held (its support not set, the fires not lifted): nobody leaves for the flank.
    task.company = orders({ holdShort: true, attackVia: flank });
    run(g, task, trained, state, 5);
    expect(us.map((u) => u.position)).toEqual(places);
    // The hold over: the assaulting squad goes, the reserve keeps its place in the position — it is not walked back to the start line.
    task.company = orders({ attackVia: flank });
    run(g, task, trained, state, 8);
    expect(pointInPolygon(us[0]!.position, position)).toBe(false);
    expect(us[1]!.position).toEqual(places[1]);
  });

  it("takes only the checkpoints that lead to the position before it, and the ones beyond it from it — moved up or going by", () => {
    // One checkpoint short of the position and to a side, one beyond it toward the objective.
    const route: Point[] = [{ x: 150, y: 200 }, { x: 150, y: 440 }];
    const beyond = route[1]!;
    const near = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
    // Moved up: by the first, into the position, and no further while it waits.
    const waiting: DrillTask = { side: "BLUE", attacking: true, objective, company: company({ hold: true, upToDrawn: true }), route, assaultPosition: position };
    const a = field([["BLUE-1-1", { x: 0, y: 100 }]]);
    const state = new DrillState();
    let furthest = 0;
    run(a.g, waiting, trained, state, 14, () => (furthest = Math.max(furthest, a.us[0]!.position.y)));
    expect(state.routeAt.get("BLUE-1-1")).toBe(1);
    expect(pointInPolygon(a.us[0]!.position, position)).toBe(true);
    expect(furthest).toBeLessThanOrEqual(360);
    // Sent in from it: by the checkpoint beyond, and on to the objective.
    let nearBeyond = Infinity;
    run(a.g, { ...waiting, company: company({ upToDrawn: true }) }, trained, state, 8, () => (nearBeyond = Math.min(nearBeyond, near(a.us[0]!.position, beyond))));
    expect(nearBeyond).toBeLessThanOrEqual(60);
    expect(state.routeAt.get("BLUE-1-1")).toBe(2);
    expect(a.us[0]!.position.y).toBeGreaterThan(440);
    // Not moved up, going by it on the way in: the same order — the position before the checkpoint beyond it.
    const b = field([["BLUE-1-1", { x: 0, y: 100 }]]);
    const going = new DrillState();
    let wentBy = 0;
    let reachedBeyond = 0;
    let turn = 0;
    let closing = 0;
    run(b.g, { ...waiting, company: company() }, trained, going, 20, () => {
      turn += 1;
      if (!wentBy && going.passedAssaultPosition.has("BLUE-1-1")) {
        wentBy = turn;
        // The phase it goes by: straight for the checkpoint beyond, not a phase toward the objective first.
        closing = near(b.us[0]!.position, beyond) - near(b.g.standingOrderFor("BLUE-1-1")!.destination!, beyond);
      }
      if (!reachedBeyond && near(b.us[0]!.position, beyond) <= 60) reachedBeyond = turn;
    });
    expect(wentBy).toBeGreaterThan(0);
    expect(closing).toBeGreaterThan(45); // a phase's move here is 50 m; a phase toward the objective closes under 10
    expect(reachedBeyond).toBeGreaterThan(wentBy);
    expect(b.us[0]!.position.y).toBeGreaterThan(440);
  });

  it("checks the trigger on a drawn position as it does the form's own: no scouts to find the enemy, or a trigger that is none, is refused", () => {
    const chart: ChartMeasure[] = [{ id: "m1", kind: "assaultPosition", name: "עמדת הסתערות 1", points: box(470, 600, 590, 660) }];
    const PLATOONS = ["BLUE-1", "BLUE-2", "BLUE-3"];
    const form = { ...defaultChoices(REFERENCE_ORDERS), scouts: 0 as const, moveUp: "found" as const };
    // The form's own move-up with nobody sent to find the enemy is refused; the same beside a drawn position is too.
    expect(validateOrder(orderOf(form, listing.id, "BLUE", 60), PLATOONS).map((p) => p.code)).toContain("noScoutsToFind");
    expect(validateOrder(orderOf({ ...form, chart }, listing.id, "BLUE", 60), PLATOONS).map((p) => p.code)).toContain("noScoutsToFind");
    // "At once" needs no scouts, drawn or not.
    expect(validateOrder(orderOf({ ...form, moveUp: "atOnce", chart }, listing.id, "BLUE", 60), PLATOONS).map((p) => p.code)).not.toContain("noScoutsToFind");
    // A file's drawn position with a trigger that is not one is refused when it is read, not met in the middle of the battle.
    const good = orderOf({ ...defaultChoices(REFERENCE_ORDERS), moveUp: "atOnce", chart }, listing.id, "BLUE", 60);
    expect(validateOrder(good, PLATOONS)).toEqual([]);
    const bad = { ...good, execution: { ...good.execution, measures: good.execution.measures.map((m) => (m.kind === "assaultPosition" ? ({ ...m, occupy: { all: "x" } } as unknown as ControlMeasure) : m)) } };
    expect(validateOrder(bad, PLATOONS).length).toBeGreaterThan(0);
  });

  it("plays on the tel: told to move up, the company closes on the drawn outline before it is sent in, each squad for a place inside it", () => {
    const outline = box(470, 600, 590, 660);
    const centre = { x: 530, y: 630 };
    const chart: ChartMeasure[] = [{ id: "m1", kind: "assaultPosition", name: "עמדת הסתערות 1", points: outline }];
    const play = (moveUp: OrderChoices["moveUp"]) => {
      const written = orderOf({ ...defaultChoices(REFERENCE_ORDERS), moveUp, chart }, listing.id, "BLUE", 60);
      expect(validateOrder(written, ["BLUE-1", "BLUE-2", "BLUE-3"])).toEqual([]);
      const b = listing.build(1001);
      const g = b.game;
      const defender = new ComputerDefender(g, "RED", b);
      defender.plan(g);
      const ordered = new OrderedAttacker(g, "BLUE", written, b, listing.brief, b.reserves ?? []);
      const company = ordered.asked.company;
      g.beginTurn();
      // How far each squad of the main body is from the outline, the turn before the company may first be moved up and as long as it waits.
      const main = () => g.units.filter((u) => u.side === "BLUE" && u.kind === "infantry" && !u.neutralized && !company.isScout(u));
      const off = (u: { position: Point }) => Math.hypot(u.position.x - centre.x, u.position.y - centre.y);
      const first = new Map<string, number>();
      const last = new Map<string, number>();
      let movedUpOn = 0;
      for (let turn = 1; turn <= 14 && company.released === undefined; turn++) {
        for (const act of buildActivations(g.initiativeOrder)) {
          if (g.phase !== act.phase) ordered.heard(g.advanceToPhase(act.phase).resolved);
          const side = act.side === "BLUE" ? ordered : defender;
          if (act.phase === "targeting") side.targeting(g);
          else if (act.phase === "movement") side.movement(g);
          else side.combat(g);
        }
        ordered.heard(g.advanceToPhase("initiative").resolved);
        if (company.movedUp && !movedUpOn) movedUpOn = turn;
        if (company.released !== undefined) break;
        for (const u of main()) {
          if (turn === 4) first.set(u.id, off(u));
          if (turn >= 4) last.set(u.id, off(u));
        }
      }
      const closer = [...first].filter(([id, d]) => d - (last.get(id) ?? d) >= 100).length;
      return { closer, movedUpOn, released: company.released, memory: ordered.snapshot().drill };
    };
    const up = play("atOnce");
    // Moved up before it was sent in: squads of the main body 100 m and more nearer the outline while they wait, each given a
    // place inside it.
    expect(up.movedUpOn).toBeGreaterThan(0);
    expect(up.released === undefined || up.released > up.movedUpOn).toBe(true);
    expect(up.closer).toBeGreaterThanOrEqual(4);
    expect(up.memory.assaultPosts?.length).toBeGreaterThanOrEqual(8);
    expect(up.memory.assaultPosts?.every(([, p]) => pointInPolygon(p, outline))).toBe(true);
    // "Move up: none" beside the same drawing: the company waits where it was told to until it is sent in.
    const by = play("no");
    expect(by.movedUpOn).toBe(0);
    expect(by.closer).toBe(0);
  }, 240_000);
});

describe("a drawn support-by-fire position (FM 3-90 A-58; the author, 2026-12-08: stays inside the outline)", () => {
  it("takes the supporting platoon into its outline and keeps it there, further off than the drill would have closed to", () => {
    // 370 to 430 m from the enemy: the drill's own base of fire closes to its fire range, 300 m.
    const position = box(100, 80, 220, 140);
    const orders = company({ platoonOf: new Map([["BLUE-2-1", "BLUE-2"], ["BLUE-2-2", "BLUE-2"], ["BLUE-1-1", "BLUE-1"]]), platoonTasks: new Map([["BLUE-2", "support"]]) });
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company: orders, supportPositions: { "BLUE-2": position } };
    const { g, us } = field([["BLUE-2-1", { x: -100, y: 60 }], ["BLUE-2-2", { x: -60, y: 60 }], ["BLUE-1-1", { x: 0, y: 100 }]], [objective]);
    const state = new DrillState();
    run(g, task, trained, state, 8);
    const [a, b, assault] = us;
    for (const u of [a!, b!]) expect(pointInPolygon(u.position, position), u.id).toBe(true);
    expect(Math.hypot(a!.position.x - b!.position.x, a!.position.y - b!.position.y)).toBeGreaterThanOrEqual(15);
    // The assaulting platoon is not sent there.
    expect(pointInPolygon(assault!.position, position)).toBe(false);
    const held = us.slice(0, 2).map((u) => ({ ...u.position }));
    run(g, task, trained, state, 6);
    expect(us.slice(0, 2).map((u) => ({ ...u.position }))).toEqual(held);
    // Without the drawing the same platoon closes to its fire range.
    const free = field([["BLUE-2-1", { x: -100, y: 60 }]], [objective]);
    run(free.g, { ...task, supportPositions: {} }, trained, new DrillState(), 8);
    expect(Math.hypot(free.us[0]!.position.x - objective.x, free.us[0]!.position.y - objective.y)).toBeLessThan(330);
  });
});

describe("a drawn objective and a drawn sector of fire: the outline is the measure (FM 3-90 A-29, A-83)", () => {
  const outline = box(-40, 440, 160, 520);
  const drill = trained;

  it("is taken when an assaulting force is inside the outline with no known enemy inside it", () => {
    const { g, us, them } = field([["BLUE-1-1", { x: 100, y: 480 }]], [{ x: -60, y: 500 }]);
    const round: DrillTask = { side: "BLUE", attacking: true, objective };
    const drawn: DrillTask = { ...round, objectiveArea: outline };
    // 60 m from the centre: on the objective by the drill's radius, outside it as drawn.
    expect(onObjective(round, them[0]!.position, 100)).toBe(true);
    expect(onObjective(drawn, them[0]!.position, 100)).toBe(false);
    expect(seizedBy(round, drill, them, us, undefined, true)).toBe(false);
    expect(seizedBy(drawn, drill, them, us, undefined, true)).toBe(true);
    // An enemy inside the outline, and it is not taken; nor with nobody of ours inside it.
    them[0]!.position = { x: 150, y: 450 };
    expect(seizedBy(drawn, drill, them, us, undefined, true)).toBe(false);
    them[0]!.position = { x: -60, y: 500 };
    us[0]!.position = { x: -90, y: 500 };
    expect(onObjective(round, us[0]!.position, 100)).toBe(true);
    expect(seizedBy(drawn, drill, them, us, undefined, true)).toBe(false);
    void g;
  });

  it("is a platoon's primary sector where one is drawn, everything outside it secondary", () => {
    const { us, them } = field([["BLUE-1-1", start], ["BLUE-2-1", start]], [{ x: 100, y: 480 }, { x: -200, y: 480 }]);
    const task: DrillTask = { side: "BLUE", attacking: true, objective, sectors: sectorsFrom(start, objective, { "BLUE-2": "west" }, { "BLUE-1": outline }) };
    const mine = sectorOf(task, us[0]!)!;
    expect(mine(them[0]!)).toBe(true);
    expect(mine(them[1]!)).toBe(false);
    // The other platoon's half is still a half.
    expect(sectorOf(task, us[1]!)).toBeDefined();
  });
});

describe("a drawn boundary: each side is a force's side (the author, 2026-12-08)", () => {
  it("gives the platoons its left and its right as drawn, and reads the same from either end", () => {
    // Up the map from the start line, then bending to the right of the page.
    const line: Point[] = [{ x: 0, y: 100 }, { x: 0, y: 300 }, { x: 150, y: 400 }];
    const b = boundaryAlong(line, { left: ["BLUE-1"], right: ["BLUE-2"] }, start);
    // Going down the page (y rising), the left hand is the greater x.
    const leftSide = { x: 60, y: 200 };
    const rightSide = { x: -60, y: 200 };
    expect(laneOf(b, leftSide)).toBe(b.byPlatoon["BLUE-1"]);
    expect(laneOf(b, rightSide)).toBe(b.byPlatoon["BLUE-2"]);
    expect(b.byPlatoon["BLUE-1"]).not.toBe(b.byPlatoon["BLUE-2"]);
    // Round the bend the same platoon's side is still its side.
    expect(laneOf(b, { x: 130, y: 330 })).toBe(b.byPlatoon["BLUE-1"]);
    expect(laneOf(b, { x: 40, y: 400 })).toBe(b.byPlatoon["BLUE-2"]);
    // Past where it was drawn to there are no lanes; behind its first point there still are.
    expect(laneOf(b, { x: 300, y: 520 })).toBeUndefined();
    expect(laneOf(b, { x: 60, y: 20 })).toBe(b.byPlatoon["BLUE-1"]);
    // Drawn from the far end, the sides are the pen's the other way round — and the ground each platoon is given is the same.
    const back = boundaryAlong([...line].reverse(), { left: ["BLUE-2"], right: ["BLUE-1"] }, start);
    for (const p of [leftSide, rightSide, { x: 130, y: 330 }, { x: 40, y: 400 }]) expect(laneOf(back, p) === back.byPlatoon["BLUE-1"], JSON.stringify(p)).toBe(laneOf(b, p) === b.byPlatoon["BLUE-1"]);
    expect(laneOf(back, { x: 300, y: 520 })).toBeUndefined();
  });

  it("reads a straight drawn line as the form's own boundary at the same place", () => {
    const form = boundaryFrom(start, objective, { "BLUE-1": "west", "BLUE-2": "east" });
    // The form's west is the lesser x; going down the page that is the line's right.
    const drawn = boundaryAlong([start, { x: 0, y: 400 }], { left: ["BLUE-2"], right: ["BLUE-1"] }, start);
    for (const p of [{ x: -30, y: 200 }, { x: 45, y: 380 }, { x: 10, y: 50 }, { x: -5, y: 450 }]) {
      const mine = (b: typeof form, k: string) => laneOf(b, p) === b.byPlatoon[k];
      expect(mine(drawn, "BLUE-1"), JSON.stringify(p)).toBe(mine(form, "BLUE-1"));
      expect(laneOf(drawn, p) === undefined).toBe(laneOf(form, p) === undefined);
      expect(Math.abs(westOfBoundary(drawn, p))).toBeCloseTo(Math.abs(westOfBoundary(form, p)));
    }
    expect(boundaryPath(drawn)).toEqual([start, { x: 0, y: 400 }]);
  });

  it("keeps a platoon on its own side of a bent line as it goes for the objective", () => {
    // The line bends across the straight way in: the platoon on its right has the objective on the other side of it.
    const line: Point[] = [{ x: 0, y: 100 }, { x: 0, y: 250 }, { x: -200, y: 420 }];
    const b = boundaryAlong(line, { left: ["BLUE-2"], right: ["BLUE-1"] }, start);
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company: company(), boundary: b };
    const { g, us } = field([["BLUE-1-1", { x: -40, y: 110 }]]);
    const own = b.byPlatoon["BLUE-1"];
    run(g, task, trained, new DrillState(), 10, () => {
      const lane = laneOf(b, us[0]!.position);
      expect(lane === undefined || lane === own, JSON.stringify(us[0]!.position)).toBe(true);
    });
    // Without the boundary the same squad goes straight in.
    const free = field([["BLUE-1-1", { x: -40, y: 110 }]]);
    run(free.g, { ...task, boundary: undefined } as DrillTask, trained, new DrillState(), 10);
    expect(free.us[0]!.position.y).toBeGreaterThan(us[0]!.position.y);
  });

  it("opens with each platoon on the side it starts on, and a platoon is moved from side to side or freed", () => {
    const line: Point[] = [{ x: 0, y: 900 }, { x: 0, y: 500 }];
    const sides = sidesByStart(line, { "BLUE-1": { x: -200, y: 950 }, "BLUE-2": { x: 150, y: 950 }, "BLUE-3": { x: 400, y: 950 } });
    // Going up the map, the left is the lesser x.
    expect(sides).toEqual({ left: ["BLUE-1"], right: ["BLUE-2", "BLUE-3"] });
    const m: ChartMeasure = { id: "m1", kind: "boundary", name: "גבול", points: line, ...sides };
    expect(sideOf(m, "BLUE-3")).toBe("right");
    const moved = withSide(m, "BLUE-3", "left");
    expect([moved.left, moved.right]).toEqual([["BLUE-1", "BLUE-3"], ["BLUE-2"]]);
    const freed = withSide(moved, "BLUE-1", "");
    expect(sideOf(freed, "BLUE-1")).toBe("");
    expect([freed.left, freed.right]).toEqual([["BLUE-3"], ["BLUE-2"]]);
  });
});

describe("the order's drawn measures, written and checked", () => {
  const PLATOONS = ["BLUE-1", "BLUE-2", "BLUE-3"];
  const A = REFERENCE_ORDERS[0]!.order;
  const withMeasures = (measures: ControlMeasure[]): CompanyOrder => ({ ...A, execution: { ...A.execution, measures: [...A.execution.measures, ...measures] } });
  const codes = (o: CompanyOrder) => validateOrder(o, PLATOONS).map((p) => p.code);
  const line = { name: "L", points: [{ x: 0, y: 300 }, { x: 100, y: 300 }] };

  it("takes a drawn boundary by its two sides only, each platoon on one", () => {
    expect(codes(withMeasures([{ kind: "boundary", lanes: {}, line, sides: { left: ["BLUE-1"], right: ["BLUE-2"] } }]))).toEqual([]);
    // No sides, lanes beside sides, a platoon on both, a platoon the side does not have, nobody on either.
    expect(codes(withMeasures([{ kind: "boundary", lanes: {}, line }]))).toEqual(["shape"]);
    expect(codes(withMeasures([{ kind: "boundary", lanes: { "BLUE-1": "west" }, sides: { left: [], right: [] } }]))).toEqual(["shape"]);
    expect(codes(withMeasures([{ kind: "boundary", lanes: { "BLUE-1": "west" }, line, sides: { left: [], right: ["BLUE-2"] } }]))).toEqual(["shape"]);
    expect(codes(withMeasures([{ kind: "boundary", lanes: {}, line, sides: { left: ["BLUE-1"], right: ["BLUE-1"] } }]))).toEqual(["shape"]);
    expect(codes(withMeasures([{ kind: "boundary", lanes: {}, line, sides: { left: ["BLUE-9"], right: [] } }]))).toEqual(["noSuchPlatoon"]);
    expect(codes(withMeasures([{ kind: "boundary", lanes: {}, line, sides: { left: [], right: [] } }]))).toEqual(["boundaryEmpty"]);
  });

  it("takes drawn checkpoints as a route, but not one mixed with a place the engine offers", () => {
    const pin = (x: number): ControlMeasure => ({ kind: "checkpoint", name: `CP ${x}`, at: { at: { x, y: 300 } } });
    expect(codes(withMeasures([pin(1), pin(2), pin(3)]))).toEqual([]);
    expect(codes(withMeasures([pin(1), { kind: "checkpoint", name: "CP", at: { suggested: "flank" } }]))).toEqual(["onlyOneCheckpoint"]);
    expect(orderTask(withMeasures([pin(1), pin(2)]), start, objective).route).toEqual([{ x: 1, y: 300 }, { x: 2, y: 300 }]);
  });

  it("sends the company to the objective the mission names where it is drawn, and refuses a second one", () => {
    const area = box(400, 300, 600, 500);
    const drawn: CompanyOrder = { ...A, execution: { ...A.execution, measures: [A.execution.measures[0]!, { kind: "objective", name: A.mission.objective, at: { area } }] } };
    expect(codes(drawn)).toEqual([]);
    expect(orderObjective(drawn)).toEqual({ x: 500, y: 400 });
    expect(orderTask(drawn, start, orderObjective(drawn)!).objectiveArea).toEqual(area);
    expect(orderObjective(A)).toBeUndefined();
    // Drawn beside the tasking's own under the same name: two objectives in force.
    expect(codes(withMeasures([{ kind: "objective", name: A.mission.objective, at: { area } }]))).toEqual(["oneObjective"]);
    // Under another name it is not the one the company is sent to: refused all the same (decision 128).
    const other = withMeasures([{ kind: "objective", name: "OTHER", at: { area } }]);
    expect(codes(other)).toEqual(["oneObjective"]);
    expect(refusedMeasures(other)).toEqual([{ kind: "objective", name: "OTHER", at: { area } }]);
  });

  it("gives a support-by-fire position only to a platoon on the support task, and a platoon one position", () => {
    const sbf = (platoon: string, name = "SBF"): ControlMeasure => ({ kind: "supportByFirePosition", name, platoon, at: { area: box(0, 0, 50, 50) } });
    expect(codes(withMeasures([sbf("BLUE-1")]))).toEqual(["supportNotTasked"]);
    const supporting: CompanyOrder = { ...A, execution: { ...A.execution, tasks: { "BLUE-1": "support" }, measures: [...A.execution.measures, sbf("BLUE-1")] } };
    expect(codes(supporting)).toEqual([]);
    const two: CompanyOrder = { ...supporting, execution: { ...supporting.execution, measures: [...supporting.execution.measures, sbf("BLUE-1", "SBF 2")] } };
    expect(codes(two)).toEqual(["onePositionAPlatoon"]);
    expect(Object.keys(orderTask(supporting, start, objective).supportPositions ?? {})).toEqual(["BLUE-1"]);
  });
});

describe("the order form beside the chart (decision 134, step 2)", () => {
  const built = listing.build(1001);
  const ground = orderGround(built.game, "BLUE", built, built.reserves ?? []);
  const extent = { width: built.mapWidth, height: built.mapHeight };
  const order = (c: OrderChoices) => orderOf(c, listing.id, "BLUE", 60);
  const FORM: OrderChoices = {
    ...defaultChoices(REFERENCE_ORDERS),
    lanes: { "BLUE-1": "west", "BLUE-2": "east" },
    loa: 200,
    holdShort: true,
    moveUp: "found",
    axis: "west",
    tasks: { "BLUE-3": "support" },
    sectors: { "BLUE-1": "west" },
  };

  it("starts from the game's suggestions: what the form says, drawn where the game puts it, as an order that plays", () => {
    const chart = drawSuggestions(ground, FORM, extent);
    // Everything the form gives a place for — and no support-by-fire position for its supporting platoon: the game has no place for one.
    expect(chart.map((m) => m.kind)).toEqual(["objective", "limitOfAdvance", "finalCoordinationLine", "boundary", "sectorOfFire", "checkpoint", "assaultPosition"]);
    const drawn = order({ ...FORM, chart });
    expect(validateOrder(drawn, ground.platoons)).toEqual([]);
    // Every one of them in force, and none of the form's own of those kinds left beside it.
    expect(replacedByChart(chart)).toEqual({ lineOfDeparture: false, objective: true, assaultPosition: true, finalCoordinationLine: true, limitOfAdvance: true, boundary: true, checkpoint: true, support: [], sectors: ["BLUE-1"] });
    // …but for "move up", which a drawn assault position does not switch off: the drawing says where, the form when.
    expect(formInForce({ ...FORM, chart })).toMatchObject({ lanes: {}, loa: 0, holdShort: false, moveUp: "found", axis: "straight", sectors: {} });
    const aps = drawn.execution.measures.filter((m) => m.kind === "assaultPosition");
    expect(aps).toHaveLength(1);
    expect(aps[0]).toMatchObject({ at: { area: chart.find((m) => m.kind === "assaultPosition")!.points }, occupy: { when: "enemyFound" } });
    // "Move up: none" beside it: the same drawing with no trigger, gone by on the way in.
    const by = order({ ...FORM, moveUp: "no", chart });
    expect(by.execution.measures.find((m) => m.kind === "assaultPosition")).not.toHaveProperty("occupy");
    expect(choicesOf(by)!.moveUp).toBe("no");
    expect(choicesOf(order({ ...FORM, moveUp: "atOnce", chart }))!.moveUp).toBe("atOnce");
    // Every point of it on the map, and each measure named.
    for (const m of chart) {
      expect(m.name, m.kind).toBeTruthy();
      for (const p of m.points) expect(p.x >= 0 && p.x <= extent.width && p.y >= 0 && p.y <= extent.height, m.kind).toBe(true);
    }
    // Asked again, there is nothing more to draw; and a blank form draws the objective alone.
    expect(drawSuggestions(ground, { ...FORM, chart }, extent)).toEqual(chart);
    expect(drawSuggestions(ground, defaultChoices(REFERENCE_ORDERS), extent).map((m) => m.kind)).toEqual(["objective"]);
    // The form's marks for what is now drawn are gone from its map: the chart shows them.
    const kinds = formMarks(ground, { ...FORM, chart }).map((m) => m.kind);
    for (const k of ["objective", "loa", "boundary", "sector", "flank", "assault"]) expect(kinds, k).not.toContain(k);
    expect(formMarks(ground, FORM).map((m) => m.kind)).toEqual(expect.arrayContaining(["objective", "loa", "boundary", "sector", "flank", "assault"]));
    // The order reads back into the same form and chart.
    expect(order(choicesOf(drawn)!)).toEqual(drawn);
  });

  it("draws the assault position round the covered ground each squad would move up to: its size is the ground's (the author, 2026-12-08)", () => {
    // Doctrine gives it no size — "the last covered and concealed position" (FM 3-90 para A-44): the outline is round the places.
    const places = ground.assaultPlaces!;
    expect(places.length).toBeGreaterThan(1);
    const position = drawSuggestions(ground, FORM, extent).find((m) => m.kind === "assaultPosition")!.points;
    const spots = spotsInside(position);
    for (const p of places) {
      expect(pointInPolygon(p, position)).toBe(true);
      // A place the drill hands out inside the outline is at each squad's own covered ground, or beside it.
      expect(Math.min(...spots.map((s) => Math.hypot(s.x - p.x, s.y - p.y)))).toBeLessThanOrEqual(20);
    }
    // No dent in it, and no wider than the places and their margin.
    const n = position.length;
    for (let i = 0; i < n; i++) {
      const [a, b, c] = [position[i]!, position[(i + 1) % n]!, position[(i + 2) % n]!];
      expect((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)).toBeGreaterThanOrEqual(-1e-6);
    }
    for (const q of position) expect(Math.min(...places.map((p) => Math.hypot(q.x - p.x, q.y - p.y)))).toBeLessThanOrEqual(SUGGESTED.assaultMarginM + 1e-6);
    // Squads starting further apart have places further apart, and the outline is the wider for it: no radius of ours.
    const wide = { ...ground, assaultPlaces: [...places, { x: places[0]!.x + 300, y: places[0]!.y }] };
    expect(areaOf(drawSuggestions(wide, FORM, extent).find((m) => m.kind === "assaultPosition")!.points)).toBeGreaterThan(areaOf(position) * 2);
    // Ground that gives no squad a place: the ring round the last cover, as before; and none of either with "move up: none".
    const ring = drawSuggestions({ ...ground, assaultPlaces: [] }, FORM, extent).find((m) => m.kind === "assaultPosition")!.points;
    expect(ring).toHaveLength(12);
    for (const q of ring) expect(Math.hypot(q.x - ground.assaultPosition!.x, q.y - ground.assaultPosition!.y)).toBeCloseTo(SUGGESTED.assaultPositionM, 6);
    expect(drawSuggestions(ground, { ...FORM, moveUp: "no" }, extent).some((m) => m.kind === "assaultPosition")).toBe(false);
    // One place is its own ring.
    expect(hullRound([{ x: 100, y: 100 }], 30)).toHaveLength(8);
    expect(areaOf(hullRound([{ x: 100, y: 100 }, { x: 100, y: 100 }], 30))).toBeCloseTo(areaOf(ringRound({ x: 100, y: 100 }, 30, 8)), 6);
  });

  it("draws the form's lines where the form's own measures are: the same limit, the same lanes, the same objective", () => {
    const chart = drawSuggestions(ground, FORM, extent);
    const form = orderTask(order(FORM), ground.startLine, ground.objective);
    const drawnOrder = order({ ...FORM, chart });
    const centre = orderObjective(drawnOrder)!;
    // The suggested outline is round the tasking's place for the enemy: the company is sent where it was.
    expect(centre.x).toBeCloseTo(ground.objective.x, 6);
    expect(centre.y).toBeCloseTo(ground.objective.y, 6);
    const drawn = orderTask(drawnOrder, ground.startLine, centre);
    const samples: Point[] = [];
    for (let x = 100; x < extent.width; x += 150) for (let y = 100; y < extent.height; y += 150) samples.push({ x, y });
    for (const p of samples) {
      expect(pastLimit(drawn.limitOfAdvance!, p), JSON.stringify(p)).toBeCloseTo(pastLimit(form.limitOfAdvance!, p), 4);
      const mine = (b: NonNullable<typeof form.boundary>, k: string) => (laneOf(b, p) === undefined ? "none" : laneOf(b, p) === b.byPlatoon[k]);
      // A point on the line itself is in either lane by a hair of arithmetic: off it, the lanes are the same ground.
      if (Math.abs(westOfBoundary(form.boundary!, p)) > 1e-6) for (const k of ["BLUE-1", "BLUE-2"]) expect(mine(drawn.boundary!, k), `${k} ${JSON.stringify(p)}`).toBe(mine(form.boundary!, k));
      // On the objective by the drill's radius, inside the outline as drawn — but for the sliver between a ring's corners and the circle.
      const d = Math.hypot(p.x - ground.objective.x, p.y - ground.objective.y);
      if (d < SUGGESTED.objectiveM * 0.96 || d > SUGGESTED.objectiveM) expect(pointInPolygon(p, drawn.objectiveArea!)).toBe(d <= SUGGESTED.objectiveM);
    }
    // The final coordination line as far from the objective's centre as the drill's own hold-short distance.
    expect(pastLimit(drawn.finalCoordinationLine!, ground.objective)).toBeCloseTo(200, 4);
    // The supporting platoon is left to the drill's own base of fire.
    expect(drawn.supportPositions).toBeUndefined();
    expect(validateOrder(drawnOrder, ground.platoons)).toEqual([]);
  });

  it("is the same battle with the form's boundary drawn where the form puts it: the same requests, granted the same, the line moved the same", () => {
    const LANES: OrderChoices = { ...defaultChoices(REFERENCE_ORDERS), lanes: { "BLUE-1": "west", "BLUE-2": "east" } };
    const boundary = drawSuggestions(ground, LANES, extent).filter((m) => m.kind === "boundary");
    expect(boundary).toHaveLength(1);
    const play = (c: OrderChoices) => {
      const b = listing.build(1001);
      const g = b.game;
      const defender = new ComputerDefender(g, "RED", b);
      defender.plan(g);
      const ordered = new OrderedAttacker(g, "BLUE", order(c), b, listing.brief, b.reserves ?? []);
      g.beginTurn();
      for (let turn = 1; turn <= 26; turn++) {
        for (const act of buildActivations(g.initiativeOrder)) {
          if (g.phase !== act.phase) ordered.heard(g.advanceToPhase(act.phase).resolved);
          const side = act.side === "BLUE" ? ordered : defender;
          if (act.phase === "targeting") side.targeting(g);
          else if (act.phase === "movement") side.movement(g);
          else side.combat(g);
        }
        ordered.heard(g.advanceToPhase("initiative").resolved);
        for (let r = ordered.pendingRequest(g); r; r = ordered.pendingRequest(g)) ordered.answer(g, r.platoon, true);
      }
      return { ordered, at: g.units.map((u) => ({ id: u.id, x: u.position.x, y: u.position.y, fit: (u.soldiers ?? []).filter((s) => !s.neutralized).length })) };
    };
    const form = play(LANES);
    const drawn = play({ ...LANES, chart: boundary });
    // A request was made and granted, and one refused: the line was at work.
    expect(form.ordered.boundaryAnswers.some((a) => a.granted && a.to !== a.from)).toBe(true);
    expect(drawn.ordered.boundaryAnswers.map((a) => [a.platoon, a.turn, a.granted, !!a.blocked])).toEqual(form.ordered.boundaryAnswers.map((a) => [a.platoon, a.turn, a.granted, !!a.blocked]));
    drawn.ordered.boundaryAnswers.forEach((a, i) => expect(a.to).toBeCloseTo(form.ordered.boundaryAnswers[i]!.to, 6));
    expect(drawn.ordered.boundaryDrawn).toEqual({ moved: true });
    expect(form.ordered.boundaryDrawn).toBeUndefined();
    const [fl, dl] = [form.ordered.boundaryLine()!, drawn.ordered.boundaryLine()!];
    expect(dl).toHaveLength(fl.length);
    dl.forEach((p, i) => {
      expect(p.x).toBeCloseTo(fl[i]!.x, 6);
      expect(p.y).toBeCloseTo(fl[i]!.y, 6);
    });
    // …and every force where it was, as strong as it was.
    expect(drawn.at.map((u) => [u.id, u.fit])).toEqual(form.at.map((u) => [u.id, u.fit]));
    drawn.at.forEach((u, i) => {
      expect(u.x, u.id).toBeCloseTo(form.at[i]!.x, 4);
      expect(u.y, u.id).toBeCloseTo(form.at[i]!.y, 4);
    });
  }, 240_000);

  it("plays an order of drawn measures on the tel: nobody past the limit, the support in its position, the company sent to the outline", () => {
    const chart: ChartMeasure[] = [
      { id: "m1", kind: "objective", name: "יעד 1", points: box(440, 370, 600, 520) },
      { id: "m2", kind: "checkpoint", name: "נקודת ציון 1", points: [{ x: 560, y: 800 }] },
      { id: "m3", kind: "checkpoint", name: "נקודת ציון 2", points: [{ x: 520, y: 690 }] },
      { id: "m4", kind: "assaultPosition", name: "עמדת הסתערות 1", points: box(470, 600, 590, 660) },
      { id: "m5", kind: "finalCoordinationLine", name: "קו תיאום אחרון 1", points: [{ x: 250, y: 590 }, { x: 850, y: 570 }] },
      { id: "m6", kind: "supportByFirePosition", name: "עמדת חיפוי באש 1", platoon: "BLUE-3", points: box(650, 620, 760, 720) },
      { id: "m7", kind: "limitOfAdvance", name: "קו גבול התקדמות 1", points: [{ x: 200, y: 280 }, { x: 500, y: 250 }, { x: 900, y: 290 }] },
    ];
    const written = order({ ...defaultChoices(REFERENCE_ORDERS), tasks: { "BLUE-3": "support" }, chart });
    const b = listing.build(1001);
    const g = b.game;
    const defender = new ComputerDefender(g, "RED", b);
    defender.plan(g);
    const ordered = new OrderedAttacker(g, "BLUE", written, b, listing.brief, b.reserves ?? []);
    // Sent to the outline's centre, its plan made round it.
    expect(ordered.snapshot().objective).toEqual({ x: 520, y: 445 });
    const task = orderTask(written, ordered.snapshot().startLine, ordered.snapshot().objective);
    const support = chart[5]!.points;
    g.beginTurn();
    let supportIn = 0;
    for (let turn = 1; turn <= 36; turn++) {
      for (const act of buildActivations(g.initiativeOrder)) {
        if (g.phase !== act.phase) ordered.heard(g.advanceToPhase(act.phase).resolved);
        const side = act.side === "BLUE" ? ordered : defender;
        if (act.phase === "targeting") side.targeting(g);
        else if (act.phase === "movement") side.movement(g);
        else side.combat(g);
      }
      ordered.heard(g.advanceToPhase("initiative").resolved);
      const blue = g.units.filter((u) => u.side === "BLUE" && u.kind !== "command" && !u.neutralized && !u.routing && !u.surrendered);
      for (const u of blue) expect(pastLimit(task.limitOfAdvance!, u.position), `${u.id} turn ${turn}`).toBeLessThanOrEqual(0);
      supportIn = Math.max(supportIn, blue.filter((u) => u.id.startsWith("BLUE-3") && pointInPolygon(u.position, support)).length);
    }
    const memory = ordered.snapshot().drill;
    // The supporting platoon went into its position — three of its five elements there at once: under effective fire the
    // platoon's Break Contact drill still takes it back out, as it does a platoon with no position drawn — and every
    // place it was given is inside the outline. The assaulting squads went by both checkpoints and through the assault position.
    expect(supportIn).toBeGreaterThanOrEqual(3);
    expect(memory.supportPosts).toHaveLength(5);
    expect(memory.supportPosts?.every(([id, p]) => id.startsWith("BLUE-3") && pointInPolygon(p, support))).toBe(true);
    expect(memory.routeAt?.filter(([, k]) => k === 2).length).toBeGreaterThanOrEqual(3);
    expect(memory.routeAt?.some(([id]) => id.startsWith("BLUE-3"))).toBe(false);
    expect(memory.assaultPosts?.every(([, p]) => pointInPolygon(p, chart[3]!.points))).toBe(true);
    expect(memory.passedAssaultPosition?.length).toBeGreaterThanOrEqual(2);
  }, 240_000);
});

describe("what the review of step 2 found (2026-12-08)", () => {
  it("leaves a supporting platoon on the objective once it is taken: it is not sent back to its drawn position", () => {
    const position = box(100, 180, 220, 260);
    const orders = company({ platoonOf: new Map([["BLUE-2-1", "BLUE-2"], ["BLUE-1-1", "BLUE-1"]]), platoonTasks: new Map([["BLUE-2", "support"]]) });
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company: orders, supportPositions: { "BLUE-2": position } };
    // The assaulting squad stands on the objective, nobody of the enemy's known near it: taken.
    const { g, us } = field([["BLUE-2-1", { x: 160, y: 220 }], ["BLUE-1-1", { x: 0, y: 495 }]]);
    const state = new DrillState();
    state.objectiveFound = true;
    const support = us[0]!;
    const where: Point[] = [];
    run(g, task, trained, state, 14, () => where.push({ ...support.position }));
    // Up onto the objective (step 14b), and from the turn it is there it stays on it — consolidation may shift it about the
    // objective, but it is never sent back to its drawn position (it used to go to and fro between the two for good).
    const on = (p: Point) => onObjective(task, p, trained.consolidate!.nothingWithin);
    const arrived = where.findIndex(on);
    expect(arrived).toBeGreaterThanOrEqual(0);
    expect(arrived).toBeLessThan(8);
    for (let i = arrived; i < where.length; i++) expect(on(where[i]!), `turn ${i + 1}`).toBe(true);
    // Not hurrying back out either: once it has left the outline it is not in it again.
    const left = where.findIndex((p) => !pointInPolygon(p, position));
    for (let i = left; i < where.length; i++) expect(pointInPolygon(where[i]!, position), `turn ${i + 1}`).toBe(false);
  });

  it("has a team split off a squad go on from where the squad was: not back to the assault position, nor to the route's start", () => {
    const position = box(-60, 200, 60, 260);
    const route: Point[] = [{ x: 200, y: 150 }, { x: 0, y: 190 }];
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company: company(), route, assaultPosition: position };
    const play = (squadHasGoneBy: boolean) => {
      // The team stands past both: 100 m beyond the assault position, on the way in.
      const { g, us } = field([["BLUE-1-1/t1", { x: 0, y: 360 }]]);
      const state = new DrillState();
      if (squadHasGoneBy) {
        state.routeAt.set("BLUE-1-1", 2);
        state.passedAssaultPosition.add("BLUE-1-1");
      }
      run(g, task, trained, state, 3);
      return us[0]!.position;
    };
    // Its squad went by the checkpoints and the position before it was split off: on it goes.
    expect(play(true).y).toBeGreaterThan(400);
    // (With no such squad's memory it is a force that has still to go by them, and turns back.)
    expect(play(false).y).toBeLessThan(360);
  });

  it("stops a move short of a bent line wherever the two meet, not where a straight line would have had it", () => {
    const lines: Point[][] = [
      [{ x: -300, y: 600 }, { x: 0, y: 700 }, { x: 300, y: 600 }],
      [{ x: -300, y: 700 }, { x: 0, y: 560 }, { x: 300, y: 700 }],
      [{ x: -300, y: 650 }, { x: -100, y: 560 }, { x: 60, y: 720 }, { x: 300, y: 600 }],
    ];
    for (const points of lines) {
      const loa = limitAlong(points, start, objective);
      for (let fx = -280; fx <= 280; fx += 70)
        for (let tx = -280; tx <= 280; tx += 40)
          for (const fy of [300, 450, 540]) {
            const from = { x: fx, y: fy };
            if (pastLimit(loa, from) > -5) continue;
            const stop = shortOfLimit(loa, from, { x: tx, y: 800 });
            expect(pastLimit(loa, stop), `${JSON.stringify(points[1])} from ${fx},${fy} to ${tx},800`).toBeLessThanOrEqual(-5 + 1e-4);
          }
    }
    // A straight line is as it was: the stop on the way, exactly.
    const straight = limitOfAdvanceFrom(start, objective, 200);
    expect(shortOfLimit(straight, { x: 50, y: 500 }, { x: 50, y: 800 })).toEqual({ x: 50, y: 695 });
  });

  it("sends a company to a point inside an outline drawn round a corner, and searches a huge outline no longer than a small one", () => {
    // An L: the middle of its corners, and the centre of its area, are both in the notch.
    const ell: Point[] = [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 60 }, { x: 60, y: 60 }, { x: 60, y: 300 }, { x: 0, y: 300 }];
    const middle = middleOf(ell);
    expect(pointInPolygon(middle, ell)).toBe(true);
    expect(pointInPolygon({ x: 110, y: 110 }, ell)).toBe(false);
    expect(middleOf(box(400, 300, 600, 500))).toEqual({ x: 500, y: 400 });
    expect(areaOf(box(0, 0, 100, 60))).toBe(6000);
    const A = REFERENCE_ORDERS[0]!.order;
    const drawn: CompanyOrder = { ...A, execution: { ...A.execution, measures: [A.execution.measures[0]!, { kind: "objective", name: A.mission.objective, at: { area: ell } }] } };
    expect(pointInPolygon(orderObjective(drawn)!, ell)).toBe(true);
    const huge = spotsInside(box(0, 0, 90_000, 90_000));
    expect(huge.length).toBeGreaterThan(100);
    expect(huge.length).toBeLessThanOrEqual(MAX_SPOT_GRID);
  });

  it("refuses a drawing that is no line and no outline, or far off any map, and a saved place on a route that is no place", () => {
    const A = REFERENCE_ORDERS[0]!.order;
    const codes = (m: ControlMeasure) => validateOrder({ ...A, execution: { ...A.execution, measures: [...A.execution.measures, m] } }, ["BLUE-1", "BLUE-2", "BLUE-3"]).map((p) => p.code);
    const spot = { x: 300, y: 300 };
    expect(codes({ kind: "limitOfAdvance", line: { name: "L", points: [spot, { x: 400, y: 300 }] } })).toEqual([]);
    expect(codes({ kind: "limitOfAdvance", line: { name: "L", points: [spot, { ...spot }, { ...spot }] } })).toEqual(["shape"]);
    expect(codes({ kind: "assaultPosition", name: "AP", at: { area: [spot, { x: 400, y: 300 }, { x: 500, y: 300 }] } })).toEqual(["shape"]);
    expect(codes({ kind: "assaultPosition", name: "AP", at: { area: [spot, { x: 400, y: 300 }, { x: 1e7, y: 1e7 }] } })).toEqual(["shape"]);
    expect(codes({ kind: "checkpoint", name: "CP", at: { at: { x: MAX_DRAWN_COORD_M + 1, y: 0 } } })).toEqual(["shape"]);
    // The drill's memory in a save: how far along the route a force is, a whole place of it.
    const state = new DrillState();
    state.routeAt.set("BLUE-1-1", 1);
    const snap = JSON.parse(JSON.stringify(state.snapshot())) as { routeAt: [string, number][] };
    expect(isDrillSnapshot(snap)).toBe(true);
    for (const bad of [-1, 0.5, Number.NaN]) expect(isDrillSnapshot({ ...snap, routeAt: [["BLUE-1-1", bad]] }), String(bad)).toBe(false);
  });
});

describe("what the review's second round found (2026-12-08)", () => {
  it("draws nothing on the chart that an order would refuse: no line a pace long, no outline without ground", () => {
    const A = REFERENCE_ORDERS[0]!.order;
    const codes = (m: ControlMeasure) => validateOrder({ ...A, execution: { ...A.execution, measures: [...A.execution.measures, m] } }, ["BLUE-1", "BLUE-2", "BLUE-3"]).map((p) => p.code);
    const [W, H] = [1000, 1000];
    // Two clicks a pace apart, zoomed in: both points are kept, and it is no line.
    expect(finishedPoints([{ x: 300, y: 300 }, { x: 300.6, y: 300 }], "line", W, H, 0.2)).toBeUndefined();
    // An outline drawn wholly past the map's edge is held to the edge, flat.
    expect(finishedPoints([{ x: -80, y: 100 }, { x: -20, y: 100 }, { x: -20, y: 200 }, { x: -80, y: 200 }], "area", W, H)).toBeUndefined();
    // Whatever is finished, the order takes.
    const line = finishedPoints([{ x: 300, y: 300 }, { x: 301.5, y: 300 }], "line", W, H, 0.2)!;
    const outline = finishedPoints([{ x: 300, y: 300 }, { x: 302, y: 300 }, { x: 302, y: 302 }], "area", W, H, 0.2)!;
    expect(codes({ kind: "limitOfAdvance", line: { name: "L", points: line } })).toEqual([]);
    expect(codes({ kind: "assaultPosition", name: "AP", at: { area: outline } })).toEqual([]);
    // An edit that would spoil a drawing is not taken, and the measure is as it was; any other edit is.
    const chart: ChartMeasure[] = [
      { id: "m1", kind: "limitOfAdvance", name: "L", points: [{ x: 100, y: 100 }, { x: 200, y: 100 }] },
      { id: "m2", kind: "assaultPosition", name: "AP", points: [{ x: 300, y: 300 }, { x: 400, y: 300 }, { x: 350, y: 380 }] },
    ];
    expect(withMeasure(chart, "m1", (m) => withPointAt(m, 1, { x: 100.2, y: 100 }))).toEqual(chart);
    expect(withMeasure(chart, "m2", (m) => withPointAt(m, 2, { x: 350, y: 300 }))).toEqual(chart);
    expect(withMeasure(chart, "m1", (m) => withPointAt(m, 1, { x: 150, y: 120 }))[0]!.points[1]).toEqual({ x: 150, y: 120 });
    expect(withMeasure(chart, "m2", (m) => ({ ...m, name: "AP 2" }))[1]!.name).toBe("AP 2");
    // A saved chart is held to it too.
    expect(isChart(chart)).toBe(true);
    expect(isChart([{ ...chart[0]!, points: [{ x: 100, y: 100 }, { x: 100, y: 100.5 }] }])).toBe(false);
    expect(isChart([{ ...chart[1]!, points: [{ x: 300, y: 300 }, { x: 350, y: 300 }, { x: 400, y: 300 }] }])).toBe(false);
    expect(soundPoints("point", [{ x: 1, y: 1 }])).toBe(true);
    // A suggestion the map's edge cuts to nothing is not drawn: none of them is a drawing an order refuses.
    const built = listing.build(1001);
    const ground = orderGround(built.game, "BLUE", built, built.reserves ?? []);
    const all: OrderChoices = { ...defaultChoices(REFERENCE_ORDERS), loa: 200, holdShort: true, moveUp: "found", lanes: { "BLUE-1": "west", "BLUE-2": "east" }, sectors: { "BLUE-1": "west" } };
    for (const extent of [{ width: built.mapWidth, height: built.mapHeight }, { width: ground.objective.x + 0.5, height: ground.objective.y + 0.5 }, { width: 40, height: 40 }]) {
      const drawn = drawSuggestions(ground, all, extent);
      for (const m of drawn) expect(isChart([m]), `${m.kind} on a map ${Math.round(extent.width)} m wide`).toBe(true);
      if (extent.width === built.mapWidth) expect(drawn.length).toBeGreaterThanOrEqual(5);
    }
  });

  it("stops a move at the first place it meets a line that zigs across it, and never past a corner bent toward it", () => {
    // A tooth of the limit reaches back toward the attacker at x -50: a move slanting across it is past the line inside the
    // tooth, short of it again beyond, and past it for good further on.
    const tooth: Point[] = [{ x: -300, y: 700 }, { x: -100, y: 700 }, { x: -50, y: 560 }, { x: 0, y: 700 }, { x: 300, y: 700 }];
    const loa = limitAlong(tooth, start, objective);
    const from = { x: -150, y: 600 };
    const to = { x: 150, y: 760 };
    const on = (x: number): Point => ({ x, y: from.y + ((x - from.x) * (to.y - from.y)) / (to.x - from.x) });
    expect(pastLimit(loa, on(-50))).toBeGreaterThan(0);
    expect(pastLimit(loa, on(20))).toBeLessThan(-5);
    expect(pastLimit(loa, to)).toBeGreaterThan(0);
    // It meets the tooth's near flank at x -78.
    const stop = shortOfLimit(loa, from, to);
    expect(stop.x).toBeLessThan(-78);
    expect(stop.x).toBeGreaterThan(-95);
    // Nothing of the way to it is past the line.
    for (let k = 0; k <= 50; k++) {
      const p = { x: from.x + ((stop.x - from.x) * k) / 50, y: from.y + ((stop.y - from.y) * k) / 50 };
      expect(pastLimit(loa, p), `step ${k}`).toBeLessThanOrEqual(-5 + 1e-4);
    }
    // A force standing at the line, sent along it past a corner bent toward it: where it stops is no further past than it stood.
    const at = { x: -120, y: 698 };
    const along = shortOfLimit(loa, at, { x: -40, y: 698 });
    expect(pastLimit(loa, along)).toBeLessThanOrEqual(Math.max(pastLimit(loa, at), -5 + 1e-4));
  });

  it("keeps the supporting platoon forward when the objective is lost again: its drawn position has done its work", () => {
    const position = box(100, 180, 220, 260);
    const orders = company({ platoonOf: new Map([["BLUE-2-1", "BLUE-2"], ["BLUE-1-1", "BLUE-1"]]), platoonTasks: new Map([["BLUE-2", "support"]]) });
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company: orders, supportPositions: { "BLUE-2": position } };
    const { g, us } = field([["BLUE-2-1", { x: 160, y: 220 }], ["BLUE-1-1", { x: 0, y: 495 }]]);
    let state = new DrillState();
    state.objectiveFound = true;
    const support = us[0]!;
    run(g, task, trained, state, 8);
    expect(onObjective(task, support.position, trained.consolidate!.nothingWithin)).toBe(true);
    expect(state.supportReleased).toBe(true);
    // The save carries it, and a spoilt one is refused.
    const snap = JSON.parse(JSON.stringify(state.snapshot())) as { supportReleased?: unknown };
    expect(snap.supportReleased).toBe(true);
    expect(isDrillSnapshot(snap)).toBe(true);
    expect(isDrillSnapshot({ ...snap, supportReleased: "yes" })).toBe(false);
    state = DrillState.restore(snap as ReturnType<DrillState["snapshot"]>);
    // The enemy comes back onto the objective: it is no longer taken.
    g.addUnit(makeInfantry("R1", "RED", "squad", { x: 10, y: 520 }, 9));
    const where: Point[] = [];
    run(g, task, trained, state, 6, () => where.push({ ...support.position }));
    // The platoon is not walked back the 300 m to its drawn position: it never comes near it again.
    for (const [i, p] of where.entries()) {
      expect(pointInPolygon(p, position), `turn ${i + 1}`).toBe(false);
      expect(p.y, `turn ${i + 1}`).toBeGreaterThan(330);
    }
  });

  it("reads a team's place off the force it was split from, one step up at a time, and finds a point inside the thinnest outline", () => {
    const position = box(-60, 200, 60, 260);
    const route: Point[] = [{ x: 200, y: 150 }, { x: 0, y: 190 }];
    const task: DrillTask = { side: "BLUE", attacking: true, objective, company: company(), route, assaultPosition: position };
    // A team split off a team that has gone by the checkpoints and the position, where the squad left behind as the base of fire has not.
    const { g, us } = field([["BLUE-1-1/t1/t2", { x: 0, y: 360 }]]);
    const state = new DrillState();
    state.routeAt.set("BLUE-1-1/t1", 2);
    state.passedAssaultPosition.add("BLUE-1-1/t1");
    run(g, task, trained, state, 3);
    expect(us[0]!.position.y).toBeGreaterThan(400);
    // A C-shaped strip 5 m wide: its centre is in the gap, and no spot of the 10 m grid is inside it.
    const thin: Point[] = [{ x: 3, y: 3 }, { x: 203, y: 3 }, { x: 203, y: 8 }, { x: 8, y: 8 }, { x: 8, y: 193 }, { x: 203, y: 193 }, { x: 203, y: 198 }, { x: 3, y: 198 }];
    expect(spotsInside(thin, 10, 0).filter((p) => pointInPolygon(p, thin))).toEqual([]);
    expect(pointInPolygon(middleOf(thin), thin)).toBe(true);
  });
});

describe("the drawn line and point of departure (decision 134, step 4; the author, 2026-12-09)", () => {
  const order = (c: OrderChoices) => orderOf(c, listing.id, "BLUE", 60);
  const H = 8;
  const choices = (chart: ChartMeasure[], over: Partial<OrderChoices> = {}): OrderChoices => ({ ...defaultChoices(REFERENCE_ORDERS), hHour: { kind: "fixed", turns: H }, chart, ...over });
  /** A battle on the tel, seed 1001, turn by turn: `each` sees the game, the attacker, the turn and whether the company still holds. */
  function play(written: CompanyOrder, turns: number, each: (g: Game, o: OrderedAttacker, turn: number, holding: boolean) => void = () => {}) {
    const b = listing.build(1001);
    const g = b.game;
    const defender = new ComputerDefender(g, "RED", b);
    defender.plan(g);
    const ordered = new OrderedAttacker(g, "BLUE", written, b, listing.brief, b.reserves ?? []);
    g.beginTurn();
    for (let turn = 1; turn <= turns; turn++) {
      for (const act of buildActivations(g.initiativeOrder)) {
        if (g.phase !== act.phase) ordered.heard(g.advanceToPhase(act.phase).resolved);
        const side = act.side === "BLUE" ? ordered : defender;
        if (act.phase === "targeting") side.targeting(g);
        else if (act.phase === "movement") side.movement(g);
        else side.combat(g);
      }
      ordered.heard(g.advanceToPhase("initiative").resolved);
      each(g, ordered, turn, (ordered as unknown as { task: DrillTask }).task.company?.hold ?? false);
    }
    return { g, ordered };
  }
  /** The BLUE company's front at the start: the least y of its forces (the objective is up the map). */
  const front = (): number => Math.min(...listing.build(1001).game.units.filter((u) => u.side === "BLUE").map((u) => u.position.y));
  const across = (y: number): Point[] => [{ x: 50, y }, { x: 950, y }];

  it("writes a drawn line in place of the start line, carries out a point given a platoon, and refuses what does not fit", () => {
    const ld: ChartMeasure = { id: "m1", kind: "lineOfDeparture", name: "קו יציאה 1", points: across(700) };
    const pd: ChartMeasure = { id: "m2", kind: "pointOfDeparture", name: "נקודת יציאה 1", platoon: "BLUE-1", points: [{ x: 400, y: 720 }] };
    const o = order(choices([ld, pd]));
    expect(o.execution.measures.filter((m) => m.kind === "lineOfDeparture")).toEqual([{ kind: "lineOfDeparture", at: { name: "קו יציאה 1", points: across(700) } }]);
    expect(validateOrder(o, ["BLUE-1", "BLUE-2", "BLUE-3"])).toEqual([]);
    expect(refusedMeasures(o)).toEqual([]);
    const task = orderTask(o, { x: 500, y: 900 }, { x: 520, y: 445 });
    expect(task.pointsOfDeparture).toEqual({ "BLUE-1": { x: 400, y: 720 } });
    // The objective's side is past it: the company's below, the objective above.
    expect(pastLimit(task.lineOfDeparture!, { x: 500, y: 600 })).toBeGreaterThan(0);
    expect(pastLimit(task.lineOfDeparture!, { x: 500, y: 800 })).toBeLessThan(0);
    // A point with no platoon is refused; a second drawn line is too; a second point for the same platoon too.
    const { platoon: _p, ...free } = pd;
    const refusedCodes = (c: ChartMeasure[]) => validateOrder(order(choices(c)), ["BLUE-1", "BLUE-2", "BLUE-3"]).map((p) => p.code);
    expect(refusedCodes([ld, free])).toEqual(["formNotYet"]);
    expect(refusedCodes([ld, { ...ld, id: "m3", name: "קו יציאה 2", points: across(650) }])).toEqual(["oneLineOfDeparture"]);
    expect(refusedCodes([ld, pd, { ...pd, id: "m3", name: "נקודת יציאה 2" }])).toEqual(["onePositionAPlatoon"]);
    // A file with the start line and a drawn line both, or a point for a platoon the side has not, is refused.
    const both = { ...o, execution: { ...o.execution, measures: [{ kind: "lineOfDeparture" as const, at: { suggested: "startLine" as const } }, ...o.execution.measures] } };
    expect(validateOrder(both, ["BLUE-1", "BLUE-2", "BLUE-3"]).map((p) => p.code)).toEqual(["oneLineOfDeparture"]);
    expect(validateOrder(order(choices([ld, { ...pd, platoon: "BLUE-9" }])), ["BLUE-1", "BLUE-2", "BLUE-3"]).map((p) => p.code)).toEqual(["noSuchPlatoon"]);
    // A point off the drawn line is not where the platoon crosses it: refused (the author, 2026-12-09); on it within PD_OFF_LINE_M it holds.
    // With no line drawn, a point anywhere stands in for one.
    const off = { ...pd, points: [{ x: 400, y: 700 + PD_OFF_LINE_M + 30 }] };
    expect(refusedCodes([ld, off])).toEqual(["pointOfDepartureOffLine"]);
    expect(refusedCodes([ld, { ...pd, points: [{ x: 400, y: 700 + PD_OFF_LINE_M - 5 }] }])).toEqual([]);
    expect(refusedCodes([off])).toEqual([]);
  });

  it("holds the main body behind a line drawn ahead until H-hour, in dead ground behind it, and lets only the scouts cross; then it goes", () => {
    const y = front() - 150;
    const o = order(choices([{ id: "m1", kind: "lineOfDeparture", name: "קו יציאה 1", points: across(y) }]));
    const ld = orderTask(o, { x: 500, y: 900 }, { x: 520, y: 445 }).lineOfDeparture!;
    let held = 0;
    let crossedAfter = 0;
    const { ordered } = play(o, H + 14, (g, ord, turn, holding) => {
      const posts = new Map(ord.snapshot().drill.departurePosts ?? []);
      const main = g.units.filter((u) => u.side === "BLUE" && u.kind === "infantry" && posts.get(u.id));
      if (holding) {
        held = turn;
        for (const u of main) expect(pastLimit(ld, u.position), `${u.id} turn ${turn}`).toBeLessThanOrEqual(0);
      } else crossedAfter = Math.max(crossedAfter, main.filter((u) => pastLimit(ld, u.position) > 0).length);
    });
    const posts = ordered.snapshot().drill.departurePosts ?? [];
    // Every one of the main body was given a place behind the line, none across it at the start; and the scouts were not.
    expect(posts.length).toBeGreaterThanOrEqual(4);
    for (const [id, p] of posts) {
      expect(p, id).not.toBeNull();
      expect(pastLimit(ld, p!), id).toBeLessThanOrEqual(-DEPARTURE_BEHIND_M + 1e-6);
    }
    const scouts = ordered.snapshot().asked.company?.scouts.map(([id]) => id) ?? [];
    expect(scouts.length).toBeGreaterThan(0);
    expect(posts.some(([id]) => scouts.includes(id))).toBe(false);
    expect(held).toBeGreaterThanOrEqual(1);
    expect(crossedAfter).toBeGreaterThanOrEqual(3);
    // A save reads back what it carries, and refuses a place that is not one.
    const memory = ordered.snapshot().drill;
    expect(isDrillSnapshot(JSON.parse(JSON.stringify(memory)))).toBe(true);
    expect(isDrillSnapshot({ ...memory, departurePosts: [["BLUE-1-1", 5]] })).toBe(false);
    expect(isDrillSnapshot({ ...memory, passedDeparture: [7] })).toBe(false);
  }, 240_000);

  it("leaves a force already past the line where the order puts it: drawn behind the whole company, it is the battle with none drawn", () => {
    const behind = order(choices([{ id: "m1", kind: "lineOfDeparture", name: "קו יציאה 1", points: across(990) }]));
    const none = order(choices([]));
    const a = play(behind, 16);
    const b = play(none, 16);
    expect(a.ordered.snapshot().drill.departurePosts?.every(([, p]) => p === null)).toBe(true);
    expect(stateDigest(a.g)).toBe(stateDigest(b.g));
  }, 240_000);

  it("waits a platoon at its drawn point and sends it by there at H-hour, the rest behind the line", () => {
    const y = front() - 150;
    const start = listing.build(1001).game.units.filter((u) => u.side === "BLUE" && u.id.startsWith("BLUE-1-"));
    const at = { x: start.reduce((t, u) => t + u.position.x, 0) / start.length + 120, y: y + 40 };
    const o = order(choices([
      { id: "m1", kind: "lineOfDeparture", name: "קו יציאה 1", points: across(y) },
      { id: "m2", kind: "pointOfDeparture", name: "נקודת יציאה 1", platoon: "BLUE-1", points: [at] },
    ]));
    // Where each of the platoon stood on the last turn the company held, against its place there.
    let lastHeld: Map<string, Point> = new Map();
    const { ordered } = play(o, H + 14, (g, _o, _t, holding) => {
      // A squad put out of the fight is carried back, not waiting: only those still fighting.
      if (holding) lastHeld = new Map(g.units.filter((u) => u.id.startsWith("BLUE-1-") && !u.neutralized).map((u) => [u.id, { ...u.position }]));
    });
    const memory = ordered.snapshot().drill;
    const own = (memory.departurePosts ?? []).filter(([id]) => id.startsWith("BLUE-1-"));
    // It waited at its point: by H-hour each squad still fighting was at its place there.
    expect(own.filter(([id]) => lastHeld.has(id)).length).toBeGreaterThanOrEqual(2);
    for (const [id, p] of own) if (lastHeld.has(id)) expect(Math.hypot(lastHeld.get(id)!.x - p!.x, lastHeld.get(id)!.y - p!.y), id).toBeLessThanOrEqual(30);
    expect(own.length).toBeGreaterThanOrEqual(1);
    // Each at its place in the platoon there, moved at most DEPARTURE_CLEAR_M to be clear of another squad's.
    for (const [id, p] of own) expect(Math.hypot(p!.x - at.x, p!.y - at.y), id).toBeLessThanOrEqual(DEPARTURE_SPREAD_M + DEPARTURE_CLEAR_M + 1e-6);
    for (const [a, p] of own) for (const [b, q] of own) if (a < b) expect(Math.hypot(p!.x - q!.x, p!.y - q!.y), `${a} ${b}`).toBeGreaterThanOrEqual(15);
    // The other platoons' places are behind the line, not at the point.
    expect((memory.departurePosts ?? []).filter(([id, p]) => !id.startsWith("BLUE-1-") && p && Math.hypot(p.x - at.x, p.y - at.y) <= DEPARTURE_SPREAD_M)).toEqual([]);
    expect(memory.passedDeparture?.filter((id) => id.startsWith("BLUE-1-")).length).toBeGreaterThanOrEqual(1);
    expect(memory.passedDeparture?.some((id) => !id.startsWith("BLUE-1-"))).toBe(false);
  }, 240_000);

  it("lets the company move up past the line before H-hour: moving up is the crossing (the author)", () => {
    const y = front() - 150;
    const ldLine = across(y);
    const o = order(choices([{ id: "m1", kind: "lineOfDeparture", name: "קו יציאה 1", points: ldLine }], { moveUp: "atOnce", hHour: { kind: "fixed", turns: 30 } }));
    const ld = orderTask(o, { x: 500, y: 900 }, { x: 520, y: 445 }).lineOfDeparture!;
    let acrossWhileHeld = 0;
    play(o, 20, (g, _o, _t, holding) => {
      if (holding) acrossWhileHeld = Math.max(acrossWhileHeld, g.units.filter((u) => u.side === "BLUE" && u.kind === "infantry" && pastLimit(ld, u.position) > 0).length);
    });
    expect(acrossWhileHeld).toBeGreaterThanOrEqual(3);
  }, 240_000);

  it("does not send a platoon that moved up back to its point of departure: moving up is the crossing", () => {
    const y = front() - 150;
    const start = listing.build(1001).game.units.filter((u) => u.side === "BLUE" && u.id.startsWith("BLUE-1-"));
    const at = { x: start.reduce((t, u) => t + u.position.x, 0) / start.length, y: y + 30 };
    const o = order(choices([
      { id: "m1", kind: "lineOfDeparture", name: "קו יציאה 1", points: across(y) },
      { id: "m2", kind: "pointOfDeparture", name: "נקודת יציאה 1", platoon: "BLUE-1", points: [at] },
    ], { moveUp: "atOnce", hHour: { kind: "fixed", turns: 12 } }));
    let releasedAt = 0;
    const backAtPoint: string[] = [];
    const { ordered } = play(o, 20, (g, ord, turn, holding) => {
      if (holding) return;
      releasedAt ||= turn;
      const moved = new Set(ord.snapshot().asked.company?.movedUpSquads ?? []);
      for (const u of g.units) if (moved.has(u.id) && u.id.startsWith("BLUE-1-") && turn > releasedAt + 1 && Math.hypot(u.position.x - at.x, u.position.y - at.y) <= 30) backAtPoint.push(`${u.id} turn ${turn}`);
    });
    const moved = ordered.snapshot().asked.company?.movedUpSquads ?? [];
    expect(moved.some((id) => id.startsWith("BLUE-1-"))).toBe(true);
    expect(releasedAt).toBeGreaterThan(0);
    expect(backAtPoint).toEqual([]);
    for (const id of moved.filter((id) => id.startsWith("BLUE-1-"))) expect(ordered.snapshot().drill.passedDeparture, id).toContain(id);
  }, 240_000);

  it("with no scouts the company goes at once, each platoon by its point of departure (the author, 2026-12-09)", () => {
    const y = front() - 150;
    const start = listing.build(1001).game.units.filter((u) => u.side === "BLUE" && u.id.startsWith("BLUE-1-"));
    const at = { x: start.reduce((t, u) => t + u.position.x, 0) / start.length + 120, y: y + 30 };
    const o = order(choices([
      { id: "m1", kind: "lineOfDeparture", name: "קו יציאה 1", points: across(y) },
      { id: "m2", kind: "pointOfDeparture", name: "נקודת יציאה 1", platoon: "BLUE-1", points: [at] },
    ], { scouts: 0 }));
    let held = false;
    let nearest = Infinity;
    const { ordered } = play(o, 12, (g, _o, _t, holding) => {
      held ||= holding;
      for (const u of g.units) if (u.id.startsWith("BLUE-1-")) nearest = Math.min(nearest, Math.hypot(u.position.x - at.x, u.position.y - at.y));
    });
    expect(held).toBe(false);
    const memory = ordered.snapshot().drill;
    // Only the platoon's own places were chosen — at its point — and it went by there.
    expect((memory.departurePosts ?? []).every(([id]) => id.startsWith("BLUE-1-"))).toBe(true);
    expect(nearest).toBeLessThanOrEqual(DEPARTURE_SPREAD_M + DEPARTURE_CLEAR_M);
    expect(memory.passedDeparture?.some((id) => id.startsWith("BLUE-1-"))).toBe(true);
  }, 240_000);
});
