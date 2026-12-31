import {
  CELL_KIND,
  type FloorPlan,
  type FrameMan,
  type InteriorEngagement,
  type InteriorFrame,
  type InteriorReport,
  type Point,
  type Side,
  type Unit,
} from "../engine/index.js";
import { squareHe } from "./gridSquare.js";

/**
 * The fight inside a building as a side may be shown it (urban design, step
 * 5; docs/urban-design.md, *Two modes, one resolver*): the engine resolves
 * it room by room and keeps each minute second by second (`InteriorFrame`);
 * this decides, for a reader, which fights get a tab and what of each it may
 * see. Ground truth stays in the engine; nothing here resolves anything.
 *
 * What a side knows of a house (the author, 2026-10-15): the defender all of
 * it, his own house; the attacker only what is reasonable to know from
 * outside (its outline, its doors and windows) and the rooms as his men are
 * in them, take them or see an enemy in them (⚠️ ours: a room is not yet
 * "seen into" through a doorway, only stood in).
 */

/** A tab beside the battle map: one building being fought in, by a force of the reader's. */
export interface InsideTab {
  buildingId: string;
  attackerSide: Side;
  /** The reader's own forces in it. */
  own: string[];
  /** The last minute played there, when the reader's side has one kept. */
  report?: InteriorReport;
  /** Over: the fight ended, its last minute still there to watch until the tab is closed. */
  ended: boolean;
}

/**
 * The tabs a reader gets: a fight going on that a force of its side is in,
 * and a fight just ended that one was in, until it is closed. A fight its
 * side is not in gets none: that a house is being fought over, and how, is
 * not its to see (decision 13).
 */
export function insideTabs(
  engagements: readonly InteriorEngagement[],
  reports: ReadonlyMap<string, InteriorReport>,
  reader: Side,
  closed: ReadonlySet<string>,
): InsideTab[] {
  const tabs: InsideTab[] = [];
  const mine = (attackerSide: Side, attackers: readonly string[], defenders: readonly string[]) =>
    attackerSide === reader ? [...attackers] : [...defenders];
  for (const e of engagements) {
    const own = mine(e.attackerSide, e.attackerUnits, e.defenderUnits);
    const report = reports.get(e.buildingId);
    if (own.length === 0 && !(report && mine(report.attackerSide, report.attackerUnits, report.defenderUnits).length)) continue;
    tabs.push({ buildingId: e.buildingId, attackerSide: e.attackerSide, own, ...(report ? { report } : {}), ended: false });
  }
  for (const [buildingId, report] of reports) {
    if (!report.outcome || closed.has(closedKey(reader, buildingId)) || tabs.some((t) => t.buildingId === buildingId)) continue;
    const own = mine(report.attackerSide, report.attackerUnits, report.defenderUnits);
    // In it as its last minute began, though put out or gone by its end; not a side whose men had left before it
    // (a man stays in the fight's roll for good, so the first frame's roll alone would say yes to a side long gone).
    const wasIn = own.length > 0 || (report.frames?.[0]?.men ?? []).some((m) => m.side === reader && m.state === "in");
    if (wasIn) tabs.push({ buildingId, attackerSide: report.attackerSide, own, report, ended: true });
  }
  return tabs;
}

/** An ended fight's tab, closed by one side: the other side's stays (hotseat). Cleared when a new fight begins there. */
export const closedKey = (reader: Side, buildingId: string): string => `${reader}:${buildingId}`;

/** A room, named for the set of known rooms: `storey:room`. */
export const roomKey = (storey: number, room: number): string => `${storey}:${room}`;

/** A cell of no room (a doorway, a stair's foot), known because a man was seen standing in it: `storey:c:cell`. */
export const cellKey = (storey: number, cell: number): string => `${storey}:c${cell}`;

/**
 * The rooms `reader` knows after `frames` (added to `known`): every room to
 * the defender; to the attacker the rooms its men stand in, have taken, or
 * see an enemy in. Returns a new set.
 */
