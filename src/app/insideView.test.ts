import { describe, it, expect } from "vitest";
import { Game, makeInfantry, GOES_INSIDE, generateTunnelPlan, generateFloorPlan, CELL_KIND, type InteriorFrame, type InteriorReport, type MapObject } from "../engine/index.js";
import { cellKey, cellKnown, closedKey, insideTabs, knownRooms, roomCentre, roomKey, storeyHe, shownGrenades, shownMen, shownShots, trenchTabLabel, tunnelTabLabel, heldPlanView, planViewOn, zoomedPlanView, ownMenCentre, planViewH, TUNNEL_VIEW, knownBox, KNOWN_MARGIN } from "./insideView.js";
import { squareHe } from "./gridSquare.js";

/**
 * What a side is shown of a fight inside (urban design, step 5; decision 13):
 * a tab only for a fight its forces are in; of the house, the defender all of
 * it and the attacker the rooms its men have been in, taken or seen an enemy
 * in; of the men, its own and the enemies its men see now.
 */
const house: MapObject = {
  id: "house",
  kind: "building",
  height: 6,
  footprint: { shape: "polygon", points: [{ x: 100, y: 100 }, { x: 116, y: 100 }, { x: 116, y: 112 }, { x: 100, y: 112 }] },
};

/** B-1 goes into the house R-1 holds. Seed 1 is any fight; seed 2, one where the defender is out of sight a while. */
function fightOn(seed = 1) {
  const g = new Game({ seed, enforceC2: false, terrain: { objects: [house] }, closedTerrain: true });
  g.interior.playback = true;
  g.addUnit(makeInfantry("R-1", "RED", "squad", { x: 108, y: 106 }, 4));
  const door = g.interior.frontDoor(g, house)!;
  const dx = door.x - 108, dy = door.y - 106, d = Math.hypot(dx, dy);
  g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: door.x + (10 * dx) / d, y: door.y + (10 * dy) / d }, 8));
  g.beginTurn();
  g.advanceToPhase("combat");
  expect(g.assault("B-1", "R-1", 0).reason).toBe(GOES_INSIDE);
  const report = g.advanceToPhase("initiative").interior[0]!;
  return { g, report, plan: g.interior.plan(g, house) };
}

describe("the tabs beside the battle map (the author, 2026-10-20)", () => {
  it("open a tab to each side with a force in the fight, naming its own forces only", () => {
    const { g, report } = fightOn();
    const reports = new Map([[report.buildingId, report]]);
    const blue = insideTabs(g.interior.engagements, reports, "BLUE", new Set());
    const red = insideTabs(g.interior.engagements, reports, "RED", new Set());
    expect(blue).toMatchObject([{ buildingId: "house", attackerSide: "BLUE", own: ["B-1"], ended: false }]);
    expect(red).toMatchObject([{ buildingId: "house", attackerSide: "BLUE", own: ["R-1"], ended: false }]);
  });

  it("keep an ended fight's tab until that side closes it", () => {
    const { report } = fightOn();
    const ended: InteriorReport = { ...report, outcome: "cleared" };
    const reports = new Map([[ended.buildingId, ended]]);
    expect(insideTabs([], reports, "BLUE", new Set())).toMatchObject([{ buildingId: "house", ended: true }]);
    // Closed by BLUE: gone for BLUE, and RED's own stays (hotseat).
    const closed = new Set([closedKey("BLUE", "house")]);
    expect(insideTabs([], reports, "BLUE", closed)).toEqual([]);
    expect(insideTabs([], reports, "RED", closed)).toMatchObject([{ buildingId: "house", ended: true }]);
  });

  it("give no ended tab to a side whose men had all left before the fight's last minute", () => {
    const { report } = fightOn();
    // Withdrawn before the minute began: still on the fight's roll, but not in it.
    const gone: InteriorReport = {
      ...report,
      outcome: "cleared",
      attackerUnits: [],
      frames: report.frames!.map((f) => ({ ...f, men: f.men.map((m) => (m.side === "BLUE" ? { ...m, state: "withdrew" as const } : m)) })),
    };
    expect(insideTabs([], new Map([["house", gone]]), "BLUE", new Set())).toEqual([]);
    // Put out in that minute, though: it was in it, and sees how it ended.
    const fell: InteriorReport = { ...gone, frames: report.frames! };
    expect(insideTabs([], new Map([["house", fell]]), "BLUE", new Set())).toMatchObject([{ ended: true }]);
  });
});

