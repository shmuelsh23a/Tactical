import { describe, it, expect } from "vitest";
import type { ActionOutcome, InteriorReport } from "../engine/index.js";
import { describeInteriorPlan, describeOutcome, interiorReportHe, reasonHe } from "./debriefText.js";

/** A fight inside a building, as each side reads it (rules decisions 96 and 13). */
const report: InteriorReport = {
  buildingId: "house",
  attackerSide: "BLUE",
  attackerUnits: ["B-1"],
  defenderUnits: ["R-1"],
  began: true,
  attackersOut: 1,
  defendersOut: 3,
  defendersWithdrew: 0,
  attackersWithdrew: 0,
  roomsCleared: 4,
  rooms: 9,
};
const names = (id: string) => ({ "B-1": "כיתה 1", "R-1": "מחלקה א'/1" })[id] ?? id;

describe("a fight inside a building, in Hebrew", () => {
  it("counts a side's own losses and only reports the enemy's", () => {
    const blue = interiorReportHe(report, names, "BLUE");
    expect(blue).toContain("קרב בתוך מבנה: כיתה 1 נכנס למבנה שבידי האויב");
    expect(blue).not.toContain("מחלקה א'/1"); // the enemy is not named to him
    expect(interiorReportHe(report, names, "RED")).toContain("האויב נכנס אל מחלקה א'/1");
    expect(interiorReportHe(report, names, "RED")).not.toContain("כיתה 1");
    expect(interiorReportHe(report, names, null)).toContain("כיתה 1 נכנס אל מחלקה א'/1");
    expect(blue).toContain("4/9 חדרים טוהרו");
    expect(blue).toContain("שלנו: 1 נפגעים");
    expect(blue).toContain("האויב: מספר נפגעים");
    expect(interiorReportHe(report, names, "RED")).toContain("שלנו: 3 נפגעים");
    expect(interiorReportHe(report, names, null)).toContain("תוקף: 1 נפגעים, מגן: 3 נפגעים");
  });

  it("tells the attacking side who joined, and the defender only that more came (decision 99)", () => {
    const joined = { ...report, began: false, joined: ["B-1"] };
    expect(interiorReportHe(joined, names, "BLUE")).toContain("כיתה 1 הצטרף לקרב במבנה");
    expect(interiorReportHe(joined, names, null)).toContain("כיתה 1 הצטרף לקרב במבנה");
    expect(interiorReportHe(joined, names, "RED")).toContain("כוח אויב נוסף נכנס למבנה");
    expect(interiorReportHe(joined, names, "RED")).not.toContain("כיתה 1");
  });

  it("tells both sides the wall was blown, and the way in by a hole already there (decision 124)", () => {
    const blown = { ...report, breached: { facing: "east" as const, blown: true } };
    expect(interiorReportHe(blown, names, "BLUE")).toContain("מטען הפריצה הופעל — נכנסו דרך פרצה בקיר המזרחי");
    expect(interiorReportHe(blown, names, null)).toContain("מטען הפריצה הופעל — נכנסו דרך פרצה בקיר המזרחי");
    expect(interiorReportHe(blown, names, "RED")).toContain("האויב פרץ את הקיר המזרחי ונכנס דרכו");
    const old = { ...report, breached: { facing: "north" as const, blown: false } };
    expect(interiorReportHe(old, names, "RED")).toContain("הכניסה דרך הפרצה בקיר הצפוני");
    expect(interiorReportHe(report, names, "BLUE")).not.toContain("פרצה");
  });

  it("tells both sides of a second force in by a breach of its own (the author, 2026-11-17)", () => {
    const joined = { ...report, began: false, joined: ["B-1"], joinBreached: [{ facing: "south" as const, blown: true }] };
    expect(interiorReportHe(joined, names, "BLUE")).toContain("מטען פריצה נוסף הופעל — נכנסו דרך פרצה בקיר הדרומי");
    expect(interiorReportHe(joined, names, "RED")).toContain("האויב פרץ את הקיר הדרומי ונכנס דרכו");
    expect(interiorReportHe(joined, names, "RED")).not.toContain("כיתה 1");
    const old = { ...joined, joinBreached: [{ facing: "west" as const, blown: false }] };
    expect(interiorReportHe(old, names, "RED")).toContain("האויב נכנס גם דרך הפרצה בקיר המערבי");
  });

  it("words a plan inside by what it says, and leaves the defaults unsaid (decision 101)", () => {
    expect(describeInteriorPlan({ entry: "top", grenades: false })).toBe("כניסה מהגג · בלי רימונים");
    expect(describeInteriorPlan({ entry: "stair" })).toBe("כניסה בדלת ועלייה במדרגות לקומה העליונה");
    expect(describeInteriorPlan({ holdStoreys: [0, 1], atWindows: false, expects: "above", fallBack: false })).toBe(
      "מחזיק בקרקע, קומה 1 · בעומק החדרים · מצפה לתקיפה מלמעלה · מחזיק עד הסוף",
    );
    expect(describeInteriorPlan({ holdStoreys: [-1, 0] })).toBe("מחזיק במרתף, קרקע"); // decision 137, question 16
    expect(describeInteriorPlan({})).toBe("כברירת המחדל");
    expect(reasonHe("no way in from the roof")).not.toBe("no way in from the roof"); // worded, not raw
  });

  it("says a side broke and its men inside stopped, as each side reads it (decision 102)", () => {
    const redBroke = { ...report, began: false, outcome: "cleared" as const, brokeOff: "RED" as const };
    expect(interiorReportHe(redBroke, names, "RED")).toContain("כוחותינו במבנה נכנעו");
    expect(interiorReportHe(redBroke, names, "BLUE")).toContain("מגיני המבנה נכנעו — המבנה בידינו");
    expect(interiorReportHe(redBroke, names, "BLUE")).not.toContain("המבנה טוהר");
    const blueBroke = { ...report, began: false, outcome: "repulsed" as const, brokeOff: "BLUE" as const };
    expect(interiorReportHe(blueBroke, names, "BLUE")).toContain("כוחותינו יצאו מן המבנה");
    expect(interiorReportHe(blueBroke, names, "RED")).toContain("התוקפים יצאו מן המבנה — המבנה בידינו");
  });

  it("tells the defender how many of his men gave themselves up, the attacker only that some did (decision 103)", () => {
    const yielded = { ...report, began: false, defendersYielded: 3 };
    expect(interiorReportHe(yielded, names, "RED")).toContain("3 ממגיני המבנה נכנעו");
    expect(interiorReportHe(yielded, names, null)).toContain("3 ממגיני המבנה נכנעו");
    expect(interiorReportHe(yielded, names, "BLUE")).toContain("מספר מגינים נכנעו"); // casualtyReport's bands: 3 is "several"
    expect(interiorReportHe(yielded, names, "BLUE")).not.toContain("3 ממגיני");
  });

  it("names a counterattack inside to the defender, and tells the attacker only that it came (decision 104)", () => {
    const counter = { ...report, began: false, counterattacked: ["R-1"] };
    expect(interiorReportHe(counter, names, "RED")).toContain("מחלקה א'/1 פתח בהתקפת נגד בתוך המבנה");
    expect(interiorReportHe(counter, names, "BLUE")).toContain("האויב פתח בהתקפת נגד בתוך המבנה");
    expect(interiorReportHe(counter, names, "BLUE")).not.toContain("מחלקה א'/1");
  });

  it("says how it ended", () => {
    expect(interiorReportHe({ ...report, began: false, outcome: "cleared" }, names, "BLUE")).toContain("המבנה טוהר");
    expect(interiorReportHe({ ...report, began: false, outcome: "repulsed" }, names, "BLUE")).toContain("נהדפה");
  });

  it("words the refusals a fight inside gives", () => {
    expect(reasonHe("fighting inside a building")).toBe("נלחם בתוך מבנה");
    expect(reasonHe("fighting in a trench")).toBe("נלחם בתוך תעלה");
    expect(reasonHe("goes inside")).toContain("נכנס אל המבנה");
  });
});

