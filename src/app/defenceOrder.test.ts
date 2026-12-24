import { describe, expect, it } from "vitest";
import { Game, makeCommandGroup, makeInfantry, makeMachineGunTeam, pointInPolygon, replayGame, stateDigest, type Point } from "../engine/index.js";
import { BATTLE_POSITION, ComputerDefender, deployBattlePositions, planDefenderFires } from "./computerSide.js";
import { DOCTRINAL_DRILL, DrillState, drillCombat, drillMovement, phaseLineAlong, type DrillTask } from "./drill.js";
import { ORDER_VERSION, battlePositionSpots, drawnOnlyMeasures, measuresInForce, validateOrder, type CompanyOrder, type ControlMeasure, type DefenceOrder } from "./order.js";
import { defenceMeasures } from "./orderTask.js";
import { SESSION_FORMAT, SESSION_VERSION, SessionError, parseSession, type Session } from "./session.js";
import { SCENARIOS } from "./scenario.js";
import { telAzekaAssaultListing } from "./scenarios/telAzekaAssault.js";

/** The defence's order (the author, 2026-12-24): the player writes the defending company's, and the engine carries it out. */

const square = (x0: number, y0: number, x1: number, y1: number): Point[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];
const defence = (measures: ControlMeasure[]): DefenceOrder => ({
  version: ORDER_VERSION,
  scenario: "telAzekaAssault",
  side: "RED",
  mission: { task: "defend" },
  execution: { intent: { purpose: "hold the shoulder", endState: "the attack broken short of it" }, measures },
});
const BP = (platoon = "RED-A", area = square(430, 440, 680, 540)): ControlMeasure => ({ kind: "battlePosition", name: "BP1", platoon, area });
const EA = (area = square(400, 580, 750, 760)): ControlMeasure => ({ kind: "engagementArea", name: "EA1", area });
const TL: ControlMeasure = { kind: "triggerLine", line: { name: "TL1", points: [{ x: 350, y: 650 }, { x: 850, y: 650 }] } };

describe("the defence's order: what it carries out", () => {
  it("plays with a battle position, an engagement area and a trigger line", () => {
    expect(validateOrder(defence([BP(), EA(), TL]), ["RED-A"], undefined, undefined, [{ x: 600, y: 950 }])).toEqual([]);
    expect(defenceMeasures(defence([BP(), EA(), TL]))).toEqual({ battlePositions: { "RED-A": square(430, 440, 680, 540) }, engagementArea: square(400, 580, 750, 760), openFireLine: [{ x: 350, y: 650 }, { x: 850, y: 650 }] });
  });

  it("refuses the attack's paragraphs in it, a battle position with no platoon, and one with no outline", () => {
    const withRecon = { ...defence([]), execution: { ...defence([]).execution, recon: { squads: 1 } } } as unknown as DefenceOrder;
    expect(validateOrder(withRecon).map((p) => p.code)).toEqual(["shape"]);
    const withObjective = { ...defence([]), mission: { task: "defend", objective: "OBJ" } } as unknown as DefenceOrder;
    expect(validateOrder(withObjective).map((p) => p.code)).toEqual(["shape"]);
    expect(validateOrder(defence([{ kind: "battlePosition", name: "BP1", area: square(0, 0, 100, 100) } as unknown as ControlMeasure])).map((p) => p.where)).toEqual(["battlePosition.platoon"]);
    expect(validateOrder(defence([{ kind: "engagementArea", name: "EA1" } as unknown as ControlMeasure])).map((p) => p.code)).toEqual(["measureNoPlace"]);
  });

  it("refuses a battle position of a platoon the side lacks, and one with no ground clear of the enemy", () => {
    expect(validateOrder(defence([BP("RED-B")]), ["RED-A"]).map((p) => p.code)).toEqual(["noSuchPlatoon"]);
    // The attacker 200 m below the outline: nowhere in it is 300 m clear.
    expect(validateOrder(defence([BP()]), ["RED-A"], undefined, undefined, [{ x: 555, y: 700 }]).map((p) => p.code)).toEqual(["battlePositionForward"]);
  });

  it("marks drawn only what the defence does not carry out yet, and a second of what it carries out one of", () => {
    const objective: ControlMeasure = { kind: "objective", name: "OBJ", at: { area: square(0, 0, 100, 100) } };
    const forWeapon: ControlMeasure = { kind: "triggerLine", weapon: "mortar", line: { name: "TL2", points: [{ x: 0, y: 0 }, { x: 100, y: 0 }] } };
    // The trigger line for one weapon first: it is drawn only by its form, and the next is the company's one.
    const order = defence([BP(), BP(), EA(), EA(square(0, 0, 100, 100)), forWeapon, TL, TL, objective]);
    expect(drawnOnlyMeasures(order)).toEqual([BP(), EA(square(0, 0, 100, 100)), forWeapon, TL, objective]);
    expect(measuresInForce(order)).toEqual([BP(), EA(), TL]);
    expect(validateOrder(order, ["RED-A"])).toEqual([]);
  });

  it("leaves the attack's order as it was: a battle position or an engagement area in it is drawn only", () => {
    const attack = { version: ORDER_VERSION, mission: { task: "attack", objective: "OBJ" }, execution: { measures: [BP(), EA()] } } as unknown as CompanyOrder;
    expect(drawnOnlyMeasures(attack)).toEqual([BP(), EA()]);
  });
});

