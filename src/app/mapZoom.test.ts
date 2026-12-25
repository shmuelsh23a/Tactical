import { describe, expect, it } from "vitest";
import { MAX_MAP_ZOOM, heldView, pannedView, scaledAbout, symbolScale, wholeMap, zoomedView } from "./mapZoom.js";

/** The battle map's and the debrief's zoom (the UX pass, 2026-12-25). */
describe("the battle map's view", () => {
  const W = 1200;
  const H = 1000;

  it("zooms about the point under the pointer, which stays where it was on screen", () => {
    const v = zoomedView(wholeMap(W, H), { x: 300, y: 250 }, 1 / 2, W, H);
    expect(v).toEqual({ x: 150, y: 125, w: 600, h: 500 });
    // The point's place across the view is the same before and after: a quarter of the way.
    expect((300 - v.x) / v.w).toBeCloseTo(300 / W);
    expect((250 - v.y) / v.h).toBeCloseTo(250 / H);
  });

  it("never zooms out past the whole map, nor in past its limit, and keeps the map's shape", () => {
    expect(zoomedView(wholeMap(W, H), { x: 600, y: 500 }, 3, W, H)).toEqual(wholeMap(W, H));
    let v = wholeMap(W, H);
    for (let i = 0; i < 40; i++) v = zoomedView(v, { x: 600, y: 500 }, 1 / 1.5, W, H);
    expect(v.w).toBeCloseTo(W / MAX_MAP_ZOOM);
    expect(v.h / v.w).toBeCloseTo(H / W);
  });

  it("is never moved past an edge, by a zoom near one or by a drag", () => {
    const corner = zoomedView(wholeMap(W, H), { x: 1190, y: 5 }, 1 / 4, W, H);
    expect(corner.x + corner.w).toBeLessThanOrEqual(W);
    expect(corner.y).toBeGreaterThanOrEqual(0);
    const v = { x: 100, y: 100, w: 300, h: 250 };
    expect(pannedView(v, -500, 50, W, H)).toEqual({ x: 0, y: 150, w: 300, h: 250 });
    expect(pannedView(v, 5000, 5000, W, H)).toEqual({ x: 900, y: 750, w: 300, h: 250 });
    // The whole map does not move at all.
    expect(heldView({ ...wholeMap(W, H), x: 40 }, W, H)).toEqual(wholeMap(W, H));
  });

  it("scales a symbol with the view, so it keeps its size on screen, and leaves it alone on the whole map", () => {
    expect(symbolScale(wholeMap(W, H), W)).toBe(1);
    expect(symbolScale({ x: 0, y: 0, w: 300, h: 250 }, W)).toBe(0.25);
    expect(scaledAbout({ x: 10, y: 20 }, 1)).toBeUndefined();
    expect(scaledAbout({ x: 10, y: 20 }, 0.5)).toBe("translate(10 20) scale(0.5) translate(-10 -20)");
  });
});
