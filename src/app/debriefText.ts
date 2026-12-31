import { squareHe } from "./gridSquare.js";
import { BOUNDARY_ASK_AGAIN_TURNS, type BoundaryAnswer, type BoundaryRequest, type PhaseLineEvent } from "./drill.js";
import type { IntentNote } from "./orderCommander.js";
import type { TriggerLineEvent } from "./company.js";
import { GO_ASKED_EVERY, LOA_RANGE_M, type HoldRelease, type MeasureKind, type OrderProblem, type OrderProblemCode } from "./order.js";
import {
  ASSAULT_RANGE_M,
  turnsOfWork,
  TUNNEL_REFUSAL,
  MAX_REGISTERED_TARGETS_PER_WEAPON,
  OBSERVATION_SECTOR,
  PREPARED_POSITION_REACH_M,
  SMOKE_GRENADE_THROW_M,
  SMOKE_REFUSAL,
  RESUPPLY,
  sectorBonus,
  type BelowMoveReport,
} from "../engine/index.js";
import type {
  AmmunitionReport,
  DisengagementPlan,
  InteriorPlan,
  InteriorReport,
  ActionOutcome,
  ChargeWorkReport,
  CoveringFireResult,
  ForceMoraleState,
  MoraleReport,
  MoraleState,
  SuppressionLevel,
  Facing,
  Mine,
  GameRecording,
  MovementMode,
  ObservationSector,
  RecordedAction,
  Side,
  StandingOrder,
  StandingOrderExecution,
} from "../engine/index.js";
import { RecordingLoadError, type LoadProblem } from "./recordingFile.js";
import type { SessionProblem } from "./session.js";
import { forceOrPlatoonHe, platoonHe } from "./platoonName.js";

/** Hebrew phase names, matching the ones the hotseat UI uses. */
const phaseHe: Record<string, string> = {
  initiative: "יוזמה",
  intel: "מודיעין",
  targeting: "סימון מטרות",
  resolvePriorArty: "פתרון ארטילריה",
  movement: "תנועה",
  combat: "ירי",
  summary: "סיכום",
};

/** A reinforcement come onto the map (decision 122), told to its own side: who came, by name. */
export function reinforcementHe(names: readonly string[]): string {
  return `הגיעה תגבורת: ${names.join(", ")}`;
}

/** A weapon's Hebrew name, as the log and the debrief word it. */
export function weaponName(key: string): string {
  return term(weaponHe, key);
}

const weaponHe: Record<string, string> = {
  smallArms: 'נק"ל',
  sustainedMg: "מקלע מקביל",
  // The 81 mm named by its calibre beside the 60 and 120 mm (rules decision 93).
  mortar: "מרגמה 81",
  lightMortar: "מרגמה 60",
  heavyMortar: "מרגמה 120",
  artillery: "ארטילריה",
  tankRound: "פגז טנק",
  grenade: "רימון",
  rifleGrenade: "רימון רובה",
  rpgVsInfantry: 'רק"ק נגד חי"ר',
  rpgVsArmor: 'רק"ק נגד רק"מ',
};

const gaitHe: Record<MovementMode, string> = { normal: "קצב רגיל", run: "ריצה" };

const term = (dict: Record<string, string>, key: string) => dict[key] ?? key;

/**
 * An engine refusal a player can meet while planning or calling fire (rules
 * decisions 37 and 38), in the player's language. The engine words its
 * refusals for whoever calls it; these are said here once, like `reasonHe`.
 */
