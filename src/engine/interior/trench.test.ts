import { describe, expect, it } from "vitest";
import { Game } from "../game.js";
import { makeInfantry } from "../units.js";
import { coverFromObjects, trenchAt, type Trench } from "../terrain.js";
import { CELL_KIND } from "./floorPlan.js";
import { GOES_INSIDE, INTERIOR_REFUSAL, trenchPlace, type InteriorReport } from "./coupling.js";
import { generateTrenchPlan, openTrench } from "./tunnel.js";
import { InteriorFight, defaultDefence } from "./resolver.js";
import { Rng } from "../rng.js";

/**
 * Trenches (decision 137, question 14 (c)): the map until a force assaults
 * into one, then its own grid, as a house is; fought by Enter a Trench to
 * Secure a Foothold (ATP 3-21.71 (2024), app. C).
 */

/** A zigzag fire trench, a corner every ten metres, and a leg running north from its middle. */
const TR: Trench = {
  id: "tr",
  side: "RED",
  legs: [
    { points: [{ x: 0, y: 0 }, { x: 10, y: 6 }, { x: 20, y: 0 }, { x: 30, y: 6 }, { x: 40, y: 0 }] },
    { points: [{ x: 20, y: 0 }, { x: 20, y: -15 }] },
  ],
};

function battle(seed = 1, opts: { blue?: { x: number; y: number }; second?: boolean; outside?: boolean; noJoining?: boolean } = {}): Game {
  const g = new Game({ seed, enforceC2: false, terrain: { objects: [], trenches: [TR] }, ...(opts.noJoining ? { joinFights: false } : {}) });
  g.addUnit(makeInfantry("R-1", "RED", "squad", { x: 15, y: 3 }, 4));
  if (opts.outside) g.addUnit(makeInfantry("R-2", "RED", "squad", { x: 15, y: -30 }, 4));
  g.addUnit(makeInfantry("B-1", "BLUE", "squad", opts.blue ?? { x: 15, y: 14 }, 8));
  if (opts.second) g.addUnit(makeInfantry("B-2", "BLUE", "squad", { x: 25, y: 14 }, 8));
  g.beginTurn();
  g.advanceToPhase("combat");
  return g;
}

/** Plays turns to the fight's end, or `turns` of them; every report the trench's fight gave. */
function playOut(g: Game, turns = 120): InteriorReport[] {
  const out: InteriorReport[] = [];
  for (let t = 0; t < turns; t++) {
    const rep = g.advanceToPhase("initiative").interior.filter((r) => r.buildingId === trenchPlace("tr"));
    out.push(...rep);
    if (rep.some((r) => r.outcome)) break;
    g.advanceToPhase("combat");
  }
  return out;
}

describe("a trench's plan (decision 137, question 14 (c))", () => {
  it("is one storey open to the sky, its segments cut at the corners and the junction, with no way in until an assault opens one", () => {
    const plan = generateTrenchPlan(TR);
    expect(plan.trench!.side).toBe("RED");
    // Three corners, the leg leaving at the middle one, each its short piece.
    expect(plan.trench!.corners).toHaveLength(3);
    expect(plan.underground).toBeUndefined();
    expect(plan.storeys).toHaveLength(1);
    expect(plan.outsideDoors).toEqual([]);
    // Five runs and a leg: a segment each at least, so more rooms than the one a straight ditch would be.
    expect(plan.storeys[0]!.rooms.length).toBeGreaterThanOrEqual(6);
    expect(() => generateTrenchPlan({ id: "x", side: "RED", legs: [] })).toThrow();
  });

  it("opens over the side the assault comes from, and is gone in by the same opening again", () => {
    const south = generateTrenchPlan(TR);
    const door = openTrench(south, { x: 15, y: 3 }, { x: 15, y: 14 });
    const s = south.storeys[0]!;
    expect(s.cells[door]).toBe(CELL_KIND.door);
    expect(south.outsideDoors).toEqual([door]);
    const w = south.width;
    const outside = [door - 1, door + 1, door - w, door + w].filter((j) => s.cells[j] === CELL_KIND.outside);
    expect(outside).toHaveLength(1);
    expect(openTrench(south, { x: 15, y: 3 }, { x: 15, y: 14 })).toBe(door);
    expect(south.outsideDoors).toEqual([door]);
    // From the north, the other side is opened.
    const north = generateTrenchPlan(TR);
    const other = openTrench(north, { x: 15, y: 3 }, { x: 15, y: -10 });
    const nOut = [other - 1, other + 1, other - w, other + w].find((j) => north.storeys[0]!.cells[j] === CELL_KIND.outside)!;
    // Rows grow southward with y on this plan if the south opening's outside row is below its door's: the two sides differ.
    expect(Math.sign(nOut - other)).toBe(-Math.sign(outside[0]! - door));
  });
});

