import { describe, expect, it } from "vitest";
import { yokneamBasementListing } from "./yokneamBasement.js";
import { ComputerDefender } from "../computerSide.js";
import { buildActivations } from "../hotseat.js";
import { pointInPolygon, replayGame, stateDigest } from "../../engine/index.js";

/** The house above the tunnel at Yokneam's edge (decision 137, questions 15 (c) and 16 (a)): laid out as its spec says. */
describe("the house above the tunnel (decision 137, questions 15 and 16)", () => {
  const built = () => yokneamBasementListing.build(1);

  it("has a basement under the house where the tunnel comes up, and the squad holding the house over it", () => {
    const { game } = built();
    const house = game.terrain.objects.find((o) => o.id === "osm-w634373319")!;
    const plan = game.interior.plan(game, house);
    expect(plan.basement).toMatchObject({ tunnelId: "t1", portalId: "cellar", side: "RED" });
    expect(plan.storeys.map((s) => s.level)).toEqual([-1, 0, 1]);
    const red = game.getUnit("RED-A-1");
    expect(red.below).toBeUndefined();
    expect(house.footprint.shape === "polygon" && pointInPolygon(red.position, house.footprint.points)).toBe(true);
    // Neither portal is known to BLUE from intelligence.
    expect(game.knowsPortal("BLUE", { tunnelId: "t1", portalId: "cellar" })).toBe(false);
    expect(game.knowsPortal("BLUE", { tunnelId: "t1", portalId: "gully" })).toBe(false);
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
    expect(stateDigest(replayGame(g.toRecording()))).toBe(stateDigest(g));
  });
});
