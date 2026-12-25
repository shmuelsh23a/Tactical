import { pointInPolygon, type Point } from "../engine/index.js";
import type { Axis } from "./axisOfAdvance.js";
import type { CompanyFscm, CompanyTriggerLine } from "./company.js";
import { boundaryAlong, boundaryFrom, departureAlong, limitAlong, limitOfAdvanceFrom, pastLimit, phaseLineAlong, sectorsFrom, HELD_AT_LINE_M, type DrillTask, type LimitOfAdvance, type PhaseLine, type SectorHalf } from "./drill.js";
import { RESTRICTIVE_FSCMS, halfWidthOf, type CompanyOrder, type DefenceOrder } from "./order.js";
import { middleOf } from "./polyline.js";
import { ORDERED_UNIT, chainOf } from "./unitTree.js";

/**
 * An order's control measures as the squad drill reads them (rules decisions
 * 130-132 and 134): one place that turns the order's lines, outlines and
 * points — the form's, placed by the engine, and the battle chart's, drawn by
 * the player — into the drill's task. The browser's company
 * (`OrderedAttacker`) and the headless runner (`jev-sim --opord`) both build
 * the task here, so an order means the same battle in both.
 *
 * Every measure is read: an order with one the battle would not carry out is
 * refused before it gets here (`measureRefusals`; decision 128).
 */

/** Where a drawn objective sends the company: its outline's middle, a point inside it (`middleOf`). Undefined when the order's objective is the tasking's own. */
export function orderObjective(order: CompanyOrder): Point | undefined {
  for (const m of order.execution.measures) if (m.kind === "objective" && "area" in m.at) return middleOf(m.at.area);
  return undefined;
}

/**
 * The points the order's target reference points stand at (decision 134,
 * step 4; FM 3-90 (2023) para A-84): registered before the battle for every
 * tube the side has, as the plan's own points are, so a mission within
 * reach of one fires for effect at once: no more than {@link TRPS_A_COMPANY},
 * as an order with more is refused (`measureRefusals`).
 */
export function orderTargetReferencePoints(order: CompanyOrder): Point[] {
  return order.execution.measures.flatMap((m) => (m.kind === "targetReferencePoint" && "at" in m.at ? [{ x: m.at.at.x, y: m.at.at.y }] : []));
}

/**
 * The order's trigger lines as the company reads them (decision 134, step 4;
 * ATP 3-21.10 (2026) para D-76): each crossed by a squad past it, in the
 * attack's direction as a phase line is (`phaseLineAlong`), with the platoon
 * and the weapon it names.
 */
export function orderTriggerLines(order: CompanyOrder, startLine: Point, objective: Point): CompanyTriggerLine[] {
  return order.execution.measures.flatMap((m) => {
    if (m.kind !== "triggerLine" || !m.line) return [];
    const limit = phaseLineAlong(m.line.points, startLine, objective);
    return [{ name: m.line.name, crossed: (p: Point) => pastLimit(limit, p) > 0, ...(m.platoon ? { platoon: m.platoon } : {}), ...(m.weapon ? { weapon: m.weapon } : {}) }];
  });
}

/**
 * The order's fire support coordination measures as the company reads them
 * (decision 128): an area covers what is inside it; a line, what is beyond
 * it in the attack's direction, as a phase line is crossed
 * (`phaseLineAlong`).
 */
export function orderFscms(order: CompanyOrder, startLine: Point, objective: Point): CompanyFscm[] {
  return order.execution.measures.flatMap((m): CompanyFscm[] => {
    if (m.kind !== "fscm") return [];
    const restrictive = RESTRICTIVE_FSCMS.includes(m.type);
    if (m.line) {
      const limit = phaseLineAlong(m.line.points, startLine, objective);
      return [{ type: m.type, restrictive, covers: (p: Point) => pastLimit(limit, p) > 0 }];
    }
    const area = m.area;
    return area ? [{ type: m.type, restrictive, covers: (p: Point) => pointInPolygon(p, area) }] : [];
  });
}

