import { describe, expect, it } from "vitest";
import { SCENARIOS } from "./scenario.js";
import { platoonKey } from "./company.js";
import { forceOrPlatoonHe, platoonHe, platoonNumber } from "./platoonName.js";
import { axisWordsHe, boundarySidesHe } from "./chartText.js";
import { orderProblemHe } from "./debriefText.js";
import { designation } from "./components/ChartGraphics.js";
import type { OrderProblem } from "./order.js";

/**
 * Platoons are numbered and companies lettered (the author, 2026-12-26:
 * "platoons are numbered and companies are using letters — מחלקה 3, פלוגה כ").
 */
describe("a platoon and a company as the player reads them", () => {
  it("names a platoon by its number, an older letter key counted from 1", () => {
    expect(platoonHe("BLUE-3")).toBe("מחלקה 3");
    expect(platoonNumber("RED-A")).toBe("1");
    expect(platoonNumber("RED-B")).toBe("2");
  });

  it.each(SCENARIOS.map((s) => [s.id, s] as const))("in %s, no force names its platoon by a letter, nor a squad a platoon", (_, listing) => {
    for (const u of listing.build(1000).game.units) {
      // A letter in a force's name is its company's, and comes last: "כיתה 2/1/ב'".
      expect(u.name, u.id).not.toMatch(/[א-ת]'\//);
      expect(u.name, u.id).not.toMatch(/^מחלקה/);
      if (/\/[א-ת]'$/.test(u.name)) expect(u.name, u.id).toMatch(/^(חפ"ק מ"מ \d+|(כיתה|חולית מקלע) \d+\/\d+)\/[א-ת]'$/);
    }
  });

  it("gives every platoon key a number on screen", () => {
    for (const listing of SCENARIOS) {
      for (const u of listing.build(1000).game.units) expect(platoonNumber(platoonKey(u.id)), u.id).not.toMatch(/^[A-Z]$/);
    }
  });
});

describe("the force a measure belongs to, in words", () => {
  it("names a force by its name where it is known, a platoon by its number, and never by an id", () => {
    const names = new Map([["BLUE-1-2", "כיתה 2/1/א'"]]);
    const nameOf = (id: string) => names.get(id);
    expect(forceOrPlatoonHe("BLUE-1-2", nameOf)).toBe("כיתה 2/1/א'");
    expect(forceOrPlatoonHe("RED-B", nameOf)).toBe("מחלקה 2");
    expect(boundarySidesHe(["BLUE-1"], ["BLUE-1-2"], nameOf)).toBe("צד א — מחלקה 1 · צד ב — כיתה 2/1/א'");
    expect(axisWordsHe({ unit: "BLUE-1-2", widthM: 100 }, false, nameOf)).toMatch(/^כיתה 2\/1\/א', רוחב 100 מ'/);
    expect(orderProblemHe({ code: "wayOfAdvanceNotInForce", kind: "axisOfAdvance", name: "BLUE-1-2" } as OrderProblem, nameOf)).toContain("של כיתה 2/1/א'");
  });

  it("numbers a platoon beside a boundary on the map as the forms do", () => {
    expect(designation("RED-A")).toBe("1");
    expect(designation("BLUE-2")).toBe("2");
  });
});
