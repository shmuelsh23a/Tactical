import { describe, expect, it } from "vitest";
import { DEPLOY_CLEAR_OF_ENEMY_M, EYE_HEIGHT, Game, distance, makeCommandGroup, makeInfantry, makeMachineGunTeam, pointInPolygon, replayGame, stateDigest, type MapObject, type Point, type Terrain } from "../engine/index.js";
import { isDeadGround } from "./deadGround.js";
import { BATTLE_POSITION, ComputerDefender, deployBattlePositions, planDefenderFires } from "./computerSide.js";
import { DOCTRINAL_DRILL, DrillState, drillCombat, drillMovement, phaseLineAlong, type DrillTask } from "./drill.js";
import { ORDER_VERSION, battlePositionSpots, carriesOut, refusedMeasures, validateOrder, type CompanyOrder, type ControlMeasure, type DefenceOrder } from "./order.js";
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

  it("refuses a measure with no drawing that the defence does not carry out: nothing in an order is ignored", () => {
    for (const extra of [
      { kind: "objective", name: "OBJ", at: { suggested: "brief" } },
      { kind: "checkpoint", name: "CP1", at: { suggested: "flank" } },
      { kind: "limitOfAdvance", beyondM: 200 },
    ] as unknown as ControlMeasure[])
      expect(validateOrder(defence([BP(), extra]), ["RED-A"]).map((p) => p.code), extra.kind).toEqual(["notCarriedOut"]);
  });

  it("refuses a drawn measure the defence does not carry out, and a second of what it carries out one of (decision 128)", () => {
    const objective: ControlMeasure = { kind: "objective", name: "OBJ", at: { area: square(0, 0, 100, 100) } };
    const forWeapon: ControlMeasure = { kind: "triggerLine", weapon: "mortar", line: { name: "TL2", points: [{ x: 0, y: 0 }, { x: 100, y: 0 }] } };
    // The trigger line for one weapon first: it is refused by its form, and the next is the company's one.
    const order = defence([BP(), BP(), EA(), EA(square(0, 0, 100, 100)), forWeapon, TL, TL, objective]);
    expect(refusedMeasures(order)).toEqual([BP(), EA(square(0, 0, 100, 100)), forWeapon, TL, objective]);
    expect(validateOrder(order, ["RED-A"]).map((p) => [p.code, p.kind, p.task])).toEqual([
      ["onePositionAPlatoon", "battlePosition", undefined],
      ["oneACompany", "engagementArea", undefined],
      ["formNotYet", "triggerLine", "defend"],
      ["oneACompany", "triggerLine", undefined],
      ["notCarriedOut", "objective", "defend"],
    ]);
    expect(validateOrder(defence([BP(), EA(), TL]), ["RED-A"])).toEqual([]);
  });

  it("refuses a battle position or an engagement area in the attack's order: the defence's, which the attack does not carry out", () => {
    const attack = { version: ORDER_VERSION, mission: { task: "attack", objective: "OBJ" }, execution: { measures: [BP(), EA()] } } as unknown as CompanyOrder;
    expect(refusedMeasures(attack)).toEqual([BP(), EA()]);
  });
});

