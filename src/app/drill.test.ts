import { describe, expect, it, vi } from "vitest";
import { ASSAULT_RANGE_M, Game, makeCommandGroup, makeInfantry, makeMachineGunTeam, type Tunnel } from "../engine/index.js";
import {
  DOCTRINAL_DRILL,
  DrillState,
  PLAIN_SCRIPT,
  SQUAD_GRENADIERS,
  WESTERN_DRILL,
  drillCombat,
  drillMovement,
  fireGrenadiers,
  platoonIn,
  SCOUT_GIVE_UP_TURNS,
  type DrillTask,
} from "./drill.js";
import { HOLD_SHORT_M, type CompanyOrders } from "./company.js";

/**
 * The squad drill (backlog 15 and 20): data a simulated subordinate carries
 * out. What it must never do is pinned here — see what its side has not seen,
 * or fight outside the rules — and so is what each of its parameters means.
 */
function field(trackIntel = true) {
  const g = new Game({ seed: 3, trackIntel, enforceC2: false });
  const blue = g.addUnit(makeInfantry("B", "BLUE", "squad", { x: 0, y: 0 }, 9));
  g.addUnit(makeCommandGroup("B-HQ", "BLUE", "platoon", { x: 0, y: -80 }));
  g.beginTurn();
  return { g, blue };
}
const attack: DrillTask = { side: "BLUE", attacking: true, objective: { x: 0, y: 600 } };

describe("the squad drill", () => {
  it("keeps its command group on the map when its squads stand on the objective itself", () => {
    // The squads' centre on the objective: there is no "behind" to step back
    // to, and the command group once went to NaN (the raid, 39 battles in 100).
    const { g } = field();
    g.advanceToPhase("movement");
    drillMovement(g, { side: "BLUE", attacking: true, objective: { x: 0, y: 0 } }, PLAIN_SCRIPT, new DrillState());
    const hq = g.getUnit("B-HQ");
    expect(Number.isFinite(hq.position.x) && Number.isFinite(hq.position.y)).toBe(true);
    // …and the engine refuses such a move outright.
    expect(() => g.moveUnit("B", { x: NaN, y: 0 })).toThrow(/cannot move to/);
  });

  it("never shoots at an enemy its side has not found", () => {
    const { g, blue } = field();
    g.addUnit(makeInfantry("R", "RED", "squad", { x: 0, y: 150 }, 9));
    g.advanceToPhase("combat");
    drillCombat(g, attack, PLAIN_SCRIPT);
    // Nothing detected, so nothing shot at — though the enemy is in plain reach.
    expect(blue.firedThisTurn).toBe(false);
  });

  it("shoots into its own sector before it shoots at the nearest enemy", () => {
    // Without the knowledge model the side sees everything in 300 m, so the
    // targets are known; one dead ahead at 250 m, one off to the flank at 120.
    const { g } = field(false);
    const ahead = g.addUnit(makeInfantry("R1", "RED", "squad", { x: 0, y: 250 }, 9));
    const flank = g.addUnit(makeInfantry("R2", "RED", "squad", { x: 120, y: 20 }, 9));
    g.advanceToPhase("combat");
    const shotAt: string[] = [];
    const fire = g.fire.bind(g);
    g.fire = (a, t, o) => (shotAt.push(t), fire(a, t, o));
    drillCombat(g, attack, WESTERN_DRILL);
    expect(shotAt[0]).toBe(ahead.id);
    // The plain script takes the nearest, sector or no sector.
    const again = field(false);
    again.g.addUnit(makeInfantry("R1", "RED", "squad", { x: 0, y: 250 }, 9));
    again.g.addUnit(makeInfantry("R2", "RED", "squad", { x: 120, y: 20 }, 9));
    again.g.advanceToPhase("combat");
    const plainShots: string[] = [];
    const fire2 = again.g.fire.bind(again.g);
    again.g.fire = (a, t, o) => (plainShots.push(t), fire2(a, t, o));
    drillCombat(again.g, attack, PLAIN_SCRIPT);
    expect(plainShots[0]).toBe(flank.id);
  });

  it("gives a defender its fire discipline as an order, so covering fire keeps it too", () => {
    const g = new Game({ seed: 3, enforceC2: false });
    const red = g.addUnit(makeInfantry("R", "RED", "squad", { x: 0, y: 0 }, 9));
    g.beginTurn();
    g.advanceToPhase("movement");
    drillMovement(g, { side: "RED", attacking: false, objective: { x: 0, y: -600 } }, WESTERN_DRILL, new DrillState());
    expect(g.standingOrderFor(red.id)).toMatchObject({ holdFire: true, engagementRange: WESTERN_DRILL.openFireRange });
  });

  it("keeps a defending command post where it was set up, and brings an attacker's up behind its squads", () => {
    const g = new Game({ seed: 3, enforceC2: false });
    g.addUnit(makeInfantry("R", "RED", "squad", { x: 0, y: 0 }, 9));
    const post = g.addUnit(makeCommandGroup("R-HQ", "RED", "company", { x: 0, y: -300 }));
    g.addUnit(makeInfantry("B", "BLUE", "squad", { x: 0, y: 900 }, 9));
    const hq = g.addUnit(makeCommandGroup("B-HQ", "BLUE", "platoon", { x: 0, y: 1200 }));
    g.beginTurn();
    g.advanceToPhase("movement");
    drillMovement(g, { side: "RED", attacking: false, objective: { x: 0, y: 900 } }, WESTERN_DRILL, new DrillState());
    expect(post.position).toEqual({ x: 0, y: -300 });
    drillMovement(g, { side: "BLUE", attacking: true, objective: { x: 0, y: 0 } }, WESTERN_DRILL, new DrillState());
    expect(hq.position.y).toBeLessThan(1200);
  });

  it("moves a shelled defender off its position once, to the rear, when no enemy is close", () => {
    const g = new Game({ seed: 3, enforceC2: false });
    const red = g.addUnit(makeInfantry("R", "RED", "squad", { x: 0, y: 0 }, 9));
    red.downUnderShelling = true;
    g.beginTurn();
    g.advanceToPhase("movement");
    const drill = { ...WESTERN_DRILL, displace: { metres: 100, contactWithin: 300 } };
    const defend = { side: "RED" as const, attacking: false, objective: { x: 0, y: -600 } };
    const state = new DrillState();
    drillMovement(g, defend, drill, state);
    // Away from where the attacker comes from, and only once.
    expect(red.position.y).toBeGreaterThan(0);
    expect(state.displaced.has(red.id)).toBe(true);
    // Without the option it stays in its hole.
    const h = new Game({ seed: 3, enforceC2: false });
    const stays = h.addUnit(makeInfantry("R", "RED", "squad", { x: 0, y: 0 }, 9));
    stays.downUnderShelling = true;
    h.beginTurn();
    h.advanceToPhase("movement");
    drillMovement(h, defend, WESTERN_DRILL, new DrillState());
    expect(stays.position).toEqual({ x: 0, y: 0 });
  });

  it("breaks contact once at half strength, and then holds where it fell back to", () => {
    const { g, blue } = field(false);
    g.addUnit(makeInfantry("R", "RED", "squad", { x: 0, y: 200 }, 9));
    const state = new DrillState();
    g.advanceToPhase("movement");
    state.startingStrength(blue);
    blue.soldiers!.slice(0, 5).forEach((s) => (s.neutralized = true));
    drillMovement(g, attack, WESTERN_DRILL, state);
    expect(g.standingOrderFor(blue.id)?.withdraw).toBe(true);
    expect(blue.position.y).toBeLessThan(0);
    // Next turn it does not run again, nor go forward: it holds.
    g.advanceToPhase("summary");
    g.advanceToPhase("movement");
    const y = blue.position.y;
    drillMovement(g, attack, WESTERN_DRILL, state);
    const order = g.standingOrderFor(blue.id);
    expect(order?.destination == null || order.withdraw === true).toBe(true);
    expect(blue.position.y).toBeLessThanOrEqual(y);
  });
});

