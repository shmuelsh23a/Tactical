import type { Point } from "../engine/index.js";

/**
 * Which forces' symbols keep their text on the map (the UX pass, 2026-12-25:
 * names were drawn over names on a start line, and over a squad stacked in a
 * house). At the map's symbol size (`renderUnitSymbol`, 30) a symbol's name
 * runs about 146 m to the left of the force and its strength about 25 m to
 * the right, on the line of its centre; its frame is about 48 m across.
 */
export const LABEL_LEFT = 146;
export const LABEL_RIGHT = 25;
/** Half the height of the line of text, with room to read it. */
export const LABEL_HALF_HEIGHT = 9;
/** Half the frame's width and height. */
export const FRAME_HALF = 22;

interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
const meets = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const labelBox = (p: Point, s: number): Box => ({ x0: p.x - LABEL_LEFT * s, x1: p.x + LABEL_RIGHT * s, y0: p.y - LABEL_HALF_HEIGHT * s, y1: p.y + LABEL_HALF_HEIGHT * s });
const frameBox = (p: Point, s: number): Box => ({ x0: p.x - FRAME_HALF * s, x1: p.x + FRAME_HALF * s, y0: p.y - FRAME_HALF * s, y1: p.y + FRAME_HALF * s });

/**
 * The forces whose text is drawn: taken in `forces`' order (the caller puts
 * first the one it most wants read), each kept unless its text would cross a
 * text already kept, or the frame of any other force — or its own frame be
 * covered by a text already kept. The rest are drawn bare, their name and
 * strength in the tooltip. `always`, the selected force, keeps its text
 * whatever it crosses: the map draws it over the rest. `scale`: the symbols'
 * scale in a zoomed view (`symbolScale`), their text that much smaller in
 * metres, so forces close together are told apart once zoomed in.
 */
export function labelledForces(forces: readonly { id: string; position: Point }[], always?: string, scale = 1): Set<string> {
  const kept: Box[] = [];
  const out = new Set<string>();
  forces.forEach((f, i) => {
    const text = labelBox(f.position, scale);
    const frame = frameBox(f.position, scale);
    const clear =
      f.id === always ||
      (kept.every((k) => !meets(k, text) && !meets(k, frame)) && forces.every((o, j) => j === i || !meets(text, frameBox(o.position, scale))));
    if (!clear) return;
    kept.push(text);
    out.add(f.id);
  });
  return out;
}

/** Registered targets within this many metres of each other are one mark on the map. */
export const SAME_POINT_M = 10;

/**
 * A side's registered targets gathered by the point they are on, each with
 * its number in the side's list (1-based, as the map has always numbered
 * them), so that two weapons registered on one point make one mark with both
 * named rather than two labels drawn over each other (the UX pass,
 * 2026-12-25: the 60s and the 81s on Tel Azeka's objective).
 */
export function registeredByPoint<T extends { at: Point }>(targets: readonly T[]): { at: Point; members: { target: T; number: number }[] }[] {
  const out: { at: Point; members: { target: T; number: number }[] }[] = [];
  targets.forEach((target, i) => {
    const group = out.find((g) => Math.hypot(g.at.x - target.at.x, g.at.y - target.at.y) <= SAME_POINT_M);
    if (group) group.members.push({ target, number: i + 1 });
    else out.push({ at: target.at, members: [{ target, number: i + 1 }] });
  });
  return out;
}
