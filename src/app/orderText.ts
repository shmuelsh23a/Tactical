import {
  PHASES,
  canonicalJson,
  type Phase,
  type Side,
} from "../engine/index.js";
import { isPhaseLineEvent, type BoundaryAnswer, type BoundaryOnTurn, type BoundaryRedrawn, type PhaseLineEvent, type SectorHalf } from "./drill.js";
import { BOUNDARY_REDRAWN_HE, boundaryAnswerHe, holdUntilHe, intentNoteHe, phaseLineEventHe } from "./debriefText.js";
import { chartOf, chartRefusals, isChart, underDirection, type ChartMeasure } from "./chart.js";
import { hasLength } from "./polyline.js";
import { AXIS_COMPANY_HE, IGNORED_THEN_HE, TRIGGER_ALL_HE, TRIGGER_WEAPON_HE, axisWordsHe, boundarySidesHe, kindHe } from "./chartText.js";
import {
  MAX_DRAWN_POINTS,
  isDefenceOrder,
  validateOrder,
  type AnyOrder,
  type CompanyOrder,
  type DefenceOrder,
  type FirePolicy,
  type OrderTask,
  type OrderTaskKind,
} from "./order.js";
import type { IntentNote } from "./orderCommander.js";
import {
  choicesOf,
  orderOf,
  type Axis,
  type HHour,
  type OrderChoices,
} from "./orderForm.js";
import { forceOrPlatoonHe, platoonHe } from "./platoonName.js";

/**
 * The company order's words (decision 128): one set for the form's choices,
 * read by the order form and by the order shown in the debrief, so the two
 * cannot come to say different things about the same order. (The map's marks
 * keep their own shorter labels, `orderForm.ts`.) Hebrew only for now.
 */

export const TASK_HE: Readonly<Record<OrderTask, string>> = {
  assault: "הסתערות",
  support: "חיפוי באש",
  attackByFire: "תקיפה באש",
  reserve: "עתודה",
  security: "אבטחת אגפים ועורף",
};

export const WAIT_HE: Readonly<Record<OrderChoices["waitIn"], string>> = {
  deadGround: "בשטח מת הקרוב",
  place: "במקומה, בקו היציאה",
};

export const HHOUR_KIND_HE: Readonly<Record<HHour["kind"], string>> = {
  fixed: "כשהאויב מקובע (בקשר עין ברצף)",
  found: "מיד כשהאויב נמצא",
  prep: "אחרי הכנה ארטילרית",
  turn: "בתור קבוע",
  atOnce: "מיד",
};

export const MOVE_UP_HE: Readonly<Record<OrderChoices["moveUp"], string>> = {
  no: "ללא",
  found: "מתקדמים אליה כשהאויב נמצא",
  atOnce: "מתקדמים אליה מיד",
};

export const AXIS_HE: Readonly<Record<Axis, string>> = {
  straight: "ישר ליעד",
  west: "דרך האגף המערבי",
  east: "דרך האגף המזרחי",
  flank: "דרך אגף שהשטח מציע",
  scoutPost: "דרך נקודת התצפית של סייר",
};

export const PRIORITY_HE: Readonly<Record<OrderChoices["priority"], string>> = {
  centre: "מטרה 1 — מרכז",
  west: "מטרה 2 — מערב",
  east: "מטרה 3 — מזרח",
  none: "ללא",
};

export const POLICY_HE: Readonly<Record<FirePolicy, string>> = {
  doctrine: "לפי תורה: מטרת העדיפות בהסתערות, סימון ודאי על מטרה מתוכננת",
  opportunity: "לפי הזדמנות: מטרת העדיפות, וכל סימון ודאי",
  sureMarks: "כל סימון ודאי, כיתות תחילה",
  anyMark: "כל סימון",
};

export const LANE_HE: Readonly<Record<SectorHalf, string>> = {
  west: "נתיב מערבי",
  east: "נתיב מזרחי",
};

export const SECTOR_HE: Readonly<Record<SectorHalf, string>> = {
  west: "חצי מערבי (משנית: המזרחי)",
  east: "חצי מזרחי (משנית: המערבי)",
};