describe("a squad's grenadiers (rules decision 45)", () => {
  const facing = (range: number, men = 9) => {
    const g = new Game({ seed: 3, enforceC2: false });
    const blue = g.addUnit(makeInfantry("B", "BLUE", "squad", { x: 0, y: 0 }, men));
    const red = g.addUnit(makeInfantry("R", "RED", "platoon", { x: 0, y: range }, 30));
    g.beginTurn();
    g.advanceToPhase("combat");
    return { g, blue, red };
  };

  it("fires one launcher for every four men still fighting, inside the rifle grenade's reach", () => {
    const { g, blue, red } = facing(80);
    const volleys = fireGrenadiers(g, blue, red, SQUAD_GRENADIERS.menPerLauncher);
    expect(volleys).toHaveLength(2);
    expect(volleys.every((v) => v.fired)).toBe(true);
    // A fire team carries one.
    const team = facing(80, 4);
    expect(fireGrenadiers(team.g, team.blue, team.red, 4)).toHaveLength(1);
  });

  it("holds them beyond it, so no shot is taken that could not land", () => {
    const { g, blue, red } = facing(150);
    expect(fireGrenadiers(g, blue, red, SQUAD_GRENADIERS.menPerLauncher)).toHaveLength(0);
    expect(blue.firedThisTurn).toBe(false);
  });

  it("is the drills' own rule", () => {
    expect(PLAIN_SCRIPT.grenadiers).toBe(SQUAD_GRENADIERS);
    expect(WESTERN_DRILL.grenadiers).toBe(SQUAD_GRENADIERS);
  });
});

/**
 * How a squad carries out its company's reconnaissance orders (rules
 * decisions 52–54). Which squads scout and when the rest go are the
 * company's (`company.test.ts`); how a scout bounds, looks, holds its fire
 * and lies up, and how the rest wait, are the drill's.
 */
