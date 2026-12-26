import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MeasureGraphic, brokenAtMiddle, designation } from "./components/ChartGraphics.js";
import { recordedOrder } from "./orderText.js";
import { DEFENCE_DRAFT_KEY, DEFENCE_DRAFT_VERSION, ORDER_DRAFT_KEY, ORDER_DRAFT_VERSION, clearDefenceDraft, clearOrderDraft, loadDefenceDraft, loadOrderDraft, storeDefenceDraft, storeOrderDraft } from "./session.js";
import { orderGround } from "./orderedAttacker.js";
import {
  CHART_KINDS,
  FSCM_TYPES,
  MAX_CHART_MEASURES,
  chartMeasure,
  chartMeasures,
  chartOf,
  chartRefusals,
  finishedPoints,
  insideArea,
  isChart,
  measureAt,
  minPoints,
  moved,
  movedWithin,
  needsPlatoon,
  nextChartId,
  shapeOf,
  simplify,
  smooth,
  snapPoint,
  withPointAfter,
  withPointAt,
  withoutPoint,
  type ChartMeasure,
  type ChartShape,
} from "./chart.js";
import { defaultName, kindHe, kindsByShape } from "./chartText.js";
import { contourSegments } from "./contours.js";
import { MAX_DRAWN_POINTS, MAX_MEASURES, boundaryLanes, carriedOut, limitOfAdvanceM, refusedMeasures, validateOrder, type CompanyOrder, type ControlMeasure } from "./order.js";
import { choicesOf, defaultChoices, orderOf, type OrderChoices } from "./orderForm.js";
import { orderParagraphsHe } from "./orderText.js";
import { REFERENCE_ORDERS } from "./referenceOrders.js";
import { telAzekaAssaultListing } from "./scenarios/telAzekaAssault.js";
import { ComputerDefender } from "./computerSide.js";
import { buildActivations } from "./hotseat.js";
import { OrderedAttacker } from "./orderedAttacker.js";
import { stateDigest, type Point } from "../engine/index.js";

/**
 * The battle chart (decision 134; the author, 2026-11-30): every control
 * measure with a place drawn on the map as doctrine draws it, kept in the
 * order, and — until the battle carries its drawn form out — marked drawn
 * only and ignored. Since step 2 (2026-12-08) the battle carries out the
 * drawn form of the measures it already carried out; what each then does is
 * `drawnMeasures.test.ts`'s.
 */

const POINTS: Record<ChartShape, Point[]> = {
  point: [{ x: 300, y: 400 }],
  line: [{ x: 100, y: 500 }, { x: 300, y: 520 }, { x: 600, y: 480 }],
  area: [{ x: 400, y: 200 }, { x: 500, y: 200 }, { x: 520, y: 300 }, { x: 390, y: 310 }],
};

/** One measure of every kind the chart draws, the fire support coordination measures each by its type. */
function everyMeasure(): ChartMeasure[] {
  const out: ChartMeasure[] = [];
  const add = (m: Omit<ChartMeasure, "id" | "name" | "points">) => {
    const shape = shapeOf(m);
    out.push({
      id: nextChartId(out),
      name: defaultName(out, m.kind, m.fscm),
      points: POINTS[shape].map((p) => ({ ...p })),
      ...m,
      // The attack-by-fire position BLUE-3's: a platoon has one task, and that one its own (decision 134, step 4).
      ...(needsPlatoon(m.kind) ? { platoon: m.kind === "attackByFirePosition" ? "BLUE-3" : "BLUE-2" } : {}),
      // A boundary's two sides, each given a platoon (decision 134, step 2).
      ...(m.kind === "boundary" ? { left: ["BLUE-1"], right: ["BLUE-3"] } : {}),
      // A platoon's direction of attack, along the company's axis: a unit has one or the other (decision 134, step 4).
      ...(m.kind === "directionOfAttack" ? { unit: "BLUE-1" } : {}),
      // A point of departure on the line of departure, where the platoon crosses it (decision 134, step 4).
      ...(m.kind === "pointOfDeparture" ? { points: [{ ...POINTS.line[1]! }] } : {}),
    });
  };
  for (const kind of CHART_KINDS) add({ kind });
  for (const fscm of FSCM_TYPES) add({ kind: "fscm", fscm });
  return out;
}

