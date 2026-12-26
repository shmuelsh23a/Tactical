import { canonicalJson, replayGame, stateDigest, type Game, type GameRecording, type Point, type Side } from "../engine/index.js";
import { ComputerAttacker, ComputerDefender, type AttackerSnapshot, type ComputerSnapshot } from "./computerSide.js";
import type { PlatoonTask } from "./company.js";
import type { Activation, LogEntry } from "./hotseat.js";
import { battleChart, formMarks, orderOf, type OrderChoices } from "./orderForm.js";
import { isChart } from "./chart.js";
import { defenceOrderOf, defencePlanningProblems, defencePlatoons, isDefenceChoices, type DefenceChoices } from "./defenceForm.js";
import { isPhaseLineEvent } from "./drill.js";
import { MAX_DRAWN_POINTS, TRIGGER_WEAPONS } from "./order.js";
import { hasLength } from "./polyline.js";
import { OrderedAttacker, type OrderGround, type OrderedSnapshot } from "./orderedAttacker.js";

/**
 * A battle in progress, saved so it can be picked up again (the business
 * plan's "save and resume at any moment, including mid-turn"). The engine's
 * state is the recording — `replayGame` rebuilds it exactly, rng and all —
 * so what is kept beside it is only what the screen and the computer carry
 * that the engine does not: where play stands in the turn, the live log as
 * each side may read it, the screen's small memories, and the computer's
 * drill.
 */
export interface Session {
  format: typeof SESSION_FORMAT;
  version: typeof SESSION_VERSION;
  /** The picker's id (`ScenarioListing.id`): the ground's extent and title come from it. */
  scenarioId: string;
  recording: GameRecording;
  /**
   * The game's state fingerprint when it was saved (`stateDigest`). A battle
   * replayed under rules that have changed since can come out different
   * without failing; this is how a resume notices, rather than putting the
   * saved log and turn over a battle that no longer exists.
   */
  digest: string;
  ui: SessionUi;
  /** Single-player, the computer holding: its side and memory. Absent otherwise. */
  computer?: ComputerSnapshot;
  /**
   * Single-player, the computer attacking: its side, its brief and its
   * memory. Absent otherwise. A battle has at most one of the two — the
   * computer plays one side — and neither in hotseat.
   */
  computerAttacker?: AttackerSnapshot;
  /**
   * OPORD mode (decisions 128–129), once the order is given: the player's
   * company carried out by it, the form as the player wrote it, and the
   * places the battle offered before anything moved. With it, `computer`
   * holds the defence.
   */
  opord?: OpordSession;
  /**
   * The defence's order (the author, 2026-12-24: "Tel Azeka, roles swapped"),
   * once it is given: the player's company carried out by it, and the form as
   * written. With it, `computerAttacker` holds the attack.
   */
  opordDefence?: OpordDefenceSession;
}

/** The defence's order's own part of a save. */
export interface OpordDefenceSession {
  /** The form as written: the map draws the order's measures from it. */
  choices: DefenceChoices;
  /** The player's company, as the computer carries the order out. */
  defender: ComputerSnapshot;
}

/** An OPORD battle's own part of a save. */
export interface OpordSession {
  /** The form as written: the map draws the order's lines from it. */
  choices: OrderChoices;
  /** Where the battle offered the order's places, read before anything moved (`orderGround`). */
  places: OrderGround;
  attacker: OrderedSnapshot;
  /** How many of the order's intent notes the log has already told. */
  notesTold: number;
}

export interface SessionUi {
  stage: "planning" | "initiative" | "activation";
  activations: Activation[];
  actIndex: number;
  planningIndex: number;
  planned: boolean;
  log: LogEntry[];
  /** One fire mission and one smoke screen a side a turn: keys `SIDE-he` / `SIDE-smoke` to the turn spent. */
  missionsUsed: Record<string, number>;
  /** First sightings already reported, `SIDE:unitId`. */
  reported: string[];
  /** Forces already announced as out of the fight. */
  toldDown: string[];
}

export const SESSION_FORMAT = "tactical-session";
export const SESSION_VERSION = 1;

/** Where the browser keeps the one battle in progress. */
export const SESSION_KEY = "tactical.session";

/** Why a saved battle could not be resumed, as data (worded in `debriefText.ts`). */
export type SessionProblem =
  | "notJson"
  | "notASession"
  | "newerVersion"
  /** It reads, but the game no longer replays to where it was saved: the rules have changed since. */
  | "doesNotReplay";

