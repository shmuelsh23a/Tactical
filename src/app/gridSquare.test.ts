import { describe, expect, it } from "vitest";
import { eastingLabel, gridSquare, northingLabel, squareHe } from "./gridSquare.js";

/**
 * A place in the log is the map's grid reference (the UX pass, 2026-12-25), read as TC 21-305-20 paras 7-8 to 7-12
 * read one: right to the easting, then up to the northing, the square named by the lines at its west and south.
 */
describe("the map's grid references", () => {
  it("names a point's 100 m square by its easting, then its northing, the northings rising northward", () => {
    expect(gridSquare({ x: 378, y: 441 })).toBe("0395");
    expect(squareHe({ x: 1150, y: 950 })).toBe("ריבוע 1190");
    // North is up: the square above another has the higher northing.
    expect(gridSquare({ x: 378, y: 341 })).toBe("0396");
  });

  it("puts a point on a line in the square east or north of it, and one on the map's top edge in the top row", () => {
    expect(gridSquare({ x: 100, y: 450 })).toBe("0195"); // on the easting line 01: the square east of it
    expect(gridSquare({ x: 350, y: 500 })).toBe("0395"); // on a northing line: the square north of it
    expect(gridSquare({ x: 0, y: 0 })).toBe("0099"); // the north-west corner
    expect(gridSquare({ x: 899, y: 800 })).toBe("0892"); // the south edge of a 900 × 800 map: its bottom row
  });

  it("numbers the map's lines as the references read them: the line at a square's west and south carries its figures", () => {
    expect(eastingLabel(3)).toBe("03");
    // The line 5 down from the top is the south edge of the square 0395.
    expect(northingLabel(5)).toBe("95");
    expect(northingLabel(0)).toBe("00");
    expect(gridSquare({ x: 350, y: 5 * 100 - 1 })).toBe(`03${northingLabel(5)}`);
  });
});
