import { ORDER_VERSION, drawnGeometry, type CompanyOrder, type ControlMeasure, type OrderTask, type Trigger } from "./order.js";
import type { ReferenceOrder } from "./referenceOrders.js";
import type { Point, Side } from "../engine/index.js";
import { BOUNDARY_SHORT_M, boundaryEnds, boundaryFrom, limitOfAdvanceFrom, sectorsFrom, type SectorHalf } from "./drill.js";
import { HOLD_SHORT_M } from "./company.js";
import { MAX_CHART_MEASURES, chartInForce, chartMeasures, chartObjective, chartOf, nextChartId, shapeOf, soundPoints, type ChartKind, type ChartMeasure } from "./chart.js";
import { defaultName } from "./chartText.js";
import { clipAreaToMap, clipSegmentToMap, hullRound, ringRound } from "./polyline.js";

/**
 * The order form's model (OPORD mode, decision 128): the choices the form
 * offers, and the `CompanyOrder` they make. Kept apart from the component so
 * what the form writes is tested without a browser, and so a reference plan
 * loaded as a template reads back into the same choices.
 */

/** H-hour as the form offers it: the shapes of trigger the reference plans use, and two more. */
export type HHour =
  /** Find, fix, then assault: the enemy held in sight `turns` turns, or the scouts all lost (decision 54). */
  | { kind: "fixed"; turns: number }
  /** In as soon as the enemy is found, or the scouts are lost. */
  | { kind: "found" }
  /** Fire first: by turn `byTurn` whatever, or the enemy fixed `turns` turns with the free missions down to `missions`, or the scouts lost. */
  | { kind: "prep"; turns: number; missions: number; byTurn: number }
  /** By the clock: on turn `turn` (a fifth turn, `GO_ASKED_EVERY`), or the scouts lost. */
  | { kind: "turn"; turn: number }
  | { kind: "atOnce" };

export type Axis = "straight" | "flank" | "west" | "east" | "scoutPost";

/** Everything the form sets, flat. */
export interface OrderChoices {
  situation: { enemy: string; friendly: string };
  intent: { purpose: string; endState: string };
  scouts: number | "onePerPlatoon";
  /** Each scout's post: an observation point's rank (1-based), or 0 for straight toward the objective. */
  posts: number[];
  waitIn: "place" | "deadGround";
  scoutsFireOnGo: boolean;
  hHour: HHour;
  /** Move up to the last cover before going: never, once the enemy is found, or at once. */
  moveUp: "no" | "found" | "atOnce";
  axis: Axis;
  tasks: Record<string, OrderTask>;
  bound: boolean;
  holdShort: boolean;
  priority: "centre" | "west" | "east" | "none";
  policy: CompanyOrder["execution"]["fires"]["policy"];
  holdFireUntilHHour: boolean;
  /** A limit of advance this many metres past the objective (decision 130); 0 for none. */
  loa: number;
  /** Each sectored platoon's primary half of the objective (decision 131); a platoon not named covers the whole of it. */
  sectors: Record<string, SectorHalf>;
  /** Each laned platoon's lane under the boundary (decision 132); none named, no boundary. */
  lanes: Record<string, SectorHalf>;
  /** The measures drawn on the battle chart (decision 134); absent in a save made before it. */
  chart?: ChartMeasure[];
  /** 4. Sustainment and 5. Command and signal, in the player's words (not compiled); absent in a save made before them. */
  sustainment?: string;
  command?: string;
}

export const OBJECTIVE_NAME = "OBJ";

const SCOUTS_LOST: Trigger = { when: "scoutsLost" };

export function triggerOf(h: HHour): Trigger {
  switch (h.kind) {
    case "fixed":
      return { any: [{ when: "enemyFixed", turns: h.turns }, SCOUTS_LOST] };
    case "found":
      return { any: [{ when: "enemyFound" }, SCOUTS_LOST] };
    case "prep":
      return { any: [{ when: "turn", turn: h.byTurn }, SCOUTS_LOST, { all: [{ when: "enemyFixed", turns: h.turns }, { when: "missionsLeft", atMost: h.missions }] }] };
    case "turn":
      return { any: [{ when: "turn", turn: h.turn }, SCOUTS_LOST] };
    case "atOnce":
      return { when: "atOnce" };
  }
}

