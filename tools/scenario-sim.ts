/**
 * Run the headless scenario runner (src/sim/scenarioBattle.ts) and print a
 * Markdown table: a generated scenario, on its real ground, played many times
 * with no browser.
 *
 *   npm run scenario-sim -- --scenario telAzekaAssault --n 100
 *   npm run scenario-sim -- --scenario telAzekaAssault2 --drill western
 *   npm run scenario-sim -- --recon 1 --watch 1 --look 4 --wait-for-contact --aim 40   # a scout first (decisions 52-54)
 *   npm run scenario-sim -- --recon 2 --watch 1 --look 4 --wait-for-contact --scout-from vantage   # two scouts, each from an observation point
 *   npm run scenario-sim -- --recon 1 --watch 1 --look 4 --wait-for-contact --wait-in dead-ground   # the company waits out of sight
 *   npm run scenario-sim -- --drill doctrinal … --gate --rear-security   # rung A of the doctrine work, all of it
 *   npm run scenario-sim -- … --gate                 # assault only once the firefight is won (Battle Drill 2 steps 11-13)
 *   npm run scenario-sim -- … --gate --gate-held 0.5 --gate-reinforce 2 --gate-giveup 8   # the gate's four numbers
 *   npm run scenario-sim -- … --scout-from vantage  # the scouts watch from the spot that sees the objective from 350-550 m
 *   npm run scenario-sim -- … --target-first squads # the guns take squads before command groups (or: command)
 *   npm run scenario-sim -- --planning-error 0      # the plan on the truth, as before decision 51
 *   npm run scenario-sim -- --seed 11               # seeds from 11 (the browser runs used 11-18)
 *   npm run scenario-sim -- --no-counterattack      # the defender's reserve holds where it is (decision 60 off)
 *   npm run scenario-sim -- --no-counterattack-inside   # no counterattack inside the house (decision 104 off): the reserve fights outside only
 *   npm run scenario-sim -- --brief-reserves        # the attacker briefed on the defence with its reserves, as before decision 105
 *   npm run scenario-sim -- --no-breach             # the attacker names no breach squad and breaches no house (as before 2026-11-19)
 *   npm run scenario-sim -- --no-ammo               # nobody counts ammunition: every table before decision 127
 *   npm run scenario-sim -- … --smoke 4 --prep-fires  # the company screens its crossing with 4 smoke missions and fires its plan when nothing is sure
 *   npm run scenario-sim -- --no-defender-plan      # the defender registers no targets (every table before the twenty-eighth round)
 *   npm run scenario-sim -- --no-fire-support      # no side calls a mortar or a gun: a small-arms fight
 *   npm run scenario-sim -- --flat-suppression     # a burst suppresses a flat 10, as before rules decision 91
 *   npm run scenario-sim -- --shell-amounts        # every round adds its suppression in full, as before rules decision 92
 *   npm run scenario-sim -- --legacy-fire-plan     # both sides fire a mission on any sure mark until the missions are gone, as before rules decision 93
 *   npm run scenario-sim -- --quality BLUE=irregular/inexperienced   # a side's force quality (decision 83); RED=… too, comma-separated
 *   npm run scenario-sim -- --attack-plan entry=top,grenades=no   # each side's plan inside a building (decision 101)
 *   npm run scenario-sim -- --defence-plan storeys=1,windows=no,expects=above,hold
 *   npm run scenario-sim -- --browser-attack       # the attacker the browser plays (`ComputerAttacker`): its company plan and fire, in place of the flags above
 *   npm run scenario-sim -- --browser-attack --defend my-defence.json   # the defence's order (the author, 2026-12-24) against it
 *
 * Kept thin on purpose, like tools/balance-sim.ts: what is worth checking
 * lives in src/sim, where the suite runs it.
 */
