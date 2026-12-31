import { describe, expect, it } from "vitest";
import { Game, makeInfantry, makeMachineGunTeam, type MapObject, type Point, type Unit } from "../engine/index.js";
import { axisStep, bypassedBy, directionWidthM, insideAxis, lineWithin, pointAlong, whereAlong, type Axis } from "./axisOfAdvance.js";
import { chartMeasure, chartOf, isChart, type ChartMeasure } from "./chart.js";
import { BYPASS_HE, BYPASS_NONE_DIRECTION_HE } from "./chartText.js";
import type { CompanyOrders } from "./company.js";
import { DOCTRINAL_DRILL, DrillState, boundaryAlong, designateBreachSquads, drillCombat, drillMovement, laneOf, limitAlong, phaseLineAlong, type DrillTask, type SquadDrill } from "./drill.js";
import { refusedMeasures, validateOrder, type CompanyOrder, type ControlMeasure } from "./order.js";
import { defaultChoices, formInForce, orderOf } from "./orderForm.js";
import { orderTask } from "./orderTask.js";
import { orderParagraphsHe } from "./orderText.js";
import { REFERENCE_ORDERS } from "./referenceOrders.js";
import { isDrillSnapshot } from "./session.js";
import { telAzekaAssaultListing as listing } from "./scenarios/telAzekaAssault.js";
import { chainOf } from "./unitTree.js";

/**
 * The drawn axis of advance (rules decision 134, step 4; the author's rulings
 * of 2026-12-23): any unit down to a squad moves inside its own, held within
 * its superiors', from its tail until it closes on the enemy it assaults or
 * reaches the tip; an enemy outside it up to the size set is gone by.
 *
 * Here the company goes up from y 100 to an objective at y 900.
 */
const start: Point = { x: 0, y: 100 };
const objective: Point = { x: 0, y: 900 };
/** Out to the west and back: a way no straight march takes. */
const DOGLEG: Point[] = [{ x: 0, y: 150 }, { x: -300, y: 450 }, { x: 0, y: 800 }];
const trained: SquadDrill = { ...DOCTRINAL_DRILL, fireTeams: undefined };
const axis = (over: Partial<Axis> = {}): Axis => ({ unit: "", line: DOGLEG, halfWidth: 40, within: [], ...over });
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

const tree = (at: Point): MapObject => ({ id: `tree ${at.x},${at.y}`, kind: "tree", footprint: { shape: "circle", center: at, radius: 4 } });
const box = (id: string, x: number, y: number, w: number, h: number): MapObject => ({ id, kind: "building", height: 6, footprint: { shape: "polygon", points: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }] } });

function field(blue: Record<string, Point>, red: Point[] = [], objects?: MapObject[], planned?: (g: Game) => void) {
  const g = new Game({ seed: 3, trackIntel: false, enforceC2: false, ...(objects ? { terrain: { objects } } : {}) });
  const us = Object.entries(blue).map(([id, at]) => g.addUnit(makeInfantry(id, "BLUE", "squad", at, 9)));
  const them = red.map((at, i) => g.addUnit(makeInfantry(`R${i + 1}`, "RED", "squad", at, 9)));
  planned?.(g);
  g.beginTurn();
  return { g, us, them };
}
const taskOf = (us: readonly Unit[], axes: Axis[], more: Partial<DrillTask> = {}, over: Partial<CompanyOrders> = {}): DrillTask => ({
  side: "BLUE",
  attacking: true,
  objective,
  company: company(us.map((u) => u.id), over),
  axes,
  ...more,
});
/** `turns` movement phases; where each force stood after every one. */
function march(g: Game, us: readonly Unit[], task: DrillTask, turns: number, state = new DrillState()): Record<string, Point[]> {
  const trail: Record<string, Point[]> = Object.fromEntries(us.map((u) => [u.id, []]));
  for (let t = 0; t < turns; t++) {
    g.advanceToPhase("movement");
    drillMovement(g, task, trained, state);
    for (const u of us) trail[u.id]!.push({ ...u.position });
    g.advanceToPhase("initiative");
  }
  return trail;
}
/** From the first time a force is on `a` until it is `s` metres along it, every place it stood in. */
const onIt = (trail: readonly Point[], a: Axis, upTo: number): Point[] => {
  const from = trail.findIndex((p) => insideAxis(a, p));
  const to = trail.findIndex((p, i) => i >= from && from >= 0 && whereAlong(a.line, p).s >= upTo);
  return from < 0 ? [] : trail.slice(from, to < 0 ? undefined : to);
};

describe("a unit's chain of command, from its name", () => {
  it("runs from a team up to the unit the order is given to, at any depth", () => {
    expect(chainOf("BLUE-2-1/t1")).toEqual(["BLUE-2-1/t1", "BLUE-2-1", "BLUE-2", ""]);
    expect(chainOf("BLUE-2")).toEqual(["BLUE-2", ""]);
    // A higher echelon's names, one level more to each.
    expect(chainOf("BLUE-3-2-1")).toEqual(["BLUE-3-2-1", "BLUE-3-2", "BLUE-3", ""]);
  });
});

describe("the axis on the map", () => {
  it("is measured along its drawn line from the tail, and its left is the left as drawn", () => {
    const line = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }];
    expect(whereAlong(line, { x: -50, y: 0 })).toEqual({ s: 0, off: 50 });
    expect(whereAlong(line, { x: 110, y: 40 })).toEqual({ s: 140, off: 10 });
    // Going east, left is north: y runs down the map.
    expect(pointAlong(line, 50, 10)).toEqual({ x: 50, y: -10 });
    expect(pointAlong(line, 150, 10)).toEqual({ x: 110, y: 50 });
  });

  it("goes round a bend rather than across it", () => {
    const line = [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 200 }];
    const a = axis({ line, halfWidth: 20 });
    // A step of the whole leg from short of the bend is cut to where it stays inside.
    const cut = axisStep([a], { x: 130, y: 0 }, () => 0, 150)!.to;
    expect(cut.x).toBeLessThanOrEqual(200);
    expect(cut.y).toBeLessThan(60);
    let p = { x: 0, y: 0 };
    for (let i = 0; i < 40; i++) {
      const next = axisStep([a], p, () => 0, 100);
      if (!next) break;
      for (let k = 0; k <= 10; k++) expect(insideAxis(a, { x: p.x + ((next.to.x - p.x) * k) / 10, y: p.y + ((next.to.y - p.y) * k) / 10 })).toBe(true);
      p = next.to;
    }
    expect(p).toEqual({ x: 200, y: 200 });
  });

  it("is cut to its superiors' width where it is drawn wider", () => {
    const above = { line: [{ x: 0, y: 0 }, { x: 400, y: 0 }], halfWidth: 30 };
    const a = axis({ line: [{ x: 0, y: 0 }, { x: 400, y: 0 }], halfWidth: 100, within: [above] });
    expect(insideAxis(a, { x: 200, y: 60 })).toBe(false);
    // A force out on its left goes up as far out as its superior's axis lets it.
    const { to } = axisStep([a], { x: 50, y: -20 }, () => 1, 100)!;
    expect(insideAxis(a, to)).toBe(true);
    expect(to.y).toBeLessThan(-15);
  });

  it("holds a line that leaves it between two of its points to be outside it", () => {
    const bounds = { line: DOGLEG, halfWidth: 40 };
    expect(lineWithin([DOGLEG[0]!, DOGLEG[1]!], bounds)).toBe(true);
    // Both ends on it, straight across the bend.
    expect(lineWithin([DOGLEG[0]!, DOGLEG[2]!], bounds)).toBe(false);
  });
});