/** H-hour in full: the form's choice and its numbers, and the scouts' loss that always sends the company. */
export function hHourHe(h: HHour): string {
  const lost = "או כשכל הסיירים נפגעו";
  switch (h.kind) {
    case "fixed":
      return `כשהאויב מקובע: ${h.turns} תורות בקשר עין ברצף, ${lost}`;
    case "found":
      return `מיד כשהאויב נמצא, ${lost}`;
    case "prep":
      return `אחרי הכנה ארטילרית: מקובע ${h.turns} תורות ונותרו לכל היותר ${h.missions} משימות, ולא אחרי תור ${h.byTurn}, ${lost}`;
    case "turn":
      return `בתור ${h.turn}, ${lost}`;
    case "atOnce":
      return "מיד";
  }
}

/** A paragraph of the order as the debrief shows it. */
export interface OrderParagraph {
  title: string;
  lines: string[];
}

/**
 * The form's choices for an order, only where they say exactly what the order
 * does: every value is one the form names, and the choices make the order
 * again (`orderOf`). Otherwise undefined — an order written by hand, or edited
 * in the file — so the debrief never words a choice the order did not make.
 */
function formChoicesOf(order: CompanyOrder): OrderChoices | undefined {
  try {
    const c = choicesOf(order);
    if (!c) return undefined;
    const named = (rec: object, k: unknown) =>
      typeof k === "string" && Object.prototype.hasOwnProperty.call(rec, k);
    const ok =
      named(WAIT_HE, c.waitIn) &&
      named(HHOUR_KIND_HE, c.hHour.kind) &&
      named(MOVE_UP_HE, c.moveUp) &&
      named(AXIS_HE, c.axis) &&
      named(PRIORITY_HE, c.priority) &&
      named(POLICY_HE, c.policy) &&
      Object.values(c.tasks).every((t) => named(TASK_HE, t)) &&
      Object.values(c.lanes).every((h) => named(LANE_HE, h)) &&
      Object.values(c.sectors).every((h) => named(SECTOR_HE, h));
    if (!ok) return undefined;
    const again = orderOf(c, order.scenario, order.side, order.mission.byTurn);
    return planOf(again) === planOf(order) ? c : undefined;
  } catch {
    return undefined;
  }
}

/**
 * An order's execution as a plan, for comparing two: its measures in any
 * order and without their names (the objective's "SHOULDER" or "OBJ", "SBF 1"
 * or "SBF BLUE-1" — what the debrief never shows and the battle does not read).
 */
function planOf(order: CompanyOrder): string {
  const measures = order.execution.measures
    .map((m) => {
      const { name: _name, ...rest } = m as { name?: string };
      return canonicalJson(rest);
    })
    .sort();
  // The intent is shown in its own words on either path; the form never writes key tasks, so they are not compared.
  const { intent: _intent, ...rest } = order.execution;
  return canonicalJson({ ...rest, measures });
}

/**
 * The order as written, in its paragraphs and the form's words (the debrief's
 * read of decision 126's "the recording holds the order"). An order the form
 * cannot show exactly — written by hand, a trigger or a measure the form does
 * not offer — is shown as far as its own words go, and says the rest is
 * outside the form. Reads an order `recordedOrder` has let through.
 */
export function orderParagraphsHe(order: AnyOrder, nameOf?: (id: string) => string | undefined): OrderParagraph[] {
  const words = isDefenceOrder(order) ? defenceWordsHe(order) : orderWordsHe(order);
  const chart = chartParagraphHe(order, nameOf);
  return chart ? [...words, chart] : words;
}

/** The objective an order's mission names, and its task: the defence's names none (its chart has no objective). */
const missionOf = (order: AnyOrder): { objective: string | undefined; task: OrderTaskKind } =>
  isDefenceOrder(order) ? { objective: undefined, task: "defend" } : { objective: order.mission.objective, task: order.mission.task };

