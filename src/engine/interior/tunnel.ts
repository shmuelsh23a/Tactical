import type { Point } from "../geometry.js";
import { unitSeed } from "../morale.js";
import { Rng } from "../rng.js";
import type { Trench, Tunnel, TunnelChamber, TunnelLeg, TunnelPortal } from "../terrain.js";
import { INTERIOR_CELL_M, TRENCH, TUNNEL, TUNNEL_MOVE } from "../data/interior.js";
import { CELL_KIND, describeRooms, labelRooms, reach, squareRoot, type FloorPlan } from "./floorPlan.js";

/**
 * A tunnel's plan (README decision 137; docs/underground-design.md, step 2).
 * The same `FloorPlan` a house has, so the fight inside and its screen read it
 * unchanged: passage and chamber cells are floor, the rock is wall, a portal
 * is a door on the plan's `outsideDoors` with one cell of the surface outside
 * it.
 *
 * - **Segments are rooms.** The resolver's room is what a man reaches without
 *   passing a door, so an uncut network is one room, and the house's drill
 *   took the whole of it for one (the prototype, step 1). The plan cuts each
 *   passage `TUNNEL.cutM` from every junction, turn and chamber, with a line
 *   of door cells across it: a narrow point, not a door that shuts. A cut
 *   the resolver could not pass (two close together, on a slant) is dug back
 *   to passage, so a segment may then run past a turn.
 * - **Seeded** on a stream of its own (`tunnelSeed`), as a house is: what the
 *   spec leaves out (a leg's width, a wandering leg's turns) is drawn there,
 *   the same for the same tunnel in the same game.
 * - **Every space reached.** A space no portal reaches is refused when the
 *   plan is built: a scenario's author drew it to be reached, and a fight
 *   would wait out its clock for it (step 1). The house's generator records
 *   such rooms in `cutOff` instead; a tunnel's is always empty.
 * - **Basic arithmetic only**, as floorPlan.ts: `squareRoot`, never `Math.sqrt`.
 */

const { outside: OUTSIDE, floor: FLOOR, wall: WALL, door: DOOR } = CELL_KIND;

/** The seed of a tunnel's own stream. */
export function tunnelSeed(gameSeed: number, tunnelId: string): number {
  return unitSeed(gameSeed, `tunnel:${tunnelId}`);
}

/** A leg's line as the plan draws it: the spec's points, a wandering leg's turns added. */
interface Line {
  points: Point[];
  half: number;
}

const key = (p: Point) => `${p.x},${p.y}`;

function drawLines(t: Tunnel, rng: Rng): Line[] {
  return t.legs.map((leg: TunnelLeg) => {
    if (leg.points.length < 2) throw new Error(`tunnel ${t.id}: a leg needs two points or more`);
    const [lo, hi] = TUNNEL.widthM[leg.mobility];
    const width = leg.widthM ?? rng.int(lo * 10, hi * 10) / 10;
    let points = leg.points.slice();
    if (leg.wander) {
      const out: Point[] = [points[0]!];
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1]!, b = points[i]!;
        const turns = rng.int(TUNNEL.wanderTurns[0], TUNNEL.wanderTurns[1]);
        for (let k = 1; k <= turns; k++) {
          const f = k / (turns + 1), aside = (rng.int(-100, 100) / 100) * TUNNEL.wanderShare;
          const dx = b.x - a.x, dy = b.y - a.y;
          out.push({ x: a.x + f * dx - aside * dy, y: a.y + f * dy + aside * dx });
        }
        out.push(b);
      }
      points = out;
    }
    // At least the diagonal of half a cell either side, so a diagonal passage is joined edge to edge.
    return { points, half: Math.max(width / 2, INTERIOR_CELL_M * 0.75) };
  });
}

/** The squared distance from `p` to the segment `a`–`b`. */
function toSegment2(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = p.x - (a.x + t * dx), ey = p.y - (a.y + t * dy);
  return ex * ex + ey * ey;
}

/** A point of the network the plan cuts round: where a passage ends at a junction, a turn or a chamber. */
interface Cut {
  at: Point;
  /** Unit vector from `at` along the passage. */
  dir: Point;
  /** Distance from `at` to the cut. */
  from: number;
  half: number;
}

function unit(dx: number, dy: number): Point {
  const l = squareRoot(dx * dx + dy * dy);
  return l > 0 ? { x: dx / l, y: dy / l } : { x: 1, y: 0 };
}