export function knownRooms(plan: FloorPlan, frames: readonly InteriorFrame[], reader: Side, attackerSide: Side, known: ReadonlySet<string> = new Set()): Set<string> {
  const out = new Set(known);
  if (reader !== attackerSide) {
    plan.storeys.forEach((s, k) => s.rooms.forEach((r) => out.add(roomKey(k, r.id))));
    return out;
  }
  // A room no man can reach counts as cleared from the start (`Storey.cutOff`): taken by nobody, so known to nobody outside.
  const cutOff = new Set(plan.storeys.flatMap((s, k) => s.cutOff.map((r) => roomKey(k, r))));
  for (const f of frames) {
    f.cleared.forEach((rooms, storey) => rooms.forEach((r) => { if (!cutOff.has(roomKey(storey, r))) out.add(roomKey(storey, r)); }));
    const seen = new Set(f.seen[reader]);
    for (const m of f.men) {
      if (m.state !== "in" || (m.side !== reader && !seen.has(m.id))) continue;
      const room = plan.storeys[m.storey]?.roomOf[m.cell] ?? -1;
      // A man in a doorway is seen there: the doorway is drawn, not the rooms either side of it.
      out.add(room >= 0 ? roomKey(m.storey, room) : cellKey(m.storey, m.cell));
    }
  }
  return out;
}

/**
 * The first storey of a plan its reader is shown (decision 137, question 15
 * (c)): a basement tells of the tunnel under the house, so the attacker sees
 * it, and counts its rooms, only once he knows something down there — a man
 * of his has been in it, or he has seen one there. The defender, always.
 */
export function firstShownStorey(plan: FloorPlan, known: ReadonlySet<string>, attacking: boolean): number {
  if (!plan.basement || !attacking) return 0;
  for (const k of known) if (k.startsWith("0:")) return 0;
  return 1;
}

/** The men of a frame `reader` is shown: all its own, and of the enemy those its men see now. */
export function shownMen(frame: InteriorFrame, reader: Side): FrameMan[] {
  const seen = new Set(frame.seen[reader]);
  return frame.men.filter((m) => m.side === reader || seen.has(m.id));
}

/**
 * The shots of a frame `reader` is shown: its own men's, and those at its men
 * (fire from an unseen man is still fire at it). Whether a shot struck is told
 * only of one at the reader's own men: of its fire at the enemy, counted hit by
 * hit, it would learn exactly how many it struck, which the log bands
 * (`casualtyReport`, decision 13).
 */
export function shownShots(frame: InteriorFrame, reader: Side): { from: string; at: string; hit?: boolean }[] {
  const sideOf = new Map(frame.men.map((m) => [m.id, m.side]));
  return frame.shots
    .filter((s) => sideOf.get(s.from) === reader || sideOf.get(s.at) === reader)
    .map((s) => (sideOf.get(s.at) === reader ? s : { from: s.from, at: s.at }));
}

/**
 * The grenades of a frame `reader` is shown, and where: its own men's always,
 * at the room's middle if it knows the room, else at the thrower (so the room's
 * shape is not told); the enemy's only into a room it knows.
 */
export function shownGrenades(plan: FloorPlan, frame: InteriorFrame, reader: Side, known: ReadonlySet<string>): { storey: number; x: number; y: number }[] {
  const man = new Map(frame.men.map((m) => [m.id, m]));
  const out: { storey: number; x: number; y: number }[] = [];
  for (const g of frame.grenades) {
    const thrower = man.get(g.by);
    const mine = thrower?.side === reader;
    const centre = known.has(roomKey(g.storey, g.room)) ? roomCentre(plan, g.storey, g.room) : undefined;
    if (centre) out.push({ storey: g.storey, ...centre });
    else if (mine && thrower) out.push({ storey: thrower.storey, x: (thrower.cell % plan.width) + 0.5, y: Math.floor(thrower.cell / plan.width) + 0.5 });
  }
  return out;
}

/**
 * Whether a cell of a storey is drawn for a reader who knows `known`: a floor
 * or stair cell of a known room; a wall, window or door on the house's shell
 * (seen from the street) or beside a known room. The rest is drawn as unknown.
 * A tunnel (decision 137) has no shell: the rock at the grid's edge is known
 * no more than any other, or the frame would show how far the tunnel runs.
 * `everything` for a reader who knows the whole house: the defender.
 */
