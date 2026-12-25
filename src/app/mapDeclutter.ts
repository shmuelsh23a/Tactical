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
const labelBox = (p: Point): Box => ({ x0: p.x - LABEL_LEFT, x1: p.x + LABEL_RIGHT, y0: p.y - LABEL_HALF_HEIGHT, y1: p.y + LABEL_HALF_HEIGHT });
const frameBox = (p: Point): Box => ({ x0: p.x - FRAME_HALF, x1: p.x + FRAME_HALF, y0: p.y - FRAME_HALF, y1: p.y + FRAME_HALF });

/**
 * The forces whose text is drawn: taken in `forces`' order (the caller puts
 * first the one it most wants read), each kept unless its text would cross a
 * text already kept, or the frame of any other force — or its own frame be
 * covered by a text already kept. The rest are drawn bare, their name and
 * strength in the tooltip. `always`, the selected force, keeps its text
 * whatever it crosses: the map draws it over the rest.
 */
export function labelledForces(forces: readonly { id: string; position: Point }[], always?: string): Set<string> {
  const kept: Box[] = [];
  const out = new Set<string>();
  forces.forEach((f, i) => {
    const text = labelBox(f.position);
    const frame = frameBox(f.position);
    const clear =
      f.id === always ||
      (kept.every((k) => !meets(k, text) && !meets(k, frame)) && forces.every((o, j) => j === i || !meets(text, frameBox(o.position))));
    if (!clear) return;
    kept.push(text);
    out.add(f.id);
  });
  return out;
}
