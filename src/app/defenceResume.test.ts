import { describe, expect, it, vi } from "vitest";
import { telAzekaAssaultListing as listing } from "./scenarios/telAzekaAssault.js";
import { ComputerAttacker, ComputerDefender, battlePositionsWithoutRoom } from "./computerSide.js";
import { REFERENCE_DRILL, type DrillReport } from "./drill.js";
import { buildActivations } from "./hotseat.js";
import { briefedApproach, briefedObjective } from "./planning.js";
import { defenceMeasures } from "./orderTask.js";
import { chartRefusals, type ChartMeasure } from "./chart.js";
import { defaultDefenceChoices, defenceOrderOf, defencePlanningProblems, defencePlatoons, isDefenceChoices, type DefenceChoices } from "./defenceForm.js";
import { validateOrder } from "./order.js";
import { SESSION_FORMAT, SESSION_VERSION, SessionError, parseSession, resumeBattle, type Session } from "./session.js";
import { Game, distance, stateDigest } from "../engine/index.js";
import { SCENARIOS, findScenario, offersOrder } from "./scenario.js";

/**
 * The defence's order in the browser (the author, 2026-12-24: "Tel Azeka,
 * roles swapped"): the form makes the order, the player's company carries it
 * out, the computer attacks the defence as set, and a save resumes the battle
 * exactly as it would have gone on. Saved through the browser's own path
 * (`App.tsx`): the session as JSON, read by `parseSession`, rebuilt by `resumeBattle`.
 */

const square = (x0: number, y0: number, x1: number, y1: number) => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];
const CHART: ChartMeasure[] = [
  { id: "m1", kind: "battlePosition", name: "עמדת קרב 1", platoon: "RED-A", points: square(450, 340, 680, 430) },
  { id: "m2", kind: "engagementArea", name: "שטח השמדה 1", points: square(400, 580, 750, 760) },
];
/** The attack's, which the defence does not carry out: a save from when it was marked drawn only. */
const PHASE_LINE: ChartMeasure = { id: "m3", kind: "phaseLine", name: "קו בקרה 1", points: [{ x: 200, y: 700 }, { x: 800, y: 700 }] };
const CHOICES: DefenceChoices = { ...defaultDefenceChoices(), chart: CHART };
const SEED = 1001;

interface Battle {
  g: Game;
  company: ComputerDefender;
  attacker: ComputerAttacker;
}

/** The order given, as `handleIssueDefence` gives it: the defence set and planned, then the attack briefed and planned on it. */
function start(): Battle {
  const built = listing.build(SEED);
  const g = built.game;
  const order = defenceOrderOf(CHOICES, listing.id, "RED");
  expect(validateOrder(order, defencePlatoons(g, "RED"))).toEqual([]);
  const approach = briefedApproach(listing.approach!, built.mapWidth, built.mapHeight);
  const company = new ComputerDefender(g, "RED", { ...built, approach }, REFERENCE_DRILL, defenceMeasures(order));
  company.plan(g);
  const attacker = new ComputerAttacker(g, "BLUE", briefedObjective(g, "BLUE", "RED", undefined, built.reserves ?? []), built);
  attacker.plan(g);
  g.beginTurn();
  return { g, company, attacker };
}

/** Activations `from` to `to` (six a turn), the browser's loop; `opened` hears the defence's fire opened. */
function steps(b: Battle, from: number, to: number, opened?: DrillReport["fireOpened"]) {
  const { g } = b;
  let i = 0;
  while (i < to) {
    for (const act of buildActivations(g.initiativeOrder)) {
      if (i >= from && i < to) {
        if (g.phase !== act.phase) g.advanceToPhase(act.phase);
        const side = act.side === "BLUE" ? b.attacker : b.company;
        const report: DrillReport = opened ? { fireOpened: opened } : {};
        if (act.phase === "targeting") side.targeting(g);
        else if (act.phase === "movement") side.movement(g, report);
        else side.combat(g, report);
      }
      i++;
      if (i >= to) return;
    }
    if (i >= from) g.advanceToPhase("initiative");
  }
}

function session(b: Battle, choices: unknown = CHOICES): Session {
  return {
    format: SESSION_FORMAT,
    version: SESSION_VERSION,
    scenarioId: listing.id,
    recording: b.g.toRecording(),
    digest: stateDigest(b.g),
    ui: { stage: "initiative", activations: buildActivations(b.g.initiativeOrder), actIndex: 0, planningIndex: 0, planned: true, log: [], missionsUsed: {}, reported: [], toldDown: [] },
    computerAttacker: b.attacker.snapshot(),
    opordDefence: { choices: choices as DefenceChoices, defender: b.company.snapshot() },
  };
}

