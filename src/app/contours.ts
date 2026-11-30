import type { Heightfield } from "../engine/index.js";

/**
 * Contour lines of the ground, as the map draws them and as the battle chart
 * snaps a drawn line to them (decision 134): one computation, so a line
 * snapped to a contour lies on the contour the player sees.
 */

/** Metres between contour lines, and between the heavier index contours. */
export const CONTOUR_M = 10;
export const INDEX_CONTOUR_M = 50;

/** Contour segments, each four numbers in a row: x1, y1, x2, y2. */
export interface Contours {
  minor: number[];
  index: number[];
}

/** Contour segments by marching squares over the heightfield's own grid, the index contours apart. */
export function contourSegments(hf: Heightfield): Contours {
  const ox = hf.origin?.x ?? 0;
  const oy = hf.origin?.y ?? 0;
  const s = hf.spacing;
  const at = (r: number, c: number) => hf.heights[r * hf.columns + c] ?? 0;
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of hf.heights) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  const minor: number[] = [];
  const index: number[] = [];
  const first = Math.ceil(lo / CONTOUR_M) * CONTOUR_M;
  for (let level = first; level <= hi; level += CONTOUR_M) {
    const out = level % INDEX_CONTOUR_M === 0 ? index : minor;
    for (let r = 0; r < hf.rows - 1; r++) {
      for (let c = 0; c < hf.columns - 1; c++) {
        const z00 = at(r, c);
        const z10 = at(r, c + 1);
        const z11 = at(r + 1, c + 1);
        const z01 = at(r + 1, c);
        const idx = (z00 >= level ? 1 : 0) | (z10 >= level ? 2 : 0) | (z11 >= level ? 4 : 0) | (z01 >= level ? 8 : 0);
        if (idx === 0 || idx === 15) continue;
        const frac = (a: number, b: number) => (level - a) / (b - a);
        const top = (): [number, number] => [ox + (c + frac(z00, z10)) * s, oy + r * s];
        const right = (): [number, number] => [ox + (c + 1) * s, oy + (r + frac(z10, z11)) * s];
        const bottom = (): [number, number] => [ox + (c + frac(z01, z11)) * s, oy + (r + 1) * s];
        const left = (): [number, number] => [ox + c * s, oy + (r + frac(z00, z01)) * s];
        const seg = (a: () => [number, number], b: () => [number, number]) => out.push(...a(), ...b());
        switch (idx) {
          case 1: case 14: seg(left, top); break;
          case 2: case 13: seg(top, right); break;
          case 3: case 12: seg(left, right); break;
          case 4: case 11: seg(right, bottom); break;
          case 5: seg(left, top); seg(right, bottom); break;
          case 6: case 9: seg(top, bottom); break;
          case 7: case 8: seg(left, bottom); break;
          case 10: seg(top, right); seg(bottom, left); break;
        }
      }
    }
  }
  return { minor, index };
}

/** Segments as one SVG path. */
export function segmentsPath(segments: readonly number[]): string {
  const out: string[] = [];
  for (let i = 0; i + 3 < segments.length; i += 4) out.push(`M${segments[i]} ${segments[i + 1]}L${segments[i + 2]} ${segments[i + 3]}`);
  return out.join("");
}
