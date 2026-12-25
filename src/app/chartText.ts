import type { BypassSize } from "./axisOfAdvance.js";
import { CHART_KINDS, nextNumber, shapeOf, type ChartKind, type ChartMeasure, type ChartShape, type SnapKind } from "./chart.js";
import { MEASURE_HE } from "./debriefText.js";
import { REFERENCE_DRILL } from "./drill.js";
import { PD_OFF_LINE_M, TRPS_A_COMPANY, TRPS_IN_DEFENCE, type FscmType, type HoldRelease, type OrderTaskKind, type TriggerWeapon } from "./order.js";
import { LIFTED_CLEAR_M } from "./askedCompany.js";
import { ADJUSTMENT_RADIUS_M } from "../engine/index.js";
import { LIFT_AT_M } from "./computerSide.js";

/**
 * The battle chart's words (decision 134), Hebrew only for now. The measures'
 * own names are `MEASURE_HE`'s; the fire support coordination measures' are
 * here. ⚠️ Ours, like `MEASURE_HE`: the author rules on the terms.
 */
export const FSCM_HE: Readonly<Record<FscmType, string>> = {
  coordinatedFireLine: "קו תיאום אש",
  fireSupportCoordinationLine: "קו תיאום סיוע אש",
  restrictiveFireLine: "קו הגבלת אש",
  noFireArea: "שטח אסור באש",
  restrictiveFireArea: "שטח מוגבל באש",
  freeFireArea: "שטח אש חופשית",
  killBox: "תיבת אש",
};

/** A measure's kind in words: a fire support coordination measure by its type. */
export function kindHe(kind: ChartKind, fscm?: FscmType): string {
  return kind === "fscm" ? FSCM_HE[fscm ?? "coordinatedFireLine"] : MEASURE_HE[kind];
}

/** The name a new measure is given: its kind and the next number (the author, 2026-11-30); the player may change it. */
export function defaultName(chart: readonly ChartMeasure[], kind: ChartKind, fscm?: FscmType): string {
  return `${kindHe(kind, fscm)} ${nextNumber(chart, kind, fscm)}`;
}

export const SHAPE_HE: Readonly<Record<ChartShape, string>> = { line: "קווים", point: "נקודות", area: "שטחים" };

/** How each shape is drawn, said while its tool is in hand. */
export const DRAW_HINT_HE: Readonly<Record<ChartShape, string>> = {
  point: "לחץ במפה להצבה.",
  line: "לחץ להוספת נקודה, או גרור לציור חופשי. לחיצה כפולה או Enter לסיום, Esc לביטול.",
  area: "לחץ להוספת פינה, או גרור לציור חופשי של קו המתאר. לחיצה כפולה או Enter לסגירה, Esc לביטול.",
};

export const SNAP_HE: Readonly<Record<SnapKind, string>> = {
  grid: "רשת",
  contour: "קווי גובה",
  road: "דרכים ורחובות",
  feature: "עצמים בשטח",
};

/** The chart's kinds by shape, for the tool palette. */
export function kindsByShape(shape: ChartShape): ChartKind[] {
  return CHART_KINDS.filter((k) => shapeOf({ kind: k }) === shape);
}

/**
 * The mark on a measure the battle does not act on yet (decision 134; the
 * author, 2026-11-30). ⚠️ Temporary: it comes off each measure the day the
 * battle carries its drawn form out.
 */
export const DRAWN_ONLY_SHORT_HE = "משורטט בלבד";
/** Beside a control of the order form whose measure the chart draws: the drawing is the one in force. */
export const ON_CHART_HE = "— משורטט במפת הקרב";
/** Beside the order form's "move up" when the chart draws the assault position: the form still says when, the drawing where. */
export const MOVE_UP_DRAWN_HE = { up: "— אל העמדה המשורטטת במפת הקרב", by: "— העמדה המשורטטת: עוברים דרכה בדרך ליעד" } as const;
/** A draft with the points for its shape that is still no drawing: why it cannot be finished. */
export const TOO_SMALL_HE: Readonly<Record<"point" | "line" | "area", string>> = { point: "", line: "· הקו קצר מדי", area: "· אין שטח בתוך התחום" };
export const DRAWN_ONLY_HE = "משורטט בלבד — עדיין לא מבוצע: מוצג בקרב ובתחקיר, אך הכוחות אינם פועלים לפיו.";
/**
 * Why a drawn measure the battle does carry out is drawn only, for the kinds
 * whose drawn form is carried out only as the author ruled (decision 134,
 * step 4): shown beside the mark, so it is not read as "not yet".
 */
