import { describe, it, expect } from "vitest";
import { Game } from "../game.js";
import { makeInfantry } from "../units.js";
import { replayGame, sealRecording, verifyRecording } from "../recording.js";
import { stateDigest } from "../digest.js";
import { PORTAL_SEAL } from "../data/engineering.js";
import type { Tunnel } from "../terrain.js";
import { PROTOTYPE_TUNNEL } from "./testTunnels.js";
import { generateTunnelPlan, trapSites } from "./tunnel.js";
import { TUNNEL_REFUSAL, type InteriorReport } from "./coupling.js";
import { SMOKE_REFUSAL } from "../game.js";

/**
 * A tunnel coupled to the map (decision 137, step 5): who knows its portals,
 * how one is found, the men below out of the map's reach, an order to clear
 * it and one to seal a portal, and a changed plan reaching the men below a
 * turn late.
 */
const EAST = { tunnelId: "t1", portalId: "east" } as const; // known to BLUE from intelligence
const WEST = { tunnelId: "t1", portalId: "west" } as const; // not known to BLUE

function battle(seed = 1, opts: { charges?: number | "unbounded"; defenders?: number; tunnel?: Tunnel; blueAt?: { x: number; y: number }; closedTerrain?: boolean; smokeNeedsThrower?: boolean; ammunition?: boolean } = {}) {
  const g = new Game({ seed, enforceC2: false, terrain: { objects: [], tunnels: [opts.tunnel ?? PROTOTYPE_TUNNEL] }, ...(opts.closedTerrain === false ? { closedTerrain: false } : {}), ...(opts.smokeNeedsThrower ? { smokeNeedsThrower: true } : {}), ...(opts.ammunition === false ? { ammunition: false } : {}) });
  if ((opts.defenders ?? 4) > 0) {
    const red = { ...makeInfantry("R-1", "RED", "squad", { x: 110, y: 29 }, opts.defenders ?? 4), below: "t1" };
    if (opts.charges !== undefined) {
      red.canLayCharges = true;
      if (opts.charges !== "unbounded") red.charges = opts.charges;
    }
    g.addUnit(red);
  }
  g.addUnit(makeInfantry("B-1", "BLUE", "squad", opts.blueAt ?? { x: 140, y: 29 }, 8));
  return g;
}

/** Close the turn and hand back what the fights below and inside did. */
function closeTurn(g: Game): InteriorReport[] {
  return g.advanceToPhase("initiative").interior;
}

/** B-1, 10 m from the east portal, goes down it in turn 1's combat phase. */
function goDown(g: Game) {
  g.beginTurn();
  g.advanceToPhase("combat");
  g.clearTunnel("B-1", EAST);
}

/** Fight it out below, turn by turn, to its end. The reports, every turn's. */
function fightOut(g: Game, turns = 120): InteriorReport[] {
  const all: InteriorReport[] = [];
  for (let k = 0; k < turns; k++) {
    all.push(...closeTurn(g));
    if (g.interior.engagements.length === 0) break;
    g.advanceToPhase("combat");
  }
  return all;
}

describe("a tunnel's portals: who knows them (decision 137, question 3)", () => {
  it("lets a side know its own portals, and the enemy only those marked known from intelligence", () => {
    const g = battle();
    expect(g.knowsPortal("RED", EAST) && g.knowsPortal("RED", WEST)).toBe(true);
    expect(g.knowsPortal("BLUE", EAST)).toBe(true);
    expect(g.knowsPortal("BLUE", WEST)).toBe(false);
    expect(g.portalsKnownTo("BLUE").map((p) => p.portalId)).toEqual(["east"]);
  });
});

