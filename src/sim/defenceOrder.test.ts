import { afterEach, describe, expect, it, vi } from "vitest";
import { BROWSER_ATTACK_FIRE, BROWSER_ATTACK_PLAN, ComputerDefender } from "../app/computerSide.js";
import { defenceMeasures } from "../app/orderTask.js";
import { briefedApproach } from "../app/planning.js";
import { REFERENCE_DRILL } from "../app/drill.js";
import { ORDER_VERSION, type DefenceOrder } from "../app/order.js";
import { telAzekaAssaultListing as listing } from "../app/scenarios/telAzekaAssault.js";
import { Game, bearingDegrees, pointInPolygon, type Point } from "../engine/index.js";
import { runScenarioBattle } from "./scenarioBattle.js";

/** The defence's order in the harness's battle (the author, 2026-12-24), as `scenario-sim --defend` plays it. */
describe("the defence's order, in a battle", () => {
  afterEach(() => vi.restoreAllMocks());
  const square = (x0: number, y0: number, x1: number, y1: number): Point[] => [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
  // Behind the shoulder RED's platoon holds (about y 460–520), and the slope below it.
  const bp = square(450, 340, 680, 430);
  const ea = square(400, 580, 750, 760);
  const order: DefenceOrder = {
    version: ORDER_VERSION,
    scenario: listing.id,
    side: "RED",
    mission: { task: "defend" },
    execution: {
      intent: { purpose: "hold", endState: "the attack broken" },
      measures: [
        { kind: "battlePosition", name: "BP1", platoon: "RED-A", area: bp },
        { kind: "engagementArea", name: "EA1", area: ea },
      ],
    },
  };
  const battle = (defenceOrder?: DefenceOrder) =>
    runScenarioBattle(listing, 1000, { drill: REFERENCE_DRILL, fire: BROWSER_ATTACK_FIRE, company: BROWSER_ATTACK_PLAN, ...(defenceOrder ? { defenceOrder } : {}) });

  it("sets the platoon in its battle position and registers its targets in its engagement area, before the attacker plans", () => {
    const set = vi.spyOn(Game.prototype, "deployInPosition");
    const registered = vi.spyOn(Game.prototype, "registerTarget");
    battle(order);
    expect(set.mock.calls.map(([id]) => id).sort()).toEqual(["RED-A-1", "RED-A-2", "RED-A-3", "RED-A-HQ", "RED-A-MG1", "RED-A-MG2"]);
    for (const [, at] of set.mock.calls) expect(pointInPolygon(at, bp)).toBe(true);
    const red = registered.mock.calls.filter(([side]) => side === "RED");
    expect(red.length).toBeGreaterThan(0);
    for (const [, , at] of red) expect(pointInPolygon(at, ea)).toBe(true);
    // Set before anything else is planned: the attacker's registered plan comes after.
    expect(set.mock.invocationCallOrder.at(-1)!).toBeLessThan(registered.mock.invocationCallOrder[0]!);
  });

  it("sets its forces where the browser's defender does, faced the way the brief says the attack comes", () => {
    // The battle position alone: with no engagement area, its parapets face the direction the brief gives.
    const bpOnly: DefenceOrder = { ...order, execution: { ...order.execution, measures: [order.execution.measures[0]!] } };
    const set = vi.spyOn(Game.prototype, "deployInPosition");
    battle(bpOnly);
    const harness = set.mock.calls.map((c) => [...c]);
    set.mockClear();
    const built = listing.build(1000);
    const approach = briefedApproach(listing.approach!, built.mapWidth, built.mapHeight);
    new ComputerDefender(built.game, "RED", { ...built, approach }, REFERENCE_DRILL, defenceMeasures(bpOnly)).plan(built.game);
    expect(set.mock.calls.map((c) => [...c])).toEqual(harness);
    for (const [, at, facing] of harness) expect(facing).toBeCloseTo(bearingDegrees(at as Point, approach), 6);
  });

  it("plays the same battle again from the same seed, and another than without it", () => {
    const a = battle(order);
    expect(battle(order)).toEqual(a);
    expect(battle()).not.toEqual(a);
  });
});
