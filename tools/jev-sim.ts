/**
 * Play the attacking company commander yourself — as Jev will, or as an
 * agent standing in for Jev in testing — through typed questions
 * (src/sim/companyQuestions.ts), on a scenario's real ground.
 *
 * A battle is its seed and the answers given so far: each run replays them
 * and stops at the next question, which it prints with the commander's
 * picture of the battle. Append the chosen option's id to the answers file
 * and run again, until the battle ends. Nothing is kept between runs but the
 * answers file, so a battle can be re-examined from any point.
 *
 *   npm run jev-sim -- --scenario telAzekaAssault --seed 11 --answers answers.json
 *   npm run jev-sim -- --seed 11 --answers answers.json --json    # the question as JSON
 *
 * Exit status: 0 the battle ended (RESULT printed), 3 a question is waiting,
 * 2 an answer in the file is not one of its question's options.
 *
 * **With Jev itself** (`--jev`, backlog 15): Jev answers every question, and
 * whole battles are played, from `--seed` for `--n` seeds. Needs
 * `TYPESAFE_API_KEY` in the environment and `api.typesafe.ai` reachable.
 * Each battle's answers and its log (every question, answer, confidence,
 * model, question-set version and the call's time) go to `--out` (default
 * `jev-runs/`, not committed); the answers file replays the battle through
 * this tool without Jev (`--answers`).
 *
 *   npm run jev-sim -- --jev --seed 1000 --n 10
 *   npm run jev-sim -- --jev --model jev-latest --out /tmp/jev
 *   npm run jev-sim -- --jev --framing plain          # how the questions are framed (src/sim/jev.ts; default mission)
 *
 * **A rule in Jev's place** (`--rule`): the scripted commander's choices given
 * as answers — three scouts, wait in dead ground, go after four turns with the
 * enemy in sight, every platoon assaulting, fire on what the scouts hold in
 * sight and sure to 40 m, squads first. It says what the questions can reach without Jev,
 * so Jev's results can be read against it; `--rule bound,holdshort` also
 * bounds by platoon and holds short under the fires, as Jev chooses to, and
 * `holdfire` holds the mortars until the company goes.
 *
 *   npm run jev-sim -- --rule --seed 1000 --n 20
 *
 * **A Claude model in Jev's place** (`--claude <model>`, `src/sim/claude.ts`):
 * the same questions, answered by the Anthropic API. Needs
 * `JEV_ANTHROPIC_API_KEY` (or `ANTHROPIC_API_KEY`) and `api.anthropic.com`
 * reachable; `--effort` sets how hard it thinks where the model takes it.
 *
 *   npm run jev-sim -- --claude claude-haiku-4-5 --seed 1000 --n 20
 *   npm run jev-sim -- --claude claude-sonnet-5-5 --effort low --seed 1000 --n 20
 *
 * **An order, a plan and a memory** (docs/balance.md, thirty-sixth round):
 * `--order` gives the commander the scenario's OPORD from battalion
 * (`src/sim/opord.ts`; for Jev, `--framing order`); with a Claude model,
 * `--plan` has it write its own plan before the first question and carry it
 * in every call, and `--memory` carries the battle's decisions so far with
 * their reasons. The plan is logged with the battle.
 *
 *   npm run jev-sim -- --claude claude-opus-5-5 --order --plan --memory --seed 1000 --n 20
 *
 * `--conversation` plays the battle as one append-only conversation with its
 * tail cached (`claude.ts`): the commander sees its earlier pictures, not
 * one-line summaries, and every call's earlier turns are read from cache.
 * `--updates` (with it implied) sends the whole picture only when much of
 * it changed, and what changed otherwise (`pictureFor`).
 *   npm run jev-sim -- --jev --framing order --seed 1000 --n 20
 *
 * **A company order** (`--opord`, OPORD mode, decisions 126 and 128): the
 * order compiled to a commander (`src/sim/orderCommander.ts`) answers the
 * questions — from a JSON file (`src/app/order.ts`'s `CompanyOrder`), or one
 * of the reference plans written as orders by its letter (`ref:A`, `ref:A+flank`,
 * `ref:B`, `ref:E`, `ref:D`, `ref:A+moveup`, `ref:B+moveup`, `ref:C`;
 * `src/sim/referenceOrders.ts`). The log carries the order and every answer
 * the order did not give, taken by the intent. `--opord parity` holds every
 * reference order to its `--rule` form, question by question, over `--n` seeds.
 *
 *   npm run jev-sim -- --opord ref:B --seed 1000 --n 20
 *   npm run jev-sim -- --opord my-order.json --seed 1000 --n 20
 *   npm run jev-sim -- --opord parity --seed 1000 --n 20
 *
 * `--drawn` plays the order as "start from the game's suggestions" writes it
 * (decision 134, step 2; `drawSuggestions`): every measure its form gives —
 * the objective, the limit of advance, the boundary, the sectors, the flank's
 * checkpoint, the assault position, the hold-short line — drawn on the chart where the game puts it on each
 * seed's ground, and the drawn form acted on in the form's place.
 *   npm run jev-sim -- --opord ref:B --drawn --seed 1000 --n 200
 *
 * `--tally` (with `--opord`) plays each battle once, the order answering as
 * it is asked, and prints the cell's figures only — no per-battle answers or
 * logs, which cost a replay of the battle for every question. For measuring
 * a cell of hundreds of battles.
 *   npm run jev-sim -- --opord ref:B --drawn --tally --seed 1000 --n 200
 *
 * `--ld <metres>` (with `--opord`) draws a line of departure on the chart
 * (decision 134, step 4): straight, square to the line of attack, 900 m
 * long, this far ahead of the company's foremost force on each seed's ground.
 * The main body waits behind it until H-hour. With or without `--drawn`.
 *   npm run jev-sim -- --opord ref:A --ld 150 --tally --seed 1000 --n 200
 *
 * `--pl <metres>` (with `--opord`) draws a phase line on the chart in the same
 * way (decision 134, step 4), and `--hold <allUp|enemyFound|onOrder|a turn>`
 * a halt at it; `onOrder` is given its word the turn after the company halts.
 *   npm run jev-sim -- --opord ref:A --pl 400 --hold allUp --tally --seed 1000 --n 200
 * `--axis <metres>` draws the company an axis of advance from its foremost
 * force to the objective, its middle bent that far to the left (0: straight),
 * `--axis-width` wide (400 unless given), going by every enemy outside it or
 * only up to `--bypass <team|squad>` (decision 134, step 4):
 *   npm run jev-sim -- --opord ref:A --axis 0 --axis-width 200 --tally --seed 1000 --n 200
 * `--axis-of <platoon|squad|a unit's name>` draws one for each platoon, each
 * squad or that unit, from its own front, in place of the company's (as wide
 * as the battle chart draws that unit's, unless given). They meet at the objective, or, with
 * `--axis-spread <0 to 1>`, end that share of their distance apart at the
 * start (1: side by side all the way):
 *   npm run jev-sim -- --opord ref:A --axis 0 --axis-of platoon --axis-spread 1 --tally --seed 1000 --n 200
 * `--direction` draws the same lines as directions of attack, not axes: a route
 * its unit's own width, and nobody gone by (FM 3-90 para A-51).
 * `--abf <platoon>[:<m short>[:<m left>]]` gives that platoon the attack-by-fire
 * task and draws its position, 120 by 80 m, centred that far short of the
 * objective and to its left (300 and 0 unless given), in place of any
 * support-by-fire position of its (decision 134, step 4):
 *   npm run jev-sim -- --opord ref:D --abf BLUE-1:300 --tally --seed 1000 --n 200
 * `--trp <m past the objective>:<m left>[,…]` draws target reference points
 * there, each registered for every tube beside the plan's own (decision 134,
 * step 4):
 *   npm run jev-sim -- --opord ref:A --trp 150:0,0:250 --tally --seed 1000 --n 200
 * `--tl <m short of the objective>[:<weapon>][,…]` draws trigger lines there,
 * square to the line of attack, each lifting that weapon's fires (lightMortar,
 * mortar or artillery) or, with none, every one, as the assault crosses it
 * (decision 134, step 4):
 *   npm run jev-sim -- --opord ref:B --tl 250 --tally --seed 1000 --n 200
 * `--fscm <type>:<m short of the objective>[:<half side>][,…]` draws fire
 * support coordination measures there (decision 128): a line type square to
 * the line of attack, an area type a square centred there, its half side
 * 150 m unless given (a line type takes none):
 *   npm run jev-sim -- --opord ref:A --fscm coordinatedFireLine:300 --tally --seed 1000 --n 200
 * `--pld <metres>` draws a probable line of deployment that far short of the
 * objective, square to the line of attack (ATP 3-21.10 para 2-166):
 *   npm run jev-sim -- --opord ref:B --pld 300 --tally --seed 1000 --n 200
 *
 * `--trace` (with `--opord`) plays each battle once, as `--tally` does, and
 * prints it turn by turn (`src/sim/battleTrace.ts`): the defender's real
 * positions, whether the company holds or goes, the men down on each side and
 * who was hit since the line before (and where that force stands), a side
 * broken, and where each squad waited; the END line gives the battle's own
 * count, the last turn's summary phase included.
 * For finding why a cell moved; the battle is the same traced or not.
 *   npm run jev-sim -- --opord ref:A --ld 150 --trace --seed 1003 --n 1
 */
