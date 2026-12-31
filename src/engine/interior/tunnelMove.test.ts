import { describe, it, expect } from "vitest";
import { Game } from "../game.js";
import { makeInfantry } from "../units.js";
import { replayGame } from "../recording.js";
import { stateDigest } from "../digest.js";
import { TUNNEL_MOVE } from "../data/interior.js";
import { TURN_SECONDS } from "../data/lethality.js";
import { PROTOTYPE_TUNNEL } from "./testTunnels.js";
import { alongRoute, tunnelRoute } from "./tunnel.js";
import { TUNNEL_REFUSAL } from "./coupling.js";
import type { BelowMoveReport } from "../game.js";
import type { Unit } from "../types.js";

/**
 * Movement under the map (decision 137, question 5 (c); step 6): down one
 * portal its side knows, unseen along the tunnel, up another; only through
 * its own network or one it has cleared; seen coming up, the portal is found
 * (question 4), and found too when the enemy fires from it.
 */
const EAST = { tunnelId: "t1", portalId: "east" } as const; // known to BLUE from intelligence
const WEST = { tunnelId: "t1", portalId: "west" } as const; // not known to BLUE
/** West to east along the prototype: 80 + 50 + 71 m, every leg semi-restricted. */
const WEST_TO_EAST_M = 201;
const WALK_TURNS = Math.ceil(WEST_TO_EAST_M / TUNNEL_MOVE.mps.semiRestricted / TURN_SECONDS);

function game(units: Unit[], seed = 1): Game {
  const g = new Game({ seed, enforceC2: false, terrain: { objects: [], tunnels: [PROTOTYPE_TUNNEL] } });
  for (const u of units) g.addUnit(u);
  g.beginTurn();
  g.advanceToPhase("movement");
  return g;
}

/** Close the turn, into the next one's movement phase; what moved below. */
function nextTurn(g: Game): BelowMoveReport[] {
  const below = g.advanceToPhase("initiative").below;
  g.advanceToPhase("movement");
  return below;
}

describe("a route under the map (question 5)", () => {
  it("runs along the legs at the pace of each, and nowhere when it would not move", () => {
    const route = tunnelRoute(PROTOTYPE_TUNNEL, { x: 0, y: 10 }, { x: 130, y: 29 })!;
    expect(route.points[0]).toEqual({ x: 0, y: 10 });
    expect(route.points.at(-1)).toEqual({ x: 130, y: 29 });
    expect(route.seconds.at(-1)).toBeCloseTo(WEST_TO_EAST_M / TUNNEL_MOVE.mps.semiRestricted, 6);
    expect(alongRoute(route, 30 / TUNNEL_MOVE.mps.semiRestricted)).toEqual({ x: 30, y: 10 });
    expect(tunnelRoute(PROTOTYPE_TUNNEL, { x: 1, y: 11 }, { x: 0, y: 10 })).toBeUndefined();
  });
});

