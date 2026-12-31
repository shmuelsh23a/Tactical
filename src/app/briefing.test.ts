import { describe, expect, it } from "vitest";
import type { Side } from "../engine/index.js";
import { SIDES } from "./hotseat.js";
import { briefingFor, briefingShown, missionStatement, situationFromBriefing, type Briefing } from "./briefing.js";
import { SCENARIOS } from "./scenario.js";

/** Every line a briefing shows, its task organization included. */
function allText(b: Briefing): string {
  return [
    ...b.taskOrganization.flatMap((g) => [g.group, ...g.units]),
    ...b.paragraphs.flatMap((p) => [p.heading, ...p.parts.flatMap((x) => [x.heading, ...x.lines])]),
  ].join("\n");
}

const other = (side: Side): Side => (side === "BLUE" ? "RED" : "BLUE");

describe("a side's briefing (its higher's order, ATP 3-21.10 Fig B-6)", () => {
  it("gives every battle's sides the five paragraphs in order, none of them empty", () => {
    for (const listing of SCENARIOS) {
      const { game } = listing.build();
      for (const side of SIDES) {
        const b = briefingFor(listing.briefing, game, side, listing.approach);
        expect(b.paragraphs.map((p) => p.number), `${listing.id} ${side}`).toEqual([1, 2, 3, 4, 5]);
        expect(b.paragraphs.map((p) => p.heading)).toEqual(["מצב", "משימה", "ביצוע", "מנהלה", "פיקוד וקשר"]);
        expect(b.paragraphs[0]!.parts.map((p) => p.heading)).toEqual(["א. השטח", "ב. האויב", "ג. כוחותינו", "ד. צירופים וגריעות"]);
        for (const p of b.paragraphs) for (const part of p.parts) {
          expect(part.lines.length, `${listing.id} ${side} ${p.number} ${part.heading}`).toBeGreaterThan(0);
          for (const line of part.lines) expect(line.trim(), `${listing.id} ${side} ${p.number}`).not.toBe("");
        }
      }
    }
  });

  it("lists each of the side's own forces once, and none of the enemy's", () => {
    for (const listing of SCENARIOS) {
      const { game } = listing.build();
      for (const side of SIDES) {
        const listed = briefingFor(listing.briefing, game, side, listing.approach).taskOrganization.flatMap((g) => g.units);
        const own = game.units.filter((u) => u.side === side);
        expect(listed.length, `${listing.id} ${side}`).toBe(own.length);
        for (const u of own) expect(listed.filter((l) => l.startsWith(`${u.name} — `)), `${listing.id} ${u.id}`).toHaveLength(1);
      }
    }
  });

  it("reads nothing of the enemy's forces: changing them changes nothing in it (decision 13)", () => {
    // The enemy paragraph is higher's estimate, written per scenario; were any
    // line read off the enemy's units, taking half of them away, renaming and
    // wounding the rest, would show in it.
    for (const listing of SCENARIOS) {
      for (const side of SIDES) {
        const before = briefingFor(listing.briefing, listing.build().game, side, listing.approach);
        const { game } = listing.build();
        const enemy = game.units.filter((u) => u.side === other(side));
        game.units = game.units.filter((u) => u.side === side || enemy.indexOf(u) % 2 === 0);
        for (const u of game.units.filter((x) => x.side === other(side))) {
          u.name = `${u.name} (שונה)`;
          u.soldiers = u.soldiers?.slice(0, 1);
          if (u.vehicle) u.vehicle.crew = u.vehicle.crew.slice(0, 1);
        }
        // …and its reinforcement's forces and drawn turn: only its window, told on the picker, may show.
        for (const r of game.reinforcements.filter((x) => x.side === other(side))) {
          r.turn = r.window[1];
          r.units = r.units.map((u) => ({ ...u, name: `${u.name} (שונה)`, soldiers: u.soldiers?.slice(0, 1) }));
          r.fire = [{ weapon: "artillery", missions: 99 }];
        }
        const after = briefingFor(listing.briefing, game, side, listing.approach);
        expect(after, `${listing.id} ${side}`).toEqual(before);
      }
    }
  });

  it("words the mission as one order sentence: the task in the future, then its deadline, then its purpose", () => {
    // The author, 2026-12-26: "הפלוגה תתקדם אל...ותכבוש את יעד...עד ש+...".
    for (const listing of SCENARIOS) {
      const { game } = listing.build();
      const by = game.delayUntil ?? game.timeLimit;
      for (const side of SIDES) {
        const lines = briefingFor(listing.briefing, game, side, listing.approach).paragraphs[1]!.parts[0]!.lines;
        expect(lines, `${listing.id} ${side}`).toHaveLength(1);
        if (by !== undefined) expect(lines[0], `${listing.id} ${side}`).toContain(` עד סוף תור ${by}, כדי `);
        // Third person future: the unit, then a verb of the future (ת־ or י־), never the present tense the briefings were first written in.
        expect(lines[0], `${listing.id} ${side}`).toMatch(/^(המחלקה|הפלוגה|הכיתה|הכוח|המיליציה) [תי]/);
        expect(lines[0]).not.toMatch(/ (תוקפת|מגינה|מחזיקה|מטהרת|פושט|מעכבת) /);
      }
    }
  });

  it("puts the deadline before the purpose, or at the end of a mission written without one", () => {
    expect(missionStatement("הפלוגה תתקוף ותכבוש את היעד, כדי לפתוח את הדרך.", 60)).toBe("הפלוגה תתקוף ותכבוש את היעד עד סוף תור 60, כדי לפתוח את הדרך.");
    expect(missionStatement("הפלוגה תגן על המשלט.", 30)).toBe("הפלוגה תגן על המשלט עד סוף תור 30.");
    expect(missionStatement("הפלוגה תגן על המשלט.", undefined)).toBe("הפלוגה תגן על המשלט.");
  });

  it("tells only the defender where the attack is expected from (the avenue of approach)", () => {
    const listing = SCENARIOS.find((s) => s.approach)!;
    const { game } = listing.build();
    const attacker = game.attackers[0]!;
    const enemyLines = (side: Side) => briefingFor(listing.briefing, game, side, listing.approach).paragraphs[0]!.parts[1]!.lines.join(" ");
    expect(enemyLines(other(attacker))).toContain("כיוון ההתקפה הצפוי");
    expect(enemyLines(attacker)).not.toContain("כיוון ההתקפה הצפוי");
  });

  it("gives a side its own reinforcement with its forces, and the enemy only the window it may come in", () => {
    const listing = SCENARIOS.find((s) => s.id === "telAzeka")!;
    const { game } = listing.build();
    const r = game.reinforcements[0]!;
    const text = (side: Side) => allText(briefingFor(listing.briefing, game, side, listing.approach));
    expect(text(r.side)).toContain(`${r.units[0]!.name} — `);
    expect(text(r.side)).toContain(`בין תור ${r.window[0]} לתור ${r.window[1]}`);
    expect(text(other(r.side))).not.toContain(r.units[0]!.name);
    expect(text(other(r.side))).toContain(`ייתכן שתגיע לאויב תגבורת בין תור ${r.window[0]} לתור ${r.window[1]}`);
  });

  it("gives a side its own fire support and nobody else's", () => {
    const listing = SCENARIOS.find((s) => s.id === "telAzekaAssault2")!;
    const { game } = listing.build();
    const friendly = (side: Side) => briefingFor(listing.briefing, game, side, listing.approach).paragraphs[0]!.parts[2]!.lines.join("\n");
    // BLUE alone has the battery (rules decision 95).
    expect(friendly("BLUE")).toContain("סוללת תותחים 155 מ\"מ: 12 משימות אש");
    expect(friendly("RED")).not.toContain("155");
    expect(friendly("RED")).toContain("2 מרגמות 60 מ\"מ: 8 משימות אש של 10 פצצות");
  });

  it("restates paragraph 1's enemy and friendly forces for the side's own order", () => {
    const listing = SCENARIOS[0]!;
    const b = briefingFor(listing.briefing, listing.build().game, "BLUE", listing.approach);
    const s = situationFromBriefing(b);
    expect(s.enemy).toContain(listing.briefing.BLUE.enemy);
    expect(s.friendly).toContain(listing.briefing.BLUE.higher);
  });

  it("tells the attacker of breaching charges only where the map has a house to breach (decision 124)", () => {
    const lines = (id: string) => {
      const listing = SCENARIOS.find((s) => s.id === id)!;
      const { game } = listing.build();
      return briefingFor(listing.briefing, game, game.attackers[0]!, listing.approach).paragraphs[3]!.parts[0]!.lines.join("\n");
    };
    expect(lines("telAzekaAssault")).not.toContain("מטעני פריצה");
    expect(lines("yokneamHouse")).toContain("מטעני פריצה");
  });

  it("promises the defender a cache at the alternate position only if one is prepared", () => {
    const listing = SCENARIOS.find((s) => s.id === "telAzekaAssault")!;
    const b = briefingFor(listing.briefing, listing.build().game, "RED", listing.approach);
    expect(b.paragraphs[3]!.parts[0]!.lines.join(" ")).toContain("ובעמדה החלופית אם הוכנה");
  });

  it("says the order cycle stops new moves, not standing orders (decision 6)", () => {
    const listing = SCENARIOS.find((s) => s.id === "telAzekaAssault")!;
    const text = briefingFor(listing.briefing, listing.build().game, "BLUE", listing.approach).paragraphs[4]!.parts[0]!.lines.join(" ");
    expect(text).toContain("אינו מקבל פקודת תנועה חדשה; פקודות קבע ממשיכות");
    expect(text).not.toContain("אינו זז");
  });
});

