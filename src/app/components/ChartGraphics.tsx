import type { Point } from "../../engine/index.js";
import { DEFAULT_AXIS_WIDTH_M, centroid, dist, minPoints, shapeOf, type ChartMeasure } from "../chart.js";
import { SIDE_HE } from "../chartText.js";
import { against } from "../polyline.js";

/**
 * A control measure as doctrine draws it (FM 1-02.2's tactical graphics; the
 * author, 2026-11-30): a phase line named at both ends, a boundary broken by
 * its echelon mark, an axis of advance as an open arrow, an objective as a
 * named outline, the limit of advance and the probable line of deployment
 * dashed. Hebrew names stand where the graphic carries a designation
 * (decision 128: Hebrew now); the point symbols keep the graphic's own
 * abbreviation inside, which is part of the symbol.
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

/** An open arrowhead at `tip`, coming along `dir`. */
function arrowHead(tip: Point, dir: Point, size: number): string {
  const back = { x: tip.x - dir.x * size, y: tip.y - dir.y * size };
  const side = { x: -dir.y * size * 0.55, y: dir.x * size * 0.55 };
  return `M${back.x + side.x} ${back.y + side.y}L${tip.x} ${tip.y}L${back.x - side.x} ${back.y - side.y}`;
}

/** The dashed kinds: lines doctrine draws broken. */
const DASHED: readonly string[] = ["limitOfAdvance", "probableLineOfDeployment", "sectorOfFire"];
const DASHED_FSCM: readonly string[] = ["coordinatedFireLine"];

export function MeasureGraphic({
  m,
  z,
  selected = false,
  toward,
  blocked = false,
}: {
  m: ChartMeasure;
  z: number;
  selected?: boolean;
  /** Where a fire position's arrows point: the objective. */
  toward?: Point;
  /** Not carried out by the battle yet: drawn fainter. */
  blocked?: boolean;
}) {
  const shape = shapeOf(m);
  const pts = m.points;
  // Too few points to draw the shape: nothing is drawn, rather than a page that fails (a chart read from a file).
  if (pts.length < minPoints(shape)) return null;
  const stroke = 3 * z;
  const font = 15 * z;
  const dashed = m.kind === "fscm" ? DASHED_FSCM.includes(m.fscm ?? "") : DASHED.includes(m.kind);
  const dash = dashed ? `${14 * z} ${8 * z}` : undefined;
  const cls = `chart-measure chart-${m.kind}${selected ? " selected" : ""}${blocked ? " blocked" : ""}`;
  const label = (at: Point, text: string, key?: string) => (
    <text key={key} className="chart-label" x={at.x} y={at.y} fontSize={font} strokeWidth={4 * z} textAnchor="middle" dominantBaseline="middle">
      {text}
    </text>
  );

  if (shape === "point") {
    const p = pts[0]!;
    if (m.kind === "targetReferencePoint") {
      const r = 13 * z;
      return (
        <g className={cls} strokeWidth={stroke}>
          <path d={`M${p.x - r} ${p.y}L${p.x + r} ${p.y}M${p.x} ${p.y - r}L${p.x} ${p.y + r}`} />
          <circle cx={p.x} cy={p.y} r={5 * z} />
          {label({ x: p.x, y: p.y - r - font * 0.7 }, m.name)}
        </g>
      );
    }
    // The action-point graphic: a box brought to a point at the place itself.
    const w = 11 * z;
    const inner = m.kind === "checkpoint" ? "CKP" : "PD";
    return (
      <g className={cls} strokeWidth={stroke}>
        <path className="chart-fill" d={`M${p.x} ${p.y}L${p.x - w} ${p.y - 13 * z}L${p.x - w} ${p.y - 34 * z}L${p.x + w} ${p.y - 34 * z}L${p.x + w} ${p.y - 13 * z}Z`} />
        <text className="chart-inner" x={p.x} y={p.y - 23 * z} fontSize={8.5 * z} textAnchor="middle" dominantBaseline="middle">
          {inner}
        </text>
        {label({ x: p.x, y: p.y - 34 * z - font * 0.7 }, m.name)}
      </g>
    );
  }

  if (shape === "area") {
    const c = centroid(pts);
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
    return (
      <g className={cls} strokeWidth={stroke}>
        <path className={`chart-fill${m.kind === "fscm" && m.fscm === "noFireArea" ? " chart-hatched" : ""}`} d={path(pts, true)} strokeDasharray={dash} />
        {arrows.length > 0 && <path className="chart-arrow" d={arrows.join("")} />}
        {label(c, m.name)}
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
    // An open arrow as wide as the axis: its two sides, then the head from the last bend's shoulders to the tip.
    const half = (m.widthM ?? DEFAULT_AXIS_WIDTH_M) / 2;
    const head = Math.min(half * 1.8, dist(pts[pts.length - 2]!, last) * 0.8);
    const neck = { x: last.x - endDir.x * head, y: last.y - endDir.y * head };
    const body = [...pts.slice(0, -1), neck];
    const left = offsetLine(body, half);
    const right = offsetLine(body, -half);
    const n = { x: endDir.y, y: -endDir.x };
    const barb = (s: number): Point => ({ x: neck.x + n.x * half * 1.7 * s, y: neck.y + n.y * half * 1.7 * s });
    const d = `${path(left, false)}L${barb(1).x} ${barb(1).y}L${last.x} ${last.y}L${barb(-1).x} ${barb(-1).y}L${[...right].reverse().map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}`;
    return (
      <g className={cls} strokeWidth={stroke}>
        <path d={d} />
        {label(midway(pts), m.name)}
      </g>
    );
  }

  if (m.kind === "directionOfAttack") {
    return (
      <g className={cls} strokeWidth={stroke}>
        <path d={`${path(pts, false)}${arrowHead(last, endDir, 16 * z)}`} />
        {label(midway(pts), m.name)}
      </g>
    );
  }

  // A boundary's two sides, each named beside the line with the platoons given it (decision 134, step 2):
  // its left and its right as drawn, so the map itself says which side is whose, whichever way the line bends.
  const sides: React.ReactNode[] = [];
  if (m.kind === "boundary") {
    const mid = midway(pts);
    const n = against(pts, mid).normal;
    // Further out where the line runs up the map, so the words stand clear of it.
    const off = (28 + Math.abs(n.x) * 55) * z;
    for (const [side, s] of [["left", 1], ["right", -1]] as const) {
      const who = m[side] ?? [];
      sides.push(label({ x: mid.x + n.x * off * s, y: mid.y + n.y * off * s }, `${SIDE_HE[side]}${who.length ? `: ${who.join(", ")}` : ""}`, side));
    }
  }
  return (
    <g className={cls} strokeWidth={stroke}>
      <path d={path(pts, false)} strokeDasharray={dash} />
      {/* A boundary is broken by the echelon it lies between: three dots, platoons. */}
      {m.kind === "boundary" && (
        <text className="chart-label chart-echelon" {...midway(pts)} fontSize={font * 1.3} strokeWidth={9 * z} textAnchor="middle" dominantBaseline="middle">
          •••
        </text>
      )}
      {sides}
      {ends}
    </g>
  );
}