export class SessionError extends Error {
  constructor(readonly problem: SessionProblem) {
    super(problem);
  }
}

const SIDE_SET: ReadonlySet<string> = new Set<Side>(["RED", "BLUE"]);
const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isStringArray = (x: unknown): x is string[] => Array.isArray(x) && x.every((s) => typeof s === "string");
const isPoint = (x: unknown): boolean => isObject(x) && Number.isFinite(x.x) && Number.isFinite(x.y);
/** An array of `[id, value]` pairs, each value passing `value`. */
const isPairs = (x: unknown, value: (v: unknown) => boolean): boolean =>
  Array.isArray(x) && x.every((e) => Array.isArray(e) && e.length === 2 && typeof e[0] === "string" && value(e[1]));
const isCount = (v: unknown): boolean => Number.isFinite(v);
/** A place in a list (how far along a drawn route a force is): a whole number, not below zero. */
const isIndex = (v: unknown): boolean => Number.isInteger(v) && (v as number) >= 0;

/** The computer's memory, every field the restore reads (`ComputerDefender.restore`, `DrillState.restore`). */
function isComputerSnapshot(c: unknown): boolean {
  if (!isObject(c) || !SIDE_SET.has(c.side as string) || !isPoint(c.objective)) return false;
  if (!isStringArray(c.reserves) || !Array.isArray(c.targets) || !c.targets.every(isPoint)) return false;
  // The defence's order's engagement area and trigger line (the author, 2026-12-24): an outline, and a line the drill can read.
  if (c.engagementArea !== undefined && !(Array.isArray(c.engagementArea) && c.engagementArea.length >= 3 && c.engagementArea.every(isPoint))) return false;
  if (c.openFireLine !== undefined && !isLimitLine(c.openFireLine)) return false;
  // Its sectors of fire (2026-12-25): an outline a platoon.
  if (c.sectors !== undefined && !(isObject(c.sectors) && Object.values(c.sectors).every((a) => Array.isArray(a) && a.length >= 3 && a.every(isPoint)))) return false;
  // How many of its targets are its final protective fire and priority target: never more than it has, or than two.
  if (c.roles !== undefined && !(Number.isInteger(c.roles) && (c.roles as number) >= 0 && (c.roles as number) <= Math.min(2, (c.targets as unknown[]).length))) return false;
  return isDrillSnapshot(c.drill);
}

/** A line the drill reads a side of (`LimitOfAdvance`): where it is, the way past it, and a drawn line's points and side. */
function isLimitLine(l: unknown): boolean {
  if (!isObject(l) || !isPoint(l.at) || !isPoint(l.beyond) || !Number.isFinite(l.halfWidth)) return false;
  if (l.line !== undefined && !(Array.isArray(l.line) && l.line.length >= 2 && l.line.every(isPoint))) return false;
  return l.side === undefined || l.side === 1 || l.side === -1;
}