import { SCENARIOS } from "../src/app/scenario.js";
import { DOCTRINAL_DRILL, PLAIN_SCRIPT, WESTERN_DRILL, type SquadDrill } from "../src/app/drill.js";
import { readFileSync } from "node:fs";
import { DEFAULT_FIRE_CHOICES, runScenario, type FirePlanChoices } from "../src/sim/scenarioBattle.js";
import { BROWSER_ATTACK_FIRE, BROWSER_ATTACK_PLAN } from "../src/app/computerSide.js";
import { isDefenceOrder, validateOrder, type DefenceOrder } from "../src/app/order.js";
import { platoonKey } from "../src/app/company.js";
import type { CompanyPlan } from "../src/app/company.js";
import type { CombatExperience, ForceQuality, ForceType, InteriorPlan, Side } from "../src/engine/index.js";

const args = process.argv.slice(2);
const value = (flag: string) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
const ids = (value("--scenario") ?? "telAzekaAssault,telAzekaAssault2").split(",");
const n = Number(value("--n") ?? 100);
const first = Number(value("--seed") ?? 1000);
const drills = { plain: PLAIN_SCRIPT, western: { ...WESTERN_DRILL }, doctrinal: { ...DOCTRINAL_DRILL } } as const;
// The doctrinal drill is the reference (the drill audit, 2026-10-21); plain is the untrained variant.
const drillName = (value("--drill") ?? "doctrinal") as keyof typeof drills;
const base = drills[drillName];
if (!base) throw new Error(`--drill: "${drillName}" is not one of ${Object.keys(drills).join(", ")}`);
const drill: SquadDrill = { ...base };
// The defender's squads fight by the same drill, its reserve's counterattack
// (rules decision 60) included unless switched off.
const defenderDrill: SquadDrill = args.includes("--no-counterattack") ? { ...drill, counterattack: null } : drill;
// How a scout bounds and looks is the drill's; which squads scout, from where,
// and when the rest go are the company commander's (src/app/company.ts).
if (value("--watch")) drill.scouting = { watchTurns: Number(value("--watch")) };
// Consolidating where it stands, not across on the far side (before decision 130): a measurement switch.
if (args.includes("--no-far-side") && drill.consolidate) {
  const { farSide: _far, ...rest } = drill.consolidate;
  drill.consolidate = rest;
}
// A limit of advance N metres past the objective (decision 130).
const loaM = value("--loa") === undefined ? undefined : Number(value("--loa"));
if (loaM !== undefined && !(loaM > 0)) throw new Error("--loa: metres past the objective, more than 0");
// To isolate the base-of-fire firing position (ATP 3-21.8 para 3-102).
if (args.includes("--no-firing-position")) delete drill.baseOfFirePosition;
// No breach squad and no breach (decisions 124–125, the computer's since 2026-11-19): a measurement switch.
if (args.includes("--no-breach")) delete drill.breach;
const recon = value("--recon");
// The attacker the browser plays (`ComputerAttacker`): its plan and fire, whatever the flags below say.
const browserAttack = args.includes("--browser-attack");
const companyFlags: CompanyPlan = {
  ...(recon
    ? {
        recon: {
          scouts: Number(recon),
          ...(value("--look") ? { lookTurns: Number(value("--look")) } : {}),
          ...(value("--scout-from") === "vantage" ? { scoutFrom: "vantage" as const } : {}),
        },
      }
    : {}),
  ...(value("--wait-in") === "dead-ground" ? { waitIn: "deadGround" as const } : {}),
  // The doctrinal gate on the assault (Battle Drill 2 steps 11-13).
  // --gate alone takes the defaults below; the four numbers are ours.
  ...(args.includes("--rear-security") ? { rearSecurity: true } : {}),
  ...(args.includes("--scouts-support") ? { scoutsSupport: true } : {}),
  ...(args.includes("--gate")
    ? {
        suppressionGate: {
          heldWhileShare: Number(value("--gate-held") ?? 0.34),
          enemyHeldShare: Number(value("--gate-enemy") ?? 0.5),
          contactWithin: Number(value("--gate-contact") ?? 400),
          reinforceAfter: Number(value("--gate-reinforce") ?? 3),
          giveUpAfter: Number(value("--gate-giveup") ?? 12),
        },
      }
    : {}),
};
const company: CompanyPlan = browserAttack ? BROWSER_ATTACK_PLAN : companyFlags;
const fireFlags: FirePlanChoices = {
  ...DEFAULT_FIRE_CHOICES,
  ...(value("--planning-error") !== undefined ? { planningError: Number(value("--planning-error")) } : {}),
  ...(args.includes("--no-register") ? { register: false } : {}),
  ...(args.includes("--wait-for-contact") ? { waitForContact: true } : {}),
  ...(value("--aim") ? { aimWithin: Number(value("--aim")) } : {}),
  ...(value("--smoke") ? { smokeMissions: Number(value("--smoke")) } : {}),
  ...(args.includes("--prep-fires") ? { prepFires: true } : {}),
  ...(args.includes("--legacy-fire-plan") ? { legacyFirePlan: true } : {}),
  ...(value("--target-first") === "squads" || value("--target-first") === "command"
    ? { targetFirst: value("--target-first") as "squads" | "command" }
    : {}),
};
const fire: FirePlanChoices = browserAttack ? BROWSER_ATTACK_FIRE : fireFlags;
// `--defend <file>`: the defence's order (the author, 2026-12-24), checked as the browser checks it before it plays.
const defendFile = value("--defend");
const defenceOrder: DefenceOrder | undefined = defendFile ? JSON.parse(readFileSync(defendFile, "utf8")) : undefined;
if (defenceOrder && !isDefenceOrder(defenceOrder)) throw new Error(`--defend: ${defendFile} is not the defence's order (mission.task "defend")`);

