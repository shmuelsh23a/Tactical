import { C2_TABLE, RESUPPLY, SUCCESSION_TURNS, type FireAllotment, type Game, type Side, type Unit } from "../engine/index.js";
import type { BriefingSpec } from "./scenarios/types.js";

export type { BriefingSpec, SideBriefingText } from "./scenarios/types.js";

/**
 * The briefing a side gets before it plans (the author, 2026-12-26: "Each
 * mission should start with a briefing"): its higher headquarters' order to
 * it, in the company OPORD's five paragraphs (ATP 3-21.10 (2026), Fig B-6,
 * paras B-122–B-128; decision 126) — the task organization, then 1 Situation,
 * 2 Mission, 3 Execution, 4 Sustainment, 5 Command and signal.
 *
 * What the game knows exactly is generated from the battle as it is built:
 * the side's own forces, its fire support, its deadline, its reinforcement,
 * its loads and its command groups. What only judgement can say is written
 * per scenario and per side (`BriefingSpec`): the ground, what higher's
 * intelligence knows of the enemy, higher's mission and intent, and the
 * side's own mission. The enemy paragraph is that estimate and nothing else:
 * no enemy force of the battle is read here (decision 13; the author, the
 * same day: "intel estimate", not the enemy's order of battle).
 */

/** One sub-paragraph of a briefing: its letter's heading and its lines. */
export interface BriefingPart {
  heading: string;
  lines: string[];
}

/** One numbered paragraph. */
export interface BriefingParagraph {
  number: number;
  heading: string;
  parts: BriefingPart[];
}

/** A side's briefing, as the screen shows it and the order form takes from it. */
export interface Briefing {
  side: Side;
  /** The task organization: the side's own forces, grouped as they are commanded. */
  taskOrganization: { group: string; units: string[] }[];
  paragraphs: BriefingParagraph[];
}

const WEAPON_HE: Readonly<Record<string, string>> = {
  lightMortar: "מרגמות 60 מ\"מ",
  mortar: "מרגמות 81 מ\"מ",
  heavyMortar: "מרגמות 120 מ\"מ",
  artillery: "סוללת תותחים 155 מ\"מ",
};

const VEHICLE_HE: Readonly<Record<string, string>> = { mbt: "טנק", heavyApc: "נגמ\"ש כבד", lightApc: "נגמ\"ש", soft: "רכב" };

const FORCE_TYPE_HE: Readonly<Record<string, string>> = { irregular: "בלתי סדיר", regular: "סדיר", elite: "עילית" };
const EXPERIENCE_HE: Readonly<Record<string, string>> = { inexperienced: "חסר ניסיון", experienced: "בעל ניסיון", veryExperienced: "מנוסה מאוד" };
const PLATOON_LETTER: Readonly<Record<string, string>> = { A: "א'", B: "ב'", C: "ג'", D: "ד'" };

/** A force of the side as the task organization lists it: its name and what it is. */
function forceLine(u: Unit): string {
  if (u.kind === "vehicle") return `${u.name} — ${VEHICLE_HE[u.vehicle?.vehicleClass ?? "mbt"] ?? "רכב"}, צוות ${u.vehicle?.crew.length ?? 0}`;
  const men = u.soldiers?.length ?? 0;
  const what = u.mediumMg ? " (מקלע בינוני)" : "";
  return `${u.name} — ${men} לוחמים${what}`;
}

/**
 * The platoon a force belongs to where its id says so (`BLUE-1-2` is the
 * first platoon's, `RED-A-MG1` platoon A's); "" for the company's own forces
 * and for a battle whose ids name no platoon (`BLUE-1` is a squad of the one).
 */
function platoonOf(u: Unit): string {
  const parts = u.id.split("-");
  return parts.length >= 3 ? parts[1]! : "";
}

/**
 * The task organization: the commander's own forces first (his command group
 * and what is attached to it), then each platoon's, its command group first.
 */
export function taskOrganization(units: readonly Unit[]): Briefing["taskOrganization"] {
  const groups = new Map<string, Unit[]>();
  for (const u of units) groups.set(platoonOf(u), [...(groups.get(platoonOf(u)) ?? []), u]);
  const keys = [...groups.keys()].sort((a, b) => (a === "" ? -1 : b === "" ? 1 : a < b ? -1 : 1));
  return keys.map((key) => {
    const list = groups.get(key)!;
    const hq = list.find((u) => u.kind === "command");
    const rest = list.filter((u) => u !== hq);
    const group = key ? `מחלקה ${PLATOON_LETTER[key] ?? key}` : hq?.echelon === "company" ? "מפקדת הפלוגה" : "הכוח";
    return { group, units: [...(hq ? [hq] : []), ...rest].map(forceLine) };
  });
}

/** What kind of force the side is, where its scenario says (decision 83): read off its first fighting force. */
function qualityLine(units: readonly Unit[]): string | undefined {
  const q = units.find((u) => u.kind === "infantry")?.quality;
  if (!q) return undefined;
  return `הכוח: ${FORCE_TYPE_HE[q.type] ?? q.type}, ${EXPERIENCE_HE[q.experience] ?? q.experience}.`;
}

