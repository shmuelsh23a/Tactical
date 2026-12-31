import { describe, expect, it } from "vitest";
import { yokneamBunkerListing } from "./yokneamBunker.js";
import { ComputerDefender } from "../computerSide.js";
import { buildActivations } from "../hotseat.js";
import { distanceToFootprint, makeInfantry, pointInPolygon, replayGame, stateDigest, type MapObject } from "../../engine/index.js";

/** The bunker on the open ground (decision 137, question 13 (a); step 8): laid out as its spec says. */
describe("the bunker west of Yokneam (decision 137, question 13 (a))", () => {
  const built = () => yokneamBunkerListing.build(1);
  const bunkerOf = (objects: readonly MapObject[]) => objects.find((o) => o.id === "bunker-1")!;

  it("stands clear of every house, its fire team inside, its exit away from the town", () => {
    const { game } = built();
    const b = bunkerOf(game.terrain.objects);
    expect(b.bunker).toEqual({ exit: "west" });
    if (b.footprint.shape !== "polygon") throw new Error("a polygon");
    const red = game.getUnit("RED-B-1");
    expect(pointInPolygon(red.position, b.footprint.points)).toBe(true);
    for (const o of game.terrain.objects) {
      if (o === b || o.kind !== "building") continue;
      expect(distanceToFootprint(o.footprint, red.position)).toBeGreaterThan(60);
    }
    // The platoon is east, in front of the loopholes; west of the bunker is its blind spot.
    for (const u of game.units.filter((x) => x.side === "BLUE")) expect(u.position.x).toBeGreaterThan(red.position.x + 80);
    const west = game.addUnit(makeInfantry("B-W", "BLUE", "squad", { x: red.position.x - 60, y: red.position.y }, 8));
    expect(game.canEngage(red, west)).toBe(false);
    const plan = game.interior.plan(game, b);
    expect(plan.storeys).toHaveLength(1);
    expect(plan.storeys[0]!.rooms).toHaveLength(1);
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
    // It holds its bunker: the computer does not walk it out into the open.
    const red = g.getUnit("RED-B-1");
    const bunker = bunkerOf(g.terrain.objects);
    if (bunker.footprint.shape !== "polygon") throw new Error("a polygon");
    expect(pointInPolygon(red.position, bunker.footprint.points)).toBe(true);
    expect(stateDigest(replayGame(g.toRecording()))).toBe(stateDigest(g));
  });
});
