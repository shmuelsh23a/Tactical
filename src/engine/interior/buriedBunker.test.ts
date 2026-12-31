import { describe, expect, it } from "vitest";
import { Game } from "../game.js";
import { makeCommandGroup, makeInfantry } from "../units.js";
import { SUPPRESSION } from "../data/morale.js";
import { replayGame } from "../recording.js";
import { stateDigest } from "../digest.js";
import { Rng } from "../rng.js";
import type { Tunnel } from "../terrain.js";
import { PROTOTYPE_TUNNEL } from "./testTunnels.js";
import { GOES_INSIDE, TUNNEL_REFUSAL } from "./coupling.js";
import { InteriorFight } from "./resolver.js";
import { CELL_KIND } from "./floorPlan.js";
import { generateTunnelPlan } from "./tunnel.js";

/**
 * A buried bunker (decision 137, question 13 (b); the author, 2026-12-31:
 * "Fires out, drill goes in"): the prototype's west portal drawn as one, its
 * passage leading in from the east. RED's men below at it fire onto the map
 * and are fired at, from full cover; firing shows it; an assault goes in by
 * it, a grenade through the aperture first.
 */
const BUNKERED: Tunnel = {
  ...PROTOTYPE_TUNNEL,
  portals: [{ id: "west", at: { x: 0, y: 10 }, bunker: { exit: "east" } }, PROTOTYPE_TUNNEL.portals[1]!],
};
const WEST = { tunnelId: "t1", portalId: "west" } as const;

function setUp(tunnel: Tunnel = BUNKERED, blueAt = { x: -150, y: 10 }) {
  const g = new Game({ seed: 2, enforceC2: false, terrain: { objects: [], tunnels: [tunnel] } });
  g.addUnit({ ...makeInfantry("R-1", "RED", "squad", { x: 0, y: 10 }, 4), below: "t1" }); // at the west portal, below
  g.addUnit({ ...makeInfantry("R-2", "RED", "squad", { x: 55, y: 35 }, 4), below: "t1" }); // at a junction, below
  g.addUnit(makeInfantry("B-1", "BLUE", "squad", blueAt, 8));
  g.beginTurn();
  return g;
}