/** The form's H-hour for a trigger it wrote, or undefined for one it does not offer. */
export function hHourOf(t: Trigger): HHour | undefined {
  const same = (a: Trigger, b: Trigger) => JSON.stringify(a) === JSON.stringify(b);
  if ("when" in t && t.when === "atOnce") return { kind: "atOnce" };
  if (!("any" in t)) return undefined;
  const [first] = t.any;
  if (!first || !("when" in first)) return undefined;
  const guesses: HHour[] = [];
  if (first.when === "enemyFixed") guesses.push({ kind: "fixed", turns: first.turns });
  if (first.when === "enemyFound") guesses.push({ kind: "found" });
  if (first.when === "turn") {
    guesses.push({ kind: "turn", turn: first.turn });
    const all = t.any[2];
    if (all && "all" in all) {
      const fixed = all.all.find((x) => "when" in x && x.when === "enemyFixed");
      const left = all.all.find((x) => "when" in x && x.when === "missionsLeft");
      if (fixed && "when" in fixed && fixed.when === "enemyFixed" && left && "when" in left && left.when === "missionsLeft")
        guesses.push({ kind: "prep", turns: fixed.turns, missions: left.atMost, byTurn: first.turn });
    }
  }
  return guesses.find((h) => same(triggerOf(h), t));
}

/**
 * Which of the form's own measures the chart's drawn ones stand in for
 * (decision 134, step 2; ⚠️ ours): a measure drawn and in force replaces the
 * form's measure of the same kind — a company's one objective, assault
 * position, final coordination line, limit of advance and boundary; the
 * form's axis, by any drawn checkpoint or an axis of advance drawn for the
 * whole company; and a platoon's support-by-fire
 * position and sector, by one drawn for that platoon. The form's own choice
 * is kept as it was set, and is the order's again when the drawing is deleted.
 */
export interface Replaced {
  /** A drawn line of departure: the scenario's start line is not written (decision 134, step 4). */
  lineOfDeparture: boolean;
  objective: boolean;
  assaultPosition: boolean;
  finalCoordinationLine: boolean;
  limitOfAdvance: boolean;
  boundary: boolean;
  checkpoint: boolean;
  /** The platoons with a drawn support-by-fire position, and with a drawn sector. */
  support: string[];
  sectors: string[];
}

export function replacedByChart(chart: readonly ChartMeasure[] | undefined): Replaced {
  const drawn = chartInForce(chart ?? []);
  const has = (k: ChartKind) => drawn.some((m) => m.kind === k);
  const given = (k: ChartKind) => drawn.flatMap((m) => (m.kind === k && m.platoon ? [m.platoon] : []));
  return {
    lineOfDeparture: has("lineOfDeparture"),
    objective: has("objective"),
    assaultPosition: has("assaultPosition"),
    finalCoordinationLine: has("finalCoordinationLine"),
    limitOfAdvance: has("limitOfAdvance"),
    boundary: has("boundary"),
    checkpoint: has("checkpoint") || drawn.some((m) => (m.kind === "axisOfAdvance" || m.kind === "directionOfAttack") && !m.unit),
    support: given("supportByFirePosition"),
    sectors: given("sectorOfFire"),
  };
}

/** The form's choices as the order takes them: each one a drawn measure replaces, off ({@link Replaced}). */
export function formInForce(c: OrderChoices): OrderChoices {
  const r = replacedByChart(c.chart);
  return {
    ...c,
    // Not "move up": a drawn assault position says where, the form still says when (the author, 2026-12-08).
    ...(r.finalCoordinationLine ? { holdShort: false } : {}),
    ...(r.limitOfAdvance ? { loa: 0 } : {}),
    ...(r.boundary ? { lanes: {} } : {}),
    ...(r.checkpoint ? { axis: "straight" as const } : {}),
    sectors: Object.fromEntries(Object.entries(c.sectors).filter(([p]) => !r.sectors.includes(p))),
  };
}

