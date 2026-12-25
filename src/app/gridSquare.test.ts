import { describe, expect, it } from "vitest";
import { columnName, gridSquare, squareHe } from "./gridSquare.js";

/** A place in the log is the map's square (the UX pass, 2026-12-25), lettered west to east and numbered north to south. */
describe("the map's grid squares", () => {
  it("names a point by its 100 m square, the column's letter from the west and the row's number from the north", () => {
    expect(gridSquare({ x: 378, y: 441 })).toBe("ד5");
    expect(gridSquare({ x: 50, y: 50 })).toBe("א1");
    expect(squareHe({ x: 1150, y: 950 })).toBe("ריבוע ל10");
  });

  it("puts a point on a line in the square before it, so the map's far edge is in its last square, and the near edge in its first", () => {
    expect(gridSquare({ x: 900, y: 800 })).toBe("ט8"); // the corner of a 900 × 800 map
    expect(gridSquare({ x: 0, y: 0 })).toBe("א1");
    expect(gridSquare({ x: 100, y: 100 })).toBe("א1");
    expect(gridSquare({ x: 100.5, y: 0 })).toBe("ב1");
  });

  it("letters every column of the largest map, and past the alphabet's 22 letters gives two", () => {
    expect(columnName(0)).toBe("א");
    expect(columnName(11)).toBe("ל");
    expect(columnName(21)).toBe("ת");
    expect(columnName(22)).toBe("אא");
    expect(columnName(23)).toBe("אב");
    expect(new Set(Array.from({ length: 60 }, (_, i) => columnName(i))).size).toBe(60);
  });
});
