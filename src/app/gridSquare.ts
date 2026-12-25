import type { Point } from "../engine/index.js";

/**
 * The map's grid squares, the way a place is named on it (the UX pass,
 * 2026-12-25): a point is given by the square it lies in, as a grid
 * reference is read off a printed map, where `(829, 846)` could be found on
 * no map the player was shown. Columns are lettered from the west (the
 * map's left), rows numbered from the north (its top), every 100 m, the
 * grid the battle map draws and now labels.
 */
export const GRID_M = 100;

/** The letters a column is named by, west to east; past them, two letters (כא, כב, …). */
const LETTERS = "אבגדהוזחטיכלמנסעפצקרשת";

/** The name of the column `i` (from 0): א, ב, …, ת, then אא, אב, … */
export function columnName(i: number): string {
  const n = LETTERS.length;
  return i < n ? LETTERS[i]! : `${LETTERS[Math.floor(i / n) - 1] ?? "?"}${LETTERS[i % n]!}`;
}

/**
 * The square's index along one side. A square holds its far edge, not its
 * near one, so a point on the map's last line (a force standing on the
 * east edge) is in the last square drawn, not one past it.
 */
const index = (v: number) => Math.max(0, Math.ceil(v / GRID_M) - 1);

/** The square a point is in, its column then its row: "ח5". */
export const gridSquare = (p: Point): string => `${columnName(index(p.x))}${index(p.y) + 1}`;

/** "ריבוע ח5". */
export const squareHe = (p: Point): string => `ריבוע ${gridSquare(p)}`;
