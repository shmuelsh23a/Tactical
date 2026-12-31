import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { generateTrenchPlan, openTrench, type Trench } from "../../engine/index.js";
import { InsideView } from "./InsideView.js";

/** A trench's fight on its tab (decision 137, question 14 (c)). */
const TR: Trench = { id: "tr", side: "RED", legs: [{ points: [{ x: 0, y: 0 }, { x: 10, y: 6 }, { x: 20, y: 0 }, { x: 30, y: 6 }] }] };
const plan = generateTrenchPlan(TR);
openTrench(plan, { x: 15, y: 3 }, { x: 15, y: 14 });

function tab(reader: "RED" | "BLUE") {
  return renderToStaticMarkup(
    createElement(InsideView, {
      plan,
      tab: { buildingId: "trench:tr", attackerSide: "BLUE", own: [], ended: false },
      reader,
      now: { second: 0, men: [], seen: { RED: [], BLUE: [] }, cleared: [[]], shots: [], grenades: [] } as never,
      knownBefore: new Set<string>(),
      manName: (id: string) => id,
      forces: [],
      onPlan: () => {},
      onClose: () => {},
      trench: true,
    }),
  );
}

describe("a trench on its tab (decision 137, question 14 (c))", () => {
  it("is told in a trench's words, its segments counted, for either side", () => {
    const blue = tab("BLUE");
    expect(blue).toContain("הסתערות לתוך התעלה");
    expect(blue).toContain(`0/${plan.storeys[0]!.rooms.length} קטעים טוהרו`);
    expect(blue).not.toContain("מבנה");
    expect(tab("RED")).toContain("הגנה על התעלה");
  });

  it("is drawn whole for the attacker too, open to the sky and on his map, in the window a tunnel has", () => {
    const blue = tab("BLUE");
    expect(blue).not.toContain("cell unknown");
    expect(blue).toContain("cell floor");
    expect(blue).toContain("tunnel-plan");
    expect(blue).not.toContain(">קומת קרקע<");
  });
});