/**
 * Of an order's battle chart, by id, the measures its battle ignored: none in
 * an order given today, which is played only when the battle carries out
 * every measure in it (decision 128). A recording made under the drawn-only
 * rule (2026-11-30 to 2026-12-25) still replays, and its order may hold some:
 * the debrief marks them, as the chart marked them then.
 */
export function ignoredOnTheChart(order: AnyOrder): Set<string> {
  const { objective, task } = missionOf(order);
  return new Set(chartRefusals(chartOf(order.execution.measures), objective, task).keys());
}

/**
 * The order's battle chart in words (decision 134): each drawn measure by its
 * name and kind, and the platoon it is given to; marked where an old
 * recording's battle ignored it (`ignoredOnTheChart`).
 */
function chartParagraphHe(order: AnyOrder, nameOf?: (id: string) => string | undefined): OrderParagraph | undefined {
  const chart = chartOf(order.execution.measures);
  if (!chart.length) return undefined;
  const ignored = ignoredOnTheChart(order);
  const lines = chart.map((m) => {
    const kind = kindHe(m.kind, m.fscm);
    const name = m.name && m.name !== kind ? `${m.name} — ${kind}` : kind;
    const sides = m.kind === "boundary" ? ` (${boundarySidesHe(m.left ?? [], m.right ?? [], nameOf)})` : "";
    const axis = m.kind === "axisOfAdvance" ? ` (${axisWordsHe(m, underDirection(chart, m, missionOf(order).objective), nameOf)})` : m.kind === "directionOfAttack" ? ` (${m.unit ? forceOrPlatoonHe(m.unit, nameOf) : AXIS_COMPANY_HE})` : "";
    const halt = m.holdUntil ? ` (עוצרים בו ${holdUntilHe(m.holdUntil)})` : "";
    // A trigger line says whose fires it lifts (decision 134, step 4).
    const lifts = m.kind === "triggerLine" ? ` (מסיט לעומק: ${m.weapon ? TRIGGER_WEAPON_HE[m.weapon] : TRIGGER_ALL_HE})` : "";
    const mark = ignored.has(m.id) ? ` — ${IGNORED_THEN_HE}` : "";
    return `${name}${m.platoon ? ` (${platoonHe(m.platoon)})` : ""}${sides}${axis}${halt}${lifts}${mark}`;
  });
  return { title: "מפת קרב", lines };
}

/**
 * The defence's order in its paragraphs (decision 134, step 4): its situation,
 * the mission, and the intent; the rest is on its battle chart.
 */
function defenceWordsHe(order: DefenceOrder): OrderParagraph[] {
  const ex = order.execution;
  const out: OrderParagraph[] = [];
  const situation = [
    ...(order.situation?.enemy ? [`אויב: ${order.situation.enemy}`] : []),
    ...(order.situation?.friendly ? [`כוחותינו: ${order.situation.friendly}`] : []),
    ...(order.situation?.ground ? [`שטח: ${order.situation.ground}`] : []),
  ];
  if (situation.length) out.push({ title: "1. מצב", lines: situation });
  out.push({ title: "2. משימה", lines: ["הפלוגה תגן על המשלט.", ...(order.mission.purpose ? [`לשם: ${order.mission.purpose}`] : [])] });
  out.push({
    title: "3. ביצוע",
    lines: [
      `כוונת המפקד — מטרה: ${ex.intent.purpose}`,
      `מצב סיום: ${ex.intent.endState}`,
      ...(ex.intent.keyTasks?.length ? [`משימות מפתח: ${ex.intent.keyTasks.join("; ")}`] : []),
    ],
  });
  return [...out, ...lastParagraphsHe(order)];
}

/** Paragraphs 4 and 5, in the player's own words, where the order has them. */
function lastParagraphsHe(order: AnyOrder): OrderParagraph[] {
  return [
    ...(order.sustainment?.trim() ? [{ title: "4. מנהלה", lines: order.sustainment.trim().split("\n") }] : []),
    ...(order.command?.trim() ? [{ title: "5. פיקוד וקשר", lines: order.command.trim().split("\n") }] : []),
  ];
}

