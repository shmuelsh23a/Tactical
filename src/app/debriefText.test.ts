import { describe, it, expect } from "vitest";
import { Game, makeCommandGroup, makeInfantry, type GameRecording } from "../engine/index.js";
import {
  belowMoveHe,
  chargeWorkHe,
  planningRefusalHe,
  describeAction,
  describeExecution,
  describeOutcome,
  describeStandingOrder,
  reasonHe,
  recordingExtent,
  refusedShotsHe,
  unitNames,
} from "./debriefText.js";

const nameOf = (id: string) => ({ "BLUE-1": "כיתה א'", "RED-1": "אויב" })[id] ?? id;

describe("describeStandingOrder", () => {
  it("names the objective, the gait and the task", () => {
    const text = describeStandingOrder(
      {
        gait: "run",
        destination: { x: 120.4, y: 300 },
        engage: { targetId: "RED-1", weapon: "sustainedMg" },
      },
      nameOf,
    );
    expect(text).toBe("התקדם לריבוע 0197 בריצה · תקוף את אויב במקלע מקביל");
  });

  it("reads an order with no objective as holding", () => {
    expect(describeStandingOrder({ gait: "normal" }, nameOf)).toBe("החזק מקום");
  });
});

describe("describeExecution", () => {
  const moved = (arrived: boolean) => ({
    unitId: "BLUE-1",
    moved: {
      to: { x: 0, y: 100 },
      arrived,
      // The bound's own result is not narrated here — the caller reports what it
      // turned up (detection, charges) alongside.
      result: {} as never,
    },
  });

  it("distinguishes a bound on the way from arriving", () => {
    expect(describeExecution(moved(false), nameOf)).toBe("כיתה א' מתקדם לפי פקודה לריבוע 0099");
    expect(describeExecution(moved(true), nameOf)).toBe("כיתה א' הגיע ליעד בריבוע 0099");
  });

  it("reports the engagement the order ordered", () => {
    expect(
      describeExecution(
        {
          unitId: "BLUE-1",
          engaged: { targetId: "RED-1", hits: 2, newCasualties: 1, hitChance: 0.3 },
        },
        nameOf,
      ),
    ).toBe("כיתה א' תקף את אויב — 2 פגיעות ב-30%, 1 נפגעים");
  });

  it("translates the engine's reason rather than showing it raw", () => {
    expect(describeExecution({ unitId: "BLUE-1", reason: "target gone" }, nameOf)).toBe(
      "כיתה א': המטרה אינה עוד",
    );
    // An unknown reason still reads as something, rather than disappearing.
    expect(reasonHe("something new")).toBe("something new");
  });
});

/** A short battle fought the way the hotseat fights one: through orders. */
function orderedRecording(): GameRecording {
  const g = new Game({ seed: 5 });
  const squad = g.addUnit(makeInfantry("BLUE-1", "BLUE", "squad", { x: 0, y: 300 }, 8));
  g.addUnit(makeCommandGroup("BLUE-HQ", "BLUE", "platoon", { x: 0, y: 320 }, 3));
  const red = g.addUnit(makeInfantry("RED-1", "RED", "squad", { x: 0, y: 60 }, 6));
  g.beginTurn();
  g.advanceToPhase("movement");
  g.setStandingOrder(squad.id, {
    gait: "run",
    destination: { x: 0, y: 640 },
    engage: { targetId: red.id, weapon: "smallArms" },
  });
  g.executeStandingOrders("BLUE");
  g.advanceToPhase("combat");
  g.executeStandingOrders("BLUE");
  return g.toRecording();
}

describe("narrating a recording of an orders battle", () => {
  const rec = orderedRecording();
  const names = unitNames(rec);
  const line = (kind: string) => {
    const action = rec.actions.find((a) => a.kind === kind);
    if (!action) throw new Error(`no ${kind} action recorded`);
    return describeAction(action, names);
  };

  it("names the objective on the step that ordered it", () => {
    expect(line("setStandingOrder")).toContain("פקודה: התקדם לריבוע 0093 בריצה");
    expect(line("setStandingOrder")).toContain("תקוף את RED-1");
  });

  it("does not fall back to raw JSON for an order", () => {
    expect(line("setStandingOrder")).not.toContain("{");
    expect(line("executeStandingOrders")).toBe("BLUE: ביצוע פקודות עומדות");
  });

  it("reports each force's bound under the execution step", () => {
    const outcome = describeOutcome(
      { kind: "executeStandingOrders", executions: [{ unitId: "BLUE-1", moved: { to: { x: 0, y: 400 }, arrived: false, result: {} as never } }] },
      names,
    );
    expect(outcome).toBe("BLUE-1 מתקדם לפי פקודה לריבוע 0096");
  });

  it("draws the map wide enough for ground crossed under orders", () => {
    // Nothing journals the bounds, so without the objective the extent would
    // stop at the start line and the march would run off the map.
    expect(recordingExtent(rec).height).toBeGreaterThan(640);
  });
});

import { describeSector } from "./debriefText.js";

