import { describe, expect, it } from "vitest";
import { yokneamTunnelListing } from "./yokneamTunnel.js";
import { ComputerDefender } from "../computerSide.js";
import { buildActivations, sideDefeated } from "../hotseat.js";
import { Game as GameClass, makeInfantry, replayGame, stateDigest, type Game, type InteriorReport, type Tunnel } from "../../engine/index.js";

/**
 * The tunnel under the field (decision 137, step 5b): laid out as its spec
 * says, and played the way the browser plays it against the computer, a BLUE
 * squad walking to the known portal and going down it.
 */
const FIELD = { tunnelId: "t1", portalId: "field" } as const;
const HOUSE = { tunnelId: "t1", portalId: "house" } as const;

/**
 * BLUE-1-1 walks to 10 m of the field portal on a standing order, the
 * computer holding the tunnel for RED, and goes down once it is in reach.
 * Turn by turn to the end of the fight below, or `turns`.
 */
function play(seed: number, turns = 40): { game: Game; reports: InteriorReport[]; downOn?: number } {
  const built = yokneamTunnelListing.build(seed);
  const g = built.game;
  const ai = new ComputerDefender(g, "RED", built);
  ai.plan(g);
  const portal = g.portal(FIELD)!.portal.at;
  g.setStandingOrder("BLUE-1-1", { gait: "normal", destination: { x: portal.x + 10, y: portal.y } });
  const reports: InteriorReport[] = [];
  let downOn: number | undefined;
  g.beginTurn();
  for (let turn = 0; turn < turns; turn++) {
    for (const act of buildActivations(g.initiativeOrder)) {
      if (g.phase !== act.phase) g.advanceToPhase(act.phase);
      if (act.side === "RED") {
        if (act.phase === "targeting") ai.targeting(g);
        else if (act.phase === "movement") ai.movement(g);
        else ai.combat(g);
      } else if (act.phase !== "targeting") {
        g.executeStandingOrders("BLUE");
        if (act.phase === "combat" && downOn === undefined) {
          const squad = g.getUnit("BLUE-1-1");
          if (Math.hypot(squad.position.x - portal.x, squad.position.y - portal.y) <= 25) {
            g.clearTunnel(squad.id, FIELD);
            downOn = g.turn;
          }
        }
      }
    }
    reports.push(...g.advanceToPhase("initiative").interior);
    if (downOn !== undefined && g.interior.engagements.length === 0 && reports.some((r) => r.outcome)) break;
  }
  return { game: g, reports, ...(downOn !== undefined ? { downOn } : {}) };
}

describe("the tunnel under the field (yokneamTunnel)", () => {
  it("starts with RED's squad below, BLUE told of the field portal only", () => {
    const g = yokneamTunnelListing.build(2033).game;
    expect(g.getUnit("RED-T-1").below).toBe("t1");
    expect(g.knowsPortal("BLUE", FIELD)).toBe(true);
    expect(g.knowsPortal("BLUE", HOUSE)).toBe(false);
    expect(g.knowsPortal("RED", HOUSE)).toBe(true);
  });

  it("is fought to an end below, against the computer, and replays to the same state", () => {
    const { game, reports, downOn } = play(2033);
    expect(downOn).toBeDefined();
    const fight = reports.filter((r) => r.buildingId === "tunnel:t1");
    expect(fight[0]).toMatchObject({ began: true, attackerSide: "BLUE", defenderUnits: ["RED-T-1"] });
    expect(fight.at(-1)!.outcome).toBeDefined();
    expect(game.getUnit("BLUE-1-1").below).toBeUndefined();
    expect(stateDigest(replayGame(game.toRecording()))).toBe(stateDigest(game));
  });
});

describe("a side shut in below (decision 137, question 7)", () => {
  it("is beaten once every portal of its tunnel is sealed, and not before", () => {
    // One passage, a portal at each end, both known to BLUE.
    const tunnel: Tunnel = {
      id: "t1",
      side: "RED",
      legs: [{ points: [{ x: 0, y: 10 }, { x: 60, y: 10 }], mobility: "semiRestricted", widthM: 1 }],
      portals: [{ id: "west", at: { x: 0, y: 10 }, knownToEnemy: true }, { id: "east", at: { x: 60, y: 10 }, knownToEnemy: true }],
    };
    const g = new GameClass({ seed: 1, enforceC2: false, terrain: { objects: [], tunnels: [tunnel] } });
    g.addUnit({ ...makeInfantry("R-1", "RED", "squad", { x: 30, y: 10 }, 4), below: "t1" });
    g.addUnit(makeInfantry("B-1", "BLUE", "squad", { x: 5, y: 14 }, 8)); // at the west portal
    g.addUnit(makeInfantry("B-2", "BLUE", "squad", { x: 55, y: 14 }, 8)); // at the east one
    g.beginTurn();
    g.advanceToPhase("movement");
    g.layCharge("B-1", "seal", undefined, { tunnelId: "t1", portalId: "west" });
    for (let turn = 1; turn <= 4; turn++) {
      if (turn === 2) g.layCharge("B-2", "seal", undefined, { tunnelId: "t1", portalId: "east" });
      expect(sideDefeated(g, "RED")).toBe(false);
      g.advanceToPhase("summary");
      g.advancePhase();
      g.advanceToPhase("movement");
    }
    expect(g.isSealed({ tunnelId: "t1", portalId: "west" })).toBe(true);
    expect(g.isSealed({ tunnelId: "t1", portalId: "east" })).toBe(true);
    expect(g.shutBelow(g.getUnit("R-1"))).toBe(true);
    expect(sideDefeated(g, "RED")).toBe(true);
  });
});
