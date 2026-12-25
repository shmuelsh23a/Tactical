import { describe, it, expect } from "vitest";
import { Game } from "../game.js";
import { makeInfantry } from "../units.js";
import { stateDigest } from "../digest.js";
import type { MapObject } from "../terrain.js";
import { GOES_INSIDE, type InteriorReport } from "./coupling.js";
import { generateFloorPlan, CELL_KIND } from "./floorPlan.js";
import { InteriorFight } from "./resolver.js";
import { Rng } from "../rng.js";

/**
 * The fight inside, second by second, for the hand-played screen (urban
 * design, step 5: "the screen only draws it"). The frames read the fight and
 * draw nothing, so a battle comes out the same with them or without.
 */
const house: MapObject = {
  id: "house",
  kind: "building",
  height: 6,
  footprint: { shape: "polygon", points: [{ x: 100, y: 100 }, { x: 116, y: 100 }, { x: 116, y: 112 }, { x: 100, y: 112 }] },
};

function battle(seed: number, playback: boolean): Game {
  const g = new Game({ seed, enforceC2: false, terrain: { objects: [house] }, closedTerrain: true });
  g.interior.playback = playback;
  g.addUnit(makeInfantry("R-1", "RED", "squad", { x: 108, y: 106 }, 4));
  const door = g.interior.frontDoor(g, house)!;
  const dx = door.x - 108, dy = door.y - 106, d = Math.hypot(dx, dy);
  g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: door.x + (10 * dx) / d, y: door.y + (10 * dy) / d }, 8));
  g.beginTurn();
  g.advanceToPhase("combat");
  expect(g.assault("B-1", "R-1", 0).reason).toBe(GOES_INSIDE);
  return g;
}

/** Play the fight to its end, or `turns`: every turn's reports. */
function fight(g: Game, turns = 120): InteriorReport[] {
  const all: InteriorReport[] = [];
  for (let t = 0; t < turns && !all.at(-1)?.outcome; t++) {
    all.push(...g.advanceToPhase("initiative").interior);
    g.advanceToPhase("summary");
  }
  return all;
}

const withoutFrames = (r: InteriorReport) => {
  const { frames: _frames, ...rest } = r;
  return rest;
};