/** The distance from the centre of a `w` × `d` rectangle to its edge, along `dir`. */
function toEdge(w: number, d: number, dir: Point): number {
  const ax = dir.x < 0 ? -dir.x : dir.x, ay = dir.y < 0 ? -dir.y : dir.y;
  const tx = ax > 0 ? w / 2 / ax : Infinity, ty = ay > 0 ? d / 2 / ay : Infinity;
  return tx < ty ? tx : ty;
}

/** Build a tunnel's plan. Throws when the spec cannot be one: a portal off a leg's end, a space no portal reaches. */
export function generateTunnelPlan(t: Tunnel, gameSeed: number): FloorPlan {
  const rng = new Rng(tunnelSeed(gameSeed, t.id));
  const lines = drawLines(t, rng);
  const chambers = t.chambers ?? [];
  if (t.portals.length === 0) throw new Error(`tunnel ${t.id}: no portal`);
  const d = dig(`tunnel ${t.id}`, t.id, lines, chambers, t.portals);
  return {
    ...d.plan,
    underground: { side: t.side, portals: d.portals, junctions: d.junctions, turns: d.turns, chambers: d.chambers },
  };
}

/** A network dug out of the ground: a tunnel's or a trench's plan, and its points (`generateTunnelPlan`). */
interface Dug {
  plan: FloorPlan;
  portals: { id: string; cell: number; knownToEnemy: boolean }[];
  junctions: number[];
  turns: number[];
  chambers: number[];
}

/**
 * Dig a network's plan from its lines: the passages and chambers, cut into
 * segments at its junctions, turns and chambers, a door at each portal.
 * `name` is what a refusal calls it.
 */