describe("what a side knows of the house and sees of the men", () => {
  it("gives the defender every room, and the attacker exactly the rooms its men were in, took, or saw an enemy in", () => {
    const { report, plan } = fightOn();
    const all = plan.storeys.reduce((n, s) => n + s.rooms.length, 0);
    expect(knownRooms(plan, report.frames!, "RED", "BLUE").size).toBe(all);
    const blue = knownRooms(plan, report.frames!, "BLUE", "BLUE");
    expect(blue.size).toBeLessThan(all);
    const expected = new Set<string>();
    for (const f of report.frames!) {
      const seen = new Set(f.seen.BLUE);
      for (const m of f.men) {
        const room = plan.storeys[m.storey]!.roomOf[m.cell]!;
        if (m.state === "in" && (m.side === "BLUE" || seen.has(m.id))) expected.add(room >= 0 ? roomKey(m.storey, room) : cellKey(m.storey, m.cell));
      }
      f.cleared.forEach((rooms, s) => rooms.forEach((r) => expected.add(roomKey(s, r))));
    }
    // No more than those: a room leaked would be in `blue` and not here.
    expect([...blue].sort()).toEqual([...expected].sort());
    // What it knew before stays known.
    expect(knownRooms(plan, [], "BLUE", "BLUE", new Set(["1:99"])).has("1:99")).toBe(true);
  });

  it("counts a basement's rooms by its place in the plan, first, and names it the basement (decision 137, question 16)", () => {
    const plan = generateFloorPlan(house, 1, { basement: { tunnelId: "t1", portalId: "p", side: "RED", at: { x: 108, y: 106 } } });
    expect(plan.storeys[0]!.level).toBe(-1);
    const known = knownRooms(plan, [], "RED", "BLUE");
    expect(known.size).toBe(plan.storeys.reduce((n, s) => n + s.rooms.length, 0));
    for (const r of plan.storeys[0]!.rooms) expect(known.has(roomKey(0, r.id))).toBe(true);
    expect(cellKnown(plan, 0, plan.basement!.portal, known)).toBe(true);
    expect([storeyHe(-1), storeyHe(0), storeyHe(1)]).toEqual(["מרתף", "קומת קרקע", "קומה 1"]);
  });

  it("does not give the attacker a room cut off from the rest, though the fight counts it cleared", () => {
    const { report, plan } = fightOn();
    // No generated plan has had one (the review, 2026-12-25): mark a room the attacker never reached as cut off.
    const blue = knownRooms(plan, report.frames!, "BLUE", "BLUE");
    const room = plan.storeys[0]!.rooms.find((r) => !blue.has(roomKey(0, r.id)))!;
    const cut = { ...plan, storeys: plan.storeys.map((s, k) => (k === 0 ? { ...s, cutOff: [room.id] } : s)) };
    const frames = report.frames!.map((f) => ({ ...f, cleared: f.cleared.map((c, k) => (k === 0 ? [...c, room.id] : c)) }));
    expect(knownRooms(cut, frames, "BLUE", "BLUE").has(roomKey(0, room.id))).toBe(false);
    // Uncut, the same frames would tell it.
    expect(knownRooms(plan, frames, "BLUE", "BLUE").has(roomKey(0, room.id))).toBe(true);
  });

  it("draws a doorway an enemy is seen standing in, and not the rooms either side of it", () => {
    const { plan } = fightOn();
    const s = plan.storeys[0]!;
    // An inner door: a door cell with a room on two sides, neither on the shell.
    const door = [...s.cells.keys()].find((i) => s.cells[i] === 4 && !plan.outsideDoors.includes(i))!;
    expect(door).toBeDefined();
    const frame: InteriorFrame = {
      second: 0,
      men: [{ id: "r", side: "RED", storey: 0, cell: door, state: "in", stunned: false, broken: false }],
      cleared: [],
      shots: [],
      grenades: [],
      seen: { BLUE: ["r"], RED: [] },
    };
    const known = knownRooms(plan, [frame], "BLUE", "BLUE");
    expect([...known]).toEqual([cellKey(0, door)]);
    expect(cellKnown(plan, 0, door, known)).toBe(true);
    expect(cellKnown(plan, 0, door, new Set())).toBe(false);
  });

  it("draws the house's shell for the attacker, and no floor of a room it does not know", () => {
    const { plan } = fightOn();
    const s = plan.storeys[0]!;
    const door = plan.outsideDoors[0]!;
    expect(cellKnown(plan, 0, door, new Set())).toBe(true);
    const floor = s.roomOf.findIndex((r) => r >= 0);
    expect(cellKnown(plan, 0, floor, new Set())).toBe(false);
    expect(cellKnown(plan, 0, floor, new Set([roomKey(0, s.roomOf[floor]!)]))).toBe(true);
  });

  it("shows a side its own men and the enemies its men see, and no other", () => {
    const { report } = fightOn(2);
    let hidden = 0;
    for (const f of report.frames!) {
      const shown = shownMen(f, "BLUE");
      for (const m of shown) expect(m.side === "BLUE" || f.seen.BLUE.includes(m.id)).toBe(true);
      expect(shown.filter((m) => m.side === "BLUE")).toHaveLength(f.men.filter((m) => m.side === "BLUE").length);
      hidden += f.men.filter((m) => m.side === "RED" && !f.seen.BLUE.includes(m.id)).length;
    }
    // The defender is not all in sight all the minute: the fog has something to hide.
    expect(hidden).toBeGreaterThan(0);
  });

  it("shows a side its own fire and fire at it, and whether a shot struck only of fire at its own men", () => {
    // Seed 1: both sides fire in its first minute.
    const { report } = fightOn(1);
    let out = 0, inbound = 0;
    for (const f of report.frames!) {
      const side = new Map(f.men.map((m) => [m.id, m.side]));
      for (const s of shownShots(f, "BLUE")) {
        expect(side.get(s.from) === "BLUE" || side.get(s.at) === "BLUE").toBe(true);
        // Of its fire at the enemy, hit by hit, it would count what the log bands (casualtyReport).
        expect(s.hit !== undefined).toBe(side.get(s.at) === "BLUE");
        if (side.get(s.at) === "BLUE") inbound++;
        else out++;
      }
    }
    expect(out).toBeGreaterThan(0);
    expect(inbound).toBeGreaterThan(0);
  });
});