/** A side's fire support, as paragraph 1c gives it. */
export function fireSupportLines(allotments: readonly FireAllotment[] | undefined): string[] {
  if (!allotments?.length) return ["אין סיוע אש: נשק הכוח בלבד."];
  return allotments.map((a) => {
    const tubes = a.tubes ? `${a.tubes} ` : "";
    const rounds = a.roundsForEffect ? ` של ${a.roundsForEffect} פצצות` : "";
    return `${tubes}${WEAPON_HE[a.weapon] ?? a.weapon}: ${a.missions} משימות אש${rounds}.`;
  });
}

/**
 * Paragraph 4: what the side carries and how it is resupplied, by the rules
 * the battle is played on (decisions 125 and 127).
 */
function sustainmentLines(own: readonly Unit[], game: Game, attacking: boolean): string[] {
  const lines: string[] = [];
  if (game.ammunition) {
    const man = own.find((u) => u.kind === "infantry" && !u.mediumMg)?.soldiers?.[0];
    if (man?.rounds !== undefined) lines.push(`תחמושת: לכל לוחם ${man.rounds} כדורים ו־${man.grenades ?? 0} רימוני יד; נשק הכיתה כנשאה.`);
    lines.push(
      attacking
        ? `מטמון תחמושת: אחד לכל מחלקה, עד ${RESUPPLY.placeWithinM} מ' מכוחותינו, ${RESUPPLY.attackerCacheLoads} מנות כיתה — נקבע בתכנון.`
        : `מטמוני תחמושת: בעמדה של כל כיתה, ובעמדה החלופית אם הוכנה — מנת כיתה בכל אחד.`,
      `כיתת תחמושת: אחת לכל מחלקה, נושאת ${RESUPPLY.bearerLoads} מנות כיתה — נקבעת בתכנון.`,
    );
  } else {
    lines.push("התחמושת אינה נספרת בקרב זה.");
  }
  // A breach charge goes on a house's wall (decision 124): told only where the map has a house to breach.
  const houses = game.terrain.objects.some((o) => o.kind === "building" && o.footprint.shape === "polygon");
  if (attacking && houses) lines.push(`מטעני פריצה: ${game.breachingCharges} לכיתת הפריצה, אחת לכל מחלקה — נקבעת בתכנון.`);
  return lines;
}

/** Paragraph 5's signal half: how often an order gets through (the פו"ש table, decision 6) and what losing a command group does (decision 55). */
function signalLines(game: Game): string[] {
  const lines: string[] = [];
  if (game.enforceC2) {
    const bands = (force: string) =>
      C2_TABLE.find((p) => p.force === force)!.bands.map((b, i, all) =>
        b.maxRange === Infinity ? `מעבר ל־${all[i - 1]!.maxRange} מ' — כל ${b.value} תורות` : `עד ${b.maxRange} מ' — ${b.value === 1 ? "בכל תור" : `כל ${b.value} תורות`}`,
      );
    lines.push(
      `קצב הפקודות (פו"ש): כיתה ממפקד המחלקה — ${bands("squad").join("; ")}. מחלקה מחפ"ק המ"פ — ${bands("platoon").join("; ")}.`,
      "כוח שאינו יכול לקבל פקודה אינו מקבל פקודת תנועה חדשה; פקודות קבע ממשיכות, ומותר לו לירות ביוזמתו.",
    );
  } else {
    lines.push("כל כוח מקבל פקודה בכל תור.");
  }
  if (game.commandSuccession)
    lines.push(
      `חפ"ק שנפגע: הפיקוד עובר לחפ"ק הבא בתור, אחרי ${SUCCESSION_TURNS} תורות בלי פקודות חדשות ובלי קריאות לאש; פקודות קבע ממשיכות. צד שלא נותר לו חפ"ק אינו נותן פקודות ואינו קורא לאש.`,
    );
  return lines;
}

/**
 * A side's briefing: its higher headquarters' order, from the scenario's
 * written part and the battle as it is built. Read once, before anything has
 * moved: the forces listed are those the side starts with.
 */
