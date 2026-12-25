import { afterEach, describe, expect, it, vi } from "vitest";
import * as computerSide from "../app/computerSide.js";
import { BROWSER_ATTACK_FIRE, BROWSER_ATTACK_PLAN, DEFENDER_TARGETS, DOCTRINAL_DEFENDER_TARGETS } from "../app/computerSide.js";
import { REFERENCE_DRILL } from "../app/drill.js";
import { ORDER_VERSION, type ControlMeasure, type DefenceOrder } from "../app/order.js";
import { telAzekaAssaultListing as listing } from "../app/scenarios/telAzekaAssault.js";
import { Game, type Point } from "../engine/index.js";
import { runScenarioBattle } from "./scenarioBattle.js";

// The harness's own fire call, watched: what it is given is what the browser's defender gives it.
vi.mock("../app/computerSide.js", async (original) => {
  const real = await original<typeof import("../app/computerSide.js")>();
  return { ...real, callDefenderFire: vi.fn(real.callDefenderFire) };
});

/**
 * The defence's order's target reference points in the harness's battle (the
 * author, 2026-12-25): the defender's fire roles are its plan's, never a
 * point's; the points registered by the count of the fire plan in play; and
 * kept with no plan of its own.
 */
describe("the defence's points in the harness's battle", () => {
  afterEach(() => vi.restoreAllMocks());
  const square = (x0: number, y0: number, x1: number, y1: number): Point[] => [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
  const TRP = (x: number, y: number): ControlMeasure => ({ kind: "targetReferencePoint", name: `TRP ${x}`, at: { at: { x, y } } });
  const order = (measures: ControlMeasure[]): DefenceOrder => ({
    version: ORDER_VERSION,
    scenario: listing.id,
    side: "RED",
    mission: { task: "defend" },
    execution: { intent: { purpose: "hold", endState: "the attack broken" }, measures },
  });
  const registered = (opts: Partial<Parameters<typeof runScenarioBattle>[2]>, o: DefenceOrder) => {
    const spy = vi.spyOn(Game.prototype, "registerTarget");
    runScenarioBattle(listing, 1000, { drill: REFERENCE_DRILL, fire: BROWSER_ATTACK_FIRE, company: BROWSER_ATTACK_PLAN, defenceOrder: o, maxTurns: 1, ...opts });
    const red = spy.mock.calls.filter(([side]) => side === "RED");
    const tube = red[0]?.[1];
    return red.filter(([, w]) => w === tube).map(([, , at]) => at as Point);
  };

  it("calls the defender's fire with its plan's roles: one, where a small engagement area gave the plan one target", () => {
    const small = order([
      { kind: "battlePosition", name: "BP1", platoon: "RED-A", area: square(450, 340, 680, 430) },
      { kind: "engagementArea", name: "EA1", area: square(540, 620, 640, 700) },
      TRP(560, 390),
      TRP(600, 820),
    ]);
    const call = vi.mocked(computerSide.callDefenderFire);
    call.mockClear();
    runScenarioBattle(listing, 1000, { drill: REFERENCE_DRILL, fire: BROWSER_ATTACK_FIRE, company: BROWSER_ATTACK_PLAN, defenceOrder: small, maxTurns: 2 });
    expect(call).toHaveBeenCalled();
    for (const args of call.mock.calls) {
      expect(args[2]!.slice(1)).toEqual([{ x: 560, y: 390 }, { x: 600, y: 820 }]);
      expect(args[5]).toBe(1);
    }
  });

  it("registers the points by the count of the fire plan in play, and with no plan of its own the points alone", () => {
    const points = order([TRP(600, 820), TRP(480, 860)]);
    expect(registered({}, points)).toHaveLength(DOCTRINAL_DEFENDER_TARGETS);
    expect(registered({ fire: { ...BROWSER_ATTACK_FIRE, legacyFirePlan: true } }, points)).toHaveLength(DEFENDER_TARGETS);
    expect(registered({ defenderFirePlan: false }, points)).toEqual([{ x: 600, y: 820 }, { x: 480, y: 860 }]);
  });
});