describe("the house's walls as drawn", () => {
  it("draws a wall's corner between two known rooms, and the whole house to the defender", () => {
    // A bigger house than the fight's, with rooms enough for walls to cross.
    const big: MapObject = { ...house, id: "big", footprint: { shape: "polygon", points: [{ x: 0, y: 0 }, { x: 24, y: 0 }, { x: 24, y: 18 }, { x: 0, y: 18 }] } };
    const g = new Game({ seed: 7, terrain: { objects: [big] }, closedTerrain: true });
    const plan = g.interior.plan(g, big);
    const s = plan.storeys[0]!, w = plan.width;
    // A wall cell whose four sides are all wall or edge: a junction, reached only on the diagonal.
    const corner = [...s.cells.keys()].find((i) => {
      if (s.cells[i] !== 2 || s.roomOf[i] !== -1) return false;
      const x = i % w, y = Math.floor(i / w);
      if (x === 0 || y === 0 || x === w - 1 || y === plan.height - 1) return false;
      return [i - 1, i + 1, i - w, i + w].every((j) => s.cells[j] === 2) && [i - w - 1, i - w + 1, i + w - 1, i + w + 1].some((j) => s.roomOf[j]! >= 0);
    });
    expect(corner).toBeDefined();
    const diag = [corner! - w - 1, corner! - w + 1, corner! + w - 1, corner! + w + 1].find((j) => s.roomOf[j]! >= 0)!;
    expect(cellKnown(plan, 0, corner!, new Set([roomKey(0, s.roomOf[diag]!)]))).toBe(true);
    expect(cellKnown(plan, 0, corner!, new Set(), true)).toBe(true);
  });
});

