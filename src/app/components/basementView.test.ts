import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { generateFloorPlan, type MapObject } from "../../engine/index.js";
import { InsideView } from "./InsideView.js";
import { InsidePlanPanel } from "./InsidePlan.js";

/** A basement on the house's tab and on the defender's plan card (decision 137, questions 15 and 16 (a)). */
const house: MapObject = { id: "h", kind: "building", height: 6, footprint: { shape: "polygon", points: [{ x: 0, y: 0 }, { x: 16, y: 0 }, { x: 16, y: 12 }, { x: 0, y: 12 }] } };
const plan = generateFloorPlan(house, 1, { basement: { tunnelId: "t1", portalId: "p", side: "RED", at: { x: 12, y: 3 } } });

function tab(reader: "RED" | "BLUE", knownBefore: ReadonlySet<string> = new Set<string>(), cleared: number[][] = plan.storeys.map(() => []), shown = plan) {
  return renderToStaticMarkup(
    createElement(InsideView, {
      plan: shown,
      tab: { buildingId: "h", attackerSide: "BLUE", own: [], ended: false },
      reader,
      now: { second: 0, men: [], seen: { RED: [], BLUE: [] }, cleared, shots: [], grenades: [] } as never,
      knownBefore,
      manName: (id: string) => id,
      forces: [],
      onPlan: () => {},
      onClose: () => {},
    }),
  );
}

describe("a basement on the screen (decision 137, question 16 (a))", () => {
  it("draws it as a storey of the house, named the basement, its portal the defender's to see and not the attacker's unknowing", () => {
    const red = tab("RED");
    expect(red).toContain(">מרתף<");
    expect(red).toContain(">קומת קרקע<");
    expect(red).toContain("פתח המנהרה");
    expect(tab("BLUE")).not.toContain("פתח המנהרה");
  });

  it("keeps the basement from the attacker, drawn and counted, until he knows something down there", () => {
    const blue = tab("BLUE");
    expect(blue).not.toContain(">מרתף<");
    expect(blue).toContain(">קומת קרקע<");
    const above = plan.storeys.slice(1).reduce((n, s) => n + s.rooms.length, 0);
    expect(blue).toContain(`0/${above} `);
    const knows = tab("BLUE", new Set(["0:0"]));
    expect(knows).toContain(">מרתף<");
    expect(knows).toContain(`0/${above + plan.storeys[0]!.rooms.length} `);
    // A basement room no man can reach is cleared from the start, and known to nobody: not in the attacker's count either.
    const cut = { ...plan, storeys: plan.storeys.map((s, k) => (k === 0 ? { ...s, cutOff: [0] } : s)) };
    const basementCleared = plan.storeys.map((_, k) => (k === 0 ? [0] : []));
    expect(tab("BLUE", new Set<string>(), basementCleared, cut)).toContain(`0/${above} `);
    expect(tab("RED", new Set<string>(), basementCleared, cut)).toContain(`1/${above + plan.storeys[0]!.rooms.length} `);
  });

  it("offers the defender the basement among the storeys to hold", () => {
    const card = renderToStaticMarkup(createElement(InsidePlanPanel, { plan: {}, holding: { storeys: 2, hasStairs: true, basement: true }, roofPossible: true, onPlan: () => {} }));
    expect(card).toContain("מרתף");
    expect(card).toContain("קומה 1");
    const none = renderToStaticMarkup(createElement(InsidePlanPanel, { plan: {}, holding: { storeys: 2, hasStairs: true }, roofPossible: true, onPlan: () => {} }));
    expect(none).not.toContain("מרתף");
  });
});