/** The order the choices make, for `scenario` and `side`. */
export function orderOf(all: OrderChoices, scenario: string, side: Side, byTurn?: number): CompanyOrder {
  // A measure drawn on the chart stands in for the form's own of the same kind (decision 134, step 2).
  const r = replacedByChart(all.chart);
  const c = formInForce(all);
  const objective = r.objective ? chartObjective(all.chart ?? [])!.name : OBJECTIVE_NAME;
  // The scenario's start line, unless the chart draws the line of departure (decision 134, step 4).
  const measures: ControlMeasure[] = r.lineOfDeparture ? [] : [{ kind: "lineOfDeparture", at: { suggested: "startLine" } }];
  if (!r.objective) measures.push({ kind: "objective", name: OBJECTIVE_NAME, at: { suggested: "brief" } });
  for (const [platoon, task] of Object.entries(c.tasks))
    if (task === "support" && !r.support.includes(platoon)) measures.push({ kind: "supportByFirePosition", name: `SBF ${platoon}`, platoon, at: { suggested: "smallArmsReach" } });
  if (c.holdShort) measures.push({ kind: "finalCoordinationLine", holdUntilLifted: true });
  // "Move up": to the engine's last cover, or — where the chart draws the assault position — to that, below.
  const occupy: Trigger | undefined = c.moveUp === "no" ? undefined : c.moveUp === "found" ? { when: "enemyFound" } : { when: "atOnce" };
  if (occupy && !r.assaultPosition) measures.push({ kind: "assaultPosition", at: { suggested: "lastCover" }, occupy });
  if (c.loa > 0) measures.push({ kind: "limitOfAdvance", beyondM: c.loa });
  for (const [platoon, primary] of Object.entries(c.sectors)) measures.push({ kind: "sectorOfFire", platoon, primary });
  if (Object.keys(c.lanes).length) measures.push({ kind: "boundary", lanes: { ...c.lanes } });
  if (c.axis !== "straight")
    measures.push({
      kind: "checkpoint",
      name: "CP 1",
      at: c.axis === "scoutPost" ? { suggested: "scoutPost" } : c.axis === "flank" ? { suggested: "flank" } : { suggested: "flank", side: c.axis },
    });
  // The battle chart's drawn measures, after the form's own (decision 134). The assault position in force — the first drawn —
  // takes the form's "move up": the drawing says where, the form when (the author, 2026-12-08).
  let moved = false;
  for (const m of chartMeasures(c.chart ?? [])) {
    if (m.kind === "assaultPosition" && occupy && !moved) {
      measures.push({ ...m, occupy });
      moved = true;
    } else measures.push(m);
  }
  const scouts = c.scouts === "onePerPlatoon" ? undefined : c.scouts;
  const posts = c.posts.slice(0, scouts ?? c.posts.length);
  // A post left as the engine's own choice for that scout is not written: the order says only what the player set.
  const written = posts.map((rank, i) => (rank === 0 ? { suggested: "towardObjective" as const } : { suggested: "observationPoint" as const, rank: rank || i + 1 }));
  const defaultPosts = written.every((p, i) => p.suggested === "observationPoint" && p.rank === i + 1);
  return {
    version: ORDER_VERSION,
    scenario,
    side,
    ...(c.situation.enemy || c.situation.friendly ? { situation: { ...(c.situation.enemy ? { enemy: c.situation.enemy } : {}), ...(c.situation.friendly ? { friendly: c.situation.friendly } : {}) } } : {}),
    mission: { task: "attack", objective, ...(byTurn !== undefined ? { byTurn } : {}) },
    execution: {
      intent: { purpose: c.intent.purpose, endState: c.intent.endState },
      recon: { squads: c.scouts, ...(defaultPosts ? {} : { posts: written }), waitIn: c.waitIn, baseOfFireOnGo: c.scoutsFireOnGo },
      timeOfAttack: triggerOf(c.hHour),
      tasks: { ...c.tasks },
      boundByPlatoon: c.bound,
      fires: { priorityTarget: c.priority, policy: c.policy, holdUntilTimeOfAttack: c.holdFireUntilHHour },
      measures,
    },
    ...(c.sustainment?.trim() ? { sustainment: c.sustainment } : {}),
    ...(c.command?.trim() ? { command: c.command } : {}),
  };
}