describe("a sector of observation in words", () => {
  it("reads the compass off the map, where y grows downward", () => {
    // 0° is +x — east; 90° is +y, which on the map is *down* the screen.
    expect(describeSector({ bearing: 0, width: 90 })).toContain("מזרח");
    expect(describeSector({ bearing: 90, width: 90 })).toContain("דרום");
    expect(describeSector({ bearing: 180, width: 90 })).toContain("מערב");
    expect(describeSector({ bearing: 270, width: 90 })).toContain("צפון");
    expect(describeSector({ bearing: 45, width: 90 })).toContain("דרום-מזרח");
  });

  it("quotes the arc as well as the bearing — a squad watches a frontage", () => {
    expect(describeSector({ bearing: 0, width: 60 })).toContain("60°");
  });
});

describe("a charge's position is the first thing a shared reader must not print", () => {
  const report = {
    unitId: "RED-1",
    type: "antiTank" as const,
    position: { x: 120, y: 340 },
    mine: { id: "m1" },
  } as Parameters<typeof chargeWorkHe>[0];

  it("says where by default — every reader of it today is filtered by side", () => {
    expect(chargeWorkHe(report, "מחלקה א'/1")).toContain("בריבוע 0196");
  });

  it("can still be asked to leave the position out", () => {
    // No production caller since rules decision 17 filtered the live log, but
    // the option is what a *shared* reader would need — an umpire's ticker at
    // the table, a spectator view — so it is pinned rather than trusted.
    const quiet = chargeWorkHe(report, "מחלקה א'/1", { where: false });
    expect(quiet).not.toContain("120");
    expect(quiet).not.toContain("340");
    expect(quiet).toContain("מחלקה א'/1");
  });
});

describe("planning and fire refusals, in the player's language (decisions 37–38)", () => {
  it("says each one a player can meet in Hebrew", () => {
    for (const english of [
      "RED has registered 6 mortar targets, the most it may",
      "R-1 already has its alternate position",
      "R-1's alternate position must be more than 25 m from where it stands",
      "R-TANK is a vehicle: an observation post is men on the ground",
      "BLUE commands a platoon: mortar is called from company and above",
      "BLUE has no mortar fire missions left",
      "A registered target is set in mission planning, before the first turn",
    ]) {
      expect(planningRefusalHe(english)).toMatch(/[֐-׿]/);
    }
  });
});

/**
 * Rules decision 51: a side's map holds an estimate of where an enemy is, so
 * the debrief must not print where the enemy really went.
 */
describe("an enemy's move, read by the other side", () => {
  const enemyLens = { isOwn: (id: string) => id === "BLUE-1", mayKnow: () => true, side: "BLUE" as const };
  const bound = {
    unitId: "RED-1",
    moved: { to: { x: 412, y: 873 }, arrived: false },
  } as unknown as Parameters<typeof describeExecution>[0];

  it("tells the bound without where it went", () => {
    const text = describeExecution(bound, nameOf, "firer", false);
    expect(text).not.toContain("ריבוע");
    expect(describeExecution(bound, nameOf, "umpire", true)).toContain("ריבוע 0491");
  });

  it("tells a hand-driven move without where it went", () => {
    const names = new Map([["RED-1", "אויב"]]);
    const move = { kind: "moveUnit", unitId: "RED-1", to: { x: 412, y: 873 }, mode: "normal" } as const;
    expect(describeAction(move, names, enemyLens)).not.toContain("ריבוע");
    expect(describeAction(move, names)).toContain("אל ריבוע 0491");
  });
});

describe("a direct-fire round's blast in the debrief (decision 75)", () => {
  const names = new Map([
    ["T", "טנק"],
    ["B1", "כיתה א'"],
    ["B2", "כיתה ב'"],
  ]);
  const action = { kind: "fireExplosive" as const, weaponKey: "tankRound", attackerId: "T", targetId: "B1", opts: {} };
  const target = (unitId: string, newCasualties: number) => ({
    unitId,
    blastChance: 0.5,
    caught: true,
    damage: newCasualties * 3,
    newCasualties,
    neutralized: false,
  });
  const outcome = {
    kind: "fireExplosive" as const,
    result: {
      fired: true,
      range: 200,
      hit: true,
      hitChance: 0.9,
      blast: { weapon: "tankRound", impact: { x: 0, y: 200 }, targets: [target("B1", 2), target("B2", 3)] },
      coveringFire: [],
    },
  };

  it("counts the target's losses apart from a force beside it", () => {
    const text = describeOutcome(outcome as never, names, undefined, action);
    expect(text).toContain("2 נפגעים");
    expect(text).toContain("נפגע גם כיתה ב' — 3 נפגעים");
  });

  it("says nothing of a force beside it that the reader may not know of", () => {
    const lens = { isOwn: (id: string) => id === "T", mayKnow: (id: string) => id !== "B2", side: "RED" as const };
    expect(describeOutcome(outcome as never, names, lens, action)).not.toContain("כיתה ב'");
  });
});