/** The drill's memory, every field `DrillState.restore` reads. */
export function isDrillSnapshot(d: unknown): boolean {
  return (
    isObject(d) &&
    isPairs(d.strength, isCount) &&
    isStringArray(d.fellBack) &&
    isStringArray(d.displaced) &&
    isPairs(d.watched, isCount) &&
    isPairs(d.arrivedOn, isCount) &&
    isStringArray(d.passedVia) &&
    isPairs(d.posts, isPoint) &&
    isPairs(d.counterattacking, isPoint) &&
    isPairs(d.levelWaits, (v) => isObject(v) && isCount(v.turn) && isCount(v.count)) &&
    (d.boundaryRequests === undefined || isPairs(d.boundaryRequests, (v) => isObject(v) && typeof v.platoon === "string" && isPoint(v.wanted) && isCount(v.turn))) &&
    (d.boundaryRefused === undefined || isPairs(d.boundaryRefused, isCount)) &&
    (d.boundaryAnswers === undefined ||
      (Array.isArray(d.boundaryAnswers) &&
        d.boundaryAnswers.every((a: unknown) => isObject(a) && typeof a.platoon === "string" && isCount(a.turn) && typeof a.granted === "boolean" && isCount(a.from) && isCount(a.to)))) &&
    // Each boundary the player redrew (decision 134, step 3): a line the battle can read, and its sides.
    (d.boundaryRedraws === undefined ||
      (Array.isArray(d.boundaryRedraws) &&
        d.boundaryRedraws.every(
          (r: unknown) =>
            isObject(r) &&
            isCount(r.turn) &&
            isPoints(r.line) &&
            (r.line as unknown[]).length >= 2 &&
            (r.line as unknown[]).length <= MAX_DRAWN_POINTS &&
            hasLength(r.line as Point[]) &&
            isStringArray(r.left) &&
            isStringArray(r.right) &&
            (r.platoon === undefined || typeof r.platoon === "string"),
        ))) &&
    (d.screens === undefined || isCount(d.screens)) &&
    (d.following === undefined || isPairs(d.following, (v) => typeof v === "string")) &&
    (d.breaking === undefined || isPairs(d.breaking, (v) => isObject(v) && isPoint(v.to) && typeof v.mover === "string")) &&
    (d.brokeContact === undefined || isStringArray(d.brokeContact)) &&
    // The order's drawn measures (decision 134): where each force is on its route and in its positions.
    (d.routeAt === undefined || isPairs(d.routeAt, isIndex)) &&
    (d.assaultPosts === undefined || isPairs(d.assaultPosts, isPoint)) &&
    (d.passedAssaultPosition === undefined || isStringArray(d.passedAssaultPosition)) &&
    (d.departurePosts === undefined || isPairs(d.departurePosts, (v) => v === null || isPoint(v))) &&
    (d.passedDeparture === undefined || isStringArray(d.passedDeparture)) &&
    (d.pastAxis === undefined || isStringArray(d.pastAxis)) &&
    (d.axisShares === undefined || isPairs(d.axisShares, (v) => typeof v === "number" && Math.abs(v) <= 1)) &&
    (d.phaseLineEvents === undefined || (Array.isArray(d.phaseLineEvents) && d.phaseLineEvents.every(isPhaseLineEvent))) &&
    (d.shortOfPhaseLine === undefined || isStringArray(d.shortOfPhaseLine)) &&
    (d.supportPosts === undefined || isPairs(d.supportPosts, isPoint)) &&
    (d.supportReleased === undefined || typeof d.supportReleased === "boolean")
  );
}
/** The attacking computer's memory, every field its restore reads (`ComputerAttacker.restore`). */
function isAttackerSnapshot(c: unknown): boolean {
  if (!isObject(c) || !SIDE_SET.has(c.side as string) || !isPoint(c.objective)) return false;
  const f = c.fire;
  if (!isObject(f) || !isCount(f.missions) || !isCount(f.smoke)) return false;
  return isCompanySnapshot(c.company) && isDrillSnapshot(c.drill);
}

/** The company commander's memory, every field `ScriptedCompany.restoreFrom` reads. */
function isCompanySnapshot(c: unknown): boolean {
  return (
    isObject(c) &&
    isPairs(c.scouts, (v) => v === null || isPoint(v)) &&
    isPairs(c.waitAt, isPoint) &&
    isPairs(c.tasks, (v) => PLATOON_TASKS.has(v as string)) &&
    isPoint(c.home) &&
    isCount(c.lookedTurns) &&
    (c.tryingTurns === undefined || isCount(c.tryingTurns)) &&
    (c.reinforced === undefined || isStringArray(c.reinforced)) &&
    (c.gaveUp === undefined || typeof c.gaveUp === "boolean") &&
    (c.gateHolding === undefined || typeof c.gateHolding === "boolean") &&
    (c.securityGiven === undefined || typeof c.securityGiven === "boolean") &&
    typeof c.support === "boolean" &&
    typeof c.bounding === "boolean" &&
    typeof c.holdingShort === "boolean" &&
    typeof c.firesLifted === "boolean" &&
    (c.triggerEvents === undefined || (Array.isArray(c.triggerEvents) && c.triggerEvents.every(isTriggerEvent))) &&
    (c.liftedWeapons === undefined || (isStringArray(c.liftedWeapons) && c.liftedWeapons.every((w) => (TRIGGER_WEAPONS as readonly string[]).includes(w)))) &&
    typeof c.movedUp === "boolean" &&
    (c.movedUpSquads === undefined || isStringArray(c.movedUpSquads)) &&
    (c.via === undefined || isPoint(c.via)) &&
    (c.released === undefined || isCount(c.released))
  );
}
const isPoints = (x: unknown): boolean => Array.isArray(x) && x.every(isPoint);
/** A trigger line crossed, as a save holds it (`TriggerLineEvent`). */
function isTriggerEvent(x: unknown): boolean {
  if (!isObject(x)) return false;
  const e = x as Record<string, unknown>;
  return (
    isCount(e.line) &&
    typeof e.name === "string" &&
    isCount(e.turn) &&
    typeof e.platoon === "string" &&
    (e.weapon === undefined || (TRIGGER_WEAPONS as readonly unknown[]).includes(e.weapon))
  );
}
const isRecord = (x: unknown, value: (v: unknown) => boolean): boolean => isObject(x) && Object.values(x).every(value);
const isHalf = (v: unknown): boolean => v === "west" || v === "east";