describe("the enemy gone by", () => {
  const at = (id: string, echelon: "team" | "squad", p: Point) => makeInfantry(id, "RED", echelon, p, echelon === "team" ? 4 : 9);
  const nowhere = () => false;
  const beside = { x: 200, y: 450 };

  it("is every one outside the axis, unless a size is set on it", () => {
    const enemies = [at("squad", "squad", beside), at("on it", "squad", { x: -300, y: 450 })];
    expect([...bypassedBy(axis(), enemies, nowhere)]).toEqual(["squad"]);
    expect([...bypassedBy(axis({ bypassUpTo: "team" }), enemies, nowhere)]).toEqual([]);
    expect([...bypassedBy(axis({ bypassUpTo: "squad" }), enemies, nowhere)]).toEqual(["squad"]);
  });

  it("is weighed with those beside it, as one force", () => {
    const two = [at("a", "squad", beside), at("b", "squad", { x: 240, y: 450 })];
    expect(bypassedBy(axis({ bypassUpTo: "squad" }), two, nowhere).size).toBe(0);
    const apart = [at("a", "squad", beside), at("b", "squad", { x: 300, y: 450 })];
    expect(bypassedBy(axis({ bypassUpTo: "squad" }), apart, nowhere).size).toBe(2);
    // Two teams are a squad.
    const teams = [at("a", "team", beside), at("b", "team", { x: 240, y: 450 })];
    expect(bypassedBy(axis({ bypassUpTo: "squad" }), teams, nowhere).size).toBe(2);
    expect(bypassedBy(axis({ bypassUpTo: "team" }), teams, nowhere).size).toBe(0);
  });

  it("is never one on the objective: it is what the company was sent for", () => {
    expect(bypassedBy(axis(), [at("a", "squad", beside)], (p) => p.x === beside.x).size).toBe(0);
  });
});

describe("a company on its axis of advance", () => {
  const spread = { "BLUE-1-1": { x: -250, y: 60 }, "BLUE-1-2": { x: -150, y: 90 }, "BLUE-2-1": { x: 100, y: 60 }, "BLUE-2-2": { x: 250, y: 100 } };

  it("goes to its tail first, then inside it to the tip, and is free from there", () => {
    const { g, us } = field(spread);
    const a = axis();
    const trail = march(g, us, taskOf(us, [a]), 26);
    for (const u of us) {
      const way = trail[u.id]!;
      const first = way.find((p) => insideAxis(a, p))!;
      expect(whereAlong(a.line, first).s).toBeLessThan(130);
      const there = onIt(way, a, 760);
      expect(there.length).toBeGreaterThan(4);
      expect(there.filter((p) => !insideAxis(a, p))).toEqual([]);
      // Round by the bend, and past the tip to the objective.
      expect(Math.min(...way.map((p) => p.x))).toBeLessThan(-240);
      expect(Math.hypot(u.position.x - objective.x, u.position.y - objective.y)).toBeLessThan(110);
    }
    // Side by side across its width, not all on its middle line.
    const mid = us.map((u) => trail[u.id]!.find((p) => whereAlong(a.line, p).s > 200 && insideAxis(a, p))!).map((p) => Math.round(whereAlong(a.line, p).off));
    expect(new Set(mid).size).toBeGreaterThan(1);
    // With no axis it goes straight.
    const plain = field(spread);
    const { axes: _none, ...bare } = taskOf(plain.us, []);
    const straight = march(plain.g, plain.us, bare, 26);
    expect(Math.min(...straight["BLUE-2-1"]!.map((p) => p.x))).toBeGreaterThan(-50);
  });

  it("is joined at the nearest place by a force already past the tail", () => {
    const { g, us } = field({ "BLUE-1-1": { x: -500, y: 450 } });
    const a = axis();
    const way = march(g, us, taskOf(us, [a]), 4)["BLUE-1-1"]!;
    expect(whereAlong(a.line, way.find((p) => insideAxis(a, p))!).s).toBeGreaterThan(300);
  });

  it("is not for a force held back: the reserve and the waiting company stay", () => {
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 60 }, "BLUE-2-1": { x: 100, y: 60 } });
    march(g, us, taskOf(us, [axis()], {}, { platoonTasks: new Map([["BLUE-2", "reserve"]]) }), 3);
    expect(us[1]!.position).toEqual({ x: 100, y: 60 });
    const waiting = field({ "BLUE-1-1": { x: 0, y: 60 } });
    march(waiting.g, waiting.us, taskOf(waiting.us, [axis()], {}, { hold: true }), 3);
    expect(waiting.us[0]!.position).toEqual({ x: 0, y: 60 });
  });

  it("is each unit's own down to a squad, inside its superiors', and a unit with none goes by the nearest above it", () => {
    const wide: Axis = axis({ halfWidth: 150, line: [{ x: 0, y: 150 }, { x: 0, y: 800 }] });
    const over = (...bs: Axis[]) => bs.map(({ line, halfWidth }) => ({ line, halfWidth }));
    const west: Axis = axis({ unit: "BLUE-1", halfWidth: 40, line: [{ x: -90, y: 200 }, { x: -90, y: 780 }], within: over(wide) });
    const inner: Axis = axis({ unit: "BLUE-1-2", halfWidth: 12, line: [{ x: -70, y: 250 }, { x: -70, y: 760 }], within: over(west, wide) });
    const { g, us } = field({ "BLUE-1-1": { x: -60, y: 100 }, "BLUE-1-2": { x: 0, y: 100 }, "BLUE-2-1": { x: 60, y: 100 } });
    const trail = march(g, us, taskOf(us, [wide, west, inner]), 8);
    const during = (id: string) => trail[id]!.filter((p) => p.y > 320 && p.y < 740);
    for (const id of Object.keys(trail)) expect(during(id).length).toBeGreaterThan(2);
    expect(during("BLUE-1-1").every((p) => insideAxis(west, p))).toBe(true);
    expect(during("BLUE-1-2").every((p) => insideAxis(inner, p))).toBe(true);
    expect(during("BLUE-2-1").every((p) => insideAxis(wide, p) && !insideAxis(west, p))).toBe(true);
  });

  it("goes by its superior's axis to where its own begins, and on by it from its own tip", () => {
    // The platoon's lies along the second leg only.
    const long = axis();
    const own = axis({ unit: "BLUE-1", halfWidth: 30, line: [pointAlong(DOGLEG, 500), pointAlong(DOGLEG, 700)], within: [{ line: DOGLEG, halfWidth: 40 }] });
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 100 } });
    const way = march(g, us, taskOf(us, [long, own]), 16)["BLUE-1-1"]!;
    const there = onIt(way, long, 860);
    expect(whereAlong(DOGLEG, there[0]!).s).toBeLessThan(110);
    expect(whereAlong(DOGLEG, there[there.length - 1]!).s).toBeGreaterThan(740);
    expect(there.filter((p) => !insideAxis(long, p))).toEqual([]);
  });

  it("keeps to it a team split off a squad, and a company moving up", () => {
    const { g, us } = field({ "BLUE-1-1": { x: -200, y: 350 } });
    const a = axis();
    const state = new DrillState();
    const task = taskOf(us, [a]);
    march(g, us, task, 1, state);
    g.advanceToPhase("movement");
    const team = g.getUnit(g.detachTeam("BLUE-1-1", us[0]!.soldiers!.slice(5).map((m) => m.id)).id);
    const way = march(g, [team], task, 4, state)[team.id]!;
    expect(onIt(way, a, 760).filter((p) => !insideAxis(a, p))).toEqual([]);
    expect(whereAlong(a.line, team.position).s).toBeGreaterThan(400);
    // Moving up before H-hour to a place by the second leg: round by the axis too.
    const up = field({ "BLUE-1-1": { x: 0, y: 100 } });
    const at = { x: -40, y: 700 };
    const trail = march(up.g, up.us, taskOf(up.us, [a], {}, { hold: true, movedUp: true, movedUpSquads: new Set(["BLUE-1-1"]), waitAt: new Map([["BLUE-1-1", at]]) }), 22)["BLUE-1-1"]!;
    expect(Math.min(...trail.map((p) => p.x))).toBeLessThan(-240);
    expect(Math.hypot(up.us[0]!.position.x - at.x, up.us[0]!.position.y - at.y)).toBeLessThan(6);
  });
});