export const DRAWN_ONLY_WHY_HE: Partial<Readonly<Record<ChartKind, string>>> = {
  lineOfDeparture: "קו יציאה אחד לפלוגה: הראשון שמשורטט בתוקף",
  probableLineOfDeployment: "קו פריסה משוער אחד לפלוגה: הראשון שמשורטט בתוקף",
  targetReferencePoint: `עד ${TRPS_A_COMPANY} נקודות ייחוס לפלוגה: הראשונות שמשורטטות בתוקף`,
  axisOfAdvance: "ציר או כיוון התקפה אחד לכל יחידה, וכולו בתוך זה של היחידה הממונה עליה: זה לא בתוקף, והכוחות אינם פועלים לפיו",
  directionOfAttack: "ציר או כיוון התקפה אחד לכל יחידה, וכולו בתוך זה של היחידה הממונה עליה: זה לא בתוקף, והכוחות אינם פועלים לפיו",
  pointOfDeparture: `נקודת יציאה בתוקף רק כשניתנה לה מחלקה, אחת לכל מחלקה, ועל קו היציאה המשורטט — עד ${PD_OFF_LINE_M} מ' ממנו`,
};

/**
 * A drawn boundary's two sides (decision 134, step 2; the author, 2026-12-08:
 * each side of the line is given its forces, whichever way it bends). Named
 * א and ב — its left and its right as it was drawn — and written on the map
 * beside the line, so no compass side is ever claimed for a line that bends.
 * ⚠️ Ours: the two letters.
 */
export const SIDE_HE = { left: "צד א", right: "צד ב" } as const;
export const SIDE_FREE_HE = "חופשית";

/** A boundary's sides in words: who is on each. */
export function boundarySidesHe(left: readonly string[], right: readonly string[]): string {
  const of = (side: "left" | "right", who: readonly string[]) => `${SIDE_HE[side]} — ${who.length ? who.join(", ") : "אין"}`;
  return `${of("left", left)} · ${of("right", right)}`;
}

/** A phase line's halt, as the chart offers it (decision 134, step 4): nobody stops unless the player says so here. */
export const HOLD_LABEL_HE = "עצירה בקו";
export const HOLD_NONE_HE = "אין — רק מדווחים";
export const HOLD_KIND_HE: Readonly<Record<HoldRelease["when"], string>> = {
  allUp: "עד שכל המחלקות המסתערות הגיעו",
  turn: "עד תור מסוים",
  enemyFound: "עד שהאויב נראה ליד היעד",
  onOrder: "עד פקודת המפקד",
};
export const HOLD_TURN_HE = "עד תור";

/** A trigger line's own words (decision 134, step 4): the weapon whose fires it lifts. */
export const TRIGGER_WEAPON_LABEL_HE = "אמצעי";
export const TRIGGER_ALL_HE = "כל הירי העקיף";
export const TRIGGER_WEAPON_HE: Readonly<Record<TriggerWeapon, string>> = { lightMortar: "מרגמה 60", mortar: "מרגמה 81", artillery: "ארטילריה" };

/** An axis of advance's own words (decision 134, step 4): whose it is, and which enemy outside it is gone by. */
export const AXIS_UNIT_HE = "של";
export const AXIS_COMPANY_HE = "כל הפלוגה";
export const BYPASS_LABEL_HE = "אויב מחוץ לציר";
export const BYPASS_ALL_HE = "עוקפים תמיד";
export const BYPASS_HE: Readonly<Record<BypassSize, string>> = { team: "עוקפים עד חוליה", squad: "עוקפים עד כיתה" };
/** An axis inside a direction of attack (`underDirection`): its bypass size is not read. */
export const BYPASS_NONE_DIRECTION_HE = "אין עוקפים — בתוך כיוון התקפה";
export const axisWordsHe = (m: Pick<ChartMeasure, "unit" | "bypass" | "widthM">, inDirection = false): string =>
  `${m.unit ?? AXIS_COMPANY_HE}, רוחב ${m.widthM} מ', ${BYPASS_LABEL_HE}: ${inDirection ? BYPASS_NONE_DIRECTION_HE : m.bypass ? BYPASS_HE[m.bypass] : BYPASS_ALL_HE}`;

