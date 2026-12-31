import { describe, expect, it } from "vitest";
import type { Tunnel } from "../terrain.js";
import { PROTOTYPE_TUNNEL } from "./testTunnels.js";
import { Rng } from "../rng.js";
import { CELL_KIND, type FloorPlan } from "./floorPlan.js";
import { generateTunnelPlan } from "./tunnel.js";
import { InteriorFight, defaultDefence } from "./resolver.js";
import { CLOSE_QUARTERS } from "../data/interior.js";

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

describe("the passage drill (decision 137, step 3)", () => {
  const plan = generateTunnelPlan(PROTOTYPE_TUNNEL, 7);
  const u = plan.underground!;
  const teams = (n: number) => Array.from({ length: Math.ceil(n / 4) }, (_, t) => Array.from({ length: Math.min(4, n - t * 4) }, (_, k) => `a${t * 4 + k + 1}`));
  type Inside = { teams: { side: string; phase: string }[]; halt(room: number, area: number): number; pointsOfDomination(storey: number, room: number, approach: number): number[] };

  it("puts the defence at the turns, the junctions and the chambers first (ATP 3-21.51, para 2-27)", () => {
    const ground = new Set([...u.turns, ...u.junctions, ...u.chambers]);
    for (let seed = 1; seed <= 10; seed++) {
      const posts = defaultDefence(plan, ["d1", "d2", "d3", "d4"], new Rng(seed));
      for (const p of posts) expect(ground.has(plan.storeys[0]!.roomOf[p.cell]!)).toBe(true);
    }
  });

  it("clears one direction at a time: one team of the whole force going in at once (para 4-133)", () => {
    const rng = new Rng(9002);
    const fight = new InteriorFight({ plan, attack: { entry: "door", grenades: true, teams: teams(12) }, defence: defaultDefence(plan, ["d1", "d2"], rng) }, rng);
    const inside = fight as unknown as Inside;
    let most = 0;
    while (!fight.finished) {
      fight.tick();
      most = Math.max(most, inside.teams.filter((t) => t.side === "BLUE" && ["stack", "enter", "consolidate"].includes(t.phase)).length);
    }
    expect(most).toBe(1);
  });

  it("leaves a control point of two at each junction it clears past, and keeps it (paras 5-19, 4-133)", () => {
    const rng = new Rng(9003);
    const fight = new InteriorFight({ plan, attack: { entry: "door", grenades: true, teams: teams(12) }, defence: defaultDefence(plan, ["d1"], rng) }, rng);
    while (!fight.finished) fight.tick();
    expect(fight.result().outcome).toBe("cleared");
    const roomOf = plan.storeys[0]!.roomOf;
    for (const j of u.junctions) {
      const held = fight.soldiers.filter((m) => m.side === "BLUE" && !m.out && m.post && roomOf[m.post.cell] === j);
      expect(held.length, `junction ${j}`).toBeGreaterThanOrEqual(2);
    }
  });

  it("runs out of men for control points with too small a force, and holds (para 1-30)", () => {
    let over = 0, cleared4 = 0, cleared12 = 0;
    for (let r = 0; r < 10; r++) {
      for (const n of [4, 12]) {
        const rng = new Rng(9100 + r);
        const res = resolve(n, rng);
        if (n === 4) { if (res.overExtended) over++; if (res.outcome === "cleared") cleared4++; }
        else if (res.outcome === "cleared") cleared12++;
      }
    }
    expect(over).toBeGreaterThanOrEqual(8);
    expect(cleared4).toBe(0);
    expect(cleared12).toBeGreaterThanOrEqual(8);
    function resolve(n: number, rng: Rng) {
      const fight = new InteriorFight({ plan, attack: { entry: "door", grenades: true, teams: teams(n) }, defence: defaultDefence(plan, ["d1"], rng) }, rng);
      while (!fight.finished) fight.tick();
      return fight.result();
    }
  });

  it("halts at turns and junctions, searches only chambers, and goes on through plain passage (para 5-26)", () => {
    const rng = new Rng(1);
    const inside = new InteriorFight({ plan, attack: { entry: "door", grenades: true, teams: teams(4) }, defence: [] }, rng) as unknown as Inside;
    const plain = plan.storeys[0]!.rooms.find((r) => !u.turns.includes(r.id) && !u.junctions.includes(r.id) && !u.chambers.includes(r.id))!;
    expect(inside.halt(plain.id, plain.areaM2)).toBe(0);
    expect(inside.halt(u.turns[0]!, 4)).toBeGreaterThan(0);
    expect(inside.halt(u.chambers[0]!, 16)).toBeGreaterThan(inside.halt(u.turns[0]!, 16));
  });

  it("takes a passage in file, the lead at its far end and the #2 at his back (ATTP 3-06.11, para 7-242)", () => {
    const rng = new Rng(1);
    const inside = new InteriorFight({ plan, attack: { entry: "door", grenades: true, teams: teams(4) }, defence: [] }, rng) as unknown as Inside;
    const s = plan.storeys[0]!, w = plan.width;
    const room = s.rooms.filter((r) => !u.turns.includes(r.id) && !u.junctions.includes(r.id) && !u.chambers.includes(r.id)).sort((a, b) => b.cells - a.cells)[0]!.id;
    let door = -1;
    s.cells.forEach((k, i) => { if (door < 0 && k === DOOR && [i - 1, i + 1, i - w, i + w].some((j) => s.roomOf[j] === room)) door = i; });
    const points = inside.pointsOfDomination(0, room, door);
    const dist = (i: number) => Math.abs((i % w) - (door % w)) + Math.abs(Math.floor(i / w) - Math.floor(door / w));
    expect(points.every((p) => s.roomOf[p] === room)).toBe(true);
    expect(dist(points[0]!)).toBeGreaterThan(dist(points[1]!));
    expect(dist(points[1]!)).toBeGreaterThan(dist(points[2]!));
    expect(dist(points[2]!)).toBeGreaterThanOrEqual(dist(points[3]!));
  });
});

