import { describe, expect, it } from "vitest";
import type { Tunnel } from "../terrain.js";
import { PROTOTYPE_TUNNEL } from "./testTunnels.js";
import { Rng } from "../rng.js";
import { CELL_KIND, type FloorPlan } from "./floorPlan.js";
import { generateTunnelPlan } from "./tunnel.js";
import { InteriorFight, defaultDefence } from "./resolver.js";

const { outside: OUTSIDE, floor: FLOOR, door: DOOR } = CELL_KIND;

function hashOf(plan: FloorPlan): number {
  let hash = 0x811c9dc5;
  const feed = (v: number) => { hash ^= v & 0xff; hash = Math.imul(hash, 0x01000193) >>> 0; };
  for (const s of plan.storeys) { s.cells.forEach(feed); s.roomOf.forEach(feed); }
  return hash;
}

describe("a tunnel's plan (decision 137, step 2)", () => {
  const plan = generateTunnelPlan(PROTOTYPE_TUNNEL, 7);
  const storey = plan.storeys[0]!;

  it("is one storey of floor in rock, a portal door with the surface beyond it at each portal", () => {
    expect(plan.storeys).toHaveLength(1);
    expect(plan.stairwell).toBeNull();
    expect(plan.outsideDoors).toHaveLength(2);
    for (const d of plan.outsideDoors) {
      expect(storey.cells[d]).toBe(DOOR);
      const around = [d - 1, d + 1, d - plan.width, d + plan.width].map((j) => storey.cells[j]);
      expect(around.filter((k) => k === OUTSIDE)).toHaveLength(1);
    }
    expect(plan.underground!.portals.map((p) => [p.id, p.knownToEnemy])).toEqual([["west", false], ["east", true]]);
    expect(storey.cutOff).toEqual([]);
  });

  it("is cut into segments at its junctions, turns and chambers", () => {
    const u = plan.underground!;
    expect(u.junctions).toHaveLength(2);
    expect(u.chambers).toHaveLength(3);
    expect(u.turns.length).toBeGreaterThanOrEqual(6);
    expect(storey.rooms.length).toBeGreaterThan(15);
    // Every room but a chamber is passage: none is anywhere near a whole network.
    const floor = storey.cells.reduce((t, k) => t + (k === FLOOR ? 1 : 0), 0);
    for (const r of storey.rooms) expect(r.cells).toBeLessThan(floor / 4);
  });

  it("is the same bits for the same game, whatever else was drawn first (golden)", () => {
    expect(hashOf(generateTunnelPlan(PROTOTYPE_TUNNEL, 7))).toBe(hashOf(plan));
    expect({ hash: hashOf(plan), width: plan.width, height: plan.height, origin: plan.origin, doors: plan.outsideDoors }).toMatchInlineSnapshot(`
      {
        "doors": [
          803,
          11210,
        ],
        "hash": 3027104534,
        "height": 117,
        "origin": {
          "x": -1.5,
          "y": 8.5,
        },
        "width": 267,
      }
    `);
  });

  it("draws what the spec leaves out from the tunnel's own stream: a width, a wandering leg's turns", () => {
    const wander: Tunnel = { ...PROTOTYPE_TUNNEL, legs: PROTOTYPE_TUNNEL.legs.map((l, k) => (k === 2 ? { ...l, points: [l.points[0]!, l.points[2]!], wander: true } : l)) };
    const a = generateTunnelPlan(wander, 7), b = generateTunnelPlan(wander, 7), c = generateTunnelPlan(wander, 8);
    expect(hashOf(a)).toBe(hashOf(b));
    expect(hashOf(a)).not.toBe(hashOf(c));
  });

  it("builds a narrow passage slanted at any angle, and a wandering network at any seed (review of d9ef0fc)", () => {
    for (const deg of [10, 20, 30, 40, 45, 50, 60, 80]) {
      // A 20 m leg at the angle, by a slope in plain numbers: tan of 10° … 80°, rounded.
      const slope = { 10: 0.18, 20: 0.36, 30: 0.58, 40: 0.84, 45: 1, 50: 1.19, 60: 1.73, 80: 5.67 }[deg]!;
      const dx = 20 / Math.sqrt(1 + slope * slope), end = { x: 40 + Math.round(dx * 10) / 10, y: 10 + Math.round(dx * slope * 10) / 10 };
      const slanted: Tunnel = {
        id: `s${deg}`, side: "RED",
        legs: [
          { points: [{ x: 0, y: 10 }, { x: 20, y: 10 }, { x: 40, y: 10 }], mobility: "restricted" },
          { points: [{ x: 40, y: 10 }, end], mobility: "restricted" },
        ],
        chambers: [{ at: end, widthM: 4, depthM: 4 }],
        portals: [{ id: "w", at: { x: 0, y: 10 } }],
      };
      for (const seed of [1, 2, 3]) expect(() => generateTunnelPlan(slanted, seed), `${deg}° seed ${seed}`).not.toThrow();
    }
    // Drawn end to end, so the chamber at a turn of the last leg is off every passage: left out.
    const wandering: Tunnel = { ...PROTOTYPE_TUNNEL, chambers: PROTOTYPE_TUNNEL.chambers!.slice(0, 2), legs: PROTOTYPE_TUNNEL.legs.map((l) => ({ ...l, points: [l.points[0]!, l.points[l.points.length - 1]!], wander: true })) };
    for (const mobility of ["restricted", "semiRestricted"] as const) {
      const t: Tunnel = { ...wandering, legs: wandering.legs.map((l) => ({ ...l, mobility, widthM: undefined })) };
      for (let seed = 1; seed <= 100; seed++) {
        const plan = generateTunnelPlan(t, seed);
        // Every door between two segments has them straight across it, as the resolver reads a door.
        const s = plan.storeys[0]!, w = plan.width;
        let ways = 0;
        s.cells.forEach((k, i) => {
          if (k !== DOOR) return;
          const pairs = [[s.roomOf[i - 1], s.roomOf[i + 1]], [s.roomOf[i - w], s.roomOf[i + w]]];
          if (pairs.some(([a, b]) => a! >= 0 && b! >= 0 && a !== b)) ways++;
        });
        expect(ways, `${mobility} seed ${seed}`).toBeGreaterThanOrEqual(s.rooms.length - 1);
      }
    }
  });

  it("refuses a space no portal reaches, and a portal off a leg's end", () => {
    const astray: Tunnel = { ...PROTOTYPE_TUNNEL, chambers: [...PROTOTYPE_TUNNEL.chambers!, { at: { x: 100, y: 5 }, widthM: 3, depthM: 3 }] };
    expect(() => generateTunnelPlan(astray, 7)).toThrow(/no portal reaches/);
    const midway: Tunnel = { ...PROTOTYPE_TUNNEL, portals: [{ id: "x", at: { x: 30, y: 10 } }] };
    expect(() => generateTunnelPlan(midway, 7)).toThrow(/not at the end of a leg/);
  });

  it("is fought by the fight inside as it is, to the end", () => {
    const rng = new Rng(9001);
    const defence = defaultDefence(plan, ["d1", "d2", "d3", "d4"], rng);
    const fight = new InteriorFight({ plan, attack: { entry: "door", grenades: true, teams: [["a1", "a2", "a3", "a4"], ["a5", "a6", "a7", "a8"]] }, defence }, rng);
    while (!fight.finished) fight.tick();
    expect(["cleared", "repulsed"]).toContain(fight.result().outcome);
  });
});
