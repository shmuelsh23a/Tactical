import { describe, expect, it } from "vitest";
import { Game, makeCommandGroup, makeInfantry, makeMachineGunTeam, replayGame, stateDigest, type Point } from "../engine/index.js";
import { ComputerAttacker, ComputerDefender, DOCTRINAL_DEFENDER_TARGETS, callDefenderFire, planRoles, setDefence, withTargetReferencePoints, type ComputerSnapshot } from "./computerSide.js";
import { orderProblemHe } from "./debriefText.js";
import { defaultDefenceChoices } from "./defenceForm.js";
import { buildActivations } from "./hotseat.js";
import { DOCTRINAL_DRILL, DrillState, drillCombat, type DrillTask } from "./drill.js";
import { ORDER_VERSION, TRPS_IN_DEFENCE, measureRefusals, refusedMeasures, validateOrder, type ControlMeasure, type DefenceOrder } from "./order.js";
import { defenceMeasures } from "./orderTask.js";
import { briefedApproach, briefedObjective } from "./planning.js";
import { telAzekaAssaultListing as listing } from "./scenarios/telAzekaAssault.js";
import { SESSION_FORMAT, SESSION_VERSION, SessionError, parseSession, type Session } from "./session.js";

/**
 * Target reference points and sectors of fire in the defence's order (the
 * author, 2026-12-25: built before the drawn-only rule went). A point drawn is
 * registered for every tube, after the plan's final protective fire and
 * priority target (ATP 3-09.23 para 7-104: "to control fires, and for use of
 * indirect fires"); a sector drawn is its platoon's primary, as in the attack
 * (ATP 3-21.10 para 3-37: "Rifle platoons orient on their respective sectors
 * of fire").
 */

const square = (x0: number, y0: number, x1: number, y1: number): Point[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];
const defence = (measures: ControlMeasure[]): DefenceOrder => ({
  version: ORDER_VERSION,
  scenario: listing.id,
  side: "RED",
  mission: { task: "defend" },
  execution: { intent: { purpose: "hold the shoulder", endState: "the attack broken short of it" }, measures },
});
const TRP = (x: number, y: number, name = `TRP ${x}`): ControlMeasure => ({ kind: "targetReferencePoint", name, at: { at: { x, y } } });
const SECTOR = (platoon = "RED-A", area = square(400, 580, 600, 760)): ControlMeasure => ({ kind: "sectorOfFire", name: "S1", platoon, area });

describe("the defence's order: target reference points and sectors of fire, what it takes", () => {
  it("takes up to three drawn points and one drawn sector a platoon; more are refused", () => {
    const more = defence([TRP(500, 600), TRP(550, 650), SECTOR(), TRP(600, 700), SECTOR("RED-A", square(0, 0, 100, 100)), TRP(650, 750)]);
    expect(refusedMeasures(more)).toEqual([SECTOR("RED-A", square(0, 0, 100, 100)), TRP(650, 750)]);
    expect(validateOrder(more, ["RED-A"]).map((p) => [p.code, p.n ?? p.name])).toEqual([
      ["oneSectorAPlatoon", "RED-A"],
      ["tooManyTargetReferencePoints", TRPS_IN_DEFENCE],
    ]);
    const order = defence([TRP(500, 600), TRP(550, 650), SECTOR(), TRP(600, 700)]);
    expect(validateOrder(order, ["RED-A"])).toEqual([]);
    expect(defenceMeasures(order)).toEqual({
      battlePositions: {},
      targetReferencePoints: [{ x: 500, y: 600 }, { x: 550, y: 650 }, { x: 600, y: 700 }],
      sectors: { "RED-A": square(400, 580, 600, 760) },
    });
  });

  it("holds the count to the defender's plan: its five targets, two of them its final protective fire and priority target", () => {
    expect(TRPS_IN_DEFENCE).toBe(DOCTRINAL_DEFENDER_TARGETS - 2);
  });

  it("refuses a point the engine would place, a sector by halves, and a sector of a platoon the side lacks", () => {
    const placed = { kind: "targetReferencePoint", name: "T", at: { suggested: "lastCover" } } as unknown as ControlMeasure;
    const half = { kind: "sectorOfFire", platoon: "RED-A", primary: "west" } as ControlMeasure;
    expect(validateOrder(defence([placed]), ["RED-A"]).map((p) => p.code)).toEqual(["formNotYet"]);
    expect(validateOrder(defence([half]), ["RED-A"]).map((p) => p.code)).toEqual(["formNotYet"]);
    expect(validateOrder(defence([SECTOR("RED-B")]), ["RED-A"]).map((p) => p.code)).toEqual(["noSuchPlatoon"]);
  });
});