describe("the grenades as drawn", () => {
  it("draws every grenade the reader's men throw, and the enemy's only into a room it knows", () => {
    const { report, plan } = fightOn();
    let mine = 0, drawn = 0, blind = 0;
    for (const [k, f] of report.frames!.entries()) {
      const known = knownRooms(plan, report.frames!.slice(0, k + 1), "BLUE", "BLUE");
      const side = new Map(f.men.map((m) => [m.id, m.side]));
      const shown = shownGrenades(plan, f, "BLUE", known);
      const own = f.grenades.filter((g) => side.get(g.by) === "BLUE").length;
      const theirsKnown = f.grenades.filter((g) => side.get(g.by) !== "BLUE" && known.has(roomKey(g.storey, g.room))).length;
      expect(shown).toHaveLength(own + theirsKnown);
      // One of its own into a room it does not know is drawn at the thrower, not at the room's middle: the shape is not told.
      const man = new Map(f.men.map((m) => [m.id, m]));
      for (const g of f.grenades.filter((g) => side.get(g.by) === "BLUE" && !known.has(roomKey(g.storey, g.room)))) {
        const t = man.get(g.by)!;
        expect(shown).toContainEqual({ storey: t.storey, x: (t.cell % plan.width) + 0.5, y: Math.floor(t.cell / plan.width) + 0.5 });
        const c = roomCentre(plan, g.storey, g.room);
        if (c) expect(shown).not.toContainEqual({ storey: g.storey, ...c });
        blind++;
      }
      mine += own;
      drawn += shown.length;
    }
    expect(mine).toBeGreaterThan(0);
    expect(drawn).toBeGreaterThanOrEqual(mine);
    expect(blind).toBeGreaterThan(0);
  });
});

describe("a tunnel fight's tab label (decision 137)", () => {
  const tab = { buildingId: "tunnel:t1", attackerSide: "BLUE" as const, own: ["B-1"], ended: true };
  it("names the portal the attack went down, kept after the fight ends", () => {
    const way = { x: 130, y: 29 };
    expect(tunnelTabLabel(tab, undefined, way)).toBe(`מנהרה ב${squareHe(way)} · הסתיים`);
    expect(tunnelTabLabel({ ...tab, ended: false }, way, undefined)).toBe(`מנהרה ב${squareHe(way)}`);
  });
  it("names no square at all without that portal, rather than another the reader may not know", () => {
    expect(tunnelTabLabel(tab, undefined, undefined)).toBe("מנהרה · הסתיים");
  });
  it("names the fight a buried bunker's where it was gone into by one (the author, 2026-12-31)", () => {
    const way = { x: 300, y: 560 };
    expect(tunnelTabLabel(tab, way, undefined, true)).toBe(`בונקר קבור ב${squareHe(way)} · הסתיים`);
  });
});

describe("a trench fight's tab label (decision 137, question 14 (c))", () => {
  const tab = { buildingId: "trench:west", attackerSide: "BLUE" as const, own: ["B-1"], ended: false };
  it("names the square the assault went in at, and the segments cleared", () => {
    const way = { x: 465, y: 520 };
    expect(trenchTabLabel(tab, way, undefined)).toBe(`תעלה ב${squareHe(way)}`);
    expect(trenchTabLabel({ ...tab, ended: true, report: { roomsCleared: 3, rooms: 7 } as never }, undefined, way)).toBe(`תעלה ב${squareHe(way)} · 3/7 · הסתיים`);
    expect(trenchTabLabel(tab, undefined, undefined)).toBe("תעלה");
  });
});