/** The form's choices for an order it can show (a reference plan as a template); undefined for one it cannot. */
export function choicesOf(o: CompanyOrder): OrderChoices | undefined {
  const ex = o.execution;
  const hHour = hHourOf(ex.timeOfAttack);
  if (!hHour) return undefined;
  // The form's own measures are the ones in force and not drawn: a drawn one is the chart's, read below.
  const formed = o.execution.measures.filter((x) => drawnGeometry(x) === undefined);
  const m = <K extends ControlMeasure["kind"]>(k: K) => formed.find((x): x is Extract<ControlMeasure, { kind: K }> => x.kind === k);
  const chart = chartOf(ex.measures);
  // "Move up" is the form's beside a drawn assault position too: read off the one in force, drawn or not.
  const ap = o.execution.measures.find((x): x is Extract<ControlMeasure, { kind: "assaultPosition" }> => x.kind === "assaultPosition");
  const cp = m("checkpoint");
  const at = cp && "suggested" in cp.at ? cp.at : undefined;
  const axis: Axis = !at ? "straight" : at.suggested === "scoutPost" ? "scoutPost" : at.suggested === "flank" ? (at.side ?? "flank") : "straight";
  return {
    situation: { enemy: o.situation?.enemy ?? "", friendly: o.situation?.friendly ?? "" },
    ...(o.sustainment ? { sustainment: o.sustainment } : {}),
    ...(o.command ? { command: o.command } : {}),
    intent: { purpose: ex.intent.purpose, endState: ex.intent.endState },
    scouts: ex.recon.squads,
    posts: (ex.recon.posts ?? []).map((p) => ("suggested" in p && p.suggested === "observationPoint" ? p.rank : 0)),
    waitIn: ex.recon.waitIn,
    scoutsFireOnGo: ex.recon.baseOfFireOnGo,
    hHour,
    moveUp: !ap?.occupy ? "no" : "when" in ap.occupy && ap.occupy.when === "atOnce" ? "atOnce" : "found",
    axis,
    tasks: { ...ex.tasks },
    bound: ex.boundByPlatoon,
    holdShort: !!m("finalCoordinationLine")?.holdUntilLifted,
    priority: ex.fires.priorityTarget,
    policy: ex.fires.policy,
    holdFireUntilHHour: ex.fires.holdUntilTimeOfAttack,
    loa: m("limitOfAdvance")?.beyondM ?? 0,
    sectors: Object.fromEntries(formed.flatMap((x) => (x.kind === "sectorOfFire" && x.primary ? [[x.platoon, x.primary] as const] : []))),
    lanes: { ...(m("boundary")?.lanes ?? {}) },
    ...(chart.length ? { chart } : {}),
  };
}

/** The intent the form opens with: the tasking's, in Hebrew, for the player to rewrite. */
export const DEFAULT_INTENT = {
  purpose: "היעד נכבש כדי שהגדוד יוכל להשתמש בו.",
  endState: "האויב אינו על היעד, והפלוגה עליו עד המועד ועדיין כשירה להילחם.",
};

/** The form's opening order: the first reference plan's, in the player's words. */
export function defaultChoices(templates: readonly ReferenceOrder[]): OrderChoices {
  const c = templates[0] ? choicesOf(templates[0].order) : undefined;
  if (c) return { ...c, intent: { ...DEFAULT_INTENT } };
  return (
    c ?? {
      situation: { enemy: "", friendly: "" },
      intent: { ...DEFAULT_INTENT },
      scouts: "onePerPlatoon",
      posts: [],
      waitIn: "deadGround",
      scoutsFireOnGo: false,
      hHour: { kind: "fixed", turns: 4 },
      moveUp: "no",
      axis: "straight",
      tasks: {},
      bound: false,
      holdShort: false,
      priority: "centre",
      policy: "doctrine",
      holdFireUntilHHour: false,
      loa: 0,
      sectors: {},
      lanes: {},
    }
  );
}

