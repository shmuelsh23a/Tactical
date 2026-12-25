import type { Point } from "../engine/index.js";

/**
 * The map's grid references, the way a place is named on it (the UX pass,
 * 2026-12-25), as TC 21-305-20 (2016) paras 7-8 to 7-12 reads one: the
 * square is named by the grid lines at its west and south edges, its
 * easting read right first, then its northing read up ("grid square 1181
 * … start from the left and read right until you come to 11 … then read
 * up to 81"). Four figures name a 100 m square here, the grid the battle
 * map draws and now numbers; `(829, 846)` could be found on no map the
 * player was shown.
 */
export const GRID_M = 100;

/**
 * Where the grid's northings count from: this far north of the map's top
 * edge's south, so they rise northward as a map's do although the map's
 * y runs south. Four figures repeat every 10 km, as a printed map's
 * short references do; a larger map is read the same way.
 */
const NORTHING_ORIGIN_M = 100_000;

const figures = (n: number) => String(((n % 100) + 100) % 100).padStart(2, "0");

/** The easting of the grid line `i` (from the map's west edge): "03". */
export const eastingLabel = (i: number): string => figures(i);

/** The northing of the grid line `j` lines down from the map's top edge: "00" for the top, falling southward. */
export const northingLabel = (j: number): string => figures(NORTHING_ORIGIN_M / GRID_M - j);

/**
 * The square a point is in: its easting then its northing, "0395". A point
 * on a line is in the square east or north of it, as on a printed map; on
 * the map's top edge it is in the top row, the square north of it being off
 * the map.
 */
export function gridSquare(p: Point): string {
  const e = Math.floor(Math.max(0, p.x) / GRID_M);
  const n = Math.min(NORTHING_ORIGIN_M / GRID_M - 1, Math.floor((NORTHING_ORIGIN_M - Math.max(0, p.y)) / GRID_M));
  return `${figures(e)}${figures(n)}`;
}

/** "ריבוע 0395". */
export const squareHe = (p: Point): string => `ריבוע ${gridSquare(p)}`;