describe("Enter a Trench in the fight (decision 137, question 14 (c))", () => {
  it("opens onto a run, not a corner's short piece, and sends the first two down it both ways to its ends", () => {
    // A straight run between two corners, gone into over its side from the south at its middle.
    const run: Trench = { id: "run", side: "RED", legs: [{ points: [{ x: 0, y: -10 }, { x: 0, y: 0 }, { x: 30, y: 0 }, { x: 30, y: -10 }] }] };
    const plan = generateTrenchPlan(run);
    const door = openTrench(plan, { x: 15, y: 0 }, { x: 15, y: 12 });
    const s = plan.storeys[0]!, w = plan.width;
    const inside = [door - 1, door + 1, door - w, door + w].find((j) => s.roomOf[j]! >= 0)!;
    const room = s.roomOf[inside]!;
    expect(plan.trench!.corners).not.toContain(room);
    // Aimed at a corner, it opens onto the run beside it all the same.
    const zig = generateTrenchPlan(TR);
    const atCorner = openTrench(zig, { x: 20, y: 0 }, { x: 20, y: 12 });
    const zs = zig.storeys[0]!;
    const beside = [atCorner - 1, atCorner + 1, atCorner - zig.width, atCorner + zig.width].find((j) => zs.roomOf[j]! >= 0)!;
    expect(zig.trench!.corners).not.toContain(zs.roomOf[beside]);
    const fight = new InteriorFight({ plan, attack: { entry: "door", grenades: true, teams: [["B1", "B2", "B3", "B4"]], squads: [0], breach: door, blast: false }, defence: defaultDefence(plan, ["R1"], new Rng(1)), attackerSide: "BLUE" }, new Rng(1));
    const points = (fight as unknown as { pointsOfDomination(storey: number, room: number, approach: number): number[] }).pointsOfDomination(0, room, door);
    const x = (i: number) => i % w;
    const runCells = s.roomOf.reduce<number[]>((a, r, i) => (r === room ? [...a, i] : a), []);
    const [lo, hi] = [Math.min(...runCells.map(x)), Math.max(...runCells.map(x))];
    // #1 and #2 at the run's two ends, one each way from the way in.
    expect([x(points[0]!), x(points[1]!)].sort((a, b) => a - b)).toEqual([lo, hi]);
    // #3 and #4 a metre either side of the way in.
    const metre = Math.round(1 / plan.cellM);
    expect([x(points[2]!) - x(door), x(points[3]!) - x(door)].map(Math.abs).every((d) => d >= 1 && d <= metre)).toBe(true);
    expect(Math.sign(x(points[2]!) - x(door))).toBe(-Math.sign(x(points[3]!) - x(door)));
  });
});