/** How many scouts the choices send, on a side with `platoons` platoons (as the planning question reads it: one a platoon, at most three). */
export function scoutCount(c: OrderChoices, platoons: number): number {
  return c.scouts === "onePerPlatoon" ? Math.max(1, Math.min(3, platoons)) : c.scouts;
}

/** Each scout's post as the battle will take it: the rank set, else the scout's own (scout i to point i), 0 straight. */
export function effectivePosts(c: OrderChoices, platoons: number): number[] {
  return Array.from({ length: scoutCount(c, platoons) }, (_, i) => c.posts[i] ?? i + 1);
}

/**
 * A post as the battle will take it on ground offering `points` observation
 * points: a rank past them is the best one (the order's intent, logged), and
 * with none at all a scout goes straight.
 */
export function postAsTaken(rank: number, points: number): number {
  if (rank === 0 || points === 0) return 0;
  return rank > points ? 1 : rank;
}

/** A place on the map the form offers (`MapView`'s `OrderMark`, without the map's types). */
export interface FormMark {
  id: string;
  at: { x: number; y: number };
  label: string;
  kind: "op" | "flank" | "assault" | "target" | "objective" | "loa" | "sector" | "boundary";
  chosen: boolean;
  /** A line's other end: the mark is drawn from `at` to here. */
  to?: { x: number; y: number };
}

const TARGET_NAMES = { centre: "מרכז", west: "מערב", east: "מזרח" } as const;
const HALF_NAMES = { west: "חצי מערבי", east: "חצי מזרחי" } as const;
const LANE_NAMES = { west: "נתיב מערבי", east: "נתיב מזרחי" } as const;

/**
 * The order on the battle map once it is given (decisions 130-134), drawn as
 * doctrine draws it (FM 1-02.2; the author, 2026-12-09): the chart, and the
 * form's own measures as the chart would draw them (`drawSuggestions`) where
 * the battle carries them out there — the objective, the limit of advance,
 * the sectors, the checkpoint. Not the form's final coordination line or
 * assault position: the drill holds short of the nearest enemy, not of a line,
 * and moves up where the scouts found ground on the day, so a line or an
 * outline drawn for them would show the player a place the company will not
 * use. The boundary is the one in force, wherever redraws and granted
 * requests have put it, with its sides as they now are, in the place of the
 * one it replaces: an order has one boundary at most (`measureRefusals`).
 */
export function battleChart(
  ground: Parameters<typeof formMarks>[0],
  all: OrderChoices,
  extent: { width: number; height: number },
  boundary?: { line: readonly Point[]; left: readonly string[]; right: readonly string[] },
): ChartMeasure[] {
  const own = new Set((all.chart ?? []).map((m) => m.id));
  const drawn = drawSuggestions(ground, all, extent).filter((m) => own.has(m.id) || (m.kind !== "finalCoordinationLine" && m.kind !== "assaultPosition"));
  const at = drawn.findIndex((m) => m.kind === "boundary");
  const was = at >= 0 ? drawn[at] : undefined;
  if (at >= 0) drawn.splice(at, 1);
  if (!boundary || !soundPoints("line", boundary.line)) return drawn;
  const line: ChartMeasure = {
    id: was?.id ?? nextChartId(drawn),
    kind: "boundary",
    name: was?.name ?? defaultName(drawn, "boundary"),
    points: boundary.line.map((p) => ({ x: p.x, y: p.y })),
    left: [...boundary.left],
    right: [...boundary.right],
  };
  drawn.splice(at >= 0 ? at : 0, 0, line);
  return drawn;
}