export function planningRefusalHe(message: string): string {
  if (/the most it may/.test(message)) return `נרשם המספר המרבי של מטרות (${MAX_REGISTERED_TARGETS_PER_WEAPON}) לאמצעי זה`;
  if (/already has its alternate/.test(message)) return "לכוח כבר הוכנה עמדה חלופית";
  if (/breach squad\(s\), one a platoon/.test(message)) return "כבר נקבעו כיתות פריצה — אחת לכל מחלקה";
  // Ammunition in planning (decision 127).
  if (/cache\(s\), one a platoon/.test(message)) return "כבר הוצבו מטמוני תחמושת — אחד לכל מחלקה";
  if (/a cache goes within/.test(message)) return `מטמון תחמושת מוצב עד ${RESUPPLY.placeWithinM} מ' מכוח שלך`;
  if (/a defender's caches are at its positions/.test(message)) return "מטמוני המגן מוצבים מעצמם בעמדות הכיתות ובעמדותיהן החלופיות";
  if (/bearer squad\(s\), one a platoon/.test(message)) return "כבר נקבעו כיתות תחמושת — אחת לכל מחלקה";
  if (/bearers are a squad/.test(message)) return "כיתת תחמושת היא כיתת חי\"ר";
  if (/breach squad$/.test(message)) return "הכיתה היא כיתת הפריצה של המחלקה";
  if (/does not count ammunition/.test(message)) return "במשחק זה התחמושת אינה נספרת";
  if (/a breach element is a squad/.test(message)) return "כיתת פריצה היא כיתת חי\"ר";
  if (/must be more than/.test(message)) return `עמדה חלופית חייבת להיות במרחק של יותר מ-${PREPARED_POSITION_REACH_M} מ' מהכוח`;
  if (/is a vehicle/.test(message)) return "רכב אינו מוצב כתצפית ואינו מכין עמדה";
  if (/and above/.test(message)) return "האמצעי אינו בסמכות הדרג";
  if (/fire missions left/.test(message)) return "לא נותרו משימות אש לאמצעי זה";
  if (/mission planning/.test(message)) return "זה נקבע בתכנון המשימה, לפני התור הראשון";
  if (message === SMOKE_REFUSAL.noThrower) return `אין לוחם שלנו במרחק הטלה (${SMOKE_GRENADE_THROW_M} מ') מהמקום`;
  if (message === SMOKE_REFUSAL.noLauncher) return "אין מטולאי שלנו בטווח רימון רובה מהמקום";
  return message;
}

/**
 * A force's ammunition as its own side reads it (decision 127): the share of
 * a full load its fit men hold, and whether it conserves. Never the enemy's.
 */
export function ammoHe(state: { rounds: number; full: number; conserving: boolean } | undefined): string {
  if (!state || state.full === 0) return "";
  if (state.rounds === 0) return " · אזלה התחמושת";
  const pct = Math.round((100 * state.rounds) / state.full);
  return ` · תחמ' ${pct}%${state.conserving ? " (חוסך באש)" : ""}`;
}

/** The full count, for a force's tooltip (decision 127). */
export function ammoDetailHe(state: { rounds: number; full: number; grenades: number; rifleGrenades: number; rockets: number } | undefined): string {
  if (!state) return "";
  return `כדורים ${state.rounds}/${state.full} · רימוני יד ${state.grenades} · רימוני רובה ${state.rifleGrenades} · רקטות ${state.rockets}`;
}

/** What ammunition did as the turn closed, worded for the side it is about (decision 127). */
export function ammunitionHe(report: AmmunitionReport, name: (id: string) => string): string | undefined {
  switch (report.kind) {
    case "sharedOut":
      return undefined; // the squad leader's routine: not worth a line
    case "refilled": {
      const d = report.drawn;
      const what = [d.rounds ? `${d.rounds} כדורים` : "", d.grenades ? `${d.grenades} רימונים` : "", d.rifleGrenades ? `${d.rifleGrenades} רימוני רובה` : "", d.rockets ? `${d.rockets} רקטות` : ""].filter(Boolean).join(", ");
      return `${name(report.unitId)} התחמש ${report.from === "cache" ? "ממטמון" : `מ${name(report.sourceId)}`}: ${what}`;
    }
    case "cacheEmpty":
      return "מטמון תחמושת התרוקן";
    case "cacheTaken":
      return `${name(report.by)} מצא מטמון תחמושת של האויב ולקח אותו`;
    case "cacheLost":
      return `${name(report.by)} הגיע למטמון התחמושת — המטמון איננו`;
  }
}

/** A shot's misses on the firer's own men (decision 133), for the firer's side: its own men, so told exactly. */
export function friendlyFireHe(firer: string, friend: string, hits: number, casualties: number): string {
  return `ירי דו-צדדי: ${firer} פגע ב${friend} — ${hits} פגיעות, ${casualties} נפגעים`;
}

/** What a shot would risk of our own forces (decision 133), for the fire card: the friends its misses can reach, likeliest first. */
export function friendlyRiskHe(names: readonly string[]): string {
  return `סכנת ירי דו-צדדי — בקרבת המטרה או קו הירי: ${names.join(", ")}`;
}

/**
 * The shots an activation's forces could not take, one line a reason, the
 * forces named once each in the order they tried: a computer-played phase
 * otherwise wrote a "X: אין קו ראייה" line for every one of them (handoff,
 * 2026-12-25). For the firer's own side only, as each line was.
 */
export function refusedShotsHe(refused: readonly { name: string; reason?: string }[]): string[] {
  const byReason = new Map<string, string[]>();
  for (const { name, reason } of refused) {
    const said = reasonHe(reason);
    const names = byReason.get(said) ?? [];
    if (!names.includes(name)) names.push(name);
    byReason.set(said, names);
  }
  return [...byReason].map(([said, names]) => `${names.join(", ")}: ${said}`);
}

/**
 * An assault that fired nothing, in words: going in after an enemy in a
 * building (decision 96), or down a buried bunker's portal after him
 * (decision 137; the author, 2026-12-31), or over a trench's side
 * (question 14 (c)), or why it was not made.
 */
export function assaultNotMadeHe(r: { reason?: string; below?: true; trench?: true }): string {
  if (r.reason === "goes inside" && r.below) return "יורד אל הבונקר הקבור — הקרב מתחת לקרקע";
  if (r.reason === "goes inside" && r.trench) return "נכנס אל התעלה מעל דופנה — הקרב בתוכה";
  return reasonHe(r.reason);
}

/**
 * Why an action or an order came to nothing, in Hebrew. Shared by the live log
 * and the debrief so a refusal reads the same in both — the engine's reasons
 * are English identifiers and are never shown raw.
 */
export function reasonHe(reason?: string): string {
  switch (reason) {
    // …a shot that could not be taken
    case "out of range":
      return "מחוץ לטווח";
    case "no line of sight":
      return "אין קו ראייה";
    case "small arms ineffective vs armour":
      return "נשק קל לא יעיל מול שריון";
    case "below minimum range":
      return "מתחת לטווח מינימלי";
    case "no fit shooters":
      return "אין יורים כשירים";
    case "out of assault range":
      return `מחוץ לטווח הסתערות (${ASSAULT_RANGE_M}מ')`;
    case "cannot assault armour":
      return "לא ניתן להסתער על שריון";
    case "attacker is neutralised":
      return "הכוח מנוטרל";
    case "holding fire":
      return "הכוח בפקודת אחזקת אש";
    case "holding covering fire":
      return "הכוח בחיפוי — הפעולה לתור זה נוצלה";
    case "out of ammunition":
      return "אזלה התחמושת";
    case "masked by our own forces":
      return "האש חסומה — כוחותינו בקו הירי";
    case "no charges left":
      return "לא נותרו מטענים";
    // …an order that could not be carried out
    case "neutralised":
      return "מנוטרל";
    case "fighting inside a building":
      return "נלחם בתוך מבנה";
    case "fighting in a trench":
      return "נלחם בתוך תעלה";
    case "no way in from the roof":
      return "אין דרך פנימה מהגג: אין במבנה מדרגות";
    case "the fight inside went in from the roof":
      return "הקרב במבנה נכנס מהגג: אין הצטרפות דרך הדלת";
    case "goes inside":
      return "נכנס אל המבנה — הקרב בפנים";
    case "hit last turn":
      return "נפגע — לא יכול לנוע";
    case "grade too steep":
      return "המדרון תלול מדי לרכב";
    case "no movement left":
      return "מיצה את התנועה בתור זה";
    case "already acted":
      return "כבר ביצע פעולה בשלב הירי";
    case "target gone":
      return "המטרה אינה עוד";
    case "could not fire":
      return "לא ניתן לירות";
    // …a charge that could not be started (rules decision 16)
    case "not a charge-laying force":
      return "כוח זה אינו מניח מטענים";
    case "no such building":
      return "אין מבנה כזה";
    case "no wall to breach on that face":
      return "אין קיר לפרוץ בצד זה של המבנה";
    case "too far from the wall":
      return "רחוק מהקיר — מטען פריצה מוצב מטווח ההסתערות";
    case "already breached":
      return "כבר יש מטען פריצה או פרצה במבנה הזה";
    case "inside the building":
      return "מטען פריצה מוצב מבחוץ, לא מתוך המבנה";
    case "a bunker is gone into by its exit":
      return "קירות הבונקר מבוצרים — נכנסים בו רק בפתח היציאה";
    case "no breaching charge":
      return "אין לכוח מטען פריצה — רק לכיתת הפריצה או להנדסה";
    case "no one left to lay it":
      return "אין מי שיניח את המטען";
    case "already moved this turn":
      return "כבר נע בתור זה — הנחת מטען דורשת תור שלם";
    case "was hit this turn":
      return "נפגע בתור זה — לא ניתן להתחיל עבודה";
    case "out of the order cycle":
      return "מחוץ למחזור הפקודות";
    case "not a coaxial weapon":
      return "ירי מקביל — למקלע המקביל של רכב משוריין בלבד";
    // …morale (rules decision 19)
    case "routing":
      return "הכוח נשבר ונסוג בבהלה — אינו מקבל פקודות";
    case "surrendered":
      return "הכוח נכנע";
    case "withdrawing":
      return "הכוח בנסיגה — אינו פותח באש";
    case "pinned":
      return "מרותק תחת אש — יכול רק לסגת";
    case "heads down":
      return "מרותק תחת אש — ראשים למטה, המטרה רחוקה מדי";
    // …a tunnel (decision 137)
    case TUNNEL_REFUSAL.below:
      return "הכוח מתחת לקרקע — אינו פועל על המפה";
    case TUNNEL_REFUSAL.enemyBelow:
      return "האויב מתחת לקרקע — יש לטהר את המנהרה";
    case TUNNEL_REFUSAL.noPortal:
      return "אין פיר כזה";
    case TUNNEL_REFUSAL.unknownPortal:
      return "הפיר אינו ידוע לנו";
    case TUNNEL_REFUSAL.sealed:
      return "הפיר אטום";
    case TUNNEL_REFUSAL.ownTunnel:
      return "המנהרה שלנו";
    case TUNNEL_REFUSAL.tooFar:
      return `רחוק מדי מהפיר (עד ${ASSAULT_RANGE_M}מ')`;
    case TUNNEL_REFUSAL.notInfantry:
      return "רק כוח רגלי יורד למנהרה";
    case TUNNEL_REFUSAL.notPlayed:
      return "במשחק זה אין קרב בשטח סגור";
    case TUNNEL_REFUSAL.fightingBelow:
      return "האויב כבר נלחם במנהרה";
    case TUNNEL_REFUSAL.notPassable:
      return "רק במנהרה שלנו, או בזו שטיהרנו";
    case TUNNEL_REFUSAL.samePortal:
      return "זה הפיר שהכוח יורד בו";
    default:
      return reason ?? "לא ניתן לבצע";
  }
}

/** Force names by id, read out of the recording's own setup actions. */
export function unitNames(recording: GameRecording): Map<string, string> {
  const names = new Map<string, string>();
  for (const action of recording.actions) {
    if (action.kind === "addUnit") names.set(action.unit.id, action.unit.name);
  }
  // A force that came during the battle (decision 122) is named as the others are.
  for (const r of recording.reinforcements ?? []) for (const u of r.units) names.set(u.id, u.name);
  return names;
}

/** Where a thing is, as the map names it: "בריבוע ח5" (`gridSquare.ts`). */
const at = (p: { x: number; y: number }) => `ב${squareHe(p)}`;

/**
 * Covering fire that answered an action (rules decision 18), for the reader
 * who owns the force that fired or the force that was fired on — the lens
 * decides which of those the reader is, and a shot nobody of his was part of
 * never reaches him.
 */
export function coveringFireHe(
  shot: CoveringFireResult,
  who: (id: string) => string,
  exact: boolean,
): string {
  const trigger =
    shot.trigger === "move" ? "בתנועה" : shot.trigger === "fire" ? "בפתיחת אש" : "בהסתערות";
  if (!shot.result.fired) return `${who(shot.coveringId)} בחיפוי — ${reasonHe(shot.result.reason)}`;
  return (
    `${who(shot.coveringId)} מחפה — אש על ${who(shot.targetId)} ${trigger} ` +
    `(${term(weaponHe, shot.weapon)}), ${casualtyReport(shot.result.newCasualties, exact)}`
  );
}

/** What a charge is called, by kind. */
export const chargeHe = (type: Mine["type"] | "breach" | "seal") =>
  type === "seal" ? "אטימת פיר" : type === "breach" ? "מטען פריצה" : type === "antiTank" ? 'מטען נ"ט' : 'מטען נ"א';

/** A face of a house, by the compass (decision 124). */
export const facingHe: Record<Facing, string> = { north: "הצפוני", east: "המזרחי", south: "הדרומי", west: "המערבי" };

/**
 * What became of a force's charge-laying work, in Hebrew (rules decision 16).
 * Shared by the live log and the debrief, so the two read the same.
 */
export function chargeWorkHe(
  report: ChargeWorkReport,
  name: string,
  /**
   * Whether to say **where**. Both readers now do, and both are filtered to
   * the reader's own forces — the debrief always was, and the live log became
   * so under rules decision 17. The option is kept because a *shared* reader
   * could exist again (an umpire's ticker at the table, a spectator view), and
   * a charge's position is the first thing such a reader must not print.
   */
  opts: { where?: boolean } = {},
): string {
  const where = opts.where === false ? "" : ` ${at(report.position)}`;
  // Sealing a portal (decision 137).
  if (report.type === "seal") {
    if (report.sealed) return `${name} אטם את הפיר${where} — אין עוד דרך בו פנימה או החוצה`;
    const lost = report.interrupted === "moved" ? "זז ממקומו" : report.interrupted === "fought" ? "פתח באש" : report.interrupted === "neutralized" ? "נוטרל" : "נפגע";
    return `${name} הפסיק לאטום את הפיר — ${lost}, העבודה אבדה`;
  }
  if (report.mine) return `${name} סיים להניח ${chargeHe(report.type)}${where}`;
  if (report.placed && report.breach) return `${name} הציב מטען פריצה בקיר ${facingHe[report.breach.facing]} — יופעל עם ההסתערות פנימה`;
  if (report.breach) {
    const lost = report.interrupted === "gone" ? "המבנה נהרס או נפרץ בינתיים" : report.interrupted === "moved" ? "זז ממקומו" : report.interrupted === "fought" ? "פתח באש" : report.interrupted === "neutralized" ? "נוטרל" : "נפגע";
    return `${name} הפסיק להציב מטען פריצה בקיר ${facingHe[report.breach.facing]} — ${lost}, העבודה אבדה`;
  }
  const why =
    report.interrupted === "moved"
      ? "זז ממקומו"
      : report.interrupted === "fought"
        ? "פתח באש"
        : report.interrupted === "neutralized"
          ? "נוטרל"
          : "נפגע";
  return `${name} הפסיק להניח ${chargeHe(report.type)} — ${why}, העבודה אבדה`;
}

/** A soldier's state, as his own side sees it (rules decision 19: states, not numbers). */
export const moraleStateHe: Record<MoraleState, string> = {
  steady: "יציב",
  wavering: "מהסס",
  shaken: "מעורער",
  broken: "שבור",
  heroic: "גיבור",
};

/** A force's state, aggregated from its men. */
export const forceMoraleHe: Record<ForceMoraleState, string> = {
  steady: "יציב",
  wavering: "מהסס",
  shaken: "מעורער",
  broken: "נשבר",
  routing: "נסוג בבהלה",
  surrendered: "נכנע",
};

export const suppressionHe: Record<SuppressionLevel, string> = {
  none: "",
  suppressed: "מדוכא — חצי קצב, דיוק ירוד",
  pinned: "מרותק — נע רק בנסיגה",
};

/**
 * What morale did to a force as the turn closed (rules decision 19). `own` is
 * whether the reader owns the force: the enemy is only ever shown what can be
 * *watched* — a force running, or giving itself up — and never how many of
 * its men broke, or that a hero stood up among them.
 */
export function moraleReportHe(report: MoraleReport, who: (id: string) => string, own: boolean): string | null {
  const name = who(report.unitId);
  const n = report.soldiers ?? 0;
  switch (report.kind) {
    case "routed":
      return own ? `${name} נשבר — נסוג בבהלה אל המפקד` : `${name} נראה נסוג בבהלה`;
    case "surrendered":
      return own ? `${name} נשבר תחת האויב ונכנע` : `${name} נראה נכנע`;
    case "broke":
      if (!own) return null;
      return n === 1 ? `${name}: לוחם אחד נשבר` : `${name}: ${n} לוחמים נשברו`;
    case "heroic":
      return own ? `${name}: לוחם עמד בגבורה במקום להישבר` : null;
    case "rallied":
      if (!own) return null;
      return `${name}: ${n === 1 ? "לוחם אחד חזר" : `${n} לוחמים חזרו`} ללחימה${
        report.rallierId && report.rallierId !== report.unitId ? ` (ארגון מחדש בידי ${who(report.rallierId)})` : ""
      }`;
    case "recovered":
      return own ? `${name} התארגן מחדש — שב לפיקוד` : null;
    default: {
      const never: never = report.kind;
      throw new Error(`Unhandled morale report: ${String(never)}`);
    }
  }
}

/**
 * The eight points of the compass a bearing falls in. The engine measures a
 * sector in degrees off +x, which is the right thing for arithmetic and the
 * wrong thing to read: a commander is told to watch the north-east, not 47°.
 */
const COMPASS_HE = [
  "מזרח",
  "צפון-מזרח",
  "צפון",
  "צפון-מערב",
  "מערב",
  "דרום-מערב",
  "דרום",
  "דרום-מזרח",
];

/**
 * A sector of observation in words (rules decision 14). The map's y grows
 * *downward*, so a bearing of 90° points down the screen — south.
 *
 * The bearing is folded into [0, 360) first. The engine normalises what it
 * stores, but this also narrates recorded actions, which carry whatever the
 * caller passed — and a negative index into `COMPASS_HE` is a compass point
 * that does not exist.
 */
export function describeSector(sector: ObservationSector): string {
  const bearing = ((sector.bearing % 360) + 360) % 360;
  return `${compassHe(bearing)} (${Math.round(bearing)}°, ${Math.round(sector.width)}°)`;
}

/** The compass point a bearing (degrees off +x, the map's y down) falls in. */
export function compassHe(bearing: number): string {
  const b = ((bearing % 360) + 360) % 360;
  return COMPASS_HE[Math.round((360 - b) / 45) % 8] ?? "";
}

/** What a sector is worth, in the percentages the player is being offered. */
export function sectorWorthHe(sector: ObservationSector): string {
  const bonus = sectorBonus(sector.width);
  if (bonus === 0) return "תצפית לכל הכיוונים";
  return (
    `+${Math.round(bonus * 100)}% בגזרה, ` +
    `-${Math.round(OBSERVATION_SECTOR.outsidePenalty * 100)}% מחוצה לה`
  );
}

/** Look a force's name up by id, falling back to the id itself. */
export type NameOf = (id: string) => string;

/**
 * What the reader of a line is entitled to know about a force. The umpire
 * knows everything; a side knows its own forces and whatever it has picked up
 * (see [`debriefView.ts`](./debriefView.ts)).
 */
export interface Lens {
  /** True for a force the reader owns. */
  isOwn(unitId: string): boolean;
  /** True for a force the reader owns or holds a contact on. */
  mayKnow(unitId: string): boolean;
  /**
   * Which side is reading — **`null` is the umpire**, and it is required so
   * that it has to be said. Some disclosures belong to a *side* rather than to
   * a force and no unit id carries them: how far a round fell from its aim
   * point, and the difference between "entitled to the whole picture" and
   * "entitled to count its own dead" (rules decision 17). A lens that could
   * leave this out would default to the umpire, which is the omission-defaults-
   * to-visible trap the `RecordedAction` switches exist to prevent.
   */
  side: Side | null;
}

/** The umpire's lens — ground truth, which is what the engine returns. */
export const FULL_VIEW: Lens = { isOwn: () => true, mayKnow: () => true, side: null };

/**
 * What one side may read of **another side's standing-order step** (rules
 * decision 17). A step is one decision covering many forces, so it is filtered
 * execution by execution rather than whole:
 *
 * - **Being fired on is always known** (rules decision 13) — an engagement that
 *   landed on the reader's own force crosses, whatever it had detected. This is
 *   the hole the live-log work turned up: the whole step used to be hidden from
 *   the enemy, so a force shot at under a standing order was never told.
 * - Its own forces, always; a bound or a shot by a force it was watching; and
 *   never a refusal, which is the other side's own bookkeeping.
 */
export function executionVisibleTo(done: StandingOrderExecution, lens: Lens): boolean {
  if (done.engaged && lens.isOwn(done.engaged.targetId)) return true;
  if (lens.isOwn(done.unitId)) return true;
  if (!done.moved && !done.engaged) return false;
  return lens.mayKnow(done.unitId);
}

/**
 * What a round did to the building it struck (rules decision 76), and
 * whether it went in through a window, a slit or the roof (decision 77).
 * A building is ground both sides look at, so the words are the same for
 * every reader. Said once, when the state changes.
 */
export function structureHe(strike: { state: "intact" | "damaged" | "rubble"; changed: boolean } | undefined): string {
  if (!strike || !strike.changed || strike.state === "intact") return "";
  return strike.state === "rubble" ? " · המבנה קרס להריסות" : " · המבנה נפגע";
}

/**
 * The men a building killed when it came down (2026-10-03), to a reader
 * entitled to hear of each force: exact for its own, a report otherwise,
 * nothing of a force it may not know of.
 */
export function crushedHe(
  strike: { crushed?: { unitId: string; casualties: number }[] } | undefined,
  who: (id: string) => string,
  lens: Lens,
): string {
  const umpire = lens.side == null;
  return (strike?.crushed ?? [])
    .filter((c) => lens.mayKnow(c.unitId))
    .map((c) => ` · ${who(c.unitId)} נקבר בהריסות — ${casualtyReport(c.casualties, umpire || lens.isOwn(c.unitId))}`)
    .join("");
}

/** A round that burst inside, among the men (rules decision 77). */
export function criticalHe(criticals: number | undefined, how: "window" | "roof"): string {
  if (!criticals) return "";
  const where = how === "roof" ? "חדר דרך הגג" : "חדר דרך חלון או חרך";
  return criticals > 1 ? ` · ${criticals} פגזים ${where}` : ` · ${where}`;
}

/**
 * What movement under the map did as a turn closed (decision 137, question
 * 5), as its own side reads it.
 */
export function belowMoveHe(report: BelowMoveReport, name: string): string {
  const where = report.at ? ` ב${squareHe(report.at)}` : "";
  switch (report.kind) {
    case "down":
      return `${name} ירד למנהרה בפיר${where}`;
    case "up":
      return `${name} עלה מהמנהרה בפיר${where}`;
    case "met":
      return `${name} נתקל באויב במנהרה — נשאר על פני הקרקע בפיר${where}`;
    case "shutIn":
      return `${name} לכוד מתחת לקרקע — כל הפירים נאטמו`;
    case "notDown":
      // Out of reach of its portal, or (with the portal named) no way through the tunnel from it.
      return report.portalId ? `${name} לא ירד למנהרה — אין דרך במנהרה מהפיר${where} אל יעדו` : `${name} לא ירד למנהרה — לא היה בטווח פיר בסוף התור`;
  }
}

/** The same, as the enemy who saw the force come up reads it (question 4): a portal, not who. */
export function belowSeenHe(report: BelowMoveReport): string {
  return `אויב עלה מפיר מנהרה${report.at ? ` ב${squareHe(report.at)}` : ""}`;
}

/**
 * What a fight below ground did this turn (decision 137), as one side reads
 * it: `interiorReportHe`'s rules, in a tunnel's words. The traps are the
 * defender's: the attacker reads those it found, both those that went off.
 */
function tunnelReportHe(
  report: InteriorReport,
  names: (ids: string[]) => string,
  reader: Side | null,
  attacking: boolean,
  losses: string,
  own: (ids: string[]) => string,
): string {
  const parts = [
    report.began
      ? reader == null
        ? `קרב במנהרה: ${own(report.attackerUnits)} ירד אל ${own(report.defenderUnits) || "המנהרה"}`
        : attacking
          ? `קרב במנהרה: ${names(report.attackerUnits)} ירד למנהרה של האויב`
          : `קרב במנהרה: האויב ירד אל ${names(report.defenderUnits) || "המנהרה"}`
      : "קרב במנהרה",
    `${report.roomsCleared}/${report.rooms} מעברים טוהרו`,
    losses,
  ];
  if (report.joined?.length) parts.splice(1, 0, reader == null || attacking ? `${names(report.joined)} הצטרף לקרב במנהרה` : "כוח אויב נוסף ירד למנהרה");
  if (report.traps?.found && (reader == null || attacking)) parts.push(`${report.traps.found} מלכודות נמצאו ונוטרלו`);
  if (report.traps?.fired) parts.push(`${report.traps.fired} מלכודות הופעלו`);
  if (report.defendersWithdrew > 0) parts.push(`${report.defendersWithdrew} ממגיני המנהרה נסוגו בפיר אחר`);
  if (report.attackersWithdrew > 0) parts.push(`${report.attackersWithdrew} מהתוקפים עלו מן המנהרה`);
  if (report.defendersYielded) {
    parts.push(reader == null || !attacking
      ? `${report.defendersYielded} ממגיני המנהרה נכנעו`
      : report.defendersYielded <= 2 ? "מגינים בודדים נכנעו" : report.defendersYielded <= 5 ? "מספר מגינים נכנעו" : "מגינים רבים נכנעו"); // casualtyReport's bands
  }
  if (report.brokeOff !== undefined) {
    const ownBroke = reader === report.brokeOff;
    const defenderBroke = report.brokeOff !== report.attackerSide;
    parts.push(defenderBroke
      ? (ownBroke ? "כוחותינו במנהרה נכנעו" : "מגיני המנהרה נכנעו")
      : (ownBroke ? "כוחותינו עלו מן המנהרה" : "התוקפים עלו מן המנהרה"));
  } else if (report.outcome === "cleared") parts.push("המנהרה טוהרה");
  if (report.outcome === "repulsed" && report.brokeOff === undefined) parts.push("התקיפה במנהרה נהדפה");
  if (report.outcome === "standoff") parts.push("הקרב במנהרה נעצר");
  return parts.join(" · ");
}

/**
 * A trench's fight (decision 137, question 14 (c)), told as Enter a Trench
 * tells it: segments, not rooms, and the foothold.
 */
function trenchReportHe(
  report: InteriorReport,
  names: (ids: string[]) => string,
  reader: Side | null,
  attacking: boolean,
  losses: string,
  own: (ids: string[]) => string,
): string {
  const parts = [
    report.began
      ? reader == null
        ? `קרב בתעלה: ${own(report.attackerUnits)} נכנס אל ${own(report.defenderUnits) || "התעלה"}`
        : attacking
          ? `קרב בתעלה: ${names(report.attackerUnits)} נכנס לתעלה שבידי האויב`
          : `קרב בתעלה: האויב נכנס אל ${names(report.defenderUnits) || "התעלה"}`
      : "קרב בתעלה",
    `${report.roomsCleared}/${report.rooms} קטעים טוהרו`,
    losses,
  ];
  if (report.joined?.length) parts.splice(1, 0, reader == null || attacking ? `${names(report.joined)} הצטרף לקרב בתעלה` : "כוח אויב נוסף נכנס לתעלה");
  if (report.counterattacked?.length) parts.splice(1, 0, reader == null || !attacking ? `${names(report.counterattacked)} פתח בהתקפת נגד בתעלה` : "האויב פתח בהתקפת נגד בתעלה");
  // Step 7 of the drill: "the foothold is secure" — both sides know where the enemy is in the trench.
  if (report.foothold) parts.splice(1, 0, reader == null || attacking ? "נתפסה דריסת רגל בתעלה" : "האויב תפס דריסת רגל בתעלה");
  if (report.defendersWithdrew > 0) parts.push(`${report.defendersWithdrew} ממגיני התעלה נסוגו ממנה`);
  if (report.attackersWithdrew > 0) parts.push(`${report.attackersWithdrew} מהתוקפים יצאו מן התעלה`);
  if (report.defendersYielded) {
    parts.push(reader == null || !attacking
      ? `${report.defendersYielded} ממגיני התעלה נכנעו`
      : report.defendersYielded <= 2 ? "מגינים בודדים נכנעו" : report.defendersYielded <= 5 ? "מספר מגינים נכנעו" : "מגינים רבים נכנעו"); // casualtyReport's bands
  }
  if (report.brokeOff !== undefined) {
    const ownBroke = reader === report.brokeOff;
    const defenderBroke = report.brokeOff !== report.attackerSide;
    parts.push(defenderBroke
      ? (ownBroke ? "כוחותינו בתעלה נכנעו" : "מגיני התעלה נכנעו")
      : (ownBroke ? "כוחותינו יצאו מן התעלה" : "התוקפים יצאו מן התעלה"));
  } else if (report.outcome === "cleared") parts.push("התעלה טוהרה");
  if (report.outcome === "repulsed" && report.brokeOff === undefined) parts.push("התקיפה בתעלה נהדפה");
  if (report.outcome === "standoff") parts.push("הקרב בתעלה נעצר");
  return parts.join(" · ");
}

/**
 * What a fight inside a building did this turn (rules decision 96), as one
 * side reads it: its own losses counted, the enemy's reported (decision 13).
 * `reader` null is the umpire, who counts both. Both sides were in the
 * fight, so both are told of it.
 */
export function interiorReportHe(report: InteriorReport, nameOf: (id: string) => string, reader: Side | null): string {
  const names = (ids: string[]) => ids.map(nameOf).join(", ");
  const attacking = reader === report.attackerSide;
  const ownOut = attacking ? report.attackersOut : report.defendersOut;
  const enemyOut = attacking ? report.defendersOut : report.attackersOut;
  const losses =
    reader == null
      ? `תוקף: ${casualtyReport(report.attackersOut, true)}, מגן: ${casualtyReport(report.defendersOut, true)}`
      : `שלנו: ${casualtyReport(ownOut, true)}, האויב: ${casualtyReport(enemyOut, false)}`;
  // Only the reader's own forces by name: which of the enemy's are inside is
  // what the fight teaches him room by room, not what the log tells him.
  const own = (ids: string[]) => (reader == null ? names(ids) : "");
  // A fight below ground (decision 137) is told as a tunnel's: passages, not rooms.
  if (report.buildingId.startsWith("tunnel:")) return tunnelReportHe(report, names, reader, attacking, losses, own);
  if (report.buildingId.startsWith("trench:")) return trenchReportHe(report, names, reader, attacking, losses, own);
  const parts = [
    report.began
      ? reader == null
        ? `קרב בתוך מבנה: ${own(report.attackerUnits)} נכנס אל ${own(report.defenderUnits) || "המבנה"}`
        : attacking
          ? `קרב בתוך מבנה: ${names(report.attackerUnits)} נכנס למבנה שבידי האויב`
          : `קרב בתוך מבנה: האויב נכנס אל ${names(report.defenderUnits) || "המבנה"}`
      : "קרב בתוך מבנה",
    `${report.roomsCleared}/${report.rooms} חדרים טוהרו`,
    losses,
  ];
  // The way in, when it was a breach (decision 124): both sides know a wall was blown, or the hole gone in by.
  if (report.breached) {
    const wall = `בקיר ${facingHe[report.breached.facing]}`;
    parts.splice(1, 0, report.breached.blown
      ? (reader == null || attacking ? `מטען הפריצה הופעל — נכנסו דרך פרצה ${wall}` : `האויב פרץ את הקיר ${facingHe[report.breached.facing]} ונכנס דרכו`)
      : `הכניסה דרך הפרצה ${wall}`);
  }
  // More of the attacking side came in (decision 99): its own side by name, the defender only that more came.
  if (report.joined?.length) {
    parts.splice(1, 0, reader == null || attacking ? `${names(report.joined)} הצטרף לקרב במבנה` : "כוח אויב נוסף נכנס למבנה");
  }
  // More came in by a breach of their own (the author, 2026-11-17): both sides know the wall — after who came, in order.
  if (report.joinBreached?.length) {
    const lines = report.joinBreached.map((j) => {
      const wall = `בקיר ${facingHe[j.facing]}`;
      return reader == null || attacking
        ? (j.blown ? `מטען פריצה נוסף הופעל — נכנסו דרך פרצה ${wall}` : `נכנסו גם דרך הפרצה ${wall}`)
        : (j.blown ? `האויב פרץ את הקיר ${facingHe[j.facing]} ונכנס דרכו` : `האויב נכנס גם דרך הפרצה ${wall}`);
    });
    parts.splice(parts.length - 2, 0, ...lines); // before the rooms and the losses
  }
  // The defending side came in to counterattack (decision 104): its own side by name, the attacker only that it came.
  if (report.counterattacked?.length) {
    parts.splice(1, 0, reader == null || !attacking ? `${names(report.counterattacked)} פתח בהתקפת נגד בתוך המבנה` : "האויב פתח בהתקפת נגד בתוך המבנה");
  }
  if (report.defendersWithdrew > 0) parts.push(`${report.defendersWithdrew} ממגיני המבנה נסוגו ממנו`);
  if (report.attackersWithdrew > 0) parts.push(`${report.attackersWithdrew} מהתוקפים יצאו מן המבנה`);
  // Broken and cornered, defenders gave themselves up (decision 103): prisoners are losses, so the attacker reads no count.
  if (report.defendersYielded) {
    parts.push(reader == null || !attacking
      ? `${report.defendersYielded} ממגיני המבנה נכנעו`
      : report.defendersYielded <= 2 ? "מגינים בודדים נכנעו" : report.defendersYielded <= 5 ? "מספר מגינים נכנעו" : "מגינים רבים נכנעו"); // casualtyReport's bands
  }
  // A side broke, and its men inside stopped (decision 102).
  if (report.brokeOff !== undefined) {
    const own = reader === report.brokeOff;
    const defenderBroke = report.brokeOff !== report.attackerSide;
    parts.push(defenderBroke
      ? (own ? "כוחותינו במבנה נכנעו" : reader == null ? "מגיני המבנה נכנעו" : "מגיני המבנה נכנעו — המבנה בידינו")
      : (own ? "כוחותינו יצאו מן המבנה" : reader == null ? "התוקפים יצאו מן המבנה" : "התוקפים יצאו מן המבנה — המבנה בידינו"));
  } else if (report.outcome === "cleared") parts.push("המבנה טוהר");
  if (report.outcome === "repulsed" && report.brokeOff === undefined) parts.push("התקיפה בתוך המבנה נהדפה");
  if (report.outcome === "standoff") parts.push("הקרב בתוך המבנה נעצר");
  return parts.join(" · ");
}

/**
 * A force's disengagement criteria (rules decision 107), in one line: what
 * makes it go, and where.
 */
export function describeDisengagement(plan: DisengagementPlan): string {
  const when: string[] = [];
  if (plan.line) when.push("אויב חוצה את קו הניתוק");
  if (plan.lossShare !== undefined) when.push(`${Math.round(plan.lossShare * 100)}% מאנשיו מחוץ לקרב`);
  const where = plan.position ? `אל ${squareHe(plan.position)}` : "אל העמדה החלופית";
  return `${when.join(" או ")} · ${where}`;
}

/**
 * A force's plan for a fight inside a building (rules decision 101), in one
 * line: only what it says, the defaults left unsaid.
 */
export function describeInteriorPlan(plan: InteriorPlan): string {
  const storey = (k: number) => (k < 0 ? "מרתף" : k === 0 ? "קרקע" : `קומה ${k}`);
  const parts: string[] = [];
  if (plan.entry) parts.push(plan.entry === "top" ? "כניסה מהגג" : plan.entry === "stair" ? "כניסה בדלת ועלייה במדרגות לקומה העליונה" : "כניסה בדלת");
  if (plan.grenades !== undefined) parts.push(plan.grenades ? "רימון לכל חדר" : "בלי רימונים");
  if (plan.holdStoreys?.length) parts.push(`מחזיק ב${plan.holdStoreys.map(storey).join(", ")}`);
  if (plan.atWindows !== undefined) parts.push(plan.atWindows ? "בחלונות" : "בעומק החדרים");
  if (plan.expects) parts.push(plan.expects === "above" ? "מצפה לתקיפה מלמעלה" : "מצפה לתקיפה מלמטה");
  if (plan.fallBack !== undefined) parts.push(plan.fallBack ? "נסוג מחדר לחדר" : "מחזיק עד הסוף");
  return parts.length ? parts.join(" · ") : "כברירת המחדל";
}

/**
 * Losses as they are *reported* rather than counted (rules decision 13).
 *
 * The umpire has the whole picture and reads exact numbers. A force looking at
 * an enemy across 200 m does not count the bodies: it sees roughly what its
 * fire did, and says so. Own losses stay exact — a commander is told what his
 * own casualty state is.
 *
 * Bands are ⚠️ chosen, not from the document.
 */
export function casualtyReport(casualties: number, exact: boolean): string {
  if (exact) return `${casualties} נפגעים`;
  if (casualties === 0) return "ללא נפגעים שנצפו";
  if (casualties <= 2) return "נפגעים בודדים";
  if (casualties <= 5) return "מספר נפגעים";
  return "אבידות כבדות";
}

/**
 * The order a force is working to, in one line: the objective, the gait, and
 * the enemy it was told to engage. Used for the live log, the selected-force
 * card and the debrief, so an order is worded the same wherever it is read.
 */
export function describeStandingOrder(
  order: Omit<StandingOrder, "issuedTurn">,
  nameOf: NameOf,
): string {
  const parts = [
    order.destination
      ? `${order.withdraw ? "סגת" : "התקדם"} ל${squareHe(order.destination)} ב${gaitHe[order.gait]}`
      : "החזק מקום",
  ];
  // Falling back is not fighting: the engine does not engage under it, so the
  // order says so rather than listing a task it will not carry out.
  if (order.withdraw) return [...parts, "ללא פתיחה באש"].join(" · ");
  const engaging = order.engage
    ? `${nameOf(order.engage.targetId)} ב${term(weaponHe, order.engage.weapon)}`
    : null;

  if (order.holdFire) {
    // An engagement range turns holding fire into an ambush: it says when to
    // open up, and on whom.
    parts.push(
      order.engagementRange == null
        ? "אחזקת אש"
        : `אחזקת אש — פתח באש על ${engaging ?? "הקרוב ביותר"} בטווח ${Math.round(
            order.engagementRange,
          )}מ'`,
    );
  } else if (engaging) {
    parts.push(`תקוף את ${engaging}`);
  }
  return parts.join(" · ");
}

/**
 * A force answering that it had already made its bound, or already fired, this
 * phase. A side's orders are re-run whenever any one force is given a new one,
 * so every other force answers this every time — bookkeeping, not news, and it
 * would bury both the log and the timeline.
 */
export function isRoutineOrderReason(reason?: string): boolean {
  return reason === "no movement left" || reason === "already acted";
}

/**
 * The bound a force made under orders, or `null` if it did not move.
 * `placeKnown`: whether the reader may be told where it went — its own side
 * or the umpire. An enemy's bound is only ever an estimate on the reader's
 * map (rules decision 51), so its line carries no coordinates.
 */
export function describeBound(done: StandingOrderExecution, nameOf: NameOf, placeKnown = true): string | null {
  if (!done.moved) return null;
  const name = nameOf(done.unitId);
  const to = (prefix: string) => (placeKnown ? `${prefix}${squareHe(done.moved!.to)}` : "");
  if (done.moved.withdrawing) {
    return done.moved.arrived ? `${name} השלים נסיגה${to(" ב")}` : `${name} נסוג לפי פקודה${to(" ל")}`;
  }
  return done.moved.arrived ? `${name} הגיע ליעד${to(" ב")}` : `${name} מתקדם לפי פקודה${to(" ל")}`;
}

/**
 * Whose eyes a standing-order execution is being read through. The three are
 * not degrees of the same thing: the **firer** is entitled to how many of its
 * men fired and at what chance and to nothing more than a report of the effect,
 * the **target** is entitled to what landed on its own men and to count its own
 * dead, and only the **umpire** gets both (rules decisions 13 and 17).
 *
 * A single `exactLosses` flag used to carry all of it, which meant the side
 * being shot at read the firer's hit chance — and since a hotseat battle
 * journals *orders* rather than shots, that is the path most fire in the game
 * actually takes.
 */
export type ExecutionView = "umpire" | "firer" | "target";

/** What one force actually did when the engine carried its order out. */
export function describeExecution(
  done: StandingOrderExecution,
  nameOf: NameOf,
  view: ExecutionView = "umpire",
  placeKnown = true,
): string {
  const name = nameOf(done.unitId);
  // **The shot first.** `executionVisibleTo` lets an enemy step through because
  // it engaged one of the reader's forces; if the same execution also moved,
  // reporting the bound instead would print the enemy's position to a reader
  // who may hold no contact on it, and never mention the shot that admitted the
  // step. The engine only ever sets one of the two per phase today — this keeps
  // the narration honest if that ever stops being true.
  if (done.engaged) {
    const who = `${name} תקף את ${nameOf(done.engaged.targetId)}`;
    const hits = `${done.engaged.hits} פגיעות`;
    const chance = `ב-${pct(done.engaged.hitChance)}`;
    const counted = view !== "firer";
    if (view === "target") {
      return `${who} — ${hits}, ${casualtyReport(done.engaged.newCasualties, true)}`;
    }
    // What its misses did to its own men (decision 133): the firer's side and the umpire count them.
    const strays = (done.engaged.friendly ?? [])
      .map((s) => ` · ${friendlyFireHe(name, nameOf(s.unitId), s.hits, s.newCasualties)}`)
      .join("");
    return `${who} — ${view === "umpire" ? `${hits} ` : ""}${chance}, ${casualtyReport(
      done.engaged.newCasualties,
      counted,
    )}${strays}`;
  }
  const bound = describeBound(done, nameOf, placeKnown);
  if (bound) return bound;
  return `${name}: ${reasonHe(done.reason)}`;
}

/**
 * One line of after-action narration for a recorded action, read through
 * `lens`: an enemy's move is told without where it went (rules decision 51).
 */
export function describeAction(action: RecordedAction, names: Map<string, string>, lens: Lens = FULL_VIEW): string {
  const who = (id: string) => names.get(id) ?? id;

  switch (action.kind) {
    case "addUnit":
      return `כניסת כוח: ${action.unit.name} ${at(action.unit.position)}`;
    case "addMine":
      return `הנחת ${action.mine.type === "antiTank" ? 'מטען נ"ט' : 'מטען נ"א'} ${at(action.mine.position)}`;
    case "beginTurn":
      return "תחילת תור — יוזמה";
    case "advancePhase":
      return "מעבר שלב";
    case "advanceToPhase":
      return `מעבר לשלב ${term(phaseHe, action.target)}`;
    case "uavSweep":
      return `סריקת כטב"מ (${action.viewer}) ${at(action.footprintCenter)}`;
    case "queueIndirectFire":
      return `${action.side}: משימת אש ${term(weaponHe, action.weaponKey)} ${at(action.target)}`;
    case "checkFire":
      return `${action.side}: חדל אש`;
    case "registerTarget":
      return `${action.side}: מטרה מתוכננת ל${term(weaponHe, action.weapon)} ${at(action.at)}`;
    case "designateObservationPost":
      return `${who(action.unitId)} הוצב כתצפית`;
    case "designateBreachElement":
      return action.on ? `${who(action.unitId)} נקבע ככיתת הפריצה של המחלקה` : `${who(action.unitId)} אינו עוד כיתת הפריצה`;
    case "prepareAlternatePosition":
      return `${who(action.unitId)}: הוכנה עמדה חלופית ${at(action.at)}`;
    case "deployInPosition":
      return `${who(action.unitId)} הוצב בעמדתו ${at(action.at)}`;
    case "placeCache":
      return `${action.side}: מטמון תחמושת ${at(action.at)}${action.forUnitId ? ` ל${who(action.forUnitId)}` : ""}`;
    case "removeCache":
      return `${action.side}: מטמון תחמושת בוטל`;
    case "designateAmmoBearers":
      return action.on ? `${who(action.unitId)} נקבע ככיתת התחמושת` : `${who(action.unitId)} אינו עוד כיתת התחמושת`;
    case "callForFire":
      return `${action.side}: בקשת אש ${term(weaponHe, action.weaponKey)} ${at(action.target)} — ${
        action.opts.method === "effect" ? "אש לאפקט מייד" : "תיקון ואש לאפקט"
      }`;
    case "moveUnit":
      return `${who(action.unitId)} נע ${action.mode === "run" ? "בריצה" : "רגיל"}${lens.isOwn(action.unitId) ? ` אל ${squareHe(action.to)}` : ""}`;
    case "fire":
      return `${who(action.attackerId)} יורה על ${who(action.targetId)} (${term(weaponHe, action.opts.weapon)})`;
    case "fireExplosive":
      return `${who(action.attackerId)} יורה על ${who(action.targetId)} (${term(weaponHe, action.weaponKey)})`;
    case "assault":
      return `${who(action.attackerId)} הסתער על ${who(action.defenderId)}${
        action.grenades ? ` (${action.grenades} רימונים)` : ""
      }`;
    case "deploySmoke":
      return `${action.side}: מסך עשן ${term(weaponHe, action.source)} ${at(action.center)}`;
    case "issueOrders":
      return `${who(action.unitId)} קיבל פקודות`;
    case "setStandingOrder":
      return `${who(action.unitId)} — פקודה: ${describeStandingOrder(action.order, who)}`;
    case "executeStandingOrders":
      return `${action.side}: ביצוע פקודות עומדות`;
    case "setCamouflage":
      return `${who(action.unitId)} ${action.on ? "מסווה את עמדתו" : "הפסיק הסוואה"}`;
    case "setScouting":
      return `${who(action.unitId)} ${action.on ? "יצא לסיור" : "חזר מסיור"}`;
    case "setInteriorPlan":
      return `${who(action.unitId)} — תוכנית לקרב בתוך מבנה: ${describeInteriorPlan(action.plan)}`;
    case "setDisengagement":
      return action.plan ? `${who(action.unitId)} — תנאי ניתוק: ${describeDisengagement(action.plan)}` : `${who(action.unitId)} — תנאי הניתוק בוטלו`;
    case "clearTunnel":
      return `${who(action.unitId)} יורד במנהרה לטהר אותה`;
    case "moveBelow":
      return action.portalId === null ? `${who(action.unitId)} — התנועה במנהרה בוטלה` : `${who(action.unitId)} נע במנהרה אל פיר אחר`;
    case "layCharge":
      return action.type === "seal"
        ? `${who(action.unitId)} מתחיל לאטום פיר`
        : action.type === "breach" && action.breach
        ? `${who(action.unitId)} מתחיל להציב מטען פריצה בקיר ${facingHe[action.breach.facing]}`
        : action.type
        ? `${who(action.unitId)} מתחיל להניח ${chargeHe(action.type)}`
        : `${who(action.unitId)} הפסיק להניח מטען`;
    case "setCovering":
      return action.on
        ? `${who(action.unitId)} בחיפוי (${term(weaponHe, action.weapon)})`
        : `${who(action.unitId)} ירד מחיפוי`;
    case "setObservationSector":
      return action.sector
        ? `${who(action.unitId)} — גזרת תצפית: ${describeSector(action.sector)}`
        : `${who(action.unitId)} — תצפית מעגלית`;
    case "detachTeam":
      return `${who(action.unitId)} — הוקמה חוליה ${action.opts.name ?? action.opts.id} (${action.soldierIds.length} לוחמים)`;
    default: {
      // Exhaustiveness: a new RecordedAction must be given Hebrew narration
      // rather than falling through and printing its raw object at a player.
      const never: never = action;
      return JSON.stringify(never);
    }
  }
}

const pct = (p: number) => `${Math.round(p * 100)}%`;

/** The force an action was aimed at, where it was aimed at one. */
function targetOf(action: RecordedAction): string | undefined {
  switch (action.kind) {
    case "fire":
    case "fireExplosive":
      return action.targetId;
    case "assault":
      return action.defenderId;
    default:
      return undefined;
  }
}

/**
 * What the action produced, in one line — the dice behind the decision.
 *
 * Returns an empty string when there is nothing to report, so the timeline
 * stays quiet for setup and for phase steps where nothing landed.
 */
export function describeOutcome(
  outcome: ActionOutcome,
  names: Map<string, string>,
  lens: Lens = FULL_VIEW,
  action?: RecordedAction,
): string {
  const who = (id: string) => names.get(id) ?? id;
  // Losses are counted exactly for the reader's own forces, and reported rather
  // than counted for anyone else's (rules decision 13).
  const shotAt = action ? targetOf(action) : undefined;
  const exact = shotAt == null || lens.isOwn(shotAt);
  // Whether the reader was watching what it shot at. A force always knows how
  // many of its own men fired and at what chance — that is its own business —
  // but what the shot *achieved* is an observation, and a shot at a force it
  // held no contact on is one it did not make (rules decision 13).
  const observed = shotAt == null || lens.mayKnow(shotAt);
  // The umpire has no side of its own; every other lens is somebody's.
  const umpire = lens.side == null;
  // Reinforcements come onto the map as a turn begins (rules decision 122):
  // told to the side they reinforce, by name, as the live log tells it. The
  // other side learns of them by seeing them, as of any force.
  const arrivals = (arrived: readonly { side: Side; unitIds: string[] }[] | undefined) =>
    (arrived ?? [])
      .filter((a) => umpire || a.side === lens.side)
      .map((a) => reinforcementHe(a.unitIds.map(who)));

  switch (outcome.kind) {
    case "setup":
      return "";

    case "beginTurn":
      return [`יוזמה: ${outcome.initiativeOrder.join(" → ")}`, ...arrivals(outcome.arrived)].join(" · ");

    case "phase": {
      // Indirect fire lands on the step that crossed resolvePriorArty, not on
      // the step that marked it — so it is narrated here.
      const parts: string[] = [...arrivals(outcome.arrived)];
      for (const screen of outcome.smokeArrived) {
        parts.push(`מסך עשן ירד (רדיוס ${screen.radius}מ')`);
      }
      // Who picked whom up. A side sees its own reports; that the enemy has
      // spotted *it* is precisely what it would not know.
      for (const seen of outcome.observed ?? []) {
        if (!lens.isOwn(seen.observerId)) continue;
        parts.push(`${who(seen.observerId)} איתר את ${who(seen.targetId)}`);
      }
      // What the reader's own engineering came to. An enemy charge going into
      // the ground is precisely what he is not told (rules decision 16).
      for (const report of outcome.chargeWork ?? []) {
        if (!lens.isOwn(report.unitId)) continue;
        parts.push(chargeWorkHe(report, who(report.unitId)));
      }
      // Movement under the map (decision 137): the reader's own, and an enemy he saw come up.
      for (const report of outcome.below ?? []) {
        if (lens.isOwn(report.unitId)) parts.push(belowMoveHe(report, who(report.unitId)));
        else if (report.seenBy && (lens.side == null || lens.side === report.seenBy)) parts.push(belowSeenHe(report));
      }
      // Morale (rules decision 19): the reader's own forces in full; of the
      // enemy's, only a rout or a surrender the engine says his side watched —
      // the same `seenBy` the live log read, so the two cannot disagree.
      for (const report of outcome.morale ?? []) {
        const own = lens.isOwn(report.unitId);
        if (!own && lens.side != null && !report.seenBy?.includes(lens.side)) continue;
        const line = moraleReportHe(report, who, own);
        if (line) parts.push(line);
      }
      // The fights inside buildings (rules decision 96): both sides were in each.
      for (const report of outcome.interior ?? []) {
        const defenderSide = report.attackerSide === "BLUE" ? "RED" : "BLUE";
        if (lens.side != null && lens.side !== report.attackerSide && lens.side !== defenderSide) continue;
        parts.push(interiorReportHe(report, who, lens.side ?? null));
      }
      for (const impact of outcome.resolved) {
        const off = Math.round(
          Math.hypot(
            impact.dispersion.impact.x - impact.aim.x,
            impact.dispersion.impact.y - impact.aim.y,
          ),
        );
        // How far the round fell from its **aim point** measures the shell
        // against the gunner's own aim, so only the side that called the
        // mission is told it — the side underneath is told that it fell
        // (rules decision 17). The umpire has no side and reads everything.
        const aimed = lens.side == null || impact.side == null || impact.side === lens.side;
        // The fall of shot is plain to everyone; who it caught is not.
        const caught = impact.blast.targets.filter((t) => t.caught && lens.mayKnow(t.unitId));
        const casualties = caught.reduce((n, t) => n + t.newCasualties, 0);
        // Exact only where every force caught is one of the reader's own.
        const counted = caught.every((t) => lens.isOwn(t.unitId));
        const hit = caught.length
          ? `, פגע ב${caught.map((t) => who(t.unitId)).join(", ")}${
              casualties || !counted ? ` — ${casualtyReport(casualties, counted)}` : ""
            }`
          : ", ללא פגיעות";
        const fell = !aimed ? "נחיתה" : off > 0 ? `נחיתה בסטייה ${off}מ'` : "נחיתה מדויקת";
        parts.push(`${fell}${criticalHe(impact.critical ? 1 : 0, "roof")}${hit}${structureHe(impact.structure)}${crushedHe(impact.structure, who, lens)}`);
      }
      return parts.join(" · ");
    }

    case "uavSweep": {
      const { spottedUnitIds, foundMineIds } = outcome.detection;
      if (!spottedUnitIds.length && !foundMineIds.length) return "ללא גילוי";
      const bits: string[] = [];
      if (spottedUnitIds.length) bits.push(`גילוי: ${spottedUnitIds.map(who).join(", ")}`);
      if (foundMineIds.length) bits.push(`${foundMineIds.length} מטענים`);
      return bits.join(" · ");
    }

    case "queueIndirectFire":
      return `פגיעה צפויה בתור ${outcome.mission.resolvesOnTurn}`;

    case "checkFire":
      return "המשימות נעצרו";

    case "callForFire":
      return outcome.mission.status === "done"
        ? `אש לאפקט: ${outcome.mission.roundsForEffect} פגזים`
        : "פגז תיקון נשלח";

    case "moveUnit": {
      const bits: string[] = [];
      const { detection, mineDetonations, coveringFire } = outcome.move;
      // **A bound has two readers now.** The mover's side reads what the bound
      // found; the side whose covering fire answered it reads its own shot and
      // nothing else — what the *enemy* spotted and how many of this reader's
      // charges it walked past are not the coverer's to learn by having pulled
      // a trigger (rules decisions 13 and 18).
      const mine = lens.isOwn(action?.kind === "moveUnit" ? action.unitId : "");
      for (const shot of coveringFire) {
        if (!lens.isOwn(shot.coveringId) && !lens.isOwn(shot.targetId)) continue;
        bits.push(coveringFireHe(shot, who, lens.isOwn(shot.targetId)));
        // What its misses did to the coverer's own men (decision 133): theirs to count.
        for (const s of shot.result.friendly ?? []) {
          if (lens.isOwn(s.unitId)) bits.push(friendlyFireHe(who(shot.coveringId), who(s.unitId), s.hits, s.newCasualties));
        }
      }
      if (!mine) return bits.join(" · ");
      if (detection.spottedUnitIds.length) {
        bits.push(`גילוי: ${detection.spottedUnitIds.map(who).join(", ")}`);
      }
      if (detection.foundMineIds.length) bits.push(`איתר ${detection.foundMineIds.length} מטענים`);
      // A portal found (decision 137): the mover's side's, as a charge found is.
      if (outcome.move.foundPortals?.length) bits.push(outcome.move.foundPortals.length === 1 ? "גילה פיר מנהרה" : `גילה ${outcome.move.foundPortals.length} פירי מנהרה`);
      for (const det of mineDetonations) {
        const kind = det.type === "antiTank" ? 'מטען נ"ט' : 'מטען נ"א';
        if (!det.activated) {
          bits.push(`דרך על ${kind} — לא הופעל`);
          continue;
        }
        const caught = (det.blast?.targets ?? []).filter((t) => t.caught);
        const casualties = caught.reduce((n, t) => n + t.newCasualties, 0);
        bits.push(`${kind} התפוצץ — ${caught.reduce((n, t) => n + t.damage, 0)} נק"פ, ${casualties} נפגעים`);
      }
      return bits.join(" · ");
    }

    case "fire": {
      const r = outcome.result;
      if (!r.fired) return `לא ירה (${reasonHe(r.reason)})`;
      // What its misses did to the firer's own men (decision 133): theirs to count, and the umpire's.
      const strays = (r.friendly ?? [])
        .filter((s) => umpire || lens.isOwn(s.unitId))
        .map((s) => ` · ירי דו-צדדי: נפגע ${who(s.unitId)} — ${s.hits} פגיעות, ${s.newCasualties} נפגעים${s.neutralized ? " — נוטרל" : ""}`)
        .join("");
      // Fire onto ground the side had no eyes on: its own men and its own
      // chance, and not a word about what it found there.
      if (!observed) return `${r.shooters} יורים ב-${pct(r.hitChance)} — ללא תצפית על המטרה${strays}`;
      // **Three readings, not two.** `exact` says the reader owns the target,
      // which is true of the umpire *and* of the force being shot at — so one
      // flag cannot separate "entitled to the whole picture" from "entitled to
      // count its own dead". How many men fired, at what chance, and for how
      // much damage is the **firer's** own business (rules decisions 13 and
      // 17): giving it to the target would hand over the attacker's exact fit
      // strength every time it opened fire, which is the state the casualty
      // bands exist to hide.
      if (umpire) {
        return `${r.hits}/${r.shooters} פגיעות ב-${pct(r.hitChance)}, ${r.totalDamage} נק"פ, ${r.newCasualties} נפגעים${
          r.targetNeutralized ? " — נוטרל" : ""
        }${strays}`;
      }
      // The force that was shot at: what landed on its own men, counted.
      if (exact) {
        return `${r.hits} פגיעות, ${r.newCasualties} נפגעים${r.targetNeutralized ? " — נוטרל" : ""}${strays}`;
      }
      // The shooter: its own men, its own chance, and a report of the effect.
      return `${r.shooters} יורים ב-${pct(r.hitChance)} — ${casualtyReport(r.newCasualties, false)}${
        r.targetNeutralized ? " — נראה מנוטרל" : ""
      }${strays}`;
    }

    case "fireExplosive": {
      const r = outcome.result;
      if (!r.fired) return `לא ירה (${reasonHe(r.reason)})`;
      // Whether the round found anything is the part that needed watching.
      // Several rounds in the turn (rules decision 42): how many, and how many hit.
      const weapon = action?.kind === "fireExplosive" ? action.weaponKey : undefined;
      const unit = weapon === "rifleGrenade" ? "רימונים" : weapon?.startsWith("rpg") ? "רקטות" : "פגזים";
      const volley = r.rounds && r.rounds > 1 ? `${r.rounds} ${unit} ` : "";
      if (!observed) return `ירה ${volley}ב-${pct(r.hitChance)} — ללא תצפית על המטרה`;
      if (!r.hit) return `${volley}החטאה (${pct(r.hitChance)})`;
      // The target's losses; whoever else the blast caught (rules decision
      // 75) is told apart, and only to a reader who may know of it.
      const targetId = action?.kind === "fireExplosive" ? action.targetId : shotAt;
      const all = (r.blast?.targets ?? []).filter((t) => t.caught);
      const caught = all.filter((t) => t.unitId === targetId);
      const others = all.filter((t) => t.unitId !== targetId && lens.mayKnow(t.unitId));
      const casualties = caught.reduce((n, t) => n + t.newCasualties, 0);
      const armour = caught.find((t) => t.armorEffect)?.armorEffect;
      const armourText = armour
        ? ` — ${armour.partName}${armour.penetrated ? ", חדירה" : ", ללא חדירה"}${
            armour.destroyed ? ", הושמד" : armour.mobilityKilled ? ", נכשל ניוד" : ""
          }`
        : "";
      const losses = exact
        ? casualties
          ? `, ${casualties} נפגעים`
          : ""
        : `, ${casualtyReport(casualties, false)}`;
      const hits = r.rounds && r.rounds > 1 ? `${r.hits}/${r.rounds} פגיעות` : "פגיעה";
      const besides = others
        .map((t) => ` · נפגע גם ${who(t.unitId)} — ${casualtyReport(t.newCasualties, umpire || lens.isOwn(t.unitId))}`)
        .join("");
      return `${hits} (${pct(r.hitChance)})${criticalHe(r.criticals, "window")}${losses}${armourText}${besides}${structureHe(r.structure)}${crushedHe(r.structure, who, lens)}`;
    }

    case "assault": {
      const r = outcome.result;
      if (!r.fired && r.reason === "goes inside") return assaultNotMadeHe(r);
      if (!r.fired) return `לא הסתער (${reasonHe(r.reason)})`;
      // What a force did to itself with its own grenades is its own to know —
      // the live log has always had this right, and the debrief was telling the
      // defender (rules decision 17).
      const ownAttacker =
        umpire || (action?.kind === "assault" && lens.isOwn(action.attackerId));
      return `${r.fireHits} פגיעות אש, ${r.grenadeHits} רימונים, ${casualtyReport(
        r.defenderCasualties,
        exact,
      )}${ownAttacker && r.selfCasualties ? ` · ${r.selfCasualties} נפגעים עצמיים` : ""}${
        r.defenderNeutralized ? (exact ? " — האויב נוטרל" : " — האויב נראה מנוטרל") : ""
      }`;
    }

    case "deploySmoke":
      return outcome.order.screen
        ? `הונח מיד — ${outcome.order.durationTurns} תורות`
        : `יגיע בתור ${outcome.order.arrivesOnTurn}`;

    case "setCamouflage":
      return outcome.on ? "מתחיל בהסוואה" : "ההסוואה שנצברה אבדה";

    case "setScouting":
      return outcome.on ? "מגלה טוב יותר, נע בהליכה בלבד" : "חוזר לקצב רגיל";

    case "setInteriorPlan":
      return "הדרך פנימה נקבעת עם תחילת הקרב; רימונים, נסיגה או החזקה — בכל תור";

    case "setDisengagement":
      return outcome.plan ? "כשתנאי מתקיים — ניתוק מגע בתרגולת, אל העמדה הבאה" : "הכוח נשאר בעמדתו";

    case "clearTunnel":
      return "יורד עם סגירת התור, מעבר אחר מעבר; רימונים רק אם התוכנית מבקשת";

    case "moveBelow":
      return "יורד עם סגירת התור ונע מתחת לקרקע, בלי להיראות; לכוח שכבר מתחת לקרקע הפקודה מגיעה תור אחד באיחור";

    case "layCharge":
      return outcome.type
        ? `${turnsOfWork(outcome.type)} תורות עבודה — הכוח נשאר במקומו ואינו לוחם`
        : "העבודה שנצברה אבדה";

    case "setCovering":
      return outcome.on
        ? "אוחז באש עד שהאויב יזוז, יירה או יסתער — הפעולה לתור זה"
        : "חזר לאש רגילה";

    case "setObservationSector":
      return outcome.sector ? sectorWorthHe(outcome.sector) : "תצפית לכל הכיוונים";

    case "issueOrders":
    case "setStandingOrder":
      return outcome.accepted ? "הפקודה התקבלה" : "מחוץ למחזור הפקודות";

    // One decision, many bounds: the shots and moves an order produced are
    // derived by the replay, so each force's bound is reported here.
    case "executeStandingOrders":
      return outcome.executions
        .filter((done) => executionVisibleTo(done, lens))
        .filter((done) => !isRoutineOrderReason(done.reason))
        // Losses are counted only by the side that took them: the enemy's step
        // reaches this reader when it shot at one of its forces, and that line
        // must read as its own casualty report (rules decision 13).
        .map((done) =>
          describeExecution(
            done,
            who,
            umpire ? "umpire" : done.engaged && lens.isOwn(done.engaged.targetId) ? "target" : "firer",
            umpire || lens.isOwn(done.unitId),
          ),
        )
        .join(" · ");

    default:
      return "";
  }
}

/**
 * Map extent to draw a recording on. A recording is engine-level and carries no
 * map size, so it is derived from everything the battle actually touched.
 */
export function recordingExtent(recording: GameRecording): { width: number; height: number } {
  let maxX = 0;
  let maxY = 0;
  const see = (p: { x: number; y: number }) => {
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  };
  for (const r of recording.reinforcements ?? []) for (const u of r.units) see(u.position);
  for (const action of recording.actions) {
    switch (action.kind) {
      case "addUnit":
        see(action.unit.position);
        break;
      case "addMine":
        see(action.mine.position);
        break;
      case "moveUnit":
        see(action.to);
        break;
      // A force driven by orders never journals a move — the bounds are derived
      // from the order — so the objective is what marks out the ground it
      // crosses. Without this a battle fought under orders draws off the map.
      case "setStandingOrder":
        if (action.order.destination) see(action.order.destination);
        break;
      case "queueIndirectFire":
      case "callForFire":
        see(action.target);
        break;
      case "deploySmoke":
        see(action.center);
        break;
      case "uavSweep":
        see(action.footprintCenter);
        break;
      default:
        break;
    }
  }
  const pad = 120;
  return { width: Math.max(400, maxX + pad), height: Math.max(400, maxY + pad) };
}

/** A recording that replays, but not the way it was fought (`verifyRecording`). */
export function recordingDriftNote(firstDivergence: number): string {
  return `אזהרה: ההקלטה נוצרה תחת חוקים אחרים — התוצאות משתנות מפעולה ${firstDivergence + 1}`;
}

/**
 * Why the battle saved in this browser could not be picked up again. The
 * save is set aside when this is said, so the picker opens clean.
 */
export function sessionProblemHe(problem: SessionProblem): string {
  switch (problem) {
    case "notJson":
    case "notASession":
      return "הקרב השמור פגום ולא ניתן להמשיך בו — נמחק";
    case "newerVersion":
      return "הקרב השמור נשמר בגרסה חדשה יותר של המשחק — לא ניתן להמשיך בו כאן";
    case "doesNotReplay":
      return "חוקי המשחק השתנו מאז שהקרב נשמר, והוא כבר אינו משתחזר כפי שהיה — נמחק";
  }
}

/**
 * A file that could not be opened for review at all. Anything that is not a
 * `RecordingLoadError` — which `readRecording` should never let out — is
 * still said in Hebrew rather than passing an engine's English to a player.
 */
export function recordingLoadFailed(err: unknown): string {
  return `טעינת ההקלטה נכשלה: ${
    err instanceof RecordingLoadError ? loadProblemHe(err.problem) : "לא ניתן לקרוא את הקובץ"
  }`;
}

function loadProblemHe(problem: LoadProblem): string {
  switch (problem.kind) {
    case "notJson":
      return "הקובץ אינו הקלטת קרב";
    case "malformed":
      return "הקובץ אינו הקלטת קרב תקינה — חסרים בו נתונים או שהם פגומים";
    case "malformedTerrain":
      return "המפה שבהקלטה פגומה — לא ניתן לשחזר עליה את הקרב";
    case "unsupportedVersion":
      return `ההקלטה נשמרה בגרסה ${problem.version}, שהמשחק אינו קורא`;
    case "unreadable":
      return "לא ניתן לשחזר את הקרב מההקלטה";
    default: {
      // Exhaustiveness: a new problem must be worded here.
      const never: never = problem;
      return never;
    }
  }
}

/**
 * Where in an order a problem is, as the order form names it (OPORD mode,
 * decision 128). A path the form does not name is shown as it is.
 */
const ORDER_FIELD_HE: Readonly<Record<string, string>> = {
  timeOfAttack: "שעת ש׳",
  "assaultPosition.occupy": "עמדת ההסתערות",
  "recon.posts": "נקודות התצפית",
  "recon.waitIn": "מקום ההמתנה",
  "recon.baseOfFireOnGo": "בסיס אש של הסיירים",
  boundByPlatoon: "דילוג במחלקות",
  "fires.policy": "מדיניות האש",
  "fires.priorityTarget": "מטרת העדיפות",
  "fires.holdUntilTimeOfAttack": "עצירת אש עד שעת ש׳",
  "phaseLine.holdUntil": "העצירה בקו הבקרה",
};

/** A control measure's Hebrew name (ATP 3-21.10 para 2-134; the IDF's terms where it has one). */
export const MEASURE_HE: Readonly<Record<MeasureKind, string>> = {
  lineOfDeparture: "קו יציאה",
  pointOfDeparture: "נקודת יציאה",
  objective: "יעד",
  checkpoint: "נקודת ציון",
  phaseLine: "קו בקרה",
  axisOfAdvance: "ציר התקדמות",
  directionOfAttack: "כיוון התקפה",
  boundary: "גבול גזרה",
  probableLineOfDeployment: "קו פריסה משוער",
  assaultPosition: "עמדת הסתערות",
  finalCoordinationLine: "קו תיאום אחרון",
  supportByFirePosition: "עמדת חיפוי באש",
  attackByFirePosition: "עמדת תקיפה באש",
  limitOfAdvance: "קו גבול התקדמות",
  sectorOfFire: "גזרת אש",
  targetReferencePoint: "נקודת ייחוס",
  triggerLine: "קו פתיחה באש",
  engagementCriteria: "תנאי פתיחה באש",
  engagementPriority: "סדר עדיפות במטרות",
  fscm: "אמצעי תיאום אש",
  engagementArea: "שטח השמדה",
  battlePosition: "עמדת קרב",
};

/** A platoon's request to redraw the boundary, worded for the commander (decision 132), with whether it can be granted. */
export function boundaryRequestHe(r: BoundaryRequest, grantable: { partly: boolean } | undefined): string {
  const ask = `${platoonHe(r.platoon)} מבקשת להזיז את גבול הגזרה: הגבול עוצר את תנועתה (תור ${r.turn}).`;
  if (!grantable) return `${ask} אי אפשר להזיז אותו — כוחות הנתיב השכן עומדים במקום. אפשר רק לדחות.`;
  return grantable.partly ? `${ask} אפשר להזיז אותו רק בחלקו: כוחות הנתיב השכן קרובים.` : ask;
}

/** The commander's answer, for the log (decision 132). */
export function boundaryAnswerHe(a: BoundaryAnswer): string {
  if (!a.granted)
    return a.blocked
      ? `גבול הגזרה לא הוזז: כוחות הנתיב השכן עומדים במקום (בקשת ${platoonHe(a.platoon)})`
      : `בקשת ${platoonHe(a.platoon)} להזיז את גבול הגזרה נדחתה`;
  // Redrawn by the player (decision 134, step 3): a new line, not a move of so many metres.
  if (a.redrawn)
    return a.short
      ? `גבול הגזרה שורטט מחדש לבקשת ${platoonHe(a.platoon)}, והמקום שביקשה נשאר מעבר לו: היא תבקש שוב בעוד ${BOUNDARY_ASK_AGAIN_TURNS} תורות לכל המוקדם`
      : `גבול הגזרה שורטט מחדש, לבקשת ${platoonHe(a.platoon)}`;
  const metres = Math.round(Math.abs(a.to - a.from));
  // A drawn boundary has no west or east (decision 134): it moved into the neighbour's lane, which is all a grant ever does.
  const where = a.drawn ? "לתוך נתיב השכן" : a.to < a.from ? "מזרחה" : "מערבה";
  return `גבול הגזרה הוזז ${metres} מ' ${where}${a.partly ? " — רק בחלקו" : ""}, לבקשת ${platoonHe(a.platoon)}`;
}

/** A boundary the player redrew unasked (decision 134, step 3); one that answered a request is worded by its answer. */
export const BOUNDARY_REDRAWN_HE = "גבול הגזרה שורטט מחדש ביוזמת המפקד";

/** What a halt at a phase line waits for (decision 134, step 4): completes "a halt until…". */
export function holdUntilHe(h: HoldRelease): string {
  switch (h.when) {
    case "allUp":
      return "עד שכל המחלקות המסתערות הגיעו אליו";
    case "turn":
      return `עד תור ${h.turn}`;
    case "enemyFound":
      return "עד שהאויב נראה ליד היעד";
    case "onOrder":
      return "עד פקודת המפקד";
  }
}

/** A phase line by its name; one named without the word "line" is given its kind, so a report says what was crossed. */
export function phaseLineNameHe(name: string): string {
  const own = name.trim();
  return !own ? MEASURE_HE.phaseLine : /(^|[^א-ת])ה?קו(?![א-ת])/.test(own) ? own : `${MEASURE_HE.phaseLine} "${own}"`;
}

/** What happened at a phase line, for its own side's log and the debrief (decision 134, step 4). */
export function phaseLineEventHe(e: PhaseLineEvent): string {
  const line = phaseLineNameHe(e.name);
  if (e.what === "crossed") return `${platoonHe(e.platoon)} מדווחת: חצתה את ${line}`;
  if (e.what === "halted") return `הפלוגה נעצרה לפני ${line} — ${holdUntilHe(e.until)}`;
  const why: Record<typeof e.why, string> = {
    allUp: "כל המחלקות המסתערות הגיעו אליו",
    turn: "הגיע התור שנקבע",
    enemyFound: "האויב נראה ליד היעד",
    onOrder: "בפקודת המפקד",
    nobodyLeft: "לא נותרה מחלקה מסתערת",
  };
  return `העצירה לפני ${line} הוסרה: ${why[e.why]}`;
}

/** A trigger line crossed (decision 134, step 4): who crossed it, and whose fires lift to depth. */
export function triggerLineEventHe(e: TriggerLineEvent, clearM: number): string {
  const fires = e.weapon ? `אש ה${weaponHe[e.weapon] ?? e.weapon}` : "כל הירי העקיף";
  return `${platoonHe(e.platoon)} חצתה את ${e.name}: ${fires} ${e.weapon ? "מוסטת" : "מוסט"} לעומק — רק על מטרה רחוקה יותר מ־${clearM} מ' מהכוחות`;
}

/** A phase line that waits for the commander's word, between turns: the company at it, or still on the way. */
export function phaseLineWaitHe(l: { name: string; halted: boolean }): string {
  const line = phaseLineNameHe(l.name);
  return l.halted ? `הפלוגה עצורה לפני ${line} וממתינה לפקודתך.` : `הפלוגה תיעצר לפני ${line} עד לפקודתך.`;
}
export const RELEASE_LINE_HE = "הסר את העצירה";

/** An order's problem, worded for the player (`validateOrder`'s codes). */
export function orderProblemHe(p: OrderProblem, nameOf?: (id: string) => string | undefined): string {
  const where = p.where ? (ORDER_FIELD_HE[p.where] ?? p.where) : "";
  const kind = p.kind ? (MEASURE_HE[p.kind as MeasureKind] ?? p.kind) : "";
  const words: Record<OrderProblemCode, () => string> = {
    shape: () => `הקובץ אינו פקודה תקינה: ${where}`,
    measureUnknown: () => `"${p.name}" אינו אמצעי בקרה`,
    measureNoPlace: () => `ל${kind} אין מקום`,
    version: () => `הפקודה נכתבה בגרסה ${p.name}, והמשחק קורא גרסה אחרת`,
    noLineOfDeparture: () => "אין קו יציאה (המינימום: קו יציאה, שעת ש׳ ויעד)",
    noObjective: () => "אין יעד (המינימום: קו יציאה, שעת ש׳ ויעד)",
    objectiveUnplaced: () => `המשימה נותנת יעד "${p.name}", ואין אמצעי שממקם אותו`,
    notCarriedOut: () =>
      p.task === "defend"
        ? `${kind}: לא מבוצע בהגנה — בהגנה מבוצעים עמדת קרב, שטח השמדה, קו פתיחה באש, נקודות ייחוס וגזרות אש`
        : p.kind === "battlePosition" || p.kind === "engagementArea"
          ? `${kind}: אמצעי של הגנה, לא מבוצע בהתקפה`
          : `${kind}: עדיין לא מבוצע במשחק`,
    formNotYet: () =>
      p.kind === "limitOfAdvance"
        ? `${kind}: קו משורטט, או מרחק של ${LOA_RANGE_M.min} עד ${LOA_RANGE_M.max} מ' מעבר ליעד`
        : p.kind === "lineOfDeparture"
          ? `${kind}: קו היציאה שהתרחיש נותן, או קו משורטט במפת הקרב`
          : p.kind === "pointOfDeparture"
            ? `${kind}: רק נקודה משורטטת שניתנה לה מחלקה, על קו היציאה אם שורטט`
            : p.kind === "sectorOfFire"
              ? `${kind} בהגנה: רק גזרה משורטטת במפת הקרב`
              : p.kind === "targetReferencePoint"
                ? `${kind}: רק נקודה משורטטת במפת הקרב`
                : p.kind === "triggerLine"
                  ? `${kind} בהגנה: רק קו אחד לכל הפלוגה — שם נפתחת האש, בלי אמצעי ובלי מחלקה`
                : `${kind}: בינתיים רק במקום שהמשחק מציע, או משורטט במפת הקרב`,
    onlyOneCheckpoint: () => "נקודת ציון אחת שהמשחק מציע, או נקודות משורטטות כמסלול — לא שתיהן",
    oneObjective: () => "יעד אחד לפלוגה, לעת עתה",
    oneAssaultPosition: () => "עמדת הסתערות אחת לפלוגה",
    oneFinalCoordinationLine: () => "קו תיאום אחרון אחד לפלוגה",
    oneLimitOfAdvance: () => "קו גבול התקדמות אחד לפלוגה",
    oneSectorAPlatoon: () => `${platoonHe(p.name ?? "")}: גזרת אש ראשית אחת למחלקה`,
    oneBoundary: () => "גבול גזרה אחד לפלוגה",
    oneLineOfDeparture: () => "קו יציאה אחד לפלוגה",
    oneACompany: () => `${kind}: אחד לפלוגה`,
    onePositionAPlatoon: () => `${platoonHe(p.name ?? "")}: ${kind} אחת למחלקה`,
    // The company's own (`ORDERED_UNIT`, "") in chartText's words (`AXIS_COMPANY_HE`), not imported: chartText reads this module.
    wayOfAdvanceNotInForce: () => `${kind} של ${p.name ? forceOrPlatoonHe(p.name, nameOf) : "כל הפלוגה"}: ציר או כיוון התקפה אחד לכל יחידה, וכולו בתוך זה של היחידה הממונה עליה`,
    pointOfDepartureOffLine: () => `נקודת היציאה של ${platoonHe(p.name ?? "")}: יותר מ-${p.n} מ' מקו היציאה המשורטט — נקודת היציאה היא היכן שהמחלקה חוצה אותו`,
    tooManyTargetReferencePoints: () =>
      p.task === "defend"
        ? `עד ${p.n} נקודות ייחוס לפלוגה בהגנה: תוכנית האש של המגן מחזיקה ${(p.n ?? 0) + 2} מטרות, שתיים מהן אש ההגנה הסופית והמטרה בעדיפות`
        : `עד ${p.n} נקודות ייחוס לפלוגה: כל קנה מחזיק ${MAX_REGISTERED_TARGETS_PER_WEAPON} מטרות רשומות, ו-${MAX_REGISTERED_TARGETS_PER_WEAPON - (p.n ?? 0)} מהן של תוכנית האש`,
    boundaryEmpty: () => "גבול גזרה בלי מחלקה שקיבלה נתיב",
    triggerMissing: () => `${where}: לא נקבע מתי`,
    triggerEmpty: () => `${where}: תנאי ריק`,
    triggerUnknown: () => `${where}: "${p.name}" אינו תנאי מוכר`,
    onOrderNeedsFragord: () => `${where}: "בפקודה" דורש פקודת שינוי (פק"ש), שעדיין לא קיימת`,
    turnWhole: () => `${where}: תור הוא מספר שלם מ-1`,
    turnOffCadence: () => `${where}: הפלוגה נשאלת אם לצאת כל ${GO_ASKED_EVERY} תורות כשאינה רואה את האויב, כך שתור ${p.n} יידחה לתור ${p.m}`,
    fixedWhole: () => `${where}: מספר התורות בקשר עין הוא מספר שלם מ-1`,
    missionsWhole: () => `${where}: מספר המשימות הנותרות הוא מספר שלם מ-0`,
    noScoutsToFind: () => `${where}: בלי סיירים אין מי שימצא את האויב — קבע תור, "מיד" או "כשהסיירים אבדו"`,
    reconSquads: () => "מספר הסיירים: 0 עד 3, או אחד למחלקה",
    postOnlyOffered: () => `נקודת התצפית של סייר ${p.n}: בינתיים רק נקודה שהמשחק מציע, או ישר לעבר היעד`,
    postRank: () => `נקודת התצפית של סייר ${p.n}: מספר נקודה מ-1`,
    postsTooMany: () => `${p.n} נקודות תצפית ל-${p.m} סיירים`,
    priorityNeverCalled: () => "מדיניות האש שנבחרה אינה יורה על מטרת עדיפות, כך שמטרה כזו רק מחזיקה משימות בצד — בחר \"ללא\", או אש לפי תורה או לפי הזדמנות",
    noSuchPlatoon: () => `אין לצד ${platoonHe(p.name ?? "")}`,
    noSuchWeapon: () => `קו פתיחה באש: אין לצד ${weaponName(p.name ?? "")}`,
    securityNotOffered: () => `${platoonHe(p.name ?? "")}: אבטחת אגפים ועורף עדיין לא מוצעת ביציאה`,
    supportNotTasked: () => `${platoonHe(p.name ?? "")} בעמדת חיפוי באש, אך לא קיבלה משימת חיפוי`,
    attackByFireNotTasked: () => `${platoonHe(p.name ?? "")} בעמדת תקיפה באש, אך לא קיבלה משימת תקיפה באש`,
    attackByFireNoPosition: () => `${platoonHe(p.name ?? "")}: לתקיפה באש צריך לשרטט את עמדת התקיפה באש שלה במפת הקרב`,
    battlePositionForward: () => `${MEASURE_HE.battlePosition} "${p.name}": אין בה שטח במרחק ${p.n} מ' לפחות מהאויב — עמדה מוכנה מאחורי הקווים שלנו`,
  };
  return words[p.code]();
}

/**
 * What a subordinate did where the order did not say (decision 128's intent
 * notes), told to the side that gave the order. `name` words a force's id.
 */
export function intentNoteHe(n: IntentNote, name: (id: string) => string): string {
  const parts = n.question.split(".");
  const lead = n.why === "not on offer" ? "המקום שנקבע בפקודה אינו זמין" : "הפקודה לא אמרה";
  let what: string;
  switch (parts[0]) {
    case "scout": {
      const who = name(parts[1] ?? "");
      what =
        n.answer === "on"
          ? `${who} ממשיך כפי שנצטווה`
          : n.answer === "here"
            ? `${who} נשאר במקומו ומתצפת`
            : n.answer === "back"
              ? `${who} חוזר לפלוגה`
              : `${who} עובר לנקודת תצפית על אויב שנמצא מחוץ לתוכנית`;
      break;
    }
    case "platoon": {
      const p = platoonHe(parts[1] ?? "");
      what =
        n.answer === "on"
          ? `${p} ממשיכה במשימתה`
          : n.answer === "assault"
            ? `${p} עוברת להסתערות`
            : n.answer === "support"
              ? `${p} עוברת לחיפוי באש`
              : n.answer === "attackByFire"
                ? `${p} עוברת לתקיפה באש`
              : n.answer === "halt"
                ? `${p} נעצרת ותופסת מחסה`
                : `${p} נסוגה לקו היציאה`;
      break;
    }
    case "recommit":
      what = n.answer === "yes" ? "ההסתערות נשחקה — הכוח שנותר נכנס להסתער" : "ההסתערות נשחקה — הכוח שנותר נשאר במקומו";
      break;
    case "lift":
      what = n.answer === "yes" ? "ההסתערות בקו התיאום — האש מורמת והיא נכנסת" : "ההסתערות ממתינה בקו התיאום";
      break;
    case "plan":
      what = n.answer === "straight" ? `סייר ${parts[2] ?? ""} יוצא ישר לעבר היעד` : `סייר ${parts[2] ?? ""} לנקודת התצפית הטובה ביותר`;
      break;
    case "go":
      what = n.answer === "straight" ? "הפלוגה יוצאת ישר ליעד" : "הפלוגה יוצאת דרך נקודת התצפית של סייר";
      break;
    default:
      what = `${n.question}: ${n.answer}`;
  }
  return `${lead} — לפי כוונת המפקד: ${what}`;
}

/** The defence's fire opened all together (the author, 2026-12-24), said to its own side. */
export const FIRE_OPENED_HE: Readonly<Record<"engagementArea" | "triggerLine", string>> = {
  engagementArea: "האויב בשטח ההשמדה — הפלוגה פותחת באש",
  triggerLine: "האויב חצה את קו הפתיחה באש — הפלוגה פותחת באש",
};