const CHOICES: OrderChoices = defaultChoices(REFERENCE_ORDERS);
/** BLUE-2 supports and BLUE-3 attacks by fire: each position is drawn for its platoon, and given only to a platoon on its task. */
const SUPPORTING: OrderChoices = { ...CHOICES, tasks: { "BLUE-2": "support", "BLUE-3": "attackByFire" } };
const withChart = (chart: ChartMeasure[]): OrderChoices => ({ ...SUPPORTING, chart });
/** The drawn measures the battle does not carry out yet: every kind but the eight step 2 made act. */
const notCarriedOut = (chart: ChartMeasure[]) => chart.filter((m) => !carriedOut(chartMeasure(m)));
/** Every measure the attack carries out as drawn, one of each: an order it gives. */
const everyCarriedOut = (): ChartMeasure[] => everyMeasure().filter((m) => carriedOut(chartMeasure(m)));
const order = (c: OrderChoices) => orderOf(c, telAzekaAssaultListing.id, "BLUE", 60);

describe("the battle chart in the order (decision 134)", () => {
  it("draws every measure with a place in the shape doctrine gives it", () => {
    expect(kindsByShape("line")).toEqual(expect.arrayContaining(["lineOfDeparture", "phaseLine", "boundary", "limitOfAdvance", "axisOfAdvance"]));
    expect(kindsByShape("point")).toEqual(["checkpoint", "pointOfDeparture", "targetReferencePoint"]);
    expect(kindsByShape("area")).toEqual(expect.arrayContaining(["objective", "assaultPosition", "supportByFirePosition", "engagementArea", "sectorOfFire"]));
    expect(everyMeasure()).toHaveLength(CHART_KINDS.length + FSCM_TYPES.length);
    for (const m of everyMeasure()) expect(kindHe(m.kind, m.fscm), m.kind).toBeTruthy();
  });

  it("keeps every drawn measure in the order and reads the same chart back, through a file", () => {
    const chart = everyMeasure();
    const o = order(withChart(chart));
    // As a recording or a save holds it.
    const read = JSON.parse(JSON.stringify(o)) as typeof o;
    const back = choicesOf(read)?.chart ?? [];
    expect(back.map(({ id: _id, ...m }) => m)).toEqual(chart.map(({ id: _id, widthM: _w, ...m }) => (m.kind === "axisOfAdvance" ? { ...m, widthM: 400 } : m)));
    // …and the form's own choices come back untouched by the chart beside them.
    const { chart: _chart, ...form } = choicesOf(read)!;
    expect(form).toEqual(choicesOf(order(SUPPORTING)));
    // The order made from what was read is the order that was written.
    expect(order(choicesOf(read)!)).toEqual(read);
  });

  it("writes a drawn measure in place of the form's own of its kind, and the form's again once the drawing is gone", () => {
    // The form's lanes, limit of advance, assault position and final coordination line — and on the chart one of each, drawn.
    const laned: OrderChoices = { ...SUPPORTING, lanes: { "BLUE-1": "west", "BLUE-2": "east" }, loa: 200, moveUp: "found", holdShort: true, axis: "west", sectors: { "BLUE-2": "east", "BLUE-3": "west" } };
    const written = order({ ...laned, chart: everyCarriedOut() });
    expect(validateOrder(written, ["BLUE-1", "BLUE-2", "BLUE-3"])).toEqual([]);
    const inForce = written.execution.measures;
    const drawn = (m: ControlMeasure) => "line" in m || "area" in m || ("at" in m && ("area" in m.at || "at" in m.at));
    // One of each, and it is the drawn one: the battle is never given the same measure twice.
    for (const kind of ["objective", "limitOfAdvance", "boundary", "assaultPosition", "finalCoordinationLine", "checkpoint", "supportByFirePosition"] as const) {
      const of = inForce.filter((m) => m.kind === kind);
      expect(of.map(drawn), kind).toEqual([true]);
    }
    // The mission names the objective drawn.
    expect(written.mission.objective).toBe("יעד 1");
    expect(limitOfAdvanceM(written)).toBeUndefined();
    expect(boundaryLanes(written)).toEqual({});
    // A sector drawn for one platoon replaces that platoon's half only.
    expect(inForce.flatMap((m) => (m.kind === "sectorOfFire" ? [[m.platoon, m.primary ?? "drawn"]] : []))).toEqual([["BLUE-3", "west"], ["BLUE-2", "drawn"]]);
    // The form's own choices were not touched: with the chart cleared they are the order again.
    const cleared = order({ ...laned, chart: [] });
    expect(limitOfAdvanceM(cleared)).toBe(200);
    expect(boundaryLanes(cleared)).toEqual(laned.lanes);
    expect(cleared.mission.objective).toBe("OBJ");
    // Read back, the order makes itself again.
    expect(order(choicesOf(written)!)).toEqual(written);
  });

  it("names a new measure by its kind and the next number, and numbers a kind apart from the others", () => {
    const chart: ChartMeasure[] = [];
    for (const kind of ["phaseLine", "phaseLine", "checkpoint"] as const) chart.push({ id: nextChartId(chart), kind, name: defaultName(chart, kind), points: POINTS[shapeOf({ kind })] });
    expect(chart.map((m) => m.name)).toEqual(["קו בקרה 1", "קו בקרה 2", "נקודת ציון 1"]);
    expect(chart.map((m) => m.id)).toEqual(["m1", "m2", "m3"]);
    // An id taken out is not given again while a later one stands.
    expect(nextChartId([chart[0]!, chart[2]!])).toBe("m4");
  });

  it("refuses an order with a drawn measure the attack does not carry out, or one more of a kind than it carries out, each marked (decision 128)", () => {
    const chart = everyMeasure();
    // Every kind the attack carries out as drawn — step 2's eight, and step 4's line and point of departure, phase line, axis of advance,
    // direction of attack, probable line of deployment, attack-by-fire position, target reference point, trigger line and every fire
    // support coordination measure; refused, the defence's own: the battle position and the engagement area.
    const acted = ["lineOfDeparture", "phaseLine", "boundary", "probableLineOfDeployment", "finalCoordinationLine", "limitOfAdvance", "triggerLine", "axisOfAdvance", "directionOfAttack", "checkpoint", "pointOfDeparture", "targetReferencePoint", "objective", "assaultPosition", "attackByFirePosition", "supportByFirePosition", "sectorOfFire", ...FSCM_TYPES.map(() => "fscm")];
    expect(chart.filter((m) => !chartRefusals(chart).has(m.id)).map((m) => m.kind)).toEqual(acted);
    expect(notCarriedOut(chart).map((m) => m.kind)).toEqual(["battlePosition", "engagementArea"]);
    expect(refusedMeasures(order(withChart(chart)))).toEqual(chartMeasures(notCarriedOut(chart)));
    expect(validateOrder(order(withChart(chart)), ["BLUE-1", "BLUE-2", "BLUE-3"]).map((p) => [p.code, p.kind])).toEqual([
      ["notCarriedOut", "battlePosition"],
      ["notCarriedOut", "engagementArea"],
    ]);
    // One more of a kind than the battle carries out is refused too, and marked: a second limit of advance, another objective.
    const given = everyCarriedOut();
    const more: ChartMeasure[] = [...given, { ...given.find((m) => m.kind === "limitOfAdvance")!, id: "x1", name: "קו גבול התקדמות 2" }, { ...given.find((m) => m.kind === "objective")!, id: "x2", name: "יעד 2" }];
    expect([...chartRefusals(more).keys()]).toEqual(["x1", "x2"]);
    expect(validateOrder(order(withChart(more)), ["BLUE-1", "BLUE-2", "BLUE-3"]).map((p) => p.code)).toEqual(["oneLimitOfAdvance", "oneObjective"]);
    // The battle chart in words: every measure of an order given, none marked.
    const o = order(withChart(given));
    expect(validateOrder(o, ["BLUE-1", "BLUE-2", "BLUE-3"])).toEqual([]);
    const text = orderParagraphsHe(o).flatMap((p) => [p.title, ...p.lines]).join("\n");
    expect(text).toContain("מפת קרב");
    expect(text).not.toContain("שטח השמדה");
    expect(text).not.toContain("משורטט בלבד");
    // A trigger line says whose fires it lifts.
    expect(text).toContain("קו פתיחה באש 1 — קו פתיחה באש (מסיט לעומק: כל הירי העקיף)");
    expect(text).toContain("(מחלקה 2)");
    // A boundary says who is on each of its sides.
    expect(text).toContain("גבול גזרה 1 — גבול גזרה (צד א — מחלקה 1 · צד ב — מחלקה 3)");
    // No platoon or force is named by its id (numbered platoons, the author, 2026-12-26).
    expect(text).not.toMatch(/(BLUE|RED)-/);
    // The form's own words are still the form's: the chart beside them does not make the order "outside the form".
    expect(text).not.toContain("מחוץ לטופס");
    expect(orderParagraphsHe(order(CHOICES)).some((p) => p.title === "מפת קרב")).toBe(false);
  });

  it("reads a chart from a save as untrusted input", () => {
    const good = everyMeasure();
    expect(isChart(good)).toBe(true);
    expect(isChart(JSON.parse(JSON.stringify(good)))).toBe(true);
    const bad = (change: (m: Record<string, unknown>) => void) => {
      const c = JSON.parse(JSON.stringify(good)) as Record<string, unknown>[];
      change(c[1]!);
      return isChart(c);
    };
    expect(bad((m) => (m.kind = "moat"))).toBe(false);
    expect(bad((m) => (m.points = [{ x: 1, y: "2" }]))).toBe(false);
    expect(bad((m) => (m.points = [{ x: 1, y: 2 }]))).toBe(false); // a line of one point
    expect(bad((m) => (m.points = Array.from({ length: MAX_DRAWN_POINTS + 1 }, (_, i) => ({ x: i, y: 0 }))))).toBe(false);
    expect(bad((m) => (m.name = 7))).toBe(false);
    expect(bad((m) => (m.id = "m1"))).toBe(false); // an id twice
    expect(bad((m) => (m.fscm = "killBox"))).toBe(false); // a type on a measure that has none
    expect(bad((m) => (m.platoon = 3))).toBe(false);
    expect(isChart("chart")).toBe(false);
    // As many as the screen lets the player draw, and no more.
    const copies = (n: number) => Array.from({ length: n }, (_, i) => ({ ...good[1]!, id: `m${i + 1}` }));
    expect(isChart(copies(MAX_CHART_MEASURES))).toBe(true);
    expect(isChart(copies(MAX_CHART_MEASURES + 1))).toBe(false);
    // …and a full chart beside the fullest form the game writes is still an order the check takes for its size.
    const fullForm: OrderChoices = {
      ...CHOICES,
      lanes: { "BLUE-1": "west", "BLUE-2": "east", "BLUE-3": "east" },
      sectors: { "BLUE-1": "west", "BLUE-2": "east", "BLUE-3": "west" },
      tasks: { "BLUE-1": "support", "BLUE-2": "support" },
      loa: 200,
      moveUp: "found",
      holdShort: true,
      axis: "west",
      chart: copies(MAX_CHART_MEASURES),
    };
    expect(order(fullForm).execution.measures.length).toBeLessThanOrEqual(MAX_MEASURES);
    expect(validateOrder(order(fullForm), ["BLUE-1", "BLUE-2", "BLUE-3"]).filter((p) => p.code === "shape")).toEqual([]);
    expect(isChart([null])).toBe(false);
  });

  it("refuses a drawing that is not one, and draws nothing it cannot draw, rather than failing the page", () => {
    const A = REFERENCE_ORDERS[0]!.order;
    const withMeasure = (m: unknown): CompanyOrder => ({ ...A, execution: { ...A.execution, measures: [...A.execution.measures, m as ControlMeasure] } });
    const shape = (m: unknown) => validateOrder(withMeasure(m)).map((p) => p.code);
    const pin = { at: { x: 5, y: 5 } };
    // A route of one pin is a line of one point.
    expect(shape({ kind: "directionOfAttack", via: [pin] })).toEqual(["shape"]);
    expect(shape({ kind: "axisOfAdvance", via: [pin], widthM: 60 })).toEqual(["shape"]);
    expect(shape({ kind: "directionOfAttack", via: [pin, { at: { x: 50, y: 50 } }] })).toEqual([]);
    // A place carrying two forms would be read one way by the battle and another by the chart.
    expect(shape({ kind: "directionOfAttack", via: [{ area: POINTS.area, at: {} }, pin] })).toEqual(["shape"]);
    expect(shape({ kind: "checkpoint", name: "CP 1", at: { suggested: "flank", side: "west", at: { x: 300, y: 300 } } })).toEqual(["shape"]);
    // A route through the engine's suggested places is not a drawing: decision 128's refusal stands for it.
    expect(shape({ kind: "directionOfAttack", via: [{ suggested: "flank" }] })).toEqual(["formNotYet"]);
    // A name or a count past what a save may carry.
    expect(shape({ kind: "phaseLine", line: { name: "x".repeat(81), points: POINTS.line } })).toEqual(["shape"]);
    const many: CompanyOrder = { ...A, execution: { ...A.execution, measures: [...A.execution.measures, ...Array.from({ length: MAX_MEASURES }, () => chartMeasure(everyMeasure()[1]!))] } };
    expect(validateOrder(many).map((p) => p.code)).toEqual(["shape"]);
    // What the debrief is handed for such a file is "unreadable", never a chart to draw.
    expect(recordedOrder({ opord: { order: withMeasure({ kind: "directionOfAttack", via: [pin] }), byIntent: [] } })).toBe("unreadable");

    // Every measure the chart draws renders, alone and selected, with and without a place to point at…
    for (const m of everyMeasure())
      for (const props of [{ m, z: 1 }, { m, z: 2.5, selected: true, blocked: true, toward: { x: 600, y: 600 } }])
        expect(renderToStaticMarkup(createElement("svg", null, createElement(MeasureGraphic, props))), m.kind).toContain("chart-measure");
    // …and so does a degenerate one: all its points in one place, or too few to be the shape at all.
    const line = everyMeasure().find((m) => m.kind === "axisOfAdvance")!;
    const render = (m: ChartMeasure) => renderToStaticMarkup(createElement("svg", null, createElement(MeasureGraphic, { m, z: 1 })));
    expect(render({ ...line, points: [POINTS.line[0]!, POINTS.line[0]!] })).toContain("chart-measure");
    expect(render({ ...line, points: [POINTS.line[0]!] })).toBe("<svg></svg>");
    expect(render({ ...everyMeasure().find((m) => m.kind === "objective")!, points: POINTS.line.slice(0, 2) })).toBe("<svg></svg>");
    // An axis of advance shows its width nearly to its tip, however wide: its sides, 200 m off a straight line up the map, run to 90 m from it.
    const wide = render({ ...line, points: [{ x: 500, y: 900 }, { x: 500, y: 400 }], widthM: 400 });
    expect(wide).toContain("M300.0 900.0L300.0 490.0L265 490L500 400L735 490L700.0 490.0L700.0 900.0");
    // A measure in the order with too few points is not one of the chart's.
    expect(chartOf([{ kind: "directionOfAttack", via: [pin] } as ControlMeasure])).toEqual([]);
  });

  it("draws each measure as FM 1-02.2 does: functions at a line's ends and inside an area, solid lines, a boundary with its units' designations (the author, 2026-12-09)", () => {
    const svg = (m: ChartMeasure, selected = false) => renderToStaticMarkup(createElement("svg", null, createElement(MeasureGraphic, { m, z: 1, selected })));
    const count = (s: string, word: string) => s.split(`>${word}<`).length - 1;
    const by = Object.fromEntries(everyMeasure().map((m) => [m.fscm ?? m.kind, m]));
    // A line's function on top at both ends (para 5-23), its name outside them.
    for (const [kind, fn] of [["lineOfDeparture", "LD"], ["phaseLine", "PL"], ["limitOfAdvance", "LOA"], ["finalCoordinationLine", "FCL"], ["probableLineOfDeployment", "PLD"], ["coordinatedFireLine", "CFL"]] as const) {
      expect(count(svg(by[kind]!), fn), kind).toBe(2);
      expect(count(svg(by[kind]!), by[kind]!.name), kind).toBe(2);
    }
    // Solid when in force but the probable line of deployment (para 5-6, table 5-8).
    expect(svg(by.limitOfAdvance!)).not.toContain("stroke-dasharray");
    expect(svg(by.probableLineOfDeployment!)).toContain("stroke-dasharray");
    // An area's function inside, with its name (figure 5-7); a checkpoint's CP in its frame.
    for (const [kind, fn] of [["objective", "OBJ"], ["assaultPosition", "ASLT"], ["engagementArea", "EA"], ["noFireArea", "NFA"]] as const) expect(count(svg(by[kind]!), fn), kind).toBe(1);
    expect(count(svg(by.checkpoint!), "CP")).toBe(1);
    // A boundary: heavy, broken by its echelon, each side's platoons by designation alone — no name at its ends, no side names
    // but while it is selected (table 5-3).
    const b: ChartMeasure = { ...by.boundary!, left: ["BLUE-1", "BLUE-3"], right: ["BLUE-2"] };
    const drawn = svg(b);
    expect(count(drawn, "•••")).toBe(1);
    expect(count(drawn, "1, 3")).toBe(1);
    expect(count(drawn, "2")).toBe(1);
    expect(drawn).not.toContain(b.name);
    expect(drawn).not.toContain("צד א");
    expect(svg(b, true)).toContain("צד א");
    // Two halves, each black on a light casing so it reads on the dark ground (the review).
    expect((drawn.match(/<path d=/g) ?? []).length).toBe(2);
    expect((drawn.match(/<path class="chart-casing"/g) ?? []).length).toBe(2);
    // The designations read left to right under the page's right-to-left text: "1, 3", not "3 ,1".
    expect(drawn).toMatch(/direction="ltr"[^>]*>1, 3</);
    // A no-fire area hatched inside its outline.
    expect(svg(by.noFireArea!)).toContain('class="chart-hatch"');
    expect(designation("BLUE-12")).toBe("12");
    // The break: the line in two, the gap round the middle, a short line left whole.
    const [before, after] = brokenAtMiddle([{ x: 0, y: 0 }, { x: 0, y: 100 }], 10);
    expect(before[before.length - 1]).toEqual({ x: 0, y: 40 });
    expect(after[0]).toEqual({ x: 0, y: 60 });
    expect(brokenAtMiddle([{ x: 0, y: 0 }, { x: 0, y: 30 }], 10)).toEqual([[{ x: 0, y: 0 }, { x: 0, y: 30 }], []]);
  });

  it("writes each drawn measure in the order's own type for its kind", () => {
    const by = Object.fromEntries(everyMeasure().map((m) => [m.fscm ?? m.kind, chartMeasure(m)]));
    expect(by.phaseLine).toEqual({ kind: "phaseLine", line: { name: "קו בקרה 1", points: POINTS.line } });
    expect(by.boundary).toMatchObject({ kind: "boundary", lanes: {}, line: { points: POINTS.line } });
    expect(by.objective).toEqual({ kind: "objective", name: "יעד 1", at: { area: POINTS.area } });
    expect(by.checkpoint).toEqual({ kind: "checkpoint", name: "נקודת ציון 1", at: { at: POINTS.point[0] } });
    expect(by.axisOfAdvance).toMatchObject({ kind: "axisOfAdvance", widthM: 400, via: POINTS.line.map((at) => ({ at })) });
    expect(by.supportByFirePosition).toMatchObject({ platoon: "BLUE-2", at: { area: POINTS.area } });
    expect(by.noFireArea).toMatchObject({ kind: "fscm", type: "noFireArea", area: POINTS.area });
    expect(by.coordinatedFireLine).toMatchObject({ kind: "fscm", type: "coordinatedFireLine", line: { points: POINTS.line } });
    // A measure the engine places is the form's, not the chart's.
    expect(chartOf(REFERENCE_ORDERS[3]!.order.execution.measures)).toEqual([]);
  });
});