/** The boundary's label on the map: who is in which lane. */
export function boundaryLabel(lanes: Readonly<Record<string, SectorHalf>>): string {
  const of = (h: SectorHalf) => Object.entries(lanes).filter(([, x]) => x === h).map(([p]) => p).join(", ");
  return `גבול גזרה: ${(["west", "east"] as const).filter((h) => of(h)).map((h) => `${LANE_NAMES[h]} — ${of(h)}`).join(" · ")}`;
}
/** How far each way from the objective the line between the sectors is drawn: across the whole position (ours). */
const SECTOR_LINE_M = 400;

/** The places the form draws, from what the battle will offer and what is chosen. */
export function formMarks(
  ground: { objective: { x: number; y: number }; startLine: { x: number; y: number }; observationPoints: readonly { x: number; y: number }[]; flanks: readonly { side: "west" | "east"; at: { x: number; y: number } }[]; assaultPosition: { x: number; y: number } | undefined; assaultPlaces?: readonly { x: number; y: number }[]; planned: readonly { x: number; y: number }[]; platoons: readonly string[] },
  all: OrderChoices,
): FormMark[] {
  // What a drawn measure replaces is the chart's to show, not the form's (decision 134, step 2).
  const over = replacedByChart(all.chart);
  const c = formInForce(all);
  const posts = effectivePosts(c, ground.platoons.length).map((r) => postAsTaken(r, ground.observationPoints.length));
  const marks: FormMark[] = over.objective ? [] : [{ id: "objective", at: ground.objective, label: "יעד (לפי התדריך)", kind: "objective", chosen: true }];
  ground.observationPoints.forEach((at, i) => {
    const scouts = posts.flatMap((r, s) => (r === i + 1 ? [s + 1] : []));
    marks.push({ id: `op:${i + 1}`, at, label: `נ"ת ${i + 1}${scouts.length ? ` — סייר ${scouts.join(", ")}` : ""}`, kind: "op", chosen: scouts.length > 0 });
  });
  if (!over.checkpoint)
    for (const f of ground.flanks)
      marks.push({ id: `flank:${f.side}`, at: f.at, label: f.side === "west" ? "אגף מערבי" : "אגף מזרחי", kind: "flank", chosen: c.axis === f.side || (c.axis === "flank" && f === ground.flanks[0]) });
  if (ground.assaultPosition && !over.assaultPosition) marks.push({ id: "assault", at: ground.assaultPosition, label: "עמדת הסתערות (בערך)", kind: "assault", chosen: c.moveUp !== "no" });
  if (c.loa > 0) {
    const loa = limitOfAdvanceFrom(ground.startLine, ground.objective, c.loa);
    const across = { x: -loa.beyond.y * loa.halfWidth, y: loa.beyond.x * loa.halfWidth };
    marks.push({
      id: "loa",
      at: { x: loa.at.x - across.x, y: loa.at.y - across.y },
      to: { x: loa.at.x + across.x, y: loa.at.y + across.y },
      label: `קו גבול התקדמות — ${c.loa} מ' מעבר ליעד`,
      kind: "loa",
      chosen: true,
    });
  }
  const sectored = Object.entries(c.sectors);
  if (sectored.length) {
    // The line of attack through the objective, which splits it into the two halves (decision 131).
    const s = sectorsFrom(ground.startLine, ground.objective, c.sectors);
    const along = { x: -s.west.y * SECTOR_LINE_M, y: s.west.x * SECTOR_LINE_M };
    const of = (h: SectorHalf) => sectored.filter(([, x]) => x === h).map(([p]) => p).join(", ");
    const words = (["west", "east"] as const).filter((h) => of(h)).map((h) => `${HALF_NAMES[h]} — ${of(h)}`);
    marks.push({
      id: "sector",
      at: { x: ground.objective.x - along.x, y: ground.objective.y - along.y },
      to: { x: ground.objective.x + along.x, y: ground.objective.y + along.y },
      label: `גזרות אש: ${words.join(" · ")}`,
      kind: "sector",
      chosen: true,
    });
  }
  const laned = Object.entries(c.lanes);
  if (laned.length) {
    const [from, to] = boundaryEnds(boundaryFrom(ground.startLine, ground.objective, c.lanes));
    marks.push({ id: "boundary", at: from, to, label: boundaryLabel(c.lanes), kind: "boundary", chosen: true });
  }
  (["centre", "west", "east"] as const).forEach((t, i) => {
    const at = ground.planned[i];
    if (at) marks.push({ id: `target:${t}`, at, label: `מטרה ${i + 1} — ${TARGET_NAMES[t]}${c.priority === t ? " (עדיפות)" : ""}`, kind: "target", chosen: c.priority === t });
  });
  return marks;
}