export function cellKnown(plan: FloorPlan, storey: number, cell: number, known: ReadonlySet<string>, everything = false): boolean {
  if (everything) return true; // the defender's own house
  const s = plan.storeys[storey]!;
  const room = s.roomOf[cell]!;
  if (room >= 0) return known.has(roomKey(storey, room));
  if (known.has(cellKey(storey, cell))) return true;
  const kind = s.cells[cell];
  if (kind === CELL_KIND.outside) return true;
  const w = plan.width, x = cell % w, y = (cell - x) / w;
  const shell = !plan.underground;
  // Its eight neighbours: a wall's corner between two known rooms touches them only on the diagonal.
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= w || ny >= plan.height) { if (shell) return true; continue; } // the grid's edge: a house's shell
    const j = ny * w + nx;
    if (shell && s.cells[j] === CELL_KIND.outside) return true;
    const r = s.roomOf[j]!;
    if (r >= 0 && known.has(roomKey(storey, r))) return true;
  }
  return false;
}

/** The middle of a room, in cells: where a grenade's burst is drawn. */
export function roomCentre(plan: FloorPlan, storey: number, room: number): { x: number; y: number } | undefined {
  const s = plan.storeys[storey];
  if (!s) return undefined;
  let sx = 0, sy = 0, n = 0;
  for (let i = 0; i < s.roomOf.length; i++) {
    if (s.roomOf[i] !== room) continue;
    sx += i % plan.width;
    sy += Math.floor(i / plan.width);
    n++;
  }
  return n ? { x: sx / n + 0.5, y: sy / n + 0.5 } : undefined;
}

/** Each soldier's force, for naming a man: "כיתה 1, לוחם 3". */
export function soldierForces(units: readonly Unit[]): Map<string, { unit: Unit; index: number }> {
  const out = new Map<string, { unit: Unit; index: number }>();
  for (const u of units) (u.soldiers ?? []).forEach((s, i) => out.set(s.id, { unit: u, index: i }));
  return out;
}

/** A storey's name in Hebrew. */
export const storeyHe = (level: number): string => (level < 0 ? "מרתף" : level === 0 ? "קומת קרקע" : `קומה ${level}`);

/**
 * A tunnel fight's tab, as its label reads (decision 137): the square of
 * the portal the attack went down, while it is fought (`live`) or as the
 * screen kept it (`kept`), the passages cleared, and whether it is over.
 * Never another portal of the tunnel: the reader may not know it (the 5b
 * review), so with neither it names no square.
 */
export function tunnelTabLabel(tab: InsideTab, live: Point | undefined, kept: Point | undefined, bunker = false): string {
  const way = live ?? kept;
  const passages = tab.report ? ` · ${tab.report.roomsCleared}/${tab.report.rooms}` : "";
  // Gone in by a buried bunker's portal (decision 137, the author's ruling of 2026-12-31): the bunker's fight.
  return `${bunker ? "בונקר קבור" : "מנהרה"}${way ? ` ב${squareHe(way)}` : ""}${passages}${tab.ended ? " · הסתיים" : ""}`;
}

/**
 * A trench fight's tab (decision 137, question 14 (c)): the square where the
 * assault went in over its side, live or kept, the segments cleared, and
 * whether it is over. A trench is on both sides' maps, so the square tells
 * nobody anything the map does not.
 */
export function trenchTabLabel(tab: InsideTab, live: Point | undefined, kept: Point | undefined): string {
  const way = live ?? kept;
  const segments = tab.report ? ` · ${tab.report.roomsCleared}/${tab.report.rooms}` : "";
  return `תעלה${way ? ` ב${squareHe(way)}` : ""}${segments}${tab.ended ? " · הסתיים" : ""}`;
}

