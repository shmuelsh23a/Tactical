import React, { useMemo, useRef } from "react";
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
  Unit,
} from "../../engine/index.js";
import { ADJUSTMENT_RADIUS_M, CE_PER_SIGMA, MOVEMENT_PROFILES, reachFan, watchingAsPost } from "../../engine/index.js";
import type { ActivationPhase } from "../hotseat.js";
import { renderUnitSymbol, symbolCaption } from "../symbols.js";
import { labelledForces, registeredByPoint } from "../mapDeclutter.js";
import { weaponName } from "../debriefText.js";
import { Relief, Roads, TerrainObjects } from "./Relief.js";
import { MeasureGraphic } from "./ChartGraphics.js";
import type { ChartMeasure } from "../chart.js";

/** The map's size on screen the chart's symbols are sized for, in pixels (the battle map does not zoom). */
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

  const selected = units.find((u) => u.id === selectedId) ?? null;
  // Which forces keep their name and strength beside the symbol (`labelledForces`): the selected one first, then the
  // headquarters, the rest from the right — a name runs to the left. Worked out on every render, not memoised: the
  // engine moves a force in place, so `units` can be the same array with new positions.
  const rank = (u: Unit) => (u.id === selectedId ? 0 : u.kind === "command" ? 1 : 2);
  const labelled = labelledForces([...units].sort((a, b) => rank(a) - rank(b) || b.position.x - a.position.x), selectedId ?? undefined);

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
  for (let x = 0; x <= width; x += 100) {
    gridLines.push(<line key={`vx${x}`} x1={x} y1={0} x2={x} y2={height} className="grid" />);
  }
  for (let y = 0; y <= height; y += 100) {
    gridLines.push(<line key={`hy${y}`} x1={0} y1={y} x2={width} y2={y} className="grid" />);
  }

  return (
    <svg
      ref={svgRef}
      className="map"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      onClick={handleBackgroundClick}
    >
      <rect x={0} y={0} width={width} height={height} className="map-bg" />
      {/* The ground itself (rules decision 15): shaded relief and contours
          under the grid, the buildings, walls and trees over it. None of it
          takes a click — a move lands on the ground the token is dropped on. */}
      <Relief terrain={props.terrain} width={width} height={height} />
      <g>{gridLines}</g>
      {props.terrain.roads && <Roads roads={props.terrain.roads} />}
      <TerrainObjects objects={props.terrain.objects} />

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
              <circle cx={o.to.x} cy={o.to.y} r={8} />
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
          <line x1={at.x - 14} y1={at.y - 14} x2={at.x + 14} y2={at.y + 14} />
          <line x1={at.x - 14} y1={at.y + 14} x2={at.x + 14} y2={at.y - 14} />
          {members.map((m, row) => (
            <text key={m.number} x={at.x + 18} y={at.y - 10 - (members.length - 1 - row) * 17}>
              {weaponName(m.target.weapon)} {m.number}
            </text>
          ))}
        </g>
      ))}
      {/* The chart under the forces: its lines never take a click. */}
      <g className="chart-on-map">
        {(props.chart ?? []).map((m) => (
          <MeasureGraphic key={m.id} m={m} z={Math.max(width, height) / CHART_SCREEN_PX} refused={!!props.chartIgnored?.has(m.id)} {...(props.chartToward ? { toward: props.chartToward } : {})} />
        ))}
      </g>
      {(props.alternatePositions ?? []).map((p) => {
        const owner = units.find((u) => u.id === p.forUnitId);
        return (
          <g key={`alt-${p.forUnitId}`} className="alternate">
            {owner && <line x1={owner.position.x} y1={owner.position.y} x2={p.at.x} y2={p.at.y} />}
            <rect x={p.at.x - 12} y={p.at.y - 12} width={24} height={24} />
            <text x={p.at.x + 16} y={p.at.y + 4}>חלופית</text>
          </g>
        );
      })}
      {(props.caches ?? []).map((c) => (
        <g key={`cache-${c.id}`} className="cache">
          <polygon points={`${c.position.x},${c.position.y - 11} ${c.position.x + 11},${c.position.y} ${c.position.x},${c.position.y + 11} ${c.position.x - 11},${c.position.y}`} />
          {/* Under the diamond, centred: a cache often lies at a headquarters, whose name runs to the left at its height. */}
          <text x={c.position.x} y={c.position.y + 28} textAnchor="middle">תחמושת</text>
        </g>
      ))}
      {units
        .filter((u) => u.side === viewingSide && watchingAsPost(u) && !u.neutralized)
        .map((u) => (
          <g key={`op-${u.id}`} className="observation-post">
            <circle cx={u.position.x} cy={u.position.y} r={34} />
            <text x={u.position.x - 34} y={u.position.y - 38}>תצפית</text>
          </g>
        ))}

      {props.pendingFire.map((m) => (
        <AimPoint key={m.id} at={m.target} turn={m.resolvesOnTurn} />
      ))}
      {props.pendingSmoke.map((m) => (
        <AimPoint key={m.id} at={m.target} turn={m.resolvesOnTurn} radius={m.radius} smoke />
      ))}

      {/* Known charges: an anti-personnel one as a disc, anti-tank as a wedge. */}
      {props.mines.map((m) => (
        <g key={m.id} className={`mine mine-${m.type === "antiTank" ? "at" : "ap"}`}>
          {m.type === "antiTank" ? (
            <polygon
              points={`${m.position.x},${m.position.y - 9} ${m.position.x - 9},${m.position.y + 7} ${m.position.x + 9},${m.position.y + 7}`}
            />
          ) : (
            <circle cx={m.position.x} cy={m.position.y} r={7} />
          )}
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
        />
      ))}

      {/* Smoke obscures what is under it, so it is drawn last — but it never
          swallows a click (pointer-events: none), so tokens stay selectable. */}
      {props.smoke.map((s) => (
        <circle key={s.id} cx={s.center.x} cy={s.center.y} r={s.radius} className="smoke" />
      ))}
    </svg>
  );
}

/** A marked aim point awaiting impact, with the turn it lands. */
function AimPoint({
  at,
  turn,
  radius,
  smoke = false,
}: {
  at: { x: number; y: number };
  turn: number;
  radius?: number;
  smoke?: boolean;
}) {
  return (
    <g className={`aim-point${smoke ? " aim-smoke" : ""}`}>
      {radius != null && <circle cx={at.x} cy={at.y} r={radius} className="aim-footprint" />}
      <circle cx={at.x} cy={at.y} r={18} />
      <line x1={at.x - 26} y1={at.y} x2={at.x + 26} y2={at.y} />
      <line x1={at.x} y1={at.y - 26} x2={at.x} y2={at.y + 26} />
      <text x={at.x + 30} y={at.y - 8}>
        {smoke ? "עשן" : ""} תור {turn}
      </text>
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
    <g className={cls} onClick={handleClick}>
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