import "./env.js";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { TypeSafeClient } from "@typesafe-ai/sdk";
import { SCENARIOS } from "../src/app/scenario.js";
import { PLAIN_SCRIPT, REFERENCE_DRILL, WESTERN_DRILL } from "../src/app/drill.js";
import { DEFAULT_FIRE_CHOICES, runScenarioBattle } from "../src/sim/scenarioBattle.js";
import { NeedAnswer, fromAnswers } from "../src/app/companyQuestions.js";
import { JEV_FRAMINGS, jevAsker, playWithAsker, type Asker, type JevFraming } from "../src/sim/jev.js";
import { claudeCommander, type ClaudeAskerOptions } from "../src/sim/claude.js";
import { ORDERS } from "../src/sim/opord.js";
import { ruleDecide } from "../src/app/ruleCommander.js";
import { orderDecider, type IntentNote } from "../src/app/orderCommander.js";
import { REFERENCE_ORDERS } from "../src/app/referenceOrders.js";
import { FSCM_LINES, FSCM_TYPE_LIST, TRIGGER_WEAPONS, TRPS_A_COMPANY, type FscmType, type TriggerWeapon, boundaryLanes, drawnGeometry, drawnOnlyMeasures, isHoldRelease, measuresInForce, sectorsOfFire, type CompanyOrder } from "../src/app/order.js";
import { platoonKey, triggerWeaponsOf } from "../src/app/company.js";
import { PLATOON_AXIS_WIDTH_M, SQUAD_AXIS_WIDTH_M, axisWidthM, type ChartMeasure } from "../src/app/chart.js";
import { chainOf, superiorOf } from "../src/app/unitTree.js";
import { BYPASS_SIZES, type BypassSize } from "../src/app/axisOfAdvance.js";
import { choicesOf, drawSuggestions, orderOf } from "../src/app/orderForm.js";
import { orderGround } from "../src/app/orderedAttacker.js";
import { battleTracer } from "../src/sim/battleTrace.js";

const args = process.argv.slice(2);
// `--trace`: each battle turn by turn (`battleTrace.ts`), with --opord, a battle once as --tally plays it.
const trace = args.includes("--trace");
const value = (flag: string) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
const id = value("--scenario") ?? "telAzekaAssault";
const listing = SCENARIOS.find((s) => s.id === id);
if (!listing) throw new Error(`--scenario: "${id}" is not one of ${SCENARIOS.map((s) => s.id).join(", ")}`);
const seed = Number(value("--seed") ?? 11);
const file = value("--answers");
const answers: string[] = file && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
// The reference drill unless asked for another (the drill audit, 2026-10-21): plain is the untrained variant.
const drillArg = value("--drill") ?? "reference";
const drillBase = drillArg === "western" ? WESTERN_DRILL : drillArg === "plain" ? PLAIN_SCRIPT : drillArg === "reference" ? REFERENCE_DRILL : undefined;
if (!drillBase) throw new Error(`--drill: "${drillArg}" is not one of reference, plain, western`);
const drillWatching = { ...drillBase, scouting: { watchTurns: 1 } };
// Consolidating where it stands, not across on the far side (before decision 130): a measurement switch.
const drill =
  args.includes("--no-far-side") && drillWatching.consolidate
    ? { ...drillWatching, consolidate: { nothingWithin: drillWatching.consolidate.nothingWithin, arc: drillWatching.consolidate.arc } }
    : drillWatching;