describe("the drill carrying out its company's orders", () => {
  function field() {
    const g = new Game({ seed: 3, trackIntel: true, enforceC2: false });
    const lead = g.addUnit(makeInfantry("B1", "BLUE", "squad", { x: 0, y: 40 }, 9));
    const rest = g.addUnit(makeInfantry("B2", "BLUE", "squad", { x: 80, y: 0 }, 9));
    g.beginTurn();
    g.setScouting(lead.id, true);
    return { g, lead, rest };
  }
  const orders = (o: Partial<CompanyOrders> = {}): DrillTask => ({
    ...attack,
    company: { scouts: new Map([["B1", null]]), scoutsLieUp: false, hold: true, waitAt: new Map(), ...o },
  });

  it("sends the scout ahead holding its fire, and holds the rest where they stand", () => {
    const { g, lead, rest } = field();
    g.advanceToPhase("movement");
    drillMovement(g, orders(), PLAIN_SCRIPT, new DrillState());
    expect(lead.position.y).toBeGreaterThan(40);
    expect(g.standingOrderFor(lead.id)?.holdFire).toBe(true);
    expect(rest.position).toEqual({ x: 80, y: 0 });
  });

  it("holds the rest where the company says: in dead ground, if it has any sense", () => {
    const { g, rest } = field();
    g.advanceToPhase("movement");
    drillMovement(g, orders({ waitAt: new Map([["B2", { x: 80, y: -40 }]]) }), PLAIN_SCRIPT, new DrillState());
    expect(rest.position).toEqual({ x: 80, y: -40 });
  });

  it("bounds and observes: after each bound the scout halts to watch", () => {
    const { g, lead } = field();
    const state = new DrillState();
    const looking = { ...PLAIN_SCRIPT, scouting: { watchTurns: 2 } };
    const ys: number[] = [];
    for (let t = 0; t < 6; t++) {
      g.advanceToPhase("movement");
      drillMovement(g, orders(), looking, state);
      ys.push(Math.round(lead.position.y));
      g.advanceToPhase("initiative");
    }
    // Two turns watching, one bound, two watching, one bound.
    expect(ys).toEqual([40, 40, 90, 90, 90, 140]);
  });

  it("goes to its observation point and lies up there", () => {
    const { g, lead } = field();
    const state = new DrillState();
    const post = { x: 0, y: 140 };
    for (let t = 0; t < 5; t++) {
      g.advanceToPhase("movement");
      drillMovement(g, orders({ scouts: new Map([["B1", post]]) }), PLAIN_SCRIPT, state);
      g.advanceToPhase("initiative");
    }
    expect(lead.position).toEqual(post);
  });

  it("at its point seeing nothing, goes on by itself, unless its commander decides that (scoutsStay)", () => {
    const run = (scoutsStay: boolean) => {
      const { g, lead } = field();
      const state = new DrillState();
      const post = { x: 0, y: 90 };
      for (let t = 0; t < SCOUT_GIVE_UP_TURNS + 6; t++) {
        g.advanceToPhase("movement");
        drillMovement(g, orders({ scouts: new Map([["B1", post]]), ...(scoutsStay ? { scoutsStay } : {}) }), PLAIN_SCRIPT, state);
        g.advanceToPhase("initiative");
      }
      return lead.position.y;
    };
    expect(run(false)).toBeGreaterThan(90);
    expect(run(true)).toBe(90);
  });

  it("lies up and watches when told, and never fires: what it sees stays on the map", () => {
    const { g, lead } = field();
    const red = g.addUnit(makeInfantry("R", "RED", "squad", { x: 0, y: 200 }, 9));
    g.advanceToPhase("combat");
    g.fire(red.id, lead.id, { weapon: "smallArms" });
    expect(g.knows("BLUE", red.id)).toBe(true);
    drillCombat(g, orders(), PLAIN_SCRIPT);
    expect(lead.firedThisTurn).toBe(false);
    g.advanceToPhase("initiative");
    g.advanceToPhase("movement");
    const at = { ...lead.position };
    drillMovement(g, orders({ scoutsLieUp: true }), PLAIN_SCRIPT, new DrillState());
    expect(lead.position).toEqual(at);
  });

  it("lets the rest go when the company does", () => {
    const { g, rest } = field();
    const state = new DrillState();
    for (let t = 0; t < 2; t++) {
      g.advanceToPhase("movement");
      drillMovement(g, orders({ hold: false, scoutsLieUp: true }), PLAIN_SCRIPT, state);
      g.advanceToPhase("initiative");
    }
    expect(rest.position).not.toEqual({ x: 80, y: 0 });
  });
});

describe("a scout on its way to its observation point", () => {
  it("goes on to it when the company has the enemy in sight, and lies up once there", () => {
    const g = new Game({ seed: 3, trackIntel: true, enforceC2: false });
    const scout = g.addUnit(makeInfantry("B1", "BLUE", "squad", { x: 0, y: 40 }, 9));
    g.addUnit(makeInfantry("B2", "BLUE", "squad", { x: 80, y: 0 }, 9));
    g.beginTurn();
    g.setScouting(scout.id, true);
    const post = { x: 0, y: 190 };
    const task: DrillTask = {
      ...attack,
      company: { scouts: new Map([["B1", post]]), scoutsLieUp: true, hold: true, waitAt: new Map() },
    };
    const state = new DrillState();
    for (let t = 0; t < 8; t++) {
      g.advanceToPhase("movement");
      drillMovement(g, task, PLAIN_SCRIPT, state);
      g.advanceToPhase("initiative");
    }
    expect(scout.position).toEqual(post);
  });
});

describe("the company's axis and base of fire", () => {
  it("goes by the axis point before the objective", () => {
    const g = new Game({ seed: 3, trackIntel: true, enforceC2: false });
    const squad = g.addUnit(makeInfantry("B2", "BLUE", "squad", { x: 0, y: 0 }, 9));
    g.beginTurn();
    const via = { x: -300, y: 0 };
    const task: DrillTask = { ...attack, company: { scouts: new Map(), scoutsLieUp: false, hold: false, waitAt: new Map(), attackVia: via } };
    const state = new DrillState();
    g.advanceToPhase("movement");
    drillMovement(g, task, PLAIN_SCRIPT, state);
    // Heading west, to the axis point, not north to the objective at (0, 600).
    expect(squad.position.x).toBeLessThan(0);
    expect(squad.position.y).toBe(0);
  });

  it("lets its scouts fire once the company has gone, when told to give a base of fire", () => {
    const setUp = (scoutsFire: boolean, hold: boolean) => {
      const g = new Game({ seed: 3, enforceC2: false });
      const scout = g.addUnit(makeInfantry("B1", "BLUE", "squad", { x: 0, y: 0 }, 9));
      g.addUnit(makeInfantry("R", "RED", "squad", { x: 0, y: 150 }, 9));
      g.beginTurn();
      g.advanceToPhase("combat");
      const company = { scouts: new Map([["B1", null]]), scoutsLieUp: true, hold, waitAt: new Map(), scoutsFire };
      drillCombat(g, { ...attack, company }, PLAIN_SCRIPT);
      return scout.firedThisTurn;
    };
    expect(setUp(true, false)).toBe(true);
    expect(setUp(false, false)).toBe(false);
    expect(setUp(true, true)).toBe(false); // not while the company still holds
  });
});

/**
 * Platoon control once the company goes (item 2): each platoon's task, bounding
 * by platoon, and holding short until the fires lift. The company commander
 * gives them (`company.ts`); the squads carry them out.
 */
