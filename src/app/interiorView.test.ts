import { describe, it, expect } from "vitest";
import type { FightFrame, FrameMan } from "../engine/index.js";
import { northOnGrid, shownSeconds } from "./interiorView.js";

/** A two-storey house, 10 cells wide: only the plan's width matters to the view. */
const plan = { width: 10 } as unknown as Parameters<typeof shownSeconds>[0]["plan"];

const man = (id: string, side: "BLUE" | "RED", cell: number, more: Partial<FrameMan> = {}): FrameMan => ({ id, side, storey: 0, cell, out: false, killed: false, ...more });
const frame = (second: number, men: FrameMan[], seen: FightFrame["seen"], more: Partial<FightFrame> = {}): FightFrame => ({ second, men, shots: [], grenades: [], cleared: [[]], seen, ...more });

describe("the fight inside, as a side may see it", () => {
  const frames = [
    frame(0, [man("b1", "BLUE", 11), man("r1", "RED", 15), man("r2", "RED", 45)], { BLUE: [], RED: [] }),
    frame(1, [man("b1", "BLUE", 12), man("r1", "RED", 15), man("r2", "RED", 45)], { BLUE: ["r1"], RED: ["b1"] }, {
      shots: [{ from: "b1", at: "r1", hit: true }, { from: "r2", at: "b1", hit: false }],
      grenades: [{ by: "b1", storey: 0, room: 2 }],
    }),
    frame(2, [man("b1", "BLUE", 13), man("r1", "RED", 15, { out: true, wound: "serious" }), man("r2", "RED", 45)], { BLUE: [], RED: ["b1"] }),
  ];

  it("draws the reader's own men always, and an enemy only while one of them has him in sight", () => {
    const [s0, s1] = shownSeconds({ plan, frames }, "BLUE");
    expect(s0!.men.map((m) => m.id)).toEqual(["b1"]);
    expect(s1!.men.map((m) => m.id)).toEqual(["b1", "r1"]);
    expect(s1!.men.find((m) => m.id === "r1")).toMatchObject({ own: false, col: 5, row: 1, state: "fit" });
  });

  it("keeps an enemy seen and then put down where he fell", () => {
    const s2 = shownSeconds({ plan, frames }, "BLUE")[2]!;
    expect(s2.men.find((m) => m.id === "r1")).toMatchObject({ state: "down" });
    expect(s2.men.some((m) => m.id === "r2")).toBe(false);
  });

  it("draws a shot only between men the reader sees, and a grenade only the reader's or one thrown in sight", () => {
    const blue = shownSeconds({ plan, frames }, "BLUE")[1]!;
    expect(blue.shots).toEqual([{ storey: 0, from: { col: 2, row: 1 }, to: { col: 5, row: 1 }, hit: true, side: "BLUE" }]);
    expect(blue.bursts).toEqual([{ storey: 0, room: 2 }]);
    const red = shownSeconds({ plan, frames }, "RED")[1]!;
    expect(red.men.map((m) => m.id).sort()).toEqual(["b1", "r1", "r2"]);
    expect(red.shots).toHaveLength(2);
    expect(red.bursts).toEqual([{ storey: 0, room: 2 }]);
    const blind = shownSeconds({ plan, frames: [frame(0, frames[1]!.men, { BLUE: [], RED: [] }, { grenades: [{ by: "b1", storey: 0, room: 2 }] })] }, "RED")[0]!;
    expect(blind.bursts).toEqual([]);
  });

  it("draws everyone for the umpire", () => {
    expect(shownSeconds({ plan, frames }, null)[0]!.men).toHaveLength(3);
  });

  it("points north on the house's grid", () => {
    // A grid laid along the map's east: north is up the page, the grid's −row.
    expect(northOnGrid({ axis: { x: 1, y: 0 } })).toEqual({ col: -0, row: -1 });
    // Laid along the map's south: north is the grid's −col.
    expect(northOnGrid({ axis: { x: 0, y: 1 } })).toEqual({ col: -1, row: -0 });
  });
});