describe("masked fire underground (decision 137, step 3)", () => {
  it("lets a file fire only from its front: a man of his own side between masks a man's fire (ATP 3-21.51, paras 5-8, 5-12)", () => {
    // A straight passage 30 m long, a portal at its west end.
    const straight: Tunnel = { id: "s", side: "RED", legs: [{ points: [{ x: 0, y: 5 }, { x: 30, y: 5 }], mobility: "restricted", widthM: 0.5 }], portals: [{ id: "w", at: { x: 0, y: 5 } }] };
    const plan = generateTunnelPlan(straight, 1);
    const row = plan.outsideDoors[0]! - (plan.outsideDoors[0]! % plan.width);
    const at = (xm: number) => row + Math.floor((xm - plan.origin.x) / plan.cellM);
    // Both sides with thermal, so the dark does not decide it (step 4).
    const thermal = { optics: "thermal", lamp: "none" } as const;
    const fight = new InteriorFight({ plan, attack: { entry: "door", grenades: false, teams: [["a1", "a2"]] }, defence: [{ id: "d1", storey: 0, cell: at(25), prepared: false }], kit: { BLUE: thermal, RED: thermal } }, new Rng(1));
    fight.keepFrames = true;
    const [a1, a2] = ["a1", "a2"].map((id) => fight.soldiers.find((m) => m.id === id)!);
    const d1 = fight.soldiers.find((m) => m.id === "d1")!;
    Object.assign(a1!, { cell: at(10), waiting: false });
    Object.assign(a2!, { cell: at(8), waiting: false });
    for (const m of [a1!, a2!, d1]) m.aim = { target: m === d1 ? "a1" : "d1", since: -10 };
    (fight as unknown as { fire(): void }).fire();
    const shots = fight.frame().shots.map((s) => s.from).sort();
    expect(shots).toEqual(["a1", "d1"]);
  });
});

describe("a control point outlives its team (decision 137, step 3, review)", () => {
  it("is not stood down to clear on when the team that left it is put out (ATP 3-21.51, para 4-133)", () => {
    const plan = generateTunnelPlan(PROTOTYPE_TUNNEL, 7);
    const fight = new InteriorFight({ plan, attack: { entry: "door", grenades: false, teams: [["a1", "a2", "a3", "a4"]] }, defence: [] }, new Rng(1));
    const men = ["a1", "a2", "a3", "a4"].map((id) => fight.soldiers.find((m) => m.id === id)!);
    const junction = plan.underground!.junctions[0]!;
    const cell = plan.storeys[0]!.roomOf.findIndex((r) => r === junction);
    // Two at the junction's control point, out of the team; the two clearing on put out.
    const inside = fight as unknown as { teams: { members: typeof men; trail?: typeof men }[]; tick(): void };
    for (const m of men.slice(0, 2)) Object.assign(m, { cell, waiting: false, post: { storey: 0, cell } });
    inside.teams[0]!.members = men.slice(2);
    for (const m of men.slice(2)) Object.assign(m, { out: true, waiting: false });
    fight.tick();
    for (const m of men.slice(0, 2)) expect(m.post).toEqual({ storey: 0, cell });
    expect(inside.teams[0]!.members.some((m) => !m.out)).toBe(false);
  });
});