// A limit of advance N metres past the objective (decision 130); an order's own, given one, is its.
const loaArg = value("--loa") === undefined ? undefined : Number(value("--loa"));
if (loaArg !== undefined && !(loaArg > 0)) throw new Error("--loa: metres past the objective, more than 0");
// Sectors of fire (decision 131), `--sectors BLUE-1=west,BLUE-2=east`: each platoon's primary half; an order's own, given one, are its.
const sectorsArg = value("--sectors");
const sectorPairs = sectorsArg === undefined ? undefined : sectorsArg.split(",").map((kv) => kv.split("="));
if (sectorPairs?.some(([k, v]) => !k || (v !== "west" && v !== "east"))) throw new Error('--sectors: platoon=west or platoon=east, comma-separated');
const sectorsCli = sectorPairs ? (Object.fromEntries(sectorPairs) as Record<string, "west" | "east">) : undefined;
// …on platoons the attacker has, on every path: a misspelt one would play an unsectored battle without a word.
function checkSectors(sectors: Readonly<Record<string, string>>, flag = "--sectors"): void {
  const have = platoonsOf(Number(value("--seed") ?? 11));
  const missing = Object.keys(sectors).filter((k) => !have.includes(k));
  if (missing.length) throw new Error(`${flag}: the attacker has no platoon ${missing.join(", ")} (it has ${have.join(", ")})`);
}
if (sectorsCli) checkSectors(sectorsCli);
// A boundary (decision 132), `--boundary BLUE-1=west,BLUE-2=east`, and how its requests are answered (`--boundary-requests grant|refuse`, refused by default).
const boundaryArg = value("--boundary");
const lanePairs = boundaryArg === undefined ? undefined : boundaryArg.split(",").map((kv) => kv.split("="));
if (lanePairs?.some(([k, v]) => !k || (v !== "west" && v !== "east"))) throw new Error("--boundary: platoon=west or platoon=east, comma-separated");
const boundaryCli = lanePairs ? (Object.fromEntries(lanePairs) as Record<string, "west" | "east">) : undefined;
if (boundaryCli) checkSectors(boundaryCli, "--boundary");
const boundaryRequests = value("--boundary-requests") ?? "refuse";
if (boundaryRequests !== "grant" && boundaryRequests !== "refuse") throw new Error("--boundary-requests: grant or refuse");
/** The sectors as a run's record words them. */
const sectorWords = (sectors: Readonly<Record<string, string>>): string => Object.entries(sectors).map(([k, v]) => `${k}=${v}`).join(",");
const decide = fromAnswers(answers);
// Where the scripted defender registers its mortars (`--defender-plan`): dead ground (the default), open ground, or nothing.
const defenderPlan = value("--defender-plan") ?? "dead";
if (!["dead", "open", "none"].includes(defenderPlan)) throw new Error(`--defender-plan: "${defenderPlan}" is not one of dead, open, none`);
const defenderFirePlan = defenderPlan === "none" ? false : defenderPlan === "open" ? ("open" as const) : true;
// Fire on the move (`--fire-on-the-move 0.5`): a force that moved fires at that factor of its hit chance.
const fireOnTheMove = value("--fire-on-the-move") === undefined ? undefined : Number(value("--fire-on-the-move"));
if (fireOnTheMove !== undefined && !(fireOnTheMove > 0 && fireOnTheMove <= 1)) throw new Error("--fire-on-the-move: a factor in (0, 1]");
// The attacker's breakpoint (`--attacker-breakpoint 0.3`): the share of its men down, broken or fled at which the attack is called off.
const attackerBreakpoint = value("--attacker-breakpoint") === undefined ? undefined : Number(value("--attacker-breakpoint"));
if (attackerBreakpoint !== undefined && !(attackerBreakpoint > 0 && attackerBreakpoint < 1)) throw new Error("--attacker-breakpoint: a share in (0, 1)");
const engine = {
  defenderFirePlan,
  ...(loaArg !== undefined ? { limitOfAdvanceM: loaArg } : {}),
  ...(sectorsCli ? { sectors: sectorsCli } : {}),
  ...(boundaryCli ? { boundary: boundaryCli } : {}),
  boundaryRequests: boundaryRequests as "grant" | "refuse",
  // The mission's deadline in place of the scenario's (decision 58): a measurement switch.
  ...(value("--time-limit") ? { timeLimit: Number(value("--time-limit")) } : {}),
  // The drill's covered routes and arriving together (balance.md, forty-fifth round), on unless turned off.
  ...(args.includes("--no-covered") ? { coveredRoutes: false } : {}),
  ...(args.includes("--no-together") ? { arriveTogether: false } : {}),
  // No reinforcement ever comes (decision 122): a measurement switch.
  ...(args.includes("--no-reinforcement") ? { reinforcements: false as const } : {}),
  // The attacker briefed on the defence with its reserves, as before decision 105: a measurement switch.
  ...(args.includes("--brief-reserves") ? { briefReserves: true as const } : {}),
  // Small arms hit only what they are aimed at, as before decision 133: a measurement switch.
  ...(args.includes("--no-friendly-fire") ? { friendlyFire: false as const } : {}),
  ...(fireOnTheMove !== undefined ? { fireOnTheMove } : {}),
  ...(attackerBreakpoint !== undefined ? { attackerBreakpoint } : {}),
};

const opordArg = value("--opord");
if (opordArg === "parity") {
  // Every reference order against its --rule form, question by question (decision 126).
  const n = Number(value("--n") ?? 1);
  let bad = 0;
  for (const r of REFERENCE_ORDERS) {
    let asked = 0;
    let first: string | undefined;
    for (let s = seed; s < seed + n; s++) {
      const rule = ruleDecide(new Set(r.rule));
      const order = orderDecider(r.order, platoonsOf(s), undefined, weaponsOf(s));
      runScenarioBattle(listing, s, {
        drill, fire: DEFAULT_FIRE_CHOICES, ...engine,
        decide: (q) => {
          const a = rule(q);
          const b = order(q);
          if (a !== b && !first) first = `seed ${s}, ${q.id}: the rule ${a}, the order ${b}`;
          asked++;
          return a;
        },
      });
    }
    if (first) bad++;
    console.log(`${first ? "DIFFERS" : "SAME   "} ${r.name} (--rule ${r.rule.join(",") || "-"}): ${asked} questions over ${n} battles${first ? `; first: ${first}` : ""}`);
  }
  console.log(bad ? `PARITY FAILED: ${bad} of ${REFERENCE_ORDERS.length} orders differ from their rule form.` : `PARITY: all ${REFERENCE_ORDERS.length} orders answer as their rule form on ${id}, seeds ${seed}-${seed + n - 1}.`);
  process.exit(bad ? 1 : 0);
}