describe("buildings and critical hits in the log (decisions 76–77)", () => {
  it("speaks of a building only when its state changes", async () => {
    const { structureHe, criticalHe } = await import("./debriefText.js");
    expect(structureHe({ state: "damaged", changed: true })).toContain("המבנה נפגע");
    expect(structureHe({ state: "damaged", changed: false })).toBe("");
    expect(structureHe({ state: "rubble", changed: true })).toContain("הריסות");
    expect(criticalHe(undefined, "window")).toBe("");
    expect(criticalHe(1, "roof")).toContain("הגג");
  });
});

/**
 * A shot in words (the UX pass, 2026-12-25): "→" is not mirrored in a
 * right-to-left line, so "חולית מקלע 2/1 → חולית מקלע 1/א'" pointed from the
 * target back at the firer.
 */
describe("a shot in the timeline", () => {
  const names = new Map([
    ["A", "חולית מקלע 2/1"],
    ["B", "חולית מקלע 1/א'"],
  ]);
  it("says who fired on whom in words, with no arrow to read backwards", () => {
    const fire = { kind: "fire", attackerId: "A", targetId: "B", opts: { weapon: "rifle" } } as unknown as Parameters<typeof describeAction>[0];
    const text = describeAction(fire, names);
    expect(text.startsWith("חולית מקלע 2/1 יורה על חולית מקלע 1/א'")).toBe(true);
    expect(text).not.toMatch(/[→←]/);
    const blast = { kind: "fireExplosive", attackerId: "A", targetId: "B", weaponKey: "tankRound", opts: {} } as unknown as Parameters<typeof describeAction>[0];
    expect(describeAction(blast, names)).toContain("חולית מקלע 2/1 יורה על חולית מקלע 1/א'");
  });
});

/**
 * The battle log's run of "אין קו ראייה" lines (handoff, 2026-12-25): a
 * computer-played phase wrote one for every force whose shot was refused.
 * Told once a reason, each force named once.
 */
describe("the shots an activation could not take", () => {
  it("are one line a reason, naming each force once, in the order they tried", () => {
    const lines = refusedShotsHe([
      { name: "כיתה 1", reason: "no line of sight" },
      { name: "מקלע 1", reason: "no line of sight" },
      { name: "כיתה 2", reason: "out of range" },
      { name: "כיתה 1", reason: "no line of sight" },
      { name: "כיתה 3", reason: "no line of sight" },
    ]);
    expect(lines).toEqual(["כיתה 1, מקלע 1, כיתה 3: אין קו ראייה", "כיתה 2: מחוץ לטווח"]);
  });
  it("reads as the old line when one force alone was refused, and says nothing when none was", () => {
    expect(refusedShotsHe([{ name: "כיתה 1", reason: "no line of sight" }])).toEqual(["כיתה 1: אין קו ראייה"]);
    expect(refusedShotsHe([])).toEqual([]);
  });
});

describe("a move below that came to nothing (decision 137, step 6)", () => {
  it("says why: out of reach of a portal, or no way through from the one it was at", () => {
    expect(belowMoveHe({ unitId: "R-2", tunnelId: "t1", kind: "notDown" }, "כיתה 2")).toBe("כיתה 2 לא ירד למנהרה — לא היה בטווח פיר בסוף התור");
    expect(belowMoveHe({ unitId: "R-2", tunnelId: "t1", kind: "notDown", portalId: "west", at: { x: 0, y: 10 } }, "כיתה 2")).toMatch(/^כיתה 2 לא ירד למנהרה — אין דרך במנהרה מהפיר ב.+ אל יעדו$/);
  });
});

describe("an assault down a buried bunker's portal (decision 137; the author, 2026-12-31)", () => {
  const goes = (below: boolean) =>
    describeOutcome({ kind: "assault", result: { fired: false, reason: "goes inside", ...(below ? { below: true } : {}), attackerId: "B1", defenderId: "R1", range: 20, fireHits: 0, fireDamage: 0, grenadeHits: 0, grenadeDamage: 0, selfCasualties: 0, defenderCasualties: 0, defenderNeutralized: false, coveringFire: [] } } as never, new Map());
  it("says it goes below, where an assault on a house says it goes in", () => {
    expect(goes(true)).toBe("יורד אל הבונקר הקבור — הקרב מתחת לקרקע");
    expect(goes(false)).toBe("נכנס אל המבנה — הקרב בפנים");
  });
});

describe("an assault into a trench (decision 137, question 14 (c))", () => {
  it("says it goes in over the trench's side, where an assault on a house says it goes in", () => {
    const result = { fired: false, reason: "goes inside", attackerId: "B1", defenderId: "R1", range: 20, fireHits: 0, fireDamage: 0, grenadeHits: 0, grenadeDamage: 0, selfCasualties: 0, defenderCasualties: 0, defenderNeutralized: false, coveringFire: [] };
    expect(describeOutcome({ kind: "assault", result: { ...result, trench: true } } as never, new Map())).toBe("נכנס אל התעלה מעל דופנה — הקרב בתוכה");
    expect(describeOutcome({ kind: "assault", result } as never, new Map())).toBe("נכנס אל המבנה — הקרב בפנים");
  });
});