describe("past the tip of a unit's own axis", () => {
  // Half the first leg of the company's.
  const own = axis({ unit: "BLUE-1", halfWidth: 30, line: [pointAlong(DOGLEG, 0), pointAlong(DOGLEG, 200)], within: [{ line: DOGLEG, halfWidth: 40 }] });
  const post: Point = { x: -40, y: 700 };
  const area: Point[] = [{ x: -80, y: 660 }, { x: 0, y: 660 }, { x: 0, y: 740 }, { x: -80, y: 740 }];

  it("goes on by its superior's to a drawn support position, and to the place it moves up to", () => {
    for (const [what, more, over] of [
      ["support", { supportPositions: { "BLUE-1": area } }, { platoonTasks: new Map([["BLUE-1", "support" as const]]) }],
      ["moving up", {}, { hold: true, movedUp: true, movedUpSquads: new Set(["BLUE-1-1"]), waitAt: new Map([["BLUE-1-1", post]]) }],
    ] as const) {
      const { g, us } = field({ "BLUE-1-1": { x: 0, y: 140 } });
      const way = march(g, us, taskOf(us, [axis(), own], more, over), 22)["BLUE-1-1"]!;
      expect(Math.min(...way.map((p) => p.x)), what).toBeLessThan(-240);
      expect(Math.hypot(us[0]!.position.x - post.x, us[0]!.position.y - post.y), what).toBeLessThan(60);
    }
  });

  it("goes on by its superior's in the same phase, not a step off it first", () => {
    const narrow = axis({ halfWidth: 25 });
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 140 } });
    const way = march(g, us, taskOf(us, [narrow, { ...own, within: [narrow] }]), 14)["BLUE-1-1"]!;
    expect(whereAlong(DOGLEG, way[way.length - 1]!).s).toBeGreaterThan(500);
    expect(onIt(way, narrow, 760).filter((p) => !insideAxis(narrow, p))).toEqual([]);
  });

  it("is free where there is none above it: never sent back to the company's axis point, by the squad or a team of it", () => {
    const up = axis({ unit: "BLUE-1", line: [{ x: 0, y: 150 }, { x: 0, y: 600 }] });
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 100 } });
    const state = new DrillState();
    const task = taskOf(us, [up], {}, { attackVia: { x: 300, y: 400 } });
    march(g, us, task, 12, state);
    g.advanceToPhase("movement");
    const team = g.getUnit(g.detachTeam("BLUE-1-1", us[0]!.soldiers!.slice(5).map((m) => m.id)).id);
    const both = march(g, [us[0]!, team], task, 5, state);
    for (const way of Object.values(both)) {
      expect(Math.max(...way.map((p) => p.x))).toBeLessThan(41);
      expect(way[way.length - 1]!.y).toBeGreaterThan(600);
    }
  });

  it("still goes by the checkpoints drawn beyond it, moving up to the drawn assault position", () => {
    const short = axis({ line: [{ x: 0, y: 100 }, { x: 0, y: 300 }] });
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 60 } });
    const way = march(g, us, taskOf(us, [short], { route: [{ x: -300, y: 500 }], assaultPosition: area }, { hold: true, movedUp: true, movedUpSquads: new Set(["BLUE-1-1"]), upToDrawn: true }), 26)["BLUE-1-1"]!;
    expect(Math.min(...way.map((p) => Math.hypot(p.x + 300, p.y - 500)))).toBeLessThan(65);
    expect(Math.hypot(us[0]!.position.x - post.x, us[0]!.position.y - post.y)).toBeLessThan(60);
  });
});

