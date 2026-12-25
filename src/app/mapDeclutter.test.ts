import { describe, expect, it } from "vitest";
import { FRAME_HALF, LABEL_HALF_HEIGHT, LABEL_LEFT, LABEL_RIGHT, labelledForces } from "./mapDeclutter.js";

const at = (id: string, x: number, y: number) => ({ id, position: { x, y } });
const ids = (s: Set<string>) => [...s].sort();

describe("which forces keep their text on the map", () => {
  it("keeps every label where none crosses another or a frame", () => {
    expect(ids(labelledForces([at("a", 0, 0), at("b", 0, 2 * LABEL_HALF_HEIGHT + 2 * FRAME_HALF), at("c", 400, 0)]))).toEqual(["a", "b", "c"]);
  });

  it("drops, on a row, the labels that would run into the next force, and keeps the first in the order given", () => {
    // 60 m apart: each name runs over its left-hand neighbour's frame. The leftmost's name has nothing under it.
    const row = [at("a", 120, 0), at("b", 60, 0), at("c", 0, 0)];
    expect(ids(labelledForces(row))).toEqual(["c"]);
    // The selected force first: kept whatever it crosses, as the map draws it on top, and its neighbours give way.
    const selected = labelledForces([at("b", 60, 0), ...row.filter((f) => f.id !== "b")], "b");
    expect(selected.has("b")).toBe(true);
    expect(selected.has("a")).toBe(false);
  });

  it("labels nobody in a stack of squads in a house, each name crossing another's frame, but the selected one", () => {
    expect(labelledForces([at("a", 0, 0), at("b", 0, 12), at("c", 4, 25)]).size).toBe(0);
    expect([...labelledForces([at("b", 0, 12), at("a", 0, 0), at("c", 4, 25)], "b")]).toEqual(["b"]);
  });

  it("keeps a label a name's length clear of the next force", () => {
    expect(ids(labelledForces([at("a", 0, 0), at("b", -(LABEL_LEFT + LABEL_RIGHT + 1), 0)]))).toEqual(["a", "b"]);
  });
});
