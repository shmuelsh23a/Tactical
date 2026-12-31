/**
 * The fight in a tunnel, measured (README decision 137; docs/underground-design.md,
 * *Order of work*): the hand-drawn network of step 1 (src/engine/interior/testTunnels.ts),
 * fought by the fight inside with the defence by default, over many draws, by the
 * strengths each step is measured on. Counterpart of interior-sim for houses.
 *
 *   npm run tunnel-sim                  # 40 fights a case
 *   npm run tunnel-sim -- --runs 100
 *   npm run tunnel-sim -- --prepared --hold      # as interior-sim's flags, to compare a house
 *   npm run tunnel-sim -- --traps                # booby traps at the portals and junctions
 *   npm run tunnel-sim -- --defender thermal/none  # the defender's kit, optics/lamp
 *
 * No keys and no network. A fight is seeded `9001 + run`, so a case is the same
 * numbers on any machine; the cost column is the one figure that is not.
 */
import { InteriorFight, Rng, defaultDefence, generateTunnelPlan, type Kit } from "../src/engine/index.js";
import { PROTOTYPE_TUNNEL } from "../src/engine/interior/testTunnels.js";

const args = process.argv.slice(2);
const at = args.indexOf("--runs");
const RUNS = at >= 0 ? Number(args[at + 1]) : 40;
const PREPARED = args.includes("--prepared"); // the defence in prepared positions
const HOLD = args.includes("--hold"); // the defence holds to the last rather than falls back
const kitAt = args.indexOf("--defender"); // the defender's kit, as optics/lamp: none/white (the default), thermal/none, none/none
const DEFENDER_KIT = kitAt >= 0 ? (() => { const [optics, lamp] = args[kitAt + 1]!.split("/"); return { optics, lamp } as Kit; })() : undefined;
const TRAPS = args.includes("--traps"); // booby traps at the portals and junctions (question 11)
const plan = generateTunnelPlan(PROTOTYPE_TUNNEL, 7);
// A trap a cell in from each portal, and at the middle cell of each junction.
const traps: number[] = [];
if (TRAPS) {
  const st = plan.storeys[0]!, w = plan.width;
  for (const door of plan.outsideDoors) for (const j of [door - 1, door + 1, door - w, door + w]) if (st.roomOf[j]! >= 0 && st.cells[j] === 1) { traps.push(j); break; }
  for (const r of plan.underground!.junctions) {
    const cells: number[] = [];
    st.roomOf.forEach((room, i) => { if (room === r) cells.push(i); });
    traps.push(cells[Math.floor(cells.length / 2)]!);
  }
}
const rooms = plan.storeys[0]!.rooms.length;
console.log(`tunnel-sim: ${PROTOTYPE_TUNNEL.id}, ${rooms} segments (${plan.underground!.junctions.length} junctions, ${plan.underground!.turns.length} turns, ${plan.underground!.chambers.length} chambers), ${RUNS} fights a case${PREPARED ? ", prepared" : ""}${HOLD ? ", holding" : ""}${TRAPS ? `, ${traps.length} traps` : ""}${DEFENDER_KIT ? `, the defender with ${DEFENDER_KIT.optics}/${DEFENDER_KIT.lamp}` : ""}`);
console.log("case      cleared repulsed standoff overext  minutes  attackers out  defenders out  out per defender  ms a turn");
for (const [att, def] of [[4, 1], [8, 1], [4, 4], [8, 4], [8, 8], [12, 4]] as const) {
  let cleared = 0, repulsed = 0, standoff = 0, over = 0, secs = 0, aOut = 0, dOut = 0, ms = 0, ticks = 0;
  const teams: string[][] = [];
  for (let k = 0; k < att; k++) { if (k % 4 === 0) teams.push([]); teams[teams.length - 1]!.push(`a${k + 1}`); }
  for (let r = 0; r < RUNS; r++) {
    const rng = new Rng(9001 + r);
    const defence = defaultDefence(plan, Array.from({ length: def }, (_, k) => `d${k + 1}`), rng, PREPARED);
    const f = new InteriorFight({ plan, attack: { entry: "door", grenades: true, teams }, defence, ...(HOLD ? { defenderFallback: "hold" as const } : {}), traps, ...(DEFENDER_KIT ? { kit: { RED: DEFENDER_KIT } } : {}) }, rng);
    const t0 = performance.now();
    while (!f.finished) { f.tick(); ticks++; }
    ms += performance.now() - t0;
    const res = f.result();
    if (res.outcome === "cleared") cleared++; else if (res.outcome === "repulsed") repulsed++; else standoff++;
    if (res.overExtended) over++;
    secs += res.seconds; aOut += res.attackers.out; dOut += res.defenders.out;
  }
  const pct = (v: number) => `${((100 * v) / RUNS).toFixed(0)}%`.padStart(7);
  console.log(`${`${att} v ${def}`.padEnd(9)} ${pct(cleared)} ${pct(repulsed)}  ${pct(standoff)} ${pct(over)} ${(secs / RUNS / 60).toFixed(1).padStart(8)} ${(aOut / RUNS).toFixed(2).padStart(14)} ${(dOut / RUNS).toFixed(2).padStart(14)} ${(aOut / Math.max(1, dOut)).toFixed(2).padStart(17)} ${((60 * ms) / ticks).toFixed(1).padStart(10)}`);
}