/** A platoon of two squads, a gun and its command group, and an enemy 600 m south. */
function platoon() {
  const g = new Game({ seed: 3, trackIntel: false, enforceC2: false });
  for (const [id, x] of [["RED-A-1", 0], ["RED-A-2", 100]] as const) {
    const u = makeInfantry(id, "RED", "squad", { x, y: 0 }, 8);
    u.baseCover = "full";
    g.addUnit(u);
  }
  const gun = makeMachineGunTeam("RED-A-MG1", "RED", { x: 50, y: 0 }, 3);
  gun.baseCover = "full";
  g.addUnit(gun);
  g.addUnit(makeCommandGroup("RED-A-HQ", "RED", "platoon", { x: 50, y: -50 }, 3));
  g.addUnit(makeInfantry("RED-B-1", "RED", "squad", { x: 400, y: 0 }, 8));
  g.addUnit(makeInfantry("BLUE-1-1", "BLUE", "squad", { x: 50, y: 600 }, 8));
  return g;
}

describe("a battle position: its platoon set in it before the battle, dug in", () => {
  it("sets every force of the platoon inside the outline, apart, facing the engagement area, the reserve furthest back", () => {
    const g = platoon();
    const area = square(-100, -200, 150, -60);
    const ea = square(-100, 100, 200, 300);
    const set = deployBattlePositions(g, "RED", { "RED-A": area }, { x: 50, y: 600 }, DOCTRINAL_DRILL, { engagementArea: ea, reserves: ["RED-A-2"] });
    expect([...set.keys()].sort()).toEqual(["RED-A-1", "RED-A-2", "RED-A-HQ", "RED-A-MG1"]);
    const forces = ["RED-A-1", "RED-A-2", "RED-A-MG1", "RED-A-HQ"].map((id) => g.getUnit(id));
    for (const u of forces) expect(pointInPolygon(u.position, area)).toBe(true);
    for (const a of forces) for (const b of forces) if (a !== b) expect(Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y)).toBeGreaterThanOrEqual(BATTLE_POSITION.gaps.at(-1)!);
    // Dug in as the scenario prepared it, its parapet toward the area.
    expect(g.getUnit("RED-A-1").cover).toBe("full");
    expect(g.getUnit("RED-A-1").front).toBeGreaterThan(0);
    expect(g.getUnit("RED-A-1").front).toBeLessThan(180);
    // The reserve is no further forward than any squad of the line.
    expect(g.getUnit("RED-A-2").position.y).toBeLessThanOrEqual(Math.min(g.getUnit("RED-A-1").position.y, g.getUnit("RED-A-MG1").position.y));
    // On the back row of a wide one, where the front still has room.
    const wide = platoon();
    const across = square(-300, -200, 300, -60);
    deployBattlePositions(wide, "RED", { "RED-A": across }, { x: 50, y: 600 }, DOCTRINAL_DRILL, { engagementArea: ea, reserves: ["RED-A-2"] });
    expect(wide.getUnit("RED-A-2").position.y).toBe(Math.min(...battlePositionSpots(across).map((q) => q.y)));
    // A platoon given none stays where the scenario put it.
    expect(g.getUnit("RED-B-1").position).toEqual({ x: 400, y: 0 });
    // And the battle replays from its recording.
    expect(stateDigest(replayGame(g.toRecording()))).toBe(stateDigest(g));
  });

  it("leaves a force whose prepared post is inside the outline on it, and sets the rest round it", () => {
    const g = platoon();
    // Round the first squad's, the gun's and the command group's posts, not the second squad's (at 100, 0).
    const area = square(-60, -60, 60, 60);
    const set = deployBattlePositions(g, "RED", { "RED-A": area }, { x: 50, y: 600 }, DOCTRINAL_DRILL);
    expect([...set.keys()]).toEqual(["RED-A-2"]);
    expect([g.getUnit("RED-A-1").position, g.getUnit("RED-A-MG1").position, g.getUnit("RED-A-HQ").position]).toEqual([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: -50 }]);
    expect(g.toRecording().actions.filter((a) => a.kind === "deployInPosition").map((a) => (a as { unitId: string }).unitId)).toEqual(["RED-A-2"]);
    expect(pointInPolygon(g.getUnit("RED-A-2").position, area)).toBe(true);
  });

  it("puts the registered mortar targets in the engagement area, the nearest the positions first", () => {
    const g = new Game({ seed: 3, enforceC2: false, terrain: SCENARIOS.find((s) => s.id === "telAzekaAssault")!.build(1000).game.terrain });
    g.addUnit(makeInfantry("RED-A-1", "RED", "squad", { x: 570, y: 480 }, 8));
    const ea = square(400, 580, 750, 760);
    const targets = planDefenderFires(g, "RED", { x: 640, y: 940 }, 1200, 1000, "deadGround", 5, true, [], ea);
    expect(targets.length).toBe(5);
    for (const t of targets) expect(pointInPolygon(t, ea)).toBe(true);
  });
});