describe("moving under the map (decision 137, question 5 (c))", () => {
  it("goes down as the turn closes, walks unseen from the next, and comes up the portal ordered", () => {
    const g = game([makeInfantry("R-2", "RED", "squad", { x: 5, y: 12 }, 6), makeInfantry("B-1", "BLUE", "squad", { x: 60, y: 120 }, 8)]);
    expect(g.belowDestinations("R-2")).toEqual([{ ...EAST, at: { x: 130, y: 29 } }]);
    g.moveBelow("R-2", EAST);
    expect(nextTurn(g)).toEqual([{ unitId: "R-2", tunnelId: "t1", kind: "down", portalId: "west", at: { x: 0, y: 10 } }]);
    const r2 = g.getUnit("R-2");
    expect(r2.below).toBe("t1");
    expect(r2.position).toEqual({ x: 0, y: 10 });
    expect(g.spots(g.getUnit("B-1"), r2)).toBe(false);
    for (let k = 1; k < WALK_TURNS; k++) {
      expect(nextTurn(g)).toEqual([]);
      expect(r2.below).toBe("t1");
    }
    expect(r2.position).not.toEqual({ x: 0, y: 10 });
    expect(nextTurn(g)).toEqual([{ unitId: "R-2", tunnelId: "t1", kind: "up", portalId: "east", at: { x: 130, y: 29 } }]);
    expect(r2.below).toBeUndefined();
    expect(r2.position).toEqual({ x: 130, y: 29 });
  });

  it("is seen coming up by an enemy with a line to the portal, who then knows it — and not from farther off", () => {
    const near = game([makeInfantry("R-2", "RED", "squad", { x: 128, y: 31 }, 6), makeInfantry("B-1", "BLUE", "squad", { x: 40, y: 10 }, 8)]);
    near.moveBelow("R-2", WEST);
    const last: BelowMoveReport[] = [];
    for (let k = 0; k <= WALK_TURNS; k++) last.push(...nextTurn(near));
    expect(last.at(-1)).toEqual({ unitId: "R-2", tunnelId: "t1", kind: "up", portalId: "west", at: { x: 0, y: 10 }, seenBy: "BLUE" });
    expect(near.knowsPortal("BLUE", WEST)).toBe(true);

    const far = game([makeInfantry("R-2", "RED", "squad", { x: 128, y: 31 }, 6), makeInfantry("B-1", "BLUE", "squad", { x: 0, y: 10 + TUNNEL_MOVE.seenEmergingM + 20 }, 8)]);
    far.moveBelow("R-2", WEST);
    for (let k = 0; k <= WALK_TURNS; k++) nextTurn(far);
    expect(far.getUnit("R-2").below).toBeUndefined();
    expect(far.knowsPortal("BLUE", WEST)).toBe(false);
  });

  it("reaches men already below a turn late (question 12)", () => {
    const g = game([{ ...makeInfantry("R-1", "RED", "squad", { x: 110, y: 29 }, 4), below: "t1" }]);
    expect(g.belowDestinations("R-1").map((p) => p.portalId)).toEqual(["west", "east"]);
    g.moveBelow("R-1", WEST);
    expect(nextTurn(g)).toEqual([]);
    expect(g.getUnit("R-1").position).toEqual({ x: 110, y: 29 });
    nextTurn(g);
    expect(g.getUnit("R-1").position).not.toEqual({ x: 110, y: 29 });
  });

  it("is stopped by a null order, a turn late below, where the men then are", () => {
    const g = game([{ ...makeInfantry("R-1", "RED", "squad", { x: 110, y: 29 }, 4), below: "t1" }]);
    g.moveBelow("R-1", WEST);
    nextTurn(g);
    nextTurn(g);
    const halted = { ...g.getUnit("R-1").position };
    g.moveBelow("R-1", null);
    nextTurn(g); // the stop is on its way down: one more turn's walk
    const at = { ...g.getUnit("R-1").position };
    expect(at).not.toEqual(halted);
    nextTurn(g);
    nextTurn(g);
    expect(g.getUnit("R-1").position).toEqual(at);
    expect(g.getUnit("R-1").below).toBe("t1");
    expect(g.belowOrderOf("R-1")).toBeUndefined();
  });

  it("passes only its own side's tunnel, or one it has cleared", () => {
    const g = game([makeInfantry("B-1", "BLUE", "squad", { x: 125, y: 29 }, 8)]);
    expect(g.belowDestinations("B-1")).toEqual([]);
    expect(() => g.moveBelow("B-1", EAST)).toThrow(TUNNEL_REFUSAL.notPassable);
    // Cleared with nobody below: BLUE now knows every portal, and may pass.
    g.advanceToPhase("combat");
    g.clearTunnel("B-1", EAST);
    for (let k = 0; k < 120; k++) {
      g.advanceToPhase("initiative");
      if (g.interior.engagements.length === 0) break;
      g.advanceToPhase("combat");
    }
    g.advanceToPhase("movement");
    expect(g.getUnit("B-1").below).toBeUndefined();
    expect(g.belowDestinations("B-1")).toEqual([{ ...WEST, at: { x: 0, y: 10 } }]);
    g.moveBelow("B-1", WEST);
    expect(nextTurn(g)).toEqual([{ unitId: "B-1", tunnelId: "t1", kind: "down", portalId: "east", at: { x: 130, y: 29 } }]);
  });

  it("refuses a portal out of reach, the one it would go down, one not known, and one sealed", () => {
    const g = game([makeInfantry("R-2", "RED", "squad", { x: 5, y: 12 }, 6), makeInfantry("R-3", "RED", "squad", { x: 60, y: 120 }, 6)]);
    expect(() => g.moveBelow("R-3", EAST)).toThrow(TUNNEL_REFUSAL.tooFar);
    expect(() => g.moveBelow("R-2", WEST)).toThrow(TUNNEL_REFUSAL.samePortal);
    expect(() => g.moveBelow("R-2", { tunnelId: "t1", portalId: "north" })).toThrow(TUNNEL_REFUSAL.noPortal);
  });

  it("stays up when the enemy is fighting below", () => {
    const g = game([
      { ...makeInfantry("R-1", "RED", "squad", { x: 110, y: 29 }, 4), below: "t1" },
      makeInfantry("R-2", "RED", "squad", { x: 5, y: 12 }, 6),
      makeInfantry("B-1", "BLUE", "squad", { x: 125, y: 29 }, 8),
    ]);
    g.advanceToPhase("combat");
    g.clearTunnel("B-1", EAST);
    g.advanceToPhase("initiative");
    expect(g.interior.fightIn("tunnel:t1")).toBe(true);
    g.advanceToPhase("movement");
    g.moveBelow("R-2", EAST);
    expect(nextTurn(g)).toEqual([{ unitId: "R-2", tunnelId: "t1", kind: "met", portalId: "west", at: { x: 0, y: 10 } }]);
    expect(g.getUnit("R-2").below).toBeUndefined();
  });

  it("comes back up the nearest open portal when it meets the enemy on his way below", () => {
    // BLUE clears the empty tunnel, so may pass it; then each side goes down an end of it.
    const g = game([makeInfantry("R-2", "RED", "squad", { x: 5, y: 12 }, 6), makeInfantry("B-1", "BLUE", "squad", { x: 125, y: 29 }, 8)]);
    g.advanceToPhase("combat");
    g.clearTunnel("B-1", EAST);
    for (let k = 0; k < 120 && (k === 0 || g.interior.engagements.length > 0); k++) {
      g.advanceToPhase("initiative");
      if (g.interior.engagements.length > 0) g.advanceToPhase("combat");
    }
    g.advanceToPhase("movement");
    expect(g.getUnit("B-1").below).toBeUndefined();
    g.moveBelow("B-1", WEST);
    g.moveBelow("R-2", EAST);
    expect(nextTurn(g).map((r) => r.kind)).toEqual(["down", "down"]);
    // Both below at once, as the next turn closes: each meets the other, and comes back up its own way.
    const met = nextTurn(g);
    expect(met).toEqual([
      { unitId: "B-1", tunnelId: "t1", kind: "met", portalId: "east", at: { x: 130, y: 29 } },
      { unitId: "R-2", tunnelId: "t1", kind: "met", portalId: "west", at: { x: 0, y: 10 } },
    ]);
    expect(g.getUnit("B-1").below).toBeUndefined();
    expect(g.getUnit("R-2").below).toBeUndefined();
  });

  it("comes up the open portal nearest when its own is sealed on the way, and is shut in with both sealed", () => {
    const known = { ...PROTOTYPE_TUNNEL, portals: PROTOTYPE_TUNNEL.portals.map((p) => ({ ...p, knownToEnemy: true })) };
    const run = (sealBoth: boolean) => {
      const g = new Game({ seed: 1, enforceC2: false, terrain: { objects: [], tunnels: [known] } });
      g.addUnit(makeInfantry("R-2", "RED", "squad", { x: 5, y: 12 }, 6));
      g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: 125, y: 33 }, 8));
      g.addUnit(makeInfantry("B-2", "BLUE", "squad", { x: 8, y: 16 }, 8));
      g.beginTurn();
      g.advanceToPhase("movement");
      g.moveBelow("R-2", EAST);
      nextTurn(g);
      g.layCharge("B-1", "seal", undefined, EAST);
      if (sealBoth) g.layCharge("B-2", "seal", undefined, WEST);
      const all: BelowMoveReport[] = [];
      for (let k = 0; k <= WALK_TURNS; k++) all.push(...nextTurn(g));
      return { g, all };
    };
    const one = run(false);
    expect(one.g.isSealed(EAST)).toBe(true);
    expect(one.all).toEqual([{ unitId: "R-2", tunnelId: "t1", kind: "up", portalId: "west", at: { x: 0, y: 10 } }]); // BLUE knew it: nothing to find
    expect(one.g.getUnit("R-2").position).toEqual({ x: 0, y: 10 });
    const both = run(true);
    expect(both.all).toEqual([{ unitId: "R-2", tunnelId: "t1", kind: "shutIn" }]);
    expect(both.g.getUnit("R-2").below).toBe("t1");
    expect(both.g.shutBelow(both.g.getUnit("R-2"))).toBe(true);
  });

  it("replays to the same state with men on their way below", () => {
    const g = game([makeInfantry("R-2", "RED", "squad", { x: 5, y: 12 }, 6), { ...makeInfantry("R-1", "RED", "squad", { x: 110, y: 29 }, 4), below: "t1" }]);
    g.moveBelow("R-2", EAST);
    g.moveBelow("R-1", WEST);
    nextTurn(g);
    nextTurn(g);
    expect(stateDigest(replayGame(g.toRecording()))).toBe(stateDigest(g));
  });
});