/** Any map, for building the battle's picture once to see it can be built: what the edge clips is no matter here. */
const GUARD_EXTENT = { width: 100_000, height: 100_000 };

/** A save's defence's order: its form, and its company on the side the computer attacks, whose snapshot it needs. */
function isOpordDefenceSession(o: unknown, attacker: unknown): boolean {
  return (
    isObject(o) &&
    isDefenceChoices(o.choices) &&
    isComputerSnapshot(o.defender) &&
    isObject(attacker) &&
    SIDE_SET.has(attacker.side as string) &&
    (o.defender as { side: unknown }).side !== attacker.side
  );
}

/**
 * An OPORD battle's part, every field the screen and the restore read before
 * the order itself is checked (`orderDecider`, at the restore). The screen
 * builds the order from the form's choices on every render and draws the map
 * from them, so the choices are put through exactly that here: a form the
 * screen cannot build from would blank the page on every reload. Whether it
 * still makes the order being played is the restore's (`formMakesOrder`).
 */
function isOpordSession(o: unknown, scenarioId: string): boolean {
  if (!isOpordShape(o)) return false;
  const s = o as unknown as OpordSession;
  try {
    orderOf(s.choices, scenarioId, s.attacker.side);
    battleChart(s.places, s.choices, GUARD_EXTENT);
    return true;
  } catch {
    return false;
  }
}

/**
 * Whether the saved form still makes the order being played. Checked at the
 * restore, not the read: a form that read well and builds another order today
 * is a save made under other rules (`doesNotReplay`), not a broken one.
 */
function formMakesOrder(s: OpordSession, scenarioId: string): boolean {
  return canonicalJson(orderOf(s.choices, scenarioId, s.attacker.side).execution) === canonicalJson(s.attacker.order.execution);
}

/**
 * The form with each axis of advance as wide as the order being played has it.
 * One whose width the player never set is saved without one, and the width
 * the game gives it has changed since (60 m to 400 m for the company's and
 * 200 m for a platoon's, 2026-12-23): the battle keeps the width it was given with, on the map too.
 */
function withOrderedWidths(s: OpordSession): OpordSession {
  const widths = s.attacker.order.execution.measures.flatMap((m) => (m.kind === "axisOfAdvance" ? [m.widthM] : []));
  let nth = 0;
  const chart = s.choices.chart?.map((m) => {
    if (m.kind !== "axisOfAdvance") return m;
    const widthM = widths[nth++];
    return m.widthM === undefined && widthM !== undefined ? { ...m, widthM } : m;
  });
  return chart ? { ...s, choices: { ...s.choices, chart } } : s;
}

/** The order form's choices, every field the map reads as it stands; the rest is proved by building the order from them. */
function isChoicesShape(c: unknown): boolean {
  return (
    isObject(c) &&
    Array.isArray(c.posts) &&
    c.posts.every(isCount) &&
    (c.scouts === "onePerPlatoon" || isCount(c.scouts)) &&
    isRecord(c.tasks, (v) => typeof v === "string") &&
    isRecord(c.sectors, isHalf) &&
    isRecord(c.lanes, isHalf) &&
    isCount(c.loa) &&
    typeof c.axis === "string" &&
    // The battle chart (decision 134): drawn on the map as it stands, so every point of it is checked.
    (c.chart === undefined || isChart(c.chart))
  );
}

