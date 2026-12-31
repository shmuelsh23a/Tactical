import { memo, useMemo } from "react";
import {
  groundHeight,
  type MapLine,
  TRENCH,
  type MapObject,
  type Terrain,
  type Trench,
} from "../../engine/index.js";
import { contourSegments, segmentsPath } from "../contours.js";

/**
 * The ground as the map draws it (rules decision 15): a shaded relief with a
 * height tint underneath, contour lines on top, and the objects standing on it.
 * Everything here is a picture of engine data — the heightfield and the
 * objects — and nothing the player sees is computed anywhere else.
 */

/** Metres between pixels of the shaded relief. */
const SHADE_STEP_M = 5;
/**
 * Hillshade with a hypsometric tint, lit from the north-west, as a data URL
 * for an SVG `<image>`. One pixel per {@link SHADE_STEP_M}; the browser
 * smooths it up to the map's scale.
 */
function reliefImage(terrain: Terrain, width: number, height: number): string | null {
  if (!terrain.heightfield || typeof document === "undefined") return null;
  const w = Math.ceil(width / SHADE_STEP_M) + 1;
  const h = Math.ceil(height / SHADE_STEP_M) + 1;
  const z = new Float32Array(w * h);
  let lo = Infinity;
  let hi = -Infinity;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const v = groundHeight(terrain, { x: c * SHADE_STEP_M, y: r * SHADE_STEP_M });
      z[r * w + c] = v;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(w, h);
  // Light from the north-west, 45° up — the cartographic convention, which is
  // what makes a hill read as a hill rather than a hollow.
  const light = { x: -0.5, y: -0.5, z: Math.SQRT1_2 };
  const span = Math.max(1, hi - lo);
  const at = (r: number, c: number) => z[Math.min(h - 1, Math.max(0, r)) * w + Math.min(w - 1, Math.max(0, c))]!;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const dzdx = (at(r, c + 1) - at(r, c - 1)) / (2 * SHADE_STEP_M);
      const dzdy = (at(r + 1, c) - at(r - 1, c)) / (2 * SHADE_STEP_M);
      const len = Math.hypot(dzdx, dzdy, 1);
      const shade = Math.max(0, (-dzdx * light.x - dzdy * light.y + light.z) / len);
      const t = (at(r, c) - lo) / span;
      // Low ground dark olive, high ground a paler, drier tan-green.
      const base = [18 + 80 * t, 54 + 52 * t, 34 + 24 * t];
      const k = 0.45 + 0.75 * shade;
      const i = (r * w + c) * 4;
      img.data[i] = Math.min(255, base[0]! * k);
      img.data[i + 1] = Math.min(255, base[1]! * k);
      img.data[i + 2] = Math.min(255, base[2]! * k);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

export function Relief({
  terrain,
  width,
  height,
}: {
  terrain: Terrain;
  width: number;
  height: number;
}) {
  const hf = terrain.heightfield;
  // The shading reads the heightfield alone: a building damaged or brought
  // down (rules decision 76) gives a new terrain, not new ground to shade.
  const image = useMemo(() => (hf ? reliefImage({ heightfield: hf, objects: [] }, width, height) : null), [hf, width, height]);
  const contours = useMemo(() => {
    if (!hf) return null;
    const c = contourSegments(hf);
    return { minor: segmentsPath(c.minor), index: segmentsPath(c.index) };
  }, [hf]);
  if (!hf) return null;
  return (
    <g className="relief">
      {image && (
        <image
          href={image}
          x={0}
          y={0}
          width={(Math.ceil(width / SHADE_STEP_M) + 1) * SHADE_STEP_M}
          height={(Math.ceil(height / SHADE_STEP_M) + 1) * SHADE_STEP_M}
          preserveAspectRatio="none"
        />
      )}
      {contours && (
        <>
          <path className="contour" d={contours.minor} />
          <path className="contour contour-index" d={contours.index} />
        </>
      )}
    </g>
  );
}

/**
 * The roads, tracks and paths: a cased line each, its width from the data.
 * Decoration only — the engine carries them and reads none of them.
 */
export const Roads = memo(function Roads({ roads }: { roads: readonly MapLine[] }) {
  return (
    <g className="roads">
      {roads.map((r) => {
        const points = r.points.map((p) => `${p.x},${p.y}`).join(" ");
        const cased = r.kind === "motorway" || r.kind === "street";
        return (
          <g key={r.id} className={`road road-${r.kind}`}>
            {cased && <polyline className="road-casing" points={points} strokeWidth={r.width + 1} />}
            <polyline className="road-fill" points={points} strokeWidth={r.width} />
          </g>
        );
      })}
    </g>
  );
});

/**
 * The trenches (decision 137, question 14): each leg a dark cut in the
 * ground, its width from the data, with the spoil of its parapet either
 * side. On both sides' maps, as the ground is (⚠️ ours: who is in it is
 * what the fog hides, not the trench).
 */
export const Trenches = memo(function Trenches({ trenches }: { trenches: readonly Trench[] }) {
  return (
    <g className="trenches">
      {trenches.flatMap((t) =>
        t.legs.map((leg, k) => {
          const points = leg.points.map((p) => `${p.x},${p.y}`).join(" ");
          const width = leg.widthM ?? TRENCH.widthM;
          return (
            <g key={`${t.id}/${k}`} className="trench">
              <title>תעלה</title>
              <polyline className="trench-parapet" points={points} strokeWidth={width + 1.6} />
              <polyline className="trench-cut" points={points} strokeWidth={width} />
            </g>
          );
        }),
      )}
    </g>
  );
});

/**
 * The objects on the ground: buildings and walls as their footprints, trees as
 * crowns. Memoised on the object list, which the game replaces only when HE
 * damages a building or brings one down (rules decision 76), so a town of a
 * few hundred houses is not re-strung on every token re-render.
 */
export const TerrainObjects = memo(function TerrainObjects({
  objects,
}: {
  objects: readonly MapObject[];
}) {
  return (
    <g className="terrain-objects">
      {objects.map((o) =>
        o.footprint.shape === "circle" ? (
          <circle
            key={o.id}
            className={`object object-${o.kind}${o.bunker ? " object-bunker" : ""}${o.damaged ? " object-damaged" : ""}`}
            cx={o.footprint.center.x}
            cy={o.footprint.center.y}
            r={o.footprint.radius}
          />
        ) : (
          <polygon
            key={o.id}
            className={`object object-${o.kind}${o.bunker ? " object-bunker" : ""}${o.damaged ? " object-damaged" : ""}`}
            points={o.footprint.points.map((p) => `${p.x},${p.y}`).join(" ")}
          />
        ),
      )}
    </g>
  );
});