describe("a portal found by the enemy firing from it (question 4)", () => {
  it("shows the side fired at a portal within reach of the firer, and not one farther off", () => {
    const at = game([makeInfantry("R-2", "RED", "squad", { x: 2, y: 12 }, 6), makeInfantry("B-1", "BLUE", "squad", { x: 60, y: 10 }, 8)]);
    at.advanceToPhase("combat");
    expect(at.fire("R-2", "B-1", { weapon: "smallArms" }).fired).toBe(true);
    expect(at.knowsPortal("BLUE", WEST)).toBe(true);

    const off = game([makeInfantry("R-2", "RED", "squad", { x: 20, y: 12 }, 6), makeInfantry("B-1", "BLUE", "squad", { x: 60, y: 10 }, 8)]);
    off.advanceToPhase("combat");
    expect(off.fire("R-2", "B-1", { weapon: "smallArms" }).fired).toBe(true);
    expect(off.knowsPortal("BLUE", WEST)).toBe(false);
  });
});

describe("what on the map cannot reach a force below (the review of step 6)", () => {
  it("is neither masked by nor at risk from its own side's fire on the map", () => {
    const risk = (below: boolean) => {
      const g = new Game({ seed: 1, enforceC2: false, terrain: { objects: [], tunnels: [PROTOTYPE_TUNNEL] } });
      const r1 = makeInfantry("R-1", "RED", "squad", { x: 30, y: 10 }, 6);
      g.addUnit(below ? { ...r1, below: "t1" } : r1); // under R-2's line of fire, or on it
      g.addUnit(makeInfantry("R-2", "RED", "squad", { x: -40, y: 10 }, 8));
      g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: 100, y: 10 }, 8));
      return g.friendlyRisk("R-2", "B-1");
    };
    expect(risk(false).masked).toBe("R-1");
    expect(risk(true).masked).toBeUndefined();
    expect(risk(true).atRisk).toEqual([]);
  });

  it("does not corner a broken force on the map into surrender, nor is it cornered by one", () => {
    const step = (redBelow: boolean) => {
      const g = new Game({ seed: 3, enforceC2: false, morale: true, terrain: { objects: [], tunnels: [PROTOTYPE_TUNNEL] } });
      const red = makeInfantry("R-1", "RED", "squad", { x: 60, y: 10 }, 6);
      g.addUnit(redBelow ? { ...red, below: "t1" } : red); // 20 m from B-1, under the ground or on it
      g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: 60, y: 30 }, 8));
      g.beginTurn();
      for (const s of g.getUnit("B-1").soldiers ?? []) if (s.morale) { s.morale.state = "broken"; s.morale.will = 0; }
      g.advanceToPhase("summary");
      g.advanceToPhase("initiative");
      return g.getUnit("B-1");
    };
    expect(step(false).surrendered).toBe(true); // the enemy at 20 m on the map corners it
    const b = step(true);
    expect(b.surrendered).toBeFalsy();
    expect(b.routing).toBe(true);
  });

  it("drops the order it had on the map as it goes down, and says so when the move below came to nothing", () => {
    const g = new Game({ seed: 1, enforceC2: false, terrain: { objects: [], tunnels: [PROTOTYPE_TUNNEL] } });
    g.addUnit(makeInfantry("R-2", "RED", "squad", { x: 5, y: 12 }, 6));
    g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: 60, y: 400 }, 8));
    g.beginTurn();
    g.advanceToPhase("movement");
    g.setStandingOrder("R-2", { gait: "normal", destination: { x: 5, y: 200 } });
    g.moveBelow("R-2", { tunnelId: "t1", portalId: "east" });
    expect(g.standingOrderFor("R-2")?.destination).toBeUndefined();
    g.executeStandingOrders("RED"); // the app's own run of the turn: it walks nowhere
    expect(g.advanceToPhase("initiative").below?.map((r) => r.kind)).toEqual(["down"]);
    // Walked out of reach of its portal by hand after the order: it stays up, and its side is told.
    const h = new Game({ seed: 1, enforceC2: false, terrain: { objects: [], tunnels: [PROTOTYPE_TUNNEL] } });
    h.addUnit(makeInfantry("R-2", "RED", "squad", { x: 5, y: 12 }, 6));
    h.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: 60, y: 400 }, 8));
    h.beginTurn();
    h.advanceToPhase("movement");
    h.moveBelow("R-2", { tunnelId: "t1", portalId: "east" });
    h.moveUnit("R-2", { x: 5, y: 60 }, "normal");
    expect(h.advanceToPhase("initiative").below).toEqual([{ unitId: "R-2", tunnelId: "t1", kind: "notDown" }]);
    expect(h.getUnit("R-2").below).toBeUndefined();
  });

  it("is not counted when a force is set in its position before the battle: the refusal would show where it is", () => {
    const g = new Game({ seed: 3, enforceC2: false, terrain: { objects: [], tunnels: [PROTOTYPE_TUNNEL] } });
    g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: 300, y: 900 }, 8));
    const red = makeInfantry("R-1", "RED", "squad", { x: 60, y: 10 }, 6);
    g.addUnit({ ...red, below: "t1" });
    g.addUnit(makeInfantry("R-2", "RED", "squad", { x: 60, y: 1000 }, 6)); // far beyond DEPLOY_CLEAR_OF_ENEMY_M of (60, 30)
    expect(() => g.deployInPosition("B-1", { x: 60, y: 30 }, 0)).not.toThrow(); // 20 m over R-1, below
    expect(() => g.deployInPosition("B-1", { x: 60, y: 980 }, 0)).toThrow(/from the enemy$/); // 20 m from R-2, on the map
  });
});