function orderWordsHe(order: CompanyOrder): OrderParagraph[] {
  const ex = order.execution;
  const out: OrderParagraph[] = [];
  const situation = [
    ...(order.situation?.enemy ? [`אויב: ${order.situation.enemy}`] : []),
    ...(order.situation?.friendly
      ? [`כוחותינו: ${order.situation.friendly}`]
      : []),
    ...(order.situation?.ground ? [`שטח: ${order.situation.ground}`] : []),
  ];
  if (situation.length) out.push({ title: "1. מצב", lines: situation });
  out.push({
    title: "2. משימה",
    lines: [
      `הפלוגה תתקוף ותכבוש את היעד${order.mission.byTurn ? ` עד סוף תור ${order.mission.byTurn}` : ""}.`,
      ...(order.mission.purpose ? [`לשם: ${order.mission.purpose}`] : []),
    ],
  });
  const intent = [
    `כוונת המפקד — מטרה: ${ex.intent.purpose}`,
    `מצב סיום: ${ex.intent.endState}`,
    ...(ex.intent.keyTasks?.length
      ? [`משימות מפתח: ${ex.intent.keyTasks.join("; ")}`]
      : []),
  ];
  const c = formChoicesOf(order);
  if (!c) {
    out.push({
      title: "3. ביצוע",
      lines: [...intent, "שאר הפקודה נכתב מחוץ לטופס, ואינו מוצג כאן."],
    });
    return [...out, ...lastParagraphsHe(order)];
  }
  const scouts =
    c.scouts === "onePerPlatoon"
      ? "אחד לכל מחלקה"
      : c.scouts === 0
        ? "ללא — כל הפלוגה יוצאת"
        : String(c.scouts);
  const posts = c.posts.length
    ? ` · ${c.posts.map((r, i) => `סייר ${i + 1}: ${r === 0 ? "ישר לעבר היעד" : `נקודת תצפית ${r}`}`).join(", ")}`
    : "";
  const tasks = Object.entries(c.tasks).map(
    ([p, t]) => `${platoonHe(p)}: ${TASK_HE[t]}`,
  );
  const lanes = Object.entries(c.lanes).map(
    ([p, l]) => `${platoonHe(p)}: ${LANE_HE[l]}`,
  );
  const sectors = Object.entries(c.sectors).map(
    ([p, s]) => `${platoonHe(p)}: ${SECTOR_HE[s]}`,
  );
  out.push({
    title: "3. ביצוע",
    lines: [
      ...intent,
      `סיירים: ${scouts}${posts}`,
      `שאר הפלוגה ממתינה ${WAIT_HE[c.waitIn]}${c.scoutsFireOnGo ? "; ביציאה הסיירים פותחים באש כבסיס אש" : ""}`,
      `שעת ש׳: ${hHourHe(c.hHour)}`,
      `עמדת הסתערות: ${MOVE_UP_HE[c.moveUp]} · ציר: ${AXIS_HE[c.axis]}`,
      `משימות: ${tasks.length ? tasks.join(", ") : "כל המחלקות מסתערות"}${c.bound ? " · המחלקות המסתערות מדלגות בתורן" : ""}`,
      ...(lanes.length ? [`גבול גזרה: ${lanes.join(", ")}`] : []),
      ...(c.loa > 0 ? [`קו גבול התקדמות: ${c.loa} מ' מעבר ליעד`] : []),
      ...(c.holdShort ? ["קו תיאום אחרון: ההסתערות ממתינה עד הרמת האש"] : []),
      `אש: מטרת עדיפות ${PRIORITY_HE[c.priority]} · ${POLICY_HE[c.policy]}${c.holdFireUntilHHour ? " · לא יורים עד שעת ש׳" : ""}`,
      ...(sectors.length ? [`גזרות אש: ${sectors.join(", ")}`] : []),
    ],
  });
  return [...out, ...lastParagraphsHe(order)];
}

/**
 * Whether a debrief read from `viewer` (null: the umpire) shows the order
 * `orderSide` gave. The order is its side's own plan: the enemy reads it
 * only once the umpire's picture is up, like everything else it never saw
 * (rules decision 13).
 */