describe("the base of fire on the corners (decision 137, question 14; the author, 2027-01-01)", () => {
  it("holds down the defenders in the pieces beside the foothold, at the aim the map's suppression leaves them", () => {
    const pinned = battle();
    pinned.assault("B-1", "R-1", 0);
    pinned.getUnit("R-1").suppression = 50;
    pinned.advanceToPhase("initiative");
    const e = pinned.interior.engagements.find((x) => x.buildingId === trenchPlace("tr"))!;
    const held = e.fight.heldDown!;
    // The two corner pieces at the ends of the run gone into: Enter a Trench, step 5e, "adjacent enemy positions".
    expect(held.rooms.size).toBe(2);
    for (const r of held.rooms) expect(e.fight.plan.trench!.corners).toContain(r);
    expect(held.rooms.has(e.foothold!.room)).toBe(false);
    expect([...held.accuracy.values()]).toEqual(pinned.getUnit("R-1").soldiers!.map(() => 0.5));
    // Not held, nothing held down.
    const free = battle();
    free.assault("B-1", "R-1", 0);
    free.advanceToPhase("initiative");
    expect(free.interior.engagements.find((x) => x.buildingId === trenchPlace("tr"))!.fight.heldDown).toBeUndefined();
  });

  it("lifts from a piece the attack has gone into: the fire shifts as the assault advances (step 5f)", () => {
    // Every piece held down, the defenders' aim to nothing: each hit of theirs is from a piece the attack is in.
    let inOwnPiece = 0, elsewhere = 0, freeElsewhere = 0;
    for (let seed = 1; seed <= 6; seed++) {
      for (const heldDown of [true, false]) {
        const plan = generateTrenchPlan(TR);
        const door = openTrench(plan, { x: 15, y: 3 }, { x: 15, y: 14 });
        const ids = ["R1", "R2", "R3", "R4", "R5", "R6"];
        const fight = new InteriorFight({ plan, attack: { entry: "door", grenades: true, teams: [["B1", "B2", "B3", "B4"], ["B5", "B6", "B7", "B8"]], squads: [0, 1], breach: door, blast: false }, defence: defaultDefence(plan, ids, new Rng(seed)), attackerSide: "BLUE" }, new Rng(seed));
        const roomOf = plan.storeys[0]!.roomOf;
        fight.keepFrames = true;
        for (let t = 0; t < 600 && !fight.finished; t++) {
          fight.heldDown = heldDown ? { rooms: new Set(plan.storeys[0]!.rooms.map((_, r) => r)), accuracy: new Map(ids.map((id) => [id, 0])) } : undefined;
          const before = fight.frame();
          fight.tick();
          const after = fight.frame();
          // Men move first in a second and fire last: where they stood when the shots were chosen, with who was in the fight as it began.
          const wasIn = new Set(before.men.filter((x) => x.state === "in").map((x) => x.id));
          for (const shot of after.shots) {
            const m = after.men.find((x) => x.id === shot.from);
            if (!shot.hit || m?.side !== "RED") continue;
            const attackHere = after.men.some((x) => x.side === "BLUE" && wasIn.has(x.id) && roomOf[x.cell] === roomOf[m.cell]);
            if (!heldDown) freeElsewhere += attackHere ? 0 : 1;
            else if (attackHere) inOwnPiece++;
            else elsewhere++;
          }
        }
      }
    }
    expect(elsewhere).toBe(0);
    expect(freeElsewhere).toBeGreaterThan(0);
    expect(inOwnPiece).toBeGreaterThan(0);
  });
});

describe("a trench on the map (decision 137, question 14)", () => {
  it("is full cover to a force in it, and to none a few metres off it", () => {
    const terrain = { objects: [], trenches: [TR] };
    expect(trenchAt(terrain, { x: 15, y: 3 })?.id).toBe("tr");
    expect(coverFromObjects(terrain, { x: 15, y: 3 })).toBe("full");
    expect(trenchAt(terrain, { x: 15, y: 14 })).toBeUndefined();
    expect(coverFromObjects(terrain, { x: 15, y: 14 })).toBe("none");
    expect(coverFromObjects({ objects: [] }, { x: 15, y: 3 })).toBe("none");
  });
});

describe("who knows a trench (decision 137, question 14; decision 13)", () => {
  it("is its own side's from the start, and the enemy's once it sees a force in it", () => {
    const g = new Game({ seed: 1, enforceC2: false, trackIntel: true, terrain: { objects: [], trenches: [TR] } });
    g.addUnit(makeInfantry("R-1", "RED", "squad", { x: 15, y: 3 }, 4));
    g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: 15, y: 200 }, 8));
    g.beginTurn();
    expect(g.trenchesKnownTo("RED").map((t) => t.id)).toEqual(["tr"]);
    expect(g.trenchesKnownTo("BLUE")).toEqual([]);
    expect(g.knownTrenches()).toEqual({ RED: [], BLUE: [] });
    // Walking up to it, BLUE comes to see the squad in it.
    for (let t = 0; t < 12 && g.trenchesKnownTo("BLUE").length === 0; t++) {
      g.advanceToPhase("movement");
      const y = g.getUnit("B-1").position.y;
      if (y > 20) g.moveUnit("B-1", { x: 15, y: Math.max(20, y - 45) });
      g.advanceToPhase("initiative");
    }
    expect(g.trenchesKnownTo("BLUE").map((t) => t.id)).toEqual(["tr"]);
    expect(g.knownTrenches().BLUE).toEqual(["tr"]);
  });

  it("is known to a side that assaults into it", () => {
    // Intel kept and never a look: BLUE goes in on a force it was told of.
    const g = new Game({ seed: 1, enforceC2: false, trackIntel: true, terrain: { objects: [], trenches: [TR] } });
    g.addUnit(makeInfantry("R-1", "RED", "squad", { x: 15, y: 3 }, 4));
    g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: 15, y: 14 }, 8));
    g.beginTurn();
    g.advanceToPhase("combat");
    expect(g.trenchesKnownTo("BLUE")).toEqual([]);
    expect(g.assault("B-1", "R-1", 0).reason).toBe(GOES_INSIDE);
    expect(g.trenchesKnownTo("BLUE").map((t) => t.id)).toEqual(["tr"]);
  });

  it("is known to a side whose force stands in it, empty", () => {
    const g = new Game({ seed: 1, enforceC2: false, trackIntel: true, terrain: { objects: [], trenches: [TR] } });
    g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: 15, y: 40 }, 8));
    g.beginTurn();
    g.advanceToPhase("movement");
    g.moveUnit("B-1", { x: 15, y: 3 });
    expect(g.trenchesKnownTo("BLUE")).toEqual([]);
    g.advanceToPhase("initiative");
    expect(g.trenchesKnownTo("BLUE").map((t) => t.id)).toEqual(["tr"]);
  });

  it("is every trench, where no picture of the enemy is kept and every force is shown", () => {
    const g = battle();
    expect(g.trackIntel).toBe(false);
    expect(g.trenchesKnownTo("BLUE").map((t) => t.id)).toEqual(["tr"]);
  });
});

