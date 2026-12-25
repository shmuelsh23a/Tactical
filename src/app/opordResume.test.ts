import { describe, expect, it, vi } from "vitest";
import { telAzekaAssaultListing } from "./scenarios/telAzekaAssault.js";
import { ComputerDefender, attackerPlan } from "./computerSide.js";
import { buildActivations } from "./hotseat.js";
import { OrderedAttacker, orderGround } from "./orderedAttacker.js";
import { REFERENCE_ORDERS } from "./referenceOrders.js";
import { defaultChoices, drawSuggestions, orderOf, type OrderChoices } from "./orderForm.js";
import { orderObjective } from "./orderTask.js";
import { SESSION_FORMAT, SESSION_VERSION, SessionError, parseSession, resumeBattle, type Session } from "./session.js";
import { Game as GameClass, pointInPolygon, stateDigest, type Game } from "../engine/index.js";
import { plannedName } from "./askedCompany.js";
import { OrderRefused } from "./orderCommander.js";

/**
 * An OPORD battle saved and resumed (decision 129's follow-up, 2026-11-30):
 * the player's company carried out by its order goes on from the save exactly
 * as it would have without stopping — its order, its questions' memory, the
 * intent notes, the drill, and the boundary where granted requests moved it
 * (decision 132). Saved through the browser's own path: the session written
 * as JSON, read back by `parseSession`, rebuilt by `resumeBattle`.
 */

const listing = telAzekaAssaultListing;
/** Decision 132's played-battle order. On `SEED` a request is granted on turn 15 and the line moves about 20 m. */
const CHOICES: OrderChoices = {
  ...defaultChoices(REFERENCE_ORDERS),
  lanes: { "BLUE-1": "west", "BLUE-2": "east" },
  // A battle chart beside the order (decision 134), of a phase line nobody halts at (step 4), so the battle is the same one, and
  // the save carries it.
  chart: [
    { id: "m1", kind: "phaseLine", name: "קו בקרה 1", points: [{ x: 200, y: 700 }, { x: 500, y: 690 }, { x: 800, y: 710 }] },
  ],
};
/**
 * An order whose drawn measures the battle acts on (decision 134, step 2): the
 * objective as an outline, a route of two checkpoints, an assault position, a
 * final coordination line, BLUE-3's support-by-fire position and a limit of
 * advance. What the drill
 * remembers of them — where each squad is on the route and in its position —
 * is what a save must carry.
 */
const DRAWN: OrderChoices = {
  ...defaultChoices(REFERENCE_ORDERS),
  tasks: { "BLUE-3": "support" },
  chart: [
    { id: "m1", kind: "objective", name: "יעד 1", points: [{ x: 440, y: 370 }, { x: 600, y: 370 }, { x: 600, y: 520 }, { x: 440, y: 520 }] },
    { id: "m2", kind: "checkpoint", name: "נקודת ציון 1", points: [{ x: 560, y: 800 }] },
    { id: "m3", kind: "checkpoint", name: "נקודת ציון 2", points: [{ x: 520, y: 690 }] },
    { id: "m4", kind: "assaultPosition", name: "עמדת הסתערות 1", points: [{ x: 470, y: 600 }, { x: 590, y: 600 }, { x: 590, y: 660 }, { x: 470, y: 660 }] },
    { id: "m5", kind: "finalCoordinationLine", name: "קו תיאום אחרון 1", points: [{ x: 250, y: 590 }, { x: 850, y: 570 }] },
    { id: "m6", kind: "supportByFirePosition", name: "עמדת חיפוי באש 1", platoon: "BLUE-3", points: [{ x: 650, y: 620 }, { x: 760, y: 620 }, { x: 760, y: 720 }, { x: 650, y: 720 }] },
    { id: "m7", kind: "limitOfAdvance", name: "קו גבול התקדמות 1", points: [{ x: 200, y: 280 }, { x: 500, y: 250 }, { x: 900, y: 290 }] },
  ],
};
/**
 * `CHOICES` with its boundary drawn where the form's own is ("start from the
 * game's suggestions"), a platoon on each side: the same battle, so the same
 * request granted on turn 15 — and the line the save must bring back is the
 * drawn one, moved.
 */
function drawnBoundary(): OrderChoices {
  const built = listing.build(SEED);
  const ground = orderGround(built.game, "BLUE", built, built.reserves ?? []);
  const { chart: _, ...form } = CHOICES;
  const boundary = drawSuggestions(ground, form, { width: built.mapWidth, height: built.mapHeight }).filter((m) => m.kind === "boundary");
  return { ...form, chart: boundary };
}
const SEED = 1001;

interface Battle {
  g: Game;
  defender: ComputerDefender;
  ordered: OrderedAttacker;
  places: ReturnType<typeof orderGround>;
}

