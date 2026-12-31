import { describe, expect, it } from "vitest";
import { Game } from "../game.js";
import { Rng } from "../rng.js";
import type { MapObject } from "../terrain.js";
import { makeInfantry } from "../units.js";
import { CELL_KIND, FACINGS, breachCell, facingOf, generateFloorPlan, groundOf } from "./floorPlan.js";
import { CHARGE_LAYING } from "../data/engineering.js";
import { InteriorFight, defaultDefence } from "./resolver.js";
import { PROTOTYPE_TUNNEL } from "./testTunnels.js";

/**
 * A basement (decision 137, questions 15 (c) and 16 (a); the author's
 * ruling: "A real storey of the house"): only where a tunnel comes up in a
 * house, one more storey under the ground floor, cleared by the house drill
 * like any other, last; its defenders may withdraw down the portal.
 */
const box = (id: string, x0: number, y0: number, storeys = 2): MapObject => ({
  id,
  kind: "building",
  height: storeys * 3,
  footprint: { shape: "polygon", points: [{ x: x0, y: y0 }, { x: x0 + 16, y: y0 }, { x: x0 + 16, y: y0 + 12 }, { x: x0, y: y0 + 12 }] },
});
/** Round the prototype tunnel's west portal, at (0, 10). */
const HOUSE = box("house", -8, 4);
const CELLAR = { tunnelId: "t1", portalId: "west", side: "RED", at: { x: 0, y: 10 } } as const;
const WEST = { tunnelId: "t1", portalId: "west" } as const;

function fight(seed: number, basementOpen: boolean, entry: "door" | "top" = "door") {
  const plan = generateFloorPlan(box(`h${seed}`, 0, 0), seed, { basement: { ...CELLAR, at: { x: 12, y: 3 } } });
  const rng = new Rng(seed);
  const defence = defaultDefence(plan, ["d0", "d1", "d2", "d3", "d4"], rng, false);
  return new InteriorFight({ plan, attack: { entry, grenades: true, teams: [["a1", "a2", "a3", "a4"], ["a5", "a6", "a7", "a8"]], security: ["sl"] }, defence, basementOpen, attackerSide: "BLUE" }, rng);
}

function battle(seed: number, opts: { tunnel?: boolean; cellarOnly?: boolean } = {}) {
  const g = new Game({ seed, enforceC2: false, terrain: { objects: [HOUSE], tunnels: opts.tunnel === false ? [] : [PROTOTYPE_TUNNEL] } });
  const red = g.addUnit(makeInfantry("R-1", "RED", "squad", { x: 0, y: 10 }, 6));
  const door = g.interior.frontDoor(g, HOUSE)!;
  const out = door.x > 0 ? 8 : -8;
  g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: door.x + out, y: door.y }, 8));
  g.addUnit(makeInfantry("B-2", "BLUE", "squad", { x: door.x + out, y: door.y + 3 }, 8));
  if (opts.cellarOnly) g.setInteriorPlan("R-1", { holdStoreys: [-1] });
  g.beginTurn();
  g.advanceToPhase("combat");
  g.assault("B-1", "R-1", 0);
  g.assault("B-2", "R-1", 0);
  return { g, red };
}

function fightOut(g: Game): string | undefined {
  for (let k = 0; k < 300; k++) {
    const done = g.advanceToPhase("initiative").interior.find((r) => r.outcome);
    if (done) return done.outcome;
    g.advanceToPhase("combat");
  }
  return undefined;
}