/** The weapons the attacker's trigger lines may lift (`triggerWeaponsOf`), as the browser's order check reads them. */
function weaponsOf(s: number): TriggerWeapon[] {
  const g = listing!.build(s).game;
  return triggerWeaponsOf(g, g.attackers[0] ?? "BLUE");
}

/** The side's platoons, as the order names them. */
function platoonsOf(s: number): string[] {
  const g = listing!.build(s).game;
  const side = g.attackers[0] ?? "BLUE";
  return [...new Set(g.units.filter((u) => u.side === side && u.kind !== "command").map((u) => platoonKey(u.id)))];
}

if (args.includes("--jev") || args.includes("--rule") || args.includes("--claude") || opordArg) {
  // A commander for each battle: a Claude model with a plan or a memory keeps state between questions.
  let commander: (s?: number) => { ask: Asker; plan?: () => string | undefined; notes?: () => IntentNote[] };
  let framing = "rule";
  const order = ORDERS[id];
  let written: CompanyOrder | undefined;
  let orderLoa: { order?: CompanyOrder } = {};
  // `--drawn`: the order's form drawn on the chart on each seed's own ground (the tasking's place for the enemy differs by seed).
  const drawnForm = args.includes("--drawn");
  if (drawnForm && !opordArg) throw new Error("--drawn: goes with --opord, an order to draw");
  const drawnOrder = (o: CompanyOrder, s: number): CompanyOrder => {
    const choices = choicesOf(o);
    if (!choices) throw new Error("--drawn: the order is not one the order form writes");
    const built = listing.build(s);
    const ground = orderGround(built.game, o.side, built, built.reserves ?? []);
    const chart = drawSuggestions(ground, choices, { width: built.mapWidth, height: built.mapHeight });
    return orderOf({ ...choices, chart }, o.scenario, o.side, o.mission.byTurn);
  };
  // `--ld <metres>`: a line of departure drawn that far ahead of the company's foremost force, square to the line of attack.
  const ldM = value("--ld") !== undefined ? Number(value("--ld")) : undefined;
  if (ldM !== undefined && (!opordArg || !Number.isFinite(ldM))) throw new Error("--ld: a distance in metres, with --opord");
  // `--pl <metres>`, `--hold <release>`: a phase line drawn the same way, and what releases a halt at it.
  const plM = value("--pl") !== undefined ? Number(value("--pl")) : undefined;
  if (plM !== undefined && (!opordArg || !Number.isFinite(plM))) throw new Error("--pl: a distance in metres, with --opord");
  const holdArg = value("--hold");
  const holdUntil: unknown = holdArg === undefined ? undefined : /^\d+$/.test(holdArg) ? { when: "turn", turn: Number(holdArg) } : { when: holdArg };
  if (holdUntil !== undefined && (plM === undefined || !isHoldRelease(holdUntil))) throw new Error("--hold: allUp, enemyFound, onOrder or a turn, with --pl");
  // `--axis <metres>`, `--axis-width <metres>`, `--bypass team|squad`: a company axis of advance from its foremost force to the objective,
  // its middle bent that far to the left of the line of attack (negative: right; 0: straight).
  const axisM = value("--axis") !== undefined ? Number(value("--axis")) : undefined;
  // `--axis-of platoon|squad|<unit>`, `--axis-spread <0..1>`: each such unit's own, from its front; how far apart they end, as a share of how they start.
  const axisOf = value("--axis-of");
  const axisSpread = Number(value("--axis-spread") ?? 0);
  if (axisOf !== undefined && axisM === undefined) throw new Error("--axis-of: a unit's axis, with --axis");
  if (value("--axis-spread") !== undefined && (axisOf === undefined || !(axisSpread >= 0 && axisSpread <= 1))) throw new Error("--axis-spread: 0 to 1, with --axis-of");
  const axisWidth = Number(value("--axis-width") ?? (axisOf === "platoon" ? PLATOON_AXIS_WIDTH_M : axisOf === "squad" ? SQUAD_AXIS_WIDTH_M : axisWidthM({ unit: axisOf })));
  const bypass = value("--bypass");
  // `--direction`: the same line drawn as a direction of attack, not an axis; its width is its unit's own.
  const direction = args.includes("--direction");
  if (direction && (axisM === undefined || bypass !== undefined || value("--axis-width") !== undefined)) throw new Error("--direction: with --axis, and no --axis-width or --bypass");
  if (axisM !== undefined && (!opordArg || !Number.isFinite(axisM) || !(axisWidth > 0))) throw new Error("--axis: a distance in metres, with --opord");
  if (bypass !== undefined && (axisM === undefined || !(BYPASS_SIZES as readonly string[]).includes(bypass))) throw new Error(`--bypass: ${BYPASS_SIZES.join(" or ")}, with --axis`);
  // `--pld <metres>`: a probable line of deployment, that far short of the objective.
  const pldM = value("--pld") !== undefined ? Number(value("--pld")) : undefined;
  if (pldM !== undefined && (!opordArg || !Number.isFinite(pldM))) throw new Error("--pld: a distance in metres short of the objective, with --opord");
  // `--abf <platoon>[:<m short>[:<m left>]]`: that platoon attacks by fire from a position drawn there.
  const abfArg = value("--abf");
  const [abfPlatoon, abfShort = "300", abfLeft = "0"] = abfArg?.split(":") ?? [];
  if (abfArg !== undefined && (!opordArg || !abfPlatoon || !Number.isFinite(Number(abfShort)) || !Number.isFinite(Number(abfLeft))))
    throw new Error("--abf: <platoon>[:<m short of the objective>[:<m left>]], with --opord");
  // `--trp <m past>:<m left>[,…]`: target reference points, measured from the objective along the attack.
  const trpArg = value("--trp");
  const trpParts = (trpArg ?? "").split(",").filter(Boolean).map((p) => p.split(":"));
  // An empty part is no figure (`Number("")` is 0), and a point past the company's registered ones is drawn only: refused, not run as another battle.
  if (trpArg !== undefined && (!opordArg || !trpParts.length || trpParts.length > TRPS_A_COMPANY || trpParts.some((p) => p.length !== 2 || p.some((x) => x.trim() === "" || !Number.isFinite(Number(x))))))
    throw new Error(`--trp: <m past the objective>:<m left>[,…], at most ${TRPS_A_COMPANY}, with --opord`);
  const trpAt = trpParts.map((p) => p.map(Number));
  // `--tl <m short>[:<weapon>][,…]`: trigger lines, measured short of the objective along the attack.
  const tlArg = value("--tl");
  const tlParts = (tlArg ?? "").split(",").filter(Boolean).map((p) => p.split(":"));
  if (
    tlArg !== undefined &&
    (!opordArg || !tlParts.length || tlParts.some(([m, w, ...more]) => more.length || m === undefined || m.trim() === "" || !Number.isFinite(Number(m)) || (w !== undefined && !(TRIGGER_WEAPONS as readonly string[]).includes(w))))
  )
    throw new Error(`--tl: <m short of the objective>[:<${TRIGGER_WEAPONS.join("|")}>][,…], with --opord`);
  // `--fscm <type>:<m short>[:<half side>][,…]`: fire support coordination measures, measured short of the objective along the attack.
  const fscmArg = value("--fscm");
  const fscmParts = (fscmArg ?? "").split(",").filter(Boolean).map((p) => p.split(":"));
  const figure = (x: string | undefined) => x !== undefined && x.trim() !== "" && Number.isFinite(Number(x));
  if (
    fscmArg !== undefined &&
    (!opordArg ||
      !fscmParts.length ||
      fscmParts.some(
        ([t, m, r, ...more]) =>
          more.length ||
          !(FSCM_TYPE_LIST as readonly (string | undefined)[]).includes(t) ||
          !figure(m) ||
          // A half side is an area's: on a line it would be ignored and printed as if it were drawn.
          (r !== undefined && (FSCM_LINES.includes(t as FscmType) || !figure(r) || Number(r) <= 0)),
      ))
  )
    throw new Error(`--fscm: <${FSCM_TYPE_LIST.join("|")}>:<m short of the objective>[:<half side>][,…], with --opord`);
  const withLines = (o: CompanyOrder, s: number): CompanyOrder => {
    if (ldM === undefined && plM === undefined && axisM === undefined && pldM === undefined && abfArg === undefined && trpArg === undefined && tlArg === undefined && fscmArg === undefined)
      return o;
    const choices = choicesOf(o);
    if (!choices) throw new Error("--ld, --pl, --axis, --pld, --abf, --trp, --tl, --fscm: the order is not one the order form writes");
    const built = listing.build(s);
    const ground = orderGround(built.game, o.side, built, built.reserves ?? []);
    const d = Math.hypot(ground.objective.x - ground.startLine.x, ground.objective.y - ground.startLine.y) || 1;
    const along = { x: (ground.objective.x - ground.startLine.x) / d, y: (ground.objective.y - ground.startLine.y) / d };
    const ahead = Math.max(...built.game.units.filter((u) => u.side === o.side).map((u) => (u.position.x - ground.startLine.x) * along.x + (u.position.y - ground.startLine.y) * along.y));
    const lineAt = (metres: number) => {
      const at = { x: ground.startLine.x + along.x * (ahead + metres), y: ground.startLine.y + along.y * (ahead + metres) };
      return [1, -1].map((end) => ({ x: at.x - along.y * 450 * end, y: at.y + along.x * 450 * end }));
    };
    const at = (metres: number, left: number) => ({ x: ground.startLine.x + along.x * metres + along.y * left, y: ground.startLine.y + along.y * metres - along.x * left });
    const axis = (from: number, left: number, tip: number, unit?: string): ChartMeasure => ({
      id: `ax${unit ?? ""}`,
      kind: direction ? "directionOfAttack" : "axisOfAdvance",
      name: `AXIS${unit ? ` ${unit}` : ""}`,
      points: [at(from, left), ...(axisM ? [at((from + d) / 2, (left + tip) / 2 + axisM)] : []), at(d, tip)],
      ...(direction ? {} : { widthM: axisWidth }),
      ...(unit ? { unit } : {}),
      ...(bypass ? { bypass: bypass as BypassSize } : {}),
    });
    const axes = (): ChartMeasure[] => {
      if (axisM === undefined) return [];
      if (axisOf === undefined) return [axis(ahead, 0, 0)];
      const squads = built.game.units.filter((u) => u.side === o.side && u.kind !== "command");
      const names = axisOf === "squad" ? squads.map((u) => u.id) : axisOf === "platoon" ? [...new Set(squads.map((u) => superiorOf(u.id) || u.id))] : [axisOf];
      return names.map((unit) => {
        const its = squads.filter((u) => chainOf(u.id).includes(unit)).map((u) => ({ x: u.position.x - ground.startLine.x, y: u.position.y - ground.startLine.y }));
        if (!its.length) throw new Error(`--axis-of: ${o.side} has no unit ${unit}`);
        const left = its.reduce((t, p) => t + p.x * along.y - p.y * along.x, 0) / its.length;
        return axis(Math.max(...its.map((p) => p.x * along.x + p.y * along.y)), left, left * axisSpread, unit);
      });
    };
    const abf = (): ChartMeasure[] => {
      if (!abfPlatoon) return [];
      const [m, left] = [d - Number(abfShort), Number(abfLeft)];
      return [{ id: "abf", kind: "attackByFirePosition", name: `ABF ${abfPlatoon}`, platoon: abfPlatoon, points: [at(m - 40, left + 60), at(m - 40, left - 60), at(m + 40, left - 60), at(m + 40, left + 60)] }];
    };
    const chart: ChartMeasure[] = [
      ...(choices.chart ?? []).filter((m) => (ldM === undefined || m.kind !== "lineOfDeparture") && !(abfPlatoon && m.kind === "supportByFirePosition" && m.platoon === abfPlatoon)),
      ...(ldM !== undefined ? [{ id: "ld", kind: "lineOfDeparture" as const, name: "LD", points: lineAt(ldM) }] : []),
      ...(plM !== undefined ? [{ id: "pl", kind: "phaseLine" as const, name: "PL", points: lineAt(plM), ...(holdUntil !== undefined ? { holdUntil } : {}) }] : []),
      ...axes(),
      ...(pldM !== undefined ? [{ id: "pld", kind: "probableLineOfDeployment" as const, name: "PLD", points: [at(d - pldM, 450), at(d - pldM, -450)] }] : []),
      ...abf(),
      ...tlParts.map(([m, w], i) => ({
        id: `tl${i}`,
        kind: "triggerLine" as const,
        name: `TL ${i + 1}`,
        points: [at(d - Number(m), 450), at(d - Number(m), -450)],
        ...(w ? { weapon: w as TriggerWeapon } : {}),
      })),
      ...fscmParts.map(([t, m, r = "150"], i) => {
        const [c, h] = [d - Number(m), Number(r)];
        const points = FSCM_LINES.includes(t as FscmType) ? [at(c, 450), at(c, -450)] : [at(c - h, h), at(c - h, -h), at(c + h, -h), at(c + h, h)];
        return { id: `fscm${i}`, kind: "fscm" as const, fscm: t as FscmType, name: `${t} ${i + 1}`, points };
      }),
      ...trpAt.map(([past, left], i) => ({ id: `trp${i}`, kind: "targetReferencePoint" as const, name: `TRP ${i + 1}`, points: [at(d + past!, left!)] })),
    ];
    const tasks = abfPlatoon ? { ...choices.tasks, [abfPlatoon]: "attackByFire" as const } : choices.tasks;
    return orderOf({ ...choices, tasks, chart }, o.scenario, o.side, o.mission.byTurn);
  };
  const orderAt = (s: number): CompanyOrder | undefined => (written ? withLines(drawnForm ? drawnOrder(written, s) : written, s) : written);
  // What the order says of sectors and lanes, for the run's record and so the command line does not say it twice.
  let orderSectors: Record<string, "west" | "east"> | undefined;
  let orderLanes: Record<string, "west" | "east"> | undefined;
  let orderDraws: string[] = [];
  if (opordArg) {
    const ref = opordArg.startsWith("ref:") ? REFERENCE_ORDERS.find((r) => `ref:${r.key}` === opordArg) : undefined;
    if (opordArg.startsWith("ref:") && !ref) throw new Error(`--opord: "${opordArg}" is not one of ${REFERENCE_ORDERS.map((r) => `ref:${r.key}`).join(", ")}`);
    if (ref && !ref.scenarios.includes(id)) throw new Error(`--opord: ${opordArg} is written for ${ref.scenarios.join(" and ")}, not ${id}`);
    // A reference order plays on each scenario it is written for, under that scenario's name.
    written = ref ? { ...ref.order, scenario: id } : (JSON.parse(readFileSync(opordArg, "utf8")) as CompanyOrder);
    // The order's measures reach the drill — its limit of advance, sectors and boundary (decisions 130-132), and
    // what it draws on the battle chart (decision 134): nothing the order says is dropped.
    orderLoa = { order: written };
    const sec = sectorsOfFire(written);
    if (Object.keys(sec).length) orderSectors = sec;
    const lanes = boundaryLanes(written);
    if (Object.keys(lanes).length) orderLanes = lanes;
    const inForce = measuresInForce(written);
    if (inForce.some((x) => x.kind === "sectorOfFire" && x.area) && sectorsCli) throw new Error("--sectors: the order draws its own sectors of fire; give them in one place");
    if (inForce.some((x) => x.kind === "boundary" && x.line) && boundaryCli) throw new Error("--boundary: the order draws its own boundary; give it in one place");
    orderDraws = inForce.filter((x) => drawnGeometry(x) !== undefined).map((x) => x.kind);
    // A measure drawn on the battle chart and not carried out yet is ignored, and said so (decision 134, temporary).
    const ignored = drawnOnlyMeasures(written);
    if (ignored.length) console.error(`--opord: ${ignored.length} drawn-only measure${ignored.length === 1 ? "" : "s"} not acted on: ${ignored.map((x) => x.kind).join(", ")}`);
    const o = written;
    // An order is for its scenario and its side: played elsewhere its platoons and places mean something else.
    if (o.scenario !== id) throw new Error(`--opord: the order was written for ${o.scenario}, not ${id}`);
    const attacking = listing.build(seed).game.attackers[0] ?? "BLUE";
    if (o.side !== attacking) throw new Error(`--opord: the order is ${o.side}'s, and ${attacking} attacks in ${id}`);
    const platoons = platoonsOf(seed);
    const weapons = weaponsOf(seed);
    commander = (s) => {
      // Checked as the browser checks it: a trigger line lifting a weapon the side was not given is refused, not measured as no line.
      const d = orderDecider((s !== undefined && orderAt(s)) || o, platoons, undefined, weapons);
      return { ask: async (q) => ({ answer: d(q), confidence: 1, model: "order" }), notes: () => d.notes };
    };
    framing = `order:${ref ? ref.key : opordArg}`;
    if (ldM !== undefined) framing += `, a line of departure ${ldM} m ahead`;
    if (plM !== undefined) framing += `, a phase line ${plM} m ahead${holdArg !== undefined ? ` held until ${holdArg}` : ""}`;
    if (pldM !== undefined) framing += `, a probable line of deployment ${pldM} m short of the objective`;
    if (tlArg !== undefined) framing += `, trigger lines ${tlParts.map(([m, w]) => `${m} m short${w ? ` (${w})` : ""}`).join(", ")}`;
    if (fscmArg !== undefined) framing += `, ${fscmParts.map(([t, m, r]) => `a ${t} ${m} m short${r ? ` (${r} m half side)` : ""}`).join(", ")}`;
    if (trpArg !== undefined) framing += `, target reference points at ${trpAt.map(([p, l]) => `${p} m past and ${l} m left of the objective`).join("; ")}`;
    if (abfPlatoon) framing += `, ${abfPlatoon} attacking by fire from ${abfShort} m short of the objective, ${abfLeft} m left`;
    if (axisM !== undefined) framing += `, ${direction ? "a direction of attack" : "an axis of advance"}${axisOf ? ` for ${/^(platoon|squad)$/.test(axisOf) ? `each ${axisOf}` : axisOf}, ending ${axisSpread} of their start apart,` : ""}${direction ? "" : ` ${axisWidth} m wide`} bent ${axisM} m left${bypass ? `, going by a ${bypass}` : ""}`;
    if (drawnForm) {
      framing += ", its form drawn";
      orderDraws = measuresInForce(drawnOrder(o, seed)).filter((x) => drawnGeometry(x) !== undefined).map((x) => x.kind);
    }
  } else if (args.includes("--claude")) {
    const model = value("--claude");
    if (!model || model.startsWith("--")) throw new Error("--claude: name a model, e.g. claude-haiku-4-5");
    // The cloud sessions keep ANTHROPIC_API_KEY and ANTHROPIC_BASE_URL for
    // Claude Code itself, so the key is read under its own name first and the
    // API is named outright rather than taken from ANTHROPIC_BASE_URL.
    const apiKey = process.env.JEV_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      console.error("ERROR no Claude client: set JEV_ANTHROPIC_API_KEY in the environment (a new session picks it up).");
      process.exit(2);
    }
    const effort = value("--effort") as ClaudeAskerOptions["effort"];
    const withOrder = args.includes("--order");
    if (withOrder && !order) throw new Error(`--order: no order is written for "${id}" (src/sim/opord.ts)`);
    const client = new Anthropic({ apiKey, baseURL: "https://api.anthropic.com" });
    const opts: ClaudeAskerOptions = {
      model,
      ...(effort ? { effort } : {}),
      ...(withOrder ? { order } : {}),
      plan: args.includes("--plan"),
      memory: args.includes("--memory"),
      conversation: args.includes("--conversation") || args.includes("--updates"),
      updates: args.includes("--updates"),
    };
    commander = () => claudeCommander(client, opts);
    framing = [`claude:${model}${effort ? `@${effort}` : ""}`, ...(["order", "plan", "memory", "conversation", "updates"] as const).filter((f) => args.includes(`--${f}`))].join("+");
  } else if (args.includes("--rule")) {
    const extra = value("--rule")?.startsWith("--") === false ? value("--rule")!.split(",") : [];
    const ask = ruleAsker(new Set(extra));
    commander = () => ({ ask });
    framing = ["rule", ...extra].join("+");
  } else {
    let client: TypeSafeClient;
    try {
      client = new TypeSafeClient({ logLevel: "error" });
    } catch (e) {
      console.error(`ERROR no Jev client: ${(e as Error).message.replace(/\.+$/, "")}. Set TYPESAFE_API_KEY in the environment.`);
      process.exit(2);
    }
    const model = value("--model");
    const f = (value("--framing") ?? "mission") as JevFraming;
    if (!(f in JEV_FRAMINGS)) throw new Error(`--framing: "${f}" is not one of ${Object.keys(JEV_FRAMINGS).join(", ")}`);
    if (f === "order" && !order) throw new Error(`--framing order: no order is written for "${id}" (src/sim/opord.ts)`);
    framing = f;
    const ask = jevAsker(client, model, f, order);
    commander = () => ({ ask });
  }
  // Timed here: nothing in src reads a clock.
  const timed = (ask: Asker): Asker => async (q) => {
    const started = Date.now();
    const a = await ask(q);
    return { ...a, ms: Date.now() - started };
  };
  const n = Number(value("--n") ?? 1);
  const out =
    value("--out") ?? (opordArg ? "jev-runs/order" : args.includes("--rule") ? "jev-runs/rule" : args.includes("--claude") ? `jev-runs/${value("--claude")}` : "jev-runs");
  // The sectors a battle is fought with (decision 131), on every run's record; a platoon the side does not have is refused, not ignored.
  const sectorsUsed = orderSectors ?? sectorsCli;
  if (sectorsCli && orderSectors) throw new Error("--sectors: the order gives its own sectors of fire; give them in one place");
  if (sectorsUsed) {
    checkSectors(sectorsUsed);
    framing += `, sectors ${sectorWords(sectorsUsed)}`;
  }
  if (boundaryCli && orderLanes) throw new Error("--boundary: the order gives its own boundary; give it in one place");
  const lanesUsed = orderLanes ?? boundaryCli;
  if (lanesUsed) {
    checkSectors(lanesUsed, "--boundary");
    framing += `, boundary ${sectorWords(lanesUsed)}, requests ${boundaryRequests === "grant" ? "granted" : "refused"}`;
  }
  if (orderDraws.length) framing += `, drawn: ${orderDraws.join(" ")}`;
  if (defenderPlan !== "dead") framing += `, defender plan ${defenderPlan}`;
  if (fireOnTheMove !== undefined) framing += `, fire on the move ×${fireOnTheMove}`;
  if (attackerBreakpoint !== undefined) framing += `, attacker breaks at ${Math.round(attackerBreakpoint * 100)}%`;
  if (args.includes("--no-covered")) framing += ", no covered routes";
  if (args.includes("--no-together")) framing += ", platoons not together";
  if (args.includes("--brief-reserves")) framing += ", briefed on the reserves too";
  if (args.includes("--no-friendly-fire")) framing += ", no friendly fire";
  mkdirSync(out, { recursive: true });
  const attacker = listing.build(seed).game.attackers[0] ?? "BLUE";
  let wins = 0;
  let calls = 0;
  let ms = 0;
  let sure = 0;
  const tokens = { input: 0, cached: 0, written: 0, output: 0 };
  // Battles at once (`--parallel`): only the waits on the service overlap, the engine is synchronous.
  const parallel = Math.max(1, Number(value("--parallel") ?? 1));
  const play = async (s: number) => {
    try {
      const c = commander(s);
      const playedOrder = orderAt(s);
      const { result, answers: given, log } = await playWithAsker(
        (d) => runScenarioBattle(listing, s, { drill, fire: DEFAULT_FIRE_CHOICES, ...engine, ...orderLoa, ...(playedOrder ? { order: playedOrder } : {}), decide: d }),
        timed(c.ask),
      );
      const plan = c.plan?.();
      // An order's battle carries the order as written and what was taken by the intent (decision 126).
      const ordered = playedOrder ? { order: playedOrder, byIntent: c.notes?.() ?? [] } : {};
      writeFileSync(`${out}/${id}-${s}.answers.json`, JSON.stringify(given));
      writeFileSync(`${out}/${id}-${s}.log.json`, JSON.stringify({ scenario: id, seed: s, framing, ...(plan ? { plan } : {}), ...ordered, result, log }, null, 1));
      if (result.winner === attacker) wins++;
      calls += log.length;
      ms += log.reduce((t, e) => t + (e.ms ?? 0), 0);
      sure += log.reduce((t, e) => t + e.confidence, 0);
      for (const e of log) {
        tokens.input += e.usage?.input ?? 0;
        tokens.cached += e.usage?.cached ?? 0;
        tokens.written += e.usage?.written ?? 0;
        tokens.output += e.usage?.output ?? 0;
      }
      console.log(`${id} seed ${s}: ${result.winner === attacker ? "the attack won" : result.winner === "draw" ? "a draw" : "the defence held"} on turn ${result.turns}, ${log.length} questions (${log[0]?.model ?? "-"})`);
    } catch (e) {
      const why = (e as Error).message;
      const host = args.includes("--claude") ? "api.anthropic.com" : "api.typesafe.ai";
      console.error(`ERROR seed ${s}: ${why}${/connect|fetch|ENOTFOUND|403/i.test(why) ? ` — is ${host} allowed by the environment's network policy?` : ""}`);
      process.exit(1);
    }
  };
  const seeds = Array.from({ length: n }, (_, i) => seed + i);
  if (args.includes("--tally") || trace) {
    if (!opordArg) throw new Error(`${trace ? "--trace" : "--tally"}: goes with --opord (an order answers at once; the other commanders are asked over the network)`);
    const defender = attacker === "BLUE" ? "RED" : "BLUE";
    const ends: number[] = [];
    const down = { [attacker]: 0, [defender]: 0 } as Record<string, number>;
    let late = 0;
    let requests = 0;
    let granted = 0;
    for (const s of seeds) {
      const o = orderAt(s)!;
      const tracer = trace ? battleTracer(attacker, defender) : undefined;
      if (tracer) console.log(`TRACE ${id} seed ${s} (${framing})`);
      const r = runScenarioBattle(listing, s, {
        drill,
        fire: DEFAULT_FIRE_CHOICES,
        ...engine,
        order: o,
        decide: orderDecider(o, platoonsOf(s), undefined, weaponsOf(s)),
        ...(tracer ? { onTurn: (g, turn, ctx) => { for (const line of tracer(g, turn, ctx)) console.log(line); } } : {}),
      });
      if (tracer)
        // The battle's own count: the last turn's summary phase (the fight inside, bleeding, morale) comes after the last traced line.
        console.log(
          `END seed ${s}: ${r.winner === attacker ? "the attack won" : r.winner === "draw" ? "a draw" : r.outOfTime ? "the defence held: out of time" : r.delayed ? "the defence held: its delay done" : "the defence held"} ` +
            `on turn ${r.turns}; men down ${attacker} ${r.down[attacker]}, ${defender} ${r.down[defender]}; company went on turn ${r.released ?? "-"}, ${r.downWhileWaiting} down while it waited\n`,
        );
      if (r.winner === attacker) wins++;
      if (r.outOfTime) late++;
      ends.push(r.turns);
      down[attacker] += r.down[attacker];
      down[defender] += r.down[defender];
      requests += r.boundaryRequests.length;
      granted += r.boundaryRequests.filter((a) => a.granted).length;
    }
    ends.sort((a, b) => a - b);
    console.log(
      `TALLY ${id} (${framing}): the attack won ${wins} of ${n} (${((100 * wins) / n).toFixed(1)}%); median end turn ${ends[Math.floor(ends.length / 2)]}; ` +
        `men down a battle: attacker ${(down[attacker]! / n).toFixed(1)}, defender ${(down[defender]! / n).toFixed(1)}; out of time ${late}; ` +
        `boundary requests ${requests}, granted ${granted}.`,
    );
    process.exit(0);
  }
  for (let i = 0; i < seeds.length; i += parallel) await Promise.all(seeds.slice(i, i + parallel).map(play));
  console.log(
    `JEV ${id} (${framing}): the attack won ${wins} of ${n} (${Math.round((100 * wins) / n)}%); ${calls} questions, ` +
      `${calls ? Math.round(ms / calls) : 0} ms a call, mean confidence ${calls ? (sure / calls).toFixed(2) : "-"}` +
      (tokens.input + tokens.output ? `; tokens ${tokens.input} in (+${tokens.cached} cached, +${tokens.written} written to cache), ${tokens.output} out` : "") +
      `. Answers and logs in ${out}/.`,
  );
  process.exit(0);
}