/** A platoon of two squads, a gun and its command group, and an enemy 600 m south. */
function platoon(terrain?: Terrain) {
  const g = new Game({ seed: 3, trackIntel: false, enforceC2: false, ...(terrain ? { terrain } : {}) });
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

describe("each tab's tools are its order's task's (decision 128, the drawn-only rule gone)", () => {
  it("offers the defence its own measures and none of the attack's, and the attack none of the defence's", () => {
    for (const k of ["battlePosition", "engagementArea", "triggerLine", "targetReferencePoint", "sectorOfFire"] as const) expect(carriesOut(k, "defend"), k).toBe(true);
    for (const k of ["phaseLine", "boundary", "fscm", "lineOfDeparture", "objective", "axisOfAdvance"] as const) expect(carriesOut(k, "defend"), k).toBe(false);
    for (const k of ["battlePosition", "engagementArea"] as const) expect(carriesOut(k, "attack"), k).toBe(false);
    for (const k of ["phaseLine", "boundary", "triggerLine", "targetReferencePoint", "sectorOfFire"] as const) expect(carriesOut(k, "attack"), k).toBe(true);
  });
});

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

  it("moves a force whose post is inside the outline but within 300 m of the enemy, to ground clear of it", () => {
    const g = platoon();
    const near = { x: 0, y: 280 };
    g.addUnit(makeInfantry("BLUE-1-2", "BLUE", "squad", near, 8));
    const set = deployBattlePositions(g, "RED", { "RED-A": square(-60, -60, 60, 60) }, { x: 50, y: 600 }, DOCTRINAL_DRILL);
    // The first squad (280 m off) and the gun (284 m) are moved; the command group (333 m) and the far squad stay.
    expect([...set.keys()].sort()).toEqual(["RED-A-1", "RED-A-2", "RED-A-MG1"]);
    for (const at of set.values()) expect(distance(at, near)).toBeGreaterThanOrEqual(DEPLOY_CLEAR_OF_ENEMY_M);
  });

  it("sets no force off the map, and none in a house while the outline has open ground", () => {
    const g = platoon();
    const area = square(-200, 100, 40, 250);
    deployBattlePositions(g, "RED", { "RED-A": area }, { x: 50, y: 600 }, DOCTRINAL_DRILL, { extent: { width: 1000, height: 1000 } });
    for (const id of ["RED-A-1", "RED-A-2", "RED-A-MG1", "RED-A-HQ"]) expect(g.getUnit(id).position.x, id).toBeGreaterThanOrEqual(0);
    const house: MapObject = { id: "house", kind: "building", footprint: { shape: "polygon", points: square(-100, 90, 100, 250) } };
    const built = platoon({ objects: [house] });
    const set = deployBattlePositions(built, "RED", { "RED-A": square(-100, 100, 100, 300) }, { x: 50, y: 600 }, DOCTRINAL_DRILL);
    expect(set.size).toBe(4);
    for (const at of set.values()) expect(pointInPolygon(at, house.footprint.shape === "polygon" ? house.footprint.points : [])).toBe(false);
  });

  it("puts the registered mortar targets in the engagement area, the nearest the positions first", () => {
    const g = new Game({ seed: 3, enforceC2: false, terrain: SCENARIOS.find((s) => s.id === "telAzekaAssault")!.build(1000).game.terrain });
    g.addUnit(makeInfantry("RED-A-1", "RED", "squad", { x: 570, y: 480 }, 8));
    const ea = square(400, 580, 750, 760);
    const targets = planDefenderFires(g, "RED", { x: 640, y: 940 }, 1200, 1000, "deadGround", 5, true, [], ea);
    expect(targets.length).toBe(5);
    for (const t of targets) expect(pointInPolygon(t, ea)).toBe(true);
    // Dead ground first, as without the area: the targets the positions cannot see come before those they can.
    const query = { terrain: g.terrain, watchers: [{ x: 570, y: 480 }], watcherEye: EYE_HEIGHT.fullCover, reach: Infinity };
    const dead = targets.map((t) => isDeadGround(query, t));
    expect(dead.some(Boolean) && dead.some((d) => !d)).toBe(true);
    expect(dead).toEqual([...dead].sort((a, b) => Number(b) - Number(a)));
    // And the nearest the positions first among each.
    const from = (t: Point) => distance(t, { x: 570, y: 480 });
    for (const kind of [true, false]) {
      const d = targets.filter((_, i) => dead[i] === kind).map(from);
      expect(d).toEqual([...d].sort((a, b) => a - b));
    }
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

  it("opens on what the side has seen this turn or last: not on a contact gone stale, nor on an enemy it has not seen", () => {
    const g = new Game({ seed: 3, trackIntel: true, enforceC2: false });
    g.addUnit(makeInfantry("RED-A-1", "RED", "squad", { x: 0, y: 0 }, 9));
    const enemy = g.addUnit(makeInfantry("B", "BLUE", "squad", { x: 0, y: 120 }, 9));
    // Out of sight, deep in an area of its own, the whole battle: never seen there.
    g.addUnit(makeInfantry("B-far", "BLUE", "squad", { x: 0, y: 5000 }, 9));
    const far = square(-200, 4900, 200, 5100);
    g.beginTurn();
    // It shows itself by firing: the side has it on its map, seen this turn.
    g.advanceToPhase("combat");
    g.fire("B", "RED-A-1", { weapon: "smallArms" });
    // Into turn 2: closing the turn opens the next.
    g.advanceToPhase("initiative");
    g.advanceToPhase("movement");
    expect(g.turn).toBe(2);
    expect(g.contactsFor("RED").find((c) => c.unitId === "B")?.lastSeenTurn).toBe(1);
    expect(g.contactsFor("RED").some((c) => c.unitId === "B-far")).toBe(false);
    const why: string[] = [];
    const task = (area: Point[]): DrillTask => ({ side: "RED", attacking: false, objective: { x: 0, y: 700 }, engagementArea: area });
    drillMovement(g, task(far), DOCTRINAL_DRILL, new DrillState(), { fireOpened: (w) => why.push(w) });
    expect(why).toEqual([]);
    // Seen last turn, it is still fresh: the fire opens on it (wide: where it was seen is an estimate).
    const area = square(-400, 40, 400, 400);
    drillMovement(g, task(area), DOCTRINAL_DRILL, new DrillState(), { fireOpened: (w) => why.push(w) });
    expect(why).toEqual(["engagementArea"]);
    why.length = 0;
    // Gone from sight, its contact left in the area: a turn later, it is no longer fresh.
    enemy.position = { x: 0, y: 9000 };
    g.advanceToPhase("initiative");
    g.advanceToPhase("movement");
    expect(g.turn).toBe(3);
    expect(g.contactsFor("RED").find((c) => c.unitId === "B")?.lastSeenTurn).toBe(1);
    drillMovement(g, task(area), DOCTRINAL_DRILL, new DrillState(), { fireOpened: (w) => why.push(w) });
    expect(why).toEqual([]);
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