function dig(name: string, id: string, lines: Line[], chambers: readonly TunnelChamber[], specs: readonly TunnelPortal[]): Dug {

  // The grid: axis-aligned on the map, round everything with rock to spare.
  const cell = INTERIOR_CELL_M;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const grow = (x: number, y: number, r: number) => {
    if (x - r < minX) minX = x - r;
    if (y - r < minY) minY = y - r;
    if (x + r > maxX) maxX = x + r;
    if (y + r > maxY) maxY = y + r;
  };
  for (const l of lines) for (const p of l.points) grow(p.x, p.y, l.half);
  for (const c of chambers) { grow(c.at.x - c.widthM / 2, c.at.y - c.depthM / 2, 0); grow(c.at.x + c.widthM / 2, c.at.y + c.depthM / 2, 0); }
  const margin = TUNNEL.marginCells * cell;
  const origin = { x: Math.floor((minX - margin) / cell) * cell, y: Math.floor((minY - margin) / cell) * cell };
  const width = Math.ceil((maxX + margin - origin.x) / cell), height = Math.ceil((maxY + margin - origin.y) / cell);
  const n = width * height;
  const centre = (i: number): Point => ({ x: origin.x + ((i % width) + 0.5) * cell, y: origin.y + (((i - (i % width)) / width) + 0.5) * cell });
  const cellAt = (p: Point) => Math.floor((p.y - origin.y) / cell) * width + Math.floor((p.x - origin.x) / cell);

  // Dig: every cell whose centre is within a passage's half-width of its line, and every chamber.
  const cells = new Uint8Array(n).fill(WALL);
  const inChamber = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const c = centre(i);
    for (const l of lines) {
      for (let k = 1; k < l.points.length; k++) {
        if (toSegment2(c, l.points[k - 1]!, l.points[k]!) <= l.half * l.half) { cells[i] = FLOOR; break; }
      }
      if (cells[i] === FLOOR) break;
    }
    for (const ch of chambers) {
      const dx = c.x - ch.at.x, dy = c.y - ch.at.y;
      if (dx >= -ch.widthM / 2 && dx < ch.widthM / 2 && dy >= -ch.depthM / 2 && dy < ch.depthM / 2) { cells[i] = FLOOR; inChamber[i] = 1; }
    }
  }

  // The network's points: how many leg ends meet at each, and the turns along each leg.
  const ends = new Map<string, number>();
  for (const l of lines) for (const p of [l.points[0]!, l.points[l.points.length - 1]!]) ends.set(key(p), (ends.get(key(p)) ?? 0) + 1);
  const cuts: Cut[] = [];
  const junctionPoints: Point[] = [], turnPoints: Point[] = [];
  for (const l of lines) {
    const pts = l.points;
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k]!;
      const meeting = k === 0 || k === pts.length - 1 ? ends.get(key(p))! : 0;
      const chamber = chambers.find((c) => c.at.x === p.x && c.at.y === p.y);
      const isJunction = meeting >= 3, isTurn = k > 0 && k < pts.length - 1;
      const twoLegsMeet = meeting === 2;
      if (!isJunction && !isTurn && !chamber && !twoLegsMeet) continue;
      if (isJunction && !junctionPoints.some((q) => q.x === p.x && q.y === p.y)) junctionPoints.push(p);
      if ((isTurn || twoLegsMeet) && !chamber && !turnPoints.some((q) => q.x === p.x && q.y === p.y)) turnPoints.push(p);
      for (const next of [pts[k - 1], pts[k + 1]]) {
        if (!next) continue;
        const dir = unit(next.x - p.x, next.y - p.y);
        const from = chamber ? toEdge(chamber.widthM, chamber.depthM, dir) + cell : TUNNEL.cutM;
        const dx = next.x - p.x, dy = next.y - p.y;
        // Not where the passage is too short to hold the cut and a space beyond it.
        if (from * 2 + cell > squareRoot(dx * dx + dy * dy)) continue;
        cuts.push({ at: p, dir, from, half: l.half });
      }
    }
  }
  // A cut is a straight line of cells across the passage, square to the grid, so each of its door cells
  // has the two segments on either side of it, the way the resolver reads a door (`sidesOf`).
  for (const c of cuts) {
    const at = cellAt({ x: c.at.x + c.dir.x * c.from, y: c.at.y + c.dir.y * c.from });
    if (cells[at] !== FLOOR || inChamber[at]) continue;
    const ax = c.dir.x < 0 ? -c.dir.x : c.dir.x, ay = c.dir.y < 0 ? -c.dir.y : c.dir.y;
    const across = ax >= ay ? width : 1;
    const reachCells = Math.ceil((2 * c.half) / cell) + 2;
    const line = [at];
    for (const step of [across, -across]) {
      let j = at + step;
      for (let k = 0; k < reachCells && cells[j] === FLOOR && !inChamber[j]; k++, j += step) line.push(j);
    }
    for (const j of line) cells[j] = DOOR;
    // On a narrow slanted passage the floor steps aside between the two columns either side of the
    // line, and no door of it has floor straight across on both sides: dig the rock opposite one.
    const along = across === width ? 1 : width;
    const through = (j: number) => cells[j - along] === FLOOR && cells[j + along] === FLOOR;
    if (!line.some(through)) {
      for (const j of line) {
        const a = cells[j - along], b = cells[j + along];
        // Only rock beside no other cut and no portal. Another passage beyond it is not looked for: at 2 m
        // from a junction or turn none runs that close but the one this cut is on.
        const solid = (k: number) => [k - 1, k + 1, k - width, k + width].filter((q) => q !== j).every((q) => cells[q] === WALL || cells[q] === FLOOR) && cells[k] === WALL;
        if (a === FLOOR && b === WALL && solid(j + along)) { cells[j + along] = FLOOR; break; }
        if (b === FLOOR && a === WALL && solid(j - along)) { cells[j - along] = FLOOR; break; }
      }
    }
  }

  // Portals: a door at the leg's end, the surface one cell beyond it, against the passage.
  const portals: { id: string; cell: number; knownToEnemy: boolean }[] = [];
  for (const portal of specs) {
    const line = lines.find((l) => key(l.points[0]!) === key(portal.at) || key(l.points[l.points.length - 1]!) === key(portal.at));
    if (!line || ends.get(key(portal.at)) !== 1) throw new Error(`${name}: portal ${portal.id} is not at the end of a leg`);
    const first = key(line.points[0]!) === key(portal.at);
    const inward = first ? line.points[1]! : line.points[line.points.length - 2]!;
    const dx = portal.at.x - inward.x, dy = portal.at.y - inward.y;
    const step = (dx < 0 ? -dx : dx) >= (dy < 0 ? -dy : dy) ? (dx < 0 ? -1 : 1) : dy < 0 ? -width : width;
    let door = cellAt(portal.at);
    // Never off the grid, nor round its edge into the next row: the rock round the network stops the walk first.
    const onGrid = (from: number, to: number) => to >= 0 && to < n && (step === 1 || step === -1 ? (to - (to % width)) === (from - (from % width)) : true);
    while (onGrid(door, door + step) && (cells[door + step] === FLOOR || cells[door + step] === DOOR)) door += step;
    const out = door + step;
    if (!onGrid(door, out)) throw new Error(`${name}: portal ${portal.id} runs off the plan`);
    const sideways = step === 1 || step === -1 ? width : 1;
    // The surface is one cell, rock either side of it: a passage there would join it unseen.
    if ([out - sideways, out + sideways].some((j) => cells[j] !== WALL)) throw new Error(`${name}: portal ${portal.id} opens beside another passage`);
    cells[door] = DOOR;
    cells[out] = OUTSIDE;
    portals.push({ id: portal.id, cell: door, knownToEnemy: portal.knownToEnemy === true });
  }

  // Every cut must be a way through, as the resolver reads a door (`sidesOf`): segments straight across
  // one of its door cells. Where cuts close together leave a band of door cells that does not join every
  // segment it touches that way, the band is dug back to plain passage and its segments are one.
  const portalDoor = new Set(portals.map((p) => p.cell));
  let { roomOf, count } = labelRooms(cells, width, height);
  for (let pass = 0; pass < 8; pass++) {
    const seen = new Uint8Array(n);
    let undone = 0;
    for (let start = 0; start < n; start++) {
      if (cells[start] !== DOOR || seen[start] || portalDoor.has(start)) continue;
      const band: number[] = [start];
      seen[start] = 1;
      for (let h = 0; h < band.length; h++) {
        const i = band[h]!;
        for (const j of [i - 1, i + 1, i - width, i + width]) if (cells[j] === DOOR && !seen[j] && !portalDoor.has(j)) { seen[j] = 1; band.push(j); }
      }
      const touching = new Set<number>();
      const link = new Map<number, number[]>();
      for (const i of band) {
        for (const j of [i - 1, i + 1, i - width, i + width]) if (roomOf[j]! >= 0) touching.add(roomOf[j]!);
        for (const [a, b] of [[roomOf[i - 1]!, roomOf[i + 1]!], [roomOf[i - width]!, roomOf[i + width]!]]) {
          if (a! < 0 || b! < 0 || a === b) continue;
          link.set(a!, [...(link.get(a!) ?? []), b!]);
          link.set(b!, [...(link.get(b!) ?? []), a!]);
        }
      }
      const first = [...touching][0];
      const joined = new Set<number>(first === undefined ? [] : [first]);
      for (const r of joined) for (const q of link.get(r) ?? []) joined.add(q);
      if (joined.size < touching.size) { for (const i of band) cells[i] = FLOOR; undone++; }
    }
    if (undone === 0) break;
    ({ roomOf, count } = labelRooms(cells, width, height));
    if (pass === 7) throw new Error(`${name}: cuts not repaired (generator)`);
  }
  // Reached from the portals; a trench, which has none, from its first space: every space joined to the rest.
  const entry = specs.length
    ? portals.flatMap((p) => [p.cell - 1, p.cell + 1, p.cell - width, p.cell + width].map((j) => roomOf[j]!)).filter((r) => r >= 0)
    : count > 0 ? [0] : [];
  const reached = reach(cells, roomOf, count, width, height, entry);
  for (let r = 0; r < count; r++) if (!reached[r]) throw new Error(`${name}: ${specs.length ? "a space no portal reaches" : "a space not joined to the rest"} (room ${r})`);

  const roomsAt = (pts: Point[]) => [...new Set(pts.map((p) => roomOf[cellAt(p)]!).filter((r) => r >= 0))].sort((a, b) => a - b);
  const chamberRooms = roomsAt(chambers.map((c) => c.at));
  return {
    plan: {
      buildingId: id,
      cellM: cell,
      origin,
      axis: { x: 1, y: 0 },
      width,
      height,
      storeys: [{ level: 0, cells, roomOf, rooms: describeRooms(roomOf, count, null, width, cell), cutOff: [] }],
      stairwell: null,
      outsideDoors: portals.map((p) => p.cell),
    },
    portals,
    junctions: roomsAt(junctionPoints).filter((r) => !chamberRooms.includes(r)),
    turns: roomsAt(turnPoints).filter((r) => !chamberRooms.includes(r)),
    chambers: chamberRooms,
  };
}

