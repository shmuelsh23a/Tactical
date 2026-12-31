import { useEffect, useMemo, useRef, useState } from "react";
import type { Point, Terrain, Trench, Unit } from "../../engine/index.js";
import {
  CHART_HISTORY,
  FSCM_TYPES,
  MAX_CHART_MEASURES,
  clampToMap,
  dist,
  chartRefusals,
  underDirection,
  finishedPoints,
  measureAt,
  minPoints,
  movedWithin,
  needsPlatoon,
  nextChartId,
  shapeOf,
  sideOf,
  sidesByStart,
  simplify,
  smooth,
  snapPoint,
  soundPoints,
  withMeasure,
  withPointAfter,
  withPointAt,
  withSide,
  withoutPoint,
  type ChartKind,
  type ChartMeasure,
  type ChartShape,
  type SnapKind,
  type SnapSources,
  axisWidthM,
} from "../chart.js";
import { BYPASS_SIZES, type BypassSize } from "../axisOfAdvance.js";
import { FSCM_MEANING_HE, TRIGGER_ALL_HE, TRIGGER_WEAPON_HE, TRIGGER_WEAPON_LABEL_HE, AXIS_COMPANY_HE, AXIS_UNIT_HE, BYPASS_ALL_HE, BYPASS_HE, BYPASS_LABEL_HE, BYPASS_NONE_DIRECTION_HE, DEFENCE_MEANING_HE, DRAWN_MEANING_HE, DRAW_HINT_HE, FSCM_HE, HOLD_KIND_HE, HOLD_LABEL_HE, HOLD_NONE_HE, HOLD_TURN_HE, REFUSED_SHORT_HE, SHAPE_HE, SIDE_FREE_HE, SIDE_HE, SNAP_HE, TOO_SMALL_HE, defaultName, kindHe, kindsByShape } from "../chartText.js";
import { orderProblemHe } from "../debriefText.js";
import { platoonKey } from "../company.js";
import { contourSegments } from "../contours.js";
import { HOLD_RELEASES, MAX_NAME_LENGTH, carriesOut, TRIGGER_WEAPONS, type FscmType, type HoldRelease, type OrderTaskKind, type TriggerWeapon } from "../order.js";
import { renderUnitSymbol } from "../symbols.js";
import { MeasureGraphic } from "./ChartGraphics.js";
import type { OrderMark } from "./MapView.js";
import { Relief, Roads, Trenches, TerrainObjects } from "./Relief.js";
import { platoonHe } from "../platoonName.js";
import { usePinch } from "../usePinch.js";

/**
 * The battle chart's own screen (decision 134; the author, 2026-11-30): the
 * whole map, and on it the order's control measures drawn by hand — by
 * clicking a line's bends or dragging it freehand — smoothed on request, and
 * pulled onto the grid, the contours, the roads and the objects on the ground
 * where the player wants them to be.
 *
 * It holds no chart of its own: the chart is the order form's (`OrderChoices`),
 * so a measure named here is the one the order tab lists, and the order's own
 * places (the objective, the observation points) stand on this map by name.
 */
interface ChartTabProps {
  width: number;
  height: number;
  terrain: Terrain;
  /** The trenches the planning side knows (decision 137, question 14): `Game.trenchesKnownTo`. */
  trenches?: readonly Trench[];
  /** The side's own forces, where they start. */
  units: readonly Unit[];
  chart: readonly ChartMeasure[];
  onChart: (chart: ChartMeasure[]) => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** The charts to go back to, the latest last: the planning screen's, so leaving the tab does not lose them. */
  history: readonly ChartMeasure[][];
  onHistory: (history: ChartMeasure[][]) => void;
  /** The order's own places (`formMarks`): shown by name, and chosen by a click as on the order's map. */
  marks: readonly OrderMark[];
  onMark: (id: string) => void;
  platoons: readonly string[];
  /** The side's squads and other forces, each of which may have an axis of advance of its own (decision 134, step 4); only the platoons are offered without it. */
  forces?: readonly string[];
  /** The weapons the side's trigger lines may name (`triggerWeaponsOf`); absent: all three, the order check deciding. */
  weapons?: readonly TriggerWeapon[];
  /** Where the company is sent — the tasking's place for the enemy, or the drawn objective's centre: what a fire position's arrows point at. */
  objective: Point;
  /** "Start from the game's suggestions" (decision 134, step 2): the chart with the form's measures drawn on it, to move. Absent: nothing to add. */
  suggested?: ChartMeasure[];
  /**
   * The boundary redrawn in the battle (decision 134, step 3; the author,
   * 2026-12-09): the chart is that one line, opened where the game suggests
   * it, to move or to draw anew and give its sides; nothing else is drawn
   * here. `asking` is the platoon whose request it answers, and `wanted` the
   * place it asked to go to; both absent when the commander redraws it unasked.
   */
  redraw?: { asking?: string; wanted?: Point; onDone: () => void; onCancel: () => void };
  /** The order's task: what the battle carries out, and so what is refused, is the attack's or the defence's. */
  task?: OrderTaskKind;
}