describe("when the briefing is on the screen", () => {
  const base = { stage: "planning" as const, showHandoff: false, singlePlayer: false, viewingSide: "BLUE" as Side, read: [] as Side[], openedAgain: false };

  it("opens for each side before it plans, until it has read it", () => {
    expect(briefingShown(base)).toEqual({ reader: "BLUE", open: true });
    expect(briefingShown({ ...base, read: ["BLUE"] })).toEqual({ reader: "BLUE", open: false });
    expect(briefingShown({ ...base, read: ["BLUE"], viewingSide: "RED" })).toEqual({ reader: "RED", open: true });
  });

  it("shows nobody's while the device is between players, even one opened again", () => {
    expect(briefingShown({ ...base, showHandoff: true, openedAgain: true })).toEqual({ reader: null, open: false });
    expect(briefingShown({ ...base, stage: "initiative", openedAgain: true })).toEqual({ reader: null, open: false });
    expect(briefingShown({ ...base, stage: "gameover", openedAgain: true })).toEqual({ reader: null, open: false });
  });

  it("opens again in the battle only when asked, and at the initiative screen only in single-player", () => {
    expect(briefingShown({ ...base, stage: "activation" })).toEqual({ reader: "BLUE", open: false });
    expect(briefingShown({ ...base, stage: "activation", openedAgain: true })).toEqual({ reader: "BLUE", open: true });
    expect(briefingShown({ ...base, stage: "initiative", singlePlayer: true, openedAgain: true })).toEqual({ reader: "BLUE", open: true });
  });
});
