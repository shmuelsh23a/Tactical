import { describe, expect, it } from "vitest";
import { telAzekaAssaultListing as listing } from "./scenarios/telAzekaAssault.js";
import { ComputerAttacker, ComputerDefender } from "./computerSide.js";
import { REFERENCE_DRILL, type DrillReport } from "./drill.js";
import { buildActivations } from "./hotseat.js";
import { briefedObjective } from "./planning.js";
import { defenceMeasures } from "./orderTask.js";
import { drawnOnlyIds, type ChartMeasure } from "./chart.js";
import { defaultDefenceChoices, defenceOrderOf, defencePlatoons, enemyAtStart, isDefenceChoices, type DefenceChoices } from "./defenceForm.js";
import { validateOrder } from "./order.js";
import { SESSION_FORMAT, SESSION_VERSION, SessionError, parseSession, resumeBattle, type Session } from "./session.js";
import { stateDigest, type Game } from "../engine/index.js";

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
  // Drawn only in the defence: the save carries it all the same.
  { id: "m3", kind: "phaseLine", name: "קו בקרה 1", points: [{ x: 200, y: 700 }, { x: 800, y: 700 }] },
];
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
  expect(validateOrder(order, defencePlatoons(g, "RED"), undefined, undefined, enemyAtStart(g, "RED"))).toEqual([]);
  const company = new ComputerDefender(g, "RED", built, REFERENCE_DRILL, defenceMeasures(order));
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
  it("makes the defence's order, and marks drawn only what the defence does not carry out", () => {
    const built = listing.build(SEED);
    const order = defenceOrderOf(CHOICES, listing.id, "RED");
    expect(order.mission).toEqual({ task: "defend" });
    expect(order.execution.measures.map((m) => m.kind)).toEqual(["battlePosition", "engagementArea", "phaseLine"]);
    expect(defencePlatoons(built.game, "RED")).toEqual(["RED-A"]);
    // The phase line is the attack's: drawn only here. The battle position and the area are the attack's drawn only.
    expect([...drawnOnlyIds(CHART, undefined, "defend")]).toEqual(["m3"]);
    expect([...drawnOnlyIds(CHART)].sort()).toEqual(["m1", "m2"]);
  });

  it("refuses a form that is not one, as a save might carry", () => {
    expect(isDefenceChoices(CHOICES)).toBe(true);
    expect(isDefenceChoices(defaultDefenceChoices())).toBe(true);
    for (const bad of [null, [], { chart: CHART }, { intent: { purpose: "a" }, chart: CHART }, { intent: { purpose: "a", endState: "b" } }, { intent: { purpose: "a", endState: "b" }, chart: [{}] }])
      expect(isDefenceChoices(bad), JSON.stringify(bad)).toBe(false);
  });
});