describe("drawing on the chart: bends, freehand, smoothing, snapping", () => {
  it("reduces a freehand stroke to its bends, within the tolerance asked", () => {
    // A straight run with a little shake, then a right-angle turn.
    const stroke: Point[] = [];
    for (let x = 0; x <= 200; x += 5) stroke.push({ x, y: 100 + (x % 10 === 0 ? 0.6 : -0.6) });
    for (let y = 105; y <= 300; y += 5) stroke.push({ x: 200 + (y % 10 === 0 ? 0.6 : -0.6), y });
    const bends = simplify(stroke, 3);
    expect(bends.length).toBeLessThanOrEqual(4);
    expect(bends[0]).toEqual(stroke[0]);
    expect(bends[bends.length - 1]).toEqual(stroke[stroke.length - 1]);
    // The corner is kept.
    expect(bends.some((p) => Math.hypot(p.x - 200, p.y - 100) < 8)).toBe(true);
    // A tighter tolerance keeps more of the shake.
    expect(simplify(stroke, 0.1).length).toBeGreaterThan(bends.length);
  });

  it("smooths a line by rounding its corners, its ends where they were, and does not grow without end", () => {
    const corner = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }];
    const once = smooth(corner, false);
    expect(once[0]).toEqual(corner[0]);
    expect(once[once.length - 1]).toEqual(corner[2]);
    expect(once.length).toBeGreaterThan(3);
    // The sharp corner is gone: no point of the smoothed line is on it.
    expect(once.every((p) => Math.hypot(p.x - 100, p.y) > 5)).toBe(true);
    let line = once;
    for (let i = 0; i < 12; i++) line = smooth(line, false);
    expect(line.length).toBeLessThanOrEqual(MAX_DRAWN_POINTS);
    expect(line.length).toBeLessThan(60);
    // An outline stays an outline, rounded all the way round.
    const square = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
    const round = smooth(square, true);
    expect(round.length).toBeGreaterThan(4);
    expect(round.every((p) => insideArea(p, [{ x: -1, y: -1 }, { x: 101, y: -1 }, { x: 101, y: 101 }, { x: -1, y: 101 }]))).toBe(true);
    // Two points have no corner to round.
    expect(smooth(corner.slice(0, 2), false)).toEqual(corner.slice(0, 2));
  });

  it("snaps a point to the nearest thing in reach: a feature's corner, a road, a contour, the grid; else leaves it", () => {
    const house = [{ x: 100, y: 100 }, { x: 120, y: 100 }, { x: 120, y: 115 }, { x: 100, y: 115 }];
    const road = [{ x: 0, y: 200 }, { x: 400, y: 200 }];
    const all = { grid: 50, contours: [0, 300, 400, 300], roads: [road], features: [house], spots: [{ x: 300, y: 50 }] };
    expect(snapPoint({ x: 250, y: 204 }, all, 10)).toEqual({ point: { x: 250, y: 200 }, to: "road" });
    expect(snapPoint({ x: 250, y: 296 }, all, 10)).toEqual({ point: { x: 250, y: 300 }, to: "contour" });
    // A corner of the house wins over the edge beside it.
    expect(snapPoint({ x: 122, y: 98 }, all, 10)).toEqual({ point: { x: 120, y: 100 }, to: "feature" });
    // Along a wall, away from any corner: onto the wall.
    expect(snapPoint({ x: 110, y: 97 }, { features: [house] }, 4)).toEqual({ point: { x: 110, y: 100 }, to: "feature" });
    expect(snapPoint({ x: 303, y: 52 }, all, 10).to).toBe("feature");
    expect(snapPoint({ x: 52, y: 47 }, all, 10)).toEqual({ point: { x: 50, y: 50 }, to: "grid" });
    // Nothing in reach, or nothing switched on: the point as it is.
    expect(snapPoint({ x: 230, y: 130 }, all, 10)).toEqual({ point: { x: 230, y: 130 }, to: null });
    expect(snapPoint({ x: 250, y: 204 }, {}, 10)).toEqual({ point: { x: 250, y: 204 }, to: null });
    // The nearer of two in reach.
    expect(snapPoint({ x: 250, y: 203 }, { grid: 50, roads: [road] }, 10).to).toBe("road");
  });

  it("snaps onto the contours the map draws", () => {
    // A plane rising 1 m in 10 m to the east: the 10 m contour runs north-south at x = 100.
    const columns = 21;
    const rows = 5;
    const heights: number[] = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) heights.push(c);
    const { minor, index } = contourSegments({ spacing: 10, columns, rows, heights });
    const got = snapPoint({ x: 104, y: 22 }, { contours: [...minor, ...index] }, 8);
    expect(got.to).toBe("contour");
    expect(got.point.x).toBeCloseTo(100, 6);
    expect(got.point.y).toBeCloseTo(22, 6);
  });

  it("finishes a draft: a double-click's second point dropped, held to the map, refused with too few points", () => {
    const twice = [{ x: 10, y: 10 }, { x: 60, y: 10 }, { x: 60, y: 10.2 }];
    expect(finishedPoints(twice, "line", 900, 800)).toEqual([{ x: 10, y: 10 }, { x: 60, y: 10 }]);
    expect(finishedPoints([{ x: 10, y: 10 }], "line", 900, 800)).toBeUndefined();
    expect(finishedPoints(twice, "area", 900, 800)).toBeUndefined();
    expect(finishedPoints([{ x: -40, y: 900 }], "point", 900, 800)).toEqual([{ x: 0, y: 800 }]);
    // An outline closed by hand onto its first corner has that corner once.
    const closed = [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 50 }, { x: 0.1, y: 0.1 }];
    expect(finishedPoints(closed, "area", 900, 800)).toHaveLength(3);
    for (const shape of ["point", "line", "area"] as const) expect(finishedPoints(POINTS[shape], shape, 900, 800)).toHaveLength(Math.max(minPoints(shape), POINTS[shape].length));
  });

  it("picks the measure under a click, edits its corners, and never leaves a shape too few", () => {
    const chart = everyMeasure();
    const line = chart.find((m) => m.kind === "phaseLine")!;
    const area = chart.find((m) => m.kind === "engagementArea")!;
    // Only these two, apart: every kind was drawn on the same test points.
    const two = [{ ...line }, { ...area }];
    expect(measureAt(two, { x: 200, y: 512 }, 6)?.id).toBe(line.id);
    expect(measureAt(two, { x: 450, y: 250 }, 6)?.id).toBe(area.id); // inside the outline
    expect(measureAt(two, { x: 800, y: 700 }, 6)).toBeUndefined();
    expect(withPointAt(line, 1, { x: 310, y: 600 }).points[1]).toEqual({ x: 310, y: 600 });
    expect(withPointAfter(line, 0, { x: 200, y: 505 }).points).toHaveLength(4);
    expect(withoutPoint(line, 1).points).toHaveLength(2);
    // A line of two points keeps both; an outline keeps three.
    expect(withoutPoint(withoutPoint(line, 1), 0).points).toHaveLength(2);
    expect(withoutPoint(withoutPoint(area, 0), 0).points).toHaveLength(3);
    expect(moved(line, 10, -5).points[0]).toEqual({ x: 110, y: 495 });
    // Moved as far as the map lets the whole of it go: its shape kept, none of it off the map.
    const pushed = movedWithin(line, -500, 400, 900, 800);
    expect(pushed.points).toEqual(POINTS.line.map((p) => ({ x: p.x - 100, y: p.y + 280 })));
    expect(movedWithin(line, 30, -20, 900, 800).points).toEqual(moved(line, 30, -20).points);
    // The originals are not touched.
    expect(line.points).toEqual(POINTS.line);
  });
});