describe("an engagement area opens the defence's fire (ATP 3-21.10 para 3-60)", () => {
  function opened(task: Partial<DrillTask>, enemyAt: Point) {
    const g = new Game({ seed: 3, trackIntel: false, enforceC2: false });
    const rifles = g.addUnit(makeInfantry("RED-A-1", "RED", "squad", { x: 0, y: 0 }, 9));
    const gun = g.addUnit(makeMachineGunTeam("RED-A-MG1", "RED", { x: 40, y: 0 }, 3));
    const other = g.addUnit(makeInfantry("RED-B-1", "RED", "squad", { x: -200, y: 0 }, 9));
    g.addUnit(makeInfantry("B", "BLUE", "squad", enemyAt, 9));
    g.beginTurn();
    g.advanceToPhase("movement");
    const why: string[] = [];
    drillMovement(g, { side: "RED", attacking: false, objective: { x: 0, y: 700 }, ...task }, DOCTRINAL_DRILL, new DrillState(), { fireOpened: (w) => why.push(w) });
    return { rifles: g.standingOrderFor(rifles.id)?.engagementRange, gun: g.standingOrderFor(gun.id)?.engagementRange, other: g.standingOrderFor(other.id)?.engagementRange, why };
  }
  // Close in, where the side sees the enemy (no intelligence is kept: what is in sight is known).
  const ea = square(-200, 100, 200, 140);
  const line = phaseLineAlong([{ x: -300, y: 140 }, { x: 300, y: 140 }], { x: 0, y: 700 }, { x: 0, y: 0 });

  it("holds every weapon, the gun too, to the drill's range while the enemy it sees is short of it", () => {
    expect(opened({ engagementArea: ea }, { x: 0, y: 160 })).toEqual({ rifles: DOCTRINAL_DRILL.openFireRange, gun: DOCTRINAL_DRILL.openFireRange, other: DOCTRINAL_DRILL.openFireRange, why: [] });
    // Without the order the gun opens at its own reach, as before.
    expect(opened({}, { x: 0, y: 160 }).gun).toBe(DOCTRINAL_DRILL.machineGuns!.range);
  });

  it("opens every platoon's fire to its weapons' reach once the enemy is in the area, or across the line", () => {
    const open = { rifles: DOCTRINAL_DRILL.attackFireRange, gun: DOCTRINAL_DRILL.machineGuns!.range, other: DOCTRINAL_DRILL.attackFireRange };
    expect(opened({ engagementArea: ea }, { x: 0, y: 120 })).toEqual({ ...open, why: ["engagementArea"] });
    expect(opened({ openFireLine: line }, { x: 0, y: 120 })).toEqual({ ...open, why: ["triggerLine"] });
    expect(opened({ openFireLine: line }, { x: 0, y: 160 }).why).toEqual([]);
  });

  it("fires on the enemy in the area in the same turn's fire phase", () => {
    const g = new Game({ seed: 3, trackIntel: false, enforceC2: false });
    const rifles = g.addUnit(makeInfantry("RED-A-1", "RED", "squad", { x: 0, y: 0 }, 9));
    g.addUnit(makeInfantry("B", "BLUE", "squad", { x: 0, y: 250 }, 9));
    g.beginTurn();
    const state = new DrillState();
    const task: DrillTask = { side: "RED", attacking: false, objective: { x: 0, y: 700 }, engagementArea: square(-200, 200, 200, 300) };
    g.advanceToPhase("combat");
    drillCombat(g, task, DOCTRINAL_DRILL, state);
    expect(rifles.firedThisTurn).toBe(true);
  });
});

