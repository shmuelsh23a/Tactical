import type { Game, Point, Side } from "../engine/index.js";
import { chartMeasures, isChart, type ChartMeasure } from "./chart.js";
import { platoonKey } from "./company.js";
import { ORDER_VERSION, type DefenceOrder } from "./order.js";

/**
 * The defence's order as the browser writes it (the author, 2026-12-24: "Tel
 * Azeka, roles swapped"): the commander's intent in words, and the measures
 * drawn on the battle chart. The battle carries out a battle position a
 * platoon, the engagement area and its trigger line (README decision 134,
 * step 4, *the defence's order*); the rest is drawn only, and marked so.
 */
export interface DefenceChoices {
  intent: { purpose: string; endState: string };
  chart: ChartMeasure[];
}

/** The intent the defence's form opens with, in Hebrew, for the player to rewrite. */
export const DEFAULT_DEFENCE_INTENT = {
  purpose: "המשלט מוחזק כדי שהאויב לא יעבור בו אל עורף הגדוד.",
  endState: "התקפת האויב נשברה לפני העמדות, והפלוגה עליהן וכשירה להילחם.",
};

export const defaultDefenceChoices = (): DefenceChoices => ({ intent: { ...DEFAULT_DEFENCE_INTENT }, chart: [] });

/** The order the form makes: mission `defend`, its intent and the chart's measures. */
export function defenceOrderOf(c: DefenceChoices, scenario: string, side: Side): DefenceOrder {
  return {
    version: ORDER_VERSION,
    scenario,
    side,
    mission: { task: "defend" },
    execution: { intent: { purpose: c.intent.purpose, endState: c.intent.endState }, measures: chartMeasures(c.chart) },
  };
}

/** The side's platoons, as a battle position names them: every force's but the company command's. */
export function defencePlatoons(g: Game, side: Side): string[] {
  return [...new Set(g.units.filter((u) => u.side === side && u.kind !== "command").map((u) => platoonKey(u.id)))];
}

/** Where the enemy is, as the order check reads it (`battlePositionForward`): its forces at the start, the command posts aside. */
export function enemyAtStart(g: Game, side: Side): Point[] {
  return g.units.filter((u) => u.side !== side && u.kind !== "command").map((u) => ({ ...u.position }));
}

/** Whether `x` is a defence form, as a save carries it: an untrusted file. */
export function isDefenceChoices(x: unknown): x is DefenceChoices {
  if (!x || typeof x !== "object" || Array.isArray(x)) return false;
  const c = x as Record<string, unknown>;
  const intent = c.intent as Record<string, unknown> | null;
  return (
    !!intent &&
    typeof intent === "object" &&
    typeof intent.purpose === "string" &&
    typeof intent.endState === "string" &&
    isChart(c.chart)
  );
}
