import { describe, expect, it } from "vitest";
import { SCENARIOS } from "./scenario.js";

/**
 * No force shares its name with one of the other side's (the UX pass,
 * 2026-12-25: "חולית מקלע 2 → חולית מקלע 2" in the log could be either way).
 * RED's forces carry their platoon's letter; its company headquarters its
 * colour, where both sides have one.
 */
describe("the forces' names", () => {
  it.each(SCENARIOS.map((s) => [s.id, s] as const))("in %s, none is the other side's too", (_, listing) => {
    const units = listing.build(1000).game.units;
    const blue = new Set(units.filter((u) => u.side === "BLUE").map((u) => u.name));
    expect(units.filter((u) => u.side === "RED" && blue.has(u.name)).map((u) => u.name)).toEqual([]);
  });
});