describe("target reference points in the defender's fire plan", () => {
  const plan = [
    { x: 1, y: 1 },
    { x: 2, y: 2 },
    { x: 3, y: 3 },
    { x: 4, y: 4 },
    { x: 5, y: 5 },
  ];

  it("come after the final protective fire and the priority target, ahead of the plan's own, the plan's count kept", () => {
    const trps = [{ x: 10, y: 10 }, { x: 20, y: 20 }];
    expect(withTargetReferencePoints(plan, trps, 5)).toEqual([plan[0], plan[1], ...trps, plan[2]]);
    expect(withTargetReferencePoints(plan, [], 5)).toEqual(plan);
    expect(withTargetReferencePoints(plan, undefined, 5)).toEqual(plan);
    // A plan of one target: the points after it, all of them.
    expect(withTargetReferencePoints(plan.slice(0, 1), trps, 5)).toEqual([plan[0], ...trps]);
  });

  it("are registered for every tube by the browser's defender, and kept in its saved battle", () => {
    const built = listing.build(1000);
    const g = built.game;
    const approach = briefedApproach(listing.approach!, built.mapWidth, built.mapHeight);
    const points = [{ x: 500, y: 640 }, { x: 640, y: 700 }];
    const order = defence([TRP(500, 640), TRP(640, 700)]);
    const company = new ComputerDefender(g, "RED", { ...built, approach }, DOCTRINAL_DRILL, defenceMeasures(order));
    const targets = company.plan(g);
    expect(targets.slice(2, 4)).toEqual(points);
    expect(targets.length).toBe(DOCTRINAL_DEFENDER_TARGETS);
    const tubes = [...new Set(g.registeredTargets.filter((r) => r.side === "RED").map((r) => r.weapon))];
    expect(tubes.length).toBeGreaterThan(0);
    for (const w of tubes) for (const p of points) expect(g.registeredTargets.some((r) => r.side === "RED" && r.weapon === w && r.at.x === p.x && r.at.y === p.y)).toBe(true);
    expect(company.snapshot().targets.slice(2, 4)).toEqual(points);
    // Registering is a planning action: the battle replays with them.
    expect(stateDigest(replayGame(g.toRecording()))).toBe(stateDigest(g));
  });
});