export function orderShownTo(
  orderSide: Side,
  viewer: Side | null,
  truthShown: boolean,
): boolean {
  return viewer === null || viewer === orderSide || truthShown;
}

/** What a saved battle holds of its order (OPORD mode), as `App.tsx` writes it beside the actions. */
export interface RecordedOrder {
  /** The attack's order, or the defence's (decision 134, step 4). */
  order: AnyOrder;
  /** What was done by the intent where the order said nothing (decision 128). */
  byIntent: IntentNote[];
  /** Every boundary request answered (decision 132). */
  boundaryRequests: BoundaryAnswer[];
  /** Every boundary the player redrew in the battle (decision 134, step 3); none in a battle saved before it. */
  boundaryRedraws: BoundaryRedrawn[];
  /** What happened at the order's phase lines (decision 134, step 4); none in a battle saved before it. */
  phaseLines: PhaseLineEvent[];
  /** The order as the battle map drew it, for the debrief's map (decision 134); absent in a battle saved before it. */
  map?: RecordedMap;
}

/**
 * The order as the battle map drew it once it was given (`battleChart`): the
 * chart and the form's own measures, the boundary as the order drew it, and
 * the boundary as it ran from each turn it changed (`boundaryHistory`), so the
 * debrief's map draws on every step what the player's map drew on that turn.
 */
export interface RecordedMap {
  chart: ChartMeasure[];
  /** Where the chart's arrows point: the objective, as on the battle map. */
  toward?: { x: number; y: number };
  boundaries: BoundaryOnTurn[];
}

/** The most boundaries a file may hold: far more than a battle's turns could change it (a request at most every few turns a platoon). */
const MAX_BOUNDARIES = 1000;

const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);
const isCount = (v: unknown) => Number.isFinite(v);
const isNote = (n: unknown) =>
  isObject(n) &&
  isCount(n.turn) &&
  typeof n.question === "string" &&
  typeof n.answer === "string" &&
  (n.why === "not covered" || n.why === "not on offer");
const isAnswer = (a: unknown) =>
  isObject(a) &&
  typeof a.platoon === "string" &&
  isCount(a.turn) &&
  typeof a.granted === "boolean" &&
  isCount(a.from) &&
  isCount(a.to);

const isPlace = (p: unknown) => isObject(p) && isCount(p.x) && isCount(p.y);
const isNames = (v: unknown) => Array.isArray(v) && v.every((k) => typeof k === "string");
const isRedrawn = (r: unknown) =>
  isObject(r) &&
  isCount(r.turn) &&
  Array.isArray(r.line) &&
  r.line.length >= 2 &&
  r.line.length <= MAX_DRAWN_POINTS &&
  r.line.every(isPlace) &&
  hasLength(r.line as { x: number; y: number }[]) &&
  isNames(r.left) &&
  isNames(r.right) &&
  (r.platoon === undefined || typeof r.platoon === "string");

const isBoundaryOnTurn = (b: unknown) =>
  isObject(b) && typeof b.redrawn === "boolean" && isRedrawn({ turn: b.turn, line: b.line, left: b.left, right: b.right });
const isRecordedMap = (m: unknown) =>
  isObject(m) &&
  isChart(m.chart) &&
  (m.toward === undefined || isPlace(m.toward)) &&
  Array.isArray(m.boundaries) &&
  m.boundaries.length <= MAX_BOUNDARIES &&
  m.boundaries.every(isBoundaryOnTurn);

const isText = (v: unknown) => typeof v === "string";
const optionalText = (v: unknown) => v === undefined || isText(v);

/**
 * The order a recording carries, read as untrusted input like the rest of the
 * file: none when it has none, `"unreadable"` when the part is there and is
 * not an order this game can read (a hand-edited file, another version), so
 * the debrief says so rather than showing half of it, and never fails to open
 * the battle because of it (REVIEW.md, *Recordings and saves that no longer
 * replay*). Whether the order would still play is not the debrief's question;
 * whether the debrief can word it is.
 */