describe("an assault into a trench (decision 137, question 14 (c))", () => {
  it("goes in over the side nearest the attacker, and is refused from beyond the assault's reach", () => {
    const g = battle();
    const r = g.assault("B-1", "R-1", 0);
    expect(r.reason).toBe(GOES_INSIDE);
    expect(r.trench).toBe(true);
    const far = battle(1, { blue: { x: 15, y: 40 } });
    expect(far.assault("B-1", "R-1", 0).reason).toBe("out of range");
  });

  it("is an assault on the map where there is no trench", () => {
    const g = new Game({ seed: 1, enforceC2: false, terrain: { objects: [] } });
    g.addUnit(makeInfantry("R-1", "RED", "squad", { x: 15, y: 3 }, 4));
    g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: 15, y: 14 }, 8));
    g.beginTurn();
    g.advanceToPhase("combat");
    expect(g.assault("B-1", "R-1", 0).reason).not.toBe(GOES_INSIDE);
  });

  it("fights the men in the trench, not a force outside it, on the trench's grid, the attacker at its opening", () => {
    const g = battle(1, { outside: true });
    g.assault("B-1", "R-1", 0);
    g.advanceToPhase("initiative");
    const e = g.interior.engagements.find((x) => x.buildingId === trenchPlace("tr"))!;
    expect(e.attackerUnits).toEqual(["B-1"]);
    expect(e.defenderUnits).toEqual(["R-1"]);
    expect(e.fight.plan.trench).toBeDefined();
    // The way in on the side the attack came from, a few metres off the line.
    expect(e.way!.y).toBeGreaterThan(3);
    expect(e.foothold).toBeDefined();
  });

  it("reports where it went in, on the turn it began only: a fight can end in that turn", () => {
    const g = battle(1);
    g.assault("B-1", "R-1", 0);
    const first = g.advanceToPhase("initiative").interior.find((r) => r.buildingId === trenchPlace("tr"))!;
    const e = g.interior.engagements.find((x) => x.buildingId === trenchPlace("tr"));
    expect(first.entryAt).toBeDefined();
    if (e) expect(first.entryAt).toEqual(e.way);
    expect(first.entryAt!.y).toBeGreaterThan(3);
    g.advanceToPhase("combat");
    const next = g.advanceToPhase("initiative").interior.find((r) => r.buildingId === trenchPlace("tr"));
    if (next) expect(next.entryAt).toBeUndefined();
  });

  it("clears the trench against a squad half its size, on most seeds", () => {
    let cleared = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const g = battle(seed);
      g.assault("B-1", "R-1", 0);
      if (playOut(g).some((r) => r.outcome === "cleared")) cleared++;
    }
    expect(cleared).toBeGreaterThanOrEqual(6);
  });

  it("reports the foothold once, on the turn the segment gone into is cleared", () => {
    let held = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const g = battle(seed);
      g.assault("B-1", "R-1", 0);
      const reports = playOut(g);
      const footholds = reports.filter((r) => r.foothold);
      expect(footholds.length).toBeLessThanOrEqual(1);
      if (reports.some((r) => r.outcome === "cleared")) expect(footholds).toHaveLength(1);
      held += footholds.length;
    }
    expect(held).toBeGreaterThan(0);
  });

  it("is joined by a second squad by the same opening (decision 99)", () => {
    const g = battle(1, { second: true });
    g.assault("B-1", "R-1", 0);
    g.advanceToPhase("initiative");
    g.advanceToPhase("combat");
    const e = g.interior.engagements.find((x) => x.buildingId === trenchPlace("tr"))!;
    if (e.fight.finished) return; // nothing left to join
    const way = { ...e.way! };
    expect(g.assault("B-2", "R-1", 0).reason).toBe(GOES_INSIDE);
    const rep = g.advanceToPhase("initiative").interior.find((r) => r.buildingId === trenchPlace("tr"))!;
    expect(rep.joined).toEqual(["B-2"]);
    expect(e.attackerUnits).toContain("B-2");
    expect(g.getUnit("B-2").position).toEqual(way);
  });

  it("refuses a second squad where fights are not joined (decision 99 off)", () => {
    const g = battle(1, { second: true, noJoining: true });
    g.assault("B-1", "R-1", 0);
    g.advanceToPhase("initiative");
    g.advanceToPhase("combat");
    if (g.interior.engagements.find((x) => x.buildingId === trenchPlace("tr"))!.fight.finished) return;
    expect(g.assault("B-2", "R-1", 0).reason).toBe(INTERIOR_REFUSAL.fightingInTrench);
    // A force in the fight may not act outside it, in a trench's words.
    expect(g.assault("B-1", "R-1", 0).reason).toBe(INTERIOR_REFUSAL.fightingInTrench);
  });

  it("takes in every force in the trench, wherever along it", () => {
    const g = battle(1);
    g.addUnit(makeInfantry("R-3", "RED", "squad", { x: 35, y: 3 }, 4));
    g.assault("B-1", "R-1", 0);
    g.advanceToPhase("initiative");
    const e = g.interior.engagements.find((x) => x.buildingId === trenchPlace("tr"))!;
    expect(e.defenderUnits).toEqual(["R-1", "R-3"]);
  });

  it("sends a defender that breaks back along the trench, to its end farthest from the attack", () => {
    const g = battle(1);
    g.assault("B-1", "R-1", 0);
    g.advanceToPhase("initiative");
    g.advanceToPhase("combat");
    const e = g.interior.engagements.find((x) => x.buildingId === trenchPlace("tr"))!;
    if (e.fight.finished) return;
    g.getUnit("R-1").routing = true;
    g.advanceToPhase("initiative");
    expect(e.defenderUnits).not.toContain("R-1");
    // The way in is south of (15, 3): of the trench's ends, (40, 0) is farthest from it.
    expect(g.getUnit("R-1").position).toEqual({ x: 40, y: 0 });
  });

  it("sends him no farther than a run takes him in a turn, on a long trench", () => {
    const long: Trench = { id: "tr", side: "RED", legs: [{ points: [{ x: 0, y: 0 }, { x: 10, y: 6 }, { x: 20, y: 0 }, { x: 300, y: 0 }] }] };
    const g = new Game({ seed: 1, enforceC2: false, terrain: { objects: [], trenches: [long] } });
    g.addUnit(makeInfantry("R-1", "RED", "squad", { x: 10, y: 4 }, 4));
    g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: 10, y: 16 }, 8));
    g.beginTurn();
    g.advanceToPhase("combat");
    expect(g.assault("B-1", "R-1", 0).reason).toBe(GOES_INSIDE);
    g.advanceToPhase("initiative");
    g.advanceToPhase("combat");
    const e = g.interior.engagements.find((x) => x.buildingId === trenchPlace("tr"))!;
    if (e.fight.finished) return;
    const before = { ...g.getUnit("R-1").position };
    g.getUnit("R-1").routing = true;
    g.advanceToPhase("initiative");
    const after = g.getUnit("R-1").position;
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThanOrEqual(101);
    expect(after.x).toBeGreaterThan(before.x + 50); // toward the far end, at (300, 0)
    expect(trenchAt(g.terrain, after)?.id).toBe("tr");
  });

  it("shows the men in it from above, at the trench's eye height", () => {
    const g = battle();
    g.assault("B-1", "R-1", 0);
    g.advanceToPhase("initiative");
    const e = g.interior.engagements.find((x) => x.buildingId === trenchPlace("tr"))!;
    if (e.fight.finished) return;
    const shown = g.interior.shown(g, "R-1") ?? [];
    const inIt = e.fight.soldiers.filter((m) => m.side === "RED" && !m.out && !m.withdrew);
    expect(shown.length).toBeGreaterThanOrEqual(inIt.length);
    expect(shown.length).toBeGreaterThan(0);
    for (const m of shown) expect(m.height).toBeLessThan(1);
  });

  it("replays to the same game", async () => {
    const { replayGame, stateDigest } = await import("../index.js");
    const g = battle(3, { second: true });
    g.assault("B-1", "R-1", 0);
    playOut(g, 6);
    expect(stateDigest(replayGame(g.toRecording()))).toBe(stateDigest(g));
  });
});
