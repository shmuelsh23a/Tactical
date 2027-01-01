import { describe, expect, it } from "vitest";
import { telAzekaTrenchListing } from "./telAzekaTrench.js";
import { GOES_INSIDE, makeInfantry, replayGame, stateDigest, trenchAt, trenchPlace } from "../../engine/index.js";

/** Tel Azeka's shoulder dug in (decision 137, question 14 (c)): laid out as its spec says. */
describe("the trenches on Tel Azeka's shoulder (decision 137, question 14)", () => {
  const built = () => telAzekaTrenchListing.build(1);

  it("puts each of RED's positions in a trench of its own, in full cover, and nobody of BLUE in one", () => {
    const { game } = built();
    expect(game.trenches.map((t) => t.id)).toEqual(["west", "east", "reserve"]);
    const at = (id: string) => trenchAt(game.terrain, game.getUnit(id).position)?.id;
    expect(at("RED-A-3")).toBe("west");
    expect(at("RED-A-MG2")).toBe("west");
    expect(at("RED-A-2")).toBe("east");
    expect(at("RED-A-1")).toBe("reserve");
    expect(at("RED-A-MG1")).toBe("reserve");
    expect(at("RED-A-HQ")).toBeUndefined();
    for (const u of game.units.filter((x) => x.side === "BLUE")) expect(trenchAt(game.terrain, u.position)).toBeUndefined();
    expect(game.getUnit("RED-A-3").cover).toBe("full");
    // The author, 2027-01-01: open trenches are on both maps; a covered one is a tunnel.
    expect(game.trenches.map((t) => t.id)).toEqual(["west", "east", "reserve"]);
    expect(game.tunnels.map((t) => t.id)).toEqual(["communication"]);
    const ends = game.portalsKnownTo("RED").map((p) => p.at);
    expect(ends).toEqual([{ x: 555, y: 466 }, { x: 495, y: 514 }]);
    expect(game.portalsKnownTo("BLUE")).toEqual([]);
    // Its ends are in the open trenches it joins: the reserve's west end, the west trench's east end.
    expect(ends.map((p) => trenchAt(game.terrain, p)?.id)).toEqual(["reserve", "west"]);
  });

  it("fights an assault on the west trench in it, the men in the other trenches out of it, and replays", () => {
    const { game } = built();
    // A squad of BLUE's brought up to 15 m short of the west trench: the assault the drill gets to.
    game.addUnit(makeInfantry("BLUE-X", "BLUE", "squad", { x: 465, y: 528 }, 8));
    game.beginTurn();
    game.advanceToPhase("combat");
    expect(game.assault("BLUE-X", "RED-A-3", 0).reason).toBe(GOES_INSIDE);
    const rep = game.advanceToPhase("initiative").interior.find((r) => r.buildingId === trenchPlace("west"))!;
    expect(rep.began).toBe(true);
    expect(rep.defenderUnits.sort()).toEqual(["RED-A-3", "RED-A-MG2"]);
    expect(stateDigest(replayGame(game.toRecording()))).toBe(stateDigest(game));
  });
});