/**
 * A trench's plan (decision 137, question 14 (c)): dug as a tunnel's is, its
 * legs passages cut into segments at every corner and junction, the rooms the
 * drill clears ("clearing to the first corner or intersection", ATP 3-21.71
 * (2024), app. C, Enter a Trench, step 5b). Open to the sky: no darkness,
 * so no `underground`. It has no way in until an assault opens one over its
 * side (`openTrench`). Nothing is drawn from the seed: a trench is as the map
 * draws it. Throws for a trench whose parts do not join.
 */
export function generateTrenchPlan(tr: Trench): FloorPlan {
  const lines: Line[] = tr.legs.map((leg) => {
    if (leg.points.length < 2) throw new Error(`trench ${tr.id}: a leg needs two points or more`);
    return { points: leg.points.slice(), half: Math.max((leg.widthM ?? TRENCH.widthM) / 2, INTERIOR_CELL_M * 0.75) };
  });
  if (lines.length === 0) throw new Error(`trench ${tr.id}: no leg`);
  const d = dig(`trench ${tr.id}`, tr.id, lines, [], []);
  return { ...d.plan, trench: { side: tr.side, corners: [...d.turns, ...d.junctions] } };
}

/**
 * Where an assault goes in over a trench's side (Enter a Trench, step 3a:
 * the platoon leader "Selects the entry point of the trench line"): the
 * trench's floor nearest `at`, gone into from the side `from` lies; the wall
 * there opened, the ground outside it the cell the men come from. On a run,
 * not a corner's or a junction's short piece: the two who go in "move in
 * opposite directions down the trench ... clearing to the first corner or
 * intersection" (step 5b), so they land between corners (found driving it:
 * gone in at a corner, the defenders of both runs met there saw into it, and
 * the attack lost 4.5 men of 8 in its first minute against 0.65 at a house's
 * door). A corner only where the trench has no run. The plan is opened in
 * place and keeps the opening, as a house keeps a breach; one already there
 * is gone in by again. Returns the opening's door cell.
 * ⚠️ Ours: the opening's cell, the run's floor nearest the point.
 */