/** What is in hand: nothing (select and edit), or a kind to draw. */
type Tool = { kind: ChartKind; fscm?: FscmType } | null;

interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The grid a drawn point snaps to: the map's 100 m lines and the points half-way between them. */
const GRID_SNAP_M = 50;
/** Screen pixels: how near a point snaps, how near a click picks, how far a press travels before it is a drag. */
const SNAP_PX = 12;
const PICK_PX = 10;
const DRAG_PX = 6;
/** How closely a freehand stroke is followed, in screen pixels. */
const FREEHAND_PX = 3;
const MAX_ZOOM = 12;
/** The turn a halt "until a turn" opens on, and the last it may name here (ours). */
const HOLD_TURN = 10;
const HOLD_TURN_MOST = 999;

const SNAP_ORDER: readonly SnapKind[] = ["grid", "contour", "road", "feature"];

function clientToMap(svg: SVGSVGElement, clientX: number, clientY: number): Point | null {
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const p = pt.matrixTransform(ctm.inverse());
  return { x: p.x, y: p.y };
}

type Drag =
  | { type: "pan"; from: { x: number; y: number }; view: View; moved: boolean }
  // An edit is worked out from the chart as the press found it (`before`) and how far the pointer has come since,
  // never from the last move's result: two moves between renders would otherwise lose one.
  | { type: "vertex"; id: string; index: number; from: { x: number; y: number }; before: ChartMeasure[]; moved: boolean }
  | { type: "insert"; id: string; index: number; from: { x: number; y: number }; before: ChartMeasure[]; moved: boolean }
  // `selectedBefore`: what the press's selecting it replaced, put back if a pinch takes the press over.
  | { type: "body"; id: string; start: Point; from: { x: number; y: number }; before: ChartMeasure[]; moved: boolean; selectedBefore: string | null }
  | { type: "draw"; from: { x: number; y: number }; raw: Point[]; freehand: boolean };

/** The widths an axis of advance may be set to, in metres (ours). */
const AXIS_WIDTH = { least: 10, most: 400 };

/**
 * An axis of advance's width. The box shows what is being typed until it is
 * left, and each key sets a width within the bounds: half-typed, it is never
 * one the order cannot use. Emptied, the width is the axis's own again.
 */
function AxisWidth({ widthM, onWidth }: { widthM: number; onWidth: (widthM: number | undefined) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <input
      type="number"
      className="chart-axis-width"
      min={AXIS_WIDTH.least}
      max={AXIS_WIDTH.most}
      step={10}
      value={typed ?? widthM}
      onChange={(e) => {
        const metres = Number(e.target.value);
        setTyped(e.target.value);
        onWidth(metres > 0 ? Math.max(AXIS_WIDTH.least, Math.min(AXIS_WIDTH.most, metres)) : undefined);
      }}
      onBlur={() => setTyped(null)}
    />
  );
}

