import { CHART_KINDS, nextNumber, shapeOf, type ChartKind, type ChartMeasure, type ChartShape, type SnapKind } from "./chart.js";
import { MEASURE_HE } from "./debriefText.js";
import type { FscmType } from "./order.js";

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
export const DRAWN_ONLY_HE = "משורטט בלבד — עדיין לא מבוצע: מוצג בקרב ובתחקיר, אך הכוחות אינם פועלים לפיו.";

/** The drawn-only measures of an order just given, told to its side once. */
export function drawnOnlyNoticeHe(names: readonly string[]): string {
  return `במפת הקרב ${names.length === 1 ? "אמצעי אחד משורטט" : `${names.length} אמצעים משורטטים`} בלבד — הכוחות עדיין אינם פועלים לפיהם: ${names.join(", ")}`;
}