function isOpordShape(o: unknown): boolean {
  if (!isObject(o) || !isCount(o.notesTold)) return false;
  const c = o.choices;
  const p = o.places;
  const a = o.attacker;
  const choicesOk = isChoicesShape(c);
  const placesOk =
    isObject(p) &&
    isPoint(p.objective) &&
    isPoint(p.home) &&
    isPoint(p.startLine) &&
    isPoints(p.observationPoints) &&
    Array.isArray(p.flanks) &&
    p.flanks.every((f: unknown) => isObject(f) && (f.side === "west" || f.side === "east") && isPoint(f.at)) &&
    (p.assaultPosition === undefined || isPoint(p.assaultPosition)) &&
    (p.assaultPlaces === undefined || isPoints(p.assaultPlaces)) &&
    isPoints(p.planned) &&
    isStringArray(p.platoons) &&
    (p.forces === undefined || isStringArray(p.forces)) &&
    (p.weapons === undefined || (isStringArray(p.weapons) && p.weapons.every((w) => (TRIGGER_WEAPONS as readonly string[]).includes(w))));
  const counts = (x: unknown) => isPairs(x, isCount);
  const asked = isObject(a) ? a.asked : undefined;
  const attackerOk =
    isObject(a) &&
    SIDE_SET.has(a.side as string) &&
    isObject(a.order) &&
    isPoint(a.objective) &&
    isPoint(a.startLine) &&
    Array.isArray(a.notes) &&
    a.notes.every((n: unknown) => isObject(n) && isCount(n.turn) && typeof n.question === "string" && typeof n.answer === "string" && typeof n.why === "string") &&
    isDrillSnapshot(a.drill) &&
    (a.boundaryShiftWestM === undefined || isCount(a.boundaryShiftWestM)) &&
    isObject(asked) &&
    isObject(asked.plan) &&
    (asked.priority === undefined || isPoint(asked.priority)) &&
    isCompanySnapshot(asked.company) &&
    isObject(asked.fire) &&
    isCount(asked.fire.missions) &&
    isCount(asked.fire.smoke) &&
    counts(asked.seenHits) &&
    counts(asked.scoutFit) &&
    counts(asked.scoutAsked) &&
    counts(asked.platoonFit) &&
    counts(asked.platoonAsked);
  return choicesOk && placesOk && attackerOk;
}

// Every task a company may give a platoon, keyed by the type so a new one cannot be left out (a save with it was refused as broken).
const PLATOON_TASK_KEYS: Readonly<Record<PlatoonTask, true>> = { assault: true, support: true, attackByFire: true, reserve: true, halt: true, withdraw: true, security: true };
const PLATOON_TASKS: ReadonlySet<string> = new Set(Object.keys(PLATOON_TASK_KEYS));
const KINDS: ReadonlySet<string> = new Set(["info", "move", "fire", "casualty", "phase"]);

/**
 * Read a saved battle. It is untrusted input like any file (business plan,
 * *User-generated content*), so its shape is checked before anything is
 * built from it; the recording itself is checked by the engine when it is
 * replayed.
 */
export function parseSession(text: string): Session {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SessionError("notJson");
  }
  if (!isObject(raw) || raw.format !== SESSION_FORMAT) throw new SessionError("notASession");
  if (typeof raw.version !== "number") throw new SessionError("notASession");
  if (raw.version > SESSION_VERSION) throw new SessionError("newerVersion");
  const ui = raw.ui;
  const acts = isObject(ui) && Array.isArray(ui.activations) ? ui.activations.length : 0;
  const ok =
    typeof raw.scenarioId === "string" &&
    typeof raw.digest === "string" &&
    isObject(raw.recording) &&
    Array.isArray((raw.recording as Record<string, unknown>).actions) &&
    isObject(ui) &&
    (ui.stage === "planning" || ui.stage === "initiative" || ui.stage === "activation") &&
    Array.isArray(ui.activations) &&
    ui.activations.every(
      (a: unknown) =>
        isObject(a) &&
        SIDE_SET.has(a.side as string) &&
        (a.phase === "targeting" || a.phase === "movement" || a.phase === "combat"),
    ) &&
    Number.isInteger(ui.actIndex) &&
    (ui.actIndex as number) >= 0 &&
    // An activation to be in, when the save was made in one.
    (ui.stage !== "activation" || (ui.actIndex as number) < acts) &&
    (ui.stage !== "initiative" || acts > 0) &&
    (ui.planningIndex === 0 || ui.planningIndex === 1) &&
    typeof ui.planned === "boolean" &&
    Array.isArray(ui.log) &&
    ui.log.every(
      (e: unknown) =>
        isObject(e) &&
        typeof e.id === "number" &&
        typeof e.turn === "number" &&
        typeof e.text === "string" &&
        KINDS.has(e.kind as string) &&
        (e.side === undefined || SIDE_SET.has(e.side as string)) &&
        isStringArray(e.readers) &&
        (e.readers as string[]).every((s) => SIDE_SET.has(s)),
    ) &&
    isObject(ui.missionsUsed) &&
    Object.values(ui.missionsUsed).every((n) => typeof n === "number") &&
    isStringArray(ui.reported) &&
    isStringArray(ui.toldDown) &&
    (raw.computer === undefined || isComputerSnapshot(raw.computer)) &&
    (raw.computerAttacker === undefined || isAttackerSnapshot(raw.computerAttacker)) &&
    // The computer plays one side: a save naming both is not one of ours.
    !(raw.computer !== undefined && raw.computerAttacker !== undefined) &&
    // OPORD: the computer holds, and the player's company is the order's.
    (raw.opord === undefined || (raw.computer !== undefined && isOpordSession(raw.opord, raw.scenarioId as string))) &&
    // The defence's order: the computer attacks (so neither `computer` nor `opord`, refused above), and the player's company is the order's.
    (raw.opordDefence === undefined || isOpordDefenceSession(raw.opordDefence, raw.computerAttacker));
  if (!ok) throw new SessionError("notASession");
  return raw as unknown as Session;
}