describe("a target reference point never takes the plan's final protective fire or priority target", () => {
  /** A RED squad 90 m from a foe that is firing on it: inside the lift, as the assault closes. */
  function closing() {
    const g = new Game({ seed: 3, trackIntel: true, enforceC2: false, fireSupport: { RED: [{ weapon: "lightMortar", missions: 8, roundsForEffect: 10, tubes: 2 }] } });
    g.addUnit(makeCommandGroup("RED-COY", "RED", "company", { x: 0, y: -400 }));
    const own = g.addUnit(makeInfantry("RED-1-1", "RED", "squad", { x: 0, y: 160 }, 9));
    const foe = g.addUnit(makeInfantry("B", "BLUE", "squad", { x: 0, y: 250 }, 9));
    g.beginTurn();
    g.advanceToPhase("combat");
    g.fire(foe.id, own.id, { weapon: "smallArms" });
    g.advanceToPhase("summary");
    g.advanceToPhase("targeting");
    return g;
  }

  it("is held off our own men as a planned target, where the plan found only one target of its own", () => {
    // The plan's one target far off; the player's point on the foe, beside our own squad.
    const plan = [{ x: 900, y: 900 }];
    const targets = withTargetReferencePoints(plan, [{ x: 0, y: 250 }], DOCTRINAL_DEFENDER_TARGETS);
    expect(planRoles(plan)).toBe(1);
    // Held as a planned target: the foe is fired on only as one firing on us (immediate suppression), as with no point there.
    expect(callDefenderFire(closing(), "RED", targets, false, [], planRoles(plan))).toBe("suppress");
    expect(callDefenderFire(closing(), "RED", plan)).toBe("suppress");
    // Taken by its place, as before the roles were the plan's, it was the priority target, fired on with our men 90 m off.
    expect(callDefenderFire(closing(), "RED", targets)).toBe("priority");
    // And with no plan at all, the first point would have been the final protective fire.
    expect(callDefenderFire(closing(), "RED", withTargetReferencePoints([], [{ x: 0, y: 250 }], 5))).toBe("fpf");
    expect(callDefenderFire(closing(), "RED", withTargetReferencePoints([], [{ x: 0, y: 250 }], 5), false, [], 0)).toBe("suppress");
  });

  it("keeps the roles in a saved battle: a plan of one target in a small engagement area, and the points after it", () => {
    const built = listing.build(1000);
    const approach = briefedApproach(listing.approach!, built.mapWidth, built.mapHeight);
    const order = defence([
      { kind: "battlePosition", name: "BP1", platoon: "RED-A", area: square(450, 340, 680, 430) },
      { kind: "engagementArea", name: "EA1", area: square(540, 620, 640, 700) },
      TRP(560, 390),
      TRP(600, 820),
    ]);
    const company = new ComputerDefender(built.game, "RED", { ...built, approach }, DOCTRINAL_DRILL, defenceMeasures(order));
    const targets = company.plan(built.game);
    expect(targets.slice(1)).toEqual([{ x: 560, y: 390 }, { x: 600, y: 820 }]);
    const snap = company.snapshot();
    expect(snap.roles).toBe(1);
    expect(ComputerDefender.restore(built.game, snap, built).snapshot()).toEqual(snap);
    // A plan of two or more: the first two are the roles, and the snapshot says nothing more.
    const wide = new ComputerDefender(listing.build(1000).game, "RED", { ...built, approach }, DOCTRINAL_DRILL, defenceMeasures(defence([TRP(600, 820)])));
    wide.plan(listing.build(1000).game);
    expect(wide.snapshot().roles).toBeUndefined();
  });
});

describe("the defence's sectors, a platoon each", () => {
  it("takes one sector for each of two platoons", () => {
    const two = defence([SECTOR("RED-A"), SECTOR("RED-B", square(0, 0, 100, 100))]);
    expect(validateOrder(two, ["RED-A", "RED-B"])).toEqual([]);
    expect(refusedMeasures(two)).toEqual([]);
    expect(Object.keys(defenceMeasures(two).sectors ?? {})).toEqual(["RED-A", "RED-B"]);
  });

  it("says why a second point or sector is refused in the defence's words, not the attack's", () => {
    const [sector, trp] = measureRefusals([SECTOR(), SECTOR(), TRP(1, 1), TRP(2, 2), TRP(3, 3), TRP(4, 4)], undefined, "defend").filter((p) => p !== undefined);
    expect(orderProblemHe(sector!)).toContain("מחלקה 1:");
    expect(orderProblemHe(trp!)).toContain(`עד ${TRPS_IN_DEFENCE}`);
    expect(orderProblemHe(trp!)).toContain("בהגנה");
    expect(orderProblemHe(measureRefusals([TRP(1, 1), TRP(2, 2), TRP(3, 3), TRP(4, 4)], "OBJ")[3]!)).not.toContain("בהגנה");
  });
});

