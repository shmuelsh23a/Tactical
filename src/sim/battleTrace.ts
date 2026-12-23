import type { Game, Point, Side } from "../engine/index.js";
import type { CompanyOrders } from "../app/company.js";
import { movedUpPast, type DrillState } from "../app/drill.js";

/**
 * A battle traced turn by turn (`jev-sim --trace`), for finding why a cell
 * moved without writing a script each time. Each line is read at the end of a
 * turn's combat phase: whether the company holds or has gone, the men down on
 * each side, a side newly broken, and who was hit since the line before — the
 * force each man down belongs to, and where that force stands now (not where
 * he fell). The window runs from the last line to this one, so it takes in the
 * turn before's summary phase (the fight inside, bleeding) and this turn's
 * fire. Where each of the attacker's squads waits is shown on turn 1, and again
 * at H-hour if it changed. The last turn's summary phase comes after the last
 * line: the runner's END line gives the battle's own count.
 *
 * A developer's view: it reads the truth (the defender's real positions, on
 * turn 1 after its movement), never what a side knows. It reads the game and
 * never changes it, so a traced battle is the battle untraced.
 */
export interface TraceContext {
  /** The attacking company's orders this turn, as the drill reads them. */
  company?: CompanyOrders;
  /** The drill's memory, for the places chosen by a drawn line or point of departure. */
  state?: DrillState;
}

const at = (p: Point): string => `(${Math.round(p.x)},${Math.round(p.y)})`;

/** A tracer for one battle: call it at each turn's end; it returns the lines to print for that turn. */
export function battleTracer(attacker: Side, defender: Side): (g: Game, turn: number, ctx?: TraceContext) => string[] {
  // Every man seen down, by his own id: a man is counted once, whichever force he is in when seen (a team split off, say).
  const seenDown = new Set<string>();
  let wasHeld: boolean | undefined;
  let waits = "";
  let told = 0;
  const broken = new Set<Side>();
  return (g, turn, ctx = {}) => {
    const lines: string[] = [];
    if (turn === 1) {
      const enemy = g.units.filter((u) => u.side === defender && u.kind !== "command");
      lines.push(`T1 ${defender} (truth): ${enemy.map((u) => `${u.id} ${at(u.position)}`).join(", ")}`);
    }
    const held = ctx.company?.hold;
    const down: Record<string, number> = { [attacker]: 0, [defender]: 0 };
    const hit: string[] = [];
    for (const u of g.units) {
      let fresh = 0;
      for (const m of u.soldiers ?? []) {
        if (!m.neutralized) continue;
        down[u.side] = (down[u.side] ?? 0) + 1;
        if (!seenDown.has(m.id)) {
          seenDown.add(m.id);
          fresh++;
        }
      }
      if (fresh) hit.push(`${u.id} ${fresh} at ${at(u.position)}`);
    }
    const state = held === undefined ? "" : held ? "held" : "going";
    const parts = [`T${turn}${state ? ` ${state}` : ""}`, `${attacker} down ${down[attacker]}`, `${defender} down ${down[defender]}`];
    for (const side of [attacker, defender]) if (g.sideBroken(side) && !broken.has(side)) { broken.add(side); parts.push(`${side} BROKEN`); }
    lines.push(parts.join(" · ") + (hit.length ? ` · hit: ${hit.join("; ")}` : ""));
    if (wasHeld === true && held === false) lines.push(`T${turn} H-hour: the company goes`);
    // Where each squad is told to wait: on the first turn, and again the turn the company goes if that changed (moved up).
    const company = ctx.company;
    if (company && (turn === 1 || (wasHeld === true && held === false))) {
      const posts = ctx.state?.departurePosts;
      const where = g.units
        .filter((u) => u.side === attacker && u.kind === "infantry" && !company.scouts.has(u.id))
        .flatMap((u) => {
          // A squad that moved up has crossed (decision 134, step 4): it waits where the company moved it, not by the line.
          // The drill's own rule, a team taking its squad's.
          const movedUp = movedUpPast(company, u.id);
          const post = movedUp ? undefined : posts?.get(u.id);
          if (post) return [`${u.id} ${at(post)} LD/PD`];
          if (post === null) return [`${u.id} across the LD`];
          // Moved up into a drawn assault position, each squad has its own place inside it.
          const w = (company.upToDrawn ? ctx.state?.assaultPosts.get(u.id) : undefined) ?? company.waitAt.get(u.id);
          return w ? [`${u.id} ${at(w)}${movedUp ? " moved up" : ""}`] : [];
        });
      const line = where.join("; ");
      if (line && line !== waits) lines.push(`T${turn} ${turn === 1 ? "waits" : "waited"}: ${line}`);
      waits = line;
    }
    // What happened at the order's phase lines since the last line (decision 134, step 4): the commander's word is given after it.
    const events = ctx.state?.phaseLineEvents ?? [];
    for (const e of events.slice(told))
      lines.push(`T${e.turn} phase line ${e.line + 1}: ${e.what === "crossed" ? `${e.platoon} crosses` : e.what === "halted" ? `the company halts (${e.until.when})` : `released (${e.why})`}`);
    told = events.length;
    wasHeld = held;
    return lines;
  };
}
