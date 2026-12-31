import React, { useEffect, useMemo, useRef, useState } from "react";
import type {
  Mine,
  Point,
  PreparedPosition,
  AmmoCache,
  RegisteredTarget,
  PendingFireMission,
  PendingSmokeMission,
  Side,
  SmokeScreen,
  StandingOrder,
  Terrain,
  Trench,
  Unit,
} from "../../engine/index.js";
import { ADJUSTMENT_RADIUS_M, CE_PER_SIGMA, MOVEMENT_PROFILES, reachFan, watchingAsPost } from "../../engine/index.js";
import type { ActivationPhase } from "../hotseat.js";
import { renderUnitSymbol, symbolCaption } from "../symbols.js";
import { labelledForces, registeredByPoint } from "../mapDeclutter.js";
import { weaponName } from "../debriefText.js";
import { Relief, Roads, Trenches, TerrainObjects } from "./Relief.js";
import { MeasureGraphic } from "./ChartGraphics.js";
import type { ChartMeasure } from "../chart.js";
import { GRID_M, eastingLabel, northingLabel } from "../gridSquare.js";
import { usePinch } from "../usePinch.js";
import { BUTTON_STEP, PAN_PX, WHEEL_STEP, pannedView, scaledAbout, symbolScale, wholeMap, zoomedView, type MapViewBox } from "../mapZoom.js";

/** The whole map's size on screen the chart's symbols are sized for, in pixels; zoomed in, they keep that size on screen (`symbolScale`). */
const CHART_SCREEN_PX = 900;

/**
 * One force's order as the map draws it: the leg still to march, and the enemy
 * it was told to engage.
 */
export interface OrderOverlay {
  unitId: string;
  from: Point;
  /** The objective — absent once the force has arrived, or was told to hold. */
  to?: Point;
  /** Where the enemy the order names is standing. */
  engage?: Point;
}

/**
 * The overlay for a force's standing order, or nothing to draw. An order with
 * neither an objective left to reach nor a target to engage — a force simply
 * holding — puts no line on the map.
 */
export function orderOverlay(
  order: StandingOrder | undefined,
  unit: Unit,
  units: readonly Unit[],
): OrderOverlay[] {
  if (!order) return [];
  const target = order.engage
    ? units.find((u) => u.id === order.engage!.targetId && !u.neutralized)
    : undefined;
  if (!order.destination && !target) return [];
  return [
    {
      unitId: unit.id,
      from: unit.position,
      ...(order.destination ? { to: order.destination } : {}),
      ...(target ? { engage: target.position } : {}),
    },
  ];
}