/** What each fire support coordination measure does, on its card (decision 128). */
export const FSCM_MEANING_HE: Readonly<Record<FscmType, string>> = {
  noFireArea: "אין ירי עקיף לתוך השטח — לא מטרת עדיפות ולא עשן — חוץ מאויב בתוכו שיורה על הכוחות: עליו מותר לירות כדי להגן עליהם.",
  restrictiveFireArea: "אין ירי עקיף לתוך השטח — לא מטרת עדיפות ולא עשן.",
  restrictiveFireLine: "אין ירי עקיף אל מעבר לקו, בכיוון ההתקפה — לא מטרת עדיפות ולא עשן.",
  coordinatedFireLine: "מעבר לקו, בכיוון ההתקפה, הפקודה יורה על כל מטרה — גם כזו שאינה בתוכנית האש ואינה ודאית.",
  fireSupportCoordinationLine: "מעבר לקו, בכיוון ההתקפה, הפקודה יורה על כל מטרה — גם כזו שאינה בתוכנית האש ואינה ודאית.",
  freeFireArea: "בתוך השטח הפקודה יורה על כל מטרה — גם כזו שאינה בתוכנית האש ואינה ודאית.",
  killBox: "בתוך השטח הפקודה יורה על כל מטרה — גם כזו שאינה בתוכנית האש ואינה ודאית.",
};

/** What a drawn measure the battle now acts on means, said where it is selected (decision 134, step 2). */
export const DRAWN_MEANING_HE: Partial<Record<ChartKind, string>> = {
  triggerLine: `כשכיתה של מחלקה מסתערת — או של המחלקה שנבחרה — חוצה את הקו, אש האמצעי שנבחר, או כל הירי העקיף, מוסטת לעומק: רק על מטרה רחוקה יותר מ־${LIFTED_CLEAR_M} מ' מהכוחות. כשכל הירי הוסט — האש הורמה, וההסתערות שהמתינה לה יוצאת.`,
  objective: "היעד הוא קו המתאר: נכבש כשכוח מסתער בתוכו ואין בו אויב ידוע. הפלוגה, האש והתצפיות מכוונות למרכזו.",
  checkpoint: "נקודות הציון הן ציר: הכוחות עוברים בהן לפי סדר השרטוט, בדרך ליעד.",
  assaultPosition: "הכוחות המסתערים עוברים בעמדה בדרך ליעד, ונעצרים בה רק כל עוד הסיוע לא ערוך או האש לא הורמה.",
  finalCoordinationLine: "הכוחות המסתערים אינם חוצים את הקו עד שהאש מורמת.",
  probableLineOfDeployment:
    "הכוחות המסתערים אינם חוצים את הקו עד שהכוחות המסייעים ערוכים לירי מעמדותיהם, או עד שחלפו 6 תורות של המתנה. ערוכים — ממשיכים בלי לעצור. מי שנעצר לפניו — בעמדת ההסתערות, או 200 מ' מהאויב — נעצר שם.",
  supportByFirePosition: "המחלקה המסייעת נכנסת לעמדה ונשארת בתוכה, כל כיתה בנקודה שרואה את האויב הכי טוב. למחלקה במשימת סיוע בלבד.",
  targetReferencePoint: `נרשמת לפני הקרב כמטרה מתוכננת לכל אמצעי הירי העקיף — המרגמות, והארטילריה אם הוקצתה — כמו נקודות התוכנית: אש עד ${ADJUSTMENT_RADIUS_M} מ' ממנה נופלת מיד לאפקט, בלי תיקון. עד ${TRPS_A_COMPANY} לפלוגה.`,
  attackByFirePosition:
    `המחלקה נכנסת לעמדה ויורה ממנה על האויב עד סוף הקרב, כל כיתה בנקודה שרואה אותו הכי טוב — אינה מסתערת ואינה עולה ליעד ואינה פורצת לבית. אינה מחפה על ההסתערות, וההסתערות אינה ממתינה לה. הכיתות יורות עד ${REFERENCE_DRILL.attackFireRange} מ' מהאויב, המקלעים עד ${REFERENCE_DRILL.machineGuns?.range ?? REFERENCE_DRILL.attackFireRange} מ'. למחלקה במשימת תקיפה באש בלבד.`,
  axisOfAdvance:
    "הכוחות נעים בתוך רוחב הציר, מתחילתו ועד קצה החץ, ויוצאים ממנו רק כשהם קרובים לאויב שהם מסתערים עליו. אויב שעוקפים — יורים עליו בטווח ואין מסתערים. יחידה בלי ציר משלה נעה בציר של הממונה עליה. הציר בא במקום נקודות הציון שלצדו.",
  directionOfAttack:
    "נתיב שהיחידה תוקפת בו ואינה סוטה ממנו: צר, ברוחב המבנה שלה, מתחילתו ועד קצה החץ. אין עוקפים בו אויב — הכוחות יוצאים ממנו רק אל אויב קרוב, וחוזרים אליו. בא במקום ציר התקדמות, ובמקום נקודות הציון שלצדו.",
  phaseLine:
    "כל מחלקה מדווחת פעם אחת, כשהכיתה הראשונה שלה חוצה, ואיש אינו נעצר. נבחרה עצירה — כל הכוח העיקרי נעצר לפני הקו עד שהיא מוסרת. הסיירים אינם נעצרים ואינם מדווחים.",
  limitOfAdvance: "אף כוח אינו עובר את הקו; אחרי כיבוש היעד נדחפת אליו כיתת אבטחה.",
  sectorOfFire: "גזרת האש הראשית של המחלקה היא קו המתאר; כל השאר — משנית.",
  boundary: "כל מחלקה נעה רק בצד שניתן לה, ויכולה לבקש להזיז את הקו. מחלקה שלא שויכה לצד נעה בחופשיות.",
};