export function openTrench(plan: FloorPlan, at: Point, from: Point): number {
  const s = plan.storeys[0]!;
  const w = plan.width, n = s.cells.length, cell = plan.cellM;
  const dx = from.x - at.x, dy = from.y - at.y;
  // Along the grid's axis nearest the way the assault comes from; the other way where that side is shut.
  const steps = (dx < 0 ? -dx : dx) >= (dy < 0 ? -dy : dy)
    ? [dx < 0 ? -1 : 1, dy < 0 ? -w : w, dy < 0 ? w : -w, dx < 0 ? 1 : -1]
    : [dy < 0 ? -w : w, dx < 0 ? -1 : 1, dx < 0 ? 1 : -1, dy < 0 ? w : -w];
  const onGrid = (from: number, to: number, step: number) => to >= 0 && to < n && (step === 1 || step === -1 ? to - (to % w) === from - (from % w) : true);
  const order: number[] = [];
  for (let i = 0; i < n; i++) if (s.cells[i] === FLOOR) order.push(i);
  const d2 = (i: number) => { const cx = plan.origin.x + ((i % w) + 0.5) * cell - at.x, cy = plan.origin.y + ((i - (i % w)) / w + 0.5) * cell - at.y; return cx * cx + cy * cy; };
  order.sort((a, b) => d2(a) - d2(b) || a - b);
  const corners = new Set(plan.trench?.corners ?? []);
  const onRun = (i: number) => !corners.has(s.roomOf[i]!);
  for (const runsOnly of [true, false]) for (const step of steps) {
    const side = step === 1 || step === -1 ? w : 1;
    for (const c of order) {
      let j = c;
      while (onGrid(j, j + step, step) && s.cells[j + step] === FLOOR) j += step;
      const wall = j + step, out = wall + step;
      if (!onGrid(j, wall, step) || !onGrid(wall, out, step)) continue;
      if (s.cells[wall] === DOOR && s.cells[out] === OUTSIDE) return wall; // opened before
      if (runsOnly && !onRun(j)) continue;
      // A straight wall, solid ground beyond it: nothing else joins the opening.
      if (s.cells[wall] !== WALL || s.cells[out] !== WALL) continue;
      if ([wall - side, wall + side, out - side, out + side].some((k) => k < 0 || k >= n || s.cells[k] !== WALL)) continue;
      s.cells[wall] = DOOR;
      s.cells[out] = OUTSIDE;
      plan.outsideDoors.push(wall);
      return wall;
    }
  }
  throw new Error(`trench ${plan.buildingId}: nowhere to go in over its side`);
}

