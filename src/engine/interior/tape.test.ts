import { describe, it, expect } from "vitest";
import { Game } from "../game.js";
import { makeInfantry } from "../units.js";
import { stateDigest } from "../digest.js";
import type { MapObject } from "../terrain.js";
import { GOES_INSIDE } from "./coupling.js";
import { CELL_KIND } from "./floorPlan.js";

/**
 * The fight inside, recorded for the screen (the fight inside's tab,
 * 2026-12-31): a frame a second of the turn just closed, with each side's
 * sight. Recording reads the fight and draws no number.
 */
const house: MapObject = {
  id: "house",
  kind: "building",
  height: 6,
  footprint: { shape: "polygon", points: [{ x: 100, y: 100 }, { x: 116, y: 100 }, { x: 116, y: 112 }, { x: 100, y: 112 }] },
};

function battle(seed: number, recording: boolean) {
  const g = new Game({ seed, enforceC2: false, terrain: { objects: [house] } });
  g.interior.recording = recording;
  g.addUnit(makeInfantry("R-1", "RED", "squad", { x: 108, y: 106 }, 4));
  const door = g.interior.frontDoor(g, house)!;
  const dx = door.x - 108, dy = door.y - 106, d = Math.hypot(dx, dy);
  g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: door.x + (10 * dx) / d, y: door.y + (10 * dy) / d }, 8));
  g.beginTurn();
  g.advanceToPhase("combat");
  expect(g.assault("B-1", "R-1", 0).reason).toBe(GOES_INSIDE);
  return g;
}

/** Turns closed until the fight ends, or `max` of them. */
function fight(g: Game, max = 6) {
  for (let t = 0; t < max; t++) {
    g.advanceToPhase("initiative");
    if (!g.interior.fightIn("house")) break;
    g.beginTurn();
    g.advanceToPhase("combat");
  }
}

describe("the fight inside, recorded for the screen", () => {
  it("plays the same recorded or not", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const a = battle(seed, true), b = battle(seed, false);
      fight(a);
      fight(b);
      expect(stateDigest(a)).toBe(stateDigest(b));
    }
  });

  it("keeps a frame at the turn's start and one after each second, and none when not recording", () => {
    const g = battle(1, true);
    g.advanceToPhase("initiative");
    const [tape] = g.interior.tapes();
    expect(tape).toMatchObject({ buildingId: "house", attackerSide: "BLUE", turn: 1 });
    const seconds = tape!.frames.map((f) => f.second);
    expect(seconds[0]).toBe(0);
    expect(seconds.slice(1)).toEqual(seconds.slice(1).map((_, i) => i + 1));
    expect(seconds.length).toBe(tape!.outcome ? seconds.length : 61);
    // Every man of both forces is in every frame, standing on a cell a man can stand on.
    const ids = [...g.getUnit("B-1").soldiers!, ...g.getUnit("R-1").soldiers!].map((s) => s.id).sort();
    for (const f of tape!.frames) {
      expect(f.men.map((m) => m.id).sort()).toEqual(ids);
      for (const m of f.men.filter((x) => !x.waiting && !x.withdrew && x.cell >= 0)) {
        expect([CELL_KIND.floor, CELL_KIND.door, CELL_KIND.stair, CELL_KIND.outside]).toContain(tape!.plan.storeys[m.storey]!.cells[m.cell]);
      }
    }
    const b = battle(1, false);
    b.advanceToPhase("initiative");
    expect(b.interior.tapes()).toEqual([]);
  });

  it("says what was fired, and each side sees only men in its own men's sight", () => {
    let shots = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const g = battle(seed, true);
      g.advanceToPhase("initiative");
      const tape = g.interior.tapes()[0]!;
      for (const f of tape.frames) {
        shots += f.shots.length;
        const byId = new Map(f.men.map((m) => [m.id, m]));
        for (const s of f.shots) expect(byId.get(s.from)!.side).not.toBe(byId.get(s.at)!.side);
        for (const side of ["BLUE", "RED"] as const) {
          for (const id of f.seen[side]) {
            const e = byId.get(id)!;
            expect(e.side).not.toBe(side);
            expect(Boolean(e.out || e.waiting || e.withdrew)).toBe(false);
            // Somebody of his own side is on the enemy's storey: nobody sees through a floor.
            expect(f.men.some((m) => m.side === side && m.storey === e.storey && !m.out && !m.waiting && !m.withdrew)).toBe(true);
          }
        }
      }
    }
    expect(shots).toBeGreaterThan(0);
  });

  it("starts each turn's tapes afresh, and shows a fight with no tape as it stands", () => {
    const g = battle(3, true);
    g.advanceToPhase("initiative");
    expect(g.interior.tapes()).toHaveLength(1);
    if (g.interior.fightIn("house")) {
      expect(g.interior.frameNow("house")!.frame.second).toBe(g.interior.tapes()[0]!.frames.at(-1)!.second);
    }
    g.interior.recording = false;
    g.beginTurn();
    g.advanceToPhase("combat");
    g.advanceToPhase("initiative");
    expect(g.interior.tapes()).toEqual([]);
  });
});
