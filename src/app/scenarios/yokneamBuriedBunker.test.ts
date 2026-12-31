import { describe, expect, it } from "vitest";
import { yokneamBuriedBunkerListing } from "./yokneamBuriedBunker.js";
import { ComputerDefender } from "../computerSide.js";
import { buildActivations } from "../hotseat.js";
import { makeInfantry, replayGame, stateDigest } from "../../engine/index.js";

/** The buried bunker west of Yokneam (decision 137, question 13 (b); the author, 2026-12-31): laid out as its spec says. */
describe("the buried bunker west of Yokneam (decision 137, question 13 (b))", () => {
  const built = () => yokneamBuriedBunkerListing.build(1);

  it("has its fire team below at its loopholes, facing the town, its passage from the west", () => {
    const { game } = built();
    const red = game.getUnit("RED-B-1");
    expect(red.below).toBe("t1");
    expect(game.buriedBunker(red)?.portal.bunker).toEqual({ exit: "west" });
    // The platoon is east, in front of the loopholes; west of the portal is the blind spot.
    for (const u of game.units.filter((x) => x.side === "BLUE")) expect(u.position.x).toBeGreaterThan(red.position.x + 80);
    const east = game.addUnit(makeInfantry("B-E", "BLUE", "squad", { x: red.position.x + 30, y: red.position.y }, 8)); // near: the rise toward the town masks it farther, as it does the bunker above ground
    const west = game.addUnit(makeInfantry("B-W", "BLUE", "squad", { x: red.position.x - 30, y: red.position.y }, 8));
    expect(game.canEngage(red, east)).toBe(true);
    expect(game.canEngage(red, west)).toBe(false);
    // Neither portal is known to BLUE from intelligence.
    expect(game.knowsPortal("BLUE", { tunnelId: "t1", portalId: "bunker" })).toBe(false);
  });

  it("plays against the computer holding it, and replays to the same game", () => {
    const b = built();
    const g = b.game;
    const ai = new ComputerDefender(g, "RED", b);
    ai.plan(g);
    g.beginTurn();
    for (let turn = 0; turn < 8; turn++) {
      for (const act of buildActivations(g.initiativeOrder)) {
        if (g.phase !== act.phase) g.advanceToPhase(act.phase);
        if (act.side === "RED") {
          if (act.phase === "targeting") ai.targeting(g);
          else if (act.phase === "movement") ai.movement(g);
          else ai.combat(g);
        }
      }
      g.advanceToPhase("initiative");
    }
    // It holds its bunker: the computer does not walk it away below.
    const red = g.getUnit("RED-B-1");
    expect(g.buriedBunker(red)).toBeDefined();
    expect(stateDigest(replayGame(g.toRecording()))).toBe(stateDigest(g));
  });
});