/**
 * Where a defender's booby traps go below (decision 137, question 11): "near
 * openings and hallway junctions" (ATP 3-21.51, para 5-14). A cell in from
 * each portal, in the portals' order, then the middle cell of each junction.
 * ⚠️ Ours, the cells and their order: the charges he has fill them from the
 * first.
 */
export function trapSites(plan: FloorPlan): number[] {
  const st = plan.storeys[0]!, w = plan.width;
  const sites: number[] = [];
  for (const door of plan.outsideDoors) {
    for (const j of [door - 1, door + 1, door - w, door + w]) {
      if (j >= 0 && j < st.cells.length && st.roomOf[j]! >= 0 && st.cells[j] === CELL_KIND.floor) { sites.push(j); break; }
    }
  }
  for (const r of plan.underground?.junctions ?? []) {
    const cells: number[] = [];
    st.roomOf.forEach((room, i) => { if (room === r) cells.push(i); });
    if (cells.length) sites.push(cells[Math.floor(cells.length / 2)]!);
  }
  return sites;
}

/** A way along a tunnel's passages: its points, and the seconds to reach each from the first. */
export interface TunnelRoute {
  points: Point[];
  seconds: number[];
}

/**
 * The quickest way along a tunnel's legs from one point to another (decision
 * 137, question 5): each snapped to the nearest point a leg is drawn through,
 * at `TUNNEL_MOVE`'s pace for each leg's mobility. Undefined when the two
 * are not joined, or are the same point.
 */
export function tunnelRoute(tunnel: Tunnel, from: Point, to: Point): TunnelRoute | undefined {
  const nodes: Point[] = [];
  const nodeOf = (p: Point): number => {
    const i = nodes.findIndex((q) => Math.abs(q.x - p.x) < 0.01 && Math.abs(q.y - p.y) < 0.01);
    if (i >= 0) return i;
    nodes.push({ x: p.x, y: p.y });
    return nodes.length - 1;
  };
  const edges: { a: number; b: number; s: number }[] = [];
  for (const leg of tunnel.legs) {
    for (let i = 1; i < leg.points.length; i++) {
      const p = leg.points[i - 1]!, q = leg.points[i]!;
      const metres = squareRoot((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));
      edges.push({ a: nodeOf(p), b: nodeOf(q), s: metres / TUNNEL_MOVE.mps[leg.mobility] });
    }
  }
  const nearest = (p: Point): number => {
    let best = -1, d = Infinity;
    nodes.forEach((q, i) => { const e = (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y); if (e < d) { d = e; best = i; } });
    return best;
  };
  const start = nearest(from), goal = nearest(to);
  if (start < 0 || goal < 0 || start === goal) return undefined;
  // Dijkstra over a handful of points: a plain scan is enough.
  const time = nodes.map(() => Infinity);
  const prev = nodes.map(() => -1);
  const done = nodes.map(() => false);
  time[start] = 0;
  for (;;) {
    let u = -1;
    time.forEach((t, i) => { if (!done[i] && t < Infinity && (u < 0 || t < time[u]!)) u = i; });
    if (u < 0 || u === goal) break;
    done[u] = true;
    for (const e of edges) {
      const v = e.a === u ? e.b : e.b === u ? e.a : -1;
      if (v < 0 || done[v]) continue;
      if (time[u]! + e.s < time[v]!) { time[v] = time[u]! + e.s; prev[v] = u; }
    }
  }
  if (time[goal] === Infinity) return undefined;
  const path: number[] = [];
  for (let v = goal; v >= 0; v = prev[v]!) path.unshift(v);
  return { points: path.map((i) => ({ ...nodes[i]! })), seconds: path.map((i) => time[i]!) };
}

/** Where a force is, `seconds` along a route: on the way, or at its end. */
export function alongRoute(route: TunnelRoute, seconds: number): Point {
  const { points, seconds: at } = route;
  for (let i = 1; i < points.length; i++) {
    if (seconds < at[i]!) {
      const f = (seconds - at[i - 1]!) / (at[i]! - at[i - 1]!);
      const p = points[i - 1]!, q = points[i]!;
      return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f };
    }
  }
  return { ...points[points.length - 1]! };
}