interface MapViewProps {
  width: number;
  height: number;
  /** The ground: real relief and the objects on it — physical, so both sides see it. */
  terrain: Terrain;
  /** The trenches the viewing side knows (decision 137, question 14): `Game.trenchesKnownTo`. Every one of the map's where not given (the umpire). */
  trenches?: readonly Trench[];
  /** What each metre climbed costs a bound in this game (rules decision 61), for the reach fan. */
  climbCostPerMetre?: number;
  units: Unit[];
  viewingSide: Side;
  selectedId: string | null;
  phase: ActivationPhase | "planning" | "other";
  /** Movement budget left (metres of flat going) for the selected unit, if moving — the fan's reach. */
  moveCap: number | null;
  /**
   * Enemy forces drawn from a stale contact: the mark is where this side last
   * saw them, not where they are. Empty in the umpire's (debrief) view.
   */
  staleContactIds: Set<string>;
  /**
   * How far each enemy mark may be off (rules decisions 51 and 54), one
   * standard deviation in metres: drawn as the circle the enemy is inside
   * half the time. Absent or empty: no rings.
   */
  reportSpreads?: ReadonlyMap<string, number>;
  /** Friendly forces that cannot manoeuvre this turn for want of orders (C2). */
  awaitingOrderIds: Set<string>;
  /** Enemies the selected force cannot fire at or assault, each with why in Hebrew: a fight inside (decision 98), or a shot just refused (`RefusedShots`). Not marked as targets. */
  untargetable?: ReadonlyMap<string, string>;
  /** Assault reach (metres) to ring the selected force with, when assaulting. */
  assaultReach: number | null;
  /** Smoke screens on the map — physical, so both sides see them. */
  smoke: readonly SmokeScreen[];
  /** The viewing side's own marked fire missions, awaiting impact. */
  pendingFire: readonly PendingFireMission[];
  /** The viewing side's own smoke screens, still in flight. */
  pendingSmoke: readonly PendingSmokeMission[];
  /** Charges this side knows about: its own, plus any enemy ones it has found. */
  mines: readonly Mine[];
  /** Tunnel portals this side knows (decision 137): its own, and the enemy's it was told of or found. */
  portals?: readonly { tunnelId: string; portalId: string; at: Point; sealed: boolean; own: boolean; bunker?: boolean }[];
  /**
   * The orders this side's forces are working to — its own only. `to` is the
   * objective (absent for a force ordered to hold), `engage` the enemy it was
   * told to attack.
   */
  standingOrders: readonly OrderOverlay[];
  /**
   * Draw every force's sector of observation rather than just the viewing
   * side's. Only the umpire may have this: where the enemy is looking is
   * precisely what a side does not know (rules decisions 13 and 14).
   */
  allSectors?: boolean;
  /**
   * The viewing side's registered targets and alternate positions, from
   * mission planning (rules decision 38) — its own only: the enemy's plan is
   * exactly what it does not know.
   */
  registeredTargets?: readonly RegisteredTarget[];
  alternatePositions?: readonly PreparedPosition[];
  /** The viewing side's ammunition caches (decision 127): its own only — a cache is concealed. */
  caches?: readonly AmmoCache[];
  /** The battle chart's drawn measures (decision 134), and where a fire position's arrows point. */
  chart?: readonly ChartMeasure[];
  /** Of {@link chart}, the ones an old recording's order held and its battle ignored (the drawn-only rule, gone 2026-12-25): drawn fainter. */
  chartIgnored?: ReadonlySet<string>;
  chartToward?: Point;
  onSelectUnit: (id: string) => void;
  onFireAt: (id: string) => void;
  onMoveTo: (x: number, y: number) => void;
  onTargetAt: (x: number, y: number) => void;
}

/** A place the order form offers on the chart (`ChartTab`). */
export interface OrderMark {
  id: string;
  at: Point;
  label: string;
  kind: "op" | "flank" | "assault" | "target" | "objective" | "loa" | "sector" | "boundary";
  chosen: boolean;
  /** A line's other end: drawn from `at` to here (the limit of advance). */
  to?: Point;
}

/**
 * An SVG wedge for a sector of observation: the apex on the force, the arc at
 * `radius`. A full-circle sector has no wedge to draw — an arc that closes on
 * itself degenerates to a point in SVG's arc syntax — so it is drawn as the
 * circle it is.
 */
