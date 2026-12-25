import { describe, expect, it } from "vitest";
import { REFERENCE_ORDERS } from "./referenceOrders.js";
import { defaultChoices, orderOf } from "./orderForm.js";
import { IGNORED_THEN_HE } from "./chartText.js";
import { LANE_HE, POLICY_HE, REDRAWN_BOUNDARY_NAME_HE, SECTOR_HE, TASK_HE, chartOnTurn, eventsAgainstOrder, hHourHe, orderMapOnTurn, orderParagraphsHe, orderShownTo, recordedOrder } from "./orderText.js";
import { ORDER_VERSION, type AnyOrder, type CompanyOrder, type DefenceOrder } from "./order.js";

/**
 * The order in the debrief (decision 126: "the recording holds the order …
 * for the debrief"): the order shown in the form's own words, the file's
 * order part read as untrusted input, and the order kept from the enemy's
 * blind read.
 */

const text = (o: AnyOrder) => orderParagraphsHe(o).flatMap((p) => [p.title, ...p.lines]).join("\n");

describe("the order in the debrief", () => {
  it("shows every reference plan in full, in the form's words, with nothing left unworded", () => {
    for (const { key, order } of REFERENCE_ORDERS) {
      const t = text(order);
      expect(t, key).not.toMatch(/undefined|NaN|\[object/);
      expect(t, key).not.toContain("מחוץ לטופס");
      expect(t, key).toContain(POLICY_HE[order.execution.fires.policy]);
      expect(t, key).toContain("שעת ש׳");
    }
  });

  it("says the lanes, sectors, tasks and limit of advance the player chose, as the form named them", () => {
    const c = {
      ...defaultChoices(REFERENCE_ORDERS),
      lanes: { "BLUE-1": "west" as const, "BLUE-2": "east" as const },
      sectors: { "BLUE-3": "east" as const },
      tasks: { "BLUE-3": "support" as const },
      loa: 200,
    };
    const t = text(orderOf(c, "telAzekaAssault", "BLUE", 60));
    expect(t).toContain(`מחלקה BLUE-1: ${LANE_HE.west}`);
    expect(t).toContain(`מחלקה BLUE-2: ${LANE_HE.east}`);
    expect(t).toContain(`מחלקה BLUE-3: ${SECTOR_HE.east}`);
    expect(t).toContain(`מחלקה BLUE-3: ${TASK_HE.support}`);
    expect(t).toContain("200 מ' מעבר ליעד");
    expect(t).toContain("עד סוף תור 60");
    expect(t).toContain(c.intent.purpose);
  });

  it("words every H-hour the form offers, the scouts' loss included where it sends the company", () => {
    expect(hHourHe({ kind: "fixed", turns: 4 })).toContain("4 תורות");
    expect(hHourHe({ kind: "prep", turns: 3, missions: 2, byTurn: 30 })).toContain("תור 30");
    expect(hHourHe({ kind: "turn", turn: 15 })).toContain("תור 15");
    for (const kind of ["fixed", "found", "turn"] as const) {
      const h = kind === "fixed" ? { kind, turns: 2 } : kind === "turn" ? { kind, turn: 5 } : { kind };
      expect(hHourHe(h)).toContain("הסיירים נפגעו");
    }
    expect(hHourHe({ kind: "atOnce" })).toBe("מיד");
  });

  it("shows an order written outside the form as far as its words go, and says so", () => {
    const base = REFERENCE_ORDERS[0]!.order;
    const handWritten: CompanyOrder = { ...base, execution: { ...base.execution, timeOfAttack: { when: "turn", turn: 7 } } };
    const t = text(handWritten);
    expect(t).toContain(base.execution.intent.purpose);
    expect(t).toContain("מחוץ לטופס");
  });

  it("reads the file's order part as untrusted: none, the order with what was done against it, or unreadable", () => {
    const order = REFERENCE_ORDERS[0]!.order;
    const note = { turn: 3, question: "scout.BLUE-1-1.3", answer: "here", why: "not covered" as const };
    const answer = { platoon: "BLUE-1", turn: 15, granted: true, partly: true, from: 0, to: 20 };
    expect(recordedOrder({ actions: [] })).toBeUndefined();
    expect(recordedOrder({ opord: { order, byIntent: [note], boundaryRequests: [answer] } })).toEqual({ order, byIntent: [note], boundaryRequests: [answer], boundaryRedraws: [], phaseLines: [] });
    // A file written before decision 132 carries no requests.
    expect(recordedOrder({ opord: { order, byIntent: [] } })).toEqual({ order, byIntent: [], boundaryRequests: [], boundaryRedraws: [], phaseLines: [] });
    // A boundary the player redrew (decision 134, step 3): read back, and a broken one refused, never drawn.
    const redrawn = { turn: 9, line: [{ x: 0, y: 0 }, { x: 10, y: 400 }], left: ["BLUE-1"], right: ["BLUE-2"] };
    expect(recordedOrder({ opord: { order, byIntent: [], boundaryRedraws: [redrawn] } })).toEqual({ order, byIntent: [], boundaryRequests: [], boundaryRedraws: [redrawn], phaseLines: [] });
    for (const broken of [{ ...redrawn, line: [{ x: 0, y: 0 }] }, { ...redrawn, line: [{ x: 0 }, { x: 1, y: 1 }] }, { ...redrawn, line: [{ x: 5, y: 5 }, { x: 5, y: 5 }] }, { ...redrawn, line: Array.from({ length: 401 }, (_, i) => ({ x: i, y: 0 })) }, { ...redrawn, left: [1] }, { ...redrawn, right: undefined }, { ...redrawn, turn: "9" }, { ...redrawn, platoon: 2 }])
      expect(recordedOrder({ opord: { order, byIntent: [], boundaryRedraws: [broken] } })).toBe("unreadable");
    expect(recordedOrder({ opord: "yes" })).toBe("unreadable");
    expect(recordedOrder({ opord: { order: { ...order, version: "0" }, byIntent: [] } })).toBe("unreadable");
    expect(recordedOrder({ opord: { order: { ...order, execution: undefined }, byIntent: [] } })).toBe("unreadable");
    expect(recordedOrder({ opord: { order, byIntent: [{ ...note, turn: "3" }] } })).toBe("unreadable");
    expect(recordedOrder({ opord: { order, byIntent: [], boundaryRequests: [{ ...answer, granted: "yes" }] } })).toBe("unreadable");
  });

  it("refuses as unreadable every hand edit that would otherwise break the debrief's page", () => {
    const order = REFERENCE_ORDERS[0]!.order;
    const edited = (f: (o: Record<string, any>) => void) => {
      const o = structuredClone(order) as unknown as Record<string, any>;
      f(o);
      return recordedOrder({ opord: { order: o, byIntent: [] } });
    };
    expect(edited(() => {})).not.toBe("unreadable");
    expect(edited((o) => delete o.execution.intent)).toBe("unreadable");
    expect(edited((o) => (o.execution.intent.purpose = 3))).toBe("unreadable");
    expect(edited((o) => delete o.execution.timeOfAttack)).toBe("unreadable");
    expect(edited((o) => (o.execution.timeOfAttack = { any: [5] }))).toBe("unreadable");
    expect(edited((o) => (o.situation = { enemy: { toString: 1 } }))).toBe("unreadable");
    expect(edited((o) => delete o.side)).toBe("unreadable");
    expect(edited((o) => (o.side = "GREEN"))).toBe("unreadable");
    expect(edited((o) => delete o.mission)).toBe("unreadable");
    // An assault position with no trigger to occupy it (the form's reader would throw on it).
    expect(edited((o) => o.execution.measures.push({ kind: "assaultPosition", at: { suggested: "lastCover" } }))).toBe("unreadable");
    // A trigger nested past the stack's depth: the order's own check overflows, and the file is still only unreadable.
    let deep: unknown = { when: "atOnce" };
    for (let i = 0; i < 20_000; i++) deep = { all: [deep] };
    expect(edited((o) => (o.execution.timeOfAttack = deep))).toBe("unreadable");
  });

  it("words the form's choices only when they make the order again: a hand-edited order is shown as far as its own words", () => {
    const base = REFERENCE_ORDERS[0]!.order;
    const withMeasure = (m: unknown): CompanyOrder => ({ ...base, execution: { ...base.execution, measures: [...base.execution.measures, m as never] } });
    // A flank the form does not name: never "ציר: undefined".
    const north = text(withMeasure({ kind: "checkpoint", name: "CP 1", at: { suggested: "flank", side: "north" } }));
    expect(north).not.toContain("undefined");
    expect(north).toContain("מחוץ לטופס");
    // An assault position occupied on a trigger the form does not offer: not shown as one it does.
    const fixedAp = text(withMeasure({ kind: "assaultPosition", at: { suggested: "lastCover" }, occupy: { when: "enemyFixed", turns: 2 } }));
    expect(fixedAp).toContain("מחוץ לטופס");
    // Key tasks and the mission's purpose are the order's own words: shown, though the form has no place for them.
    const keyed = text({ ...base, mission: { ...base.mission, purpose: "לפתוח את הציר" }, execution: { ...base.execution, intent: { ...base.execution.intent, keyTasks: ["לקבע", "לכבוש"] } } });
    expect(keyed).toContain("לפתוח את הציר");
    expect(keyed).toContain("לקבע; לכבוש");
    // …and they take nothing from the form's words for the rest, which the form did make.
    expect(keyed).not.toContain("מחוץ לטופס");
    expect(keyed).toContain("שעת ש׳");
  });

  it("tells what was done against the order no earlier than the step that brought it about", () => {
    const recorded = {
      order: REFERENCE_ORDERS[0]!.order,
      byIntent: [
        { turn: 0, question: "plan.post.2", answer: "p1", why: "not on offer" as const },
        { turn: 7, question: "platoon.BLUE-1.7", answer: "on", why: "not covered" as const },
      ],
      boundaryRequests: [
        { platoon: "BLUE-2", turn: 7, granted: false, from: 0, to: 0 },
        { platoon: "BLUE-1", turn: 9, granted: true, from: 0, to: 0, drawn: true, redrawn: true },
      ],
      // One redraw answered BLUE-1's request, one was the commander's own (decision 134, step 3).
      boundaryRedraws: [
        { turn: 9, line: [{ x: 0, y: 0 }, { x: 50, y: 400 }], left: ["BLUE-1"], right: ["BLUE-2"], platoon: "BLUE-1" },
        { turn: 11, line: [{ x: 0, y: 0 }, { x: 80, y: 400 }], left: ["BLUE-1"], right: ["BLUE-2"] },
      ],
      phaseLines: [],
    };
    const at = (turn: number, phase: Parameters<typeof eventsAgainstOrder>[2]) => eventsAgainstOrder(recorded, turn, phase, (id) => id).map((e) => e.turn);
    // Planning's note from the start.
    expect(at(0, "summary")).toEqual([0]);
    // Turn 7 opens with the boundary answered; its movement questions are not asked yet.
    expect(at(7, "initiative")).toEqual([0, 7]);
    expect(at(7, "movement")).toEqual([0, 7]);
    // Once its movement is over, the note is told.
    expect(at(7, "combat")).toEqual([0, 7, 7]);
    expect(at(8, "initiative")).toEqual([0, 7, 7]);
    // Earliest first, planning's first.
    expect(at(9, "summary")[0]).toBe(0);
    // A redraw is told once: by the answer it gave, or as the commander's own.
    expect(at(11, "initiative")).toEqual([0, 7, 7, 9, 11]);
    const told = eventsAgainstOrder(recorded, 11, "initiative", (id) => id).map((e) => e.text);
    expect(told.filter((t) => t.includes("שורטט מחדש"))).toEqual(["גבול הגזרה שורטט מחדש, לבקשת מחלקה BLUE-1", "גבול הגזרה שורטט מחדש ביוזמת המפקד"]);
  });

  it("draws the boundary on the debrief's map as the player last redrew it by the step's turn (decision 134, step 3)", () => {
    const drawn = { id: "m1", kind: "boundary" as const, name: "גבול", points: [{ x: 0, y: 0 }, { x: 0, y: 500 }], left: ["BLUE-1"], right: ["BLUE-2"] };
    const other = { id: "m2", kind: "objective" as const, name: "יעד", points: [{ x: 0, y: 600 }, { x: 50, y: 600 }, { x: 0, y: 650 }] };
    const redraws = [
      { turn: 5, line: [{ x: 10, y: 0 }, { x: 40, y: 500 }], left: ["BLUE-2"], right: ["BLUE-1"], platoon: "BLUE-1" },
      { turn: 9, line: [{ x: 20, y: 0 }, { x: 80, y: 500 }], left: ["BLUE-1"], right: [] },
    ];
    expect(chartOnTurn([drawn, other], redraws, 4)).toEqual([drawn, other]);
    expect(chartOnTurn([drawn, other], redraws, 5)).toEqual([other, expect.objectContaining({ kind: "boundary", points: redraws[0]!.line, left: ["BLUE-2"], right: ["BLUE-1"] })]);
    expect(chartOnTurn([drawn, other], redraws, 30)[1]).toMatchObject({ points: redraws[1]!.line, left: ["BLUE-1"], right: [] });
    // The form's boundary is no measure of the chart: the redrawn line is drawn beside the rest.
    expect(chartOnTurn([other], redraws, 9)).toHaveLength(2);
  });

  it("draws the order on the debrief's map as the battle map drew it on the step's turn: the form's measures, the boundary where it ran (decision 134)", () => {
    const order = REFERENCE_ORDERS[0]!.order;
    const boundary = { id: "m2", kind: "boundary" as const, name: "גבול גזרה", points: [{ x: 100, y: 0 }, { x: 100, y: 500 }], left: ["BLUE-1"], right: ["BLUE-2"] };
    // The form's measures, which the order's own chart does not hold: its objective and limit of advance.
    const objective = { id: "m1", kind: "objective" as const, name: "יעד", points: [{ x: 0, y: 600 }, { x: 50, y: 600 }, { x: 0, y: 650 }] };
    const loa = { id: "m3", kind: "limitOfAdvance" as const, name: "קו הגבלה", points: [{ x: -100, y: 700 }, { x: 100, y: 700 }] };
    const at = (x: number) => ({ line: [{ x, y: 0 }, { x, y: 500 }], left: ["BLUE-1"], right: ["BLUE-2"] });
    const boundaries = [
      { turn: 0, ...at(100), redrawn: false },
      { turn: 7, ...at(140), redrawn: false },
      { turn: 12, line: [{ x: 160, y: 0 }, { x: 200, y: 500 }], left: ["BLUE-2"], right: ["BLUE-1"], redrawn: true },
      { turn: 15, line: [{ x: 180, y: 0 }, { x: 220, y: 500 }], left: ["BLUE-2"], right: ["BLUE-1"], redrawn: true },
    ];
    const map = { chart: [objective, boundary, loa], toward: { x: 25, y: 620 }, boundaries };
    const back = recordedOrder({ opord: { order, byIntent: [], map } });
    expect(back).toMatchObject({ order, map });
    const recorded = back as Exclude<typeof back, "unreadable" | undefined>;
    expect(orderMapOnTurn(recorded, 0)).toEqual([objective, boundary, loa]);
    expect(orderMapOnTurn(recorded, 6)).toEqual([objective, boundary, loa]);
    // Moved sideways by a grant: the same line, by the same name, where it now runs.
    expect(orderMapOnTurn(recorded, 7)).toEqual([objective, { ...boundary, points: at(140).line }, loa]);
    // Redrawn: named as the player redrew it, with its sides as drawn; and moved again since, the same.
    expect(orderMapOnTurn(recorded, 12)[1]).toEqual({ ...boundary, name: REDRAWN_BOUNDARY_NAME_HE, points: boundaries[2]!.line, left: ["BLUE-2"], right: ["BLUE-1"] });
    expect(orderMapOnTurn(recorded, 99)[1]!.points).toEqual(boundaries[3]!.line);
    // The drawing is the debrief's own: a step's map never changes the file's.
    orderMapOnTurn(recorded, 99)[0]!.points.push({ x: 1, y: 1 });
    expect(recorded.map!.chart[0]).toEqual(objective);
    // A file kept before the map was: the order's own chart, with the line the player last redrew.
    const old = recordedOrder({ opord: { order, byIntent: [], boundaryRedraws: [{ turn: 3, ...at(50) }] } }) as typeof recorded;
    expect(orderMapOnTurn(old, 4)).toEqual([expect.objectContaining({ kind: "boundary", name: REDRAWN_BOUNDARY_NAME_HE, points: at(50).line })]);
    // Read as untrusted: every part of it.
    for (const broken of [
      { ...map, chart: [{ ...objective, points: [{ x: 0, y: 0 }] }] },
      { ...map, chart: "yes" },
      { ...map, toward: { x: "1", y: 2 } },
      { ...map, boundaries: undefined },
      { ...map, boundaries: [{ ...boundaries[0]!, redrawn: "no" }] },
      { ...map, boundaries: [{ ...boundaries[0]!, line: [{ x: 5, y: 5 }, { x: 5, y: 5 }] }] },
      { ...map, boundaries: [{ ...boundaries[0]!, turn: undefined }] },
      { ...map, boundaries: [{ ...boundaries[0]!, left: [3] }] },
      { ...map, boundaries: Array.from({ length: 1001 }, () => boundaries[0]) },
    ])
      expect(recordedOrder({ opord: { order, byIntent: [], map: broken } })).toBe("unreadable");
  });

  it("keeps the order from the enemy's blind read, and shows it to the umpire, its own side, and the enemy once the truth is up", () => {
    expect(orderShownTo("BLUE", null, false)).toBe(true);
    expect(orderShownTo("BLUE", "BLUE", false)).toBe(true);
    expect(orderShownTo("BLUE", "RED", false)).toBe(false);
    expect(orderShownTo("BLUE", "RED", true)).toBe(true);
  });

  describe("the defence's order (decision 134, step 4)", () => {
    const square = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
    const defence: DefenceOrder = {
      version: ORDER_VERSION,
      scenario: "telAzekaAssault",
      side: "RED",
      mission: { task: "defend" },
      execution: {
        intent: { purpose: "להחזיק בכתף", endState: "ההתקפה נשברת לפניה" },
        measures: [
          { kind: "battlePosition", name: "BP1", platoon: "RED-A", area: square(430, 440, 680, 540) },
          { kind: "engagementArea", name: "EA1", area: square(400, 580, 750, 760) },
        ],
      },
    };

    it("is read back from a recording, and worded as a defence with its intent and its chart", () => {
      const back = recordedOrder({ opord: { order: defence } });
      expect(back).toEqual({ order: defence, byIntent: [], boundaryRequests: [], boundaryRedraws: [], phaseLines: [] });
      const words = text(defence);
      expect(words).toContain("הפלוגה מגינה על המשלט.");
      expect(words).not.toContain("תוקפת");
      expect(words).toContain("כוונת המפקד — מטרה: להחזיק בכתף");
      expect(words).toContain("מצב סיום: ההתקפה נשברת לפניה");
      // Its chart, none of it marked as ignored: the defence's battle carries out both.
      expect(words).toContain("BP1 — עמדת קרב (מחלקה RED-A)");
      expect(words).toContain("EA1 — שטח השמדה");
      expect(words).not.toContain(IGNORED_THEN_HE);
    });

    it("is unreadable with the attack's paragraphs in it, or with no intent", () => {
      expect(recordedOrder({ opord: { order: { ...defence, execution: { ...defence.execution, recon: { squads: 1 } } } } })).toBe("unreadable");
      expect(recordedOrder({ opord: { order: { ...defence, execution: { measures: [] } } } })).toBe("unreadable");
    });

    it("is kept from the attacker's blind read, as the attack's is from the defender's", () => {
      expect(orderShownTo(defence.side, "BLUE", false)).toBe(false);
      expect(orderShownTo(defence.side, "RED", false)).toBe(true);
    });
  });
});