describe("the enemy on the way", () => {
  /** Out in the open, beside the first leg and well off it. */
  const beside: Point = { x: 60, y: 330 };
  const nearest = (way: readonly Point[], p: Point) => Math.min(...way.map((q) => Math.hypot(q.x - p.x, q.y - p.y)));

  it("is fired on and never closed with when gone by, and attacked off the axis when too large for that", () => {
    const run = (bypassUpTo?: "team" | "squad") => {
      const { g, us, them } = field({ "BLUE-1-1": { x: 0, y: 130 } }, [beside]);
      const a = axis({ halfWidth: 30, ...(bypassUpTo ? { bypassUpTo } : {}) });
      return march(g, us, taskOf(us, [a]), 12)[us[0]!.id]!.map((p) => ({ p, d: nearest([p], them[0]!.position), on: insideAxis(a, p) }));
    };
    const bypassing = run();
    expect(bypassing.every((x) => x.on)).toBe(true);
    expect(whereAlong(DOGLEG, bypassing[bypassing.length - 1]!.p).s).toBeGreaterThan(200);
    expect(run("squad")).toEqual(bypassing);
    // A squad is more than a team: closed with, off the axis.
    expect(Math.min(...run("team").map((x) => x.d))).toBeLessThan(35);
  });

  it("is not assaulted when gone by, however near, and is shot at", () => {
    const shot = (axes: Axis[], over: Partial<CompanyOrders> = {}) => {
      const { g, us } = field({ "BLUE-1-1": { x: 0, y: 200 } }, [{ x: 20, y: 200 }]);
      const did: string[] = [];
      g.advanceToPhase("combat");
      drillCombat(g, taskOf(us, axes, {}, over), trained, new DrillState(), { fired: () => did.push("fired"), assaulted: () => did.push("assaulted") });
      return did[0];
    };
    const past = axis({ line: [{ x: 0, y: 100 }, { x: 0, y: 800 }], halfWidth: 10 });
    expect(shot([past])).toBe("fired");
    expect(shot([])).toBe("assaulted");
    // Gone by only by those on the move with the company: not by the reserve, a company still waiting, or a scout.
    for (const over of [{ platoonTasks: new Map([["BLUE-1", "reserve" as const]]) }, { hold: true }, { scouts: new Map([["BLUE-1-1", null]]), scoutsFire: true }])
      expect(shot([past], over), JSON.stringify(Object.keys(over))).toBe(shot([], over));
  });

  it("is closed with when it is on the axis, once near, and the axis taken up again after", () => {
    const { g, us, them } = field({ "BLUE-1-1": { x: -210, y: 360 } }, [{ x: -330, y: 420 }]);
    const a = axis({ halfWidth: 40, line: [{ x: 0, y: 150 }, { x: -330, y: 420 }, { x: 0, y: 800 }] });
    const state = new DrillState();
    const task = taskOf(us, [a]);
    march(g, us, task, 5, state);
    expect(nearest([us[0]!.position], them[0]!.position)).toBeLessThan(35);
    them[0]!.neutralized = true;
    const after = march(g, us, task, 5, state)["BLUE-1-1"]!;
    expect(onIt(after, a, 800).filter((p) => !insideAxis(a, p))).toEqual([]);
    expect(whereAlong(a.line, after[after.length - 1]!).s).toBeGreaterThan(550);
  });

  it("does not divide a squad for the assault, nor hold its platoon for another still behind", () => {
    const past = axis({ line: [{ x: 0, y: 100 }, { x: 0, y: 800 }], halfWidth: 10 });
    const divided = (axes: Axis[]) => {
      const { g, us } = field({ "BLUE-1-1": { x: 0, y: 200 } }, [{ x: 80, y: 260 }]);
      g.advanceToPhase("movement");
      const state = new DrillState();
      drillMovement(g, taskOf(us, axes), DOCTRINAL_DRILL, state);
      return state.divided.size;
    };
    expect(divided([])).toBe(1);
    expect(divided([past])).toBe(0);
    // Two platoons abreast, 270 m from the enemy ahead of both; BLUE-1 has one it goes by 25 m off its flank, 165 m from BLUE-2.
    const wide = axis({ line: [{ x: 0, y: 100 }, { x: 0, y: 800 }], halfWidth: 80 });
    const waits = (axes: Axis[], behind = 430) => {
      const { g, us } = field({ "BLUE-1-1": { x: 70, y: 430 }, "BLUE-2-1": { x: -70, y: behind } }, [{ x: 95, y: 430 }, { x: 0, y: 700 }]);
      const state = new DrillState();
      march(g, us, taskOf(us, axes, {}, { arriveTogether: true }), 1, state);
      return [...state.levelWaits.keys()];
    };
    expect(waits([])).toEqual(["BLUE-1"]);
    expect(waits([wide])).toEqual([]);
    // One that is behind is still waited for.
    expect(waits([wide], 250)).toEqual(["BLUE-1"]);
    // Nor for one that goes by every enemy known: it is not on its way to any.
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 430 }, "BLUE-2-1": { x: 300, y: 440 } }, [{ x: 0, y: 700 }]);
    const lane = (unit: string, x: number) => axis({ unit, line: [{ x, y: 100 }, { x, y: 800 }], halfWidth: 30 });
    const state = new DrillState();
    march(g, us, taskOf(us, [lane("BLUE-1", 0), lane("BLUE-2", 300)], {}, { arriveTogether: true }), 2, state);
    expect([...state.levelWaits.keys()]).toEqual([]);
  });

  it("holds an assault that waits for the fires short of him, gone by or not", () => {
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 150 } }, [{ x: 45, y: 500 }]);
    march(g, us, taskOf(us, [axis({ line: [{ x: 0, y: 100 }, { x: 0, y: 800 }], halfWidth: 30 })], {}, { holdShort: true }), 12);
    expect(us[0]!.position.y).toBeGreaterThan(250);
    expect(us[0]!.position.y).toBeLessThan(400);
  });

  it("does not keep a squad from assaulting the one it closes on, being the greater threat", () => {
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 200 } }, [{ x: 0, y: 222 }], undefined, (game) => void game.addUnit(makeMachineGunTeam("RMG", "RED", { x: 11, y: 216 }, 3)));
    const did: string[] = [];
    g.advanceToPhase("combat");
    drillCombat(g, taskOf(us, [axis({ line: [{ x: 0, y: 100 }, { x: 0, y: 800 }], halfWidth: 10 })]), trained, new DrillState(), { fired: (_u, t) => did.push(`fired ${t.id}`), assaulted: (_u, t) => did.push(`assaulted ${t.id}`) });
    expect(did[0]).toBe("assaulted R1");
  });

  it("is still fired on, in the open, while the one beside it may not be assaulted yet", () => {
    const up = axis({ line: [{ x: 0, y: 100 }, { x: 0, y: 800 }], halfWidth: 30 });
    const first = (blue: Record<string, Point>, red: Point[], objects: MapObject[], more: Partial<DrillTask>, planned?: (g: Game) => void) => {
      const { g, us } = field(blue, red, objects, planned);
      const did: string[] = [];
      g.advanceToPhase("combat");
      const at = (what: string) => (u: Unit, t: Unit) => void (u.id === "BLUE-1-1" && did.push(`${what} ${t.id}`));
      drillCombat(g, taskOf(us, [up], more), trained, new DrillState(), { fired: at("fired"), assaulted: at("assaulted") });
      return did;
    };
    const open: Point = { x: 90, y: 200 };
    // A house on the axis, its breach still to be made by BLUE-1-2, the enemy inside out of sight.
    const house = box("house", -8, 212, 16, 12);
    const breach = (game: Game) => void designateBreachSquads(game, "BLUE", trained);
    expect(first({ "BLUE-1-1": { x: 0, y: 200 }, "BLUE-1-2": { x: -20, y: 195 } }, [{ x: 0, y: 220 }, open], [house], {}, breach)).toEqual(["fired R2"]);
    // An enemy behind a wall, just past the limit of advance.
    const wall = box("wall", -30, 208, 60, 2);
    const limitOfAdvance = { at: { x: 0, y: 214 }, beyond: { x: 0, y: 1 }, halfWidth: 200 };
    expect(first({ "BLUE-1-1": { x: 0, y: 200 } }, [{ x: 0, y: 220 }, open], [wall], { limitOfAdvance })).toEqual(["fired R2"]);
  });

  it("leaves a force stopping by the enemy it goes by to go on past him", () => {
    // Within the drill's assault range of it: with no axis the squad stops there.
    const past = axis({ line: [{ x: 0, y: 100 }, { x: 0, y: 800 }], halfWidth: 10 });
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 200 } }, [{ x: 22, y: 200 }]);
    march(g, us, taskOf(us, [past]), 4);
    expect(us[0]!.position.y).toBeGreaterThan(260);
  });
});

describe("cover on the axis", () => {
  const strip = axis({ line: [{ x: 0, y: 100 }, { x: 0, y: 800 }], halfWidth: 15 });
  /** The movement of a squad in contact on `turn` (it halts on odd turns and bounds on even ones), with a tree just off the axis: where it goes. */
  const halt = (axes: Axis[], turn: number, over: Partial<CompanyOrders> = {}, tree_ = { x: 26, y: 200 }, enemyAt = 480) => {
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 200 } }, [{ x: 0, y: enemyAt }], [tree(tree_)]);
    g.advanceToPhase("movement");
    while (g.turn < turn) {
      g.advanceToPhase("summary");
      g.advanceToPhase("movement");
    }
    drillMovement(g, taskOf(us, axes, {}, over), trained, new DrillState());
    return us[0]!.position;
  };

  it("is taken inside it at a halt under fire, short of the fires, and at a bound's end", () => {
    for (const [what, turn, over, at, enemyAt] of [
      ["halted while the others bound", 1, {}, { x: 26, y: 200 }, 480],
      ["held short of the fires", 2, { holdShort: true }, { x: 26, y: 195 }, 290],
      ["at the end of a bound", 2, {}, { x: 26, y: 200 + DOCTRINAL_DRILL.bound.metres }, 480],
    ] as const) {
      const off = halt([], turn, over, at, enemyAt);
      const on = halt([strip], turn, over, at, enemyAt);
      expect(Math.abs(off.x), `${what}, with no axis`).toBeGreaterThan(15);
      expect(insideAxis(strip, on), what).toBe(true);
    }
  });
});