function sectorWedge(at: Point, bearing: number, width: number, radius: number): string {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  if (width >= 360) {
    return `M ${at.x - radius} ${at.y} a ${radius} ${radius} 0 1 0 ${radius * 2} 0 a ${radius} ${radius} 0 1 0 ${-radius * 2} 0`;
  }
  const from = rad(bearing - width / 2);
  const to = rad(bearing + width / 2);
  const start = { x: at.x + radius * Math.cos(from), y: at.y + radius * Math.sin(from) };
  const end = { x: at.x + radius * Math.cos(to), y: at.y + radius * Math.sin(to) };
  const largeArc = width > 180 ? 1 : 0;
  return `M ${at.x} ${at.y} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
}

function clientToMap(svg: SVGSVGElement, clientX: number, clientY: number) {
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const p = pt.matrixTransform(ctm.inverse());
  return { x: p.x, y: p.y };
}

export function MapView(props: MapViewProps) {
  const { width, height, units, viewingSide, selectedId, phase, moveCap } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  // The part of the map on screen (`mapZoom.ts`): zoomed by the wheel or the buttons, moved by a drag once zoomed in.
  const [view, setView] = useState<MapViewBox>(() => wholeMap(width, height));
  useEffect(() => setView(wholeMap(width, height)), [width, height]);
  const zoomed = view.w < width;
  /** What a symbol is scaled by, so it keeps its size on screen while the ground grows under it. */
  const k = symbolScale(view, width);
  const drag = useRef<{ x: number; y: number; view: MapViewBox; moved: boolean; pointer: number } | null>(null);
  /** A drag of the map just ended: the click it ends in is no order. */
  const dragged = useRef(false);
  const zoomAbout = (at: Point, factor: number) => setView((v) => zoomedView(v, at, factor, width, height));
  const centre = (): Point => ({ x: view.x + view.w / 2, y: view.y + view.h / 2 });
  // Two fingers zoom and move the map: the first finger's drag is dropped, and the pinch ends in no click.
  usePinch(svgRef, view, setView, width, height, () => {
    drag.current = null;
    dragged.current = true;
  });
  // The wheel zooms the map about the pointer, and only that: React's own wheel listener is passive, so the page
  // under it (which scrolls on a narrow screen) would scroll as well.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      // A sideways swipe zooms nothing; a trackpad's many small steps add up to a wheel's notch (100 px, or 3 lines).
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      if (dy === 0) return;
      const p = clientToMap(svg, e.clientX, e.clientY);
      const factor = Math.pow(WHEEL_STEP, Math.max(-1, Math.min(1, dy / 100)));
      if (p) setView((v) => zoomedView(v, p, factor, width, height));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [width, height]);

  const selected = units.find((u) => u.id === selectedId) ?? null;
  // Which forces keep their name and strength beside the symbol (`labelledForces`): the selected one first, then the
  // headquarters, the rest from the right — a name runs to the left. Worked out on every render, not memoised: the
  // engine moves a force in place, so `units` can be the same array with new positions.
  const rank = (u: Unit) => (u.id === selectedId ? 0 : u.kind === "command" ? 1 : 2);
  const labelled = labelledForces([...units].sort((a, b) => rank(a) - rank(b) || b.position.x - a.position.x), selectedId ?? undefined, k);

  // The ground the selected force can reach this turn (rules decision 15):
  // the flat circle where the ground is flat, less where it climbs, and for a
  // vehicle nothing past the grade it refuses.
  // Keyed on the position object, not the unit: the engine mutates a unit in
  // place but gives it a fresh position on every move, so the position is the
  // honest sign that the fan needs redrawing.
  const at = selected?.position ?? null;
  const vehicle = selected?.kind === "vehicle";
  const reach = useMemo(() => {
    if (!at || moveCap == null || moveCap <= 0) return null;
    return reachFan(props.terrain, at, moveCap, { vehicle, climbCostPerMetre: props.climbCostPerMetre })
      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");
  }, [at, vehicle, moveCap, props.terrain, props.climbCostPerMetre]);

  function handleBackgroundClick(e: React.MouseEvent) {
    const svg = svgRef.current;
    if (!svg) return;
    const m = clientToMap(svg, e.clientX, e.clientY);
    if (!m) return;
    if (phase === "targeting" || phase === "planning") {
      props.onTargetAt(m.x, m.y);
    } else if (phase === "movement" && selected && selected.side === viewingSide) {
      props.onMoveTo(m.x, m.y);
    }
  }

  // 100 m reference grid.
  const gridLines: React.ReactNode[] = [];
  for (let x = 0; x <= width; x += GRID_M) {
    gridLines.push(<line key={`vx${x}`} x1={x} y1={0} x2={x} y2={height} className="grid" />);
  }
  for (let y = 0; y <= height; y += GRID_M) {
    gridLines.push(<line key={`hy${y}`} x1={0} y1={y} x2={width} y2={y} className="grid" />);
  }
  // The grid lines' numbers (`gridSquare.ts`), as a printed map's margin carries them and the log gives a place by:
  // the eastings along the top of the part of the map in view, the northings down its right, so a zoomed-in map
  // still says where it is.
  const gridNames: React.ReactNode[] = [];
  for (let i = 0; i * GRID_M <= width; i++) {
    const x = i * GRID_M;
    if (x < view.x + 8 * k || x > view.x + view.w - 24 * k) continue;
    gridNames.push(
      <text key={`ge${i}`} x={x} y={view.y + 15 * k} fontSize={13 * k} strokeWidth={3 * k}>
        {eastingLabel(i)}
      </text>,
    );
  }
  for (let j = 0; j * GRID_M <= height; j++) {
    const y = j * GRID_M;
    if (y < view.y + 24 * k || y > view.y + view.h - 6 * k) continue;
    gridNames.push(
      <text key={`gn${j}`} x={view.x + view.w - 9 * k} y={y + 5 * k} fontSize={13 * k} strokeWidth={3 * k} textAnchor="end">
        {northingLabel(j)}
      </text>,
    );
  }

  function onPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    // A touch drag ends in no click to clear the flag (a browser clicks only for a tap), so each press starts clear;
    // the click that ends a mouse drag arrives before any next press, and is still swallowed.
    dragged.current = false;
    // Only a map zoomed in moves: on the whole map a press is always the click it was.
    drag.current = zoomed ? { x: e.clientX, y: e.clientY, view, moved: false, pointer: e.pointerId } : null;
  }
  function onPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < PAN_PX) return;
    if (!d.moved) {
      d.moved = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // A pointer the browser no longer tracks: the drag works without the capture.
      }
    }
    const r = e.currentTarget.getBoundingClientRect();
    // Metres a screen pixel: the view fits inside the box ("meet"), so the tighter of its two sides.
    const per = Math.max(d.view.w / r.width, d.view.h / r.height);
    setView(pannedView(d.view, -dx * per, -dy * per, width, height));
  }
  function onPointerUp(e: React.PointerEvent<SVGSVGElement>) {
    if (drag.current?.pointer !== e.pointerId) return;
    dragged.current = drag.current.moved;
    drag.current = null;
  }

  return (
    <div className={`map-zoomable${zoomed ? " zoomed" : ""}`}>
      <svg
        ref={svgRef}
        className="map"
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ "--k": k } as React.CSSProperties}
        onClickCapture={(e) => {
          // The click a drag of the map ends in selects nothing and orders nothing.
          if (!dragged.current) return;
          dragged.current = false;
          e.stopPropagation();
        }}
        onClick={handleBackgroundClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (drag.current = null)}
      >
        <rect x={0} y={0} width={width} height={height} className="map-bg" />
        {/* The ground itself (rules decision 15): shaded relief and contours
            under the grid, the buildings, walls and trees over it. None of it
            takes a click — a move lands on the ground the token is dropped on. */}
        <Relief terrain={props.terrain} width={width} height={height} />
        <g>{gridLines}</g>
        {props.terrain.roads && <Roads roads={props.terrain.roads} />}
        {(props.trenches ?? props.terrain.trenches)?.length ? <Trenches trenches={props.trenches ?? props.terrain.trenches!} /> : null}
        <TerrainObjects objects={props.terrain.objects} />
        <g className="grid-names">{gridNames}</g>

        {/* The arcs this side's forces are watching (rules decision 14), drawn out
            to the document's 300 m visible band. That is the longer of the two
            bands the sector bears on — against a force holding still it applies
            inside 20 m — so the wedge shows the ground covered at its widest.
            Own forces only, unless this is the umpire's map: where the enemy is
            looking is exactly what a side does not know. */}
        {units
          .filter(
            (u) =>
              (props.allSectors || u.side === viewingSide) &&
              u.observationSector &&
              !u.neutralized,
          )
          .map((u) => (
            <path
              key={`sector-${u.id}`}
              className={`obs-sector${u.id === selectedId ? " selected" : ""}`}
              d={sectorWedge(
                u.position,
                u.observationSector!.bearing,
                u.observationSector!.width,
                MOVEMENT_PROFILES.normal.visibleDetectRange,
              )}
            />
          ))}

        {/* Where the selected friendly force can get to this turn. */}
        {phase === "movement" && selected && selected.side === viewingSide && reach && (
          <polygon points={reach} className="move-range" />
        )}

        {/* Where each force has been ordered to, and how far it still has to go;
            plus the enemy its order tells it to engage on arrival. */}
        {props.standingOrders.map((o) => (
          <g key={o.unitId} className="order-line">
            {o.to && (
              <>
                <line x1={o.from.x} y1={o.from.y} x2={o.to.x} y2={o.to.y} />
                <circle cx={o.to.x} cy={o.to.y} r={8} transform={scaledAbout(o.to, k)} />
              </>
            )}
            {o.engage && (
              <line
                className="order-engage"
                x1={o.from.x}
                y1={o.from.y}
                x2={o.engage.x}
                y2={o.engage.y}
              />
            )}
          </g>
        ))}

        {/* How far the selected force can press an assault home. */}
        {phase === "combat" && selected && selected.side === viewingSide && props.assaultReach != null && (
          <circle
            cx={selected.position.x}
            cy={selected.position.y}
            r={props.assaultReach}
            className="assault-range"
          />
        )}

        {/* Marked aim points, own side only — an enemy sees nothing until it lands.
            Smoke shows the screen it will become, so it can be sited on a line. */}
        {/* The side's own plan (rules decision 38): each registered target with
            the reach its guns are on the mark in, each alternate position tied
            to the force it was prepared for. */}
        {/* Weapons registered on one point are one mark, each named on its own line. */}
        {registeredByPoint(props.registeredTargets ?? []).map(({ at, members }) => (
          <g key={`reg-${members[0]!.number}`} className={`registered ${[...new Set(members.map((m) => `registered-${m.target.weapon}`))].join(" ")}`}>
            <circle cx={at.x} cy={at.y} r={ADJUSTMENT_RADIUS_M} className="registered-reach" />
            <g transform={scaledAbout(at, k)}>
              <line x1={at.x - 14} y1={at.y - 14} x2={at.x + 14} y2={at.y + 14} />
              <line x1={at.x - 14} y1={at.y + 14} x2={at.x + 14} y2={at.y - 14} />
              {members.map((m, row) => (
                <text key={m.number} x={at.x + 18} y={at.y - 10 - (members.length - 1 - row) * 17}>
                  {weaponName(m.target.weapon)} {m.number}
                </text>
              ))}
            </g>
          </g>
        ))}
        {/* The chart under the forces: its lines never take a click. */}
        <g className="chart-on-map">
          {(props.chart ?? []).map((m) => (
            <MeasureGraphic key={m.id} m={m} z={(Math.max(width, height) / CHART_SCREEN_PX) * k} refused={!!props.chartIgnored?.has(m.id)} {...(props.chartToward ? { toward: props.chartToward } : {})} />
          ))}
        </g>
        {(props.alternatePositions ?? []).map((p) => {
          const owner = units.find((u) => u.id === p.forUnitId);
          return (
            <g key={`alt-${p.forUnitId}`} className="alternate">
              {owner && <line x1={owner.position.x} y1={owner.position.y} x2={p.at.x} y2={p.at.y} />}
              <g transform={scaledAbout(p.at, k)}>
                <rect x={p.at.x - 12} y={p.at.y - 12} width={24} height={24} />
                <text x={p.at.x + 16} y={p.at.y + 4}>חלופית</text>
              </g>
            </g>
          );
        })}
        {(props.caches ?? []).map((c) => (
          <g key={`cache-${c.id}`} className="cache" transform={scaledAbout(c.position, k)}>
            <polygon points={`${c.position.x},${c.position.y - 11} ${c.position.x + 11},${c.position.y} ${c.position.x},${c.position.y + 11} ${c.position.x - 11},${c.position.y}`} />
            {/* Under the diamond, centred: a cache often lies at a headquarters, whose name runs to the left at its height. */}
            <text x={c.position.x} y={c.position.y + 28} textAnchor="middle">תחמושת</text>
          </g>
        ))}
        {units
          .filter((u) => u.side === viewingSide && watchingAsPost(u) && !u.neutralized)
          .map((u) => (
            <g key={`op-${u.id}`} className="observation-post" transform={scaledAbout(u.position, k)}>
              <circle cx={u.position.x} cy={u.position.y} r={34} />
              <text x={u.position.x - 34} y={u.position.y - 38}>תצפית</text>
            </g>
          ))}

        {props.pendingFire.map((m) => (
          <AimPoint key={m.id} at={m.target} turn={m.resolvesOnTurn} k={k} />
        ))}
        {props.pendingSmoke.map((m) => (
          <AimPoint key={m.id} at={m.target} turn={m.resolvesOnTurn} radius={m.radius} smoke k={k} />
        ))}

        {/* Known charges: an anti-personnel one as a disc, anti-tank as a wedge. */}
        {props.mines.map((m) => (
          <g key={m.id} className={`mine mine-${m.type === "antiTank" ? "at" : "ap"}`} transform={scaledAbout(m.position, k)}>
            {m.type === "antiTank" ? (
              <polygon
                points={`${m.position.x},${m.position.y - 9} ${m.position.x - 9},${m.position.y + 7} ${m.position.x + 9},${m.position.y + 7}`}
              />
            ) : (
              <circle cx={m.position.x} cy={m.position.y} r={7} />
            )}
          </g>
        ))}

        {/* Known portals (decision 137): a square shaft, crossed out once sealed; a buried bunker's ringed with its loopholes. */}
        {(props.portals ?? []).map((p) => (
          <g key={`portal-${p.tunnelId}/${p.portalId}`} className={`portal${p.own ? " portal-own" : ""}${p.sealed ? " portal-sealed" : ""}${p.bunker ? " portal-bunker" : ""}`} transform={scaledAbout(p.at, k)}>
            {p.bunker && <circle cx={p.at.x} cy={p.at.y} r={11} />}
            <rect x={p.at.x - 6} y={p.at.y - 6} width={12} height={12} />
            {p.sealed && <path d={`M${p.at.x - 6},${p.at.y - 6} L${p.at.x + 6},${p.at.y + 6} M${p.at.x + 6},${p.at.y - 6} L${p.at.x - 6},${p.at.y + 6}`} />}
            <title>{`${p.bunker ? (p.own ? "בונקר קבור שלנו" : "בונקר קבור של האויב") : p.own ? "פיר שלנו" : "פיר של האויב"}${p.sealed ? " — אטום" : ""}`}</title>
          </g>
        ))}

        {/* How sure the side is of each enemy mark: the circle it is inside half
            the time (1.18 standard deviations). It narrows as the side watches. */}
        {units.map((u) => {
          const spread = props.reportSpreads?.get(u.id);
          if (spread === undefined || u.side === viewingSide) return null;
          const r = Math.round(spread * CE_PER_SIGMA);
          return (
            <circle key={`spread-${u.id}`} cx={u.position.x} cy={u.position.y} r={r} className="report-spread">
              <title>{`דיוק הדיווח: ±${r}מ'`}</title>
            </circle>
          );
        })}

        {/* The selected force last, so its full label is drawn over its neighbours'. */}
        {[...units].sort((a, b) => Number(a.id === selectedId) - Number(b.id === selectedId)).map((u) => (
          <Token
            key={u.id}
            unit={u}
            bare={!labelled.has(u.id)}
            viewingSide={viewingSide}
            selected={u.id === selectedId}
            phase={phase}
            awaitingOrders={props.awaitingOrderIds.has(u.id)}
            untargetableWhy={props.untargetable?.get(u.id)}
            stale={props.staleContactIds.has(u.id)}
            onSelectUnit={props.onSelectUnit}
            onFireAt={props.onFireAt}
            k={k}
          />
        ))}

        {/* Smoke obscures what is under it, so it is drawn last — but it never
            swallows a click (pointer-events: none), so tokens stay selectable. */}
        {props.smoke.map((s) => (
          <circle key={s.id} cx={s.center.x} cy={s.center.y} r={s.radius} className="smoke" />
        ))}
      </svg>
      <div className="chart-zoom map-zoom">
        <button onClick={() => zoomAbout(centre(), 1 / BUTTON_STEP)} title="התקרב">
          +
        </button>
        <button onClick={() => zoomAbout(centre(), BUTTON_STEP)} title="התרחק" disabled={!zoomed}>
          −
        </button>
        <button onClick={() => setView(wholeMap(width, height))} title="כל המפה" disabled={!zoomed}>
          ⤢
        </button>
      </div>
    </div>
  );
}