describe("the order being written, kept until it is given (decision 134)", () => {
  /** The browser's storage, as far as the draft uses it. */
  function storage() {
    const kept = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) },
    });
    return kept;
  }
  afterEach(() => vi.unstubAllGlobals());
  const built = telAzekaAssaultListing.build(1001);
  const places = orderGround(built.game, "BLUE", built, built.reserves ?? []);

  it("comes back as it was written, its chart with it, for its own scenario only", () => {
    storage();
    const written = withChart(everyMeasure());
    expect(loadOrderDraft(telAzekaAssaultListing.id, "BLUE", places)).toBeNull();
    expect(storeOrderDraft(telAzekaAssaultListing.id, written)).toBe(true);
    expect(loadOrderDraft(telAzekaAssaultListing.id, "BLUE", places)).toEqual(written);
    expect(loadOrderDraft("telAzekaAssault2", "BLUE", places)).toBeNull();
    clearOrderDraft();
    expect(loadOrderDraft(telAzekaAssaultListing.id, "BLUE", places)).toBeNull();
  });

  it("is dropped when it is not a form the screen can build from, rather than failing the planning screen", () => {
    const kept = storage();
    const put = (choices: unknown) => kept.set(ORDER_DRAFT_KEY, JSON.stringify({ version: ORDER_DRAFT_VERSION, scenarioId: telAzekaAssaultListing.id, choices }));
    const load = () => loadOrderDraft(telAzekaAssaultListing.id, "BLUE", places);
    put(withChart(everyMeasure()));
    expect(load()).not.toBeNull();
    put({ ...CHOICES, chart: [{ id: "m1", kind: "phaseLine", name: "PL", points: [{ x: 1, y: "2" }, { x: 3, y: 4 }] }] });
    expect(load()).toBeNull();
    const { hHour: _h, ...noHour } = CHOICES;
    put(noHour);
    expect(load()).toBeNull();
    put({ ...CHOICES, lanes: { "BLUE-1": "north" } });
    expect(load()).toBeNull();
    // A draft written by another version of the form is not proved again by today's checks: it is dropped.
    kept.set(ORDER_DRAFT_KEY, JSON.stringify({ scenarioId: telAzekaAssaultListing.id, choices: withChart(everyMeasure()) }));
    expect(load()).toBeNull();
    kept.set(ORDER_DRAFT_KEY, JSON.stringify({ version: ORDER_DRAFT_VERSION + 1, scenarioId: telAzekaAssaultListing.id, choices: withChart(everyMeasure()) }));
    expect(load()).toBeNull();
    kept.set(ORDER_DRAFT_KEY, "{not json");
    expect(load()).toBeNull();
  });

  describe("the defence's (decision 134, step 4)", () => {
    const ID = telAzekaAssaultListing.id;
    const PLATOONS = ["RED-A", "RED-B"];
    const square = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
    const written = {
      intent: { purpose: "להחזיק בכתף", endState: "ההתקפה נשברת לפניה" },
      chart: [
        { id: "m1", kind: "battlePosition" as const, name: "עמדת קרב 1", platoon: "RED-A", points: square(430, 440, 680, 540) },
        { id: "m2", kind: "engagementArea" as const, name: "שטח השמדה 1", points: square(400, 580, 750, 760) },
      ],
    };

    it("comes back as it was written, for its own scenario only, and never takes the attack's place", () => {
      storage();
      expect(loadDefenceDraft(ID, "RED", PLATOONS)).toBeNull();
      expect(storeOrderDraft(ID, withChart(everyMeasure()))).toBe(true);
      expect(storeDefenceDraft(ID, written)).toBe(true);
      expect(loadDefenceDraft(ID, "RED", PLATOONS)).toEqual(written);
      expect(loadOrderDraft(ID, "BLUE", places)).toEqual(withChart(everyMeasure()));
      expect(loadDefenceDraft("telAzekaAssault2", "RED", PLATOONS)).toBeNull();
      clearDefenceDraft();
      expect(loadDefenceDraft(ID, "RED", PLATOONS)).toBeNull();
      expect(loadOrderDraft(ID, "BLUE", places)).not.toBeNull();
    });

    it("is dropped when it is not a form the screen can build from", () => {
      const kept = storage();
      const put = (choices: unknown, version: unknown = DEFENCE_DRAFT_VERSION) => kept.set(DEFENCE_DRAFT_KEY, JSON.stringify({ version, scenarioId: ID, choices }));
      const load = () => loadDefenceDraft(ID, "RED", PLATOONS);
      put(written);
      expect(load()).toEqual(written);
      for (const broken of [
        { ...written, intent: { purpose: "x" } },
        { ...written, intent: null },
        { ...written, chart: [{ ...written.chart[0]!, points: [{ x: 1, y: "2" }] }] },
        { ...written, chart: "yes" },
        "yes",
      ]) {
        put(broken);
        expect(load()).toBeNull();
      }
      put(written, DEFENCE_DRAFT_VERSION + 1);
      expect(load()).toBeNull();
      kept.set(DEFENCE_DRAFT_KEY, "{not json");
      expect(load()).toBeNull();
    });
  });
});
