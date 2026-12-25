import { describe, expect, it } from "vitest";
import { RefusedShots } from "./refusedShots.js";

describe("the shots refused this turn", () => {
  it("keeps the reason for that firer and target, for the rest of the turn", () => {
    const shots = new RefusedShots();
    shots.record(4, "B1", "R1", "no line of sight");
    expect(shots.why(4, "B1", "R1")).toBe("no line of sight");
    expect(shots.why(4, "B2", "R1")).toBeUndefined();
    expect([...shots.of(4, "B1")]).toEqual([["R1", "no line of sight"]]);
  });

  it("forgets them all on the next turn", () => {
    const shots = new RefusedShots();
    shots.record(4, "B1", "R1", "out of range");
    expect(shots.why(5, "B1", "R1")).toBeUndefined();
    expect(shots.of(5, "B1").size).toBe(0);
  });
});