// `--quality BLUE=elite/veryExperienced,RED=irregular/experienced`: a side's cell of the force-quality matrix.
const TYPES: readonly ForceType[] = ["irregular", "regular", "elite"];
const EXPERIENCE: readonly CombatExperience[] = ["inexperienced", "experienced", "veryExperienced"];
const quality: Partial<Record<Side, ForceQuality>> = {};
for (const part of value("--quality")?.split(",") ?? []) {
  const [side, cell] = part.split("=");
  const [type, experience] = (cell ?? "").split("/");
  if ((side !== "BLUE" && side !== "RED") || !TYPES.includes(type as ForceType) || !EXPERIENCE.includes(experience as CombatExperience)) {
    throw new Error(`--quality: "${part}" is not SIDE=type/experience, type one of ${TYPES.join(", ")}, experience one of ${EXPERIENCE.join(", ")}`);
  }
  if (quality[side]) throw new Error(`--quality: ${side} is given twice`);
  quality[side] = { type: type as ForceType, experience: experience as CombatExperience };
}

// `--attack-plan entry=top,grenades=no` and `--defence-plan storeys=1,windows=no,expects=above,hold`:
// each side's plan for a fight inside a building (rules decision 101), given to every infantry force of it.
function interiorPlan(flag: string): InteriorPlan | undefined {
  const text = value(flag);
  if (text === undefined) return undefined;
  const plan: InteriorPlan = {};
  for (const part of text.split(",")) {
    const [k, v] = part.split("=");
    if (k === "entry" && (v === "door" || v === "top" || v === "stair")) plan.entry = v;
    else if (k === "grenades" && (v === "yes" || v === "no")) plan.grenades = v === "yes";
    else if (k === "storeys" && v) plan.holdStoreys = v.split("+").map(Number);
    else if (k === "windows" && (v === "yes" || v === "no")) plan.atWindows = v === "yes";
    else if (k === "expects" && (v === "below" || v === "above")) plan.expects = v;
    else if (k === "hold" && v === undefined) plan.fallBack = false;
    else if (k === "fallback" && v === undefined) plan.fallBack = true;
    else throw new Error(`${flag}: "${part}" is not one of entry=door|top|stair, grenades=yes|no, storeys=0+1, windows=yes|no, expects=below|above, hold, fallback`);
  }
  return plan;
}
/** `--defender-disengage loss=0.5,back=150` (decision 107). */
function disengagePlan(): { lossShare?: number; line?: number; back: number } | undefined {
  const text = value("--defender-disengage");
  if (text === undefined) return undefined;
  const kv = Object.fromEntries(text.split(",").map((p) => p.split("=")));
  const lossShare = kv.loss === undefined ? undefined : Number(kv.loss), line = kv.line === undefined ? undefined : Number(kv.line), back = Number(kv.back);
  const ok = (lossShare === undefined || (lossShare > 0 && lossShare <= 1)) && (line === undefined || line > 0) && (lossShare !== undefined || line !== undefined) && back > 0;
  if (!ok) throw new Error('--defender-disengage: "loss=<0..1>,line=<metres in front>,back=<metres>", a loss or a line');
  return { ...(lossShare !== undefined ? { lossShare } : {}), ...(line !== undefined ? { line } : {}), back };
}
const disengage = disengagePlan();
const attackPlan = interiorPlan("--attack-plan");
const defencePlan = interiorPlan("--defence-plan");