describe("darkness, blast and traps below (decision 137, step 4)", () => {
  const straight: Tunnel = { id: "s", side: "RED", legs: [{ points: [{ x: 0, y: 5 }, { x: 40, y: 5 }], mobility: "restricted", widthM: 0.5 }], portals: [{ id: "w", at: { x: 0, y: 5 } }] };
  const plan = generateTunnelPlan(straight, 1);
  const row = plan.outsideDoors[0]! - (plan.outsideDoors[0]! % plan.width);
  const at = (xm: number) => row + Math.floor((xm - plan.origin.x) / plan.cellM);
  type Kit = { optics: "thermal" | "nightVision" | "none"; lamp: "white" | "infrared" | "none" };
  type Inside = { fire(): void; blast(storey: number, cell: number, factor: number): number; springTraps(): void };

  /** Who fires first, a man each side 15 m apart, each aiming already: the shots of one second. */
  function firstShots(blue: Kit, red: Kit): string[] {
    const fight = new InteriorFight({ plan, attack: { entry: "door", grenades: false, teams: [["a1"]] }, defence: [{ id: "d1", storey: 0, cell: at(30), prepared: false }], kit: { BLUE: blue, RED: red } }, new Rng(1));
    fight.keepFrames = true;
    const a1 = fight.soldiers.find((m) => m.id === "a1")!, d1 = fight.soldiers.find((m) => m.id === "d1")!;
    Object.assign(a1, { cell: at(15), waiting: false });
    a1.aim = { target: "d1", since: -10 };
    d1.aim = { target: "a1", since: -10 };
    (fight as unknown as Inside).fire();
    return fight.frame().shots.map((s) => s.from).sort();
  }

  it("lets each man see by what he carries: equipment decides who fires first (ATP 3-21.51, paras 1-32, 6-99)", () => {
    const none: Kit = { optics: "none", lamp: "none" };
    expect(firstShots({ optics: "nightVision", lamp: "infrared" }, none)).toEqual(["a1"]);
    expect(firstShots(none, { optics: "thermal", lamp: "none" })).toEqual(["d1"]);
    expect(firstShots({ optics: "nightVision", lamp: "none" }, none)).toEqual([]); // night vision with no source: nothing to see by
    expect(firstShots({ optics: "none", lamp: "white" }, none)).toEqual(["a1", "d1"]); // the white light shows its carrier too
    expect(firstShots(none, none)).toEqual([]);
  });

  /** Every shot misses: who sees whom, not who is hit (a man hit loses his aim). */
  class Miss extends Rng {
    override chance(): boolean {
      return false;
    }
  }

  it("shows a man by his muzzle flash, from the second after he fires and only while he fires (TC 3-21.98, B-720)", () => {
    const none: Kit = { optics: "none", lamp: "none" };
    const fight = new InteriorFight({ plan, attack: { entry: "door", grenades: false, teams: [["a1"]] }, defence: [{ id: "d1", storey: 0, cell: at(30), prepared: false }], kit: { BLUE: { optics: "nightVision", lamp: "infrared" }, RED: none } }, new Miss(1));
    fight.keepFrames = true;
    const a1 = fight.soldiers.find((m) => m.id === "a1")!, d1 = fight.soldiers.find((m) => m.id === "d1")!;
    Object.assign(a1, { cell: at(15), waiting: false });
    a1.aim = { target: "d1", since: -10 };
    d1.aim = { target: "a1", since: -10 };
    const inside = fight as unknown as Inside & { second: number; shotsNow: unknown[] };
    const second = () => {
      inside.shotsNow = [];
      inside.fire();
      const from = fight.frame().shots.map((s) => s.from).sort();
      inside.second += 1;
      return from;
    };
    // 15 m off in the dark, d1 sees nothing, until a1's fire shows where he is: from the next second, not the same
    // one, and then he must still take aim at him.
    expect(second()).toEqual(["a1"]);
    const after = Array.from({ length: CLOSE_QUARTERS.reactionSeconds + 1 }, second);
    expect(after.at(-1)).toEqual(["a1", "d1"]);
    expect(after.slice(0, -1).every((from) => !from.includes("d1"))).toBe(true);
    // A second without firing, and he is in the dark again.
    a1.out = true;
    second();
    a1.out = false;
    a1.aim = undefined;
    a1.cell = at(2); // 28 m off: past his own infrared, so he has nothing to fire at
    expect(second()).toEqual([]);
    // Whichever side fires first, the flash shows from the next second: the order of the men decides nothing.
    expect(firstShots({ optics: "none", lamp: "none" }, { optics: "nightVision", lamp: "infrared" })).toEqual(["d1"]);
  });

  it("shows each side on the screen only the enemy it can see by, and a man by his flash the second after (the 5b review)", () => {
    const none: Kit = { optics: "none", lamp: "none" };
    const fight = (blue: Kit, red: Kit) => {
      const f = new InteriorFight({ plan, attack: { entry: "door", grenades: false, teams: [["a1"]] }, defence: [{ id: "d1", storey: 0, cell: at(30), prepared: false }], kit: { BLUE: blue, RED: red } }, new Miss(1));
      Object.assign(f.soldiers.find((m) => m.id === "a1")!, { cell: at(15), waiting: false });
      return f;
    };
    const seen = (f: InteriorFight) => ({ blue: f.frame().seen.BLUE, red: f.frame().seen.RED });
    // Night vision sees the man in the dark 15 m off; he sees nothing, and his screen shows nothing.
    const dark = fight({ optics: "nightVision", lamp: "infrared" }, none);
    expect(seen(dark)).toEqual({ blue: ["d1"], red: [] });
    // Once a1 fires, his flash shows him on d1's screen for the second after.
    const a1 = dark.soldiers.find((m) => m.id === "a1")!;
    a1.aim = { target: "d1", since: -10 };
    (dark as unknown as Inside & { second: number }).fire();
    (dark as unknown as { second: number }).second += 1;
    expect(seen(dark).red).toEqual(["a1"]);
    // A white light shows its carrier to the other side, at any range.
    expect(seen(fight(none, { optics: "none", lamp: "white" }))).toEqual({ blue: ["d1"], red: ["a1"] });
  });

  it("runs a blast along the passage to both sides, a hit close in and a stun farther (question 9)", () => {
    let blueHit = 0, redHit = 0, farHit = 0, farStunned = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const fight = new InteriorFight({ plan, attack: { entry: "door", grenades: false, teams: [["a1", "a2"]] }, defence: [{ id: "d1", storey: 0, cell: at(22), prepared: false }] }, new Rng(seed));
      const [a1, a2] = ["a1", "a2"].map((id) => fight.soldiers.find((m) => m.id === id)!);
      const d1 = fight.soldiers.find((m) => m.id === "d1")!;
      Object.assign(a1!, { cell: at(18), waiting: false });
      Object.assign(a2!, { cell: at(5), waiting: false });
      (fight as unknown as Inside).blast(0, at(20), 1);
      if (a1!.wound) blueHit++;
      if (d1.wound) redHit++;
      if (a2!.wound) farHit++;
      if (a2!.stunnedUntil > 0) farStunned++;
    }
    expect(blueHit).toBeGreaterThan(10);
    expect(redHit).toBeGreaterThan(10);
    expect(farHit).toBe(0); // 15 m off: past the wounding reach
    expect(farStunned).toBe(60);
  });

  it("throws a grenade below only where it goes off past its wounding reach of the thrower's team (TC 3-23.30)", () => {
    const thrown = (lengthM: number) => {
      const t: Tunnel = { id: "g", side: "RED", legs: [{ points: [{ x: 0, y: 5 }, { x: lengthM, y: 5 }], mobility: "restricted", widthM: 0.5 }], portals: [{ id: "w", at: { x: 0, y: 5 } }] };
      const fight = new InteriorFight({ plan: generateTunnelPlan(t, 1), attack: { entry: "door", grenades: true, teams: [["a1", "a2"]] }, defence: [] }, new Rng(1));
      while (!fight.finished) fight.tick();
      return fight.result().grenadesThrown;
    };
    expect(thrown(30)).toBe(1);
    expect(thrown(5)).toBe(0);
  });

  it("finds a trap only by what a man can see by, and sets one off underfoot when it is not found (question 11)", () => {
    const run = (blue: Kit) => {
      let found = 0, fired = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const fight = new InteriorFight({ plan, attack: { entry: "door", grenades: false, teams: [["a1", "a2", "a3", "a4"]] }, defence: [], kit: { BLUE: blue }, traps: [at(25)] }, new Rng(seed));
        while (!fight.finished) fight.tick();
        const t = fight.result().traps;
        found += t?.found ?? 0;
        fired += t?.fired ?? 0;
      }
      return { found, fired };
    };
    const dark = run({ optics: "thermal", lamp: "none" });
    expect(dark.found).toBe(0); // a charge is cold: thermal does not show it
    expect(dark.fired).toBe(40);
    const lit = run({ optics: "nightVision", lamp: "infrared" });
    expect(lit.found).toBeGreaterThan(20); // four men, 30% each
    expect(lit.found + lit.fired).toBe(40);
  });
});