describe("the drill carrying out its platoons' tasks", () => {
  function field() {
    const g = new Game({ seed: 3, trackIntel: true, enforceC2: false });
    const a = g.addUnit(makeInfantry("BLUE-1-1", "BLUE", "squad", { x: 0, y: 200 }, 9));
    const b = g.addUnit(makeInfantry("BLUE-2-1", "BLUE", "squad", { x: 60, y: 200 }, 9));
    const r = g.addUnit(makeInfantry("R", "RED", "squad", { x: 0, y: 500 }, 9));
    g.beginTurn();
    // Found by its fire: the mark stays where it was seen.
    g.advanceToPhase("combat");
    g.fire(r.id, a.id, { weapon: "smallArms" });
    g.fire(r.id, b.id, { weapon: "smallArms" });
    g.advanceToPhase("initiative");
    // Then the squads start from out of small-arms reach.
    a.position = { x: 0, y: 0 };
    b.position = { x: 60, y: 0 };
    return { g, a, b };
  }
  const platoonOf = new Map([
    ["BLUE-1-1", "BLUE-1"],
    ["BLUE-2-1", "BLUE-2"],
  ]);
  const orders = (o: Partial<CompanyOrders> = {}): DrillTask => ({
    ...attack,
    objective: { x: 0, y: 500 },
    company: { scouts: new Map(), scoutsLieUp: false, hold: false, waitAt: new Map(), platoonOf, fallBackTo: { x: 30, y: -100 }, ...o },
  });
  const turn = (g: Game, task: DrillTask, state = new DrillState()) => {
    g.advanceToPhase("movement");
    drillMovement(g, task, PLAIN_SCRIPT, state);
    g.advanceToPhase("initiative");
  };

  it("halts a platoon told to halt, and moves the one told to assault", () => {
    const { g, a, b } = field();
    const state = new DrillState();
    for (let t = 0; t < 3; t++) turn(g, orders({ platoonTasks: new Map([["BLUE-1", "halt"]]) }), state);
    expect(a.position).toEqual({ x: 0, y: 0 });
    expect(b.position.y).toBeGreaterThan(0);
  });

  it("holds the reserve where it waited, and pulls a platoon back to the start line", () => {
    const { g, a, b } = field();
    const tasks = new Map([
      ["BLUE-1", "reserve" as const],
      ["BLUE-2", "withdraw" as const],
    ]);
    for (let t = 0; t < 4; t++) turn(g, orders({ platoonTasks: tasks }));
    expect(a.position).toEqual({ x: 0, y: 0 });
    expect(b.position.y).toBeLessThan(0);
  });

  it("gives a base of fire: closes to small-arms reach, then halts", () => {
    // With no map to search for a firing position (decision 112), it holds in reach: it never charges.
    const { g, a } = field();
    const state = new DrillState();
    for (let t = 0; t < 8; t++) turn(g, orders({ platoonTasks: new Map([["BLUE-1", "support"]]) }), state);
    const d = 500 - a.position.y;
    expect(d).toBeLessThanOrEqual(PLAIN_SCRIPT.attackFireRange);
    expect(d).toBeGreaterThan(PLAIN_SCRIPT.attackFireRange - 120);
  });

  it("holds the assault short of the enemy until the fires lift", () => {
    const { g, a } = field();
    const state = new DrillState();
    for (let t = 0; t < 12; t++) turn(g, orders({ holdShort: true }), state);
    expect(500 - a.position.y).toBeGreaterThan(HOLD_SHORT_M - 60);
    expect(500 - a.position.y).toBeLessThanOrEqual(HOLD_SHORT_M + 60);
  });

  it("bounds by platoon: one moves while the other halts", () => {
    const { g, a, b } = field();
    g.advanceToPhase("movement");
    const [ay, by] = [a.position.y, b.position.y];
    drillMovement(g, orders({ boundByPlatoon: true }), PLAIN_SCRIPT, new DrillState());
    const moved = [a.position.y > ay, b.position.y > by];
    expect(moved.filter(Boolean)).toHaveLength(1);
  });
});

