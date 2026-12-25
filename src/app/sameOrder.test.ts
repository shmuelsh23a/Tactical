import { describe, expect, it } from "vitest";
import { sameStandingOrder } from "./sameOrder.js";

describe("an order the force already has", () => {
  const held = { issuedTurn: 3, gait: "normal" as const, destination: { x: 100, y: 200 }, engage: { targetId: "R1", weapon: "smallArms" as const } };

  it("is the same order whenever it was given, and to the same place within a metre", () => {
    expect(sameStandingOrder(held, { gait: "normal", destination: { x: 100.5, y: 200 }, engage: { targetId: "R1", weapon: "smallArms" } })).toBe(true);
    expect(sameStandingOrder({ issuedTurn: 1, gait: "normal", holdFire: false }, { gait: "normal" })).toBe(true);
  });

  it("is a new order with another place, gait, task or target, or with none held", () => {
    expect(sameStandingOrder(held, { gait: "normal", destination: { x: 110, y: 200 }, engage: { targetId: "R1", weapon: "smallArms" } })).toBe(false);
    expect(sameStandingOrder(held, { gait: "run", destination: { x: 100, y: 200 }, engage: { targetId: "R1", weapon: "smallArms" } })).toBe(false);
    expect(sameStandingOrder(held, { gait: "normal", destination: { x: 100, y: 200 } })).toBe(false);
    expect(sameStandingOrder(held, { gait: "normal", destination: { x: 100, y: 200 }, engage: { targetId: "R2", weapon: "smallArms" } })).toBe(false);
    expect(sameStandingOrder({ issuedTurn: 3, gait: "normal" }, { gait: "normal", destination: { x: 1, y: 1 } })).toBe(false);
    expect(sameStandingOrder(undefined, { gait: "normal" })).toBe(false);
  });
});