describe("a halt on the way to a unit's own axis", () => {
  it("stays on its superior's, which it goes by until then", () => {
    const companys = axis({ line: [{ x: 0, y: 100 }, { x: 0, y: 800 }], halfWidth: 15 });
    const own = axis({ unit: "BLUE-1", line: [{ x: 0, y: 500 }, { x: 0, y: 800 }], halfWidth: 15, within: [companys] });
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 200 } }, [{ x: 0, y: 480 }], [tree({ x: 26, y: 200 })]);
    march(g, us, taskOf(us, [companys, own]), 1);
    expect(insideAxis(companys, us[0]!.position)).toBe(true);
  });
});

describe("ground out of the enemy's sight", () => {
  it("is used inside the axis's width, not beyond it", () => {
    // A long wall hides the ground east of x 10 or so from the enemy up the way.
    const wall = box("wall", 8, 380, 100, 10);
    const bound = (axes: Axis[]) => {
      const { g, us } = field({ "BLUE-1-1": { x: 0, y: 200 } }, [{ x: 0, y: 480 }], [wall]);
      g.advanceToPhase("movement");
      g.advanceToPhase("summary");
      g.advanceToPhase("movement");
      drillMovement(g, taskOf(us, axes), { ...trained, coverInPlace: undefined }, new DrillState());
      return us[0]!.position;
    };
    expect(bound([]).x).toBeGreaterThan(15);
    const strip = axis({ line: [{ x: 0, y: 100 }, { x: 0, y: 800 }], halfWidth: 15 });
    expect(insideAxis(strip, bound([strip]))).toBe(true);
    // Wide enough to hold it, it is used.
    expect(bound([{ ...strip, halfWidth: 80 }]).x).toBeGreaterThan(15);
  });
});

describe("houses by the axis", () => {
  // The house stands east of the way up; the enemy in it.
  const house = box("house", 60, 300, 16, 12);
  const inside: Point = { x: 68, y: 306 };
  const up = axis({ line: [{ x: 0, y: 100 }, { x: 0, y: 800 }], halfWidth: 15 });
  const over = axis({ line: [{ x: 60, y: 100 }, { x: 60, y: 800 }], halfWidth: 40 });

  it("are breached only where the enemy inside is one it closes on", () => {
    const jobs = (axes: Axis[]) => {
      const { g, us } = field({ "BLUE-1-1": { x: 30, y: 300 }, "BLUE-1-2": { x: 30, y: 290 } }, [inside], [house], (game) => {
        expect(designateBreachSquads(game, "BLUE", trained)).toEqual(["BLUE-1-2"]);
      });
      const state = new DrillState();
      g.advanceToPhase("movement");
      drillMovement(g, taskOf(us, axes), trained, state);
      return [...state.breachJobs.keys()];
    };
    expect(jobs([])).toEqual(["BLUE-1-2"]);
    expect(jobs([over])).toEqual(["BLUE-1-2"]);
    expect(jobs([up])).toEqual([]);
  });

  it("do not keep the breach squad whole for an enemy it goes by inside", () => {
    const divided = (axes: Axis[]) => {
      const { g, us } = field({ "BLUE-1-1": { x: 0, y: 200 }, "BLUE-1-2": { x: 0, y: 190 } }, [inside, { x: 0, y: 330 }], [house], (game) => void designateBreachSquads(game, "BLUE", DOCTRINAL_DRILL));
      const state = new DrillState();
      g.advanceToPhase("movement");
      drillMovement(g, taskOf(us, axes), DOCTRINAL_DRILL, state);
      return [...state.divided].sort();
    };
    expect(divided([])).toEqual(["BLUE-1-1"]);
    expect(divided([up])).toEqual(["BLUE-1-1", "BLUE-1-2"]);
  });

  it("are not followed into by a squad that goes by the enemy inside", () => {
    const next = (axes: Axis[]) => {
      const { g, us, them } = field({ "BLUE-1-1": { x: 0, y: 290 }, "BLUE-1-2": { x: 0, y: 300 } }, [inside], [house]);
      const door = g.interior.frontDoor(g, house)!;
      const d = Math.hypot(door.x - inside.x, door.y - inside.y);
      us[0]!.position = { x: door.x + (5 * (door.x - inside.x)) / d, y: door.y + (5 * (door.y - inside.y)) / d };
      g.advanceToPhase("combat");
      expect(g.assault("BLUE-1-1", them[0]!.id, 0).reason).toBe("goes inside");
      g.advanceToPhase("initiative");
      const state = new DrillState();
      g.advanceToPhase("movement");
      drillMovement(g, taskOf(us, axes), { ...trained, breach: undefined }, state);
      return [...state.following.values()];
    };
    expect(next([])).toEqual(["BLUE-1-2"]);
    expect(next([{ ...up, unit: "BLUE-1-2" }])).toEqual([]);
  });
});

describe("a supporting platoon on the axis", () => {
  it("looks for its firing position against the enemy ahead, not one it goes by", () => {
    // The wall hides the enemy ahead; the one beside the axis is in plain view.
    const wall = box("wall", 60, 330, 120, 10);
    const ahead: Point = { x: 120, y: 420 };
    const up = axis({ line: [{ x: 120, y: 100 }, { x: 120, y: 800 }], halfWidth: 15 });
    const post = (axes: Axis[]) => {
      const { g, us } = field({ "BLUE-1-1": { x: 120, y: 200 } }, [ahead, { x: 330, y: 200 }], [wall]);
      march(g, us, taskOf(us, axes, { extent: { width: 500, height: 1000 } }, { platoonTasks: new Map([["BLUE-1", "support"]]) }), 6);
      return { moved: Math.hypot(us[0]!.position.x - 120, us[0]!.position.y - 200), sees: g.canEngage(us[0]!, g.getUnit("R1")) };
    };
    expect(post([])).toEqual({ moved: 0, sees: false });
    expect(post([up]).sees).toBe(true);
  });
});