function start(seed: number, choices: OrderChoices = CHOICES): Battle {
  const built = listing.build(seed);
  const g = built.game;
  const defender = new ComputerDefender(g, "RED", built);
  defender.plan(g);
  const order = orderOf(choices, listing.id, "BLUE", g.timeLimit);
  // Read before anything moves, as the form does: round the objective the order draws, where it draws one.
  const places = orderGround(g, "BLUE", built, built.reserves ?? [], orderObjective(order));
  const ordered = new OrderedAttacker(g, "BLUE", order, built, listing.brief, built.reserves ?? []);
  g.beginTurn();
  return { g, defender, ordered, places };
}

/** What the player does as a turn closes: by default, every request granted. */
type Answer = (b: Battle) => void;
const grantAll: Answer = ({ g, ordered }) => {
  for (let r = ordered.pendingRequest(g); r; r = ordered.pendingRequest(g)) ordered.answer(g, r.platoon, true);
};

/**
 * Activations `from` to `to` (six a turn), the browser's loop: each phase's
 * fire told to the company, and at a turn's close the requests answered, as
 * a player answering them would (`answer`: every one granted).
 */
function steps(b: Battle, from: number, to: number, answer: Answer = grantAll) {
  const { g, defender, ordered } = b;
  let i = 0;
  while (i < to) {
    const acts = buildActivations(g.initiativeOrder);
    expect(acts).toHaveLength(6);
    for (const act of acts) {
      if (i >= from && i < to) {
        if (g.phase !== act.phase) ordered.heard(g.advanceToPhase(act.phase).resolved);
        const side = act.side === "BLUE" ? ordered : defender;
        if (act.phase === "targeting") side.targeting(g);
        else if (act.phase === "movement") side.movement(g);
        else side.combat(g);
      }
      i++;
      if (i >= to) return;
    }
    // `>=`: a save on a turn's boundary was taken before the close (where the browser saves), so the resumed run closes it.
    if (i >= from) {
      ordered.heard(g.advanceToPhase("initiative").resolved);
      answer(b);
    }
  }
}

/** The save the browser writes (`App.tsx`), as text. */
function save(b: Battle, choices: OrderChoices = CHOICES): string {
  const session: Session = {
    format: SESSION_FORMAT,
    version: SESSION_VERSION,
    scenarioId: listing.id,
    recording: b.g.toRecording(),
    digest: stateDigest(b.g),
    ui: { stage: "initiative", activations: buildActivations(b.g.initiativeOrder), actIndex: 0, planningIndex: 0, planned: true, log: [], missionsUsed: {}, reported: [], toldDown: [] },
    computer: b.defender.snapshot(),
    opord: { choices, places: b.places, attacker: b.ordered.snapshot(), notesTold: b.ordered.notes.length },
  };
  return JSON.stringify(session);
}

function resume(text: string, choices: OrderChoices = CHOICES): Battle {
  const back = resumeBattle(parseSession(text), listing);
  expect(back.ai).toBeInstanceOf(ComputerDefender);
  // The form comes back as written, its chart with it.
  expect(back.session.opord?.choices).toEqual(choices);
  expect(back.ordered).toBeDefined();
  const s = back.session.opord!;
  return { g: back.game, defender: back.ai as ComputerDefender, ordered: back.ordered!, places: s.places };
}

