import { useId } from "react";
import type { Point } from "../../engine/index.js";
import { axisWidthM, centroid, dist, minPoints, shapeOf, type ChartMeasure } from "../chart.js";
import { SIDE_HE } from "../chartText.js";
import { against } from "../polyline.js";
import { platoonNumber } from "../platoonName.js";

/**
 * A control measure as doctrine draws it (FM 1-02.2 (2025); the author,
 * 2026-11-30 and 2026-12-09): black (para 5-3), a line solid but for the
 * probable line of deployment (para 5-6, table 5-8), its function (field T1:
 * LD, PL, PLD, FCL, LOA, CFL…) on top at both ends and its name outside them
 * (para 5-23, figure 5-9); an area's function (field A: OBJ, ASLT, EA…) inside
 * above its name (figure 5-7); a point's inside its frame (CP, PD); a boundary
 * heavy, broken by its echelon mark, the units' designations either side
 * (para 5-14, table 5-3). The abbreviations are doctrine's own English, part
 * of the symbol; the names Hebrew (decision 128; the author, 2026-12-09).
 *
 * Sizes are in map metres times `z`, the chart's zoom, so a symbol reads the
 * same on screen however far the chart is zoomed.
 */

const path = (points: readonly Point[], closed: boolean) => `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}${closed ? "Z" : ""}`;
const unit = (a: Point, b: Point): Point => {
  const d = dist(a, b) || 1;
  return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
};

/** The point half-way along a line, by length. */
export function midway(points: readonly Point[]): Point {
  const total = points.slice(1).reduce((t, p, i) => t + dist(points[i]!, p), 0);
  let left = total / 2;
  for (let i = 0; i + 1 < points.length; i++) {
    const d = dist(points[i]!, points[i + 1]!);
    if (left <= d && d > 0) return { x: points[i]!.x + ((points[i + 1]!.x - points[i]!.x) * left) / d, y: points[i]!.y + ((points[i + 1]!.y - points[i]!.y) * left) / d };
    left -= d;
  }
  return points[points.length - 1]!;
}

/** A line set off to one side by `d` metres (a positive `d`: to its left as it runs). */
export function offsetLine(points: readonly Point[], d: number): Point[] {
  return points.map((p, i) => {
    const before = points[Math.max(0, i - 1)]!;
    const after = points[Math.min(points.length - 1, i + 1)]!;
    const u = unit(before, after);
    return { x: p.x + u.y * d, y: p.y - u.x * d };
  });
}

/**
 * A platoon's designation beside a boundary (FM 1-02.2 table 5-3, field T;
 * the author, 2026-12-09: short, as the game names it, the echelon mark on
 * the line saying what it is): "BLUE-2" is "2", and RED's "RED-A" is "1", as
 * every screen numbers it (the author, 2026-12-26).
 */
export function designation(platoon: string): string {
  return platoonNumber(platoon);
}

/**
 * The line in two, with `gap` metres taken out either side of the point
 * half-way along it: where a boundary is broken by its echelon mark (FM
 * 1-02.2 figure 5-6). A line too short for the gap is left whole.
 */
export function brokenAtMiddle(points: readonly Point[], gap: number): [Point[], Point[]] {
  const lengths = points.slice(1).map((p, i) => dist(points[i]!, p));
  const total = lengths.reduce((t, d) => t + d, 0);
  if (total <= 4 * gap) return [[...points], []];
  const at = (s: number): { i: number; p: Point } => {
    let left = s;
    for (let i = 0; i < lengths.length; i++) {
      const d = lengths[i]!;
      if (left <= d && d > 0) return { i, p: { x: points[i]!.x + ((points[i + 1]!.x - points[i]!.x) * left) / d, y: points[i]!.y + ((points[i + 1]!.y - points[i]!.y) * left) / d } };
      left -= d;
    }
    return { i: lengths.length - 1, p: points[points.length - 1]! };
  };
  const a = at(total / 2 - gap);
  const b = at(total / 2 + gap);
  return [
    [...points.slice(0, a.i + 1), a.p],
    [b.p, ...points.slice(b.i + 1)],
  ];
}

/** An open arrowhead at `tip`, coming along `dir`. */
function arrowHead(tip: Point, dir: Point, size: number): string {
  const back = { x: tip.x - dir.x * size, y: tip.y - dir.y * size };
  const side = { x: -dir.y * size * 0.55, y: dir.x * size * 0.55 };
  return `M${back.x + side.x} ${back.y + side.y}L${tip.x} ${tip.y}L${back.x - side.x} ${back.y - side.y}`;
}