/**
 * How big the game's suggestions are drawn when they are made measures to
 * move (⚠️ ours, tentative): the objective as wide as the drill's own radius
 * for "on the objective" (`consolidate.nothingWithin`), so the outline takes
 * what the radius took; a line, across the position. The assault position is
 * an outline round the covered ground each squad would move up to (the
 * author, 2026-12-08, by doctrine: "the last covered and concealed position",
 * FM 3-90 para A-44, ATP 3-21.8 para 7-113 — its size is the ground's), this
 * far clear of each squad's place so that a place inside the outline is at
 * it (`SPOT_MARGIN_M` and half the grid of places); a ring only where the
 * ground gives no squad a place.
 */
export const SUGGESTED = { objectiveM: 100, assaultPositionM: 40, assaultMarginM: 30, lineHalfM: 400 } as const;

/**
 * "Start from the game's suggestions" (decision 134, step 2): the chart with
 * what the form now says drawn on it, each measure where the game would put
 * it, for the player to move — the objective always; the limit of advance,
 * the boundary, the sectors, the final coordination line, the axis' point
 * and the assault position where the form has them; never a support-by-fire
 * position, which the game has no place for. A measure the chart already draws in force is left as drawn. The
 * form's own choices are not changed: a drawn measure stands in for them
 * ({@link formInForce}), and deleting it gives the form's back.
 *
 * A drawn measure is not always the form's by another name: a
 * half-objective sector is the whole ground on that side, a drawn one its
 * outline; the final coordination line is a line on the ground, the form's
 * tick a distance from the nearest enemy. The assault position keeps the
 * form's "move up" (the author, 2026-12-08): the company moves up into the
 * drawn outline when the form says. Its outline is round the covered ground
 * the form's own move-up would take the squads to from where they start,
 * with the enemy where the plan puts it — the form's own takes it where the
 * scouts found it, squad by squad, on the day.
 */