try {
  const r = runScenarioBattle(listing, seed, { drill, fire: DEFAULT_FIRE_CHOICES, ...engine, decide });
  const attacker = listing.build(seed).game.attackers[0] ?? "BLUE";
  console.log(
    `RESULT ${id} seed ${seed}: ${r.winner === attacker ? "the attack won" : r.winner === "draw" ? "a draw" : (r.outOfTime ? "the defence held: the attack ran out of time" : "the defence held")} ` +
      `on turn ${r.turns}. Men down: attacker ${r.down[attacker]}/${r.men[attacker]}, defender ` +
      `${r.down[attacker === "BLUE" ? "RED" : "BLUE"]}/${r.men[attacker === "BLUE" ? "RED" : "BLUE"]}. ` +
      `Company went in on turn ${r.released ?? "-"}; missions fired ${r.missions[attacker]} HE and ${r.smoke[attacker]} smoke. Answers used: ${decide.asked.length}.` +
      ` Friendly fire: attacker ${r.friendlyFire[attacker].casualties} men, defender ${r.friendlyFire[attacker === "BLUE" ? "RED" : "BLUE"].casualties}.` +
      (sectorsCli ? ` Sectors ${sectorWords(sectorsCli)}.` : "") +
      (boundaryCli ? ` Boundary ${sectorWords(boundaryCli)}, requests ${boundaryRequests === "grant" ? "granted" : "refused"}: ${r.boundaryRequests.length} answered.` : ""),
  );
  process.exit(0);
} catch (e) {
  if (!(e instanceof NeedAnswer)) {
    // A wrong answer is the answerer's mistake, not the tool's: say so plainly.
    if (e instanceof Error && /is not an option of/.test(e.message)) {
      console.error(`ERROR ${e.message}`);
      process.exit(2);
    }
    throw e;
  }
  const q = e.question;
  if (args.includes("--json")) console.log(JSON.stringify({ answered: answers.length, ...q }));
  else {
    console.log(`QUESTION ${answers.length + 1} (${q.id}, turn ${q.turn}, ${q.kind}): ${q.ask}`);
    for (const o of q.options) console.log(`  [${o.id}] ${o.label}`);
    console.log("\n" + q.view);
  }
  process.exit(3);
}

/** The scripted commander's choices as answers (`--rule`): `ruleDecide` (src/sim/ruleCommander.ts) as an asker. */
function ruleAsker(extra: Set<string>): Asker {
  const decide = ruleDecide(extra);
  return async (q) => ({ answer: decide(q), confidence: 1, model: "rule" });
}