/** A marked aim point awaiting impact, with the turn it lands. */
function AimPoint({
  at,
  turn,
  radius,
  smoke = false,
  k,
}: {
  at: { x: number; y: number };
  turn: number;
  radius?: number;
  smoke?: boolean;
  /** The symbols' scale (`symbolScale`): the footprint is ground, the cross and its words a symbol. */
  k: number;
}) {
  return (
    <g className={`aim-point${smoke ? " aim-smoke" : ""}`}>
      {radius != null && <circle cx={at.x} cy={at.y} r={radius} className="aim-footprint" />}
      <g transform={scaledAbout(at, k)}>
        <circle cx={at.x} cy={at.y} r={18} />
        <line x1={at.x - 26} y1={at.y} x2={at.x + 26} y2={at.y} />
        <line x1={at.x} y1={at.y - 26} x2={at.x} y2={at.y + 26} />
        <text x={at.x + 30} y={at.y - 8}>
          {smoke ? "עשן" : ""} תור {turn}
        </text>
      </g>
    </g>
  );
}

interface TokenProps {
  unit: Unit;
  viewingSide: Side;
  selected: boolean;
  phase: ActivationPhase | "planning" | "other";
  awaitingOrders: boolean;
  /** Its text would be drawn over another's (`labelledForces`): drawn without its name and strength, which its tooltip gives. */
  bare: boolean;
  /** A last-known mark rather than a sighting — drawn faded, with a query ring. */
  stale: boolean;
  /** Why the selected force may not take this enemy on in the combat phase (`MapViewProps.untargetable`); undefined when it may. */
  untargetableWhy: string | undefined;
  onSelectUnit: (id: string) => void;
  onFireAt: (id: string) => void;
  /** The symbols' scale (`symbolScale`): the symbol and its rings keep their size on screen. */
  k: number;
}