export function drawSuggestions(
  ground: Parameters<typeof formMarks>[0],
  all: OrderChoices,
  extent: { width: number; height: number },
): ChartMeasure[] {
  const over = replacedByChart(all.chart);
  const c = formInForce(all);
  const chart: ChartMeasure[] = [...(all.chart ?? [])];
  const { objective, startLine } = ground;
  const d = Math.hypot(objective.x - startLine.x, objective.y - startLine.y) || 1;
  const along = { x: (objective.x - startLine.x) / d, y: (objective.y - startLine.y) / d };
  const square = { x: -along.y, y: along.x };
  const at = (forward: number, sideways: number): Point => ({ x: objective.x + along.x * forward + square.x * sideways, y: objective.y + along.y * forward + square.y * sideways });
  const add = (kind: ChartKind, points: Point[], more: Partial<ChartMeasure> = {}) => {
    if (chart.length >= MAX_CHART_MEASURES) return;
    const m: ChartMeasure = { id: nextChartId(chart), kind, name: defaultName(chart, kind), points: points.map((p) => ({ x: p.x, y: p.y })), ...more };
    // What the map's edge leaves of a suggestion may be no drawing at all (a line cut to a pace): then it is not drawn.
    if (soundPoints(shapeOf(m), m.points)) chart.push(m);
  };
  const area = (kind: ChartKind, outline: Point[], more: Partial<ChartMeasure> = {}) => {
    const cut = clipAreaToMap(outline, extent.width, extent.height);
    if (cut.length >= 3) add(kind, cut, more);
  };
  const line = (kind: ChartKind, a: Point, b: Point, more: Partial<ChartMeasure> = {}) => {
    const cut = clipSegmentToMap(a, b, extent.width, extent.height);
    if (cut) add(kind, cut, more);
  };
  if (!over.objective) area("objective", ringRound(objective, SUGGESTED.objectiveM));
  if (c.loa > 0) line("limitOfAdvance", at(c.loa, -SUGGESTED.lineHalfM), at(c.loa, SUGGESTED.lineHalfM));
  if (c.holdShort) line("finalCoordinationLine", at(-HOLD_SHORT_M, -SUGGESTED.lineHalfM), at(-HOLD_SHORT_M, SUGGESTED.lineHalfM));
  const laned = Object.entries(c.lanes);
  if (laned.length) {
    // The form's boundary, start line to short of the objective; its west lane is the line's left or its right as it runs.
    const s = sectorsFrom(startLine, objective, {});
    const westIsLeft = s.west.x * along.y - s.west.y * along.x > 0;
    const of = (h: SectorHalf) => laned.filter(([, x]) => x === h).map(([p]) => p);
    const [left, right] = westIsLeft ? [of("west"), of("east")] : [of("east"), of("west")];
    line("boundary", startLine, at(-Math.min(d, BOUNDARY_SHORT_M), 0), { left, right });
  }
  for (const [platoon, half] of Object.entries(c.sectors)) {
    const s = sectorsFrom(startLine, objective, {});
    const out = (half === "west" ? 1 : -1) * SUGGESTED.lineHalfM;
    const side = { x: s.west.x * out, y: s.west.y * out };
    const a = at(-SUGGESTED.lineHalfM, 0);
    const b = at(SUGGESTED.lineHalfM, 0);
    area("sectorOfFire", [a, b, { x: b.x + side.x, y: b.y + side.y }, { x: a.x + side.x, y: a.y + side.y }], { platoon });
  }
  if (c.axis !== "straight") {
    const scout = effectivePosts(c, ground.platoons.length).map((rank) => postAsTaken(rank, ground.observationPoints.length)).find((rank) => rank > 0);
    const via = c.axis === "scoutPost" ? (scout ? ground.observationPoints[scout - 1] : undefined) : (ground.flanks.find((f) => f.side === c.axis) ?? ground.flanks[0])?.at;
    if (via) add("checkpoint", [via]);
  }
  if (c.moveUp !== "no" && !over.assaultPosition) {
    const places = ground.assaultPlaces ?? [];
    if (places.length) area("assaultPosition", hullRound(places, SUGGESTED.assaultMarginM));
    else if (ground.assaultPosition) area("assaultPosition", ringRound(ground.assaultPosition, SUGGESTED.assaultPositionM));
  }
  // No support-by-fire position: the game has no place for one to suggest — its base of fire stops where each squad first has the
  // enemy in reach and in sight, its machine guns far back — and a ring tried on the line of attack cost a supporting plan 6 to 13
  // points in 100 (balance.md, *The drawn measures*). A supporting platoon's position is the player's to draw.
  return chart;
}

/**
 * A click on a mark: an observation point to the scout being placed
 * (`scout`, 1-based); a flank as the axis, again to clear it; the assault
 * position on or off; a fire-plan point as the priority target, again for none.
 */
export function applyMark(c: OrderChoices, id: string, scout: number, platoons: number): OrderChoices {
  const [kind, value] = id.split(":");
  if (kind === "op") {
    const posts = effectivePosts(c, platoons);
    if (scout < 1 || scout > posts.length) return c;
    posts[scout - 1] = Number(value);
    return { ...c, posts };
  }
  if (kind === "flank") return { ...c, axis: c.axis === value ? "straight" : (value as "west" | "east") };
  if (kind === "assault") return { ...c, moveUp: c.moveUp === "no" ? "found" : "no" };
  if (kind === "target") return { ...c, priority: c.priority === value ? "none" : (value as "centre" | "west" | "east") };
  return c;
}
