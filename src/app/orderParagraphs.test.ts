import { describe, expect, it } from "vitest";
import { choicesOf, defaultChoices, orderOf } from "./orderForm.js";
import { defaultDefenceChoices, defenceOrderOf, isDefenceChoices } from "./defenceForm.js";
import { orderParagraphsHe } from "./orderText.js";
import { validateOrder } from "./order.js";
import { REFERENCE_ORDERS } from "./referenceOrders.js";

/**
 * The player's own order in all five paragraphs (ATP 3-21.10 (2026) Fig B-6;
 * the author, 2026-12-26: "I don't think the format is according to
 * doctrine"): paragraph 1 opens as the briefing gives it, and 4 and 5 are the
 * player's words, carried into the order and printed in the debrief.
 */
describe("the order's five paragraphs", () => {
  it("carries the attack's sustainment and command words into its order, and back to the form", () => {
    const c = { ...defaultChoices(REFERENCE_ORDERS), sustainment: "מטמון מאחורי הרכס", command: "החפ\"ק עם מחלקה 2" };
    const order = orderOf(c, "telAzekaAssault", "BLUE");
    expect(order.sustainment).toBe("מטמון מאחורי הרכס");
    expect(order.command).toBe("החפ\"ק עם מחלקה 2");
    const back = choicesOf(order)!;
    expect([back.sustainment, back.command]).toEqual([c.sustainment, c.command]);
    expect(validateOrder(order, ["1", "2", "3"])).toEqual([]);
  });

  it("writes no paragraph 4 or 5 the player left empty", () => {
    const order = orderOf({ ...defaultChoices(REFERENCE_ORDERS), sustainment: "  ", command: "" }, "telAzekaAssault", "BLUE");
    expect("sustainment" in order).toBe(false);
    expect("command" in order).toBe(false);
    expect(orderParagraphsHe(order).map((p) => p.title)).not.toContain("4. מנהלה");
  });

  it("gives the defence's order its situation, sustainment and command", () => {
    const c = { ...defaultDefenceChoices({ enemy: "פלוגה מדרום", friendly: "" }), sustainment: "מטמון בכל עמדה", command: "החפ\"ק מאחורי הפסגה" };
    const order = defenceOrderOf(c, "telAzekaAssault", "RED");
    expect(order.situation).toEqual({ enemy: "פלוגה מדרום" });
    expect([order.sustainment, order.command]).toEqual(["מטמון בכל עמדה", "החפ\"ק מאחורי הפסגה"]);
    expect(orderParagraphsHe(order).map((p) => p.title)).toEqual(["1. מצב", "2. משימה", "3. ביצוע", "4. מנהלה", "5. פיקוד וקשר"]);
  });

  it("prints the attack's paragraphs 4 and 5 after its execution", () => {
    const order = orderOf({ ...defaultChoices(REFERENCE_ORDERS), situation: { enemy: "מחלקה בכתף", friendly: "" }, sustainment: "א\nב", command: "ג" }, "telAzekaAssault", "BLUE");
    const paragraphs = orderParagraphsHe(order);
    expect(paragraphs.map((p) => p.title).filter((t) => /^\d\./.test(t))).toEqual(["1. מצב", "2. משימה", "3. ביצוע", "4. מנהלה", "5. פיקוד וקשר"]);
    expect(paragraphs.find((p) => p.title === "4. מנהלה")!.lines).toEqual(["א", "ב"]);
  });

  it("still opens a defence's form saved before paragraphs 1, 4 and 5, and refuses one whose words are not text", () => {
    const old = { intent: { purpose: "א", endState: "ב" }, chart: [] };
    expect(isDefenceChoices(old)).toBe(true);
    expect(isDefenceChoices({ ...old, situation: { enemy: "א", friendly: "ב" }, sustainment: "", command: "" })).toBe(true);
    expect(isDefenceChoices({ ...old, situation: { enemy: 1, friendly: "ב" } })).toBe(false);
    expect(isDefenceChoices({ ...old, sustainment: 3 })).toBe(false);
  });
});