describe("the fight inside, second by second (urban design, step 5)", () => {
  it("is the same battle with its frames kept or not: the same reports, the same state", () => {
    // Any seeds: the claim is the same for every battle. Four, so fights of different lengths and outcomes are in it.
    for (const seed of [1, 2, 3, 4]) {
      const on = battle(seed, true), off = battle(seed, false);
      const a = fight(on), b = fight(off);
      expect(a.map(withoutFrames)).toEqual(b);
      expect(b.some((r) => r.frames)).toBe(false);
      expect(stateDigest(on)).toBe(stateDigest(off));
      expect(on.toRecording()).toEqual(off.toRecording());
    }
  });

  it("keeps the minute as it began and after each second, and its last frame is the turn's report", () => {
    // Any seed that fights more than a minute: seed 2's lasts several turns.
    const g = battle(2, true);
    const reports = fight(g);
    expect(reports.length).toBeGreaterThan(0);
    for (const r of reports) {
      const frames = r.frames!;
      // As it began, then one a second: sixty, or fewer on the turn it ended.
      expect(frames.length).toBeGreaterThan(1);
      expect(frames.length).toBeLessThanOrEqual(61);
      if (!r.outcome) expect(frames.length).toBe(61);
      expect(frames[0]!.shots).toEqual([]);
      for (let k = 1; k < frames.length; k++) expect(frames[k]!.second).toBe(frames[k - 1]!.second + 1);
      const last = frames.at(-1)!;
      expect(last.cleared.reduce((n, c) => n + c.length, 0)).toBe(r.roomsCleared);
    }
  });

  it("notes every shot and grenade the fight makes, and every man it puts out was struck", () => {
    // Seed 3: a fight in which men go down to fire and to grenades both.
    const g = battle(3, true);
    const plan = g.interior.plan(g, house);
    const reports = fight(g);
    const frames = reports.flatMap((r) => r.frames!.slice(1));
    const shots = frames.flatMap((f) => f.shots);
    expect(shots.length).toBeGreaterThan(0);
    // Each shot is a man of one side at a man of the other.
    const sideOf = new Map(frames[0]!.men.map((m) => [m.id, m.side]));
    for (const s of shots) expect(sideOf.get(s.from)).not.toBe(sideOf.get(s.at));
    // A man put out by fire was struck in the second he went down.
    for (let k = 1; k < frames.length; k++) {
      const before = new Map(frames[k - 1]!.men.map((m) => [m.id, m.state]));
      for (const m of frames[k]!.men) {
        if (m.state !== "out" || before.get(m.id) !== "in") continue;
        const byFire = frames[k]!.shots.some((s) => s.at === m.id && s.hit);
        const room = plan.storeys[m.storey]!.roomOf[m.cell];
        const byGrenade = frames[k]!.grenades.some((gr) => gr.storey === m.storey && gr.room === room);
        expect(byFire || byGrenade).toBe(true);
      }
    }
  });

  it("says each side sees only men of the other side who are in the fight, on a storey its own men stand on", () => {
    // Any seed in which the two sides come face to face: seed 1's do.
    const g = battle(1, true);
    const frames = fight(g).flatMap((r) => r.frames!);
    let seen = 0;
    for (const f of frames) {
      const man = new Map(f.men.map((m) => [m.id, m]));
      for (const side of ["BLUE", "RED"] as const) {
        for (const id of f.seen[side]) {
          const e = man.get(id)!;
          expect(e.side).not.toBe(side);
          expect(e.state).toBe("in");
          expect(f.men.some((m) => m.side === side && m.state === "in" && m.storey === e.storey)).toBe(true);
          seen++;
        }
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("does not see through a wall: an enemy in the next room is unseen, one in the same room seen", () => {
    const plan = generateFloorPlan(house, 5);
    const s0 = plan.storeys[0]!;
    const anyFloor = s0.cells.findIndex((k) => k === CELL_KIND.floor);
    const fight = new InteriorFight(
      { plan, attack: { entry: "door", grenades: true, teams: [["a1"]] }, defence: [{ id: "d1", storey: 0, cell: anyFloor }], attackerSide: "BLUE" },
      new Rng(5),
    );
    // Two rooms of the ground floor, and a cell in each.
    const rooms = s0.rooms.filter((r) => !r.stair).map((r) => r.id);
    expect(rooms.length).toBeGreaterThan(1);
    const cellIn = (room: number, skip = -1) => s0.roomOf.findIndex((r, i) => r === room && i !== skip && s0.cells[i] === CELL_KIND.floor);
    const a = fight.soldiers.find((m) => m.id === "a1")!, d = fight.soldiers.find((m) => m.id === "d1")!;
    Object.assign(a, { storey: 0, cell: cellIn(rooms[0]!), waiting: false });
    Object.assign(d, { storey: 0, cell: cellIn(rooms[0]!, a.cell) });
    expect(fight.seenBy("BLUE")).toEqual(["d1"]);
    expect(fight.seenBy("RED")).toEqual(["a1"]);
    // The next room, behind its walls: no straight line from one to the other passes no wall,
    // unless a doorway happens to line up — so try every cell of every other room for one that is hidden.
    const hidden = rooms.slice(1).flatMap((r) => [...s0.roomOf.keys()].filter((i) => s0.roomOf[i] === r && s0.cells[i] === CELL_KIND.floor));
    let unseen = 0;
    for (const cell of hidden) {
      d.cell = cell;
      if (fight.seenBy("BLUE").length === 0) unseen++;
    }
    expect(unseen).toBeGreaterThan(hidden.length / 2);
    // And on another storey, never.
    if (plan.storeys.length > 1) {
      Object.assign(d, { storey: 1, cell: plan.storeys[1]!.roomOf.findIndex((r) => r >= 0) });
      expect(fight.seenBy("BLUE")).toEqual([]);
    }
  });
});