/**
 * The part of a tunnel's plan on its tab (decision 137, question 16 (b)): a
 * tunnel is long and thin, so its tab shows a window on the plan, zoomed and
 * panned as the battle map is (`mapZoom.ts`), in plan cells. The window is
 * always `TUNNEL_VIEW.aspect` wide to high, so the screen keeps its shape
 * whatever the tunnel's.
 */
export interface PlanView {
  x: number;
  y: number;
  w: number;
}

export const TUNNEL_VIEW = {
  /** Width to height of the window on screen. */
  aspect: 16 / 9,
  /** Cells across when it opens: 60 m at the plan's half-metre cells. */
  openW: 120,
  /** Cells across at the closest: 10 m. */
  minW: 20,
} as const;

/** The height of a view, in cells. */
export const planViewH = (v: PlanView): number => v.w / TUNNEL_VIEW.aspect;

/** The part of the plan a view may show, in cells: the whole plan for the defender, what the attacker knows for him. */
export interface PlanBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Cells of rock beyond what the attacker knows that his view may run into: enough not to feel a wall. */
export const KNOWN_MARGIN = 40;

/**
 * The box an attacker's view of a tunnel is held to: the cells he has drawn
 * (`shown`, as indexes of a plan `planW` wide), and `KNOWN_MARGIN` round them.
 * Not the plan's own bounds: where the view stops would show how far the
 * tunnel runs. Undefined with nothing shown.
 */
export function knownBox(shown: Iterable<number>, planW: number): PlanBox | undefined {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const i of shown) {
    const x = i % planW, y = (i - x) / planW;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
  }
  if (x0 === Infinity) return undefined;
  return { x: x0 - KNOWN_MARGIN, y: y0 - KNOWN_MARGIN, w: x1 - x0 + 2 * KNOWN_MARGIN, h: y1 - y0 + 2 * KNOWN_MARGIN };
}

/**
 * A view kept in `box`: no closer than `TUNNEL_VIEW.minW`, no wider than the
 * whole; along each way, never past an edge, and centred where the box is
 * narrower than the window.
 */
export function heldPlanView(v: PlanView, box: PlanBox): PlanView {
  const most = Math.max(box.w, box.h * TUNNEL_VIEW.aspect, TUNNEL_VIEW.minW);
  const w = Math.min(most, Math.max(TUNNEL_VIEW.minW, v.w));
  const h = w / TUNNEL_VIEW.aspect;
  const along = (at: number, span: number, from: number, whole: number) => (span >= whole ? from + (whole - span) / 2 : Math.max(from, Math.min(from + whole - span, at)));
  return { x: along(v.x, w, box.x, box.w), y: along(v.y, h, box.y, box.h), w };
}

/** The view `TUNNEL_VIEW.openW` across, centred on `at` (a point of the plan, in cells). */
export function planViewOn(at: { x: number; y: number }, box: PlanBox, w: number = TUNNEL_VIEW.openW): PlanView {
  return heldPlanView({ x: at.x - w / 2, y: at.y - w / TUNNEL_VIEW.aspect / 2, w }, box);
}

/** The view zoomed by `factor` (below 1 in) about `at`, which stays where it is on screen. */
export function zoomedPlanView(v: PlanView, at: { x: number; y: number }, factor: number, box: PlanBox): PlanView {
  const w = v.w * factor;
  const fx = (at.x - v.x) / v.w, fy = (at.y - v.y) / planViewH(v);
  return heldPlanView({ x: at.x - fx * w, y: at.y - fy * (w / TUNNEL_VIEW.aspect), w }, box);
}

/**
 * Where the reader's own men stand in a second of the fight, as a point of
 * the plan in cells: what a tunnel's tab opens on. Undefined with none in.
 */
export function ownMenCentre(frame: InteriorFrame | undefined, reader: Side, planW: number): { x: number; y: number } | undefined {
  const mine = (frame?.men ?? []).filter((m) => m.side === reader && m.state === "in");
  if (mine.length === 0) return undefined;
  return {
    x: mine.reduce((n, m) => n + (m.cell % planW) + 0.5, 0) / mine.length,
    y: mine.reduce((n, m) => n + Math.floor(m.cell / planW) + 0.5, 0) / mine.length,
  };
}
