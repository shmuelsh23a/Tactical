import { describe, expect, it } from "vitest";
import { Game, makeCommandGroup, makeInfantry, type Point } from "../engine/index.js";
import type { CompanyOrders } from "./company.js";
import { DOCTRINAL_DRILL, DrillState, drillMovement, type DrillTask, type SquadDrill } from "./drill.js";

/**
 * A squad whose order cycle is out of step with its bounding (ours,
 * 2026-12-25). Squads in contact take turns, bounding on one turn and
 * overwatching on the next; a squad 400 m from its headquarters may be given
 * a new order only every second turn (the פו"ש interval). With its chances
 * falling on its overwatch turns it was told to hold every time and refused
 * every bound, and never set off: a whole platoon sat on its start line for
 * the battle (seed 1053 on Tel Azeka, reference order A).
 */
const drill: SquadDrill = { ...DOCTRINAL_DRILL, fireTeams: undefined };
const OBJECTIVE: Point = { x: 0, y: 600 };
const company: CompanyOrders = { scouts: new Map(), scoutsLieUp: true, hold: false, waitAt: new Map(), fallBackTo: { x: 0, y: 0 } };
const task: DrillTask = { side: "BLUE", attacking: true, objective: OBJECTIVE, company };

function nextMovement(g: Game) {
  g.advanceToPhase("summary");
  g.advanceToPhase("initiative");
  g.advanceToPhase("movement");
}

describe("a squad whose order cycle falls on its overwatch turns", () => {
  it("bounds at its next chance, and gets forward", () => {
    const g = new Game({ seed: 3, trackIntel: false, enforceC2: true });
    const start: Point = { x: -30, y: 200 };
    const us = g.addUnit(makeInfantry("BLUE-1-1", "BLUE", "squad", start, 9));
    g.addUnit(makeCommandGroup("BLUE-HQ", "BLUE", "platoon", { x: -30, y: -200 }, 3));
    g.addUnit(makeInfantry("RED-A-1", "RED", "squad", { x: 150, y: 330 }, 9));
    g.beginTurn();
    nextMovement(g);
    nextMovement(g); // turn 3: a lone squad overwatches on odd turns, and is told so
    expect(g.turn % 2).toBe(1);
    expect(g.canReceiveOrders(us.id)).toBe(true);

    const state = new DrillState();
    // Turns 3 to 7: its headquarters, coming up behind, is still over 300 m back, so the cycle stays one order in two.
    for (let t = 0; t < 5; t++) {
      drillMovement(g, task, drill, state);
      nextMovement(g);
    }
    // Every second turn it may be told something: it bounds then, rather than being told to hold again.
    expect(Math.hypot(g.getUnit(us.id).position.x - start.x, g.getUnit(us.id).position.y - start.y)).toBeGreaterThan(50);
    // …having missed its bounds while the cycle had not come round.
    expect([...state.missedBound.keys()]).toEqual([us.id]);
    // …which a saved battle keeps.
    expect([...DrillState.restore(state.snapshot()).missedBound]).toEqual([...state.missedBound]);
  });
});