describe("the axis with the order's other measures", () => {
  it("passes the checkpoints beside it, and leaves the ones past its tip to be gone by", () => {
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 100 } });
    const a = axis({ line: [{ x: 0, y: 150 }, { x: 0, y: 500 }] });
    const way = march(g, us, taskOf(us, [a], { route: [{ x: 250, y: 300 }, { x: -200, y: 700 }] }), 14)["BLUE-1-1"]!;
    expect(Math.max(...way.map((p) => p.x))).toBeLessThan(45);
    expect(Math.min(...way.map((p) => Math.hypot(p.x + 200, p.y - 700)))).toBeLessThan(65);
  });

  it("is left abreast of the drawn assault position for it, held in while the assault is held, and taken up again after", () => {
    const a = axis();
    const position: Point[] = [{ x: -140, y: 480 }, { x: -60, y: 480 }, { x: -60, y: 560 }, { x: -140, y: 560 }];
    const inIt = (p: Point) => p.x >= -140 && p.x <= -60 && p.y >= 480 && p.y <= 560;
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 100 } });
    const state = new DrillState();
    const way = march(g, us, taskOf(us, [a], { assaultPosition: position }, { holdShort: true }), 22, state)["BLUE-1-1"]!;
    expect(Math.min(...way.map((p) => p.x))).toBeLessThan(-240);
    expect(inIt(us[0]!.position)).toBe(true);
    const after = march(g, us, taskOf(us, [a], { assaultPosition: position }), 8, state)["BLUE-1-1"]!;
    expect(after.some((p) => insideAxis(a, p) && whereAlong(DOGLEG, p).s > 700)).toBe(true);
  });

  it("is gone on along in the same phase by a force in the drawn assault position and not held there", () => {
    const a = axis();
    const at = pointAlong(DOGLEG, 150);
    const position: Point[] = [{ x: at.x - 40, y: at.y - 40 }, { x: at.x + 40, y: at.y - 40 }, { x: at.x + 40, y: at.y + 40 }, { x: at.x - 40, y: at.y + 40 }];
    const { g, us } = field({ "BLUE-1-1": at });
    march(g, us, taskOf(us, [a], { assaultPosition: position }), 1);
    // On round by the bend, not straight at the objective.
    expect(insideAxis(a, us[0]!.position)).toBe(true);
    expect(whereAlong(DOGLEG, us[0]!.position).s).toBeGreaterThan(190);
  });

  it("takes the place of the checkpoints and of the company's axis on the way into the drawn assault position", () => {
    const up = axis({ line: [{ x: 0, y: 100 }, { x: 0, y: 800 }] });
    const position: Point[] = [{ x: 60, y: 480 }, { x: 140, y: 480 }, { x: 140, y: 560 }, { x: 60, y: 560 }];
    for (const [more, over] of [
      [{ route: [{ x: -300, y: 300 }] }, {}],
      [{}, { attackVia: { x: -300, y: 300 } }],
    ] as const) {
      const { g, us } = field({ "BLUE-1-1": { x: 0, y: 100 } });
      const way = march(g, us, taskOf(us, [up], { assaultPosition: position, ...more }, { holdShort: true, ...over }), 16)["BLUE-1-1"]!;
      expect(Math.min(...way.map((p) => p.x))).toBeGreaterThan(-41);
      expect(us[0]!.position.x).toBeGreaterThan(59);
    }
  });

  it("takes a supporting platoon as far along it as its drawn position", () => {
    const position: Point[] = [{ x: 0, y: 480 }, { x: 80, y: 480 }, { x: 80, y: 560 }, { x: 0, y: 560 }];
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 100 } });
    const way = march(g, us, taskOf(us, [axis()], { supportPositions: { "BLUE-1": position } }, { platoonTasks: new Map([["BLUE-1", "support"]]) }), 24)["BLUE-1-1"]!;
    expect(Math.min(...way.map((p) => p.x))).toBeLessThan(-240);
    expect(us[0]!.position.x).toBeGreaterThan(0);
  });

  it("is resumed from a save as it was left: past its tip, and in the same places across it", () => {
    const blue = { "BLUE-1-1": { x: -100, y: 60 }, "BLUE-2-1": { x: 100, y: 60 } };
    const short = axis({ line: [{ x: 0, y: 150 }, { x: 0, y: 400 }] });
    const play = (save: boolean) => {
      const { g, us } = field(blue);
      let state = new DrillState();
      const task = taskOf(us, [short]);
      const trail: Record<string, Point[]>[] = [];
      for (let t = 0; t < 14; t++) {
        trail.push(march(g, us, task, 1, state));
        if (!save) continue;
        const kept = JSON.parse(JSON.stringify(state.snapshot()));
        expect(isDrillSnapshot(kept)).toBe(true);
        const back = DrillState.restore(kept);
        expect(back.axisShares).toEqual(new Map([[":BLUE-1-1", -1], [":BLUE-2-1", 1]].map(([k, v]) => [k, us[0]!.id && v]) as [string, number][]));
        state = back;
      }
      expect(state.pastAxis.size).toBe(2);
      return trail;
    };
    expect(play(true)).toEqual(play(false));
    const snap = JSON.parse(JSON.stringify(new DrillState().snapshot()));
    expect(isDrillSnapshot({ ...snap, axisShares: [["x", 5]] })).toBe(false);
    expect(isDrillSnapshot({ ...snap, pastAxis: [1] })).toBe(false);
  });
});

describe("the axis in the order", () => {
  const A = REFERENCE_ORDERS.find((r) => r.key === "A")!.order;
  const drawn = (m: Partial<Extract<ControlMeasure, { kind: "axisOfAdvance" }>> = {}, line: readonly Point[] = DOGLEG): ControlMeasure => ({ kind: "axisOfAdvance", name: "JAN", via: line.map((at) => ({ at })), widthM: 80, ...m });
  const withM = (...ms: ControlMeasure[]): CompanyOrder => ({ ...A, execution: { ...A.execution, measures: [...A.execution.measures, ...ms] } });
  const codes = (...ms: ControlMeasure[]) => validateOrder(withM(...ms), ["BLUE-1", "BLUE-2"], ["BLUE-1-1", "BLUE-2-1"]).map((p) => p.code);
  const firstLeg = [DOGLEG[0]!, DOGLEG[1]!];

  it("is carried out one a unit, each inside its superior's, whichever was drawn first; the rest are refused", () => {
    const companys = drawn();
    const platoons = drawn({ unit: "BLUE-1" }, firstLeg);
    const squads = drawn({ unit: "BLUE-1-1" }, firstLeg);
    expect(refusedMeasures(withM(squads, platoons, companys))).toEqual([]);
    // A second of the company's, and a platoon's that cuts the corner, are refused.
    const second = drawn({ name: "FEB" });
    expect(refusedMeasures(withM(companys, second))).toEqual([second]);
    const across = drawn({ unit: "BLUE-1" }, [DOGLEG[0]!, DOGLEG[2]!]);
    expect(refusedMeasures(withM(across, companys))).toEqual([across]);
    // With no axis above it, nothing bounds it; and the next one drawn for the unit that is inside takes its place.
    expect(refusedMeasures(withM(across))).toEqual([]);
    expect(refusedMeasures(withM(across, platoons, companys))).toEqual([across]);
    // A squad's is bounded by the company's where its platoon has none.
    const stray = drawn({ unit: "BLUE-1-1" }, [DOGLEG[0]!, DOGLEG[2]!]);
    expect(refusedMeasures(withM(companys, stray))).toEqual([stray]);
    expect(codes(companys, stray)).toEqual(["wayOfAdvanceNotInForce"]);
  });

  it("reaches the drill with its unit, its width, its size and its superiors' bounds", () => {
    const task = orderTask(withM(drawn({ unit: "BLUE-1", bypass: "team", widthM: 60 }, firstLeg), drawn()), start, objective);
    expect(task.axes).toEqual([
      { unit: "BLUE-1", line: firstLeg, halfWidth: 30, bypassUpTo: "team", within: [{ line: DOGLEG, halfWidth: 40 }] },
      { unit: "", line: DOGLEG, halfWidth: 40, within: [] },
    ]);
    expect(orderTask(A, start, objective).axes).toBeUndefined();
  });

  it("is refused where it names no unit of the side, or is written wrong", () => {
    expect(codes(drawn(), drawn({ unit: "BLUE-1" }, firstLeg), drawn({ unit: "BLUE-2-1" }, firstLeg))).toEqual([]);
    expect(codes(drawn({ unit: "BLUE-9" }))).toEqual(["noSuchPlatoon"]);
    expect(codes(drawn({ unit: "BLUE-1-9" }))).toEqual(["noSuchPlatoon"]);
    const bad = (m: object) => codes(drawn(m as never));
    expect(bad({ bypass: "army" })).toEqual(["shape"]);
    expect(bad({ unit: 3 })).toEqual(["shape"]);
    expect(bad({ unit: "" })).toEqual(["shape"]);
    expect(bad({ widthM: undefined })).toEqual(["shape"]);
    expect(bad({ via: "x" })).toEqual(["measureNoPlace"]);
    expect(codes({ ...drawn(), via: [{ suggested: "flank" }] } as ControlMeasure)).toEqual(["formNotYet"]);
  });

  it("goes round the chart and back, and stands in for the form's own axis when it is the company's", () => {
    const m: ChartMeasure = { id: "m1", kind: "axisOfAdvance", name: "JAN", points: DOGLEG, widthM: 80, unit: "BLUE-1", bypass: "squad" };
    expect(chartOf([chartMeasure(m)])).toEqual([m]);
    expect(isChart([m])).toBe(true);
    for (const bad of [{ unit: 1 }, { unit: "" }, { bypass: "army" }]) expect(isChart([{ ...m, ...bad }])).toBe(false);
    expect(isChart([{ ...m, kind: "phaseLine", widthM: undefined }])).toBe(false);
    const { unit: _unit, ...companys } = m;
    const choices = { ...defaultChoices(REFERENCE_ORDERS), axis: "west" as const };
    expect(formInForce({ ...choices, chart: [companys] }).axis).toBe("straight");
    expect(formInForce({ ...choices, chart: [m] }).axis).toBe("west");
  });

  it("is 400 m wide for the company, 200 m for a platoon and 60 m for a squad, unless set", () => {
    const width = (m: Partial<ChartMeasure>) => (chartMeasure({ id: "m1", kind: "axisOfAdvance", name: "JAN", points: DOGLEG, ...m }) as { widthM: number }).widthM;
    expect(width({})).toBe(400);
    expect(width({ unit: "BLUE-1" })).toBe(200);
    expect(width({ unit: "BLUE-1-1" })).toBe(60);
    expect(width({ widthM: 120 })).toBe(120);
    expect(width({ widthM: 120, unit: "BLUE-1" })).toBe(120);
  });

  it("is told in the order's words: whose, how wide, and who is gone by", () => {
    const chart: ChartMeasure[] = [{ id: "m1", kind: "axisOfAdvance", name: "JAN", points: DOGLEG, widthM: 80, bypass: "squad" }];
    const lines = orderParagraphsHe(orderOf({ ...defaultChoices(REFERENCE_ORDERS), chart }, listing.id, "BLUE")).flatMap((p) => p.lines).filter((l) => l.includes("JAN"));
    expect(lines).toHaveLength(1);
    for (const word of ["כל הפלוגה", "80", "עוקפים עד כיתה"]) expect(lines[0]).toContain(word);
  });
});

