import { describe, expect, it } from "vitest";
import { RefusedShots } from "./refusedShots.js";

describe("the shots just refused", () => {
  it("keeps the reason for that firer, weapon and target while nothing else happens", () => {
    const shots = new RefusedShots();
    shots.record(6, 7, true, "B1", "smallArms", "R1", "no line of sight");
    expect(shots.why(7, "B1", "smallArms", "R1")).toBe("no line of sight");
    expect(shots.why(7, "B2", "smallArms", "R1")).toBeUndefined();
    expect([...shots.of(7, "B1", "smallArms")]).toEqual([["R1", "no line of sight"]]);
  });

  it("keeps refusals in a row while the one between drew no covering fire", () => {
    const shots = new RefusedShots();
    shots.record(6, 7, true, "B1", "smallArms", "R1", "no line of sight");
    shots.record(7, 8, true, "B1", "smallArms", "R2", "out of range");
    expect(shots.of(8, "B1", "smallArms").size).toBe(2);
    // The next one drew the enemy's covering fire: what was refused before may go now.
    shots.record(8, 9, false, "B1", "smallArms", "R3", "out of range");
    expect([...shots.of(9, "B1", "smallArms").keys()]).toEqual(["R3"]);
  });

  it("is another shot with another weapon: a tank's main gun is not refused because its coaxial gun was", () => {
    const shots = new RefusedShots();
    shots.record(6, 7, true, "T1", "sustainedMg", "R-TANK", "small arms ineffective vs armour");
    expect(shots.why(7, "T1", "tankRound", "R-TANK")).toBeUndefined();
    expect(shots.of(7, "T1", "tankRound").size).toBe(0);
  });

  it("forgets them all once anything else has happened", () => {
    const shots = new RefusedShots();
    shots.record(6, 7, true, "B1", "smallArms", "R1", "out of range");
    expect(shots.why(8, "B1", "smallArms", "R1")).toBeUndefined();
    expect(shots.of(8, "B1", "smallArms").size).toBe(0);
    // …and the next refusal starts afresh.
    shots.record(8, 9, true, "B2", "smallArms", "R1", "no line of sight");
    expect(shots.why(9, "B1", "smallArms", "R1")).toBeUndefined();
  });

  it("does not keep a refusal with no reason", () => {
    const shots = new RefusedShots();
    shots.record(6, 7, true, "B1", "smallArms", "R1", undefined);
    expect(shots.why(7, "B1", "smallArms", "R1")).toBeUndefined();
    expect(shots.of(7, "B1", "smallArms").size).toBe(0);
  });
});