/** A saved battle rebuilt: its game replayed from the recording, and its computer, if it had one. */
export interface ResumedBattle {
  session: Session;
  game: Game;
  /** The computer, whichever side it plays; null in hotseat. */
  ai: ComputerDefender | ComputerAttacker | null;
  /** OPORD mode: the player's company, carried out by its order. */
  ordered?: OrderedAttacker;
  /** The defence's order: the player's company, carried out by it. */
  defending?: ComputerDefender;
}

/**
 * Rebuild a saved battle, and refuse it rather than resume something else:
 * a recording that will not replay under today's rules, or replays to a
 * state other than the one saved (`digest`), is a battle that no longer
 * exists. Done once, when the save is picked up — never in the render, where
 * a throw would blank the page on every reload.
 */
export function resumeBattle(saved: Session, ground: { mapWidth: number; mapHeight: number; brief?: string }): ResumedBattle {
  let session = saved;
  let game: Game;
  let ai: ComputerDefender | ComputerAttacker | null;
  let ordered: OrderedAttacker | undefined;
  let defending: ComputerDefender | undefined;
  try {
    game = replayGame(session.recording);
    ai = session.computer
      ? ComputerDefender.restore(game, session.computer, ground)
      : session.computerAttacker
        ? ComputerAttacker.restore(game, session.computerAttacker, ground)
        : null;
    // An order that no longer plays under today's rules is a battle that no longer exists, like a recording that will not replay.
    if (session.opord) {
      session = { ...saved, opord: withOrderedWidths(session.opord) };
      // A form that would draw lines the company is not keeping.
      if (!formMakesOrder(session.opord!, session.scenarioId)) throw new SessionError("doesNotReplay");
      ordered = OrderedAttacker.restore(game, session.opord!.attacker, ground, ground.brief);
    }
    if (session.opordDefence) {
      // The order the form makes must still be one the battle carries out whole (decision 128): one saved with a measure
      // marked drawn only, before that rule went (2026-12-25), is refused today, as the attack's is by `orderDecider`.
      const { choices, defender } = session.opordDefence;
      if (defencePlanningProblems(defenceOrderOf(choices, session.scenarioId, defender.side), defencePlatoons(game, defender.side)).length) throw new SessionError("doesNotReplay");
      defending = ComputerDefender.restore(game, defender, ground);
    }
  } catch {
    throw new SessionError("doesNotReplay");
  }
  if (stateDigest(game) !== session.digest) throw new SessionError("doesNotReplay");
  return { session, game, ai, ...(ordered ? { ordered } : {}), ...(defending ? { defending } : {}) };
}

/** The browser's saved battle, if there is one it can read; a broken one is dropped. */
export function loadStoredSession(): Session | null {
  try {
    const text = window.localStorage.getItem(SESSION_KEY);
    return text ? parseSession(text) : null;
  } catch {
    return null;
  }
}

/** Keep the battle in progress; false when it could not be kept. A full or blocked storage loses the save, never the game. */
export function storeSession(session: Session): boolean {
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return true;
  } catch {
    // Private browsing, quota: the battle goes on unsaved.
    return false;
  }
}