export function recordedOrder(
  recording: unknown,
): RecordedOrder | "unreadable" | undefined {
  // The last guard: whatever this game cannot read or word — a file crafted to
  // exhaust a check's recursion included — is unreadable, never a page that fails to open.
  try {
    return readRecordedOrder(recording);
  } catch {
    return "unreadable";
  }
}

function readRecordedOrder(
  recording: unknown,
): RecordedOrder | "unreadable" | undefined {
  if (!isObject(recording) || recording.opord === undefined) return undefined;
  const o = recording.opord;
  if (!isObject(o) || !isObject(o.order)) return "unreadable";
  const raw = o.order;
  // What the panel reads that the order's own check does not: the side, the words of the intent and the situation.
  if (raw.side !== "BLUE" && raw.side !== "RED") return "unreadable";
  const ex = raw.execution;
  const intent = isObject(ex) ? ex.intent : undefined;
  if (!isObject(intent) || !isText(intent.purpose) || !isText(intent.endState))
    return "unreadable";
  if (
    intent.keyTasks !== undefined &&
    !(Array.isArray(intent.keyTasks) && intent.keyTasks.every(isText))
  )
    return "unreadable";
  const sit = raw.situation;
  if (
    sit !== undefined &&
    !(
      isObject(sit) &&
      optionalText(sit.enemy) &&
      optionalText(sit.friendly) &&
      optionalText(sit.ground)
    )
  )
    return "unreadable";
  const mission = raw.mission;
  if (
    !isObject(mission) ||
    !optionalText(mission.purpose) ||
    !(mission.byTurn === undefined || isCount(mission.byTurn))
  )
    return "unreadable";
  const order = raw as unknown as AnyOrder;
  // Its shape, its version and its triggers: what wording it reads, and must hold.
  if (
    validateOrder(order).some(
      (p) =>
        p.code === "shape" ||
        p.code === "version" ||
        p.code.startsWith("trigger"),
    )
  )
    return "unreadable";
  const byIntent = o.byIntent ?? [];
  const boundaryRequests = o.boundaryRequests ?? [];
  const boundaryRedraws = o.boundaryRedraws ?? [];
  const phaseLines = o.phaseLines ?? [];
  if (!Array.isArray(byIntent) || !byIntent.every(isNote)) return "unreadable";
  if (!Array.isArray(boundaryRequests) || !boundaryRequests.every(isAnswer))
    return "unreadable";
  if (!Array.isArray(boundaryRedraws) || !boundaryRedraws.every(isRedrawn))
    return "unreadable";
  if (!Array.isArray(phaseLines) || !phaseLines.every(isPhaseLineEvent))
    return "unreadable";
  if (o.map !== undefined && !isRecordedMap(o.map)) return "unreadable";
  // Worded once here, inside `recordedOrder`'s guard, so the panel's own wording cannot throw.
  orderParagraphsHe(order);
  return {
    order,
    byIntent: byIntent as IntentNote[],
    boundaryRequests: boundaryRequests as BoundaryAnswer[],
    boundaryRedraws: boundaryRedraws as BoundaryRedrawn[],
    phaseLines,
    ...(o.map !== undefined ? { map: o.map as unknown as RecordedMap } : {}),
  };
}

/** The name a boundary the player redrew goes by on the debrief's map. */
export const REDRAWN_BOUNDARY_NAME_HE = "גבול גזרה — שורטט מחדש";

/**
 * The order's chart as it stood on `turn`, for the debrief's map: the
 * boundary the player last redrew by then (decision 134, step 3) in place of
 * the one drawn on the chart, or beside the rest where the form drew it.
 */
export function chartOnTurn(chart: readonly ChartMeasure[], redraws: readonly BoundaryRedrawn[], turn: number): ChartMeasure[] {
  const by = redraws.filter((r) => r.turn <= turn);
  const last = by[by.length - 1];
  if (!last) return [...chart];
  const line: ChartMeasure = {
    id: "redrawn",
    kind: "boundary",
    name: REDRAWN_BOUNDARY_NAME_HE,
    points: last.line.map((p) => ({ x: p.x, y: p.y })),
    left: [...last.left],
    right: [...last.right],
  };
  return [...chart.filter((m) => m.kind !== "boundary"), line];
}

