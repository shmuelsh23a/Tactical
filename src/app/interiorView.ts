import type { FightTape, FloorPlan, FrameMan, Side } from "../engine/index.js";

/**
 * The fight inside a building as one side may see it, a second at a time
 * (the fight inside's tab, 2026-12-31). The house's plan is drawn whole for
 * both sides, as the game's top-down screen of closed terrain does (decision
 * 96: "in a manner similar to 'Door Kickers 2'"). ⚠️ Ours: what of the enemy
 * is drawn — a man while one of the reader's men has him in sight, and one
 * put down where he fell once he has been seen. The reader's own men are
 * drawn always. Rooms cleared are drawn for both, as the log already gives
 * both sides their count (`interiorReportHe`).
 */

/** A man as the tab draws him. */
export interface ShownFighter {
  id: string;
  side: Side;
  storey: number;
  /** His cell's column and row on the house's grid. */
  col: number;
  row: number;
  state: "fit" | "wounded" | "down" | "gone";
  /** The reader's own; the enemy otherwise. */
  own: boolean;
  /** On the roof or a flight of stairs, between storeys: drawn faint. */
  waiting: boolean;
  atWindow: boolean;
  broken: boolean;
}

/** A shot as the tab draws it: a line from the firer to his man, on one storey. */
export interface ShownShot {
  storey: number;
  from: { col: number; row: number };
  to: { col: number; row: number };
  hit: boolean;
  /** The firer's side. */
  side: Side;
}

export interface ShownSecond {
  second: number;
  men: ShownFighter[];
  shots: ShownShot[];
  /** Rooms a grenade burst in this second, per storey, where the thrower is the reader's or in sight. */
  bursts: { storey: number; room: number }[];
  cleared: number[][];
}

function stateOf(m: FrameMan): ShownFighter["state"] {
  if (m.withdrew || m.yielded) return "gone";
  if (m.out) return "down";
  return m.wound ? "wounded" : "fit";
}

/**
 * Every second of a tape as `reader` sees it; `null` reads the whole fight
 * (the umpire's view). A man seen once and then put down is drawn where he
 * fell from then on: the reader saw him fall, or finds him.
 */
export function shownSeconds(tape: Pick<FightTape, "plan" | "frames">, reader: Side | null): ShownSecond[] {
  const w = tape.plan.width;
  const seenEver = new Set<string>();
  const out: ShownSecond[] = [];
  for (const f of tape.frames) {
    const seenNow = new Set(reader ? f.seen[reader] : f.men.map((m) => m.id));
    for (const id of seenNow) seenEver.add(id);
    const at = new Map<string, FrameMan>(f.men.map((m) => [m.id, m]));
    const drawn = (m: FrameMan) =>
      reader === null || m.side === reader || seenNow.has(m.id) || (seenEver.has(m.id) && m.out && !m.withdrew && !m.yielded);
    const men: ShownFighter[] = f.men
      .filter((m) => m.cell >= 0 && !(m.withdrew && m.side !== reader && reader !== null) && drawn(m))
      .map((m) => ({
        id: m.id,
        side: m.side,
        storey: m.storey,
        col: m.cell % w,
        row: Math.floor(m.cell / w),
        state: stateOf(m),
        own: reader === null ? true : m.side === reader,
        waiting: Boolean(m.waiting),
        atWindow: Boolean(m.atWindow),
        broken: Boolean(m.broken),
      }));
    const shown = new Set(men.map((m) => m.id));
    const cellOf = (id: string) => {
      const m = at.get(id)!;
      return { col: m.cell % w, row: Math.floor(m.cell / w) };
    };
    const shots: ShownShot[] = f.shots
      .filter((s) => at.has(s.from) && at.has(s.at) && shown.has(s.from) && shown.has(s.at) && at.get(s.from)!.cell >= 0 && at.get(s.at)!.cell >= 0)
      .map((s) => ({ storey: at.get(s.from)!.storey, from: cellOf(s.from), to: cellOf(s.at), hit: s.hit, side: at.get(s.from)!.side }));
    const bursts = f.grenades.filter((g) => reader === null || at.get(g.by)?.side === reader || seenNow.has(g.by)).map((g) => ({ storey: g.storey, room: g.room }));
    out.push({ second: f.second, men, shots, bursts, cleared: f.cleared });
  }
  return out;
}

/** The storey's name, as the order's card says it (`describeInteriorPlan`). */
export const storeyHe = (k: number) => (k === 0 ? "קומת הקרקע" : `קומה ${k}`);

/**
 * Which way the map's north lies on the house's grid, as a unit vector in
 * grid columns and rows: the grid is laid along the house's longest wall
 * (`FloorPlan.axis`), so the tab draws a north arrow.
 */
export function northOnGrid(plan: Pick<FloorPlan, "axis">): { col: number; row: number } {
  // A grid point (x, y) is on the map at origin + x·axis + y·(−axis.y, axis.x); the map's north is −y.
  const { x: ax, y: ay } = plan.axis;
  return { col: -ay, row: -ax };
}