function Token({
  unit,
  viewingSide,
  selected,
  phase,
  awaitingOrders,
  bare,
  stale,
  untargetableWhy,
  onSelectUnit,
  onFireAt,
  k,
}: TokenProps) {
  // A stale mark is drawn with a broken frame: the enemy may no longer be there (rules decision 57).
  const sym = renderUnitSymbol(unit, 30, stale, bare);
  const targetable = untargetableWhy === undefined;
  const friendly = unit.side === viewingSide;

  function handleClick(e: React.MouseEvent) {
    e.stopPropagation();
    if (friendly) {
      onSelectUnit(unit.id);
    } else if (phase === "combat") {
      onFireAt(unit.id);
    }
  }

  const cls = [
    "token",
    friendly ? "token-friendly" : "token-enemy",
    selected ? "token-selected" : "",
    unit.neutralized ? "token-neutralised" : "",
    awaitingOrders ? "token-no-orders" : "",
    stale ? "token-stale" : "",
    !friendly && phase === "combat" && targetable ? "token-targetable" : "",
    !friendly && phase === "combat" && !targetable ? "token-untargetable" : "",
  ].join(" ");

  // APP-6 headquarters staff: a vertical stave from the lower-left of the
  // frame; the unit's true location is the foot of the staff.
  const isHq = unit.kind === "command";
  const left = unit.position.x - sym.width / 2;
  const bottom = unit.position.y + sym.height / 2;

  return (
    <g className={cls} onClick={handleClick} transform={scaledAbout(unit.position, k)}>
      <title>{!friendly && phase === "combat" && !targetable ? `${symbolCaption(unit)}\n${untargetableWhy}` : symbolCaption(unit)}</title>
      {selected && (
        <circle cx={unit.position.x} cy={unit.position.y} r={22} className="selection-ring" />
      )}
      {/* A contact last seen on an earlier turn: it may no longer be there. */}
      {stale && (
        <circle cx={unit.position.x} cy={unit.position.y} r={20} className="stale-ring" />
      )}
      {/* Awaiting orders from the חפ"ק — cannot manoeuvre this turn. */}
      {awaitingOrders && (
        <circle cx={unit.position.x} cy={unit.position.y} r={26} className="no-orders-ring" />
      )}
      {isHq && (
        <line x1={left} y1={bottom} x2={left} y2={bottom + 16} className="hq-staff" />
      )}
      <image
        href={sym.dataUrl}
        x={unit.position.x - sym.anchor.x}
        y={unit.position.y - sym.anchor.y}
        width={sym.width}
        height={sym.height}
      />
    </g>
  );
}