describe("a defending platoon's reserve (rules decision 60)", () => {
  // RED holds facing south: a forward squad on its post at the origin, the
  // platoon's reserve 100 m behind it. Without the knowledge model the side
  // sees what is in 300 m, so an enemy on the post is known.
  const defend = (reserves = ["RED-A-1"]): DrillTask => ({
    side: "RED",
    attacking: false,
    objective: { x: 0, y: 600 },
    reserves: new Set(reserves),
  });
  function field(enemyAt = { x: 0, y: 30 }) {
    const g = new Game({ seed: 3, trackIntel: false, enforceC2: false });
    const reserve = g.addUnit(makeInfantry("RED-A-1", "RED", "squad", { x: 0, y: -100 }, 8));
    const forward = g.addUnit(makeInfantry("RED-A-2", "RED", "squad", { x: 0, y: 0 }, 8));
    const enemy = g.addUnit(makeInfantry("B", "BLUE", "squad", enemyAt, 8));
    g.beginTurn();
    return { g, reserve, forward, enemy };
  }
  const move = (g: Game, task: DrillTask, state: DrillState, drill = PLAIN_SCRIPT) => {
    g.advanceToPhase("movement");
    drillMovement(g, task, drill, state);
  };

  it("holds the reserve in its position while the forward squad holds its post", () => {
    const { g, reserve } = field();
    const state = new DrillState();
    move(g, defend(), state);
    expect(state.counterattacking.size).toBe(0);
    expect(reserve.position).toEqual({ x: 0, y: -100 });
    expect(g.standingOrderFor(reserve.id)).toMatchObject({ holdFire: true });
  });

  it("counterattacks a lost post: its squad out of the fight, an enemy known on it", () => {
    const { g, reserve, forward } = field();
    const state = new DrillState();
    move(g, defend(), state); // the drill learns the posts
    g.advanceToPhase("initiative");
    forward.neutralized = true;
    move(g, defend(), state);
    expect(state.counterattacking.get(reserve.id)).toEqual({ x: 0, y: 0 });
    expect(g.standingOrderFor(reserve.id)).toMatchObject({ gait: PLAIN_SCRIPT.counterattack!.gait });
    expect(g.standingOrderFor(reserve.id)?.holdFire).not.toBe(true);
    expect(reserve.position.y).toBeGreaterThan(-100);
  });

  it("does not go while no enemy is known on the lost post", () => {
    const { g, reserve, forward } = field({ x: 0, y: 200 });
    const state = new DrillState();
    move(g, defend(), state);
    g.advanceToPhase("initiative");
    forward.neutralized = true;
    move(g, defend(), state);
    expect(state.counterattacking.size).toBe(0);
    expect(reserve.position).toEqual({ x: 0, y: -100 });
  });

  it("stays put under a drill without the counterattack", () => {
    const { g, reserve, forward } = field();
    const state = new DrillState();
    const drill = { ...PLAIN_SCRIPT, counterattack: null };
    move(g, defend(), state, drill);
    g.advanceToPhase("initiative");
    forward.neutralized = true;
    move(g, defend(), state, drill);
    expect(state.counterattacking.size).toBe(0);
    expect(reserve.position).toEqual({ x: 0, y: -100 });
  });

  it("answers only for its own platoon's posts", () => {
    const { g, reserve, forward } = field();
    const other = g.addUnit(makeInfantry("RED-B-1", "RED", "squad", { x: 0, y: -120 }, 8));
    const state = new DrillState();
    move(g, defend(["RED-B-1"]), state);
    g.advanceToPhase("initiative");
    forward.neutralized = true;
    move(g, defend(["RED-B-1"]), state);
    expect(state.counterattacking.has(other.id)).toBe(false);
    // RED-A-1 is a forward squad here, not a reserve: it holds.
    expect(state.counterattacking.has(reserve.id)).toBe(false);
  });

  it("gives nothing away until committed or attacked: no assault, no fire, an enemy close or not (decisions 105, 116)", () => {
    const { g, reserve } = field();
    const state = new DrillState();
    move(g, defend(), state);
    // Close, but not on top of it and not firing on it: not an attack on the reserve (decision 116, D5).
    g.addUnit(makeInfantry("B2", "BLUE", "squad", { x: 0, y: -140 }, 8));
    g.advanceToPhase("combat");
    const acted: string[] = [];
    const assault = g.assault.bind(g), fire = g.fire.bind(g);
    g.assault = (a, t, n) => (acted.push(a), assault(a, t, n));
    g.fire = ((a: string, ...rest: unknown[]) => (acted.push(a), (fire as (...x: unknown[]) => unknown)(a, ...rest))) as typeof g.fire;
    drillCombat(g, defend(), PLAIN_SCRIPT, state);
    expect(acted).not.toContain(reserve.id);
    // Without the rule, as before decision 105, it fires on what is that close.
    drillCombat(g, defend(), { ...PLAIN_SCRIPT, counterattack: { ...PLAIN_SCRIPT.counterattack!, holdFire: false } }, state);
    expect(acted).toContain(reserve.id);
  });

  it("assaults the enemy on the post before a nearer one off it", () => {
    const { g, reserve, forward, enemy } = field({ x: 0, y: 10 });
    const state = new DrillState();
    move(g, defend(), state);
    g.advanceToPhase("initiative");
    forward.neutralized = true;
    move(g, defend(), state);
    // Close enough to assault the enemy on the post; a second one nearer, off it.
    reserve.position = { x: 0, y: -10 };
    g.addUnit(makeInfantry("B2", "BLUE", "squad", { x: -18, y: -12 }, 8));
    g.advanceToPhase("combat");
    const assaulted: string[] = [];
    const assault = g.assault.bind(g);
    g.assault = (a, t, n) => (assaulted.push(t), assault(a, t, n));
    drillCombat(g, defend(), PLAIN_SCRIPT, state);
    expect(assaulted).toEqual([enemy.id]);
  });

  it("neither starts nor aims a counterattack on a stale mark", () => {
    // With the knowledge model: the enemy on the post is found by its fire,
    // then slips away unseen. Its mark stays where it was (decision 57).
    const g = new Game({ seed: 3, trackIntel: true, enforceC2: false });
    const reserve = g.addUnit(makeInfantry("RED-A-1", "RED", "squad", { x: 0, y: -100 }, 8));
    const forward = g.addUnit(makeInfantry("RED-A-2", "RED", "squad", { x: 0, y: 0 }, 8));
    const enemy = g.addUnit(makeInfantry("B", "BLUE", "squad", { x: 0, y: 30 }, 8));
    g.beginTurn();
    const state = new DrillState();
    move(g, defend(), state);
    g.advanceToPhase("combat");
    g.fire(enemy.id, forward.id, { weapon: "smallArms" });
    enemy.position = { x: 0, y: 900 };
    forward.neutralized = true;
    for (let t = 0; t < 3; t++) g.advanceToPhase("initiative"), g.advanceToPhase("combat");
    expect(g.contactFor("RED", enemy.id)!.lastSeenTurn).toBeLessThan(g.turn - 1);
    g.advanceToPhase("initiative");
    move(g, defend(), state);
    expect(state.counterattacking.size).toBe(0);
    expect(reserve.position).toEqual({ x: 0, y: -100 });
    // Committed on a fresh sighting, a reserve whose foe goes stale goes on
    // to the post rather than waiting at the old mark.
    state.counterattacking.set(reserve.id, { x: 0, y: 0 });
    g.advanceToPhase("initiative");
    move(g, defend(), state);
    // It makes for the post (the mark is 30 m past it), and stops there.
    for (let t = 0; t < 3; t++) g.advanceToPhase("initiative"), move(g, defend(), state);
    expect(reserve.position).toEqual({ x: 0, y: 0 });
  });

  it("does not count a squad gone to its alternate position as a lost post", () => {
    const { g, reserve, forward } = field();
    const state = new DrillState();
    move(g, defend(), state);
    g.advanceToPhase("initiative");
    forward.position = { x: 0, y: -60 };
    state.displaced.add(forward.id);
    move(g, defend(), state);
    expect(state.counterattacking.size).toBe(0);
    expect(reserve.position).toEqual({ x: 0, y: -100 });
  });

  it("takes the post once no enemy is known on it, and holds it by the drill", () => {
    const { g, reserve, forward, enemy } = field();
    const state = new DrillState();
    move(g, defend(), state);
    g.advanceToPhase("initiative");
    forward.neutralized = true;
    move(g, defend(), state);
    g.advanceToPhase("initiative");
    enemy.neutralized = true;
    for (let t = 0; t < 6; t++) {
      move(g, defend(), state);
      g.advanceToPhase("initiative");
    }
    expect(reserve.position).toEqual({ x: 0, y: 0 });
    expect(g.standingOrderFor(reserve.id)).toMatchObject({ holdFire: true, engagementRange: PLAIN_SCRIPT.openFireRange });
  });
});