describe("a fight below ground, in Hebrew (decision 137)", () => {
  const below: InteriorReport = { ...report, buildingId: "tunnel:t1", traps: { found: 1, fired: 2 } };

  it("is told as a tunnel's: going down, passages, the tunnel cleared", () => {
    const blue = interiorReportHe(below, names, "BLUE");
    expect(blue).toContain("קרב במנהרה: כיתה 1 ירד למנהרה של האויב");
    expect(blue).toContain("4/9 מעברים טוהרו");
    expect(blue).not.toContain("מבנה");
    expect(blue).not.toContain("מחלקה א'/1");
    expect(interiorReportHe({ ...below, outcome: "cleared" }, names, "RED")).toContain("המנהרה טוהרה");
  });

  it("tells the attacker the traps it found, and both sides those that went off", () => {
    expect(interiorReportHe(below, names, "BLUE")).toContain("1 מלכודות נמצאו ונוטרלו");
    expect(interiorReportHe(below, names, "RED")).not.toContain("נמצאו");
    expect(interiorReportHe(below, names, "RED")).toContain("2 מלכודות הופעלו");
    expect(interiorReportHe(below, names, "BLUE")).toContain("2 מלכודות הופעלו");
  });
});

describe("a fight in a trench, in Hebrew (decision 137, question 14 (c))", () => {
  const dug: InteriorReport = { ...report, buildingId: "trench:west" };

  it("is told as a trench's: going in, segments, the trench cleared", () => {
    const blue = interiorReportHe(dug, names, "BLUE");
    expect(blue).toContain("קרב בתעלה: כיתה 1 נכנס לתעלה שבידי האויב");
    expect(blue).toContain("4/9 קטעים טוהרו");
    expect(blue).not.toContain("מבנה");
    expect(blue).not.toContain("מחלקה א'/1");
    expect(interiorReportHe(dug, names, "RED")).toContain("קרב בתעלה: האויב נכנס אל מחלקה א'/1");
    expect(interiorReportHe({ ...dug, outcome: "cleared" }, names, "RED")).toContain("התעלה טוהרה");
  });

  it("tells both sides of the foothold, the turn it is secured", () => {
    expect(interiorReportHe({ ...dug, foothold: true }, names, "BLUE")).toContain("נתפסה דריסת רגל בתעלה");
    expect(interiorReportHe({ ...dug, foothold: true }, names, "RED")).toContain("האויב תפס דריסת רגל בתעלה");
    expect(interiorReportHe(dug, names, "BLUE")).not.toContain("דריסת רגל");
  });
});