/** The parts of the drill's task the order's measures make. */
export type MeasuresTask = Pick<
  DrillTask,
  "limitOfAdvance" | "sectors" | "boundary" | "objectiveArea" | "route" | "assaultPosition" | "supportPositions" | "attackByFirePositions" | "finalCoordinationLine" | "probableLineOfDeployment" | "lineOfDeparture" | "pointsOfDeparture" | "phaseLines" | "orderedTasks" | "axes"
>;

/**
 * The order's measures as the drill's task, for a company starting at
 * `startLine` and sent to `objective` (the drawn objective's centre where the
 * order draws one, `orderObjective`; else where the tasking puts the enemy).
 */
export function orderTask(order: CompanyOrder, startLine: Point, objective: Point): MeasuresTask {
  const out: MeasuresTask = {};
  const halves: Record<string, SectorHalf> = {};
  const areas: Record<string, readonly Point[]> = {};
  const route: Point[] = [];
  const support: Record<string, readonly Point[]> = {};
  const byFire: Record<string, readonly Point[]> = {};
  const departures: Record<string, Point> = {};
  const phaseLines: PhaseLine[] = [];
  const axes: Axis[] = [];
  for (const m of order.execution.measures) {
    switch (m.kind) {
      case "lineOfDeparture":
        // Drawn (decision 134, step 4): the main body waits behind it until H-hour. The scenario's own start line changes nothing.
        if ("points" in m.at) out.lineOfDeparture = departureAlong(m.at.points, objective);
        break;
      case "pointOfDeparture":
        if (m.platoon && "at" in m.at) departures[m.platoon] = { x: m.at.at.x, y: m.at.at.y };
        break;
      case "phaseLine":
        // Every one drawn, in the order drawn: its place in the list is what the drill's memory knows it by (decision 134, step 4).
        phaseLines.push({ name: m.line.name, limit: phaseLineAlong(m.line.points, startLine, objective), ...(m.holdUntil ? { holdUntil: { ...m.holdUntil } } : {}) });
        break;
      case "axisOfAdvance":
      case "directionOfAttack":
        axes.push({
          unit: m.unit ?? ORDERED_UNIT,
          line: m.via.flatMap((p) => ("at" in p ? [{ x: p.at.x, y: p.at.y }] : [])),
          halfWidth: halfWidthOf(m),
          ...(m.kind === "directionOfAttack" ? { direct: true as const } : m.bypass ? { bypassUpTo: m.bypass } : {}),
          within: [],
        });
        break;
      case "limitOfAdvance":
        if (m.line) out.limitOfAdvance = limitAlong(m.line.points, startLine, objective);
        else if (m.beyondM !== undefined) out.limitOfAdvance = limitOfAdvanceFrom(startLine, objective, m.beyondM);
        break;
      case "sectorOfFire":
        if (m.area) areas[m.platoon] = m.area.map((p) => ({ x: p.x, y: p.y }));
        else if (m.primary) halves[m.platoon] = m.primary;
        break;
      case "boundary":
        if (m.line && m.sides) out.boundary = boundaryAlong(m.line.points, m.sides, startLine);
        else if (Object.keys(m.lanes).length) out.boundary = boundaryFrom(startLine, objective, m.lanes);
        break;
      case "objective":
        if ("area" in m.at) out.objectiveArea = m.at.area.map((p) => ({ x: p.x, y: p.y }));
        break;
      case "checkpoint":
        if ("at" in m.at) route.push({ x: m.at.at.x, y: m.at.at.y });
        break;
      case "assaultPosition":
        if ("area" in m.at) out.assaultPosition = m.at.area.map((p) => ({ x: p.x, y: p.y }));
        break;
      case "supportByFirePosition":
        if ("area" in m.at) support[m.platoon] = m.at.area.map((p) => ({ x: p.x, y: p.y }));
        break;
      case "attackByFirePosition":
        if ("area" in m.at) byFire[m.platoon] = m.at.area.map((p) => ({ x: p.x, y: p.y }));
        break;
      case "finalCoordinationLine":
        if (m.line) out.finalCoordinationLine = limitAlong(m.line.points, startLine, objective);
        break;
      case "probableLineOfDeployment":
        out.probableLineOfDeployment = limitAlong(m.line.points, startLine, objective);
        break;
      default:
        break;
    }
  }
  // The order's sectors of fire: a half of the objective split by the line of attack (decision 131), or an outline drawn.
  if (Object.keys(halves).length || Object.keys(areas).length) out.sectors = sectorsFrom(startLine, objective, halves, areas);
  if (route.length) out.route = route;
  if (Object.keys(support).length) out.supportPositions = support;
  if (Object.keys(byFire).length) out.attackByFirePositions = byFire;
  if (Object.keys(departures).length) out.pointsOfDeparture = departures;
  // Each axis bounded by those of the units above its own (FM 3-90 para A-49).
  // One inside a direction of attack goes by nobody either: its unit's superior "is not normally allowed to bypass the enemy" (A-51; ⚠️ ours).
  if (axes.length)
    out.axes = axes.map((a) => {
      const above = chainOf(a.unit).slice(1).flatMap((k) => axes.filter((b) => b.unit === k));
      const { bypassUpTo: _size, ...rest } = a;
      return { ...(above.some((b) => b.direct) ? { ...rest, direct: true as const } : a), within: above.map(({ line, halfWidth }) => ({ line, halfWidth })) };
    });
  if (phaseLines.length) {
    out.phaseLines = phaseLines;
    out.orderedTasks = { ...order.execution.tasks };
  }
  return out;
}