describe("a tunnel's window on its plan (decision 137, question 16 (b))", () => {
  const W = 600, H = 80; // a long, thin plan: 300 m by 40 m at half-metre cells
  const B = { x: 0, y: 0, w: W, h: H };

  it("opens 60 m across on a point, its shape the screen's, held on the plan", () => {
    const v = planViewOn({ x: 300, y: 40 }, B);
    expect(v.w).toBe(TUNNEL_VIEW.openW);
    expect(v.x + v.w / 2).toBe(300);
    expect(planViewH(v)).toBeCloseTo(TUNNEL_VIEW.openW / TUNNEL_VIEW.aspect, 9);
    // At the end of the tunnel it stops at the edge, not past it.
    expect(planViewOn({ x: 595, y: 40 }, B).x).toBe(W - TUNNEL_VIEW.openW);
  });

  it("zooms about a point that stays put, no closer than 10 m nor wider than the whole", () => {
    const v = planViewOn({ x: 300, y: 40 }, B);
    const at = { x: 320, y: 40 };
    const z = zoomedPlanView(v, at, 0.5, B);
    expect((at.x - z.x) / z.w).toBeCloseTo((at.x - v.x) / v.w, 9);
    expect(zoomedPlanView(v, at, 0.01, B).w).toBe(TUNNEL_VIEW.minW);
    const whole = heldPlanView({ x: 0, y: 0, w: Infinity }, B);
    expect(whole.w).toBe(W);
    expect(whole.x).toBe(0);
  });

  it("centres the plan along a way it is narrower than the window", () => {
    const v = heldPlanView({ x: 0, y: 0, w: W }, B); // 600 across is 337.5 high: far more than the plan's 80
    expect(v.y).toBeCloseTo((H - planViewH(v)) / 2, 9);
  });

  it("holds the attacker's view to what he knows and a margin, not to the plan, which would show its extent", () => {
    const box = knownBox([10 * W + 100, 12 * W + 130], W)!;
    expect(box).toEqual({ x: 100 - KNOWN_MARGIN, y: 10 - KNOWN_MARGIN, w: 31 + 2 * KNOWN_MARGIN, h: 3 + 2 * KNOWN_MARGIN });
    // Zoomed out as far as it goes, the view is the known box's, wherever the plan ends.
    const whole = heldPlanView({ x: 0, y: 0, w: Infinity }, box);
    expect(whole.w).toBeCloseTo(Math.max(box.w, box.h * TUNNEL_VIEW.aspect), 9); // the window keeps its shape
    expect(whole.x + whole.w / 2).toBeCloseTo(box.x + box.w / 2, 9);
    expect(whole.y + planViewH(whole) / 2).toBeCloseTo(box.y + box.h / 2, 9);
    expect(knownBox([], W)).toBeUndefined();
  });

  it("opens on the reader's own men in the fight, not the enemy's", () => {
    const frame = {
      second: 0,
      men: [
        { id: "B-1/1", side: "BLUE", cell: 10 * W + 100, storey: 0, state: "in" },
        { id: "B-1/2", side: "BLUE", cell: 10 * W + 104, storey: 0, state: "in" },
        { id: "R-1/1", side: "RED", cell: 50 * W + 500, storey: 0, state: "in" },
      ],
      cleared: [[]],
      shots: [],
    } as unknown as InteriorFrame;
    expect(ownMenCentre(frame, "BLUE", W)).toEqual({ x: 102.5, y: 10.5 });
    expect(ownMenCentre(frame, "RED", W)).toEqual({ x: 500.5, y: 50.5 });
  });
});

describe("a tunnel's plan on the attacker's screen (decision 137, step 7)", () => {
  it("shows no frame of rock round it: how far a tunnel runs is found by going down it", () => {
    const plan = generateTunnelPlan({ id: "t", side: "RED", legs: [{ points: [{ x: 0, y: 10 }, { x: 60, y: 10 }], mobility: "restricted", widthM: 0.5 }], portals: [{ id: "w", at: { x: 0, y: 10 } }] }, 1);
    const s = plan.storeys[0]!;
    const edge = Array.from(s.cells.keys()).filter((i) => s.cells[i] === CELL_KIND.wall && (i < plan.width || i % plan.width === plan.width - 1));
    expect(edge.length).toBeGreaterThan(0);
    expect(edge.filter((i) => cellKnown(plan, 0, i, new Set()))).toEqual([]);
    // A known passage still shows its own walls.
    const room = s.roomOf.find((r) => r >= 0)!;
    const beside = Array.from(s.cells.keys()).filter((i) => s.cells[i] === CELL_KIND.wall && cellKnown(plan, 0, i, new Set([roomKey(0, room)])));
    expect(beside.length).toBeGreaterThan(0);
  });
});