/** A boundary's line weight against the others' 3, in screen pixels (the author, 2026-12-09: "black and thick"; FM 1-02.2 gives no weight). */
const BOUNDARY_STROKE = 5.5;

/**
 * The dashed kinds: the probable line of deployment, which FM 1-02.2 draws
 * dashed "in present and anticipated status" (table 5-8, p. 183); every other
 * line is solid when in force (para 5-6). The sector of fire and the
 * coordinated fire line keep their dashes: their drawings did not survive in
 * our copy of the manual (⚠️ ours).
 */
const DASHED: readonly string[] = ["probableLineOfDeployment", "sectorOfFire"];
const DASHED_FSCM: readonly string[] = ["coordinatedFireLine"];

/** A line's function, on top of it at both ends (FM 1-02.2 field T1, para 5-23); a trigger line is a phase line (ADRP 1-02). */
const LINE_FUNCTION: Partial<Record<string, string>> = {
  lineOfDeparture: "LD",
  phaseLine: "PL",
  triggerLine: "PL",
  probableLineOfDeployment: "PLD",
  finalCoordinationLine: "FCL",
  limitOfAdvance: "LOA",
  coordinatedFireLine: "CFL",
  fireSupportCoordinationLine: "FSCL",
  restrictiveFireLine: "RFL",
};
/**
 * An area's function, inside it above its name (FM 1-02.2 field A, figure
 * 5-7): OBJ, ASLT, EA and the fire support areas as the manual has them. The
 * support-by-fire and attack-by-fire positions are tasks there, with no
 * control measure of their own (table 6-1): SBF and ABF as ATP 3-21.10 writes
 * them (⚠️ ours). A battle position has no function field.
 */
const AREA_FUNCTION: Partial<Record<string, string>> = {
  objective: "OBJ",
  assaultPosition: "ASLT",
  engagementArea: "EA",
  supportByFirePosition: "SBF",
  attackByFirePosition: "ABF",
  noFireArea: "NFA",
  restrictiveFireArea: "RFA",
  freeFireArea: "FFA",
  killBox: "BKB",
};

