import type { Point } from "../engine/index.js";

/**
 * The part of the map on screen (the UX pass, 2026-12-25): the battle map and
 * the debrief's map zoom and pan as the chart's own tab does, so a squad
 * stacked in a house, or a company on its start line, can be told apart. In
 * map metres; the whole map is `{ 0, 0, width, height }`.
 */
export interface MapViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How far in the map zooms: a twelfth of its width across the screen, as the chart's tab. */
export const MAX_MAP_ZOOM = 12;
/** Each step of the wheel, and each press of a zoom button. */
export const WHEEL_STEP = 1.2;
export const BUTTON_STEP = 1.5;
/** Screen pixels a press travels before it is a drag of the map, not a click on it. */
export const PAN_PX = 6;

export const wholeMap = (width: number, height: number): MapViewBox => ({ x: 0, y: 0, w: width, h: height });

/** The view kept on the map: never past an edge. */
export function heldView(v: MapViewBox, width: number, height: number): MapViewBox {
  return { ...v, x: Math.max(0, Math.min(width - v.w, v.x)), y: Math.max(0, Math.min(height - v.h, v.y)) };
}

/**
 * The view zoomed by `factor` (below 1 in, above 1 out) about `at`, a point
 * of the map that stays under the pointer: never past the whole map, nor in
 * past {@link MAX_MAP_ZOOM}.
 */
export function zoomedView(v: MapViewBox, at: Point, factor: number, width: number, height: number): MapViewBox {
  const w = Math.min(width, Math.max(width / MAX_MAP_ZOOM, v.w * factor));
  const h = (w * height) / width;
  const fx = (at.x - v.x) / v.w;
  const fy = (at.y - v.y) / v.h;
  return heldView({ x: at.x - fx * w, y: at.y - fy * h, w, h }, width, height);
}

/** The view moved by `dx`, `dy` map metres, kept on the map. */
export function pannedView(v: MapViewBox, dx: number, dy: number, width: number, height: number): MapViewBox {
  return heldView({ ...v, x: v.x + dx, y: v.y + dy }, width, height);
}

/**
 * What a symbol drawn for the whole map is scaled by in this view, so that
 * it keeps its size on screen while the ground grows under it: a force's
 * symbol, its rings and name, a mark's cross and words. 1 on the whole map.
 */
export const symbolScale = (v: MapViewBox, width: number): number => Math.min(1, v.w / width);

/** The SVG transform that scales what is drawn at `at` by `k` about that point; none at 1. */
export const scaledAbout = (at: Point, k: number): string | undefined =>
  k === 1 ? undefined : `translate(${at.x} ${at.y}) scale(${k}) translate(${-at.x} ${-at.y})`;