export function briefingFor(spec: BriefingSpec, game: Game, side: Side, approach?: "north" | "south" | "east" | "west"): Briefing {
  const text = spec[side];
  const own = game.units.filter((u) => u.side === side);
  const attacking = game.attackers.includes(side);
  const enemySide: Side = side === "BLUE" ? "RED" : "BLUE";
  const reinforcement = game.reinforcements.find((r) => r.side === side);
  const enemyReinforcement = game.reinforcements.find((r) => r.side === enemySide);
  const vehicles = own.filter((u) => u.kind === "vehicle");

  // The time the mission has (decisions 58, 109): against a delay the attacker must break it before it has done its work.
  const by = game.delayUntil ?? game.timeLimit;
  const EDGE_HE = { north: "מצפון", south: "מדרום", east: "ממזרח", west: "ממערב" } as const;

  return {
    side,
    taskOrganization: taskOrganization(own),
    paragraphs: [
      {
        number: 1,
        heading: "מצב",
        parts: [
          { heading: "א. השטח", lines: [spec.terrain] },
          {
            heading: "ב. האויב",
            lines: [
              text.enemy,
              ...(!attacking && approach ? [`כיוון ההתקפה הצפוי: ${EDGE_HE[approach]}.`] : []),
              // Told to both sides before (the picker's brief, decision 122): when the defender may be reinforced.
              ...(enemyReinforcement ? [`ייתכן שתגיע לאויב תגבורת בין תור ${enemyReinforcement.window[0]} לתור ${enemyReinforcement.window[1]}.`] : []),
            ],
          },
          {
            heading: "ג. כוחותינו",
            lines: [
              text.higher,
              ...[qualityLine(own)].filter((l): l is string => !!l),
              "סיוע אש:",
              ...fireSupportLines(game.fireSupport[side]),
              ...(reinforcement
                ? [
                    `תגבורת: ${reinforcement.units.map(forceLine).join("; ")} — צפויה בין תור ${reinforcement.window[0]} לתור ${reinforcement.window[1]}.`,
                    ...(reinforcement.fire?.length ? ["עם התגבורת מתווסף סיוע אש:", ...fireSupportLines(reinforcement.fire)] : []),
                  ]
                : []),
            ],
          },
          {
            heading: "ד. צירופים וגריעות",
            lines: vehicles.length ? [`מצורפים: ${vehicles.map((v) => v.name).join(", ")}.`] : ["אין."],
          },
        ],
      },
      { number: 2, heading: "משימה", parts: [{ heading: "", lines: [missionStatement(text.mission, by)] }] },
      {
        number: 3,
        heading: "ביצוע",
        parts: [
          { heading: "א. כוונת המפקד הממונה", lines: [text.intent] },
          {
            heading: "ב. הוראות תיאום",
            lines: ["לפני הקרב: תכנון המשימה — מטרות רשומות, תצפיות ועמדות."],
          },
        ],
      },
      {
        number: 4,
        heading: "מנהלה",
        parts: [
          {
            heading: "",
            lines: sustainmentLines(own, game, attacking),
          },
        ],
      },
      {
        number: 5,
        heading: "פיקוד וקשר",
        parts: [
          {
            heading: "",
            lines: [...commandLines(own), ...signalLines(game)],
          },
        ],
      },
    ],
  };
}

/**
 * The mission as one sentence, the deadline its "when" (the author,
 * 2026-12-26: an order is worded in the third person future, "הפלוגה
 * תתקדם אל... ותכבוש את יעד... עד ש..."): the written mission's task, then
 * "by the end of turn N", then its purpose. A mission written without a
 * purpose takes the deadline at its end.
 */
export function missionStatement(mission: string, by: number | undefined): string {
  if (by === undefined) return mission;
  const when = ` עד סוף תור ${by}`;
  const purpose = mission.indexOf(", כדי ");
  if (purpose >= 0) return mission.slice(0, purpose) + when + mission.slice(purpose);
  return mission.replace(/\.?\s*$/, `${when}.`);
}

/** Where the side's commanders are: its command groups, the senior first. */
function commandLines(own: readonly Unit[]): string[] {
  const rank = { company: 0, platoon: 1, squad: 2, team: 3 } as Record<string, number>;
  const hqs = own.filter((u) => u.kind === "command").sort((a, b) => (rank[a.echelon] ?? 9) - (rank[b.echelon] ?? 9));
  if (!hqs.length) return ["אין חפ\"ק בכוח: כל כוח בפיקוד מפקדו שבתוכו."];
  const [top, ...rest] = hqs;
  return [`המפקד: ${top!.name}.`, ...(rest.length ? [`מפקדי המשנה: ${rest.map((u) => u.name).join(", ")}.`] : [])];
}

/** The order form's paragraph 1, as the player's own order restates it from higher's (ATP 3-21.10 Fig B-6). */
export function situationFromBriefing(b: Briefing): { enemy: string; friendly: string } {
  const part = (heading: string) => b.paragraphs[0]!.parts.find((p) => p.heading === heading)?.lines.join("\n") ?? "";
  return { enemy: part("ב. האויב"), friendly: part("ג. כוחותינו") };
}

/**
 * Whose briefing the screen may show, and whether it is open (decision 136):
 * nobody's while the device is between players (a handoff, or the initiative
 * screen in hotseat) or once the battle is over; before it plans, each side's
 * until it has read it; after that, when it opens it again.
 */
export function briefingShown(s: {
  stage: "planning" | "initiative" | "activation" | "gameover";
  showHandoff: boolean;
  /** Single-player: there is nobody to hand the device to. */
  singlePlayer: boolean;
  viewingSide: Side;
  read: readonly Side[];
  openedAgain: boolean;
}): { reader: Side | null; open: boolean } {
  const reader = !s.showHandoff && !(s.stage === "initiative" && !s.singlePlayer) && s.stage !== "gameover" ? s.viewingSide : null;
  return { reader, open: reader !== null && (s.openedAgain || (s.stage === "planning" && !s.read.includes(reader))) };
}