describe("movement under the map, in the debrief (decision 137, question 5)", () => {
  const sides = new Map([["R-2", "RED" as const], ["B-1", "BLUE" as const]]);
  const names2 = new Map([["R-2", "כיתה אדומה"], ["B-1", "כיתה 1"]]);
  const lens = (side: "RED" | "BLUE") => ({ side, isOwn: (id: string) => sides.get(id) === side, mayKnow: (id: string) => sides.get(id) === side });
  const step: ActionOutcome = {
    kind: "phase",
    phase: "initiative",
    resolved: [],
    smokeArrived: [],
    observed: [],
    below: [{ unitId: "R-2", tunnelId: "t1", kind: "up", portalId: "west", at: { x: 0, y: 10 }, seenBy: "BLUE" }],
  };

  it("tells its own side who came up where, and the enemy who saw it only that someone did", () => {
    expect(describeOutcome(step, names2, lens("RED"))).toContain("כיתה אדומה עלה מהמנהרה בפיר");
    const blue = describeOutcome(step, names2, lens("BLUE"));
    expect(blue).toContain("אויב עלה מפיר מנהרה");
    expect(blue).not.toContain("כיתה אדומה");
  });

  it("tells the enemy nothing of a move it did not see", () => {
    const unseen: ActionOutcome = { ...step, below: [{ unitId: "R-2", tunnelId: "t1", kind: "down", portalId: "east", at: { x: 130, y: 29 } }] };
    expect(describeOutcome(unseen, names2, lens("BLUE"))).toBe("");
    expect(describeOutcome(unseen, names2, lens("RED"))).toContain("ירד למנהרה");
  });
});