describe("a sector of fire in the defence", () => {
  /** A defending squad of RED-A; a rifle squad to its west, a machine gun to its east, both in reach. */
  function field() {
    const g = new Game({ seed: 3, trackIntel: false, enforceC2: false });
    g.addUnit(makeInfantry("RED-A-1", "RED", "squad", { x: 0, y: 0 }, 9));
    g.addUnit(makeInfantry("BLUE-1-1", "BLUE", "squad", { x: -60, y: 140 }, 9));
    g.addUnit(makeMachineGunTeam("BLUE-1-MG1", "BLUE", { x: 60, y: 150 }, 3));
    g.beginTurn();
    return g;
  }
  const drill = { ...DOCTRINAL_DRILL, fireTeams: undefined };
  const shotAt = (g: Game, task: DrillTask): string[] => {
    const at: string[] = [];
    g.advanceToPhase("combat");
    drillCombat(g, task, drill, new DrillState(), { fired: (u, e) => u.id === "RED-A-1" && at.push(e.id) });
    return at;
  };
  const task = (): DrillTask => ({ side: "RED", attacking: false, objective: { x: 0, y: 900 } });

  it("takes the machine gun first with none, and the rifle squad in the sector drawn over it", () => {
    expect(shotAt(field(), task())).toEqual(["BLUE-1-MG1"]);
    const g = field();
    const t = task();
    setDefence(g, t, { battlePositions: {}, sectors: { "RED-A": square(-200, 50, 0, 300) } }, drill);
    expect(shotAt(g, t)).toEqual(["BLUE-1-1"]);
  });

  it("is kept in a saved battle, and refused there when it is not an outline", () => {
    const built = listing.build(1000);
    const approach = briefedApproach(listing.approach!, built.mapWidth, built.mapHeight);
    const company = new ComputerDefender(built.game, "RED", { ...built, approach }, DOCTRINAL_DRILL, defenceMeasures(defence([SECTOR()])));
    company.plan(built.game);
    const g = built.game;
    const attacker = new ComputerAttacker(g, "BLUE", briefedObjective(g, "BLUE", "RED", undefined, built.reserves ?? []), built);
    attacker.plan(g);
    g.beginTurn();
    const snap = company.snapshot();
    expect(snap.sectors).toEqual({ "RED-A": square(400, 580, 600, 760) });
    expect(ComputerDefender.restore(g, snap, built).snapshot()).toEqual(snap);
    // As the browser saves it (`App.tsx`), read back through `parseSession`.
    const session = (defender: unknown): Session => ({
      format: SESSION_FORMAT,
      version: SESSION_VERSION,
      scenarioId: listing.id,
      recording: g.toRecording(),
      digest: stateDigest(g),
      ui: { stage: "initiative", activations: buildActivations(g.initiativeOrder), actIndex: 0, planningIndex: 0, planned: true, log: [], missionsUsed: {}, reported: [], toldDown: [] },
      computerAttacker: attacker.snapshot(),
      opordDefence: { choices: defaultDefenceChoices(), defender: defender as ComputerSnapshot },
    });
    expect(parseSession(JSON.stringify(session(snap))).opordDefence?.defender.sectors).toEqual(snap.sectors);
    expect(() => parseSession(JSON.stringify(session({ ...snap, sectors: { "RED-A": [{ x: 0, y: 0 }] } })))).toThrow(SessionError);
    expect(() => parseSession(JSON.stringify(session({ ...snap, sectors: [] })))).toThrow(SessionError);
    // Its fire roles, as a file may say them: no more than two, nor than it has targets.
    expect(parseSession(JSON.stringify(session({ ...snap, roles: 1 }))).opordDefence?.defender.roles).toBe(1);
    for (const roles of [3, -1, 0.5, "1"]) expect(() => parseSession(JSON.stringify(session({ ...snap, roles }))), String(roles)).toThrow(SessionError);
    expect(() => parseSession(JSON.stringify(session({ ...snap, targets: [{ x: 1, y: 1 }], roles: 2 })))).toThrow(SessionError);
  });
});