describe("a buried bunker (decision 137, the author's ruling of 2026-12-31)", () => {
  it("lets its men below fire onto the map and be fired at; nobody else below", () => {
    const g = setUp();
    const [r1, r2, b] = [g.getUnit("R-1"), g.getUnit("R-2"), g.getUnit("B-1")];
    expect(g.buriedBunker(r1)?.portal.id).toBe("west");
    expect(g.buriedBunker(r2)).toBeUndefined();
    expect(g.canEngage(r1, b)).toBe(true);
    expect(g.canEngage(b, r1)).toBe(true);
    expect(g.canEngage(r2, b)).toBe(false);
    expect(g.canEngage(b, r2)).toBe(false);
    // The same portal, no bunker drawn: a man below there is out of the map's reach, as before.
    const plain = setUp(PROTOTYPE_TUNNEL);
    expect(plain.canEngage(plain.getUnit("R-1"), plain.getUnit("B-1"))).toBe(false);
  });

  it("is full cover, and its blind spot is the way its passage leads in", () => {
    const g = setUp(BUNKERED, { x: 150, y: 10 }); // east of the portal: the passage's way
    expect(g.canEngage(g.getUnit("R-1"), g.getUnit("B-1"))).toBe(false);
    const h = setUp();
    h.advanceToPhase("movement");
    h.advanceToPhase("initiative"); // through the turn's upkeep
    expect(h.getUnit("R-1").cover).toBe("full");
    expect(h.getUnit("R-2").cover).not.toBe("full");
  });

  it("is out of HE's reach, though it fires HE out, and is shut by a sealed portal", () => {
    const g = setUp(BUNKERED, { x: -60, y: 10 });
    g.advanceToPhase("combat");
    expect(g.fireExplosive("rifleGrenade", "B-1", "R-1").reason).toBe(TUNNEL_REFUSAL.enemyBelow);
    expect(g.fireExplosive("rifleGrenade", "R-1", "B-1").reason).not.toBe(TUNNEL_REFUSAL.below);
    // Sealed by BLUE (the portal known): its loopholes are shut with it.
    const known: Tunnel = { ...BUNKERED, portals: [{ ...BUNKERED.portals[0]!, knownToEnemy: true }, BUNKERED.portals[1]!] };
    const s = setUp(known, { x: -60, y: 10 });
    s.addUnit(makeInfantry("B-2", "BLUE", "squad", { x: -8, y: 12 }, 8));
    s.advanceToPhase("movement");
    s.layCharge("B-2", "seal", undefined, WEST);
    for (let k = 0; k < 4 && !s.isSealed(WEST); k++) { s.advanceToPhase("initiative"); s.advanceToPhase("movement"); }
    expect(s.isSealed(WEST)).toBe(true);
    expect(s.buriedBunker(s.getUnit("R-1"))).toBeUndefined();
    expect(s.canEngage(s.getUnit("B-1"), s.getUnit("R-1"))).toBe(false);
  });

  it("holds covering fire on its arc, and answers a move in it, though none into its blind spot (the review of 8b)", () => {
    const answered = (blueAt: { x: number; y: number }, to: { x: number; y: number }) => {
      const g = setUp(BUNKERED, blueAt);
      g.advanceToPhase("combat");
      g.setCovering("R-1", true);
      g.advanceToPhase("initiative");
      g.advanceToPhase("movement");
      return g.moveUnit("B-1", to).coveringFire.filter((c) => c.coveringId === "R-1").length;
    };
    expect(answered({ x: -80, y: 10 }, { x: -60, y: 10 })).toBeGreaterThan(0); // in front of the loopholes
    expect(answered({ x: 80, y: 10 }, { x: 60, y: 10 })).toBe(0); // the way the passage leads in
    // A force below anywhere else still holds none.
    const g = setUp();
    g.advanceToPhase("combat");
    expect(() => g.setCovering("R-2", true)).toThrow(TUNNEL_REFUSAL.below);
  });

  it("counts as a known enemy for a pinned command group's falling back (the review of 8b)", () => {
    const g = setUp(BUNKERED, { x: -150, y: 10 });
    const hq = g.addUnit(makeCommandGroup("HQ", "BLUE", "platoon", { x: -60, y: 10 }));
    g.advanceToPhase("movement");
    hq.suppression = SUPPRESSION.pinned;
    expect(() => g.moveUnit("HQ", { x: -50, y: 10 })).toThrow("pinned"); // toward the bunker: not back
    g.moveUnit("HQ", { x: -80, y: 10 });
    expect(hq.position.x).toBe(-80);
  });

  it("shows its portal by firing from it", () => {
    const g = setUp(BUNKERED, { x: -60, y: 10 });
    g.advanceToPhase("combat");
    expect(g.knowsPortal("BLUE", WEST)).toBe(false);
    expect(g.fire("R-1", "B-1", { weapon: "smallArms" }).fired).toBe(true);
    expect(g.knowsPortal("BLUE", WEST)).toBe(true);
  });

  it("is assaulted by going in at its portal, once the portal is known, and replays", () => {
    const g = setUp(BUNKERED, { x: -20, y: 10 });
    g.advanceToPhase("combat");
    expect(g.assault("B-1", "R-1", 0).reason).toBe(TUNNEL_REFUSAL.unknownPortal);
    g.fire("R-1", "B-1", { weapon: "smallArms" });
    const went = g.assault("B-1", "R-1", 0);
    expect(went.reason).toBe(GOES_INSIDE);
    expect(went.below).toBe(true);
    const closed = g.advanceToPhase("initiative").interior;
    expect(closed.find((r) => r.buildingId.includes("t1"))?.began).toBe(true);
    expect(closed.find((r) => r.buildingId.includes("t1"))?.portalAt).toEqual({ x: 0, y: 10 }); // kept, should the fight end this turn
    // R-1's men fought from the bunker's chamber at the portal; R-2's, back at the junction, not.
    const e = g.interior.engagements[0]!;
    const plan = e.fight.plan;
    const door = plan.underground!.portals[0]!.cell;
    const portalRoom = plan.storeys[0]!.roomOf[[door - 1, door + 1, door - plan.width, door + plan.width].find((c) => plan.storeys[0]!.cells[c] === CELL_KIND.floor)!];
    const rooms = (id: string) => g.getUnit(id).soldiers!.map((m) => e.fight.roomOfMan(m.id)).filter((r) => r !== undefined).map((r) => r!.room);
    expect(rooms("R-1").length).toBeGreaterThan(0);
    expect(rooms("R-1").every((r) => r === portalRoom)).toBe(true);
    expect(rooms("R-2").every((r) => r === portalRoom)).toBe(false);
    // The aperture's grenade, though none is planned below (question 9): BLUE's first, at the stack.
    expect(e.fight.result().grenadesThrown).toBeGreaterThan(0);
    expect(stateDigest(replayGame(g.toRecording()))).toBe(stateDigest(g));
  });

  it("throws a grenade in through the aperture first, though none is planned below", () => {
    const plan = generateTunnelPlan(BUNKERED, 7);
    const fight = (aperture: boolean) => {
      const f = new InteriorFight({ plan, attack: { entry: "door", grenades: false, teams: [["a1", "a2", "a3", "a4"]], breach: plan.outsideDoors[0]!, blast: false, ...(aperture ? { aperture } : {}) }, defence: [] }, new Rng(3));
      for (let s = 0; s < 120; s++) f.tick();
      return f.result().grenadesThrown;
    };
    expect(fight(false)).toBe(0);
    expect(fight(true)).toBe(1);
  });

  it("throws it when the force goes down the portal by an order to clear the tunnel too (the review of 8b)", () => {
    const known: Tunnel = { ...BUNKERED, portals: [{ ...BUNKERED.portals[0]!, knownToEnemy: true }, BUNKERED.portals[1]!] };
    const g = setUp(known, { x: -20, y: 10 });
    g.advanceToPhase("combat");
    g.clearTunnel("B-1", WEST);
    g.advanceToPhase("initiative");
    const e = g.interior.engagements.find((x) => x.attackerUnits.includes("B-1"));
    expect(e?.fight.result().grenadesThrown).toBeGreaterThan(0);
  });

  it("throws it even where the passage turns too soon for a grenade below, being thrown in from outside", () => {
    const short: Tunnel = { id: "t2", side: "RED", legs: [{ points: [{ x: 0, y: 10 }, { x: 3, y: 10 }, { x: 3, y: 40 }], mobility: "semiRestricted", widthM: 1 }], portals: [{ id: "p", at: { x: 0, y: 10 }, bunker: { exit: "east" } }, { id: "q", at: { x: 3, y: 40 } }] };
    const plan = generateTunnelPlan(short, 7);
    const f = new InteriorFight({ plan, attack: { entry: "door", grenades: true, teams: [["a1", "a2", "a3", "a4"]], breach: plan.outsideDoors[0]!, blast: false }, defence: [] }, new Rng(3));
    const g = new InteriorFight({ plan, attack: { entry: "door", grenades: false, teams: [["a1", "a2", "a3", "a4"]], breach: plan.outsideDoors[0]!, blast: false, aperture: true }, defence: [] }, new Rng(3));
    for (let s = 0; s < 20; s++) { f.tick(); g.tick(); }
    expect(f.result().grenadesThrown).toBe(0); // planned, and still none: the turn is too near
    expect(g.result().grenadesThrown).toBe(1);
  });
});