console.log(`${n} battles a scenario from seed ${first}, ${drill.name}${browserAttack ? ", the browser's attacker" : ""}${defendFile ? `, the defence's order ${defendFile}` : ""}${defenderDrill.counterattack ? "" : ", no counterattack"}${args.includes("--no-counterattack-inside") ? ", no counterattack inside" : ""}${args.includes("--brief-reserves") ? ", briefed on the reserves too" : ""}${args.includes("--no-breach") ? ", no breach" : ""}${args.includes("--no-ammo") ? ", no ammunition counted" : ""}${args.includes("--no-far-side") ? ", consolidating where it stands" : ""}${loaM !== undefined ? `, limit of advance ${loaM} m past the objective` : ""}${args.includes("--no-defender-plan") ? ", no defender fire plan" : ""}, company ${JSON.stringify(company)}, fire ${JSON.stringify(fire)}${value("--quality") ? `, quality ${value("--quality")}` : ""}${args.includes("--no-fire-support") ? ", no fire support" : ""}${args.includes("--flat-suppression") ? ", flat suppression (before decision 91)" : ""}${args.includes("--shell-amounts") ? ", shell suppression as amounts (before decision 92)" : ""}${attackPlan ? `, attack plan ${JSON.stringify(attackPlan)}` : ""}${defencePlan ? `, defence plan ${JSON.stringify(defencePlan)}` : ""}\n`);
console.log("| Scenario | Attacker wins | Defender wins (out of time) | Draws | Turns (median) | Attacker down | Defender down | Out by HE | Down while waiting (median) | Counterattacked (held at end) |");
console.log("|---|---|---|---|---|---|---|---|---|---|");
const urban: string[] = [];
const scores: string[] = [];
for (const id of ids) {
  const listing = SCENARIOS.find((s) => s.id === id);
  if (!listing) throw new Error(`--scenario: "${id}" is not one of ${SCENARIOS.map((s) => s.id).join(", ")}`);
  const seeds = Array.from({ length: n }, (_, i) => first + i);
  if (defenceOrder) {
    const g = listing.build(first).game;
    const att = g.attackers[0] ?? "BLUE";
    const def = att === "BLUE" ? "RED" : "BLUE";
    const platoons = [...new Set(g.units.filter((u) => u.side === def && u.kind !== "command").map((u) => platoonKey(u.id)))];
    const problems = validateOrder(defenceOrder, platoons, undefined, undefined, g.units.filter((u) => u.side === att).map((u) => u.position));
    if (problems.length) throw new Error(`--defend: the order does not play on ${id}: ${problems.map((p) => p.text).join("; ")}`);
  }
  const s = runScenario(listing, seeds, { ...(defenceOrder ? { defenceOrder } : {}), drill, defenderDrill, company, fire, quality, ...(loaM !== undefined ? { limitOfAdvanceM: loaM } : {}), ...(args.includes("--no-fire-support") ? { fireSupport: false } : {}), ...(args.includes("--no-counterattack-inside") ? { counterattackInside: false } : {}), ...(args.includes("--no-ammo") ? { ammunition: false } : {}), ...(args.includes("--brief-reserves") ? { briefReserves: true } : {}), ...(args.includes("--flat-suppression") ? { suppressionByVolume: false } : {}), ...(args.includes("--shell-amounts") ? { suppressionByChance: false } : {}), ...(args.includes("--no-defender-plan") ? { defenderFirePlan: false } : {}), ...(value("--time-limit") ? { timeLimit: Number(value("--time-limit")) } : {}), ...(disengage ? { disengage } : {}), ...(value("--quality-off") ? { qualityOff: value("--quality-off")!.split(",") as ("gap" | "grenades" | "breakpoint")[] } : {}), ...(attackPlan || defencePlan ? { interiorPlans: { ...(attackPlan ? { attack: attackPlan } : {}), ...(defencePlan ? { defence: defencePlan } : {}) } } : {}) });
  const pct = (x: number) => `${Math.round((100 * x) / s.battles)}%`;
  const r = (x: number) => `${Math.round(x)}%`;
  console.log(`| ${id} | ${pct(s.attackerWins)} | ${pct(s.defenderWins)} (${pct(s.outOfTime)}) | ${pct(s.draws)} | ${s.medianTurns} | ${r(s.attackerDownPct)} | ${r(s.defenderDownPct)} | ${r(s.explosivePct)} | ${s.medianDownWhileWaiting} | ${pct(s.counterattacked)} (${pct(s.retaken)}) |`);
  scores.push(`| ${id} | ${s.attackerScore.toFixed(1)} | ${s.defenderScore.toFixed(1)} |`);
  // `--delay-until <turn>`: the defender's score were its mission a delay — not beaten before that turn (a measurement).
  const delayUntil = value("--delay-until");
  if (delayUntil !== undefined) {
    const until = Number(delayUntil);
    const att = listing.build(first).game.attackers[0] ?? "BLUE";
    const def = att === "BLUE" ? "RED" : "BLUE";
    // Held: the defender won, or the battle was still going when turn `until` closed — not a draw.
    const holds = (r: (typeof s.results)[number]) => r.winner === def || (r.winner !== "draw" && r.turns > until);
    const held = s.results.filter(holds);
    const mean = s.results.reduce((t, r) => {
      const sc = r.score?.[def];
      return t + (sc ? (holds(r) ? 100 : 0) + sc.men + sc.time : 0);
    }, 0) / s.results.length;
    scores.push(`| ${id}, a delay until turn ${until} | — | ${mean.toFixed(1)} (held ${held.length} of ${s.results.length}) |`);
  }
  const u = s.urban;
  const f = (x: number) => x.toFixed(1);
  if (u.damaged + u.rubble + u.windowCriticals + u.roofCriticals + u.vehicles > 0) {
    urban.push(`| ${id} | ${f(u.damaged)} | ${f(u.rubble)} | ${f(u.windowCriticals)} | ${f(u.roofCriticals)} | ${f(u.crushed)} | ${u.vehicles ? `${Math.round(u.attackerVehiclesOutPct)}% / ${Math.round(u.defenderVehiclesOutPct)}%` : "—"} |`);
  }
}
// Each side's mean score a battle (decision 108): mission 100, men up to 40, time up to 30.
console.log("");
console.log("| Scenario | Score, attacker | Score, defender |");
console.log("|---|---|---|");
for (const line of scores) console.log(line);
// Buildings and vehicles (decisions 76–78): means a battle, where the scenario has any.
if (urban.length) {
  console.log("\n| Scenario | Buildings damaged | Rubble | Window / slit criticals | Roof criticals | Men buried | Vehicles out (attacker / defender) |");
  console.log("|---|---|---|---|---|---|---|");
  for (const line of urban) console.log(line);
}