/**
 * The order on the debrief's map at `turn` (decision 134): as the battle map
 * drew it then — the chart and the form's measures, with the boundary as it
 * ran from the last change by that turn, named as the player redrew it once
 * they have. A file saved before the map was kept draws the order's own chart
 * alone, with the line the player last redrew (`chartOnTurn`).
 */
export function orderMapOnTurn(recorded: RecordedOrder, turn: number): ChartMeasure[] {
  const map = recorded.map;
  if (!map) return chartOnTurn(chartOf(recorded.order.execution.measures), recorded.boundaryRedraws, turn);
  const now = map.boundaries.filter((b) => b.turn <= turn).pop();
  if (!now) return map.chart.map((m) => ({ ...m }));
  const at = map.chart.findIndex((m) => m.kind === "boundary");
  const was = at >= 0 ? map.chart[at] : undefined;
  const line: ChartMeasure = {
    id: was?.id ?? "boundary",
    kind: "boundary",
    name: now.redrawn ? REDRAWN_BOUNDARY_NAME_HE : (was?.name ?? ""),
    points: now.line.map((p) => ({ x: p.x, y: p.y })),
    left: [...now.left],
    right: [...now.right],
  };
  const out = map.chart.map((m) => ({ ...m }));
  if (at >= 0) out.splice(at, 1, line);
  else out.push(line);
  return out;
}

/** One thing done against the order, for the debrief. */
export interface OrderEvent {
  turn: number;
  text: string;
}

const COMBAT = PHASES.indexOf("combat");

/**
 * What was done against the order up to a step of the debrief, earliest first:
 * each answer by the intent where the order said nothing, and each boundary
 * request answered. A note is made as the company's movement questions are
 * asked, inside its turn, and the recording keeps only the turn — so a note of
 * the turn on screen waits for that turn's combat phase, never told before the
 * step that brought it about (a step late at most, never early). A boundary
 * answer is given as the turn opens, before any step of it. Planning's notes
 * (turn 0) come first.
 */
export function eventsAgainstOrder(
  recorded: RecordedOrder,
  turn: number,
  phase: Phase,
  names: (id: string) => string,
): OrderEvent[] {
  const pastMovement = PHASES.indexOf(phase) >= COMBAT;
  const noteDue = (t: number) =>
    t < turn || (t === turn && (t === 0 || pastMovement));
  return [
    ...recorded.byIntent
      .filter((n) => noteDue(n.turn))
      .map((n) => ({ turn: n.turn, text: intentNoteHe(n, names) })),
    ...recorded.boundaryRequests
      .filter((a) => a.turn <= turn)
      .map((a) => ({ turn: a.turn, text: boundaryAnswerHe(a) })),
    // A redraw that answered a request is told by its answer; one made unasked is told here (decision 134, step 3).
    ...recorded.boundaryRedraws
      .filter((r) => r.platoon === undefined && r.turn <= turn)
      .map((r) => ({ turn: r.turn, text: BOUNDARY_REDRAWN_HE })),
  ].sort((a, b) => a.turn - b.turn);
}

/**
 * What happened at the order's phase lines up to a step of the debrief, in
 * order (decision 134, step 4; the author, 2026-12-23): each platoon's report
 * of crossing, and each halt begun and released. An event of the turn on
 * screen waits until its own phase is over, never told before the step that
 * brought it about; the commander's word is given as the turn opens. `ended`:
 * the last step, after which nothing is held back.
 */
export function phaseLineReports(recorded: RecordedOrder, turn: number, phase: Phase, ended: boolean): OrderEvent[] {
  const now = PHASES.indexOf(phase);
  const due = (e: PhaseLineEvent) =>
    e.turn < turn || (e.turn === turn && (ended || now > PHASES.indexOf(e.phase) || (e.what === "released" && e.why === "onOrder")));
  return recorded.phaseLines.filter(due).map((e) => ({ turn: e.turn, text: phaseLineEventHe(e) }));
}