describe("the defence's order, saved and resumed", () => {
  it("goes on from the save exactly as it would have, before the fire opens and after", () => {
    const END = 150;
    const straight = start();
    let openedAt = -1;
    let i = 0;
    // Where the fire opened, to save on either side of it.
    for (; i < END && openedAt < 0; i += 6) steps(straight, i, i + 6, () => (openedAt = i));
    expect(openedAt, "the enemy reached the engagement area").toBeGreaterThan(0);
    steps(straight, i, END);
    const want = straight.g.toRecording();
    for (const SAVE_AT of [openedAt - 6, openedAt + 8]) {
      const before = start();
      steps(before, 0, SAVE_AT);
      const back = resumeBattle(parseSession(JSON.stringify(session(before))), listing);
      expect(back.ai).toBeInstanceOf(ComputerAttacker);
      expect(back.defending).toBeInstanceOf(ComputerDefender);
      expect(back.session.opordDefence?.choices).toEqual(CHOICES);
      const resumed: Battle = { g: back.game, company: back.defending!, attacker: back.ai as ComputerAttacker };
      expect(resumed.company.snapshot(), `saved at activation ${SAVE_AT}`).toEqual(before.company.snapshot());
      steps(resumed, SAVE_AT, END);
      expect(resumed.g.toRecording(), `saved at activation ${SAVE_AT}`).toEqual(want);
    }
  }, 300_000);

  it("refuses a save whose defence is not one: its form, its company's side, or the computer on both sides", () => {
    const b = start();
    steps(b, 0, 12);
    const good = session(b);
    expect(() => parseSession(JSON.stringify(good))).not.toThrow();
    const refused = (s: unknown) => expect(() => parseSession(JSON.stringify(s))).toThrow(SessionError);
    refused({ ...good, opordDefence: { ...good.opordDefence, choices: { intent: { purpose: 1, endState: "" }, chart: CHART } } });
    refused({ ...good, opordDefence: { ...good.opordDefence, choices: { ...CHOICES, chart: [{ id: "m1", kind: "battlePosition", name: "x", points: [{ x: "1", y: 2 }] }] } } });
    refused({ ...good, opordDefence: { ...good.opordDefence, defender: { ...good.opordDefence!.defender, side: "BLUE" } } });
    refused({ ...good, opordDefence: { ...good.opordDefence, defender: { ...good.opordDefence!.defender, engagementArea: [{ x: 0, y: 0 }] } } });
    const { computerAttacker: _, ...noAttacker } = good;
    refused(noAttacker);
    refused({ ...good, computer: good.opordDefence!.defender });
  });
});

describe("the defence's form", () => {
  it("makes the defence's order, and marks refused what the defence does not carry out", () => {
    const built = listing.build(SEED);
    const order = defenceOrderOf({ ...CHOICES, chart: [...CHART, PHASE_LINE] }, listing.id, "RED");
    expect(order.mission).toEqual({ task: "defend" });
    expect(order.execution.measures.map((m) => m.kind)).toEqual(["battlePosition", "engagementArea", "phaseLine"]);
    expect(defencePlatoons(built.game, "RED")).toEqual(["RED-A"]);
    expect(defencePlanningProblems(order, ["RED-A"]).map((p) => [p.code, p.kind])).toEqual([["notCarriedOut", "phaseLine"]]);
    // The phase line is the attack's: refused here. The battle position and the area are the defence's: refused in an attack.
    expect([...chartRefusals([...CHART, PHASE_LINE], undefined, "defend").keys()]).toEqual(["m3"]);
    expect([...chartRefusals([...CHART, PHASE_LINE]).keys()].sort()).toEqual(["m1", "m2"]);
  });

  it("refuses to resume a battle saved with a measure the defence does not carry out, from when it was drawn only", () => {
    const b = start();
    steps(b, 0, 12);
    expect(() => resumeBattle(parseSession(JSON.stringify(session(b))), listing)).not.toThrow();
    const old = session(b, { ...CHOICES, chart: [...CHART, PHASE_LINE] });
    expect(() => resumeBattle(parseSession(JSON.stringify(old)), listing)).toThrow(SessionError);
  });

  it("refuses a form that is not one, as a save might carry", () => {
    expect(isDefenceChoices(CHOICES)).toBe(true);
    expect(isDefenceChoices(defaultDefenceChoices())).toBe(true);
    for (const bad of [null, [], { chart: CHART }, { intent: { purpose: "a" }, chart: CHART }, { intent: { purpose: "a", endState: "b" } }, { intent: { purpose: "a", endState: "b" }, chart: [{}] }])
      expect(isDefenceChoices(bad), JSON.stringify(bad)).toBe(false);
  });
});