/**
 * A direction of attack (FM 3-90 (2023) para A-51): "a specific direction or
 * assigned route a force uses and does not deviate from when attacking", on
 * which it is "not normally allowed to bypass the enemy". The axis's
 * machinery, narrower, and with nobody gone by.
 */
describe("a direction of attack", () => {
  const straight = [{ x: 0, y: 100 }, { x: 0, y: 800 }];
  const closest = (way: readonly Point[], p: Point) => Math.min(...way.map((q) => Math.hypot(q.x - p.x, q.y - p.y)));
  const by = (a: Axis, foe: Point, turns = 14) => {
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 130 } }, [foe]);
    return march(g, us, taskOf(us, [a]), turns)["BLUE-1-1"]!;
  };

  it("goes at the enemy it left the route for, not at another further on and nearer the line of attack (as an axis does)", () => {
    // The far one is the nearer the line of attack, and the drill's choice of a target from where the route is left.
    const near = { x: 120, y: 400 };
    const far = { x: 40, y: 560 };
    const ways = [axis({ line: straight, halfWidth: 30, direct: true }), axis({ line: straight, halfWidth: 40, bypassUpTo: "team" })].map((a) => {
      const { g, us } = field({ "BLUE-1-1": { x: 0, y: 130 } }, [near, far]);
      return march(g, us, taskOf(us, [a]), 14)["BLUE-1-1"]!;
    });
    for (const way of ways) expect(closest(way, near)).toBeLessThan(35);
  });

  // The one it would leave its way for, out of the arc ahead, and another far off in it: the guards judge the first.
  describe("with two enemies known, near one beside it and another far ahead", () => {
    const near = { x: 130, y: 330 };
    const far = { x: -60, y: 720 };
    const kinds = [axis({ line: straight, halfWidth: 30, direct: true }), axis({ line: straight, halfWidth: 200 })];
    // A scout watching the far one, so that the side knows of him from the start.
    const post = { x: -60, y: 560 };
    const go = (a: Axis, more: Partial<DrillTask> = {}, over: Partial<CompanyOrders> = {}) => {
      const { g, us } = field({ "BLUE-1-1": { x: 0, y: 130 }, "BLUE-3-1": post }, [near, far]);
      return march(g, us, taskOf(us, [a], more, { scouts: new Map([["BLUE-3-1", post]]), ...over }), 14)["BLUE-1-1"]!;
    };

    it("a base of fire stops in reach of the near one and does not charge him", () => {
      for (const a of kinds) {
        const way = go(a, {}, { platoonTasks: new Map([["BLUE-1", "support"]]) });
        expect(closest(way, near)).toBeGreaterThan(100);
        expect(way.at(-1)!.y).toBeLessThan(330);
      }
    });

    it("a squad held for the fires stops short of the near one", () => {
      for (const a of kinds) expect(closest(go(a, {}, { holdShort: true }), near)).toBeGreaterThan(150);
    });

    // Nor one past the limit of advance, or over a phase line it is halted at: it waits on its route, as the assault may not go at him.
    it("an enemy past the limit of advance, or over a phase line it is halted at, does not take it off its way", () => {
      const line = [{ x: -400, y: 300 }, { x: 400, y: 300 }];
      const beyond = { x: 90, y: 340 };
      const route = axis({ line: straight, halfWidth: 30, direct: true });
      for (const more of [
        { limitOfAdvance: limitAlong(line, start, objective) },
        { phaseLines: [{ name: "PL", limit: phaseLineAlong(line, start, objective), holdUntil: { when: "turn" as const, turn: 99 } }] },
      ]) {
        const { g, us } = field({ "BLUE-1-1": { x: 0, y: 130 } }, [beyond]);
        const way = march(g, us, taskOf(us, [route], more), 10)["BLUE-1-1"]!;
        expect(way.filter((p) => !insideAxis(route, p))).toEqual([]);
        expect(way.at(-1)!.y).toBeGreaterThan(250);
      }
    });

    it("an enemy across the boundary does not take it off its way: it goes on", () => {
      const line = [{ x: 50, y: 0 }, { x: 50, y: 1000 }];
      let b = boundaryAlong(line, { left: ["BLUE-1"], right: [] }, start);
      if (laneOf(b, { x: 0, y: 300 }) !== b.byPlatoon["BLUE-1"]) b = boundaryAlong(line, { left: [], right: ["BLUE-1"] }, start);
      // An axis inside its lane, which does not go by him: a wider one runs across the boundary, and is held at it whoever is near.
      for (const a of [kinds[0]!, axis({ line: straight, halfWidth: 40, bypassUpTo: "team" })]) {
        const way = go(a, { boundary: b });
        expect(closest(way, near)).toBeGreaterThan(60);
        expect(way.at(-1)!.y).toBeGreaterThan(450);
      }
    });
  });

  it("goes by no enemy beside it on its way to a drawn assault position either", () => {
    const foe = { x: 90, y: 400 };
    const assaultPosition = [{ x: -60, y: 650 }, { x: 60, y: 650 }, { x: 60, y: 720 }, { x: -60, y: 720 }];
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 130 } }, [foe]);
    const way = march(g, us, taskOf(us, [axis({ line: straight, halfWidth: 30, direct: true })], { assaultPosition }), 14)["BLUE-1-1"]!;
    expect(closest(way, foe)).toBeLessThan(35);
  });

  it("goes by no enemy near it: he is attacked where an axis would go by him", () => {
    const foe = { x: 90, y: 400 };
    const a = axis({ line: straight, halfWidth: 20 });
    expect(closest(by(a, foe), foe)).toBeGreaterThan(80);
    expect(closest(by({ ...a, direct: true }, foe), foe)).toBeLessThan(35);
  });

  it("is not left for an enemy further off, where an axis turns aside for one too large to go by", () => {
    const foe = { x: 200, y: 400 };
    const a = axis({ line: straight, halfWidth: 20 });
    expect(by({ ...a, bypassUpTo: "team" }, foe).some((p) => !insideAxis(a, p))).toBe(true);
    const way = by({ ...a, direct: true }, foe);
    expect(way.filter((p) => !insideAxis(a, p))).toEqual([]);
    expect(way[way.length - 1]!.y).toBeGreaterThan(450);
  });

  it("may be assaulted from: an enemy beside it is not gone by", () => {
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 200 } }, [{ x: 20, y: 200 }]);
    const did: string[] = [];
    g.advanceToPhase("combat");
    drillCombat(g, taskOf(us, [axis({ line: straight, halfWidth: 10, direct: true })]), trained, new DrillState(), { fired: () => did.push("fired"), assaulted: () => did.push("assaulted") });
    expect(did[0]).toBe("assaulted");
  });

  const A = REFERENCE_ORDERS.find((r) => r.key === "A")!.order;
  const route = (m: Partial<Extract<ControlMeasure, { kind: "directionOfAttack" }>> = {}, line: readonly Point[] = straight): ControlMeasure => ({ kind: "directionOfAttack", name: "JOAN", via: line.map((at) => ({ at })), ...m });
  const wide = (m: Partial<Extract<ControlMeasure, { kind: "axisOfAdvance" }>> = {}, line: readonly Point[] = straight): ControlMeasure => ({ kind: "axisOfAdvance", name: "JAN", via: line.map((at) => ({ at })), widthM: 200, ...m });
  const withM = (...ms: ControlMeasure[]): CompanyOrder => ({ ...A, execution: { ...A.execution, measures: [...A.execution.measures, ...ms] } });

  it("is carried out in place of an axis, one of the two a unit, the first drawn; the other is refused", () => {
    const [direction, ax] = [route(), wide()];
    expect(refusedMeasures(withM(direction, ax))).toEqual([ax]);
    expect(refusedMeasures(withM(ax, direction))).toEqual([direction]);
    // A platoon's lies inside its company's, of either kind; a route is no wider than its unit.
    const beside = straight.map((p) => ({ x: p.x + 90, y: p.y }));
    expect(refusedMeasures(withM(ax, route({ unit: "BLUE-1" }, beside)))).toEqual([]);
    const outside = wide({ unit: "BLUE-1" }, beside);
    expect(refusedMeasures(withM(direction, outside))).toEqual([outside]);
  });

  it("reaches the drill as a route its unit's own width, narrower than an axis", () => {
    expect(orderTask(withM(route({ unit: "BLUE-1" }), wide()), start, objective).axes).toEqual([
      { unit: "BLUE-1", line: straight, halfWidth: directionWidthM("BLUE-1") / 2, direct: true, within: [{ line: straight, halfWidth: 100 }] },
      { unit: "", line: straight, halfWidth: 100, within: [] },
    ]);
    const widths = ["", "BLUE-1", "BLUE-1-1"].map((unit) => directionWidthM(unit));
    expect(widths).toEqual([150, 60, 40]);
    ["", "BLUE-1", "BLUE-1-1"].forEach((unit, i) => {
      const m = chartMeasure({ id: "m1", kind: "axisOfAdvance", name: "", points: straight, ...(unit ? { unit } : {}) }) as { widthM: number };
      expect(widths[i]).toBeLessThan(m.widthM);
    });
  });

  it("is refused where it names no unit of the side, or is written wrong", () => {
    const codes = (m: object) => validateOrder(withM({ ...route(), ...m } as ControlMeasure), ["BLUE-1", "BLUE-2"], ["BLUE-1-1", "BLUE-2-1"]).map((p) => p.code);
    expect(codes({ unit: "BLUE-1-1" })).toEqual([]);
    expect(codes({ unit: "BLUE-9" })).toEqual(["noSuchPlatoon"]);
    expect(codes({ unit: 3 })).toEqual(["shape"]);
    expect(codes({ via: "x" })).toEqual(["measureNoPlace"]);
  });

  it("binds the units under it: an axis of their own inside it goes by nobody either", () => {
    const axes = orderTask(withM(route(), wide({ unit: "BLUE-1", widthM: 60, bypass: "team" })), start, objective).axes!;
    expect(axes.map((a) => [a.unit, !!a.direct])).toEqual([
      ["", true],
      ["BLUE-1", true],
    ]);
    expect(axes[1]!.halfWidth).toBe(30);
    const foe = { x: 100, y: 400 };
    const { g, us } = field({ "BLUE-1-1": { x: 0, y: 130 } }, [foe]);
    expect(closest(march(g, us, taskOf(us, [...axes]), 14)["BLUE-1-1"]!, foe)).toBeLessThan(35);
    // And the order says so, in place of the bypass size it does not read.
    const said = (o: CompanyOrder) => orderParagraphsHe(o).flatMap((p) => p.lines).find((l) => l.includes("MARY"))!;
    const platoons = wide({ name: "MARY", unit: "BLUE-1", widthM: 60, bypass: "team" });
    expect(said(withM(route(), platoons))).toContain(BYPASS_NONE_DIRECTION_HE);
    expect(said(withM(wide(), platoons))).toContain(BYPASS_HE.team);
  });

  it("goes round the chart and back, stands in for the form's own axis, and is told in the order's words", () => {
    const m: ChartMeasure = { id: "m1", kind: "directionOfAttack", name: "JOAN", points: straight, unit: "BLUE-1" };
    expect(chartOf([chartMeasure(m)])).toEqual([m]);
    expect(isChart([m])).toBe(true);
    expect(isChart([{ ...m, unit: 1 }])).toBe(false);
    const { unit: _unit, ...companys } = m;
    const choices = { ...defaultChoices(REFERENCE_ORDERS), axis: "west" as const };
    expect(formInForce({ ...choices, chart: [companys] }).axis).toBe("straight");
    expect(formInForce({ ...choices, chart: [m] }).axis).toBe("west");
    const lines = (chart: ChartMeasure[]) => orderParagraphsHe(orderOf({ ...choices, chart }, listing.id, "BLUE")).flatMap((p) => p.lines).filter((l) => l.includes("JOAN"));
    expect(lines([m])[0]).toContain("(מחלקה 1)");
    expect(lines([companys])[0]).toContain("כל הפלוגה");
    expect(lines([m])[0]).not.toContain("משורטט בלבד");
  });
});