export function MeasureGraphic({
  m,
  z,
  selected = false,
  toward,
  refused = false,
}: {
  m: ChartMeasure;
  z: number;
  selected?: boolean;
  /** Where a fire position's arrows point: the objective. */
  toward?: Point;
  /** The order would be refused for it (`chartRefusals`): drawn fainter, in the warning colour. */
  refused?: boolean;
}) {
  const shape = shapeOf(m);
  const pts = m.points;
  const hatchId = useId();
  // Too few points to draw the shape: nothing is drawn, rather than a page that fails (a chart read from a file).
  if (pts.length < minPoints(shape)) return null;
  const stroke = 3 * z;
  /**
   * A light casing under a black line, so it reads on the map's dark ground (the review: black on ground as dark as
   * RGB 8,24,15 all but vanishes). The line stays black, as doctrine and the author have it.
   */
  const casing = (d: string, width: number, key?: string) => <path key={key} className="chart-casing" d={d} strokeWidth={width + 2.5 * z} />;
  const font = 15 * z;
  const dashed = m.kind === "fscm" ? DASHED_FSCM.includes(m.fscm ?? "") : DASHED.includes(m.kind);
  const dash = dashed ? `${14 * z} ${8 * z}` : undefined;
  const cls = `chart-measure chart-${m.kind}${selected ? " selected" : ""}${refused ? " refused" : ""}`;
  const label = (at: Point, text: string, key?: string) => (
    <text key={key} className="chart-label" x={at.x} y={at.y} fontSize={font} strokeWidth={4 * z} textAnchor="middle" dominantBaseline="middle">
      {text}
    </text>
  );

  if (shape === "point") {
    const p = pts[0]!;
    if (m.kind === "targetReferencePoint") {
      const r = 13 * z;
      const cross = `M${p.x - r} ${p.y}L${p.x + r} ${p.y}M${p.x} ${p.y - r}L${p.x} ${p.y + r}`;
      return (
        <g className={cls} strokeWidth={stroke}>
          {casing(cross, stroke)}
          <circle className="chart-casing" cx={p.x} cy={p.y} r={5 * z} strokeWidth={stroke + 2.5 * z} />
          <path d={cross} />
          <circle cx={p.x} cy={p.y} r={5 * z} />
          {label({ x: p.x, y: p.y - r - font * 0.7 }, m.name)}
        </g>
      );
    }
    // The action-point graphic: a box brought to a point at the place itself.
    const w = 11 * z;
    // Field A of the point (FM 1-02.2 table 5-6): CP for a checkpoint, PD for a point of departure.
    const inner = m.kind === "checkpoint" ? "CP" : "PD";
    return (
      <g className={cls} strokeWidth={stroke}>
        {/* The frame filled white, so its black field A reads on the ground. */}
        <path className="chart-box" d={`M${p.x} ${p.y}L${p.x - w} ${p.y - 13 * z}L${p.x - w} ${p.y - 34 * z}L${p.x + w} ${p.y - 34 * z}L${p.x + w} ${p.y - 13 * z}Z`} />
        <text className="chart-inner" x={p.x} y={p.y - 23 * z} fontSize={8.5 * z} textAnchor="middle" dominantBaseline="middle">
          {inner}
        </text>
        {label({ x: p.x, y: p.y - 34 * z - font * 0.7 }, m.name)}
      </g>
    );
  }

  if (shape === "area") {
    const c = centroid(pts);
    const func = AREA_FUNCTION[m.kind === "fscm" ? (m.fscm ?? "") : m.kind];
    const fire = m.kind === "supportByFirePosition" || m.kind === "attackByFirePosition";
    const arrows: string[] = [];
    if (fire && toward && dist(c, toward) > 1) {
      const dir = unit(c, toward);
      const starts = m.kind === "supportByFirePosition" ? [-12 * z, 12 * z] : [0];
      for (const off of starts) {
        const from = { x: c.x - dir.y * off + dir.x * 18 * z, y: c.y + dir.x * off + dir.y * 18 * z };
        const tip = { x: from.x + dir.x * 60 * z, y: from.y + dir.y * 60 * z };
        arrows.push(`M${from.x} ${from.y}L${tip.x} ${tip.y}${arrowHead(tip, dir, 12 * z)}`);
      }
    }
    // A no-fire area hatched across, inside its outline.
    const hatched = m.kind === "fscm" && m.fscm === "noFireArea";
    let hatch = "";
    if (hatched) {
      const xs = pts.map((q) => q.x);
      const ys = pts.map((q) => q.y);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const step = 12 * z;
      for (let k = x0 - (y1 - y0); k <= x1; k += step) hatch += `M${k} ${y1}L${k + (y1 - y0)} ${y0}`;
    }
    const outline = path(pts, true);
    return (
      <g className={cls} strokeWidth={stroke}>
        {casing(outline, stroke)}
        <path className="chart-fill" d={outline} strokeDasharray={dash} />
        {hatched && (
          <>
            <clipPath id={hatchId}>
              <path d={outline} />
            </clipPath>
            <path className="chart-hatch" d={hatch} clipPath={`url(#${hatchId})`} strokeWidth={1.2 * z} />
          </>
        )}
        {arrows.length > 0 && casing(arrows.join(""), stroke, "arrow-casing")}
        {arrows.length > 0 && <path className="chart-arrow" d={arrows.join("")} />}
        {func ? (
          <>
            {label({ x: c.x, y: c.y - font * 0.6 }, func, "fn")}
            {label({ x: c.x, y: c.y + font * 0.6 }, m.name, "name")}
          </>
        ) : (
          label(c, m.name)
        )}
      </g>
    );
  }

  // Lines.
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  const out = 16 * z;
  const startDir = unit(pts[1]!, first);
  const endDir = unit(pts[pts.length - 2]!, last);
  const ends = [label({ x: first.x + startDir.x * out, y: first.y + startDir.y * out }, m.name, "a"), label({ x: last.x + endDir.x * out, y: last.y + endDir.y * out }, m.name, "b")];

  if (m.kind === "axisOfAdvance") {
    // An open arrow as wide as the axis: its two sides, then the head from the last bend's shoulders to the tip. The head stops
    // growing at 90 m long and 35 m out each side, so a wide axis shows its width nearly to the tip, where the forces have it.
    const half = axisWidthM(m) / 2;
    const head = Math.min(half * 1.8, 90, dist(pts[pts.length - 2]!, last) * 0.8);
    const neck = { x: last.x - endDir.x * head, y: last.y - endDir.y * head };
    const body = [...pts.slice(0, -1), neck];
    const left = offsetLine(body, half);
    const right = offsetLine(body, -half);
    const n = { x: endDir.y, y: -endDir.x };
    const shoulder = half + Math.min(half * 0.7, 35);
    const barb = (s: number): Point => ({ x: neck.x + n.x * shoulder * s, y: neck.y + n.y * shoulder * s });
    const d = `${path(left, false)}L${barb(1).x} ${barb(1).y}L${last.x} ${last.y}L${barb(-1).x} ${barb(-1).y}L${[...right].reverse().map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}`;
    return (
      <g className={cls} strokeWidth={stroke}>
        {casing(d, stroke)}
        <path d={d} />
        {label(midway(pts), m.name)}
      </g>
    );
  }

  if (m.kind === "directionOfAttack") {
    return (
      <g className={cls} strokeWidth={stroke}>
        {casing(`${path(pts, false)}${arrowHead(last, endDir, 16 * z)}`, stroke)}
        <path d={`${path(pts, false)}${arrowHead(last, endDir, 16 * z)}`} />
        {label(midway(pts), m.name)}
      </g>
    );
  }

  if (m.kind === "boundary") {
    // A boundary as FM 1-02.2 draws it (para 5-14, table 5-3, figure 5-6): a solid line, heavier than the others (the author,
    // 2026-12-09: black and thick), broken half-way by the echelon it lies between — three dots, platoons — and on each side
    // of the break the designation of the unit there (the author: short, "1" | "2"). The sides are its left and its right as
    // drawn (decision 134, step 2); while it is selected on the chart their names stand under, to match the side lists.
    const mid = midway(pts);
    const n = against(pts, mid).normal;
    // Further out where the line runs up the map, so the words stand clear of it.
    const off = (26 + Math.abs(n.x) * 14) * z;
    const sides: React.ReactNode[] = [];
    for (const [side, s] of [["left", 1], ["right", -1]] as const) {
      const at = { x: mid.x + n.x * off * s, y: mid.y + n.y * off * s };
      const who = (m[side] ?? []).map(designation).join(", ");
      // Left to right whatever the page's direction: "1, 3", not "3 ,1" (the review).
      if (who) sides.push(<text key={side} className="chart-label chart-designation" direction="ltr" x={at.x} y={at.y} fontSize={font * 1.25} strokeWidth={4 * z} textAnchor="middle" dominantBaseline="middle">{who}</text>);
      if (selected)
        sides.push(
          <text key={`${side}-name`} className="chart-label chart-side-name" x={at.x} y={at.y + font * 1.2} fontSize={font * 0.75} strokeWidth={3 * z} textAnchor="middle" dominantBaseline="middle">
            {SIDE_HE[side]}
          </text>,
        );
    }
    const [before, after] = brokenAtMiddle(pts, font * 1.2);
    return (
      <g className={cls} strokeWidth={BOUNDARY_STROKE * z}>
        {casing(path(before, false), BOUNDARY_STROKE * z, "ca")}
        {after.length > 1 && casing(path(after, false), BOUNDARY_STROKE * z, "cb")}
        <path d={path(before, false)} />
        {after.length > 1 && <path d={path(after, false)} />}
        <text className="chart-label chart-echelon" {...mid} fontSize={font * 1.3} strokeWidth={3 * z} textAnchor="middle" dominantBaseline="middle">
          •••
        </text>
        {sides}
      </g>
    );
  }
  // The function on top of the line at both ends, a little in from each (field T1): "on top" is the side of it nearer the top of the map.
  const func = LINE_FUNCTION[m.kind === "fscm" ? (m.fscm ?? "") : m.kind];
  const functions: React.ReactNode[] = [];
  if (func) {
    const inset = 34 * z;
    for (const [key, end, dir] of [["fa", first, startDir], ["fb", last, endDir]] as const) {
      const at = { x: end.x - dir.x * inset, y: end.y - dir.y * inset };
      const up = { x: dir.y, y: -dir.x };
      const s = up.y <= 0 ? 1 : -1;
      functions.push(label({ x: at.x + up.x * s * font * 0.85, y: at.y + up.y * s * font * 0.85 }, func, key));
    }
  }
  return (
    <g className={cls} strokeWidth={stroke}>
      {casing(path(pts, false), stroke)}
      <path d={path(pts, false)} strokeDasharray={dash} />
      {functions}
      {ends}
    </g>
  );
}