describe("the defender's brief: the direction the attack comes from, not where the attacker stands (the author, 2026-12-25)", () => {
  it("names an edge on the attackers' side of every battle that gives one, and both Tel Azeka attacks give one", () => {
    expect(findScenario("telAzekaAssault")?.approach).toBe("south");
    expect(findScenario("telAzekaAssault2")?.approach).toBe("south");
    for (const s of SCENARIOS.filter((x) => x.approach)) {
      const { game, mapWidth, mapHeight } = s.build();
      const at = briefedApproach(s.approach!, mapWidth, mapHeight);
      const centre = (side: string) => {
        const us = game.units.filter((u) => u.side === side && u.kind !== "command");
        return { x: us.reduce((a, u) => a + u.position.x, 0) / us.length, y: us.reduce((a, u) => a + u.position.y, 0) / us.length };
      };
      const attacker = game.attackers[0]!;
      const defender = attacker === "BLUE" ? "RED" : "BLUE";
      expect(distance(at, centre(attacker)), s.id).toBeLessThan(distance(at, centre(defender)));
    }
  });

  it("is the only way the defence's order is offered: on a scenario whose brief names the edge, and only there", () => {
    for (const s of SCENARIOS) expect(offersOrder(s, "opordDefend"), s.id).toBe(offersOrder(s, "opord") && s.approach !== undefined);
    expect(SCENARIOS.filter((s) => offersOrder(s, "opordDefend")).map((s) => s.id)).toEqual(["telAzekaAssault", "telAzekaAssault2"]);
    expect(offersOrder({ ...findScenario("telAzekaAssault")!, approach: undefined }, "opordDefend")).toBe(false);
  });

  it("is the middle of the edge it names", () => {
    expect(briefedApproach("north", 1200, 1000)).toEqual({ x: 600, y: 0 });
    expect(briefedApproach("south", 1200, 1000)).toEqual({ x: 600, y: 1000 });
    expect(briefedApproach("west", 1200, 1000)).toEqual({ x: 0, y: 500 });
    expect(briefedApproach("east", 1200, 1000)).toEqual({ x: 1200, y: 500 });
  });

  it("is what the defence's order is carried out toward; the computer's own defence still takes the start line", () => {
    const built = listing.build(SEED);
    const approach = briefedApproach(listing.approach!, built.mapWidth, built.mapHeight);
    const order = defenceOrderOf(CHOICES, listing.id, "RED");
    expect(new ComputerDefender(built.game, "RED", { ...built, approach }, REFERENCE_DRILL, defenceMeasures(order)).snapshot().objective).toEqual(approach);
    // Its own, under no order: the attacker's start line, the brief read as the harness always read it.
    const blue = built.game.units.filter((u) => u.side === "BLUE" && u.kind !== "command");
    const own = new ComputerDefender(built.game, "RED", { ...built, approach }, REFERENCE_DRILL).snapshot().objective;
    expect(own.x).toBeCloseTo(blue.reduce((a, u) => a + u.position.x, 0) / blue.length, 9);
    expect(own.y).toBeCloseTo(blue.reduce((a, u) => a + u.position.y, 0) / blue.length, 9);
  });

  it("checks the order without the enemy, and finds a position with no room only when it is given", () => {
    const built = listing.build(SEED);
    const g = built.game;
    const extent = { width: built.mapWidth, height: built.mapHeight };
    // RED-A's outline drawn over the attacker's start line: the check, blind to it, passes; the deployment finds no room.
    const forward = { id: "f", kind: "battlePosition", name: "עמדת קרב 1", platoon: "RED-A", points: square(560, 900, 700, 960) } as ChartMeasure;
    const order = defenceOrderOf({ ...CHOICES, chart: [forward] }, listing.id, "RED");
    // The planning screen's check passes it; the headless check, which may read the truth, refuses it.
    expect(defencePlanningProblems(order, defencePlatoons(g, "RED"))).toEqual([]);
    const enemy = g.units.filter((u) => u.side === "BLUE").map((u) => u.position);
    expect(validateOrder(order, defencePlatoons(g, "RED"), undefined, undefined, enemy).map((p) => p.code)).toEqual(["battlePositionForward"]);
    expect(battlePositionsWithoutRoom(g, "RED", defenceMeasures(order).battlePositions, extent)).toEqual(["RED-A"]);
    // And what it reports is what the deployment does: the platoon is not moved.
    const set = vi.spyOn(Game.prototype, "deployInPosition");
    const approach = briefedApproach(listing.approach!, built.mapWidth, built.mapHeight);
    new ComputerDefender(g, "RED", { ...built, approach }, REFERENCE_DRILL, defenceMeasures(order)).plan(g);
    expect(set.mock.calls.filter(([id]) => String(id).startsWith("RED-A"))).toEqual([]);
    set.mockRestore();
    expect(battlePositionsWithoutRoom(g, "RED", defenceMeasures(defenceOrderOf(CHOICES, listing.id, "RED")).battlePositions, extent)).toEqual([]);
  });
});