/**
 * The next squad behind one clearing a house (rules decision 100, ATP
 * 3-06.11 (2024) paras C-3 and C-107): it follows to cover near the door,
 * and goes in while the house has more storeys than squads fit to clear it.
 */
describe("the next squad into a house (decision 100)", () => {
  const house = (storeys: number) => ({
    id: "house",
    kind: "building" as const,
    height: storeys * 3,
    footprint: { shape: "polygon" as const, points: [{ x: 100, y: 100 }, { x: 116, y: 100 }, { x: 116, y: 112 }, { x: 100, y: 112 }] },
  });

  /** B-1-1 assaults R-1 in the house; B-1-2, of its platoon, and B-2-1, of another, stand off 60 m; `extra` adds more of BLUE. */
  function clearing(seed: number, storeys: number, defenders: number, extra?: (g: Game, out: (m: number, side?: number) => { x: number; y: number }) => void, tunnels: Tunnel[] = []) {
    const h = house(storeys);
    const g = new Game({ seed, trackIntel: true, enforceC2: false, terrain: { objects: [h], tunnels } });
    g.addUnit(makeInfantry("R-1", "RED", "squad", { x: 108, y: 106 }, defenders));
    const door = g.interior.frontDoor(g, h)!;
    const dx = door.x - 108, dy = door.y - 106, d = Math.hypot(dx, dy);
    const out = (m: number, side = 0) => ({ x: door.x + (m * dx) / d - (side * dy) / d, y: door.y + (m * dy) / d + (side * dx) / d });
    g.addUnit(makeInfantry("B-1-1", "BLUE", "squad", out(10), 8));
    g.addUnit(makeInfantry("B-1-2", "BLUE", "squad", out(60, 20), 8));
    g.addUnit(makeInfantry("B-2-1", "BLUE", "squad", out(60, -20), 8));
    extra?.(g, out);
    g.beginTurn();
    g.advanceToPhase("combat");
    expect(g.assault("B-1-1", "R-1", 0).reason).toBe("goes inside");
    g.advanceToPhase("initiative");
    return { g, door };
  }

  const task: DrillTask = { side: "BLUE", attacking: true, objective: { x: 108, y: 106 } };

  /** One turn of BLUE's drill. */
  function turn(g: Game, state: DrillState) {
    g.advanceToPhase("movement");
    drillMovement(g, task, PLAIN_SCRIPT, state);
    g.advanceToPhase("combat");
    drillCombat(g, task, PLAIN_SCRIPT, state);
    g.advanceToPhase("initiative");
  }

  it("sends its platoon's next squad in to a second storey, and no other platoon's", () => {
    let joined = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const { g } = clearing(seed, 2, 4);
      const state = new DrillState();
      for (let t = 0; t < 8 && g.interior.engagements.length; t++) {
        turn(g, state);
        expect(g.interior.inFight("B-2-1")).toBe(false);
        if (g.interior.inFight("B-1-2")) { joined++; break; }
      }
    }
    expect(joined).toBeGreaterThan(0);
  });

  it("keeps the next squad waiting near the door while one squad a floor is enough", () => {
    for (let seed = 1; seed <= 4; seed++) {
      const { g, door } = clearing(seed, 1, 1);
      const state = new DrillState();
      const from = Math.hypot(g.getUnit("B-1-2").position.x - door.x, g.getUnit("B-1-2").position.y - door.y);
      for (let t = 0; t < 4 && g.interior.engagements.length; t++) {
        turn(g, state);
        // One storey, one defender: B-1-1 is not spent, so B-1-2 stays out.
        const fit = g.interior.engagements[0]?.fight.soldiers.filter((m) => m.id.startsWith("B-1-1") && !m.out && !m.withdrew).length ?? 8;
        if (fit > 4) expect(g.interior.inFight("B-1-2")).toBe(false);
      }
      const now = Math.hypot(g.getUnit("B-1-2").position.x - door.x, g.getUnit("B-1-2").position.y - door.y);
      expect(now).toBeLessThan(from); // it has followed close behind
    }
  });

  it("counts the storeys seen from outside: a basement it has not found sends no more squads in (decision 137)", () => {
    // A tunnel comes up in the one-storey house: it has a basement, which the attacker does not know of.
    const under: Tunnel = { id: "t1", side: "RED", legs: [{ points: [{ x: 108, y: 106 }, { x: 108, y: 170 }], mobility: "semiRestricted", widthM: 1 }], portals: [{ id: "in", at: { x: 108, y: 106 } }, { id: "out", at: { x: 108, y: 170 } }] };
    let checked = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const { g } = clearing(seed, 1, 1, undefined, [under]);
      expect(g.interior.plan(g, g.terrain.objects[0]!).basement).toBeDefined();
      const state = new DrillState();
      for (let t = 0; t < 4 && g.interior.engagements.length; t++) {
        turn(g, state);
        const fit = g.interior.engagements[0]?.fight.soldiers.filter((m) => m.id.startsWith("B-1-1") && !m.out && !m.withdrew).length ?? 8;
        if (fit > 4) { checked++; expect(g.interior.inFight("B-1-2")).toBe(false); }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("assaults only from within reach of the defender as well as the door, so nothing is sprung for a shot never taken", () => {
    let calls = 0;
    for (let seed = 1; seed <= 6; seed++) {
      for (const storeys of [1, 2]) {
        const { g } = clearing(seed, storeys, 4);
        const state = new DrillState();
        // Measured as each assault is called, before it moves anyone.
        const original = g.assault.bind(g);
        const reach: number[] = [];
        vi.spyOn(g, "assault").mockImplementation((a, d, grenades) => {
          const from = g.getUnit(a).position, to = g.getUnit(d).position;
          reach.push(Math.hypot(from.x - to.x, from.y - to.y));
          return original(a, d, grenades);
        });
        for (let t = 0; t < 6 && g.interior.engagements.length; t++) turn(g, state);
        for (const d of reach) {
          calls++;
          expect(d).toBeLessThanOrEqual(ASSAULT_RANGE_M + 1e-9);
        }
      }
    }
    expect(calls).toBeGreaterThan(0);
  });

  it("never sends in a machine gun team, or a squad that has broken contact", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const { g } = clearing(seed, 2, 4, (game, out) => game.addUnit(makeMachineGunTeam("B-1-MG1", "BLUE", out(30, 5), 3)));
      const state = new DrillState();
      state.fellBack.add("B-1-2");
      for (let t = 0; t < 6 && g.interior.engagements.length; t++) {
        turn(g, state);
        expect(g.interior.inFight("B-1-MG1")).toBe(false);
        expect(g.interior.inFight("B-1-2")).toBe(false);
      }
    }
  });

  it("keeps the same squad following, turn after turn, and no more than a squad a floor while both are fit", () => {
    let followed = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const { g } = clearing(seed, 1, 1, (game, out) => game.addUnit(makeInfantry("B-1-3", "BLUE", "squad", out(40, -10), 8)));
      const state = new DrillState();
      let first: string | undefined;
      for (let t = 0; t < 4 && g.interior.engagements.length; t++) {
        turn(g, state);
        const now = state.following.get("house");
        first ??= now;
        if (now !== undefined) { followed++; expect(now).toBe(first); }
        const fight = g.interior.engagements[0];
        const fitB11 = fight?.fight.soldiers.filter((m) => m.id.startsWith("B-1-1") && !m.out && !m.withdrew).length ?? 0;
        if (fight && fitB11 > 4) expect(fight.attackerUnits).toEqual(["B-1-1"]); // one storey, one fit squad: enough
      }
    }
    expect(followed).toBeGreaterThan(0);
  });

  it("does not try to go in from within reach of the door but not of the defender", () => {
    let checked = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const { g, door } = clearing(seed, 2, 4);
      if (!g.interior.engagements.length) continue;
      const state = new DrillState();
      // B-1-2, the follower, 24 m out from the door on the side away from the defender.
      const r1 = g.getUnit("R-1").position;
      const dx = door.x - r1.x, dy = door.y - r1.y, d = Math.hypot(dx, dy);
      g.getUnit("B-1-2").position = { x: door.x + (24 * dx) / d, y: door.y + (24 * dy) / d };
      if (Math.hypot(g.getUnit("B-1-2").position.x - r1.x, g.getUnit("B-1-2").position.y - r1.y) <= ASSAULT_RANGE_M) continue;
      g.advanceToPhase("combat");
      const assault = vi.spyOn(g, "assault");
      drillCombat(g, task, PLAIN_SCRIPT, state);
      expect(assault.mock.calls.filter(([a]) => a === "B-1-2")).toEqual([]);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe("a defender holding a house (rules decision 106)", () => {
  // The author, 2026-10-21: it does not assault the force about to come in; leaving the house, to
  // reposition or to attack, "should be a commander's decision" — and no doctrine prescribes it.
  const house = {
    id: "house",
    kind: "building" as const,
    height: 6,
    footprint: { shape: "polygon" as const, points: [{ x: -8, y: -6 }, { x: 8, y: -6 }, { x: 8, y: 6 }, { x: -8, y: 6 }] },
  };
  const hold: DrillTask = { side: "RED", attacking: false, objective: { x: 0, y: 600 } };
  function acts(at: { x: number; y: number }, enemyY = 12) {
    const g = new Game({ seed: 3, trackIntel: false, enforceC2: false, terrain: { objects: [house] } });
    g.addUnit(makeInfantry("R", "RED", "squad", at, 8));
    g.addUnit(makeInfantry("B", "BLUE", "squad", { x: at.x, y: enemyY }, 8));
    g.beginTurn();
    g.advanceToPhase("combat");
    const did: string[] = [];
    const assault = g.assault.bind(g), fire = g.fire.bind(g);
    g.assault = (a, t, n) => (did.push("assault"), assault(a, t, n));
    g.fire = ((a: string, ...rest: unknown[]) => (did.push("fire"), (fire as (...x: unknown[]) => unknown)(a, ...rest))) as typeof g.fire;
    drillCombat(g, hold, PLAIN_SCRIPT, new DrillState());
    return did;
  }

  it("fires from the house at an enemy at its walls, and does not go out to assault him", () => {
    const inside = acts({ x: 0, y: 0 }); // 6 m from the wall: about to come in
    expect(inside).not.toContain("assault");
    expect(inside).toContain("fire");
  });

  it("does not go out after an enemy farther off either: leaving is the commander's to order", () => {
    // 14 m from the wall, in assault reach: the drill still fights him from the house.
    const inside = acts({ x: 0, y: 0 }, 20);
    expect(inside).not.toContain("assault");
    expect(inside).toContain("fire");
  });

  it("still assaults from the open, as before", () => {
    expect(acts({ x: 40, y: 0 })).toContain("assault");
  });
});

describe("the doctrinal drill's fire teams (drill audit A3, A4, A10)", () => {
  // Without the knowledge model the side knows the truth, so an enemy put out is gone from its picture.
  function field(trackIntel = true) {
    const g = new Game({ seed: 3, trackIntel, enforceC2: false });
    const a = g.addUnit(makeInfantry("BLUE-1-1", "BLUE", "squad", { x: 0, y: 250 }, 9));
    const b = g.addUnit(makeInfantry("BLUE-2-1", "BLUE", "squad", { x: 60, y: 250 }, 9));
    const r = g.addUnit(makeInfantry("R", "RED", "squad", { x: 0, y: 500 }, 9));
    g.beginTurn();
    g.advanceToPhase("combat");
    g.fire(r.id, a.id, { weapon: "smallArms" });
    g.fire(r.id, b.id, { weapon: "smallArms" });
    g.advanceToPhase("initiative");
    return { g, a, b, r };
  }
  const platoonOf = new Map([
    ["BLUE-1-1", "BLUE-1"],
    ["BLUE-2-1", "BLUE-2"],
  ]);
  const orders = (o: Partial<CompanyOrders> = {}): DrillTask => ({
    ...attack,
    objective: { x: 0, y: 500 },
    company: { scouts: new Map(), scoutsLieUp: false, hold: false, waitAt: new Map(), platoonOf, fallBackTo: { x: 30, y: -100 }, ...o },
  });

  it("divides only an assaulting squad, and its team stays in its squad's platoon", () => {
    const { g } = field();
    const task = orders({ platoonTasks: new Map([["BLUE-2", "support"]]) });
    g.advanceToPhase("movement");
    drillMovement(g, task, DOCTRINAL_DRILL, new DrillState());
    expect(g.units.map((u) => u.id)).toContain("BLUE-1-1/t1");
    expect(g.units.map((u) => u.id)).not.toContain("BLUE-2-1/t1");
    expect(platoonIn(task.company, "BLUE-1-1/t1")).toBe("BLUE-1");
  });

  it("does not send an attacking squad back at half strength: it fights on (step 13c)", () => {
    const { g, a } = field();
    const state = new DrillState();
    g.advanceToPhase("movement");
    state.startingStrength(a);
    a.soldiers!.slice(0, 5).forEach((s) => (s.neutralized = true));
    drillMovement(g, orders(), DOCTRINAL_DRILL, state);
    expect(g.standingOrderFor(a.id)?.withdraw).not.toBe(true);
    expect(state.fellBack.has(a.id)).toBe(false);
  });

  it("holds the support team while its assault team closes, shifts its fire off it, and releases it once the ground is taken", () => {
    const { g, a, r } = field(false);
    const state = new DrillState();
    const task = orders();
    g.advanceToPhase("movement");
    drillMovement(g, task, DOCTRINAL_DRILL, state);
    expect(state.baseOfFire.has(a.id)).toBe(true);
    const team = g.getUnit("BLUE-1-1/t1");
    // The team at the enemy's position: the support team must not fire across it.
    team.position = { x: 10, y: 450 };
    g.advanceToPhase("combat");
    drillCombat(g, task, DOCTRINAL_DRILL, state);
    expect(a.firedThisTurn).toBeFalsy();
    // With its team off the enemy, it fires on him: what held it was the shift, not a want of sight.
    // Off the line of fire too, since decision 133: at (10, 300) the team would mask its own support.
    team.position = { x: 40, y: 300 };
    g.advanceToPhase("summary");
    g.advanceToPhase("combat");
    drillCombat(g, task, DOCTRINAL_DRILL, state);
    expect(a.firedThisTurn).toBe(true);
    // The enemy gone and the team on the objective: the support team goes on.
    r.neutralized = true;
    team.position = { x: 0, y: 480 };
    g.advanceToPhase("summary");
    g.advanceToPhase("movement");
    const y = a.position.y;
    drillMovement(g, task, DOCTRINAL_DRILL, state);
    expect(state.baseOfFire.has(a.id)).toBe(false);
    expect(a.position.y).toBeGreaterThan(y);
  });

  it("never fires through its own men: a team standing in the line of fire masks it, and it takes another enemy (decision 133)", () => {
    const shotAt = (g: Game, id: string) => g.toRecording().actions.filter((x) => x.kind === "fire" && x.attackerId === id).map((x) => (x as { targetId: string }).targetId);
    for (const on of [true, false]) {
      const { g, a } = field(false);
      (g as { friendlyFire: boolean }).friendlyFire = on;
      // A second enemy off to the flank, clear of the team and of its line.
      g.addUnit(makeInfantry("R2", "RED", "squad", { x: 200, y: 420 }, 9));
      const state = new DrillState();
      const task = orders();
      g.advanceToPhase("movement");
      drillMovement(g, task, DOCTRINAL_DRILL, state);
      // The team short of the enemy, clear of the shift, but on the support team's line of fire to it.
      g.getUnit("BLUE-1-1/t1").position = { x: 5, y: 300 };
      g.advanceToPhase("combat");
      const before = shotAt(g, a.id).length;
      drillCombat(g, task, DOCTRINAL_DRILL, state);
      const now = shotAt(g, a.id).slice(before);
      // On: it fires, and not at the enemy its own team masks. Off: nothing masks it.
      expect(a.firedThisTurn).toBe(true);
      if (on) expect(now).toEqual(["R2"]);
    }
  });
});