describe("men below the map (decision 137)", () => {
  it("are out of its sight and fire, either way, and cannot be assaulted on it", () => {
    const g = battle(1, { blueAt: { x: 112, y: 30 } });
    const red = g.getUnit("R-1"), blue = g.getUnit("B-1");
    expect(g.spots(blue, red)).toBe(false);
    expect(g.spots(red, blue)).toBe(false);
    expect(g.canEngage(blue, red)).toBe(false);
    expect(g.canEngage(red, blue)).toBe(false);
    g.beginTurn();
    g.advanceToPhase("combat");
    expect(g.assault("B-1", "R-1", 0).reason).toBe(TUNNEL_REFUSAL.enemyBelow);
  });

  it("are not fired at by the game's own fire, nor fire out of the ground, small arms or explosive", () => {
    const g = battle(1, { blueAt: { x: 150, y: 29 } });
    g.beginTurn();
    g.advanceToPhase("combat");
    const before = g.getUnit("R-1").soldiers!.filter((s) => s.neutralized).length;
    expect(g.fire("B-1", "R-1", { weapon: "smallArms" })).toMatchObject({ fired: false, reason: TUNNEL_REFUSAL.enemyBelow });
    expect(g.fire("R-1", "B-1", { weapon: "smallArms" })).toMatchObject({ fired: false, reason: TUNNEL_REFUSAL.below });
    expect(g.fireExplosive("rifleGrenade", "B-1", "R-1")).toMatchObject({ fired: false, reason: TUNNEL_REFUSAL.enemyBelow });
    expect(g.fireExplosive("rifleGrenade", "R-1", "B-1")).toMatchObject({ fired: false, reason: TUNNEL_REFUSAL.below });
    expect(g.getUnit("R-1").soldiers!.filter((s) => s.neutralized).length).toBe(before);
    expect(g.getUnit("B-1").soldiers!.filter((s) => s.neutralized)).toEqual([]);
  });

  it("hold no covering fire over the map, and answer nothing on it", () => {
    const g = battle(1, { blueAt: { x: 150, y: 29 } });
    g.beginTurn();
    g.advanceToPhase("combat");
    expect(() => g.setCovering("R-1", true)).toThrow(TUNNEL_REFUSAL.below);
    // A posture held from before it went down, however it came by one: it still answers nothing.
    g.getUnit("R-1").covering = { weapon: "smallArms", declaredTurn: 1 };
    g.advanceToPhase("movement");
    g.advanceToPhase("summary");
    g.advancePhase();
    g.advanceToPhase("movement");
    g.getUnit("R-1").covering = { weapon: "smallArms", declaredTurn: g.turn };
    expect(g.moveUnit("B-1", { x: 130, y: 29 }).coveringFire).toEqual([]);
  });

  it("are not suppressed by a burst on the ground above them", () => {
    const g = battle(1, { blueAt: { x: 180, y: 29 } });
    g.addUnit(makeInfantry("R-2", "RED", "squad", { x: 113, y: 29 }, 8)); // on the ground, over the portal
    g.beginTurn();
    g.advanceToPhase("combat");
    const r = g.fireExplosive("rifleGrenade", "B-1", "R-2", { hasLineOfSight: true });
    expect(r.fired).toBe(true);
    expect(g.fireReceived("R-1", 0)).toEqual([]); // no fire noted on it, so nothing to suppress it or stand it to
    expect(g.fireReceived("R-2", 0).length).toBeGreaterThan(0);
  });

  it("throw no smoke on the map", () => {
    const g = battle(1, { smokeNeedsThrower: true });
    g.beginTurn();
    g.advanceToPhase("combat");
    expect(() => g.deploySmoke("grenade", "RED", { x: 112, y: 29 })).toThrow(SMOKE_REFUSAL.noThrower);
  });

  it("do not move on the map", () => {
    const g = battle();
    g.beginTurn();
    g.advanceToPhase("movement");
    expect(() => g.moveUnit("R-1", { x: 100, y: 29 })).toThrow(TUNNEL_REFUSAL.below);
  });

  it("are refused at the start in the enemy's tunnel, or in none", () => {
    const g = new Game({ seed: 1, enforceC2: false, terrain: { objects: [], tunnels: [PROTOTYPE_TUNNEL] } });
    expect(() => g.addUnit({ ...makeInfantry("B-9", "BLUE", "squad", { x: 0, y: 0 }, 4), below: "t1" })).toThrow(/enemy's tunnel/);
    expect(() => g.addUnit({ ...makeInfantry("R-9", "RED", "squad", { x: 0, y: 0 }, 4), below: "t9" })).toThrow(/no tunnel/);
  });
});

describe("finding a portal (decision 137, question 4)", () => {
  /** B-1 walks past the west portal, `offM` to the side of it. Found or not. */
  function walkPast(seed: number, offM: number): boolean {
    const g = battle(seed, { blueAt: { x: -20, y: 10 + offM } });
    g.beginTurn();
    g.advanceToPhase("movement");
    const found = g.moveUnit("B-1", { x: 25, y: 10 + offM }, "normal").foundPortals ?? [];
    expect(g.knowsPortal("BLUE", WEST)).toBe(found.length > 0);
    return found.length > 0;
  }

  it("finds one within 20 m of the ground walked, at the hidden charge's 30% at a walk", () => {
    let found = 0;
    for (let seed = 1; seed <= 200; seed++) if (walkPast(seed, 10)) found++;
    expect(found).toBeGreaterThan(40);
    expect(found).toBeLessThan(80);
  });

  it("never finds one beyond the 20 m", () => {
    for (let seed = 1; seed <= 40; seed++) expect(walkPast(seed, 25)).toBe(false);
  });
});

describe("clearing a tunnel (decision 137, question 6)", () => {
  it("is refused by an unknown portal, the side's own tunnel, from afar, and outside the combat phase", () => {
    const g = battle(1, { blueAt: { x: 5, y: 10 } });
    g.addUnit(makeInfantry("R-2", "RED", "squad", { x: 135, y: 29 }, 4));
    g.beginTurn();
    g.advanceToPhase("movement");
    expect(() => g.clearTunnel("B-1", WEST)).toThrow(/phase/);
    g.advanceToPhase("combat");
    expect(() => g.clearTunnel("B-1", WEST)).toThrow(TUNNEL_REFUSAL.unknownPortal);
    expect(() => g.clearTunnel("B-1", EAST)).toThrow(TUNNEL_REFUSAL.tooFar);
    expect(() => g.clearTunnel("R-2", EAST)).toThrow(TUNNEL_REFUSAL.ownTunnel);
  });

  it("is refused in a game that plays no closed terrain, where nobody would ever fight below", () => {
    const g = battle(1, { closedTerrain: false });
    g.beginTurn();
    g.advanceToPhase("combat");
    expect(() => g.clearTunnel("B-1", EAST)).toThrow(TUNNEL_REFUSAL.notPlayed);
  });

  it("comes up another portal when its own was sealed behind it", () => {
    const g = battle(3);
    g.addUnit(makeInfantry("B-2", "BLUE", "squad", { x: 138, y: 31 }, 8));
    g.beginTurn();
    g.advanceToPhase("movement");
    g.layCharge("B-2", "seal", undefined, EAST);
    g.advanceToPhase("combat");
    g.clearTunnel("B-1", EAST);
    for (let k = 0; k < 200 && g.interior.engagements.length + (k === 0 ? 1 : 0) > 0; k++) {
      closeTurn(g);
      g.advanceToPhase("combat");
    }
    expect(g.isSealed(EAST)).toBe(true);
    const blue = g.getUnit("B-1");
    expect(blue.below).toBeUndefined();
    expect(blue.position).toEqual({ x: 0, y: 10 }); // up the west portal: the east one lets nobody out
  });

  it("goes down as the turn closes, fights the men below, and comes up its portal at the end", () => {
    const g = battle(3);
    goDown(g);
    expect(g.interior.inFight("B-1")).toBe(false); // not yet: the turn closes first
    const first = closeTurn(g);
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({ buildingId: "tunnel:t1", attackerSide: "BLUE", began: true, defenderUnits: ["R-1"] });
    expect(g.getUnit("B-1").below).toBe("t1");
    // Fighting below, it is told it is below, not in a house.
    g.advanceToPhase("movement");
    expect(() => g.moveUnit("B-1", { x: 140, y: 29 })).toThrow(TUNNEL_REFUSAL.below);
    g.advanceToPhase("combat");
    const reports = [...first, ...fightOut(g)];
    const last = reports[reports.length - 1]!;
    expect(last.outcome).toBeDefined();
    expect(g.interior.engagements).toHaveLength(0);
    const blue = g.getUnit("B-1");
    expect(blue.below).toBeUndefined();
    expect(blue.position).toEqual({ x: 130, y: 29 });
    expect(g.getUnit("R-1").below).toBe("t1");
  });

  it("clears an empty tunnel too, and the tunnel cleared is mapped: every portal of it known (ATP 3-21.50, para 5-141)", () => {
    const g = battle(1, { defenders: 0 });
    goDown(g);
    const reports = fightOut(g);
    expect(reports[reports.length - 1]!.outcome).toBe("cleared");
    expect(g.knowsPortal("BLUE", WEST)).toBe(true);
  });

  it("throws no grenades below unless the plan asks (question 9)", () => {
    const counts = (plan: boolean) => {
      const g = battle(1, { defenders: 0 });
      if (plan) g.setInteriorPlan("B-1", { grenades: true });
      goDown(g);
      closeTurn(g);
      return g.interior.engagements[0]!.fight.result().grenadesThrown;
    };
    expect(counts(false)).toBe(0);
    expect(counts(true)).toBeGreaterThan(0);
  });
});

describe("a plan changed below reaches the men a turn late (decision 137, question 12)", () => {
  it("gives the men below their grenades the turn after the plan asks, not the turn it does", () => {
    const g = battle(1);
    goDown(g);
    closeTurn(g); // the first minute below, by the plan on the surface: no grenades
    const fight = g.interior.engagements[0]!.fight;
    const teams = (fight as unknown as { teams: { grenades: boolean }[] }).teams;
    g.advanceToPhase("combat");
    g.setInteriorPlan("B-1", { grenades: true });
    closeTurn(g);
    expect(fight.finished).toBe(false);
    expect(teams.some((t) => t.grenades)).toBe(false); // this turn's minute: the old plan still
    g.advanceToPhase("combat");
    closeTurn(g);
    expect(teams.some((t) => t.grenades)).toBe(true); // the next: the new
  });
});

describe("a force that joins the fight below later (decision 137, question 12)", () => {
  it("goes down with the plan it had on the surface, as the first force did", () => {
    const g = battle(3);
    g.addUnit(makeInfantry("B-2", "BLUE", "squad", { x: 138, y: 31 }, 8));
    goDown(g);
    closeTurn(g);
    const fight = g.interior.engagements[0]!.fight;
    g.advanceToPhase("combat");
    g.setInteriorPlan("B-2", { grenades: true });
    g.clearTunnel("B-2", EAST);
    closeTurn(g);
    expect(fight.finished).toBe(false);
    const ids = new Set(g.getUnit("B-2").soldiers!.map((m) => m.id));
    const teams = (fight as unknown as { teams: { grenades: boolean; members: { id: string }[] }[] }).teams;
    const its = teams.filter((t) => t.members.some((m) => ids.has(m.id)));
    expect(its.length).toBeGreaterThan(0);
    expect(its.every((t) => t.grenades)).toBe(true);
  });
});

describe("booby traps below (decision 137, question 11)", () => {
  /** The cells of a fight's traps still waiting, and how many it laid: those, and those found or gone off. */
  const left = (g: Game) => (g.interior.engagements[0]!.fight as unknown as { trapsLeft: { cell: number }[] }).trapsLeft.map((t) => t.cell);
  const laid = (g: Game) => {
    const t = g.interior.engagements[0]!.fight.result().traps;
    return left(g).length + (t?.found ?? 0) + (t?.fired ?? 0);
  };

  it("are the charges a defender who may lay them carries, at the portals first, then the junctions; spent", () => {
    const g = battle(1, { charges: 2 });
    goDown(g);
    closeTurn(g);
    const sites = trapSites(generateTunnelPlan(PROTOTYPE_TUNNEL, g.seed));
    expect(sites.length).toBe(4); // two portals, two junctions
    expect(laid(g)).toBe(2);
    for (const cell of left(g)) expect(sites.slice(0, 2)).toContain(cell);
    expect(g.getUnit("R-1").charges).toBe(0);
  });

  it("are reported turn by turn as each turn's own, adding up to the fight's (the 5b review)", () => {
    const g = battle(1, { charges: "unbounded", ammunition: false });
    goDown(g);
    const reports = closeTurn(g);
    const fight = g.interior.engagements[0]!.fight;
    g.advanceToPhase("combat");
    reports.push(...fightOut(g));
    const turns = reports.filter((r) => r.buildingId === "tunnel:t1");
    expect(turns.length).toBeGreaterThan(2);
    const total = fight.result().traps!;
    expect(total.found + total.fired).toBeGreaterThan(1);
    const sum = (k: "found" | "fired") => turns.reduce((n, r) => n + (r.traps?.[k] ?? 0), 0);
    expect({ found: sum("found"), fired: sum("fired") }).toEqual(total);
  });

  it("fill every site for a force whose charges are not counted, and none for a force that lays none", () => {
    const g = battle(1, { charges: "unbounded", ammunition: false }); // without the ammunition rule, charges are not counted
    expect(g.getUnit("R-1").charges).toBeUndefined();
    goDown(g);
    closeTurn(g);
    expect(laid(g)).toBe(4);
    const plain = battle(1);
    goDown(plain);
    closeTurn(plain);
    expect(laid(plain)).toBe(0);
  });
});

describe("sealing a portal (decision 137, question 7)", () => {
  /** B-1, 10 m from the east portal, works at sealing it from turn 1. */
  function seal(seed = 1) {
    const g = battle(seed);
    g.beginTurn();
    g.advanceToPhase("movement");
    g.layCharge("B-1", "seal", undefined, EAST);
    return g;
  }

  it(`takes ${PORTAL_SEAL.turnsToSeal} turns at the portal, and then no one goes down it`, () => {
    const g = seal();
    for (let k = 1; k <= PORTAL_SEAL.turnsToSeal; k++) {
      expect(g.isSealed(EAST)).toBe(false);
      g.advanceToPhase("summary");
      const work = g.advancePhase().chargeWork ?? [];
      if (k === PORTAL_SEAL.turnsToSeal) expect(work).toEqual([expect.objectContaining({ unitId: "B-1", type: "seal", sealed: true })]);
      g.advanceToPhase("combat");
    }
    expect(g.isSealed(EAST)).toBe(true);
    expect(g.portalsKnownTo("BLUE")[0]!.sealed).toBe(true);
    expect(() => g.clearTunnel("B-1", EAST)).toThrow(TUNNEL_REFUSAL.sealed);
  });

  it("is lost if the force moves, as charge work is", () => {
    const g = seal();
    g.moveUnit("B-1", { x: 141, y: 29 });
    g.advanceToPhase("summary");
    expect(g.advancePhase().chargeWork).toEqual([expect.objectContaining({ type: "seal", interrupted: "moved" })]);
    expect(g.getUnit("B-1").layingCharge).toBeUndefined();
  });

  it("is refused at a portal the side does not know, or from afar", () => {
    const g = battle(1, { blueAt: { x: 5, y: 10 } });
    g.beginTurn();
    g.advanceToPhase("movement");
    expect(() => g.layCharge("B-1", "seal", undefined, WEST)).toThrow(TUNNEL_REFUSAL.unknownPortal);
    expect(() => g.layCharge("B-1", "seal", undefined, EAST)).toThrow(TUNNEL_REFUSAL.tooFar);
  });
});

describe("a game with a tunnel, recorded (decision 137)", () => {
  it("replays a clearing and a seal to the same state", () => {
    const g = battle(5);
    g.addUnit(makeInfantry("B-2", "BLUE", "squad", { x: -10, y: 10 }, 8));
    g.beginTurn();
    g.advanceToPhase("movement");
    g.moveUnit("B-2", { x: 20, y: 12 }, "normal");
    g.advanceToPhase("combat");
    g.clearTunnel("B-1", EAST);
    for (let k = 0; k < 4; k++) {
      closeTurn(g);
      g.advanceToPhase("combat");
    }
    const rec = sealRecording(g.toRecording());
    expect(verifyRecording(rec).ok).toBe(true);
    expect(stateDigest(replayGame(rec))).toBe(stateDigest(g));
  });
});

describe("the state's digest, with a tunnel (decision 137)", () => {
  it("tells a portal found or sealed apart, so a resume that lost one is refused", () => {
    const g = battle(1);
    const before = stateDigest(g);
    g.revealPortal("BLUE", WEST);
    expect(stateDigest(g)).not.toBe(before);
  });
});