describe("a basement (decision 137, questions 15 and 16)", () => {
  it("is one more storey, the plan's first, level -1, under storeys as they were, with stairs down and the portal on its floor", () => {
    for (let seed = 1; seed <= 5; seed++) {
      const without = generateFloorPlan(box(`h${seed}`, 0, 0), seed);
      const plan = generateFloorPlan(box(`h${seed}`, 0, 0), seed, { basement: CELLAR });
      expect(without.basement).toBeUndefined();
      expect(groundOf(without)).toBe(0);
      expect(groundOf(plan)).toBe(1);
      expect(plan.storeys.map((s) => s.level)).toEqual([-1, 0, 1]);
      expect(plan.storeys.slice(1)).toEqual(without.storeys);
      expect(plan.outsideDoors).toEqual(without.outsideDoors);
      const cellar = plan.storeys[0]!;
      expect(cellar.cells.includes(CELL_KIND.window)).toBe(false); // under the ground: no window
      const s = plan.stairwell!;
      expect(cellar.cells[s.y * plan.width + s.x]).toBe(CELL_KIND.stair);
      expect(cellar.roomOf[plan.basement!.portal]!).toBeGreaterThanOrEqual(0);
    }
  });

  it("leaves a breach in the ground floor's wall, where it was, and blows it there", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const without = generateFloorPlan(box(`h${seed}`, 0, 0), seed);
      const plan = generateFloorPlan(box(`h${seed}`, 0, 0), seed, { basement: CELLAR });
      for (const facing of FACINGS) {
        const cell = breachCell(plan, facing);
        expect(cell, `seed ${seed} ${facing}`).toBe(breachCell(without, facing));
        expect(facingOf(plan, cell!)).toBe(facing);
      }
    }
    // Blown in a battle: the hole is in the ground floor's wall, the basement's left whole.
    const g = new Game({ seed: 1, enforceC2: false, terrain: { objects: [HOUSE], tunnels: [PROTOTYPE_TUNNEL] }, breachingCharges: 1 });
    g.addUnit(makeInfantry("R-1", "RED", "squad", { x: 0, y: 10 }, 4));
    const plan = g.interior.plan(g, HOUSE);
    const facing = FACINGS.find((f) => f !== facingOf(plan, plan.outsideDoors[0]!) && g.interior.breachPoint(g, HOUSE, f))!;
    const wall = g.interior.breachPoint(g, HOUSE, facing)!;
    const dx = wall.x, dy = wall.y - 10, d = Math.hypot(dx, dy);
    g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: wall.x + (10 * dx) / d, y: wall.y + (10 * dy) / d }, 8));
    g.designateBreachElement("B-1");
    g.beginTurn();
    g.advanceToPhase("movement");
    const cell = breachCell(plan, facing)!;
    const before = plan.storeys[0]!.cells[cell];
    g.layCharge("B-1", "breach", { buildingId: "house", facing });
    for (let t = 0; t < CHARGE_LAYING.turnsToLay; t++) { g.advanceToPhase("summary"); g.advanceToPhase("initiative"); }
    g.advanceToPhase("combat");
    g.assault("B-1", "R-1", 0);
    g.advanceToPhase("initiative");
    expect(plan.storeys[1]!.cells[cell]).toBe(CELL_KIND.door);
    expect(plan.storeys[0]!.cells[cell]).toBe(before);
  });

  it("is only where a tunnel comes up in the house", () => {
    const g = new Game({ seed: 1, enforceC2: false, terrain: { objects: [HOUSE, box("away", 200, 200)], tunnels: [PROTOTYPE_TUNNEL] } });
    expect(g.interior.plan(g, HOUSE).basement).toMatchObject({ tunnelId: "t1", portalId: "west" });
    expect(g.interior.plan(g, box("away", 200, 200)).basement).toBeUndefined();
    // The ground floor's door is where it was: the street is outside the ground floor, not the basement.
    const plain = new Game({ seed: 1, enforceC2: false, terrain: { objects: [HOUSE] } });
    expect(g.interior.frontDoor(g, HOUSE)).toEqual(plain.interior.frontDoor(plain, HOUSE));
  });

  it("is cleared last, by the house drill, from the door or from the roof", () => {
    expect((fight(1, false) as unknown as { order: number[] }).order).toEqual([1, 2, 0]);
    expect((fight(1, false, "top") as unknown as { order: number[] }).order).toEqual([2, 1, 0]);
    // Fought out: the basement's rooms are taken, and only once the storeys above are.
    let cleared = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const f = fight(seed, false) as unknown as InteriorFight & { cleared: Record<number, number>[] };
      let upFirst = true;
      while (!f.finished) {
        f.tick();
        const done = (k: number) => Object.values(f.cleared[k]!).every((v) => v === 1);
        if (Object.values(f.cleared[0]!).some((v) => v === 1) && !(done(1) && done(2))) upFirst = false;
      }
      expect(upFirst).toBe(true);
      if (f.result().outcome === "cleared") cleared++;
    }
    expect(cleared).toBeGreaterThan(5);
  });

  it("lets its defenders withdraw down the portal, only where it is open to them", () => {
    let open = 0, shut = 0;
    for (let seed = 1; seed <= 20; seed++) {
      for (const way of [true, false]) {
        const f = fight(seed, way);
        while (!f.finished) f.tick();
        const down = f.soldiers.filter((m) => m.down);
        expect(down.every((m) => m.withdrew && m.side === "RED")).toBe(true);
        if (way) open += down.length;
        else shut += down.length;
      }
    }
    expect(open).toBeGreaterThan(0);
    expect(shut).toBe(0);
  });

  it("holds a force planned for it, which goes below at the portal when it withdraws down it", () => {
    const { g, red } = battle(10, { cellarOnly: true });
    g.advanceToPhase("initiative");
    const e = g.interior.engagements[0]!;
    const reds = e.fight.soldiers.filter((m) => m.side === "RED");
    expect(reds.length).toBeGreaterThan(0);
    expect(reds.every((m) => m.storey === 0)).toBe(true);
    g.advanceToPhase("combat");
    fightOut(g);
    expect(red.below).toBe("t1");
    expect(red.position).toEqual({ x: 0, y: 10 });
  });

  it("is not found by a force going by the house, as a portal in the open is", () => {
    const unknown = { ...PROTOTYPE_TUNNEL, portals: PROTOTYPE_TUNNEL.portals.map((p) => ({ id: p.id, at: p.at })) };
    let cellar = 0, open = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const g = new Game({ seed, enforceC2: false, terrain: { objects: [HOUSE], tunnels: [unknown] } });
      g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: -14, y: -10 }, 8)); // past the house, 14 m from its basement's portal
      g.addUnit(makeInfantry("B-2", "BLUE", "squad", { x: 116, y: 10 }, 8)); // past the east portal, in the open
      g.beginTurn();
      g.advanceToPhase("movement");
      g.moveUnit("B-1", { x: -14, y: 30 });
      g.moveUnit("B-2", { x: 116, y: 50 });
      if (g.knowsPortal("BLUE", WEST)) cellar++;
      if (g.knowsPortal("BLUE", { tunnelId: "t1", portalId: "east" })) open++;
    }
    expect(open).toBeGreaterThan(0);
    expect(cellar).toBe(0);
  });

  it("is found when the house is cleared: its portal is known to the side that took it", () => {
    const { g } = battle(1);
    expect(g.knowsPortal("BLUE", WEST)).toBe(false);
    expect(fightOut(g)).toBe("cleared");
    expect(g.knowsPortal("BLUE", WEST)).toBe(true);
 
    // A hut with no room for stairs down has no basement, the portal in its floor: found by clearing it all the same.
    const hut: MapObject = { id: "hut", kind: "building", height: 3, footprint: { shape: "polygon", points: [{ x: -1.2, y: 8.8 }, { x: 1.2, y: 8.8 }, { x: 1.2, y: 11.2 }, { x: -1.2, y: 11.2 }] } };
    const h = new Game({ seed: 1, enforceC2: false, terrain: { objects: [hut], tunnels: [PROTOTYPE_TUNNEL] } });
    expect(h.interior.plan(h, hut).basement).toBeUndefined();
    h.addUnit(makeInfantry("R-1", "RED", "squad", { x: 0, y: 10 }, 1));
    const door = h.interior.frontDoor(h, hut)!;
    h.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: door.x + (door.x > 0 ? 6 : -6), y: door.y }, 8));
    h.beginTurn();
    h.advanceToPhase("combat");
    h.assault("B-1", "R-1", 0);
    expect(fightOut(h)).toBe("cleared");
    expect(h.knowsPortal("BLUE", WEST)).toBe(true);
  });
});
