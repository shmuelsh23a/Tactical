import { describe, expect, it } from "vitest";
import { Game } from "../game.js";
import { makeInfantry, makeVehicle } from "../units.js";
import type { MapObject } from "../terrain.js";
import { CELL_KIND, FACINGS, facingOf, generateFloorPlan, type Facing } from "./floorPlan.js";
import { STRUCTURE_POINTS } from "../data/structures.js";

/** A bunker 6 m by 4 m about (100, 100), its exit on `exit`. */
const bunker = (exit: Facing, id = "b1"): MapObject => ({
  id,
  kind: "building",
  height: 2.5,
  footprint: { shape: "polygon", points: [{ x: 97, y: 98 }, { x: 103, y: 98 }, { x: 103, y: 102 }, { x: 97, y: 102 }] },
  bunker: { exit },
});
/** The same outline, a house. */
const shed = (): MapObject => { const { bunker: _, ...h } = bunker("south", "shed"); return h; };

describe("a bunker above ground (decision 137, question 13 (a))", () => {
  it("is one room with one way in, its exit, and loopholes round the other faces only", () => {
    for (const exit of FACINGS) for (const seed of [1, 2, 3]) {
      const plan = generateFloorPlan(bunker(exit), seed);
      expect(plan.storeys).toHaveLength(1);
      expect(plan.storeys[0]!.rooms).toHaveLength(1);
      expect(plan.outsideDoors).toHaveLength(1);
      expect(facingOf(plan, plan.outsideDoors[0]!)).toBe(exit);
      const cells = plan.storeys[0]!.cells;
      const loopholes = Array.from(cells.keys()).filter((i) => cells[i] === CELL_KIND.window);
      // The blind spot the drill works to: no loophole looks out of the exit's face.
      expect(loopholes.filter((i) => facingOf(plan, i) === exit)).toEqual([]);
      // Closer set than a house's windows, on the same outline.
      const house = generateFloorPlan(shed(), seed).storeys[0]!.cells;
      const windows = Array.from(house.keys()).filter((i) => house[i] === CELL_KIND.window).length;
      expect(loopholes.length).toBeGreaterThan(windows);
    }
  });

  it("is gone into by its exit: a breaching charge on its wall is refused", () => {
    const g = new Game({ seed: 1, enforceC2: false, terrain: { objects: [bunker("south")] } });
    g.addUnit(makeInfantry("R-1", "RED", "squad", { x: 100, y: 100 }, 3));
    g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: 100, y: 88 }, 8));
    g.designateBreachElement("B-1");
    g.beginTurn();
    g.advanceToPhase("movement");
    expect(() => g.layCharge("B-1", "breach", { buildingId: "b1", facing: "north" })).toThrow("a bunker is gone into by its exit");
  });

  it("takes HE without being holed or brought down, where a house of its size comes down", () => {
    const strike = (o: MapObject) => {
      const g = new Game({ lethality: "document", seed: 1, enforceC2: false, criticalHits: false, terrain: { objects: [o] } });
      const tank = g.addUnit(makeVehicle("T", "RED", { x: 100, y: -200 }));
      const blue = g.addUnit(makeInfantry("B", "BLUE", "squad", { x: 100, y: 100 }, 8));
      g.beginTurn();
      g.advanceToPhase("combat");
      for (let k = 0; k < STRUCTURE_POINTS.rubble; k++) { g.fireExplosive("tankRound", tank.id, blue.id); tank.firedThisTurn = false; }
      return g.structureState(o.id);
    };
    expect(strike(shed())).not.toBe("intact");
    expect(strike(bunker("south"))).toBe("intact");
  });

  it("fires out of its loopholes, never out of its exit's face: the blind spot the drill works to", () => {
    const g = new Game({ seed: 1, enforceC2: false, terrain: { objects: [bunker("south")] } });
    const red = g.addUnit(makeInfantry("R-1", "RED", "squad", { x: 100, y: 100 }, 3));
    const north = g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: 100, y: 40 }, 8));
    const south = g.addUnit(makeInfantry("B-2", "BLUE", "squad", { x: 100, y: 160 }, 8));
    const southEast = g.addUnit(makeInfantry("B-3", "BLUE", "squad", { x: 160, y: 140 }, 8)); // 56° off the exit's way: a loophole's
    expect(g.canEngage(red, north)).toBe(true);
    expect(g.canEngage(red, south)).toBe(false);
    expect(g.canEngage(red, southEast)).toBe(true);
    // The same men in a house of that outline fire all round.
    const h = new Game({ seed: 1, enforceC2: false, terrain: { objects: [shed()] } });
    const r2 = h.addUnit(makeInfantry("R-1", "RED", "squad", { x: 100, y: 100 }, 3));
    expect(h.canEngage(r2, h.addUnit(makeInfantry("B-2", "BLUE", "squad", { x: 100, y: 160 }, 8)))).toBe(true);
    // Nor does the bunker blind the enemy: he fires at it from there.
    expect(g.canEngage(south, red)).toBe(true);
  });

  it("refuses the shot itself into the blind spot, small arms and HE alike, where the same men fire from a loophole", () => {
    const shots = (at: { x: number; y: number }) => {
      const g = new Game({ seed: 1, enforceC2: false, ammunition: false, terrain: { objects: [bunker("south")] } });
      g.addUnit(makeInfantry("R-1", "RED", "squad", { x: 100, y: 100 }, 3));
      g.addUnit(makeInfantry("B-1", "BLUE", "squad", at, 8));
      g.beginTurn();
      g.advanceToPhase("combat");
      const small = g.fire("R-1", "B-1", { weapon: "smallArms" }).fired;
      g.getUnit("R-1").firedThisTurn = false;
      return { small, he: g.fireExplosive("rifleGrenade", "R-1", "B-1").reason };
    };
    expect(shots({ x: 100, y: 160 })).toEqual({ small: false, he: "no line of sight" }); // south: the exit's face
    const front = shots({ x: 100, y: 40 }); // north: the loopholes
    expect(front.small).toBe(true);
    expect(front.he).not.toBe("no line of sight");
  });

  it("answers a move with covering fire only from a loophole, never into the blind spot", () => {
    const watch = (from: { x: number; y: number }, to: { x: number; y: number }) => {
      const g = new Game({ lethality: "document", seed: 1, enforceC2: false, terrain: { objects: [bunker("south")] } });
      g.addUnit(makeInfantry("R-1", "RED", "squad", { x: 100, y: 100 }, 3));
      g.addUnit(makeInfantry("B-1", "BLUE", "squad", from, 8));
      g.beginTurn();
      g.advanceToPhase("combat");
      g.setCovering("R-1", true);
      g.advanceToPhase("summary");
      g.advancePhase();
      g.advanceToPhase("movement");
      return g.moveUnit("B-1", to, "normal").coveringFire.length;
    };
    expect(watch({ x: 100, y: 300 }, { x: 100, y: 260 })).toBe(0); // up the exit's face
    expect(watch({ x: 100, y: -100 }, { x: 100, y: -60 })).toBe(1); // up a loophole's
  });
});

