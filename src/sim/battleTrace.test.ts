import { describe, expect, it } from "vitest";
import { telAzekaAssaultListing as listing } from "../app/scenarios/telAzekaAssault.js";
import { REFERENCE_DRILL } from "../app/drill.js";
import { orderDecider } from "../app/orderCommander.js";
import { choicesOf, orderOf, type OrderChoices } from "../app/orderForm.js";
import type { CompanyOrder } from "../app/order.js";
import { REFERENCE_ORDERS } from "../app/referenceOrders.js";
import { stateDigest, type Game } from "../engine/index.js";
import { battleTracer } from "./battleTrace.js";
import { DEFAULT_FIRE_CHOICES, runScenarioBattle } from "./scenarioBattle.js";

describe("a battle traced turn by turn (jev-sim --trace)", () => {
  const A = { ...REFERENCE_ORDERS.find((r) => r.key === "A")!.order, scenario: listing.id };
  const drill = { ...REFERENCE_DRILL, scouting: { watchTurns: 1 } };
  // Seed 1001: the company is held nine turns and goes on turn 10, and its squads split into fire teams on turns 17-27 —
  // the hit count is tried on men who change force; and with "move up when the enemy is found" it moves up while held.
  const SEED = 1001;
  const play = (order: CompanyOrder, traced: boolean) => {
    const lines: string[] = [];
    let last: Game | undefined;
    const tracer = battleTracer("BLUE", "RED");
    const result = runScenarioBattle(listing, SEED, {
      drill,
      fire: DEFAULT_FIRE_CHOICES,
      order,
      decide: orderDecider(order, ["BLUE-1", "BLUE-2", "BLUE-3"]),
      onTurn: (g, turn, ctx) => {
        last = g;
        if (traced) lines.push(...tracer(g, turn, ctx));
      },
    });
    return { result, lines, digest: stateDigest(last!) };
  };
  /**
   * Plan A with a line of departure drawn 150 m ahead of the company's foremost force, and the form's other choices `over`.
   * On Tel Azeka BLUE attacks up the map, toward smaller y.
   */
  const withLine = (over: Partial<OrderChoices> = {}): CompanyOrder => {
    const front = Math.min(...listing.build(SEED).game.units.filter((u) => u.side === "BLUE").map((u) => u.position.y));
    const c = choicesOf(A)!;
    const y = front - 150;
    return orderOf({ ...c, ...over, chart: [{ id: "ld", kind: "lineOfDeparture", name: "LD", points: [{ x: 50, y }, { x: 950, y }] }] }, A.scenario, A.side, A.mission.byTurn);
  };

  it("leaves the battle as it was, and tells what happened: held and going, H-hour, the men down, who was hit, the waits", () => {
    const traced = play(A, true);
    const plain = play(A, false);
    expect(traced.digest).toBe(plain.digest);
    expect(traced.result.turns).toBe(plain.result.turns);
    const { result, lines } = traced;
    // The defender's truth first, the waits on turn 1, then one line a turn.
    expect(lines[0]).toMatch(/^T1 RED \(truth\): RED-/);
    expect(lines.some((l) => /^T1 waits: BLUE-/.test(l))).toBe(true);
    const turns = lines.filter((l) => /^T\d+ (held|going) · /.test(l));
    expect(turns).toHaveLength(result.turns);
    // H-hour on the turn the company was let go, after a turn held.
    expect(result.released).toBeGreaterThan(1);
    expect(lines).toContain(`T${result.released} H-hour: the company goes`);
    expect(turns[result.released! - 2]).toMatch(/held/);
    expect(turns[result.released! - 1]).toMatch(/going/);
    // The side that lost breaks in the last summary phase, after the last line (the runner's END line tells it); that phase
    // puts no man down on this seed, so the last line's men down are the battle's, each man counted once in the hits,
    // fire teams and all.
    const final = turns[turns.length - 1]!;
    expect(final).toContain(`BLUE down ${result.down.BLUE}`);
    expect(final).toContain(`RED down ${result.down.RED}`);
    const hits = (side: string) => lines.flatMap((l) => [...l.matchAll(new RegExp(`(${side}-[^ ;]+) (\\d+) at \\(`, "g"))]).reduce((t, m) => t + Number(m[2]), 0);
    expect(hits("BLUE")).toBe(result.down.BLUE);
    expect(hits("RED")).toBe(result.down.RED);
  }, 120_000);

  it("shows the places behind a drawn line of departure, and where the company moved up to at H-hour", () => {
    const { lines } = play(withLine(), true);
    expect(lines.find((l) => l.startsWith("T1 waits:"))).toMatch(/BLUE-\d-\S+ \(\d+,\d+\) LD\/PD/);
    // Moved up when the enemy is found: by H-hour the squads given a place wait there, not by the line.
    const moved = play(withLine({ moveUp: "found" }), true);
    expect(moved.lines.find((l) => /^T\d+ waited: /.test(l))).toMatch(/moved up/);
  }, 120_000);

  it("tells what happened at a drawn phase line, each once, the runner giving the word the turn after the company halts", () => {
    const front = Math.min(...listing.build(SEED).game.units.filter((u) => u.side === "BLUE").map((u) => u.position.y));
    const y = front - 150;
    const order = orderOf({ ...choicesOf(A)!, chart: [{ id: "pl", kind: "phaseLine", name: "PL", points: [{ x: 50, y }, { x: 950, y }], holdUntil: { when: "onOrder" } }] }, A.scenario, A.side, A.mission.byTurn);
    const { result, lines } = play(order, true);
    const told = lines.filter((l) => l.includes("phase line"));
    expect(told).toHaveLength(result.phaseLines!.length);
    const halted = result.phaseLines!.find((e) => e.what === "halted")!;
    expect(told[0]).toBe(`T${halted.turn} phase line 1: the company halts (onOrder)`);
    expect(told[1]).toBe(`T${halted.turn + 1} phase line 1: released (onOrder)`);
    expect(told.some((l) => /^T\d+ phase line 1: BLUE-\d crosses$/.test(l))).toBe(true);
    // With none drawn there is nothing to tell.
    expect(play(A, true).result.phaseLines).toBeUndefined();
  }, 120_000);
});