/** What a measure the defence's order acts on means, said where it is selected (the author, 2026-12-24). */
export const DEFENCE_MEANING_HE: Partial<Record<ChartKind, string>> = {
  battlePosition:
    "המחלקה מוצבת בעמדה לפני הקרב, חפורה. כוח שעמדתו המוכנה כבר בתוכה נשאר בה; המקלעים והכיתות — על הקרקע הצופה אל שטח ההשמדה, העתודה ומפקדת המחלקה — מאחור. עמדה אחת לכל מחלקה.",
  engagementArea: `המטרות הרשומות של המרגמות בתוכו. הפלוגה מחזיקה באש — כל כוח יורה רק על אויב עד ${REFERENCE_DRILL.openFireRange} מ' ממנו — עד שאויב שנראה נמצא בתוכו, ואז כל המחלקות פותחות באש יחד, כל נשק עד טווחו. אחד לפלוגה.`,
  triggerLine: "אויב שנראה חוצה את הקו — כל המחלקות פותחות באש יחד, כמו בכניסה לשטח ההשמדה. קו אחד לפלוגה, בלי אמצעי ובלי מחלקה.",
  targetReferencePoint: `נרשמת לפני הקרב כמטרה מתוכננת לכל אמצעי הירי העקיף, אחרי אש ההגנה הסופית והמטרה בעדיפות, במקום המטרות האחרונות של תוכנית האש: אש עד ${ADJUSTMENT_RADIUS_M} מ' ממנה נופלת מיד לאפקט, בלי תיקון — כשכוחותינו רחוקים ממנה ${LIFT_AT_M} מ' לפחות. עד ${TRPS_IN_DEFENCE} לפלוגה.`,
  sectorOfFire: "גזרת האש הראשית של המחלקה היא קו המתאר: כל עוד יש בה אויב בטווח, המחלקה יורה עליו קודם; כל השאר — משנית. אחת לכל מחלקה.",
};

/** Why a drawn measure the defence carries out is drawn only: the one of it in force is the first drawn (2026-12-24/25). */
const DEFENCE_DRAWN_ONLY_WHY_HE: Partial<Readonly<Record<ChartKind, string>>> = {
  battlePosition: "עמדת קרב אחת לכל מחלקה: הראשונה שמשורטטת בתוקף",
  engagementArea: "שטח השמדה אחד לפלוגה: הראשון שמשורטט בתוקף",
  sectorOfFire: "גזרת אש אחת לכל מחלקה: הראשונה שמשורטטת בתוקף",
  targetReferencePoint: `עד ${TRPS_IN_DEFENCE} נקודות ייחוס לפלוגה בהגנה: הראשונות שמשורטטות בתוקף`,
};

/** Why `kind` is drawn only in an order of `task`, where it is carried out and only its first is in force; undefined: not carried out yet. */
export function drawnOnlyWhyHe(kind: ChartKind, task: OrderTaskKind = "attack"): string | undefined {
  return task === "defend" ? DEFENCE_DRAWN_ONLY_WHY_HE[kind] : DRAWN_ONLY_WHY_HE[kind];
}

/** The drawn-only measures of an order just given, told to its side once. */
export function drawnOnlyNoticeHe(names: readonly string[]): string {
  return `במפת הקרב ${names.length === 1 ? "אמצעי אחד משורטט" : `${names.length} אמצעים משורטטים`} בלבד — הכוחות עדיין אינם פועלים לפיהם: ${names.join(", ")}`;
}

/**
 * A battle position the defence could not take up, told to its side once, when the order is given: drawn knowing
 * only the direction the enemy comes from (the author, 2026-12-25), it had no ground `clearM` from the enemy.
 */
export function battlePositionNoRoomHe(platoon: string, clearM: number): string {
  return `${MEASURE_HE.battlePosition} של מחלקה ${platoon}: אין בה שטח ${clearM} מ' לפחות מהאויב — המחלקה נשארת בעמדותיה`;
}