describe("the defence's order across a save", () => {
  it("keeps the defender's engagement area and trigger line, and refuses a save whose area or line is not one", () => {
    const built = telAzekaAssaultListing.build(1000);
    const ai = new ComputerDefender(built.game, "RED", built, DOCTRINAL_DRILL, defenceMeasures(defence([BP(), EA(), TL])));
    ai.plan(built.game);
    // Every force of the platoon is in its battle position.
    for (const u of built.game.units.filter((x) => x.id.startsWith("RED-A-"))) expect(pointInPolygon(u.position, square(430, 440, 680, 540))).toBe(true);
    const snap = ai.snapshot();
    expect(snap.engagementArea).toEqual(square(400, 580, 750, 760));
    expect(snap.openFireLine?.line).toEqual([{ x: 350, y: 650 }, { x: 850, y: 650 }]);
    expect(ComputerDefender.restore(built.game, snap, built).snapshot()).toEqual(snap);
    built.game.beginTurn();
    built.game.advanceToPhase("targeting");
    const session: Session = {
      format: SESSION_FORMAT,
      version: SESSION_VERSION,
      scenarioId: telAzekaAssaultListing.id,
      recording: built.game.toRecording(),
      digest: stateDigest(built.game),
      ui: { stage: "activation", activations: [{ phase: "targeting", side: "BLUE" }], actIndex: 0, planningIndex: 0, planned: true, log: [], missionsUsed: {}, reported: [], toldDown: [] },
      computer: snap,
    };
    expect(parseSession(JSON.stringify(session)).computer).toEqual(snap);
    const refused = (change: (c: Record<string, unknown>) => void) => {
      const copy = JSON.parse(JSON.stringify(session));
      change(copy.computer);
      try {
        parseSession(JSON.stringify(copy));
        return null;
      } catch (err) {
        return err instanceof SessionError ? err.problem : "threw something else";
      }
    };
    expect(refused((c) => (c.engagementArea = [{ x: 0, y: 0 }]))).toBe("notASession");
    expect(refused((c) => ((c.openFireLine as Record<string, unknown>).side = 2))).toBe("notASession");
    expect(refused((c) => ((c.openFireLine as Record<string, unknown>).line = [{ x: 0 }]))).toBe("notASession");
  });
});