describe("an OPORD battle, saved and resumed", () => {
  it("goes on from the save exactly as it would have without stopping, the boundary where the grants left it", () => {
    const END = 180;
    const straight = start(SEED);
    steps(straight, 0, END);
    const want = straight.g.toRecording();
    // The battle had what a resume must carry: requests granted, the line moved, and the intent's notes.
    expect(straight.ordered.boundaryAnswers.some((a) => a.granted && a.to !== a.from)).toBe(true);
    expect(straight.ordered.notes.length).toBeGreaterThan(0);

    const firstGrant = straight.ordered.boundaryAnswers.find((a) => a.granted && a.to !== a.from)!.turn;
    // On the turn's boundary after the first grant (where the browser saves), and mid-turn either side of the company's movement.
    const boundary = firstGrant * 6;
    for (const SAVE_AT of [boundary, boundary + 2, boundary + 4]) {
      const before = start(SEED);
      steps(before, 0, SAVE_AT);
      const back = resume(save(before));
      expect(back.ordered.boundaryLine(), `saved at activation ${SAVE_AT}`).toEqual(before.ordered.boundaryLine());
      steps(back, SAVE_AT, END);
      expect(back.g.toRecording(), `saved at activation ${SAVE_AT}`).toEqual(want);
      expect(back.ordered.boundaryAnswers).toEqual(straight.ordered.boundaryAnswers);
      expect(back.ordered.notes).toEqual(straight.ordered.notes);
      expect(back.ordered.boundaryLine()).toEqual(straight.ordered.boundaryLine());
    }
  }, 300_000);

  it("goes on from the save the same with drawn measures at work: each squad's place on the route and in its position kept", () => {
    const END = 216;
    const straight = start(SEED, DRAWN);
    steps(straight, 0, END);
    const want = straight.g.toRecording();
    // The battle had what a resume must carry: squads along the drawn route, in the drawn assault position and past it, and in the support position.
    const memory = straight.ordered.snapshot().drill;
    expect(memory.routeAt?.some(([, k]) => k === 2)).toBe(true);
    expect(memory.assaultPosts?.length).toBeGreaterThan(0);
    expect(memory.passedAssaultPosition?.length).toBeGreaterThan(0);
    expect(memory.supportPosts?.length).toBeGreaterThan(0);
    // Saved once the company is on its way (the first squad past the first checkpoint), on a turn's boundary and mid-turn either side of its movement.
    const probe = start(SEED, DRAWN);
    let onTheWay = 0;
    while (onTheWay < END && !probe.ordered.snapshot().drill.routeAt?.length) steps(probe, onTheWay, (onTheWay += 6));
    expect(onTheWay).toBeLessThan(END - 12);
    for (const SAVE_AT of [onTheWay + 12, onTheWay + 14, onTheWay + 16]) {
      const before = start(SEED, DRAWN);
      steps(before, 0, SAVE_AT);
      const back = resume(save(before, DRAWN), DRAWN);
      expect(back.ordered.snapshot().drill, `saved at activation ${SAVE_AT}`).toEqual(before.ordered.snapshot().drill);
      steps(back, SAVE_AT, END);
      expect(back.g.toRecording(), `saved at activation ${SAVE_AT}`).toEqual(want);
      expect(back.ordered.notes).toEqual(straight.ordered.notes);
    }
  }, 300_000);

  it("goes on from the save the same with the company moved up into a drawn assault position: the order says again where it moved up to", () => {
    // The form's "move up" beside the drawn position (the author's second ruling, 2026-12-08). That the position is drawn is not
    // in the save: the company is told it again from the order, and the save carries that it has moved up and how far along the
    // drawn way each squad is.
    const MOVED: OrderChoices = { ...DRAWN, moveUp: "atOnce" };
    const END = 96;
    const straight = start(SEED, MOVED);
    steps(straight, 0, END);
    const want = straight.g.toRecording();
    // Saved while the company is moved up and not yet sent in, on a turn's boundary and mid-turn.
    const probe = start(SEED, MOVED);
    let up = 0;
    while (up < END && !probe.ordered.asked.company.movedUp) steps(probe, up, (up += 6));
    expect(up).toBeLessThan(END - 18);
    for (const SAVE_AT of [up + 6, up + 8]) {
      const before = start(SEED, MOVED);
      steps(before, 0, SAVE_AT);
      expect(before.ordered.asked.company.movedUp).toBe(true);
      expect(before.ordered.asked.company.released, `saved at activation ${SAVE_AT}`).toBeUndefined();
      const back = resume(save(before, MOVED), MOVED);
      expect(back.ordered.snapshot().drill, `saved at activation ${SAVE_AT}`).toEqual(before.ordered.snapshot().drill);
      steps(back, SAVE_AT, END);
      expect(back.g.toRecording(), `saved at activation ${SAVE_AT}`).toEqual(want);
    }
  }, 300_000);

  it("brings a drawn boundary back where the grants moved it", () => {
    const choices = drawnBoundary();
    expect(choices.chart).toHaveLength(1);
    const END = 126;
    const straight = start(SEED, choices);
    steps(straight, 0, END);
    const grant = straight.ordered.boundaryAnswers.find((a) => a.granted && a.to !== a.from)!;
    expect(grant).toBeDefined();
    expect(straight.ordered.boundaryDrawn).toEqual({ moved: true });
    const before = start(SEED, choices);
    steps(before, 0, grant.turn * 6 + 2);
    expect(before.ordered.boundaryDrawn).toEqual({ moved: true });
    const back = resume(save(before, choices), choices);
    expect(back.ordered.boundaryDrawn).toEqual({ moved: true });
    expect(back.ordered.boundaryLine()).toEqual(before.ordered.boundaryLine());
    steps(back, grant.turn * 6 + 2, END);
    expect(back.g.toRecording()).toEqual(straight.g.toRecording());
    expect(back.ordered.boundaryAnswers).toEqual(straight.ordered.boundaryAnswers);
    expect(back.ordered.boundaryLine()).toEqual(straight.ordered.boundaryLine());
  }, 300_000);

  it("rebuilds the boundary as it ran on every turn, through grants and redraws, for the debrief's map (decision 134)", () => {
    // A turn's requests granted the game's way, except on REDRAW, when each is answered by drawing the line where the
    // game suggests; and on UNASKED the line redrawn unasked, 20 m over: the boundary changes all three ways.
    for (const [choices, REDRAW, UNASKED] of [[CHOICES, 19, 22], [drawnBoundary(), 19, 10]] as const) {
      const live: { turn: number; line: unknown }[] = [];
      const mixed: Answer = ({ g, ordered }) => {
        for (let r = ordered.pendingRequest(g); r; r = ordered.pendingRequest(g)) {
          if (g.turn >= REDRAW && g.turn < REDRAW + 3) ordered.redraw(g, ordered.suggestedRedraw(g, r.platoon)!, r.platoon);
          else ordered.answer(g, r.platoon, true);
        }
        if (g.turn === UNASKED) {
          const s = ordered.suggestedRedraw(g)!;
          ordered.redraw(g, { line: s.line.map((p) => ({ x: p.x + 20, y: p.y })), left: s.left, right: s.right });
        }
        live.push({ turn: g.turn, line: ordered.boundaryInForce() });
      };
      const END = 162;
      const b = start(SEED, choices);
      const first = b.ordered.boundaryInForce();
      steps(b, 0, END, mixed);
      const history = b.ordered.boundaryHistory();
      const answers = b.ordered.boundaryAnswers;
      // It went all three ways, or the test proves nothing.
      expect(answers.some((a) => a.granted && !a.redrawn && a.to !== a.from)).toBe(true);
      expect(answers.some((a) => a.redrawn)).toBe(true);
      expect(b.ordered.boundaryRedraws.some((r) => r.platoon === undefined)).toBe(true);
      expect(history[0]).toEqual({ turn: 0, ...first!, redrawn: false });
      for (const l of live) {
        const on = history.filter((h) => h.turn <= l.turn).pop()!;
        expect({ line: on.line, left: on.left, right: on.right }, `turn ${l.turn}`).toEqual(l.line);
      }
      expect(history.filter((h) => h.redrawn)[0]!.turn).toBe(b.ordered.boundaryRedraws[0]!.turn);
      // And the same from a save in the middle: what the file holds is the order and its answers, not the live line.
      const before = start(SEED, choices);
      steps(before, 0, UNASKED * 6 + 3, mixed);
      expect(resume(save(before, choices), choices).ordered.boundaryHistory()).toEqual(before.ordered.boundaryHistory());
    }
  }, 300_000);

  it("brings back a boundary the player redrew, asked and unasked, and goes on the same (decision 134, step 3)", () => {
    // Every request answered by drawing the line where the game suggests it; and on turn 12 the line redrawn unasked, 20 m over.
    const UNASKED = 12;
    const redrawing: Answer = ({ g, ordered }) => {
      for (let r = ordered.pendingRequest(g); r; r = ordered.pendingRequest(g)) ordered.redraw(g, ordered.suggestedRedraw(g, r.platoon)!, r.platoon);
      if (g.turn !== UNASKED) return;
      const s = ordered.suggestedRedraw(g)!;
      ordered.redraw(g, { line: s.line.map((p) => ({ x: p.x + 20, y: p.y })), left: s.left, right: s.right });
    };
    const END = 180;
    const straight = start(SEED);
    steps(straight, 0, END, redrawing);
    const redraws = straight.ordered.boundaryRedraws;
    expect(redraws.some((r) => r.platoon !== undefined)).toBe(true);
    expect(redraws.some((r) => r.platoon === undefined && r.turn === UNASKED)).toBe(true);
    expect(straight.ordered.boundaryAnswers.every((a) => a.redrawn)).toBe(true);
    // The form's straight line is a drawn one from the first redraw on; "moved" only by a sideways grant since the last redraw.
    expect(straight.ordered.boundaryDrawn).toBeDefined();
    for (const SAVE_AT of [redraws[0]!.turn * 6 + 2, UNASKED * 6, UNASKED * 6 + 4]) {
      const before = start(SEED);
      steps(before, 0, SAVE_AT, redrawing);
      const back = resume(save(before));
      expect(back.ordered.boundaryLine(), `saved at activation ${SAVE_AT}`).toEqual(before.ordered.boundaryLine());
      expect(back.ordered.boundaryDrawn).toEqual(before.ordered.boundaryDrawn);
      steps(back, SAVE_AT, END, redrawing);
      expect(back.g.toRecording(), `saved at activation ${SAVE_AT}`).toEqual(straight.g.toRecording());
      expect(back.ordered.boundaryRedraws).toEqual(redraws);
      expect(back.ordered.boundaryAnswers).toEqual(straight.ordered.boundaryAnswers);
      expect(back.ordered.boundaryLine()).toEqual(straight.ordered.boundaryLine());
    }
  }, 300_000);

  it("brings back where each waits behind a drawn line of departure and at a platoon's point, and who has gone by it (decision 134, step 4)", () => {
    const built = listing.build(SEED);
    const blue = built.game.units.filter((u) => u.side === "BLUE");
    const y = Math.min(...blue.map((u) => u.position.y)) - 150;
    const first = blue.filter((u) => u.id.startsWith("BLUE-1-"));
    const at = { x: first.reduce((t, u) => t + u.position.x, 0) / first.length + 120, y: y + 40 };
    const departing: OrderChoices = {
      ...defaultChoices(REFERENCE_ORDERS),
      hHour: { kind: "fixed", turns: 8 },
      chart: [
        { id: "m1", kind: "lineOfDeparture", name: "קו יציאה 1", points: [{ x: 50, y }, { x: 950, y }] },
        { id: "m2", kind: "pointOfDeparture", name: "נקודת יציאה 1", platoon: "BLUE-1", points: [at] },
      ],
    };
    const END = 120;
    const straight = start(SEED, departing);
    steps(straight, 0, END);
    const memory = straight.ordered.snapshot().drill;
    expect(memory.departurePosts?.length).toBeGreaterThan(0);
    expect(memory.passedDeparture?.length).toBeGreaterThan(0);
    // Saved while the company waits, and once it has gone by the point.
    for (const SAVE_AT of [3 * 6 + 2, 12 * 6 + 4]) {
      const before = start(SEED, departing);
      steps(before, 0, SAVE_AT);
      const back = resume(save(before, departing), departing);
      steps(back, SAVE_AT, END);
      expect(back.g.toRecording(), `saved at activation ${SAVE_AT}`).toEqual(straight.g.toRecording());
      expect(back.ordered.snapshot().drill.departurePosts).toEqual(memory.departurePosts);
    }
  }, 300_000);

  it("keeps an axis of advance as wide as its order was given with, where the player never set the width", () => {
    // Given while the game's own width was 60 m: the form says none, the order 60.
    const axis = { id: "m1", kind: "axisOfAdvance" as const, name: "ציר 1", points: [{ x: 600, y: 900 }, { x: 540, y: 520 }] };
    const other = { id: "m2", kind: "axisOfAdvance" as const, name: "ציר 2", unit: "BLUE-1", points: [{ x: 600, y: 880 }, { x: 560, y: 600 }] };
    const unset: OrderChoices = { ...defaultChoices(REFERENCE_ORDERS), chart: [axis, other] };
    const given: OrderChoices = { ...unset, chart: [{ ...axis, widthM: 60 }, { ...other, widthM: 90 }] };
    const END = 36;
    const straight = start(SEED, given);
    steps(straight, 0, END);
    const before = start(SEED, given);
    steps(before, 0, 12);
    // Resumed, the map draws what the company keeps to, and the battle is the same one.
    const back = resume(save(before, unset), given);
    steps(back, 12, END);
    expect(back.g.toRecording()).toEqual(straight.g.toRecording());
    // A width the player did set, and the order does not have, is still a form that is not this order's.
    const set: OrderChoices = { ...unset, chart: [{ ...axis, widthM: 200 }, other] };
    expect(() => resumeBattle(parseSession(save(before, set)), listing)).toThrow(SessionError);
  }, 120_000);

  it("goes on from the save the same with a platoon attacking by fire from its drawn position (decision 134, step 4)", () => {
    const position = DRAWN.chart!.find((m) => m.kind === "supportByFirePosition")!;
    const byFire: OrderChoices = {
      ...defaultChoices(REFERENCE_ORDERS),
      tasks: { "BLUE-3": "attackByFire" },
      chart: [{ ...position, kind: "attackByFirePosition", name: "עמדת תקיפה באש 1" }],
    };
    const END = 6 * 36;
    const straight = start(SEED, byFire);
    steps(straight, 0, END);
    // Saved once the company has gone and the platoon has its task.
    const before = start(SEED, byFire);
    steps(before, 0, 6 * 20);
    expect(before.ordered.asked.company.platoonTask("BLUE-3")).toBe("attackByFire");
    const back = resume(save(before, byFire), byFire);
    steps(back, 6 * 20, END);
    expect(back.g.toRecording()).toEqual(straight.g.toRecording());
  }, 120_000);

  describe("with target reference points drawn (decision 134, step 4)", () => {
    const trp = { id: "m1", kind: "targetReferencePoint" as const, name: "נקודת ייחוס 1", points: [{ x: 450, y: 250 }] };
    const withTrp: OrderChoices = { ...defaultChoices(REFERENCE_ORDERS), chart: [trp] };

    it("goes on from the save the same, each point still registered", () => {
      const END = 6 * 30;
      const straight = start(SEED, withTrp);
      steps(straight, 0, END);
      const before = start(SEED, withTrp);
      steps(before, 0, 6 * 12);
      const back = resume(save(before, withTrp), withTrp);
      expect(back.g.registeredTargets.filter((t) => t.side === "BLUE" && t.at.x === 450 && t.at.y === 250).length).toBeGreaterThan(0);
      steps(back, 6 * 12, END);
      expect(back.g.toRecording()).toEqual(straight.g.toRecording());
    }, 120_000);

    it("refuses a save from before they were registered: its battle has none of them", () => {
      // Played before the point was carried out: nothing registered there, though the order and the form name it.
      const plain: OrderChoices = { ...withTrp, chart: [] };
      const before = start(SEED, plain);
      steps(before, 0, 6 * 12);
      const old = JSON.parse(save(before, withTrp)) as Session;
      old.opord!.attacker = { ...old.opord!.attacker, order: orderOf(withTrp, listing.id, "BLUE", before.g.timeLimit) };
      expect(() => resumeBattle(parseSession(JSON.stringify(old)), listing)).toThrow(SessionError);
      // The same save with the order it was played under goes on.
      expect(() => resumeBattle(parseSession(save(before, plain)), listing)).not.toThrow();
    }, 120_000);
  });

  describe("with a fire support coordination measure drawn (decision 128)", () => {
    // Over the whole enemy position, as the battle's chart draws it.
    const area = [{ x: -200, y: 150 }, { x: 1400, y: 150 }, { x: 1400, y: 650 }, { x: -200, y: 650 }];
    const into = (choices: OrderChoices) => {
      const calls = vi.spyOn(GameClass.prototype, "callForFire");
      steps(start(SEED, choices), 0, 6 * 40);
      const n = calls.mock.calls.filter(([side, , at]) => side === "BLUE" && pointInPolygon(at, area)).length;
      calls.mockRestore();
      return n;
    };

    it("calls no fire into a restrictive fire area, where without it the fire goes there", () => {
      const plain = defaultChoices(REFERENCE_ORDERS);
      expect(into(plain)).toBeGreaterThan(0);
      expect(into({ ...plain, chart: [...(plain.chart ?? []), { id: "f1", kind: "fscm", fscm: "restrictiveFireArea", name: "שטח מוגבל באש 1", points: area }] })).toBe(0);
    }, 120_000);

    it("keeps it after a save: read again from the order, so the battle goes on the same, still with no fire into it", () => {
      const plain = defaultChoices(REFERENCE_ORDERS);
      const withRfa: OrderChoices = { ...plain, chart: [...(plain.chart ?? []), { id: "f1", kind: "fscm", fscm: "restrictiveFireArea", name: "שטח מוגבל באש 1", points: area }] };
      const [AT, END] = [6 * 15, 6 * 40];
      const straight = start(SEED, withRfa);
      steps(straight, 0, END);
      const before = start(SEED, withRfa);
      steps(before, 0, AT);
      const back = resume(save(before, withRfa), withRfa);
      const calls = vi.spyOn(GameClass.prototype, "callForFire");
      steps(back, AT, END);
      const n = calls.mock.calls.filter(([side, , at]) => side === "BLUE" && pointInPolygon(at, area)).length;
      calls.mockRestore();
      expect(n).toBe(0);
      expect(back.g.toRecording()).toEqual(straight.g.toRecording());
    }, 120_000);
  });

  describe("with a trigger line drawn (decision 134, step 4)", () => {
    const tl = { id: "m1", kind: "triggerLine" as const, name: "קו פתיחה באש 1", points: [{ x: 0, y: 700 }, { x: 1200, y: 700 }], weapon: "mortar" as const };
    const withTl: OrderChoices = { ...defaultChoices(REFERENCE_ORDERS), chart: [tl] };

    it("goes on from a save after it was crossed the same, the crossing kept", () => {
      const END = 6 * 40;
      const straight = start(SEED, withTl);
      steps(straight, 0, END);
      const at = straight.ordered.triggerLineEvents[0]?.turn;
      expect(at).toBeDefined();
      const before = start(SEED, withTl);
      steps(before, 0, 6 * (at! + 1));
      expect(before.ordered.triggerLineEvents).toHaveLength(1);
      const back = resume(save(before, withTl), withTl);
      expect(back.ordered.triggerLineEvents).toEqual(before.ordered.triggerLineEvents);
      steps(back, 6 * (at! + 1), END);
      expect(back.g.toRecording()).toEqual(straight.g.toRecording());
      expect(back.ordered.triggerLineEvents).toEqual(straight.ordered.triggerLineEvents);
    }, 120_000);

    it("resumes a save from before it was carried out, and reads it from the next targeting phase", () => {
      const straight = start(SEED, withTl);
      steps(straight, 0, 6 * 40);
      const at = straight.ordered.triggerLineEvents[0]!.turn;
      const b = start(SEED, withTl);
      steps(b, 0, 6 * (at + 1));
      // As a save from before it was carried out: nothing crossed, nothing lifted.
      const old = JSON.parse(save(b, withTl)) as Session;
      const company = (old.opord!.attacker as unknown as { asked: { company: Record<string, unknown> } }).asked.company;
      expect(company.triggerEvents).toBeDefined();
      delete company.triggerEvents;
      delete company.liftedWeapons;
      const back = resume(JSON.stringify(old), withTl);
      expect(back.ordered.triggerLineEvents).toEqual([]);
      // Saved with the turn's targeting behind it: the next is the next turn's.
      const next = b.g.phase === "targeting" ? b.g.turn : b.g.turn + 1;
      steps(back, 6 * (at + 1), 6 * (at + 2));
      // Crossed again at once there: the assault is already past it.
      expect(back.ordered.triggerLineEvents.map((e) => e.turn)).toEqual([next]);
    }, 120_000);

    it("resumes such a save with a line naming no weapon, the only kind one could hold, and lifts every fire at the next targeting phase", () => {
      // Before the weapon was offered on the card, a line named none.
      const every: OrderChoices = { ...withTl, chart: [{ id: "m1", kind: "triggerLine", name: "קו פתיחה באש 1", points: tl.points }] };
      const straight = start(SEED, every);
      steps(straight, 0, 6 * 40);
      const at = straight.ordered.triggerLineEvents[0]!.turn;
      const b = start(SEED, every);
      steps(b, 0, 6 * (at + 1));
      const old = JSON.parse(save(b, every)) as Session;
      const company = (old.opord!.attacker as unknown as { asked: { company: Record<string, unknown> } }).asked.company;
      expect(company.firesLifted).toBe(true);
      // As then: nothing crossed, and the fires the line lifted not lifted.
      delete company.triggerEvents;
      delete company.liftedWeapons;
      // Held short for the fires, as a plan holding short is: the line must let the assault go.
      company.firesLifted = false;
      company.holdingShort = true;
      const back = resume(JSON.stringify(old), every);
      const next = b.g.phase === "targeting" ? b.g.turn : b.g.turn + 1;
      steps(back, 6 * (at + 1), 6 * (at + 2));
      expect(back.ordered.triggerLineEvents.map((e) => e.turn)).toEqual([next]);
      const now = (JSON.parse(save(back, every)) as Session).opord!.attacker as unknown as { asked: { company: Record<string, unknown> } };
      expect([now.asked.company.firesLifted, now.asked.company.holdingShort]).toEqual([true, false]);
    }, 120_000);

    it("refuses an order whose line lifts a weapon the side was not given, and a save whose places name one no line can", () => {
      // telAzekaAssault gives BLUE the 60 mm and the 81 mm, no guns.
      const guns: OrderChoices = { ...withTl, chart: [{ ...tl, weapon: "artillery" }] };
      expect(() => start(SEED, guns)).toThrow(OrderRefused);
      const b = start(SEED, withTl);
      expect(b.places.weapons).toEqual(["lightMortar", "mortar"]);
      steps(b, 0, 12);
      const bad = JSON.parse(save(b, withTl)) as Session;
      (bad.opord!.places as { weapons?: string[] }).weapons = ["rifle"];
      expect(() => parseSession(JSON.stringify(bad))).toThrow(SessionError);
    }, 120_000);

    it("refuses a save whose crossing names a weapon a trigger line cannot", () => {
      const b = start(SEED, withTl);
      steps(b, 0, 6 * 40);
      const good = JSON.parse(save(b, withTl)) as Session;
      const company = (good.opord!.attacker as unknown as { asked: { company: Record<string, unknown> } }).asked.company;
      expect(company.liftedWeapons).toEqual(["mortar"]);
      company.liftedWeapons = ["rifle"];
      expect(() => parseSession(JSON.stringify(good))).toThrow(SessionError);
    }, 120_000);
  });

  it("keeps a request waiting on the commander through the save", () => {
    // Played to a turn's close with a request still unanswered: the save must not lose it.
    const b = start(SEED);
    const { g, defender, ordered } = b;
    for (let turn = 0; turn < 50 && !ordered.pendingRequest(g); turn++) {
      for (const act of buildActivations(g.initiativeOrder)) {
        if (g.phase !== act.phase) ordered.heard(g.advanceToPhase(act.phase).resolved);
        const side = act.side === "BLUE" ? ordered : defender;
        if (act.phase === "targeting") side.targeting(g);
        else if (act.phase === "movement") side.movement(g);
        else side.combat(g);
      }
      ordered.heard(g.advanceToPhase("initiative").resolved);
    }
    const waiting = ordered.pendingRequest(g);
    expect(waiting).toBeDefined();
    const back = resume(save(b));
    expect(back.ordered.pendingRequest(back.g)).toEqual(waiting);
    expect(back.ordered.grantable(back.g, waiting!.platoon)).toEqual(b.ordered.grantable(b.g, waiting!.platoon));
  }, 120_000);

  it("refuses a save whose order no longer plays, or whose OPORD part is broken, rather than resume something else", () => {
    const b = start(SEED);
    steps(b, 0, 12);
    const good = JSON.parse(save(b)) as Session;
    expect(() => resumeBattle(parseSession(JSON.stringify(good)), listing)).not.toThrow();
    // A platoon the battle does not have, in the form and the order alike: it reads, and is refused at the restore.
    const refused = structuredClone(good);
    refused.opord!.choices.tasks = { "BLUE-9": "assault" };
    refused.opord!.attacker.order.execution.tasks = { "BLUE-9": "assault" };
    expect(() => parseSession(JSON.stringify(refused))).not.toThrow();
    expect(() => resumeBattle(parseSession(JSON.stringify(refused)), listing)).toThrow(SessionError);
    // The map's lines read the form: a lane that is no half is not a save of ours.
    const broken = structuredClone(good) as unknown as { opord: { choices: { lanes: Record<string, string> } } };
    broken.opord.choices.lanes = { "BLUE-1": "north" };
    expect(() => parseSession(JSON.stringify(broken))).toThrow(SessionError);
    // The screen builds the order from the form on every render: a form it cannot build from would blank the page on each reload.
    const noHour = structuredClone(good) as unknown as { opord: { choices: Record<string, unknown> } };
    delete noHour.opord.choices.hHour;
    expect(() => parseSession(JSON.stringify(noHour))).toThrow(SessionError);
    // A form that no longer makes the order being played: the map would draw lines the company is not keeping.
    // It reads; it is a battle made under other rules, refused at the restore with that reason.
    const otherForm = structuredClone(good);
    otherForm.opord!.choices.lanes = { "BLUE-1": "east", "BLUE-2": "west" };
    expect(() => parseSession(JSON.stringify(otherForm))).not.toThrow();
    let problem: unknown;
    try {
      resumeBattle(parseSession(JSON.stringify(otherForm)), listing);
    } catch (e) {
      problem = e instanceof SessionError ? e.problem : e;
    }
    expect(problem).toBe("doesNotReplay");
    // The chart is drawn on the map as it stands: a point of it that is not one is not a save of ours.
    const badChart = structuredClone(good) as unknown as { opord: { choices: { chart: { points: unknown[] }[] } } };
    badChart.opord.choices.chart[0]!.points[1] = { x: "500", y: 690 };
    expect(() => parseSession(JSON.stringify(badChart))).toThrow(SessionError);
    // …and a chart that is not the order's is a battle made under other rules, like any other form that is not.
    const otherChart = structuredClone(good);
    otherChart.opord!.choices.chart![0]!.points[0] = { x: 210, y: 700 };
    expect(() => parseSession(JSON.stringify(otherChart))).not.toThrow();
    expect(() => resumeBattle(parseSession(JSON.stringify(otherChart)), listing)).toThrow(SessionError);
    // The places the form draws from are read as any other part of a save: a squad's place that is no point is refused,
    // and a save from before the form kept them is read.
    const badPlaces = structuredClone(good) as unknown as { opord: { places: { assaultPlaces?: unknown } } };
    badPlaces.opord.places.assaultPlaces = [{ x: 600, y: "700" }];
    expect(() => parseSession(JSON.stringify(badPlaces))).toThrow(SessionError);
    delete badPlaces.opord.places.assaultPlaces;
    expect(() => resumeBattle(parseSession(JSON.stringify(badPlaces)), listing)).not.toThrow();
    // A boundary the player redrew is a line the battle reads: one of a single point, or no length, or sides that are not names, is refused.
    for (const line of [[{ x: 500, y: 600 }], [{ x: 500, y: 600 }, { x: 500, y: 600 }], [{ x: 500, y: 600 }, { x: "520", y: 900 }]]) {
      const badRedraw = structuredClone(good) as unknown as { opord: { attacker: { drill: { boundaryRedraws?: unknown } } } };
      badRedraw.opord.attacker.drill.boundaryRedraws = [{ turn: 2, line, left: ["BLUE-1"], right: ["BLUE-2"] }];
      expect(() => parseSession(JSON.stringify(badRedraw))).toThrow(SessionError);
    }
    const badSides = structuredClone(good) as unknown as { opord: { attacker: { drill: { boundaryRedraws?: unknown } } } };
    badSides.opord.attacker.drill.boundaryRedraws = [{ turn: 2, line: [{ x: 500, y: 600 }, { x: 520, y: 900 }], left: [1], right: [] }];
    expect(() => parseSession(JSON.stringify(badSides))).toThrow(SessionError);
    badSides.opord.attacker.drill.boundaryRedraws = [{ turn: 2, line: [{ x: 500, y: 600 }, { x: 520, y: 900 }], left: ["BLUE-1"], right: [] }];
    expect(() => parseSession(JSON.stringify(badSides))).not.toThrow();
    // An OPORD part with no computer holding the defence.
    const alone = structuredClone(good);
    delete alone.computer;
    expect(() => parseSession(JSON.stringify(alone))).toThrow(SessionError);
  }, 60_000);

  it("names a resumed company's priority target as before the save, though the saved point is a copy", () => {
    const planned = [{ x: 500, y: 300 }, { x: 450, y: 300 }, { x: 550, y: 300 }];
    expect(plannedName(planned, planned[0]!)).toBe("the plan's centre");
    // What a save hands back: the same place, another object.
    expect(plannedName(planned, { ...planned[0]! })).toBe("the plan's centre");
    expect(plannedName(planned, { ...planned[2]! })).toBe("its east");
    // …and the restored company holds the plan's own point again.
    const b = start(SEED);
    steps(b, 0, 12);
    const back = resume(save(b));
    const priority = back.ordered.asked.priority;
    expect(priority).toEqual(b.ordered.asked.priority);
    // The very object the plan holds, as before the save — not an equal copy.
    const { planned: rebuilt } = attackerPlan(back.ordered.snapshot().objective);
    const own = (back.ordered.asked as unknown as { planned: readonly unknown[] }).planned;
    expect(own).toEqual(rebuilt);
    expect(own.includes(priority)).toBe(true);
  }, 60_000);
});