/** Where the browser keeps the order being written (OPORD mode), until it is given. */
export const ORDER_DRAFT_KEY = "tactical.orderDraft";
/**
 * The draft's own version: raised whenever the form's choices gain or change a field a screen reads and an old draft
 * cannot do without, so a draft written before is dropped rather than proved again by checks that do not know the new
 * field. An optional field whose absence reads as empty (paragraphs 4 and 5, decision 136) does not raise it.
 */
export const ORDER_DRAFT_VERSION = 4;

/**
 * Keep the order being written and its battle chart (decision 134): a chart
 * drawn by hand is work, and a reload before the order is given would
 * otherwise lose it. One draft, for one scenario; false when it could not be kept.
 */
export function storeOrderDraft(scenarioId: string, choices: OrderChoices): boolean {
  try {
    window.localStorage.setItem(ORDER_DRAFT_KEY, JSON.stringify({ version: ORDER_DRAFT_VERSION, scenarioId, choices }));
    return true;
  } catch {
    return false;
  }
}

/**
 * The draft kept for `scenarioId`, if there is one the screen can build from:
 * untrusted input like any save, so its shape is checked, and the order and
 * the map's marks are built from it once here — a draft that cannot be is
 * dropped, never a planning screen that fails on every reload.
 */
export function loadOrderDraft(scenarioId: string, side: Side, places: OrderGround): OrderChoices | null {
  try {
    const text = window.localStorage.getItem(ORDER_DRAFT_KEY);
    const raw: unknown = text ? JSON.parse(text) : null;
    if (!isObject(raw) || raw.version !== ORDER_DRAFT_VERSION || raw.scenarioId !== scenarioId || !isChoicesShape(raw.choices)) return null;
    const choices = raw.choices as unknown as OrderChoices;
    orderOf(choices, scenarioId, side);
    // The planning screen draws both: the form's own marks, and the chart the battle will show.
    formMarks(places, choices);
    battleChart(places, choices, GUARD_EXTENT);
    return choices;
  } catch {
    return null;
  }
}

/**
 * Where the browser keeps the defence's order being written (decision 134, step 4), until it is given: apart from the
 * attack's, so writing one never loses the other.
 */
export const DEFENCE_DRAFT_KEY = "tactical.defenceDraft";
/** The defence draft's own version, raised as `ORDER_DRAFT_VERSION` is: when the defence form gains or changes a field an old draft cannot do without. */
export const DEFENCE_DRAFT_VERSION = 1;

/** Keep the defence's order being written and its battle chart, as the attack's is kept; false when it could not be kept. */
export function storeDefenceDraft(scenarioId: string, choices: DefenceChoices): boolean {
  try {
    window.localStorage.setItem(DEFENCE_DRAFT_KEY, JSON.stringify({ version: DEFENCE_DRAFT_VERSION, scenarioId, choices }));
    return true;
  } catch {
    return false;
  }
}

/**
 * The defence draft kept for `scenarioId`, read as untrusted input as the
 * attack's is: its shape checked, and the order and its check built from it
 * once here, so a draft the screen cannot build from is dropped, never a
 * planning screen that fails on every reload.
 */
export function loadDefenceDraft(scenarioId: string, side: Side, platoons: readonly string[]): DefenceChoices | null {
  try {
    const text = window.localStorage.getItem(DEFENCE_DRAFT_KEY);
    const raw: unknown = text ? JSON.parse(text) : null;
    if (!isObject(raw) || raw.version !== DEFENCE_DRAFT_VERSION || raw.scenarioId !== scenarioId || !isDefenceChoices(raw.choices)) return null;
    const choices = raw.choices;
    defencePlanningProblems(defenceOrderOf(choices, scenarioId, side), platoons);
    return choices;
  } catch {
    return null;
  }
}

export function clearDefenceDraft(): void {
  try {
    window.localStorage.removeItem(DEFENCE_DRAFT_KEY);
  } catch {
    // Nothing to clear, or nowhere to clear it from.
  }
}

export function clearOrderDraft(): void {
  try {
    window.localStorage.removeItem(ORDER_DRAFT_KEY);
  } catch {
    // Nothing to clear, or nowhere to clear it from.
  }
}

export function clearStoredSession(): void {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Nothing to clear, or nowhere to clear it from.
  }
}