export function ChartTab(props: ChartTabProps) {
  const { width, height, terrain, chart, onChart, selectedId, onSelect, history, onHistory } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  const [tool, setTool] = useState<Tool>(null);
  const [draft, setDraft] = useState<Point[]>([]);
  const [hover, setHover] = useState<{ point: Point; to: SnapKind | null } | null>(null);
  const [stroke, setStroke] = useState<Point[] | null>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, w: width, h: height });
  const [snaps, setSnaps] = useState<Record<SnapKind, boolean>>({ grid: false, contour: false, road: true, feature: true });
  const [showMarks, setShowMarks] = useState(true);
  const [fscm, setFscm] = useState<FscmType>("coordinatedFireLine");
  const [pixels, setPixels] = useState({ w: 900, h: 700 });
  const drag = useRef<Drag | null>(null);
  /** The measure whose name is being typed: one step to take back, not one a letter. */
  const renaming = useRef<string | null>(null);
  /** A chart holds no more than a save may carry. */
  const full = chart.length >= MAX_CHART_MEASURES;
  /** The measures the order would be refused for, drawn fainter and marked with why (decision 128). */
  const refused = chartRefusals(chart, undefined, props.task);
  const unitName = (id: string): string | undefined => props.units.find((u) => u.id === id)?.name;
  /** The defence's order: its measures mean what the defence does with them. */
  const defence = props.task === "defend";

  // The chart's size on screen: what a metre is in pixels, for symbols that read the same at any zoom.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const measure = () => {
      const r = svg.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setPixels({ w: r.width, h: r.height });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(svg);
    return () => ro.disconnect();
  }, []);
  /** Map metres to a screen pixel (the view is fitted whole into the screen). */
  const z = Math.max(view.w / pixels.w, view.h / pixels.h);

  const contours = useMemo(() => {
    if (!terrain.heightfield) return [];
    const c = contourSegments(terrain.heightfield);
    return [...c.minor, ...c.index];
  }, [terrain.heightfield]);
  const sources = useMemo((): SnapSources => {
    const features: Point[][] = [];
    const spots: Point[] = [];
    for (const o of terrain.objects) {
      if (o.footprint.shape === "circle") spots.push(o.footprint.center);
      else features.push(o.footprint.points);
    }
    return {
      ...(snaps.grid ? { grid: GRID_SNAP_M } : {}),
      ...(snaps.contour ? { contours } : {}),
      ...(snaps.road ? { roads: (terrain.roads ?? []).map((r) => r.points) } : {}),
      ...(snaps.feature ? { features, spots } : {}),
    };
  }, [terrain, contours, snaps]);
  const snapped = (p: Point) => snapPoint(p, sources, SNAP_PX * z);

  const selected = chart.find((m) => m.id === selectedId) ?? null;
  /** What the selected measure does, where the battle acts on it. */
  const meaning = !selected
    ? undefined
    : selected.kind === "fscm"
      ? FSCM_MEANING_HE[selected.fscm ?? "coordinatedFireLine"]
      : defence
        ? DEFENCE_MEANING_HE[selected.kind]
        : DRAWN_MEANING_HE[selected.kind];
  const shape: ChartShape | null = tool ? shapeOf(tool) : null;

  /** The chart changed by the player: kept for undo. */
  const remember = (before: readonly ChartMeasure[]) => onHistory([...history.slice(-(CHART_HISTORY - 1)), [...before]]);
  function commit(next: ChartMeasure[], before: readonly ChartMeasure[] = chart) {
    renaming.current = null;
    remember(before);
    onChart(next);
  }
  function undo() {
    const back = history[history.length - 1];
    if (!back) return;
    renaming.current = null;
    onHistory(history.slice(0, -1));
    onChart(back);
  }
  function rename(id: string, name: string) {
    if (renaming.current !== id) remember(chart);
    renaming.current = id;
    onChart(withMeasure(chart, id, (m) => ({ ...m, name })));
  }

  function pick(t: Tool) {
    if (t && full) return;
    setTool(t);
    setDraft([]);
    setStroke(null);
    if (t) onSelect(null);
  }

  /** Whether the draft, finished now, is a drawing: the points for its shape, and a line with length or an outline with ground. */
  const finishable = !!shape && !!finishedPoints(draft, shape, width, height, 0.5 * z);

  /** The draft made a measure of, if it has the points for one; whether it did. */
  function finish(points: readonly Point[] = draft): boolean {
    if (!tool || !shape || full) return false;
    const pts = finishedPoints(points, shape, width, height, 0.5 * z);
    if (!pts) return false;
    const id = nextChartId(chart);
    const kindFscm = tool.kind === "fscm" ? { fscm: tool.fscm ?? fscm } : {};
    const m: ChartMeasure = {
      id,
      kind: tool.kind,
      name: props.redraw ? (chart[0]?.name ?? defaultName([], tool.kind)) : defaultName(chart, tool.kind, kindFscm.fscm),
      points: pts,
      ...kindFscm,
      ...(needsPlatoon(tool.kind) && props.platoons[0] ? { platoon: props.platoons[0] } : {}),
      // A boundary opens with each platoon on the side it starts on; the player gives the sides from there. Redrawn in
      // the battle, with each platoon the line had a side for on the side it stands on now; one it left free stays free.
      ...(tool.kind === "boundary" ? sidesByStart(pts, platoonStarts(props.redraw ? chart[0] : undefined)) : {}),
    };
    // A boundary redrawn in the battle is one line: a new one takes the old one's place.
    commit(props.redraw ? [m] : [...chart, m]);
    setDraft([]);
    setStroke(null);
    setTool(null);
    onSelect(id);
    return true;
  }

  /** Where each platoon starts: the middle of its forces. Only the platoons `sided` gives a side, where given. */
  function platoonStarts(sided?: ChartMeasure): Record<string, Point> {
    const out: Record<string, Point> = {};
    for (const p of props.platoons) {
      if (sided && !sideOf(sided, p)) continue;
      const own = props.units.filter((u) => u.kind !== "command" && platoonKey(u.id) === p);
      if (own.length) out[p] = { x: own.reduce((t, u) => t + u.position.x, 0) / own.length, y: own.reduce((t, u) => t + u.position.y, 0) / own.length };
    }
    return out;
  }

  function remove(id: string) {
    // The boundary being redrawn is never left out: it is moved, or drawn anew.
    if (props.redraw) return;
    commit(chart.filter((m) => m.id !== id));
    if (selectedId === id) onSelect(null);
  }

  // The keyboard: finish, cancel, take back, delete. Not while a name is being typed.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) return;
      // Enter on a button presses the button, and nothing else.
      if (e.key === "Enter" && el?.tagName === "BUTTON") return;
      if (e.key === "Enter" && tool) finish();
      else if (e.key === "Escape") {
        if (draft.length) setDraft([]);
        else if (tool) setTool(null);
        else onSelect(null);
      } else if (e.key === "Backspace" && draft.length) setDraft(draft.slice(0, -1));
      else if ((e.key === "Delete" || e.key === "Backspace") && selectedId && !tool) remove(selectedId);
      else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") undo();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ---- the view: zoom about the pointer, never past the whole map ----

  function zoomAbout(at: Point, factor: number) {
    setView((v) => {
      const w = Math.min(width, Math.max(width / MAX_ZOOM, v.w * factor));
      const h = (w * height) / width;
      const fx = (at.x - v.x) / v.w;
      const fy = (at.y - v.y) / v.h;
      return held({ x: at.x - fx * w, y: at.y - fy * h, w, h });
    });
  }
  const held = (v: View): View => ({ ...v, x: Math.max(0, Math.min(width - v.w, v.x)), y: Math.max(0, Math.min(height - v.h, v.y)) });
  const centre = (): Point => ({ x: view.x + view.w / 2, y: view.y + view.h / 2 });
  // Two fingers zoom and move the chart: what the first finger began (a point, a stroke, an edit, a measure
  // selected) is undone, and a mark it pressed is not chosen.
  const markPress = useRef<string | null>(null);
  usePinch(svgRef, view, setView, width, height, () => {
    const d = drag.current;
    if (d?.type === "body") onSelect(d.selectedBefore);
    markPress.current = null;
    onPointerCancel();
  });

  // ---- the pointer ----

  function mapPoint(e: { clientX: number; clientY: number }): Point | null {
    return svgRef.current ? clientToMap(svgRef.current, e.clientX, e.clientY) : null;
  }

  function onPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    // A press that lands off the marks chooses none when it lifts over one.
    markPress.current = null;
    const p = mapPoint(e);
    if (!p) return;
    try {
      // A drag that leaves the chart still ends on it.
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // A pointer the browser no longer tracks: the drag works without the capture.
    }
    const screen = { x: e.clientX, y: e.clientY };
    // The middle or right button moves the map, whatever is in hand.
    if (e.button !== 0) {
      drag.current = { type: "pan", from: screen, view, moved: false };
      return;
    }
    if (tool) {
      drag.current = { type: "draw", from: screen, raw: [p], freehand: false };
      return;
    }
    // Nothing in hand: a corner of the selected measure, a measure, or the map.
    if (selected) {
      const reach = PICK_PX * z;
      const at = selected.points.findIndex((q) => dist(q, p) <= reach);
      if (at >= 0) {
        drag.current = { type: "vertex", id: selected.id, index: at, from: screen, before: [...chart], moved: false };
        return;
      }
      const sh = shapeOf(selected);
      if (sh !== "point") {
        const n = sh === "area" ? selected.points.length : selected.points.length - 1;
        for (let i = 0; i < n; i++) {
          const a = selected.points[i]!;
          const b = selected.points[(i + 1) % selected.points.length]!;
          if (dist({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, p) <= reach) {
            drag.current = { type: "insert", id: selected.id, index: i, from: screen, before: [...chart], moved: false };
            return;
          }
        }
      }
    }
    const hit = measureAt(chart, p, PICK_PX * z);
    if (hit) {
      drag.current = { type: "body", id: hit.id, start: p, from: screen, before: [...chart], moved: false, selectedBefore: selectedId };
      onSelect(hit.id);
      return;
    }
    drag.current = { type: "pan", from: screen, view, moved: false };
  }

  function onPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    const p = mapPoint(e);
    if (!p) return;
    const d = drag.current;
    if (!d) {
      setHover(tool ? snapped(p) : null);
      return;
    }
    const far = (from: { x: number; y: number }) => Math.hypot(e.clientX - from.x, e.clientY - from.y) > DRAG_PX;
    if (d.type === "pan") {
      if (!d.moved && !far(d.from)) return;
      d.moved = true;
      setView(held({ ...d.view, x: d.view.x - (e.clientX - d.from.x) * z, y: d.view.y - (e.clientY - d.from.y) * z }));
    } else if (d.type === "draw") {
      if (shape === "point") return;
      if (!d.freehand && !far(d.from)) return;
      d.freehand = true;
      d.raw.push(p);
      setStroke([...d.raw]);
    } else {
      // A press that has not travelled is a click, not an edit: a corner is not nudged by being clicked.
      if (!d.moved && !far(d.from)) return;
      d.moved = true;
      const to = () => clampToMap([snapped(p).point], width, height)[0]!;
      if (d.type === "vertex") onChart(withMeasure(d.before, d.id, (m) => withPointAt(m, d.index, to())));
      // The half-way handle becomes a corner as soon as it is pulled.
      else if (d.type === "insert") onChart(withMeasure(d.before, d.id, (m) => withPointAfter(m, d.index, to())));
      else onChart(withMeasure(d.before, d.id, (m) => movedWithin(m, p.x - d.start.x, p.y - d.start.y, width, height)));
    }
  }

  function onPointerUp(e: React.PointerEvent<SVGSVGElement>) {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const p = mapPoint(e);
    if (d.type === "pan") {
      // A click on the map with nothing in hand lets go of the selection.
      if (!d.moved && e.button === 0 && !tool) onSelect(null);
      return;
    }
    if (d.type === "draw") {
      if (!p || !shape) return;
      if (d.freehand) {
        // The stroke reduced to its bends, each pulled onto what it passes over where snapping is on.
        const bends = simplify(d.raw, FREEHAND_PX * z).map((q) => snapped(q).point);
        setStroke(null);
        setDraft([...draft, ...bends]);
        return;
      }
      const at = snapped(p).point;
      if (shape === "point") finish([at]);
      else setDraft([...draft, at]);
      return;
    }
    // An edit that moved something is one step to take back.
    if (d.moved) {
      renaming.current = null;
      remember(d.before);
    }
  }

  /** The pointer taken away mid-drag (a call, a gesture of the system's): the edit is put back, the stroke dropped. */
  function onPointerCancel() {
    const d = drag.current;
    drag.current = null;
    setStroke(null);
    if (d && "before" in d && d.moved) onChart(d.before);
  }

  function onDoubleClick(e: React.MouseEvent<SVGSVGElement>) {
    if (tool) {
      // Both clicks of the double-click have put a point down: the second, a hair from the first, is not a bend.
      const bends = draft.slice(0, -1);
      if (!finish(bends)) setDraft(bends);
      return;
    }
    // A double-click on a corner of the selected measure takes the corner out, where the shape can spare one.
    const p = mapPoint(e);
    if (!p || !selected || selected.points.length <= minPoints(shapeOf(selected))) return;
    const at = selected.points.findIndex((q) => dist(q, p) <= PICK_PX * z);
    if (at >= 0) commit(withMeasure(chart, selected.id, (m) => withoutPoint(m, at)));
  }

  // ---- what is drawn ----

  const gridLines: React.ReactNode[] = [];
  for (let x = 0; x <= width; x += 100) gridLines.push(<line key={`vx${x}`} x1={x} y1={0} x2={x} y2={height} className="grid" />);
  for (let y = 0; y <= height; y += 100) gridLines.push(<line key={`hy${y}`} x1={0} y1={y} x2={width} y2={y} className="grid" />);

  const draftLine = [...draft, ...(hover && draft.length ? [hover.point] : [])];
  const closing = shape === "area" && draft.length >= 2;
  const handle = 5 * z;
  const tools = (sh: ChartShape) =>
    // Only what the order's task carries out is offered (decision 128): the defence's own measures in a defence, the attack's in an attack.
    kindsByShape(sh)
      .filter((k) => carriesOut(k, props.task))
      .map((k) => (
      <button key={k} className={tool?.kind === k ? "on" : ""} disabled={full} onClick={() => pick(tool?.kind === k ? null : { kind: k })}>
        {kindHe(k)}
      </button>
    ));
  const edit = (change: (m: ChartMeasure) => ChartMeasure) => selected && commit(withMeasure(chart, selected.id, change));

  return (
    <div className="chart-tab">
      <div className="chart-map">
        <svg
          ref={svgRef}
          className={`map chart${tool ? " chart-drawing" : ""}`}
          viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onPointerLeave={() => setHover(null)}
          onDoubleClick={onDoubleClick}
          onWheel={(e) => {
            const p = mapPoint(e);
            if (p) zoomAbout(p, e.deltaY > 0 ? 1.2 : 1 / 1.2);
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <rect x={0} y={0} width={width} height={height} className="map-bg" />
          <Relief terrain={terrain} width={width} height={height} />
          <g>{gridLines}</g>
          {terrain.roads && <Roads roads={terrain.roads} />}
          {(props.trenches ?? terrain.trenches)?.length ? <Trenches trenches={props.trenches ?? terrain.trenches!} /> : null}
          <TerrainObjects objects={terrain.objects} />

          {/* The order's own places, by name: a click chooses one, as on the order's map. */}
          {showMarks &&
            props.marks.map((m) => (
              <g
                key={`mark-${m.id}`}
                className={`order-mark order-${m.kind}${m.chosen ? " chosen" : ""}`}
                onPointerDown={(e) => {
                  if (tool || e.button !== 0) return;
                  e.stopPropagation();
                  markPress.current = m.id;
                }}
                // Chosen as the press lifts, not as it lands: the first finger of a pinch lands on a mark, and lifts
                // only after the pinch has taken the press over (usePinch), so the order's choices stay as they were.
                onPointerUp={() => {
                  if (markPress.current !== m.id) return;
                  markPress.current = null;
                  props.onMark(m.id);
                }}
              >
                {m.to ? <line x1={m.at.x} y1={m.at.y} x2={m.to.x} y2={m.to.y} /> : <circle cx={m.at.x} cy={m.at.y} r={m.kind === "objective" ? 40 : 22} />}
                <text x={m.kind === "objective" ? m.at.x - 40 : m.at.x + 26} y={m.kind === "objective" ? m.at.y - 50 : m.at.y + 6}>
                  {m.label}
                </text>
              </g>
            ))}

          <g className="chart-units">
            {props.units.map((u) => {
              const sym = renderUnitSymbol(u, 30);
              return <image key={u.id} href={sym.dataUrl} x={u.position.x - sym.anchor.x} y={u.position.y - sym.anchor.y} width={sym.width} height={sym.height} />;
            })}
          </g>

          {chart.map((m) => (
            <MeasureGraphic key={m.id} m={m} z={z} selected={m.id === selectedId} toward={props.objective} refused={refused.has(m.id)} />
          ))}

          {/* Where the platoon asking for the boundary wants to go (decision 134, step 3). */}
          {props.redraw?.wanted && (
            <g className="chart-wanted">
              <circle cx={props.redraw.wanted.x} cy={props.redraw.wanted.y} r={9 * z} strokeWidth={2.5 * z} />
              <text x={props.redraw.wanted.x + 13 * z} y={props.redraw.wanted.y + 5 * z} fontSize={14 * z} strokeWidth={3 * z}>
                {props.redraw.asking ? `${platoonHe(props.redraw.asking)} מבקשת להגיע לכאן` : "כאן"}
              </text>
            </g>
          )}

          {/* The selected measure's corners, and a handle half-way along each side to pull a new corner from. */}
          {selected && !tool && (
            <g className="chart-handles">
              {shapeOf(selected) !== "point" &&
                selected.points.map((a, i) => {
                  const last = i === selected.points.length - 1;
                  if (last && shapeOf(selected) !== "area") return null;
                  const b = selected.points[(i + 1) % selected.points.length]!;
                  return <circle key={`mid${i}`} className="chart-handle-mid" cx={(a.x + b.x) / 2} cy={(a.y + b.y) / 2} r={handle * 0.7} strokeWidth={z} />;
                })}
              {selected.points.map((p, i) => (
                <circle key={`v${i}`} className="chart-handle" cx={p.x} cy={p.y} r={handle} strokeWidth={1.5 * z} />
              ))}
            </g>
          )}

          {/* What is being drawn: the bends so far, the next one under the pointer, a freehand stroke as it goes. */}
          {tool && (
            <g className="chart-draft" strokeWidth={2 * z}>
              {draftLine.length > 1 && <polyline points={draftLine.map((p) => `${p.x},${p.y}`).join(" ")} />}
              {closing && hover && <line className="chart-draft-close" x1={hover.point.x} y1={hover.point.y} x2={draft[0]!.x} y2={draft[0]!.y} strokeDasharray={`${6 * z} ${5 * z}`} />}
              {stroke && stroke.length > 1 && <polyline className="chart-stroke" points={stroke.map((p) => `${p.x},${p.y}`).join(" ")} />}
              {draft.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r={3.5 * z} />
              ))}
              {hover && <circle className={`chart-cursor${hover.to ? " snapped" : ""}`} cx={hover.point.x} cy={hover.point.y} r={(hover.to ? 7 : 4) * z} />}
            </g>
          )}
        </svg>
        <div className="chart-zoom">
          <button onClick={() => zoomAbout(centre(), 1 / 1.5)} title="התקרב">
            +
          </button>
          <button onClick={() => zoomAbout(centre(), 1.5)} title="התרחק">
            −
          </button>
          <button onClick={() => setView({ x: 0, y: 0, w: width, h: height })} title="כל המפה">
            ⤢
          </button>
        </div>
        {tool && shape && (
          <div className="chart-status">
            <strong>{kindHe(tool.kind, tool.kind === "fscm" ? (tool.fscm ?? fscm) : undefined)}</strong> — {DRAW_HINT_HE[shape]}
            {hover?.to ? ` · נצמד: ${SNAP_HE[hover.to]}` : ""}
            {shape !== "point" && (
              <>
                {" "}
                {/* Enough points and still no drawing (a line a pace long, an outline with no ground): said, and not finished. */}
                {draft.length >= minPoints(shape) && !finishable && <span className="chart-too-small">{TOO_SMALL_HE[shape]} </span>}
                <button onClick={() => finish()} disabled={!finishable}>
                  סיים
                </button>
                <button onClick={() => setDraft(draft.slice(0, -1))} disabled={!draft.length}>
                  בטל נקודה
                </button>
              </>
            )}
            <button onClick={() => pick(null)}>ביטול</button>
          </div>
        )}
        <div className="attribution">© OpenStreetMap contributors (ODbL) · Terrain Tiles courtesy of Mapzen · SRTM (NASA)</div>
      </div>

      <aside className="chart-palette">
        {props.redraw && (
          <div className="panel chart-redraw">
            <h3>גבול הגזרה — שרטוט מחדש</h3>
            <p className="hint">
              {props.redraw.asking ? `${platoonHe(props.redraw.asking)} מבקשת לעבור את הגבול. הקו פתוח במקום שהמשחק מציע: ` : "הקו פתוח במקומו עכשיו: "}
              הזז אותו, גרור את פינותיו או שרטט קו חדש, ותן לכל מחלקה את צדה. כוח שיישאר מעבר לקו יוחזר לנתיבו.
            </p>
            <div className="chart-tool-row">
              <button className={tool ? "on" : ""} onClick={() => pick(tool ? null : { kind: "boundary" })}>
                שרטט קו חדש
              </button>
              <button onClick={undo} disabled={!history.length}>
                בטל פעולה
              </button>
            </div>
            <div className="chart-tool-row chart-redraw-done">
              {/* A line a metre long or more (the author's "any line"): a corner dragged onto the other end is no line. */}
              <button className="btn-primary" onClick={props.redraw.onDone} disabled={!chart[0] || !soundPoints("line", chart[0].points) || !!tool}>
                אשר את הקו
              </button>
              <button onClick={props.redraw.onCancel}>ביטול</button>
            </div>
          </div>
        )}
        {!props.redraw && (
        <div className="panel">
          <h3>שרטוט</h3>
          <button className={`chart-select${tool ? "" : " on"}`} onClick={() => pick(null)}>
            בחירה ועריכה
          </button>
          {(["line", "point", "area"] as const).map((sh) => (
            <div key={sh} className="chart-tools">
              <h4>{SHAPE_HE[sh]}</h4>
              <div className="chart-tool-row">{tools(sh)}</div>
            </div>
          ))}
          {carriesOut("fscm", props.task) && (
          <div className="chart-tools">
            <h4>תיאום אש</h4>
            <div className="chart-tool-row">
              <select value={fscm} onChange={(e) => setFscm(e.target.value as FscmType)}>
                {FSCM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {FSCM_HE[t]}
                  </option>
                ))}
              </select>
              <button className={tool?.kind === "fscm" ? "on" : ""} disabled={full} onClick={() => pick(tool?.kind === "fscm" ? null : { kind: "fscm", fscm })}>
                שרטט
              </button>
            </div>
          </div>
          )}
          <p className="hint">גרירה במפה מזיזה אותה, הגלגלת מקרבת. לחיצה כפולה על פינה מוחקת אותה.</p>
          {full && <p className="hint warn">במפת קרב עד {MAX_CHART_MEASURES} אמצעי בקרה.</p>}
        </div>
        )}

        <div className="panel">
          <h3>הצמדה</h3>
          <div className="chart-tool-row">
            {SNAP_ORDER.map((k) => (
              <button key={k} className={snaps[k] ? "on" : ""} onClick={() => setSnaps({ ...snaps, [k]: !snaps[k] })}>
                {SNAP_HE[k]}
              </button>
            ))}
          </div>
          {!props.redraw && (
          <label className="chart-check">
            <input type="checkbox" checked={showMarks} onChange={(e) => setShowMarks(e.target.checked)} /> הצג את מקומות הפקודה שהמשחק מציע
          </label>
          )}
          {/* The game's suggestions as measures to move (decision 134, step 2): what the form says, drawn where the game would put it. */}
          {!props.redraw && (
          <button
            className="chart-suggest"
            disabled={!props.suggested || props.suggested.length === chart.length}
            title="משרטט את מה שנקבע בפקודה — היעד, קו גבול ההתקדמות, גבול הגזרה ושאר האמצעים — במקום שהמשחק היה מציב אותם, כדי להזיז אותם"
            onClick={() => props.suggested && commit(props.suggested)}
          >
            התחל מהצעות המשחק
          </button>
          )}
        </div>

        {selected && (
          <div className="panel chart-selected">
            <h3>{kindHe(selected.kind, selected.fscm)}</h3>
            <label>
              שם
              <input value={selected.name} maxLength={MAX_NAME_LENGTH} onChange={(e) => rename(selected.id, e.target.value)} />
            </label>
            {(needsPlatoon(selected.kind) || (selected.kind === "triggerLine" && !defence)) && (
              <label>
                מחלקה
                <select
                  value={selected.platoon ?? ""}
                  onChange={(e) =>
                    edit((m) => {
                      const { platoon: _was, ...rest } = m;
                      return e.target.value ? { ...rest, platoon: e.target.value } : rest;
                    })
                  }
                >
                  {!needsPlatoon(selected.kind) && <option value="">כל הפלוגה</option>}
                  {props.platoons.map((p) => (
                    <option key={p} value={p}>
                      {platoonHe(p)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selected.kind === "triggerLine" && !defence && (
              <label>
                {TRIGGER_WEAPON_LABEL_HE}
                <select
                  className="chart-trigger-weapon"
                  value={selected.weapon ?? ""}
                  onChange={(e) =>
                    edit((m) => {
                      const { weapon: _was, ...rest } = m;
                      const w = TRIGGER_WEAPONS.find((x) => x === e.target.value);
                      return w ? { ...rest, weapon: w } : rest;
                    })
                  }
                >
                  <option value="">{TRIGGER_ALL_HE}</option>
                  {/* The side's own, and one chosen before that it lacks, so the order's refusal names what is shown. */}
                  {TRIGGER_WEAPONS.filter((w) => (props.weapons ?? TRIGGER_WEAPONS).includes(w) || w === selected.weapon).map((w) => (
                    <option key={w} value={w}>
                      {TRIGGER_WEAPON_HE[w]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selected.kind === "axisOfAdvance" && (
              <label>
                רוחב הציר (מ')
                <AxisWidth
                  key={selected.id}
                  widthM={axisWidthM(selected)}
                  onWidth={(widthM) =>
                    edit((m) => {
                      const { widthM: _was, ...rest } = m;
                      return widthM === undefined ? rest : { ...rest, widthM };
                    })
                  }
                />
              </label>
            )}
            {(selected.kind === "axisOfAdvance" || selected.kind === "directionOfAttack") && (
              <label>
                {AXIS_UNIT_HE}
                <select
                  className="chart-axis-unit"
                  value={selected.unit ?? ""}
                  onChange={(e) =>
                    edit((m) => {
                      const { unit: _was, ...rest } = m;
                      return e.target.value ? { ...rest, unit: e.target.value } : rest;
                    })
                  }
                >
                  <option value="">{AXIS_COMPANY_HE}</option>
                  {[...new Set([...props.platoons, ...(props.forces ?? [])])].sort().map((u) => (
                    <option key={u} value={u}>
                      {props.platoons.includes(u) ? platoonHe(u) : (unitName(u) ?? u)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selected.kind === "axisOfAdvance" && underDirection(chart, selected) && (
              <label>
                {BYPASS_LABEL_HE} <span className="chart-axis-bypass-none">{BYPASS_NONE_DIRECTION_HE}</span>
              </label>
            )}
            {selected.kind === "axisOfAdvance" && !underDirection(chart, selected) && (
              <label>
                {BYPASS_LABEL_HE}
                <select
                  className="chart-axis-bypass"
                  value={selected.bypass ?? ""}
                  onChange={(e) =>
                    edit((m) => {
                      const { bypass: _was, ...rest } = m;
                      return e.target.value ? { ...rest, bypass: e.target.value as BypassSize } : rest;
                    })
                  }
                >
                  <option value="">{BYPASS_ALL_HE}</option>
                  {BYPASS_SIZES.map((s) => (
                    <option key={s} value={s}>
                      {BYPASS_HE[s]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selected.kind === "phaseLine" && (
              <label>
                {HOLD_LABEL_HE}
                <select
                  className="chart-hold"
                  value={selected.holdUntil?.when ?? ""}
                  onChange={(e) =>
                    edit((m) => {
                      const { holdUntil: _was, ...rest } = m;
                      const when = e.target.value as HoldRelease["when"] | "";
                      return when ? { ...rest, holdUntil: when === "turn" ? { when, turn: HOLD_TURN } : { when } } : rest;
                    })
                  }
                >
                  <option value="">{HOLD_NONE_HE}</option>
                  {HOLD_RELEASES.map((w) => (
                    <option key={w} value={w}>
                      {HOLD_KIND_HE[w]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selected.holdUntil?.when === "turn" && (
              <label>
                {HOLD_TURN_HE}
                <input
                  className="chart-hold-turn"
                  type="number"
                  min={1}
                  max={HOLD_TURN_MOST}
                  value={selected.holdUntil.turn}
                  onChange={(e) => edit((m) => ({ ...m, holdUntil: { when: "turn", turn: Math.max(1, Math.min(HOLD_TURN_MOST, Math.round(Number(e.target.value)) || 1)) } }))}
                />
              </label>
            )}
            {selected.kind === "boundary" && (
              <div className="chart-sides">
                {props.platoons.map((p) => (
                  <label key={p}>
                    {platoonHe(p)}
                    <select value={sideOf(selected, p)} onChange={(e) => edit((m) => withSide(m, p, e.target.value as "left" | "right" | ""))}>
                      <option value="left">{SIDE_HE.left}</option>
                      <option value="right">{SIDE_HE.right}</option>
                      <option value="">{SIDE_FREE_HE}</option>
                    </select>
                  </label>
                ))}
              </div>
            )}
            {refused.has(selected.id) ? <p className="hint warn">{orderProblemHe(refused.get(selected.id)!, unitName)}</p> : meaning && (
                  <p className="hint">{meaning}</p>
                )}
            <div className="chart-tool-row">
              {shapeOf(selected) !== "point" && (
                <button onClick={() => edit((m) => ({ ...m, points: smooth(m.points, shapeOf(m) === "area", z) }))} disabled={selected.points.length < 3}>
                  החלק
                </button>
              )}
              {!props.redraw && <button onClick={() => remove(selected.id)}>מחק</button>}
            </div>
          </div>
        )}

        {!props.redraw && (
        <div className="panel chart-list">
          <h3>במפת הקרב ({chart.length})</h3>
          {chart.length === 0 && <p className="hint">עדיין לא שורטט דבר. בחר אמצעי בקרה ושרטט אותו במפה.</p>}
          <ul>
            {chart.map((m) => (
              <li key={m.id} className={m.id === selectedId ? "sel" : ""} onClick={() => (pick(null), onSelect(m.id))}>
                {m.name || kindHe(m.kind, m.fscm)} <span className="muted">· {kindHe(m.kind, m.fscm)}</span>
                {refused.has(m.id) && (
                  <span className="tag tag-refused" title={orderProblemHe(refused.get(m.id)!, unitName)}>
                    {REFUSED_SHORT_HE}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <div className="chart-tool-row">
            <button onClick={undo} disabled={!history.length}>
              בטל פעולה
            </button>
            <button onClick={() => (commit([]), onSelect(null))} disabled={!chart.length}>
              נקה הכול
            </button>
          </div>
        </div>
        )}
      </aside>
    </div>
  );
}