/**
 * Where the order holds the assault, for the company (`ScriptedCompany.setHoldLine`):
 * inside its drawn assault position, or up against its drawn final
 * coordination line. Undefined when it draws neither: the drill's own
 * distance from the enemy is then the only line.
 */
export function orderHoldLine(task: MeasuresTask): ((p: Point) => boolean) | undefined {
  const { assaultPosition: position, finalCoordinationLine: line } = task;
  if (!position && !line) return undefined;
  return (p) => {
    if (position && pointInPolygon(p, position)) return true;
    return !!line && atLine(line, p);
  };
}

/**
 * Where the order's assault waits for its support short of where it waits for the fires (`ScriptedCompany.setDeploymentLine`):
 * up against its drawn probable line of deployment. Undefined when it draws none.
 */
export function orderDeploymentLine(task: MeasuresTask): ((p: Point) => boolean) | undefined {
  const line = task.probableLineOfDeployment;
  return line ? (p) => atLine(line, p) : undefined;
}

/** Short of a drawn line and no more than {@link HELD_AT_LINE_M} from it: held at it. */
const atLine = (line: LimitOfAdvance, p: Point): boolean => {
  const past = pastLimit(line, p);
  return past <= 0 && past >= -HELD_AT_LINE_M;
};

/**
 * The defence's order as the defender reads it (the author, 2026-12-24): each
 * platoon's drawn battle position, the company's engagement area and the line
 * that opens its fire, as drawn; its target reference points and the
 * platoons' sectors of fire (2026-12-25). Measures in force only.
 */
export interface DefenceMeasures {
  battlePositions: Record<string, Point[]>;
  engagementArea?: Point[];
  openFireLine?: Point[];
  /** Where its target reference points stand (the author, 2026-12-25): registered beside the plan's own fires, in the order drawn. */
  targetReferencePoints?: Point[];
  /** Each platoon's drawn sector of fire, its primary (ATP 3-21.10 para 3-37). */
  sectors?: Record<string, Point[]>;
}

export function defenceMeasures(order: DefenceOrder): DefenceMeasures {
  const out: DefenceMeasures = { battlePositions: {} };
  for (const m of order.execution.measures) {
    if (m.kind === "battlePosition") out.battlePositions[m.platoon] = m.area.map((p) => ({ x: p.x, y: p.y }));
    else if (m.kind === "engagementArea") out.engagementArea = m.area.map((p) => ({ x: p.x, y: p.y }));
    else if (m.kind === "triggerLine") out.openFireLine = m.line.points.map((p) => ({ x: p.x, y: p.y }));
    else if (m.kind === "targetReferencePoint" && "at" in m.at) (out.targetReferencePoints ??= []).push({ x: m.at.at.x, y: m.at.at.y });
    else if (m.kind === "sectorOfFire" && m.area) (out.sectors ??= {})[m.platoon] = m.area.map((p) => ({ x: p.x, y: p.y }));
  }
  return out;
}
