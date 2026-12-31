import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { sameStandingOrder } from "./sameOrder.js";
import { RefusedShots } from "./refusedShots.js";
import {
  BASIC_LOAD,
  RESUPPLY,
  ammunitionState,
  type AmmunitionReport,
  ADJUSTMENT_RADIUS_M,
  ASSAULT_RANGE_M,
  FACINGS,
  watchingAsPost,
  MAX_REGISTERED_TARGETS_PER_WEAPON,
  OBSERVATION_POST_RANGE_M,
  CAMOUFLAGE,
  READINESS,
  CHARGE_LAYING,
  turnsOfWork,
  trenchPlace,
  tunnelPlace,
  DIG_IN,
  OBSERVATION_SECTOR,
  SCOUTING,
  SMOKE_DURATION_TURNS,
  RIFLE_GRENADIERS,
  SMOKE_GRENADE_THROW_M,
  SMOKE_RADIUS_M,
  camouflageBonus,
  bearingDegrees,
  distance,
  pointInPolygon,
  fitSoldiers,
  fullStrength,
  orderInterval,
  sealRecording,
  sectorBonus,
  type BelowMoveReport,
  type Game,
  type ChargeWorkReport,
  portalKey,
  type PortalRef,
  type ForceMorale,
  type InteriorReport,
  type InteriorPlan,
  type MoraleReport,
  type CoveringFireResult,
  type GameRecording,
  type IndirectFireResult,
  type Observation,
  type Side,
  type SmokeScreen,
  type Echelon,
  type FireMethod,
  type Fuze,
  type SmokeSource,
  type StandingOrder,
  type Unit,
  coverFromObjects,
  groundHeight,
  type Terrain,
  type AssaultResult,
  type DirectExplosiveResult,
  type DirectFireResult,
  type StandingOrderExecution,
  type WithCoveringFire,
  stateDigest,
} from "../engine/index.js";
import {
  ammoDetailHe,
  ammoHe,
  ammunitionHe,
  casualtyReport,
  criticalHe,
  structureHe,
  chargeHe,
  facingHe,
  compassHe,
  belowMoveHe,
  belowSeenHe,
  chargeWorkHe,
  planningRefusalHe,
  coveringFireHe,
  describeExecution,
  describeSector,
  describeBound,
  describeStandingOrder,
  forceMoraleHe,
  isRoutineOrderReason,
  interiorReportHe,
  moraleReportHe,
  moraleStateHe,
  suppressionHe,
  reasonHe,
  assaultNotMadeHe,
  refusedShotsHe,
  recordingDriftNote,
  recordingLoadFailed,
  sectorWorthHe,
  reinforcementHe,
  weaponName,
} from "./debriefText.js";
import { squareHe } from "./gridSquare.js";
import { BOUNDARY_REDRAWN_HE, FIRE_OPENED_HE, boundaryAnswerHe, boundaryRequestHe, friendlyFireHe, friendlyRiskHe, intentNoteHe, orderProblemHe, phaseLineEventHe, phaseLineWaitHe, RELEASE_LINE_HE, triggerLineEventHe } from "./debriefText.js";
import { DEPLOY_CLEAR_OF_ENEMY_M, type FriendlyHit, type Point } from "../engine/index.js";
import type { Scenario, ScenarioListing } from "./scenario.js";
import {
  buildActivations,
  computeRevealed,
  disclose,
  hasEyesOn,
  isGone,
  outOfTime,
  delayHeld,
  sideDefeated,
  sideView,
  SIDES,
  type Activation,
  type ActivationPhase,
  type Audience,
  type LogEntry,
} from "./hotseat.js";
import { MapView, orderOverlay } from "./components/MapView.js";
import { REFERENCE_DRILL, SQUAD_GRENADIERS, fireGrenadiers, type DrillReport } from "./drill.js";
import { ComputerAttacker, ComputerDefender, battlePositionsWithoutRoom } from "./computerSide.js";
import { briefedApproach, briefedObjective } from "./planning.js";
import { SESSION_FORMAT, SESSION_VERSION, clearDefenceDraft, clearOrderDraft, clearStoredSession, loadDefenceDraft, loadOrderDraft, storeDefenceDraft, storeOrderDraft, storeSession, type ResumedBattle } from "./session.js";
import { Debrief } from "./Debrief.js";
import { readRecording } from "./recordingFile.js";
import { LogPanel } from "./components/LogPanel.js";
import { Handoff } from "./components/Handoff.js";
import { untargetableFor } from "./insideTargets.js";
import { closedKey, insideTabs, knownRooms, soldierForces, trenchTabLabel, tunnelTabLabel, type InsideTab } from "./insideView.js";
import { InsideView, type InsideForce } from "./components/InsideView.js";
import { InsidePlanPanel } from "./components/InsidePlan.js";
import { OrderedAttacker, orderGround } from "./orderedAttacker.js";
import { LIFTED_CLEAR_M } from "./askedCompany.js";
import { validateOrder } from "./order.js";
import { OrderRefused } from "./orderCommander.js";
import { REFERENCE_ORDERS } from "./referenceOrders.js";
import { applyMark, battleChart, defaultChoices, drawSuggestions, formMarks, orderOf, scoutCount, type OrderChoices } from "./orderForm.js";
import { defenceMeasures, orderObjective } from "./orderTask.js";
import { defaultDefenceChoices, defenceOrderOf, defencePlanningProblems, defencePlatoons, type DefenceChoices } from "./defenceForm.js";
import { DefenceForm } from "./components/DefenceForm.js";
import { OrderForm } from "./components/OrderForm.js";
import { ChartTab } from "./components/ChartTab.js";
import { BriefingView } from "./components/BriefingView.js";
import { briefingFor, briefingShown, situationFromBriefing, type Briefing } from "./briefing.js";
import { ChartList } from "./components/ChartList.js";
import { CHART_HISTORY, soundPoints, type ChartMeasure } from "./chart.js";
import { battlePositionNoRoomHe, kindHe } from "./chartText.js";

/** An aim point this close to the caller's own forces is danger close: said in the log, not refused (rules decision 63, S4). */
const DANGER_CLOSE_M = 150;

type Gait = "normal" | "run";
type SmallArm = "smallArms" | "sustainedMg";
type Stage = "planning" | "initiative" | "activation" | "gameover";
/**
 * What a click on the map does in mission planning (rules decision 38): mark a
 * registered target, or place the selected force's alternate position. An
 * observation post is a force, so it is set from the force's card instead.
 */
type PlanTool = "target" | "alternate" | "post" | "breach" | "cache" | "bearers";
/** Indirect-fire tube the player is marking with. */
type Tube = "lightMortar" | "mortar" | "heavyMortar" | "artillery";
/** Every tube, lightest first (rules decision 93 adds the 60 and 120 mm). */
const TUBES: readonly Tube[] = ["lightMortar", "mortar", "heavyMortar", "artillery"];
/** What the marked point is for: high explosive, or a smoke screen. */
type Mission = "he" | "smoke";
/** What a force does in the fire phase: shoot, or go in. */
type CombatAction = "fire" | "assault";
/**
 * What an order tells a force to do about the enemy, over and above where to
 * go: nothing in particular, engage a named force, or hold its fire until the
 * order is replaced (rules decisions 6 and 12).
 */
type OrderTask = "advance" | "engage" | "holdFire" | "withdraw";

const phaseLabelHe: Record<ActivationPhase, string> = {
  targeting: "שלב סימון מטרות",
  movement: "שלב תנועה",
  combat: "שלב ירי",
};

const tubeHe = Object.fromEntries(TUBES.map((t) => [t, weaponName(t)])) as Record<Tube, string>;
/** The echelon a side's player commands, as the fire-support note names it (rules decision 37). */
const echelonHe: Record<Echelon, string> = { team: "חוליה", squad: "כיתה", platoon: "מחלקה", company: "פלוגה", battalion: "גדוד", brigade: "חטיבה" };

/** Smoke by delivery means, in the document's own words (the עשן table). */
const smokeSourceHe: Record<SmokeSource, string> = {
  grenade: "רימון",
  rifleGrenade: "רימון רובה",
  mortar: 'פצמ"ר',
  artillery: "פגז ארטילריה",
};

interface AppProps {
  /** The battle to fight. Built once, on the first render. */
  scenario: ScenarioListing;
  /** Back to the scenario picker; the battle in progress is dropped. */
  onLeave: () => void;
  /**
   * Single-player: which side the computer takes, by the harness's own
   * play (`computerSide.ts`). `"defend"` gives it the side that is not
   * attacking (`game.attackers`; RED when nobody is) and it holds its
   * position; `"attack"` gives it the attacking side and it comes on by
   * the scripted company, the player holding. Either way it acts on its
   * own activations at once and the screen never leaves the player's side.
   * Absent: hotseat.
   */
  vsComputer?: ComputerRole;
  /**
   * A saved battle to pick up where it stopped, already rebuilt and checked
   * (`resumeBattle`): play goes on from the activation it was saved in.
   * `vsComputer` is the save's, not the prop's.
   */
  resume?: ResumedBattle;
  /** Called once the battle has first been saved, so a reload knows to come back to it. */
  onSaved?: () => void;
}

/**
 * Which side the computer takes in single-player. `"opord"` is OPORD mode
 * (decision 128): the player writes the attacking company's order, the
 * computer holds the position, and both sides are played out by the engine.
 * `"opordDefend"` is the same with the roles swapped (the author, 2026-12-24):
 * the player writes the defending company's order and the computer attacks.
 */
export type ComputerRole = "defend" | "attack" | "opord" | "opordDefend";

/** How long the order being written waits, unchanged, before it is kept as a draft, in milliseconds. */
const DRAFT_PAUSE_MS = 400;

/** How long auto-play waits between turns, in milliseconds (OPORD mode). */
const AUTOPLAY_DELAYS = [3000, 1500, 600] as const;

/** The computer, whichever side it plays — the player's order's company included. */
type ComputerSide = ComputerDefender | ComputerAttacker | OrderedAttacker;

/**
 * A `?seed=` in the address plays the battle on other dice — for testing the
 * same scenario many times over. Anything but a positive whole number is
 * ignored, and the scenario's own seed stands.
 */
function seedFromUrl(): number | undefined {
  const seed = Number(new URL(window.location.href).searchParams.get("seed") ?? "");
  return Number.isSafeInteger(seed) && seed > 0 ? seed : undefined;
}

export function App({ scenario, onLeave, vsComputer, resume: resumed, onSaved }: AppProps) {
  const resume = resumed?.session;
  // The engine lives in a ref (mutable, imperative); React state mirrors it.
  // Choosing another battle remounts this component rather than rebuilding it.
  // The first turn is not begun here: the battle opens on mission planning
  // (rules decision 38), and begins when both sides have planned.
  const initRef = useRef<{ scn: Scenario; ai: ComputerSide | null } | null>(null);
  if (!initRef.current && resumed) {
    // The engine's state is the recording; the extent and title are the scenario's.
    initRef.current = {
      scn: { game: resumed.game, mapWidth: scenario.mapWidth, mapHeight: scenario.mapHeight, title: scenario.title },
      ai: resumed.ai,
    };
  }
  if (!initRef.current) {
    const built = scenario.build(seedFromUrl());
    const attacker = built.game.attackers[0] ?? "BLUE";
    const defender = attacker === "RED" ? "BLUE" : "RED";
    const ai =
      vsComputer === "defend" || vsComputer === "opord"
        ? new ComputerDefender(built.game, defender, built)
        : vsComputer === "attack"
          ? new ComputerAttacker(built.game, attacker, briefedObjective(built.game, attacker, defender, undefined, built.reserves ?? []), built)
          : null;
    // The computer plans before the player does; its plan is drawn only on its own map.
    // Under the defence's order it is not built until the order is given: it attacks the defence as set (`handleIssueDefence`).
    ai?.plan(built.game);
    initRef.current = { scn: built, ai };
  }
  const { scn, ai } = initRef.current;
  const game = scn.game;
  // The fight inside is kept second by second for its screen (urban design, step 5): it reads the fight, and changes nothing.
  game.interior.playback = true;
  const opord = vsComputer === "opord";
  /** The defence's order (the author, 2026-12-24): the player writes the defending company's, the computer attacks. */
  const defenceMode = vsComputer === "opordDefend";
  /** Either order mode: the player writes an order and watches both sides carried out. */
  const anyOrder = opord || defenceMode;
  /** OPORD mode: the player's company, once its order is given (null while it is written). */
  const ordered = useRef<OrderedAttacker | null>(resumed?.ordered ?? null);
  /** The defence's order: the player's company, once its order is given (null while it is written). */
  const defending = useRef<ComputerDefender | null>(resumed?.defending ?? null);
  /** The attacking side: the one whose order is written in OPORD mode, and the computer's under the defence's order. */
  const attackSide: Side = game.attackers[0] ?? "BLUE";
  const defenceSide: Side = attackSide === "RED" ? "BLUE" : "RED";
  /** The computer playing `side`, if one is. */
  // The computer as it is now: the defence's order builds the attacker when it is given, after this render read `ai`.
  const computerFor = (side: Side): ComputerSide | null =>
    initRef.current?.ai?.side === side ? initRef.current.ai : ordered.current?.side === side ? ordered.current : defending.current?.side === side ? defending.current : null;
  // Under the defence's order the attacker is the computer's from the start, though it is built only once the order is given.
  const computer: Side | undefined = defenceMode ? attackSide : ai?.side;
  /** The player's side in single-player; null in hotseat, where the screen passes between two. */
  const human: Side | null = computer ? (computer === "RED" ? "BLUE" : "RED") : null;
  /** The sides a person plans and acts for, in order. */
  const players: Side[] = SIDES.filter((s) => s !== computer);

  const [tick, force] = useReducer((x: number) => x + 1, 0);
  /** The shots the engine just refused, by firer, weapon and target, kept until the next recorded action (`RefusedShots`): not offered again. */
  const refusedShots = useRef(new RefusedShots());
  /** The weapon a click on an enemy fires with: a vehicle's main gun or its coaxial one, a squad's small arms. */
  const shotWeapon = (u: Unit) => (u.kind !== "vehicle" ? "smallArms" : weapon === "sustainedMg" ? "sustainedMg" : "tankRound");
  const logIdRef = useRef(resume ? Math.max(0, ...resume.ui.log.map((e) => e.id)) : 0);
  const [log, setLog] = useState<LogEntry[]>(() => resume ? resume.ui.log : [
    {
      id: ++logIdRef.current,
      turn: game.turn,
      kind: "info",
      readers: SIDES,
      text: "תכנון משימה — כל צד בתורו: מטרות רשומות, תצפיות ועמדות חלופיות",
    },
  ]);

  const [stage, setStage] = useState<Stage>(resume?.ui.stage ?? "planning");
  /**
   * Each side's briefing (the author, 2026-12-26: "Each mission should start
   * with a briefing"), read off the battle as it starts: a resumed battle is
   * built again from its seed for it, so the forces listed are those it began
   * with, not what is left of them.
   */
  const [briefings] = useState<Record<Side, Briefing>>(() => {
    const start = resumed ? scenario.build(game.seed).game : game;
    return { BLUE: briefingFor(scenario.briefing, start, "BLUE", scenario.approach), RED: briefingFor(scenario.briefing, start, "RED", scenario.approach) };
  });
  /** The sides that have read their briefing before planning; a battle resumed past planning has been briefed. */
  const [briefingRead, setBriefingRead] = useState<readonly Side[]>(() => (resume && resume.ui.stage !== "planning" ? SIDES : []));
  /** The briefing opened again from the header, during planning or the battle. */
  const [briefingAgain, setBriefingAgain] = useState(false);
  // Rolled when planning ends and the first turn begins.
  const [activations, setActivations] = useState<Activation[]>(resume?.ui.activations ?? []);
  const [actIndex, setActIndex] = useState(resume?.ui.actIndex ?? 0);
  // Planning starts behind the handoff screen too: the first side's plan is
  // as much its own as any later turn — and so does a resumed battle, which
  // may be opened by either player. Against the computer there is nobody to
  // hand the device to.
  const [handoffTo, setHandoffToRaw] = useState<Side | null>(() => {
    if (human) return null;
    if (!resume) return SIDES[0]!;
    const { stage: at, activations: acts, actIndex: i, planningIndex: p } = resume.ui;
    return at === "planning" ? (players[p] ?? null) : at === "activation" ? (acts[i]?.side ?? null) : null;
  });
  const setHandoffTo = (side: Side | null) => {
    // A briefing opened again is the reader's: it closes when the device is passed on.
    if (side && !human) setBriefingAgain(false);
    setHandoffToRaw(human ? null : side);
  };
  /** Which side is planning, as an index into the sides a person plays (rules decision 38). */
  const [planningIndex, setPlanningIndex] = useState(resume?.ui.planningIndex ?? 0);
  const [planTool, setPlanTool] = useState<PlanTool>("target");
  // ---- OPORD mode (decision 128) ----
  /** The attacking side, whose order the player writes. */
  const orderSide: Side = attackSide;
  /** Where the battle will offer the order's places, read once before anything moves. */
  // A resumed battle's are the ones saved: the forces have moved since.
  const [orderPlaces, setOrderPlaces] = useState(() => (!opord ? null : resume ? (resume.opord?.places ?? null) : orderGround(game, orderSide, scn, scn.reserves ?? [])));
  // …or, for a fresh battle, the order as it was last being written here (its chart with it), if one was kept.
  const [orderChoices, setOrderChoices] = useState<OrderChoices>(
    // A fresh order opens on the briefing's situation (ATP 3-21.10 Fig B-6: paragraph 1 restated from higher's), for the player to restate.
    () =>
      resume?.opord?.choices ??
      (opord && orderPlaces ? loadOrderDraft(scenario.id, orderSide, orderPlaces) : null) ?? { ...defaultChoices(REFERENCE_ORDERS), situation: situationFromBriefing(briefings[orderSide]) },
  );
  /** Which scout a click on an observation point places, kept to the scouts the order sends. */
  const [placingRaw, setPlacing] = useState(1);
  /** Planning in two tabs, each the whole screen (decision 134): the order's words, and its chart. */
  const [planTab, setPlanTab] = useState<"order" | "chart">("order");
  const [chartSelected, setChartSelected] = useState<string | null>(null);
  /** The battle chart: the order form's own, so both tabs name the same measures. */
  const chart: readonly ChartMeasure[] = orderChoices.chart ?? [];
  const setChart = (next: ChartMeasure[]) => setOrderChoices((c) => ({ ...c, chart: next }));
  /** The charts to go back to (undo): the planning screen's, so both tabs' edits are taken back, and a tab left is not a history lost. */
  const [chartHistory, setChartHistory] = useState<ChartMeasure[][]>([]);
  const listRenaming = useRef<string | null>(null);
  /** An edit from the order tab's list: one step to take back, a name typed being one step and not one a letter. */
  const editChartFromList = (next: ChartMeasure[], renamingId?: string) => {
    if (!renamingId || listRenaming.current !== renamingId) setChartHistory((h) => [...h.slice(-(CHART_HISTORY - 1)), [...chart]]);
    listRenaming.current = renamingId ?? null;
    setChart(next);
  };
  // The order being written is kept as it changes, until it is given (decision 134: a drawn chart is work).
  // Not on opening: a battle only looked at must not overwrite the draft of another.
  // Written once the player pauses, not on every move of a drag; what is still waiting is written on leaving.
  const draftTouched = useRef(false);
  const draftWaiting = useRef<OrderChoices | null>(null);
  const writeDraft = () => {
    const waiting = draftWaiting.current;
    draftWaiting.current = null;
    // Not once the order is given: the battle's own save carries it from there.
    if (waiting && !ordered.current) storeOrderDraft(scenario.id, waiting);
  };
  useEffect(() => {
    if (!draftTouched.current) {
      draftTouched.current = true;
      return;
    }
    if (!(opord && orderPlaces && !ordered.current && stage === "planning")) return;
    draftWaiting.current = orderChoices;
    const t = setTimeout(writeDraft, DRAFT_PAUSE_MS);
    return () => clearTimeout(t);
  }, [orderChoices]);
  useEffect(() => writeDraft, []);
  const placing = orderPlaces ? Math.min(placingRaw, Math.max(1, scoutCount(orderChoices, orderPlaces.platoons.length))) : 1;
  const writtenOrder = orderOf(orderChoices, scenario.id, orderSide, game.timeLimit);
  // An objective drawn on the chart is where the company is sent (decision 134, step 2): the plan's places — the
  // observation points, the flanks, the fire plan — are made round its centre, as the company given the order makes them.
  // Worked out once the player pauses, not on every move of a drag; never once the order is given (the forces have moved).
  const drawnObjective = opord ? orderObjective(writtenOrder) : undefined;
  const drawnKey = drawnObjective ? `${drawnObjective.x.toFixed(1)},${drawnObjective.y.toFixed(1)}` : "";
  /** The objective `orderPlaces` was last worked out for: "" for the tasking's own. */
  const placesFor = useRef("");
  const placesNow = () => {
    if (!opord || !orderPlaces || ordered.current || placesFor.current === drawnKey) return orderPlaces;
    placesFor.current = drawnKey;
    const next = orderGround(game, orderSide, scn, scn.reserves ?? [], drawnObjective);
    setOrderPlaces(next);
    return next;
  };
  useEffect(() => {
    if (placesFor.current === drawnKey) return;
    const t = setTimeout(placesNow, DRAFT_PAUSE_MS);
    return () => clearTimeout(t);
  }, [drawnKey]);
  const orderProblems = opord && orderPlaces ? validateOrder(writtenOrder, orderPlaces.platoons, orderPlaces.forces, orderPlaces.weapons).map((p) => orderProblemHe(p, (id) => game.units.find((u) => u.id === id)?.name)) : [];
  // ---- The defence's order (the author, 2026-12-24) ----
  // The draft kept while it was written (decision 134, step 4), as the attack's is: a battle resumed carries its own.
  const [defenceChoices, setDefenceChoices] = useState<DefenceChoices>(
    () => resume?.opordDefence?.choices ?? (defenceMode ? loadDefenceDraft(scenario.id, defenceSide, defencePlatoons(game, defenceSide)) : null) ?? defaultDefenceChoices(situationFromBriefing(briefings[defenceSide])),
  );
  /**
   * The defending side's platoons, and where its brief says the attack comes from (the author, 2026-12-25): the
   * direction only, never where the enemy stands, so neither the order's check nor the chart tells the player that.
   */
  const defenceGround = useMemo(
    () =>
      defenceMode
        ? {
            platoons: defencePlatoons(game, defenceSide),
            approach: scenario.approach ? briefedApproach(scenario.approach, scn.mapWidth, scn.mapHeight) : { x: scn.mapWidth / 2, y: scn.mapHeight / 2 },
          }
        : null,
    [],
  );
  const defenceOrder = defenceMode ? defenceOrderOf(defenceChoices, scenario.id, defenceSide) : null;
  const defenceProblems =
    defenceOrder && defenceGround && !defending.current ? defencePlanningProblems(defenceOrder, defenceGround.platoons).map((p) => orderProblemHe(p, (id) => game.units.find((u) => u.id === id)?.name)) : [];
  // Kept as it changes, until it is given, the way the attack's draft is: not on opening, once the player pauses, and
  // what is still waiting on leaving.
  const defenceDraftTouched = useRef(false);
  const defenceDraftWaiting = useRef<DefenceChoices | null>(null);
  const writeDefenceDraft = () => {
    const waiting = defenceDraftWaiting.current;
    defenceDraftWaiting.current = null;
    if (waiting && !defending.current) storeDefenceDraft(scenario.id, waiting);
  };
  useEffect(() => {
    if (!defenceDraftTouched.current) {
      defenceDraftTouched.current = true;
      return;
    }
    if (!(defenceMode && !defending.current && stage === "planning")) return;
    defenceDraftWaiting.current = defenceChoices;
    const t = setTimeout(writeDefenceDraft, DRAFT_PAUSE_MS);
    return () => clearTimeout(t);
  }, [defenceChoices]);
  useEffect(() => writeDefenceDraft, []);
  /**
   * The portals each side knew when last looked (decision 137): any it has
   * come to know since — seen coming up, fired from, mapped as a tunnel was
   * cleared — is told to that side alone, whatever found it. Taken afresh
   * with a new game, so what a side knew at the start is not news.
   */
  const portalsSeen = useRef<{ game: Game; known: Record<Side, Set<string>> } | null>(null);
  useEffect(() => {
    if (game.tunnels.length === 0) return;
    const now = (side: Side) => new Set(game.portalsKnownTo(side).map((p) => portalKey(p.tunnelId, p.portalId)));
    if (portalsSeen.current?.game !== game) {
      portalsSeen.current = { game, known: { RED: now("RED"), BLUE: now("BLUE") } };
      return;
    }
    for (const side of SIDES) {
      const known = portalsSeen.current.known[side];
      for (const p of game.portalsKnownTo(side)) {
        const key = portalKey(p.tunnelId, p.portalId);
        if (known.has(key)) continue;
        known.add(key);
        pushLog(`נודע על ${p.bunker ? "בונקר קבור" : "פיר מנהרה"} של האויב ב${squareHe(p.at)}`, "info", onlyFor(side));
      }
    }
  });
  const defenceChart = defenceChoices.chart;
  const setDefenceChart = (next: ChartMeasure[]) => setDefenceChoices((c) => ({ ...c, chart: next }));
  const [autoplay, setAutoplay] = useState(false);
  /**
   * The boundary being redrawn (decision 134, step 3): the chart screen with
   * that one line on it, in answer to `platoon`'s request or unasked. Play
   * waits until the line is given or the redraw is let go.
   */
  const [redrawing, setRedrawing] = useState<{ platoon?: string; wanted?: Point; chart: ChartMeasure[]; history: ChartMeasure[][]; selected: string | null } | null>(null);
  const [autoplaySpeed, setAutoplaySpeed] = useState(1);
  /** How many of the order's intent notes the log has told. */
  const notesTold = useRef(resume?.opord?.notesTold ?? 0);

  /** Whether anything has been planned — until it has, leaving loses nothing. */
  const [planned, setPlanned] = useState(resume?.ui.planned ?? false);
  /** How mortar and artillery rounds are fuzed (rules decision 31). */
  const [fuze, setFuze] = useState<Fuze>("impact");
  /** Adjust fire, or fire for effect at once (rules decision 39). */
  const [method, setMethod] = useState<FireMethod>("adjust");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gait, setGait] = useState<Gait>("normal");
  const [weapon, setWeapon] = useState<SmallArm>("smallArms");
  const [tube, setTube] = useState<Tube>("mortar");
  const [mission, setMission] = useState<Mission>("he");
  const [smokeSource, setSmokeSource] = useState<SmokeSource>("mortar");
  const [combatAction, setCombatAction] = useState<CombatAction>("fire");
  const [orderTask, setOrderTask] = useState<OrderTask>("advance");
  const [orderTargetId, setOrderTargetId] = useState<string | null>(null);
  const [orderWeapon, setOrderWeapon] = useState<SmallArm>("smallArms");
  /** Range at which a force holding its fire may open up; null = any range. */
  const [engagementRange, setEngagementRange] = useState<number | null>(null);
  const [grenades, setGrenades] = useState(1);
  /** On the research figures an assault's grenades are counted a man (rules decision 46). */
  const perManGrenades = game.lethality === "research";
  /**
   * While on, a click on the map points the selected force's sector of
   * observation instead of ordering it somewhere — the two are both "click a
   * place on the map", so the player has to say which one they mean.
   */
  const [aimingSector, setAimingSector] = useState(false);
  const [sectorWidth, setSectorWidth] = useState<number>(OBSERVATION_SECTOR.defaultWidth);
  const [winner, setWinner] = useState<Side | null>(null);
  /** A loaded recording being reviewed; the game is left untouched behind it. */
  const [debrief, setDebrief] = useState<GameRecording | null>(null);
  /**
   * Leaving drops the battle, so once anything has been done in it the first
   * click only asks. An in-page second click rather than `window.confirm`: a
   * native dialog blocks the browser scripts that drive this page.
   *
   * Disarmed on blur *and* whenever play moves on: Safari never focuses a
   * clicked button, so blur alone would leave it armed for the rest of the
   * battle, one stray click from losing it.
   */
  const [leaveArmed, setLeaveArmed] = useState(false);

  // One fire mission and one smoke screen per side per turn (see README rules
  // decision 8) — keyed `SIDE-he` / `SIDE-smoke` to the turn it was spent on.
  const missionsUsed = useRef<Record<string, number>>({ ...resume?.ui.missionsUsed });
  /** The battle has ended; set with the gameover stage, read before React has re-rendered. */
  const over = useRef(false);
  /**
   * Forces already announced as out of the fight. Every round of a fire
   * mission that lands on a squad already down still reports it down, and so
   * would the next volley: the news is said once.
   */
  const toldDown = useRef(new Set<string>(resume?.ui.toldDown));
  const missionSpent = (side: Side, kind: Mission) =>
    missionsUsed.current[`${side}-${kind}`] === game.turn;

  /**
   * Write a line of the live log **and say who may read it** (rules decision
   * 17). The audience is required: both players read this one list across a
   * handoff, so a line without one would be a line the enemy reads by default
   * — which is exactly the hole this closes.
   */
  function pushLog(text: string, kind: LogEntry["kind"], audience: Audience) {
    const { readers, side } = disclose(audience);
    // Read now, not in the updater: React runs that at the next render, and an order's battle plays a whole turn before it.
    const turn = game.turn;
    setLog((l) => [
      ...l,
      { id: ++logIdRef.current, turn, text, kind, readers, ...(side ? { side } : {}) },
    ]);
  }

  /** The umpire's bookkeeping: the turn, the phase, the result of the battle. */
  const TABLE: Audience = { to: "table" };
  /** Taken behind one side's own lines — orders, postures, what it picked up. */
  const onlyFor = (side: Side): Audience => ({ to: "side", side });
  /** An exchange both sides were in, in words both are entitled to. */
  const sharedBy = (by: Side): Audience => ({ to: "both", by });

  /**
   * One line per reader, worded as each is entitled to read it (rules decisions
   * 13 and 17): the owner of a force that took losses counts them, anybody
   * watching gets a report, and a side that was not watching gets `null` and no
   * line at all. Only one of the copies can ever reach a given screen.
   */
  function pushPerSide(kind: LogEntry["kind"], by: Side, text: (reader: Side) => string | null) {
    for (const reader of SIDES) {
      const line = text(reader);
      if (line != null) pushLog(line, kind, { to: "side", side: reader, by });
    }
  }

  /**
   * Whether `reader` is entitled to know what became of `unit`: its own force
   * always, an enemy's only while it is holding a contact on it. The live
   * counterpart of the debrief's lens (rules decision 13).
   *
   * **A stale mark is not a sighting.** `game.knows` says a contact record
   * exists, not that anybody is looking now — and decision 13 is explicit that
   * a stale contact carries the state it was last seen in, "a squad neutralised
   * after it dropped out of sight still reads as a live mark until somebody
   * looks again". So the enemy branch asks for a report from *this* turn, the
   * same `seenNow` test `sideView` draws the map with. Without it a side would
   * read `נראה מנוטרל` in the log off a three-turn-old mark that its own map
   * still draws alive — two halves of one rule measured off different geometry,
   * which is the trap this repo keeps paying for.
   *
   * Without the knowledge model the ledger is never written, so `knows` would
   * answer "no" forever and a side would be told nothing about a force it can
   * see drawn on its own map. `sideView` has the same fallback for the same
   * reason: the flat spotting radius stands in for the ledger.
   */
  const mayKnowOf = (reader: Side, unit: Unit) => {
    if (unit.side === reader) return true;
    if (!game.trackIntel) return computeRevealed(game, reader).has(unit.id);
    const contact = game.contactFor(reader, unit.id);
    return contact != null && contact.lastSeenTurn >= game.turn;
  };

  // What the side's commander may call at all (rules decision 37): a platoon
  // has no mortars or artillery, and only a grenade's smoke.
  // A side on missions has the tubes it was allotted (decision 34); one that
  // is not is offered the document's two, as before decision 93.
  const callableTubes = (side: Side) => {
    const allotted = game.fireSupport[side]?.map((a) => a.weapon);
    return TUBES.filter((t) => game.mayCall(side, t) && (allotted ? allotted.includes(t) : t === "mortar" || t === "artillery"));
  };
  // Tube smoke as tube HE: from what the side was allotted (decision 93: the
  // 60 and 120 mm lay none — not modelled).
  const callableSmoke = (side: Side) => {
    const allotted = game.fireSupport[side]?.map((a) => a.weapon);
    // A grenade's smoke only where the side has someone to deliver it (decision 97).
    const has = (k: "infantry" | "command") => game.units.some((u) => u.side === side && u.kind === k && !u.neutralized);
    const grenadier = game.units.some(
      (u) => u.side === side && u.kind === "infantry" && !u.neutralized && (u.soldiers ?? []).filter((s) => !s.neutralized).length >= RIFLE_GRENADIERS.menPerLauncher,
    );
    return (["grenade", "rifleGrenade", "mortar", "artillery"] as SmokeSource[]).filter((s) =>
      s === "grenade"
        ? has("infantry") || has("command")
        : s === "rifleGrenade"
          ? grenadier
          : game.mayCall(side, s) && (!allotted || allotted.includes(s)),
    );
  };

  const currentActivation =
    stage === "activation" && actIndex < activations.length ? activations[actIndex] : null;
  const planningSide: Side | null = stage === "planning" ? players[planningIndex]! : null;
  // Against the computer the screen is always the player's: the computer's
  // activations are played out at once and never shown.
  const viewingSide: Side = human ?? planningSide ?? currentActivation?.side ?? activations[0]?.side ?? "BLUE";
  const tubes = callableTubes(viewingSide);
  const smokes = callableSmoke(viewingSide);
  // The choice held over from the other side's screen, or the first it may call.
  const activeTube: Tube | undefined = tubes.includes(tube) ? tube : tubes[0];
  const activeSmoke: SmokeSource = smokes.includes(smokeSource) ? smokeSource : smokes[0]!;
  const activeMission: Mission = activeTube ? mission : "smoke";
  // A side with nothing to call has no targets to register (rules decision 37).
  const activePlanTool: PlanTool = planTool === "target" && tubes.length === 0 ? "post" : planTool;
  const enginePhase: ActivationPhase | "other" = currentActivation?.phase ?? "other";

  // Everything the player sees comes from here: their own forces, plus the
  // enemy they have actually detected, each drawn where it was last seen.
  const { units: visibleUnits, staleIds, spreads } = sideView(game, viewingSide);
  const selected = visibleUnits.find((u) => u.id === selectedId) ?? null;
  const selectedOwn = selected && selected.side === viewingSide ? selected : null;

  // The viewing side's command group is the C2 reference for its subordinates.
  // A force too far from it may not be given new orders — and without orders it
  // cannot manoeuvre (it may still fire; see handleFireAt).
  const commandGroup = game.commandGroupFor(viewingSide) ?? null;
  const awaitingOrders = new Set(
    enginePhase === "movement"
      ? game.units.filter((u) => u.side === viewingSide && !game.canManoeuvre(u.id)).map((u) => u.id)
      : [],
  );
  const selectedCanManoeuvre = selectedOwn ? !awaitingOrders.has(selectedOwn.id) : false;

  const nameOf = (id: string) => game.units.find((u) => u.id === id)?.name ?? id;
  // `lossesOf` lived here: it worded losses from whoever happened to be at the
  // screen and then wrote that line for the whole table, which is how a RED
  // casualty count reached BLUE. A line both sides read is now worded once per
  // reader instead (`pushPerSide`) — rules decision 17.
  /** Enemies this side can currently see — the only ones an order may name. */
  const visibleEnemies = visibleUnits.filter((u) => u.side !== viewingSide && !u.neutralized);
  const selectedOrder = selectedOwn ? game.standingOrderFor(selectedOwn.id) : undefined;

  /** The engage task the order controls are currently set to, if any. */
  function orderedEngagement(): StandingOrder["engage"] | undefined {
    if (orderTask === "advance" || orderTask === "withdraw" || !orderTargetId) return undefined;
    const target = visibleEnemies.find((u) => u.id === orderTargetId);
    // Only a vehicle has a choice to make (decision 25).
    const weapon = selectedOwn?.kind === "vehicle" ? orderWeapon : "smallArms";
    return target ? { targetId: target.id, weapon } : undefined;
  }

  /** The task part of an order, as the panel currently reads. */
  function orderedTask(): Pick<StandingOrder, "engage" | "holdFire" | "withdraw"> {
    // Falling back is the whole task: no target, no fire (rules decision 19).
    if (orderTask === "withdraw") return { withdraw: true };
    if (orderTask !== "holdFire") return { engage: orderedEngagement() };
    // A held force opens up on the nearest enemy inside its line unless the
    // order names one — so the target list is offered here too.
    return {
      holdFire: true,
      ...(engagementRange != null ? { engagementRange } : {}),
      ...(orderedEngagement() ? { engage: orderedEngagement() } : {}),
    };
  }

  /** A scouting force walks, so the range ring must show the walk. */
  const scoutingSelected = selectedOwn?.scouting ?? false;
  /** Fit men in the selected force, for the fire-team split (decision 89). */
  const splitFrom = (selectedOwn?.soldiers ?? []).filter((m) => !m.neutralized).length;
  /**
   * Whether the split is a real choice.
   *
   * Infantry, in the movement phase, with enough men that both halves are
   * a force rather than a man alone — and **not a fire team already**. A
   * squad divides into two fire teams; a fire team is the bottom of the
   * manoeuvre structure and does not divide again. The engine would allow
   * it, and the result would be two forces of two, each finished by its
   * first casualty: an option that can only ever cost, which is no choice
   * at all.
   */
  const canSplit =
    !!selectedOwn &&
    selectedOwn.kind === "infantry" &&
    selectedOwn.echelon !== "team" &&
    enginePhase === "movement" &&
    splitFrom >= 4;
  // A scout walks; so does an ammunition bearer while it carries any of its load (decision 127): the engine's own gait.
  // An ammunition bearer with any of its load on its back walks (decision 127).
  const walksLoaded = !scoutingSelected && !!selectedOwn && game.gaitFor(selectedOwn, "run") === "normal";
  const effectiveGait: Gait = selectedOwn ? (game.gaitFor(selectedOwn, scoutingSelected ? "normal" : gait) as Gait) : scoutingSelected ? "normal" : gait;
  // The engine's own budget: under fire, a rush at its slowest man's pace, tired men (decisions 69, 71, 82).
  const moveCap =
    selectedOwn && enginePhase === "movement" && selectedCanManoeuvre ? game.moveBudget(selectedOwn.id, effectiveGait) : null;

  const orderInfo: OrderInfo | null =
    selectedOwn && selectedOwn.kind !== "command" && commandGroup
      ? {
          distance: distance(selectedOwn.position, commandGroup.position),
          interval: orderInterval(
            selectedOwn.echelon,
            distance(selectedOwn.position, commandGroup.position),
          ),
          underOrders: game.isUnderOrders(selectedOwn.id),
          canManoeuvre: game.canManoeuvre(selectedOwn.id),
          nextOrderTurn: game.nextOrderTurn(selectedOwn.id),
        }
      : null;

  // ---- actions ----

  function handleContinue() {
    setLeaveArmed(false);
    // The advance in its own statement: `ordered.current?.heard(game.advanceToPhase(…))` skips it with no order.
    const aiming = game.advanceToPhase("targeting");
    ordered.current?.heard(aiming.resolved);
    setStage("activation");
    enterActivation(activations, 0);
    force();
  }

  /**
   * A weapon's mission still in hand for the viewing side — adjusting, or
   * waiting to see its last round land. A section or a battery fires one
   * mission at a time, so the next call waits for it (the harness's rule too).
   */
  const missionInHand = (tube: Tube) =>
    game.fireMissions.find((m) => m.side === viewingSide && m.weapon === tube && m.status === "adjusting");

  /**
   * Mark an aim point: a call for fire (rules decision 34) — adjusted onto the
   * mark and then fired for effect by the engine, turn by turn — or a smoke
   * screen.
   */
  function handleTargetAt(x: number, y: number) {
    if (stage === "planning") {
      if (anyOrder) return;
      handlePlanAt(x, y);
      return;
    }
    if (enginePhase !== "targeting") return;
    const mission = activeMission;
    const smokeSource = activeSmoke;
    // One fire mission and one smoke screen a side a turn (rules decision 8's
    // UI limit), on top of one mission in hand a weapon.
    if (missionSpent(viewingSide, mission)) {
      pushLog(mission === "smoke" ? "כבר הונח מסך עשן בתור זה" : "כבר נקראה משימת אש בתור זה", "info", onlyFor(viewingSide));
      return;
    }
    try {
      if (mission === "smoke") {
        // Smoke from the tubes is a fire mission (rules decision 56).
        if (smokeSource !== "grenade" && smokeSource !== "rifleGrenade" && game.fireMissionsLeft(viewingSide, smokeSource) === 0) {
          pushLog(`לא נותרו משימות ${tubeHe[smokeSource]}`, "info", onlyFor(viewingSide));
          return;
        }
        const order = game.deploySmoke(smokeSource, viewingSide, { x, y });
        const what = `מסך עשן (${smokeSourceHe[smokeSource]}, רדיוס ${order.radius}מ')`;
        pushLog(
          order.screen
            ? `${what} הונח — ${order.durationTurns} תורות`
            : `${what} סומן — יגיע בתור ${order.arrivesOnTurn}`,
          "fire",
          // A screen the enemy can see is on the map; that *this* side laid it,
          // from what, and when the next one arrives, is its own fire plan.
          onlyFor(viewingSide),
        );
        missionsUsed.current[`${viewingSide}-smoke`] = game.turn;
      } else {
        const tube = activeTube!;
        if (missionInHand(tube)) {
          pushLog(`משימת ${tubeHe[tube]} עדיין בביצוע — חדל אש כדי לפנות אותה`, "info", onlyFor(viewingSide));
          return;
        }
        if (game.fireMissionsLeft(viewingSide, tube) === 0) {
          pushLog(`לא נותרו משימות ${tubeHe[tube]}`, "info", onlyFor(viewingSide));
          return;
        }
        // Asked before the call: once it lands, the guns are on the mark anyway.
        const onMark = game.isOnTheMark(viewingSide, tube, { x, y });
        // Danger close is the caller's risk to take (rules decision 63, S4):
        // said, not refused. Only its own forces are measured.
        const nearestOwn = Math.min(
          ...game.units
            .filter((u) => u.side === viewingSide && u.kind !== "command" && !u.neutralized)
            .map((u) => Math.hypot(u.position.x - x, u.position.y - y)),
        );
        const dangerClose = nearestOwn <= DANGER_CLOSE_M ? ` · סכנה קרובה: כוחותינו במרחק ${Math.round(nearestOwn)} מ'` : "";
        const m = game.callForFire(viewingSide, tube, { x, y }, {
          ...(fuze === "impact" ? {} : { fuze }),
          ...(method === "effect" ? { method } : {}),
        });
        pushLog(
          (m.status !== "done"
            ? `בקשת אש — ${tubeHe[tube]}: פגז תיקון, ואחריו ${m.roundsForEffect} פגזים לאפקט`
            : method === "effect" && !onMark
              ? `בקשת אש — ${tubeHe[tube]}: אש לאפקט מייד (${m.roundsForEffect} פגזים)`
              : onMark
              ? `בקשת אש — ${tubeHe[tube]}: על מטרה רשומה, אש לאפקט (${m.roundsForEffect} פגזים)`
              : // Nobody of the side can see the aim point to adjust (decision 33).
                `בקשת אש — ${tubeHe[tube]}: אין תצפית על המטרה, אש לאפקט ללא תיקון (${m.roundsForEffect} פגזים)`) +
            dangerClose,
          "fire",
          onlyFor(viewingSide),
        );
        missionsUsed.current[`${viewingSide}-he`] = game.turn;
      }
    } catch (err) {
      pushLog(planningRefusalHe((err as Error).message), "info", onlyFor(viewingSide));
    }
    force();
  }

  /** Check fire (rules decision 34): the side's missions in hand stop, and what has not landed is not fired. */
  function handleCheckFire() {
    game.checkFire(viewingSide);
    pushLog("חדל אש — המשימות שבביצוע נעצרו", "fire", onlyFor(viewingSide));
    force();
  }

  // ---- mission planning (rules decision 38) ----

  /** A click on the map while planning: a registered target, or the selected force's alternate position. */
  function handlePlanAt(x: number, y: number) {
    const side = viewingSide;
    try {
      if (activePlanTool === "target") {
        const tube = activeTube;
        if (!tube) return;
        game.registerTarget(side, tube, { x, y });
        pushLog(`מטרה רשומה ל${tubeHe[tube]} ב${squareHe({ x, y })}`, "info", onlyFor(side));
      } else if (activePlanTool === "alternate") {
        if (!selectedOwn) {
          pushLog("בחר כוח, ואז לחץ על המפה במקום העמדה החלופית", "info", onlyFor(side));
          return;
        }
        game.prepareAlternatePosition(selectedOwn.id, { x, y });
        pushLog(`${selectedOwn.name}: הוכנה עמדה חלופית ב${squareHe({ x, y })}`, "info", onlyFor(side));
      } else if (activePlanTool === "cache") {
        // A click on one of its own caches takes it back; anywhere else puts one out (decision 127).
        const mine = game.cachesOf(side).find((c) => Math.hypot(c.position.x - x, c.position.y - y) <= 15);
        if (mine) {
          game.removeCache(mine.id);
          pushLog("מטמון התחמושת בוטל", "info", onlyFor(side));
        } else {
          game.placeCache(side, { x, y });
          pushLog(`מטמון תחמושת הוצב ב${squareHe({ x, y })}`, "info", onlyFor(side));
        }
      } else {
        return;
      }
      setPlanned(true);
    } catch (err) {
      pushLog(planningRefusalHe((err as Error).message), "info", onlyFor(side));
    }
    force();
  }

  function handleObservationPost() {
    if (!selectedOwn) return;
    try {
      game.designateObservationPost(selectedOwn.id);
      setPlanned(true);
      pushLog(`${selectedOwn.name} הוצב כתצפית`, "info", onlyFor(viewingSide));
    } catch (err) {
      pushLog(planningRefusalHe((err as Error).message), "info", onlyFor(viewingSide));
    }
    force();
  }

  /** Name the selected squad its platoon's breach element, or take it back (decision 125). */
  function handleBreachElement() {
    if (!selectedOwn) return;
    const on = !selectedOwn.breachElement;
    try {
      game.designateBreachElement(selectedOwn.id, on);
      setPlanned(true);
      pushLog(on ? `${selectedOwn.name} נקבע ככיתת הפריצה` : `${selectedOwn.name} אינו עוד כיתת הפריצה`, "info", onlyFor(viewingSide));
    } catch (err) {
      pushLog(planningRefusalHe((err as Error).message), "info", onlyFor(viewingSide));
    }
    force();
  }

  /** Name the selected squad its side's ammunition bearers, or take it back (decision 127). */
  function handleAmmoBearers() {
    if (!selectedOwn) return;
    const on = !selectedOwn.ammoBearer;
    try {
      game.designateAmmoBearers(selectedOwn.id, on);
      setPlanned(true);
      pushLog(on ? `${selectedOwn.name} נקבע ככיתת התחמושת` : `${selectedOwn.name} אינו עוד כיתת התחמושת`, "info", onlyFor(viewingSide));
    } catch (err) {
      pushLog(planningRefusalHe((err as Error).message), "info", onlyFor(viewingSide));
    }
    force();
  }

  /** What ammunition did as the turn closed (decision 127): each line to the side it is about. */
  function logAmmunition(reports: AmmunitionReport[]) {
    const name = (id: string) => game.units.find((u) => u.id === id)?.name ?? id;
    for (const report of reports) {
      const line = ammunitionHe(report, name);
      if (!line) continue;
      // A cache found is the finder's news: the side that lost it is not told.
      const side = report.kind === "cacheTaken" ? game.units.find((u) => u.id === report.by)?.side : report.kind === "cacheEmpty" || report.kind === "cacheLost" ? report.side : game.units.find((u) => u.id === report.unitId)?.side;
      if (side) pushLog(line, "info", onlyFor(side));
    }
  }

  /**
   * OPORD mode: the order given. The company is built from it — its fire
   * plan registered, its planning questions answered by the order — and the
   * battle begins. An order that does not play is refused before it touches
   * the game, and the form already says why.
   */
  function handleIssueOrder() {
    if (!opord || ordered.current) return;
    // The form's places as the company is about to make them, if a drawn objective was moved a moment ago.
    placesNow();
    try {
      ordered.current = new OrderedAttacker(game, orderSide, writtenOrder, scn, scenario.brief, scn.reserves ?? []);
    } catch (e) {
      if (!(e instanceof OrderRefused)) throw e;
      for (const p of e.problems) pushLog(`הפקודה נדחתה: ${orderProblemHe(p, (id) => game.units.find((u) => u.id === id)?.name)}`, "info", onlyFor(orderSide));
      force();
      return;
    }
    setPlanned(true);
    // Given: the battle's own save carries it from here.
    draftWaiting.current = null;
    clearOrderDraft();
    pushLog("הפקודה הוצאה — הפלוגה פועלת לפיה", "info", onlyFor(orderSide));
    logIntentNotes();
    handleEndPlanning();
  }

  /**
   * The defence's order given (the author, 2026-12-24): the player's company
   * is set in its battle positions and plans its fires by it, and only then
   * is the computer's attack briefed and planned, on the defence as it stands.
   */
  function handleIssueDefence() {
    if (!defenceMode || defending.current || !defenceOrder || !defenceGround || !initRef.current) return;
    const problems = defencePlanningProblems(defenceOrder, defenceGround.platoons);
    if (problems.length) {
      for (const p of problems) pushLog(`הפקודה נדחתה: ${orderProblemHe(p, (id) => game.units.find((u) => u.id === id)?.name)}`, "info", onlyFor(defenceSide));
      force();
      return;
    }
    const measures = defenceMeasures(defenceOrder);
    // Drawn knowing only the direction: a position with no ground clear of the enemy is found out now, once, and told.
    const noRoom = battlePositionsWithoutRoom(game, defenceSide, measures.battlePositions, { width: scn.mapWidth, height: scn.mapHeight });
    const company = new ComputerDefender(game, defenceSide, { ...scn, ...(scenario.approach ? { approach: defenceGround.approach } : {}) }, REFERENCE_DRILL, measures);
    company.plan(game);
    defending.current = company;
    const attacker = new ComputerAttacker(game, attackSide, briefedObjective(game, attackSide, defenceSide, undefined, scn.reserves ?? []), scn);
    attacker.plan(game);
    initRef.current.ai = attacker;
    setPlanned(true);
    // Given: the battle's own save carries it from here.
    defenceDraftWaiting.current = null;
    clearDefenceDraft();
    pushLog("הפקודה הוצאה — הפלוגה ערוכה לפיה", "info", onlyFor(defenceSide));
    for (const key of noRoom) pushLog(battlePositionNoRoomHe(key, DEPLOY_CLEAR_OF_ENEMY_M), "info", onlyFor(defenceSide));
    handleEndPlanning();
  }

  /** What the order's company did where the order did not say, told to its side as it happens. */
  function logIntentNotes() {
    const notes = ordered.current?.notes ?? [];
    for (; notesTold.current < notes.length; notesTold.current++) pushLog(intentNoteHe(notes[notesTold.current]!, nameOf), "info", onlyFor(orderSide));
  }

  // A platoon asks to have the boundary redrawn (decision 132): play stops until the commander answers.
  const request = opord && stage === "initiative" ? ordered.current?.pendingRequest(game) : undefined;
  useEffect(() => {
    if ((request || redrawing) && autoplay) setAutoplay(false);
  }, [request, redrawing, autoplay]);

  function answerRequest(grant: boolean) {
    const o = ordered.current;
    if (!o || !request) return;
    const a = o.answer(game, request.platoon, grant);
    if (a) pushLog(boundaryAnswerHe(a), "info", onlyFor(o.side));
    force();
  }

  /** The commander's word at a phase line, between turns (decision 134, step 4; the author, 2026-12-23): the halt there is released. */
  function releaseLine(line: number) {
    const o = ordered.current;
    if (!o) return;
    const e = o.releaseLine(game, line);
    if (e) pushLog(phaseLineEventHe(e), "info", onlyFor(o.side));
    force();
  }

  /**
   * The chart screen opened on the boundary (decision 134, step 3; the
   * author, 2026-12-09): answering the request waiting, the line where the
   * game would grant it; unasked, the line where it runs now.
   */
  function openRedraw(platoon?: string) {
    const o = ordered.current;
    const s = o?.suggestedRedraw(game, platoon);
    if (!o || !s) return;
    const line: ChartMeasure = { id: "m1", kind: "boundary", name: kindHe("boundary"), points: s.line, left: s.left, right: s.right };
    const wanted = platoon !== undefined && request?.platoon === platoon ? request.wanted : undefined;
    setRedrawing({ ...(platoon !== undefined ? { platoon } : {}), ...(wanted ? { wanted } : {}), chart: [line], history: [], selected: line.id });
  }

  /** The line redrawn put in force: the request it answers granted, or the commander's own redraw logged. */
  function finishRedraw() {
    const o = ordered.current;
    const m = redrawing?.chart.find((c) => c.kind === "boundary");
    // A line a metre long or more: the screen offers no other, and the drill takes no other.
    if (!o || !redrawing || !m || !soundPoints("line", m.points)) return;
    const a = o.redraw(game, { line: m.points, left: m.left ?? [], right: m.right ?? [] }, redrawing.platoon);
    pushLog(a ? boundaryAnswerHe(a) : BOUNDARY_REDRAWN_HE, "info", onlyFor(o.side));
    setRedrawing(null);
    force();
  }

  // Auto-play (OPORD mode): the next turn after a pause, until paused or the battle ends.
  useEffect(() => {
    if (!anyOrder || !autoplay || stage !== "initiative" || request || redrawing) return;
    const t = setTimeout(() => handleContinue(), AUTOPLAY_DELAYS[autoplaySpeed] ?? 1500);
    return () => clearTimeout(t);
    // `handleContinue` is this render's; `tick` is the game's change.
  }, [anyOrder, autoplay, stage, tick, autoplaySpeed]);

  /** This side has planned: hand over to the next, or begin the first turn. */
  function handleEndPlanning() {
    setLeaveArmed(false);
    setSelectedId(null);
    const next = planningIndex + 1;
    if (next < players.length) {
      setPlanningIndex(next);
      // The tool is the side's own choice, not a setting left on the table.
      setPlanTool("target");
      setTube("mortar");
      setHandoffTo(players[next]!);
      force();
      return;
    }
    const { initiativeOrder, arrived } = game.beginTurn();
    logArrivals(arrived);
    setActivations(buildActivations(initiativeOrder));
    setActIndex(0);
    setHandoffTo(null);
    setStage("initiative");
    pushLog(`תור ${game.turn} — יוזמה: ${initiativeOrder.join(" → ")}`, "info", TABLE);
    force();
  }


  /**
   * Report what a side's forces in position have just picked up — first sight
   * only. Standing observation re-finds the same force every turn, so only the
   * first report is news, and without it a contact would appear on the map with
   * nothing in the log to explain it.
   */
  const reported = useRef(new Set<string>(resume?.ui.reported));
  function logNewContacts(observed: Observation[]) {
    for (const { observerId, targetId } of observed) {
      const observer = game.units.find((u) => u.id === observerId);
      if (!observer) continue;
      const key = `${observer.side}:${targetId}`;
      if (reported.current.has(key)) continue;
      reported.current.add(key);
      // That it has been spotted, and by whom, is the one thing a force does
      // not learn (rules decision 17).
      pushLog(`${observer.name} איתר את ${nameOf(targetId)}`, "info", onlyFor(observer.side));
    }
  }

  /**
   * A reinforcement come onto the map (decision 122): its own side is told,
   * by name; the other side learns of it by seeing it, as of any force.
   */
  function logArrivals(arrived: readonly { side: Side; unitIds: string[] }[] | undefined) {
    for (const a of arrived ?? []) {
      const names = a.unitIds.map((id) => game.units.find((u) => u.id === id)?.name ?? id);
      pushLog(reinforcementHe(names), "info", onlyFor(a.side));
    }
  }

  /**
   * Report what became of each force's charge-laying work as the turn closed
   * (rules decision 16) — the charge that went in, or the work that was lost.
   *
   * **And where**, now that the log is filtered (rules decision 17). Decision
   * 16 left the position off this line because every entry was readable from
   * both sides of the table; the line is written for the laying side alone, so
   * it says what the debrief has always been allowed to say.
   */
  function logChargeWork(reports: ChargeWorkReport[]) {
    for (const report of reports) {
      const unit = game.units.find((u) => u.id === report.unitId);
      if (!unit) continue;
      pushLog(chargeWorkHe(report, unit.name), report.mine || report.placed ? "info" : "fire", onlyFor(unit.side));
    }
  }

  /**
   * Log indirect fire and smoke that arrived while stepping between phases.
   *
   * A screen on the map and a round coming down are plain to the whole table.
   * **How far the round fell from its aim point is not** — that measures the
   * shell against the gunner's own aim, so only the side that called the
   * mission is told it (rules decision 17). Who it caught follows the same rule
   * as any other loss: its owner counts, a watcher gets a report, and a side
   * with no eyes on the force is told nothing about it at all.
   */
  function logCoveringFire(shots: CoveringFireResult[]) {
    for (const shot of shots) {
      if (!shot.result.fired) continue;
      const coverer = game.units.find((u) => u.id === shot.coveringId);
      const target = game.units.find((u) => u.id === shot.targetId);
      if (!coverer || !target) continue;
      // Both forces in it are entitled to a line — the one that fired counts
      // its own effect, the one that walked into it knows it was shot at — and
      // a third side gets nothing (rules decisions 13, 17 and 18). An ambush
      // springing is the loudest thing on the map; what it achieved is still
      // only the firer's to count.
      pushPerSide("fire", coverer.side, (reader) => {
        // Who may *see* the shot is the coverer's business; how exactly the
        // losses are counted is the **target's** owner's, because they are his
        // men (rules decision 13). Keying both off the firer told a side its
        // own casualties were "observed" rather than counted.
        const sawTheFirer = reader === coverer.side || mayKnowOf(reader, coverer);
        if (!sawTheFirer) {
          return reader === target.side ? `${nameOf(shot.targetId)} נתקל באש חיפוי!` : null;
        }
        return coveringFireHe(shot, nameOf, reader === target.side);
      });
      logStrays(coverer, shot.result.friendly, coverer.side);
    }
  }

  /** The fights inside buildings as the turn closed (rules decision 96): each side its own losses counted. */
  function logInterior(reports: InteriorReport[]) {
    for (const report of reports) {
      pushPerSide("casualty", report.attackerSide, (reader) => interiorReportHe(report, nameOf, reader));
      keepInside(report);
    }
  }

  // ---- the fight inside, as its tabs show it (urban design, step 5) ----

  /** Each building's last minute, as the fight reported it: what its tab plays. */
  const insideReports = useRef(new Map<string, InteriorReport>());
  /**
   * The portal each tunnel's fight went down by (decision 137), kept while it
   * is fought, so a tab still names it after the fight ends and the engine has
   * let it go. Both sides in it know that portal: the attacker went down it,
   * and it is the defender's own.
   */
  const tunnelWays = useRef(new Map<string, Point>());
  /** What each side knew of each house's rooms before the minute kept, and after it (`knownRooms`). */
  const insideKnown = useRef(new Map<string, { before: Set<string>; after: Set<string> }>());
  /** The ended fights whose tab a side has closed (`closedKey`): each side's own. */
  const [closedInside, setClosedInside] = useState<ReadonlySet<string>>(new Set());
  /** The battle map, or the building whose fight is on screen. */
  const [insideOn, setInsideOn] = useState<string | null>(null);
  /** The plan a fight inside is fought on: a house's, or a tunnel's (decision 137, by `tunnel:<id>`). */
  function fightPlan(place: string) {
    const building = game.terrain.objects.find((o) => o.id === place);
    if (building) return game.interior.plan(game, building);
    const tunnel = game.tunnels.find((t) => tunnelPlace(t.id) === place);
    if (tunnel) return game.interior.tunnelPlan(game, tunnel);
    const trench = game.trenches.find((t) => trenchPlace(t.id) === place); // decision 137, question 14 (c)
    return trench ? game.interior.trenchPlan(game, trench) : undefined;
  }

  function keepInside(report: InteriorReport) {
    // A morale report mid-turn carries no minute: the one before it stays to be watched.
    const before = insideReports.current.get(report.buildingId);
    const kept = report.frames || !before?.frames ? report : { ...report, frames: before.frames };
    insideReports.current.set(report.buildingId, kept);
    const live = game.interior.engagements.find((e) => e.buildingId === report.buildingId);
    // The portal, or a trench's way in, kept from the report too: a fight below or in a trench can end in the turn it began (decision 137).
    const way = live?.way ?? report.portalAt ?? report.entryAt;
    if (way && (report.buildingId.startsWith("tunnel:") || report.buildingId.startsWith("trench:"))) tunnelWays.current.set(report.buildingId, { ...way });
    // A new fight in a house: its tab opens again for a side that closed the last one there.
    if (report.began) setClosedInside((c) => new Set([...c].filter((k) => !SIDES.some((side) => k === closedKey(side, report.buildingId)))));
    if (!report.frames) return;
    const plan = fightPlan(report.buildingId);
    if (!plan) return;
    for (const side of SIDES) {
      const key = `${side}:${report.buildingId}`;
      const was = insideKnown.current.get(key)?.after ?? new Set<string>();
      insideKnown.current.set(key, { before: was, after: knownRooms(plan, report.frames, side, report.attackerSide, was) });
    }
  }

  /**
   * What morale did as the turn closed (rules decision 19). A force's own side
   * reads all of it — who broke, who stood up, who was rallied. The enemy
   * reads only what it watched: a rout or a surrender the engine says it saw
   * (`seenBy`, the same answer the debrief reads) — never how many of its
   * men broke, and nothing of a force it had not found.
   */
  function logMorale(reports: MoraleReport[]) {
    for (const report of reports) {
      const unit = game.units.find((u) => u.id === report.unitId);
      if (!unit) continue;
      pushPerSide("casualty", unit.side, (reader) =>
        reader === unit.side
          ? moraleReportHe(report, nameOf, true)
          : report.seenBy?.includes(reader)
            ? moraleReportHe(report, nameOf, false)
            : null,
      );
    }
  }

  function logImpacts(resolved: IndirectFireResult[], smokeArrived: SmokeScreen[]) {
    for (const s of smokeArrived) {
      pushLog(`מסך עשן ירד — רדיוס ${s.radius}מ', ${s.turnsRemaining} תורות`, "fire", TABLE);
    }
    for (const r of resolved) {
      const off = Math.round(distance(r.aim, r.dispersion.impact));
      const weapon = tubeHe[r.weapon as Tube] ?? r.weapon;
      // Through the roof, and what was left of the building: plain to both sides.
      const after = `${criticalHe(r.critical ? 1 : 0, "roof")}${structureHe(r.structure)}`;
      const fell = `${weapon}: נחיתה${after}`;
      if (r.side) {
        pushPerSide("fire", r.side, (reader) =>
          reader !== r.side
            ? fell
            : off > 0
              ? `${weapon}: נחיתה בסטייה של ${off}מ' מהמטרה${after}`
              : `${weapon}: פגיעה מדויקת במטרה${after}`,
        );
      } else {
        pushLog(fell, "fire", TABLE);
      }
      for (const hit of r.blast.targets) {
        if (!hit.caught) continue;
        const victim = game.units.find((u) => u.id === hit.unitId);
        if (!victim) continue;
        logLosses(victim, hit.newCasualties, hit.damage, hit.neutralized, r.side, `נפגע מ${weapon}`);
      }
      logCrushed(r.structure, r.side);
    }
    if (resolved.length) checkVictory();
  }

  /** The men a building killed when it came down on them (2026-10-03), to whoever may know. */
  function logCrushed(strike: { crushed?: { unitId: string; casualties: number }[] } | undefined, by: Side | undefined) {
    for (const c of strike?.crushed ?? []) {
      const victim = game.units.find((u) => u.id === c.unitId);
      if (victim) logLosses(victim, c.casualties, 0, victim.neutralized, by, "נקבר בהריסות");
    }
  }

  /**
   * What a force caught, worded for each side that is entitled to hear it
   * (rules decisions 13 and 17): its owner reads the exact damage and count, a
   * side watching it reads a report, and a side with no contact on it reads
   * nothing. `by` is whose colour the line flies — the side that caused it,
   * where there is one.
   */
  function logLosses(
    victim: Unit,
    casualties: number,
    damage: number,
    neutralized: boolean,
    by: Side | undefined,
    what: string,
  ) {
    pushPerSide("casualty", by ?? victim.side, (reader) => {
      if (!mayKnowOf(reader, victim)) return null;
      return victim.side === reader
        ? `${victim.name} ${what}: ${damage} נק"פ, ${casualties} נפגעים`
        : `${victim.name} ${what} — ${casualtyReport(casualties, false)}`;
    });
    if (neutralized) logNeutralized(victim, by ?? victim.side);
  }

  const smokeInFlight = game.pendingSmoke.filter((m) => m.side === viewingSide);
  // A side knows its own charges; the enemy's only once they have been spotted.
  const knownMines = game.mines.filter((m) => m.side === viewingSide || m.detected);

  function handleSelect(id: string) {
    const u = game.units.find((x) => x.id === id);
    if (u && u.side === viewingSide) {
      setSelectedId(id);
      // A half-laid sector belongs to the force it was being laid for.
      setAimingSector(false);
    }
  }

  function handleMoveTo(x: number, y: number) {
    if (!selectedOwn || enginePhase !== "movement") return;
    // Same click, two meanings: while the player is laying a sector it points
    // the force's attention rather than sending it anywhere.
    if (aimingSector) {
      aimSectorAt(selectedOwn, x, y);
      return;
    }
    // The חפ"ק is the player's own command post: he moves it himself. Everyone
    // else is given an order, which the engine then carries out — this turn and
    // every turn after, until it is replaced (rules decision 6).
    if (selectedOwn.kind === "command") {
      moveCommandGroup(selectedOwn, x, y);
      return;
    }
    issueOrder(selectedOwn, { gait: effectiveGait, destination: { x, y }, ...orderedTask() });
  }

  /**
   * Tell the selected force which way to look (גזרת תצפית): better inside the
   * arc, worse outside it, so it is an allocation of attention rather than a
   * bonus (rules decision 14). The bearing is taken from the force to the point
   * clicked, and is absolute — displacing does not re-aim it.
   */
  function aimSectorAt(unit: Unit, x: number, y: number) {
    game.watchTowards(unit.id, { x, y }, sectorWidth);
    const sector = game.getUnit(unit.id).observationSector!;
    pushLog(`${unit.name} — גזרת תצפית: ${describeSector(sector)}`, "info", onlyFor(viewingSide));
    setAimingSector(false);
    force();
  }

  /** Release the force to watch all round: no better anywhere, no worse. */
  function handleClearSector() {
    if (!selectedOwn || enginePhase !== "movement") return;
    game.setObservationSector(selectedOwn.id, null);
    pushLog(`${selectedOwn.name} — תצפית מעגלית`, "info", onlyFor(viewingSide));
    setAimingSector(false);
    force();
  }

  /**
   * Set the selected force to work on its camouflage, or stop. It builds up
   * while the force stays put and is thrown away the moment it moves, so this
   * is a posture rather than an action (rules decision 12).
   */
  function handleCamouflage() {
    if (!selectedOwn || enginePhase !== "movement") return;
    const on = !selectedOwn.camouflaging;
    game.setCamouflage(selectedOwn.id, on);
    pushLog(
      on
        ? `${selectedOwn.name} מסווה את עמדתו`
        : `${selectedOwn.name} הפסיק הסוואה — ההסוואה שנצברה אבדה`,
      "info",
      onlyFor(viewingSide),
    );
    force();
  }

  /**
   * **Split the selected force into two fire teams** (rules decision 89,
   * the author: "a commander should be able to build fire teams out of his
   * forces, including on the fly — then it becomes a force just as any
   * other").
   *
   * Half the men, the second half, leave and become a force of their own
   * where they stand. That is the doctrinal shape — a NATO squad is two
   * fire teams — and which half is a leader's choice no drill
   * standardises, so it is taken in order and stays the same every time.
   *
   * The engine holds the rules and this does not restate them: it refuses
   * a split in the middle of a firefight, a force that is not infantry,
   * and one that cannot spare the men, and the new team inherits whether
   * its parent has already moved or fired so splitting never buys a turn.
   * What the button adds is only that it cannot be *reached* outside the
   * movement phase, which is where a player reorganises.
   */
  function handleSplit() {
    if (!selectedOwn || enginePhase !== "movement") return;
    const men = (selectedOwn.soldiers ?? []).filter((m) => !m.neutralized);
    const going = men.slice(Math.ceil(men.length / 2)).map((m) => m.id);
    try {
      const team = game.detachTeam(selectedOwn.id, going, { name: `${selectedOwn.name} — חוליה ב'` });
      pushLog(`${selectedOwn.name} התפצל: ${team.name} — ${going.length} לוחמים`, "info", onlyFor(viewingSide));
      setSelectedId(team.id);
      force();
    } catch (err) {
      pushLog(`${selectedOwn.name}: ${(err as Error).message}`, "info", onlyFor(viewingSide));
    }
  }

  /**
   * Send the selected force out scouting, or call it in (סיור): it looks harder
   * and walks while it does (rules decision 12).
   */
  function handleScouting() {
    if (!selectedOwn || enginePhase !== "movement") return;
    const on = !selectedOwn.scouting;
    game.setScouting(selectedOwn.id, on);
    pushLog(
      on
        ? `${selectedOwn.name} יוצא לסיור — תנועה בהליכה בלבד`
        : `${selectedOwn.name} חוזר מסיור`,
      "info",
      onlyFor(viewingSide),
    );
    force();
  }

  /**
   * Set the selected force to laying a charge where it stands, or call the
   * work off (rules decision 16). It takes {@link CHARGE_LAYING.turnsToLay}
   * turns of standing still and staying out of the fight, and only a force
   * trained for it may start.
   */
  function handleLayCharge(type: "antiPersonnel" | "antiTank") {
    if (!selectedOwn || enginePhase !== "movement") return;
    // The same button calls the work off when it is already laying that kind;
    // the other button switches, which starts the count again from nothing.
    const stopping = selectedOwn.layingCharge?.type === type;
    const switching = selectedOwn.layingCharge && !stopping;
    try {
      game.layCharge(selectedOwn.id, stopping ? null : type);
    } catch (e) {
      pushLog(`${selectedOwn.name} — ${reasonHe((e as Error).message)}`, "info", onlyFor(viewingSide));
      return;
    }
    pushLog(
      stopping
        ? `${selectedOwn.name} הפסיק להניח מטען — העבודה אבדה`
        : switching
          ? `${selectedOwn.name} מחליף ל${chargeHe(type)} — העבודה שנצברה אבדה, ${CHARGE_LAYING.turnsToLay} תורות מחדש`
          : `${selectedOwn.name} מתחיל להניח ${chargeHe(type)} — ${CHARGE_LAYING.turnsToLay} תורות`,
      "info",
      onlyFor(viewingSide),
    );
    force();
  }

  /**
   * Set the selected force to placing a breaching charge against a face of a
   * house within the assault's reach, or call it off (decision 124). The same
   * two turns as any charge; it is blown as the force's side goes in.
   */
  function handleLayBreach(buildingId: string, facing: (typeof FACINGS)[number]) {
    if (!selectedOwn || enginePhase !== "movement") return;
    const work = selectedOwn.layingCharge;
    const stopping = work?.type === "breach" && work.breach?.buildingId === buildingId && work.breach.facing === facing;
    try {
      game.layCharge(selectedOwn.id, stopping ? null : "breach", stopping ? undefined : { buildingId, facing });
    } catch (e) {
      pushLog(`${selectedOwn.name} — ${reasonHe((e as Error).message)}`, "info", onlyFor(viewingSide));
      return;
    }
    pushLog(
      stopping
        ? `${selectedOwn.name} הפסיק להציב מטען פריצה — המטען חזר לכיתה, אלא אם העבודה כבר אבדה בתור זה`
        : `${selectedOwn.name} מתחיל להציב מטען פריצה בקיר ${facingHe[facing]} — ${CHARGE_LAYING.turnsToLay} תורות`,
      "info",
      onlyFor(viewingSide),
    );
    force();
  }

  /**
   * The portals the selected force could seal or go down (decision 137): the
   * ones its side knows, not sealed, within the assault's last bound, the
   * nearest first. None for a force below, or not on foot.
   */
  const portalsInReach =
    selectedOwn && selectedOwn.kind === "infantry" && !selectedOwn.below
      ? game
          .portalsKnownTo(viewingSide)
          .filter((p) => !p.sealed && distance(p.at, selectedOwn.position) <= ASSAULT_RANGE_M)
          .sort((a, b) => distance(a.at, selectedOwn.position) - distance(b.at, selectedOwn.position))
      : [];

  /** Where the selected force could go under the map (decision 137, question 5): none outside the movement phase. */
  const belowChoices = selectedOwn && enginePhase === "movement" ? game.belowDestinations(selectedOwn.id) : [];
  const belowBound = selectedOwn ? game.belowOrderOf(selectedOwn.id) : undefined;

  /** Order the selected force under the map to a portal, or stop it (decision 137, question 5). */
  function handleMoveBelow(ref: PortalRef) {
    if (!selectedOwn || enginePhase !== "movement") return;
    const stopping = belowBound?.tunnelId === ref.tunnelId && belowBound.portalId === ref.portalId;
    const below = !!selectedOwn.below;
    try {
      game.moveBelow(selectedOwn.id, stopping ? null : ref);
    } catch (e) {
      pushLog(`${selectedOwn.name} — ${reasonHe((e as Error).message)}`, "info", onlyFor(viewingSide));
      return;
    }
    const p = game.portal(ref);
    const where = p ? ` ב${squareHe(p.portal.at)}` : "";
    pushLog(
      stopping
        ? below ? `${selectedOwn.name} ייעצר מתחת לקרקע — הפקודה תגיע אליו בתור הבא` : `${selectedOwn.name} — התנועה במנהרה בוטלה`
        : below ? `${selectedOwn.name} — הפקודה תגיע אליו מתחת לקרקע בתור הבא: אל הפיר${where}` : `${selectedOwn.name} יורד למנהרה עם סגירת התור — ייצא בפיר${where}`,
      "info",
      onlyFor(viewingSide),
    );
  }

  /** What movement under the map did as the turn closed (decision 137), told to the force's side; a force seen coming up, to the enemy too. */
  function logBelow(reports: readonly BelowMoveReport[]) {
    for (const r of reports) {
      const unit = game.units.find((u) => u.id === r.unitId);
      if (!unit) continue;
      pushLog(belowMoveHe(r, unit.name), r.kind === "met" || r.kind === "shutIn" ? "fire" : "info", onlyFor(unit.side));
      if (r.seenBy) {
        portalsSeen.current?.known[r.seenBy].add(portalKey(r.tunnelId, r.portalId!));
        pushLog(belowSeenHe(r), "fire", onlyFor(r.seenBy));
      }
    }
  }

  /** Seal a portal in reach, or call the work off (decision 137, question 7). */
  function handleSeal(ref: PortalRef) {
    if (!selectedOwn || enginePhase !== "movement") return;
    const work = selectedOwn.layingCharge;
    const stopping = work?.type === "seal" && work.portal?.tunnelId === ref.tunnelId && work.portal.portalId === ref.portalId;
    try {
      game.layCharge(selectedOwn.id, stopping ? null : "seal", undefined, stopping ? undefined : ref);
    } catch (e) {
      pushLog(`${selectedOwn.name} — ${reasonHe((e as Error).message)}`, "info", onlyFor(viewingSide));
      return;
    }
    pushLog(
      stopping
        ? `${selectedOwn.name} הפסיק לאטום את הפיר — העבודה אבדה`
        : `${selectedOwn.name} מתחיל לאטום את הפיר — ${turnsOfWork("seal")} תורות`,
      "info",
      onlyFor(viewingSide),
    );
    force();
  }

  /** Go down an enemy portal in reach to clear its tunnel (decision 137, question 6). */
  function handleClearTunnel(ref: PortalRef) {
    if (!selectedOwn || enginePhase !== "combat") return;
    try {
      game.clearTunnel(selectedOwn.id, ref);
    } catch (e) {
      pushLog(`${selectedOwn.name} — ${reasonHe((e as Error).message)}`, "info", onlyFor(viewingSide));
      return;
    }
    pushLog(`${selectedOwn.name} יורד במנהרה לטהר אותה — עם סגירת התור`, "info", onlyFor(viewingSide));
    force();
  }

  /**
   * The houses the selected force could breach from where it stands (decision
   * 124), each with its faces in reach still free and the breaches its side
   * knows of in its walls — one a wall (the author, 2026-11-17): every
   * house in reach, not only the nearest, so a squad in the cover of one house
   * can still pick the enemy's next door. Named by direction and distance (to
   * its nearest wall in reach), a
   * house the side knows an enemy in first, then the nearest. None while the
   * force fights inside: no one is out at a wall.
   */
  const breachable = (() => {
    type House = { buildingId: string; faces: (typeof FACINGS)[number][]; near: number; label: string; enemyIn: boolean; breaches: ReturnType<typeof game.interior.breachesIn> };
    if (!selectedOwn || (selectedOwn.breachingCharges === undefined && selectedOwn.layingCharge?.type !== "breach")) return [] as House[];
    if (game.interior.inFight(selectedOwn.id)) return [] as House[];
    const houses: House[] = [];
    for (const o of game.terrain.objects) {
      // A bunker is gone into by its exit (decision 137): no breach to offer.
      if (o.kind !== "building" || o.bunker || o.footprint.shape !== "polygon" || pointInPolygon(selectedOwn.position, o.footprint.points)) continue;
      const pts = o.footprint.points;
      const faces: (typeof FACINGS)[number][] = [];
      let near = Infinity;
      for (const facing of FACINGS) {
        const wall = game.interior.breachPoint(game, o, facing);
        const d = wall ? distance(selectedOwn.position, wall) : Infinity;
        if (d <= ASSAULT_RANGE_M) { faces.push(facing); near = Math.min(near, d); }
      }
      if (!faces.length) continue;
      const centre = { x: pts.reduce((t, p) => t + p.x, 0) / pts.length, y: pts.reduce((t, p) => t + p.y, 0) / pts.length };
      const enemyIn = visibleEnemies.some((u) => pointInPolygon(u.position, pts));
      const label = `המבנה ${Math.round(near)} מ' ${compassHe(bearingDegrees(selectedOwn.position, centre))}ה${enemyIn ? " — אויב מזוהה בתוכו" : ""}`;
      // As the side knows them: its own charges and the holes; an enemy's charge not yet blown is his secret.
      const breaches = game.interior.breachesIn(game, o, selectedOwn.side);
      houses.push({ buildingId: o.id, faces: faces.filter((f) => !breaches.some((b) => b.facing === f)), near, label, enemyIn, breaches });
    }
    return houses.sort((a, b) => Number(b.enemyIn) - Number(a.enemyIn) || a.near - b.near);
  })();

  /**
   * Put the selected force into חיפוי, or stand it down (rules decision 18).
   * It spends the turn's action, so standing down does not hand it back — the
   * button only stops the force watching.
   */
  function handleCovering() {
    if (!selectedOwn || enginePhase !== "combat") return;
    const on = !selectedOwn.covering;
    try {
      // A vehicle covers with its coaxial gun, infantry with small arms (decision 25).
      game.setCovering(selectedOwn.id, on, selectedOwn.kind === "vehicle" ? "sustainedMg" : "smallArms");
    } catch (e) {
      pushLog(`${selectedOwn.name} — ${reasonHe((e as Error).message)}`, "info", onlyFor(viewingSide));
      return;
    }
    pushLog(
      on
        ? `${selectedOwn.name} בחיפוי — יענה לתנועה, לאש או להסתערות`
        : `${selectedOwn.name} ירד מחיפוי — הפעולה לתור זה כבר נוצלה`,
      "info",
      onlyFor(viewingSide),
    );
    force();
  }

  /** Order the force to stay where it is — and, if a task is set, to fight from there. */
  function handleHoldOrder() {
    if (!selectedOwn || enginePhase !== "movement" || selectedOwn.kind === "command") return;
    // A withdrawal is to somewhere: held in place it would be a force that
    // never fires and is never tested, which is not an order anyone gives.
    if (orderTask === "withdraw") return;
    issueOrder(selectedOwn, { gait: effectiveGait, ...orderedTask() });
  }

  /**
   * Hand a force its orders and let the engine start on them. An order replaces
   * the one before it whole — objective *and* task — so what the panel shows is
   * exactly what the force is now working to.
   */
  function issueOrder(unit: Unit, order: Omit<StandingOrder, "issuedTurn">) {
    // A force below ground moves only under the map (decision 137, question 5): its orders are the tunnel panel's.
    if (unit.below) {
      pushLog(`${unit.name} מתחת לקרקע — ${game.interior.inFight(unit.id) ? "נלחם במנהרה" : "תנועתו רק במנהרה, אל אחד הפירים"}`, "info", onlyFor(viewingSide));
      return;
    }
    if (awaitingOrders.has(unit.id)) {
      const next = game.nextOrderTurn(unit.id);
      pushLog(
        `${unit.name} מחוץ למחזור הפקודות — ממשיך בפקודה הקודמת` +
          (next != null ? ` (פקודה חדשה: תור ${next})` : ""),
        "info",
        onlyFor(viewingSide),
      );
      return;
    }
    // The order it already has: said so, not given again and logged as new (the UX pass, 2026-12-25).
    if (sameStandingOrder(game.standingOrderFor(unit.id), order)) {
      pushLog(
        `${unit.name} — הפקודה כבר בתוקף${unit.movedThisTurn > 0 ? `; כבר נע ${Math.round(unit.movedThisTurn)}מ' בתור זה` : ""}`,
        "info",
        onlyFor(viewingSide),
      );
      return;
    }
    const next = game.nextOrderTurn(unit.id);
    if (!game.setStandingOrder(unit.id, order)) {
      // A force that broke is the engine's until it is rallied (rules decision 19).
      pushLog(
        `${unit.name} — ${reasonHe(unit.surrendered ? "surrendered" : unit.routing ? "routing" : "out of the order cycle")}`,
        "info",
        onlyFor(viewingSide),
      );
      force();
      return;
    }
    // An order is not something the enemy can watch being given.
    pushLog(`${unit.name} — פקודה: ${describeStandingOrder(order, nameOf)}`, "move", onlyFor(viewingSide));
    if (next != null && next > game.turn + 1) {
      pushLog(`${unit.name} — פקודה חדשה רק בתור ${next}`, "info", onlyFor(viewingSide));
    }
    runStandingOrders();
    force();
  }

  /** The enemy's portals a bound found (decision 137, question 4), told to the finder's side alone. */
  function logFoundPortals(name: string, side: Side, found: readonly PortalRef[] | undefined) {
    for (const ref of found ?? []) {
      const p = game.portal(ref);
      portalsSeen.current?.known[side].add(portalKey(ref.tunnelId, ref.portalId)); // told here, by name
      pushLog(`${name} גילה פיר מנהרה${p ? ` ב${squareHe(p.portal.at)}` : ""}`, "info", onlyFor(side));
    }
  }

  /** The one force the player still drives by hand. */
  function moveCommandGroup(unit: Unit, x: number, y: number) {
    try {
      const { detection: det, coveringFire, foundPortals } = game.moveUnit(unit.id, { x, y }, gait);
      logCoveringFire(coveringFire);
      logFoundPortals(unit.name, viewingSide, foundPortals);
      pushLog(`${unit.name} נע (${gait === "run" ? "ריצה" : "רגיל"})`, "move", onlyFor(viewingSide));
      if (det.spottedUnitIds.length) {
        pushLog(`גילוי: ${det.spottedUnitIds.map(nameOf).join(", ")}`, "info", onlyFor(viewingSide));
      }
    } catch (err) {
      // The engine's refusals are keys where they can be worded (a pinned or
      // routing command group); anything else is its own sentence.
      pushLog(reasonHe((err as Error).message), "info", onlyFor(viewingSide));
    }
    force();
  }

  /** Let the engine carry out this side's orders for the current phase. */
  function runStandingOrders() {
    runStandingOrdersFor(viewingSide);
  }

  function runStandingOrdersFor(side: Side) {
    logExecutions(side, game.executeStandingOrders(side));
    checkVictory();
  }

  /** Word a side's executed standing orders into the log, each line to whoever may read it. */
  function logExecutions(side: Side, executions: StandingOrderExecution[]) {
    for (const done of executions) {
      const unit = game.units.find((u) => u.id === done.unitId);
      const name = unit?.name ?? done.unitId;
      if (done.moved) {
        // The bound, what it picked up and what it walked onto are this side's
        // own business; the enemy reads a move it was watching off the map,
        // where the mark is properly stale (rules decision 17).
        // The bound only: `describeExecution` reports an engagement ahead of a
        // move, so asking it here would print the shot under the move branch
        // and again below if the engine ever sets both in one execution.
        const bound = describeBound(done, nameOf);
        if (bound) pushLog(bound, "move", onlyFor(side));
        const { detection, mineDetonations, coveringFire } = done.moved.result;
        logCoveringFire(coveringFire);
        if (detection.spottedUnitIds.length) {
          pushLog(`גילוי: ${detection.spottedUnitIds.map(nameOf).join(", ")}`, "info", onlyFor(side));
        }
        if (detection.foundMineIds.length) {
          pushLog(`${name} איתר ${detection.foundMineIds.length} מטענים`, "info", onlyFor(side));
        }
        logFoundPortals(name, side, done.moved.result.foundPortals);
        for (const det of mineDetonations) {
          const kind = det.type === "antiTank" ? 'מטען נ"ט' : 'מטען נ"א';
          if (!det.activated) {
            // Nothing happened and nothing was heard: a dud is noticed only by
            // the force that trod on it.
            pushLog(`${name} דרך על ${kind} — לא הופעל`, "info", onlyFor(side));
            continue;
          }
          // Who it went off *under* is news only to a side holding a contact on
          // that force. **That it went off at all reaches the layer if he can
          // see it happen** — ruled by the author 2026-09-16: line of sight,
          // not ownership. A charge is not a telephone; a layer watching the
          // ground he mined sees the explosion, and one who has moved off
          // behind a crest learns nothing until he goes and looks (rules
          // decision 17). Seeing is weaker than having found the force, so he
          // is told his charge fired and not who trod on it.
          if (unit) {
            pushPerSide("casualty", side, (reader) =>
              mayKnowOf(reader, unit)
                ? `${kind} התפוצץ תחת ${name}!`
                : reader === det.side && hasEyesOn(game, reader, unit)
                  ? `${kind} שהונח הופעל`
                  : null,
            );
          }
          for (const hit of det.blast?.targets ?? []) {
            if (!hit.caught) continue;
            const victim = game.units.find((u) => u.id === hit.unitId);
            if (!victim) continue;
            logLosses(victim, hit.newCasualties, hit.damage, hit.neutralized, side, `נפגע מ${kind}`);
          }
        }
      }
      if (done.engaged) {
        const engagement = done.engaged;
        const engaged = game.units.find((u) => u.id === engagement.targetId);
        // Being fired on is always known, and firing puts the firer on the
        // target's map anyway (rules decision 13) — so an engagement under
        // orders crosses, worded as each side is entitled to read it.
        pushPerSide(engagement.newCasualties > 0 ? "casualty" : "fire", side, (reader) =>
          describeExecution(done, nameOf, engaged?.side === reader ? "target" : "firer", reader === side),
        );
        if (engaged) logNeutralized(engaged, side);
        // Its strays are on the execution's own line (describeExecution): only a friend they put down is told apart.
        for (const s of engagement.friendly ?? []) {
          const friend = game.units.find((u) => u.id === s.unitId);
          if (friend) logNeutralized(friend, side);
        }
      }
      if (done.reason && !isRoutineOrderReason(done.reason)) {
        pushLog(`${name}: ${reasonHe(done.reason)}`, "info", onlyFor(side));
      }
    }
  }

  /**
   * A squad's grenadiers at its target, logged once for the volley: the
   * firer is told how many rounds and hits at what chance, the target what
   * landed on it — the same split as a rifle line (rules decision 13).
   */
  function logGrenadiers(squad: Unit, target: Unit) {
    logGrenadierVolleys(squad, target, fireGrenadiers(game, squad, target, SQUAD_GRENADIERS.menPerLauncher), viewingSide);
  }

  function logGrenadierVolleys(squad: Unit, target: Unit, volleys: WithCoveringFire<DirectExplosiveResult>[], by: Side) {
    for (const v of volleys) logCoveringFire(v.coveringFire);
    const fired = volleys.filter((v) => v.fired);
    if (!fired.length) return;
    const rounds = fired.reduce((n, v) => n + (v.rounds ?? 1), 0);
    const hits = fired.reduce((n, v) => n + (v.hits ?? (v.hit ? 1 : 0)), 0);
    const casualties = fired.reduce(
      (n, v) => n + (v.blast?.targets ?? []).filter((t) => t.unitId === target.id).reduce((m, t) => m + t.newCasualties, 0),
      0,
    );
    const who = `${squad.name} יורה על ${target.name}`;
    pushPerSide(casualties > 0 ? "casualty" : "fire", by, (reader) =>
      target.side === reader
        ? `${who}: רימוני רובה — ${hits} פגיעות — ${casualtyReport(casualties, true)}`
        : `${who}: רימוני רובה — ${hits}/${rounds} פגיעות ב-${Math.round(fired[0]!.hitChance * 100)}% — ${casualtyReport(casualties, false)}`,
    );
  }

  function handleFireAt(enemyId: string) {
    if (!selectedOwn || enginePhase !== "combat") return;
    // One action per force per fire phase. (A command group may fire too, but
    // only with its small personnel — i.e. fitSoldiers attack rolls.)
    if (selectedOwn.firedThisTurn) {
      pushLog(`${selectedOwn.name} כבר ביצע פעולה בשלב הירי`, "fire", onlyFor(viewingSide));
      return;
    }
    const target = game.units.find((u) => u.id === enemyId);
    if (!target) return;
    // Tried this turn and refused: answered from what the firer was told then, not offered again (`RefusedShots`).
    const refused =
      combatAction === "fire" ? refusedShots.current.why(game.recordedActions, selectedOwn.id, shotWeapon(selectedOwn), target.id) : undefined;
    if (refused !== undefined) {
      pushLog(`ירי של ${selectedOwn.name} על ${target.name}: ${reasonHe(refused)} (נבדק זה עתה)`, "fire", onlyFor(viewingSide));
      return;
    }

    if (combatAction === "assault") {
      handleAssault(selectedOwn, target);
      return;
    }

    // Kept to say so next time, until anything else happens (`RefusedShots`).
    const before = game.recordedActions;
    const firer = selectedOwn;
    const remember = (at: number, r: { reason?: string; coveringFire: readonly unknown[] }, w: string) =>
      refusedShots.current.record(at, game.recordedActions, r.coveringFire.length === 0, firer.id, w, target.id, r.reason);
    try {
      // Line of sight is left to the engine, which checks the shot against the
      // smoke on the map.
      // A vehicle fires its main gun unless the coaxial one is chosen; infantry
      // fire small arms, the only table that is theirs (decision 25).
      if (selectedOwn.kind === "vehicle" && weapon !== "sustainedMg") {
        const round = game.fireExplosive("tankRound", selectedOwn.id, target.id);
        if (!round.fired) remember(before, round, "tankRound");
        logTankRound(selectedOwn, target, round);
      } else {
        // Cover is the engine's business: it knows what the target is behind,
        // and the player is not entitled to read it off the map.
        const r = game.fire(selectedOwn.id, target.id, {
          weapon: selectedOwn.kind === "vehicle" ? "sustainedMg" : "smallArms",
        });
        if (!r.fired) remember(before, r, selectedOwn.kind === "vehicle" ? "sustainedMg" : "smallArms");
        // Its grenadiers fire with its rifles (rules decision 45), as a
        // simulated squad's do — only inside the rifle grenade's reach.
        if (logFire(selectedOwn, target, r) && selectedOwn.kind === "infantry") logGrenadiers(selectedOwn, target);
      }
      logNeutralized(target, viewingSide);
    } catch (err) {
      pushLog((err as Error).message, "fire", onlyFor(viewingSide));
    }
    checkVictory();
    force();
  }

  /**
   * A shot not taken: the firer's own bookkeeping (decisions 13, 17). While a
   * computer activation plays, it is held and told once for the activation,
   * one line a reason (`refusedShotsHe`), rather than a line a force.
   */
  const heldRefusals = useRef<{ side: Side; name: string; reason?: string }[] | null>(null);
  function tellRefusal(firer: Unit, reason?: string) {
    if (heldRefusals.current) heldRefusals.current.push({ side: firer.side, name: firer.name, ...(reason ? { reason } : {}) });
    else pushLog(`${firer.name}: ${reasonHe(reason)}`, "fire", onlyFor(firer.side));
  }
  /** Tell what was held, and go back to holding for whoever held before (`outer`), or to telling at once. */
  function flushRefusals(outer: typeof heldRefusals.current) {
    const held = heldRefusals.current ?? [];
    heldRefusals.current = outer;
    for (const s of SIDES) for (const line of refusedShotsHe(held.filter((r) => r.side === s))) pushLog(line, "fire", onlyFor(s));
  }

  /** A tank round or an RPG, worded for both sides. */
  function logTankRound(
    firer: Unit,
    target: Unit,
    r: WithCoveringFire<DirectExplosiveResult>,
    weapon: "tankRound" | "rpgVsArmor" = "tankRound",
  ) {
    const by = firer.side;
    const rpg = weapon === "rpgVsArmor";
    // A shot that was never taken is the firer's own bookkeeping; a round
    // going downrange is an exchange both sides are in (decisions 13, 17).
    if (!r.fired) tellRefusal(firer, r.reason);
    else if (!r.hit)
      pushLog(
        `${firer.name} ירה ${rpg ? "RPG" : r.rounds && r.rounds > 1 ? `${r.rounds} פגזים` : "פגז"} — החטאה`,
        "fire",
        sharedBy(by),
      );
    else
      pushLog(
        `${firer.name} פגע ב${target.name} ${rpg ? "ב-RPG" : r.rounds && r.rounds > 1 ? `ב-${r.hits} מתוך ${r.rounds} פגזים` : "בפגז טנק"}${criticalHe(r.criticals, "window")}${structureHe(r.structure)}`,
        "casualty",
        sharedBy(by),
      );
    // Its blast finds whoever stands near the target, as a shell's does
    // (rules decision 75): each force it caught, to whoever may know of it.
    for (const hit of r.blast?.targets ?? []) {
      if (!hit.caught || hit.unitId === target.id) continue;
      const victim = game.units.find((u) => u.id === hit.unitId);
      if (victim) logLosses(victim, hit.newCasualties, hit.damage, hit.neutralized, by, rpg ? "נפגע מ-RPG" : "נפגע מפגז טנק");
    }
    logCrushed(r.structure, by);
  }

  /** Small arms, worded for each reader; true when the shot was taken. */
  function logFire(firer: Unit, target: Unit, r: WithCoveringFire<DirectFireResult>): boolean {
    const by = firer.side;
    logCoveringFire(r.coveringFire);
    if (!r.fired) {
      tellRefusal(firer, r.reason);
      return false;
    }
    // The two readers are told different things, and not just in tone.
    // **How many of its men fired and at what chance is the firer's own
    // business** (rules decision 13) — `shooters` is the force's exact
    // fit strength, so printing it at the target would hand over, every
    // turn, the very state the casualty bands exist to hide. The target
    // is told what landed on its own men instead, which is what
    // `describeExecution` gives it in the debrief.
    const who = `${firer.name} יורה על ${target.name}`;
    pushPerSide(r.newCasualties > 0 ? "casualty" : "fire", by, (reader) =>
      target.side === reader
        ? `${who}: ${r.hits} פגיעות — ${casualtyReport(r.newCasualties, true)}`
        : `${who}: ${r.shooters} יורים ב-${Math.round(r.hitChance * 100)}% — ${casualtyReport(
            r.newCasualties,
            false,
          )}`,
    );
    logStrays(firer, r.friendly, by);
    return true;
  }

  /** What a shot's misses did to the firer's own men (decision 133): its own side's business, told exactly. */
  function logStrays(firer: Unit, strays: readonly FriendlyHit[] | undefined, by: Side) {
    for (const s of strays ?? []) {
      const friend = game.units.find((u) => u.id === s.unitId);
      if (!friend) continue;
      pushLog(friendlyFireHe(firer.name, friend.name, s.hits, s.newCasualties), "casualty", onlyFor(by));
      logNeutralized(friend, by);
    }
  }

  /** A force put out of the fight, to whoever may know of it. */
  function logNeutralized(target: Unit, by: Side) {
    if (!target.neutralized || toldDown.current.has(target.id)) return;
    toldDown.current.add(target.id);
    pushPerSide("casualty", by, (reader) =>
      !mayKnowOf(reader, target) ? null : target.side === reader ? `${target.name} נוטרל!` : `${target.name} נראה מנוטרל`,
    );
  }

  /** Go in on a neighbouring force: assault fire plus however many grenades. */
  function handleAssault(attacker: Unit, target: Unit) {
    try {
      logAssault(attacker, target, grenades, game.assault(attacker.id, target.id, grenades));
    } catch (err) {
      pushLog((err as Error).message, "fire", onlyFor(viewingSide));
    }
    checkVictory();
    force();
  }

  /** An assault, worded for both sides; the attacker's side is the one that went in. */
  function logAssault(attacker: Unit, target: Unit, grenades: number, r: WithCoveringFire<AssaultResult>) {
    const by = attacker.side;
    logCoveringFire(r.coveringFire);
    if (!r.fired) {
      pushLog(`${attacker.name}: ${assaultNotMadeHe(r)}`, "fire", onlyFor(by));
    } else {
      // Same split as direct fire: what the attacker threw is its own
      // ammunition state, what landed is the defender's to count.
      const went = `${attacker.name} הסתער על ${target.name}`;
      pushPerSide(r.defenderCasualties > 0 ? "casualty" : "fire", by, (reader) =>
        target.side === reader
          ? `${went}: ${r.fireHits} פגיעות אש` +
            (r.grenadeHits > 0 ? `, ${r.grenadeHits} פגיעות רימון` : "") +
            `, ${casualtyReport(r.defenderCasualties, true)}`
          : `${went}` +
            (grenades > 0 ? (perManGrenades ? ` עם ${grenades} רימונים ללוחם` : ` עם ${grenades} רימונים`) : "") +
            `, ${casualtyReport(r.defenderCasualties, false)}`,
      );
      // A pinned or suppressed defender's nerve went as the assault came in
      // (rules decision 63, S5). Giving up or running is behaviour, and the
      // assaulting force is on top of it: both sides see it.
      if (r.nerve && r.nerve.outcome !== "held") {
        pushLog(
          r.nerve.outcome === "surrendered"
            ? `${target.name} נכנע כשההסתערות הגיעה אליו`
            : `${target.name} נשבר ונמלט מפני ההסתערות`,
          "fire",
          sharedBy(attacker.side),
        );
      }
      if (r.selfCasualties > 0) {
        // What a force did to itself with its own grenades is its own to know.
        pushLog(
          `${attacker.name} ספג ${r.selfCasualties} נפגעים מרימוני עצמו`,
          "casualty",
          onlyFor(by),
        );
      }
      if (r.defenderNeutralized) logNeutralized(target, by);
    }
  }

  /**
   * Download the battle as a recording — seed plus the action log, which
   * replayGame() reconstructs exactly. The seed-driven engine is what makes
   * this a few hundred bytes rather than a state dump.
   */
  function handleSaveRecording() {
    // Sealed on the way out: the fingerprints let a later load tell whether
    // the rules have moved under the recording since.
    const recording = sealRecording(game.toRecording());
    // OPORD mode: the order as written, and what was done by the intent where it said nothing (decision 126),
    // beside the actions that replay the battle; the debrief shows it (`orderText.ts`, `recordedOrder`).
    // The defence's order, once given, the same way (decision 134, step 4): it asks nothing in the battle, so it is the order alone.
    // With it, the order as the battle map drew it (decision 134): the form's measures and the chart, and the boundary
    // as it ran from each turn it changed, so the debrief's map draws on each step what the player's map drew then.
    const extent = { width: scn.mapWidth, height: scn.mapHeight };
    const attack = ordered.current;
    const file =
      attack
        ? (() => {
            const boundaries = attack.boundaryHistory();
            const map = orderPlaces ? { map: { chart: battleChart(orderPlaces, orderChoices, extent, boundaries[0]), toward: orderPlaces.objective, boundaries } } : {};
            return { ...recording, opord: { order: attack.order, byIntent: attack.notes, boundaryRequests: attack.boundaryAnswers, boundaryRedraws: attack.boundaryRedraws, phaseLines: attack.phaseLineEvents, ...map } };
          })()
        : defending.current && defenceOrder
          ? { ...recording, opord: { order: defenceOrder, map: { chart: defenceChart, toward: defending.current.snapshot().objective, boundaries: [] } } }
          : recording;
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${scn.title} — תור ${game.turn}.json`;
    link.click();
    URL.revokeObjectURL(url);
    pushLog(`הקרב נשמר להקלטה (${recording.actions.length} פעולות)`, "info", TABLE);
  }

  /** Read a saved recording and hand it to the debrief view. */
  async function loadRecording(file: File) {
    try {
      const { recording, divergesAt } = await readRecording(file);
      if (divergesAt != null) pushLog(recordingDriftNote(divergesAt), "info", TABLE);
      setDebrief(recording);
    } catch (err) {
      pushLog(recordingLoadFailed(err), "info", TABLE);
      force();
    }
  }

  /** Ends the battle if a side is out of it or the attack is out of time; true if it ended. */
  function checkVictory(): boolean {
    // Said once: impacts at a phase change, the orders run after them and the
    // computer's own activation can each find the same end.
    if (over.current) return true;
    // A side that broke stopped fighting inside too (decision 102): said now, as the game may end here.
    logInterior(game.takeBrokenInside());
    const beaten = SIDES.filter((side) => sideDefeated(game, side));
    if (beaten.length === 0) {
      // A delay mission done (rules decision 109): the defenders held the attack as long as they were to.
      const held = delayHeld(game);
      if (held) {
        over.current = true;
        setStage("gameover");
        setWinner(held);
        pushLog(`${held} השהה את התקיפה עד תור ${game.delayUntil} — המשימה הושלמה, ניצחון ל${held}`, "info", TABLE);
        return true;
      }
      // The mission's deadline (rules decision 58): the attack that has not
      // won by the end of its last turn has failed.
      const late = outOfTime(game);
      if (!late) return false;
      const win = late === "RED" ? "BLUE" : "RED";
      over.current = true;
      setStage("gameover");
      setWinner(win);
      pushLog(`תם הזמן: ${late} לא השלים את המשימה עד תור ${game.timeLimit} — ניצחון ל${win}`, "info", TABLE);
      return true;
    }
    // A side that broke still has forces on the map; it has stopped fighting,
    // which is a different thing to say (rules decision 19).
    const how = (side: Side) => (game.sideBroken(side) ? "נשבר" : "נוטרל");
    over.current = true;
    setStage("gameover");
    if (beaten.length === SIDES.length) {
      // Both at once — one morale step judges both sides, so it can happen.
      // ⚠️ A draw is ours: the document has no victory conditions (backlog 18).
      setWinner(null);
      pushLog(`שני הצדדים יצאו מהקרב (${SIDES.map((s) => `${s} ${how(s)}`).join(", ")}) — תיקו`, "info", TABLE);
      return true;
    }
    const side = beaten[0]!;
    const win = side === "RED" ? "BLUE" : "RED";
    setWinner(win);
    pushLog(`צד ${side} ${how(side)} — ניצחון ל${win}`, "info", TABLE);
    return true;
  }

  function handleEndActivation() {
    setLeaveArmed(false);
    setSelectedId(null);
    // The task is about the force in front of the player, not a standing panel
    // setting: handing over with "hold fire" still selected would quietly put
    // the next side's forces under it.
    setOrderTask("advance");
    setOrderTargetId(null);
    // How the last side fuzed its rounds is its own choice, not the next's.
    setFuze("impact");
    setMethod("adjust");
    setTube("mortar");
    // …and a sector half-laid belongs to the force that was selected, not to
    // whoever the next side clicks on first.
    setAimingSector(false);
    enterActivation(activations, actIndex + 1);
    force();
  }

  /**
   * Move play on to activation `index` of the turn: into its phase, and to
   * whoever acts in it. The computer's activations are played out on the spot,
   * one after another, until a person's comes up or the turn ends.
   */
  function enterActivation(acts: Activation[], index: number) {
    let next = index;
    for (; next < acts.length; next++) {
      const to = acts[next]!.phase;
      if (game.phase !== to) {
        // Stepping into movement crosses resolvePriorArty, where fire missions
        // marked on an earlier turn come down.
        const { resolved, smokeArrived, observed } = game.advanceToPhase(to);
        ordered.current?.heard(resolved);
        pushLog(`מעבר ל${phaseLabelHe[to]}`, "phase", TABLE);
        logImpacts(resolved, smokeArrived);
        logNewContacts(observed);
        if (over.current) return;
      }
      const cpu = computerFor(acts[next]!.side);
      if (!cpu) break;
      playComputer(cpu, to);
      if (checkVictory()) return;
    }
    if (next < acts.length) {
      setActIndex(next);
      setHandoffTo(acts[next]!.side);
      // The side taking over acts on the orders it already holds before the
      // player touches anything.
      const opening = acts[next]!;
      if (opening.phase === "movement" || opening.phase === "combat") {
        runStandingOrdersFor(opening.side);
      }
      return;
    }
    // End of turn: run upkeep + begin the next turn.
    const closed = game.advanceToPhase("initiative");
    ordered.current?.heard(closed.resolved);
    logIntentNotes();
    logArrivals(closed.arrived);
    logChargeWork(closed.chargeWork);
    logBelow(closed.below);
    logAmmunition(closed.ammunition);
    logInterior(closed.interior);
    logMorale(closed.morale);
    // Morale can end a battle with no shot fired this step: a side breaks.
    // So can the clock (rules decision 58).
    if (checkVictory()) return;
    const order = game.initiativeOrder;
    setActivations(buildActivations(order));
    setActIndex(0);
    setStage("initiative");
    pushLog(`תור ${game.turn} — יוזמה: ${order.join(" → ")}`, "info", TABLE);
  }

  /**
   * The computer's activation, told to the player as the player's own would
   * be told to the computer: what landed on the player's forces and what the
   * player's forces could see — never its plan.
   */
  function playComputer(side: ComputerSide, phase: ActivationPhase) {
    // The drill aims at its side's picture of the enemy — a copy taken before
    // the shot — so whether a force went down is read off the live unit, once,
    // when the computer's phase is over (a rifle volley and its grenadiers are
    // one action, as a player's are).
    const struck = new Set<string>();
    const report: DrillReport = {
      executed: (done) => logExecutions(side.side, done),
      // The defence's order (the author, 2026-12-24): its own side's to know, as the order's other events are.
      fireOpened: (why) => pushLog(FIRE_OPENED_HE[why], "info", onlyFor(side.side)),
      fired: (u, target, r) => {
        logFire(u, target, r);
        struck.add(target.id);
      },
      explosive: (u, target, weapon, r) => {
        logTankRound(u, target, r, weapon);
        struck.add(target.id);
      },
      grenadiers: (u, target, volleys) => {
        logGrenadierVolleys(u, target, volleys, side.side);
        struck.add(target.id);
      },
      // An assault says its own result, from the engine's.
      assaulted: (u, target, grenades, r) => logAssault(u, target, grenades, r),
      // Its own side's to know during the battle (the author, 2026-12-23); a halt that waits for the commander's word stops the
      // auto-play the once, so the word is asked for when it is wanted.
      phaseLine: (e) => {
        pushLog(phaseLineEventHe(e), "info", onlyFor(side.side));
        if (e.what === "halted" && e.until.when === "onOrder") setAutoplay(false);
      },
    };
    // The order's trigger lines its targeting finds crossed (decision 134, step 4): its own side's to know.
    const crossedBefore = side === ordered.current ? ordered.current.triggerLineEvents.length : 0;
    const outerRefusals = heldRefusals.current;
    heldRefusals.current = [];
    try {
      if (phase === "targeting") side.targeting(game);
      else if (phase === "movement") side.movement(game, report);
      else side.combat(game, report);
    } catch (err) {
      // A position the harness never met: the computer loses the rest of this
      // activation rather than leaving the turn half-advanced.
      console.error(err);
      pushLog(`המחשב: ${(err as Error).message}`, "info", onlyFor(side.side));
    } finally {
      flushRefusals(outerRefusals);
    }
    if (side === ordered.current)
      for (const e of ordered.current.triggerLineEvents.slice(crossedBefore)) pushLog(triggerLineEventHe(e, LIFTED_CLEAR_M), "info", onlyFor(side.side));
    for (const id of struck) logNeutralized(game.getUnit(id), side.side);
    // What the order's company did by the intent in this activation, told before the battle can end on it.
    if (side === ordered.current) logIntentNotes();
  }

  // ---- the fight inside, on screen ----

  /** The reader's tabs: the fights its forces are in, and those just ended until closed. */
  const insideTabsNow: InsideTab[] = game.closedTerrain ? insideTabs(game.interior.engagements, insideReports.current, viewingSide, closedInside) : [];
  const insideTab = insideTabsNow.find((t) => t.buildingId === insideOn);
  // The screen passes to the other side: it opens on the map, not on a fight of the side before.
  useEffect(() => setInsideOn(null), [viewingSide]);

  function insideTabLabel(t: InsideTab): string {
    // A tunnel's fight (decision 137): named for its portal the attack went down.
    const tunnel = game.tunnels.find((x) => tunnelPlace(x.id) === t.buildingId);
    if (tunnel) {
      const live = game.interior.engagements.find((e) => e.buildingId === t.buildingId)?.way, kept = tunnelWays.current.get(t.buildingId);
      const way = live ?? kept;
      const byBunker = !!way && tunnel.portals.some((p) => p.bunker && Math.abs(p.at.x - way.x) + Math.abs(p.at.y - way.y) < 1);
      return tunnelTabLabel(t, live, kept, byBunker);
    }
    // A trench's (decision 137, question 14 (c)): named for where the assault went in.
    if (t.buildingId.startsWith("trench:")) {
      return trenchTabLabel(t, game.interior.engagements.find((e) => e.buildingId === t.buildingId)?.way, tunnelWays.current.get(t.buildingId));
    }
    const building = game.terrain.objects.find((o) => o.id === t.buildingId);
    const pts = building?.footprint.shape === "polygon" ? building.footprint.points : [];
    const centre = pts.length ? { x: pts.reduce((n, p) => n + p.x, 0) / pts.length, y: pts.reduce((n, p) => n + p.y, 0) / pts.length } : undefined;
    const noun = building?.bunker ? "בונקר" : "בית"; // decision 137, question 13 (a)
    const where = centre ? `${noun} ב${squareHe(centre)}` : noun;
    const rooms = t.report ? ` · ${t.report.roomsCleared}/${t.report.rooms}` : "";
    return `${where}${rooms}${t.ended ? " · הסתיים" : ""}`;
  }

  /** A man inside, named for the tooltip: his force and number if he is the reader's, else only the enemy. */
  function insideManName(soldierId: string): string {
    const of = soldierForces(game.units).get(soldierId);
    if (!of) return "";
    return of.unit.side === viewingSide ? `${of.unit.name}, לוחם ${of.index + 1}` : "לוחם אויב";
  }

  function handleInsidePlan(unitId: string, plan: InteriorPlan) {
    try {
      game.setInteriorPlan(unitId, plan);
      pushLog(`${nameOf(unitId)}: תכנית הקרב בתוך מבנה עודכנה`, "info", onlyFor(viewingSide));
    } catch (err) {
      pushLog(reasonHe((err as Error).message), "info", onlyFor(viewingSide));
    }
    force();
  }

  function insideScreen(t: InsideTab) {
    // A tunnel's fight is drawn on its own plan (decision 137; its tab of its own, zoom and pan, is step 7).
    const plan = fightPlan(t.buildingId);
    if (!plan) return null;
    const engagement = game.interior.engagements.find((e) => e.buildingId === t.buildingId);
    const known = insideKnown.current.get(`${viewingSide}:${t.buildingId}`);
    const forces: InsideForce[] = t.own.map((id) => ({
      id,
      name: nameOf(id),
      attacking: t.attackerSide === viewingSide,
      plan: game.interior.orderFor(id) ?? {},
    }));
    return (
      <InsideView
        key={t.buildingId}
        plan={plan}
        tab={t}
        tunnel={t.buildingId.startsWith("tunnel:")}
        trench={t.buildingId.startsWith("trench:")}
        // Nobody's screen at a handoff: no reader, as every panel that reads by side (invariants.test.ts).
        reader={!showHandoff ? viewingSide : null}
        now={engagement?.fight.frame()}
        // Before the minute kept; with none kept (a battle just resumed), all it knows.
        knownBefore={(t.report?.frames ? known?.before : known?.after) ?? new Set()}
        manName={insideManName}
        forces={forces}
        onPlan={handleInsidePlan}
        onClose={() => {
          setClosedInside((c) => new Set([...c, closedKey(viewingSide, t.buildingId)]));
          setInsideOn(null);
        }}
        {...(t.report ? { summary: interiorReportHe(t.report, nameOf, viewingSide) } : {})}
      />
    );
  }

  /** The selected force's plan for a fight inside (decision 101): offered where houses are fought in, to a force not in one yet. */
  function insidePlanPanel() {
    if (!game.closedTerrain || !selectedOwn || selectedOwn.kind !== "infantry" || game.interior.inFight(selectedOwn.id)) return null;
    const building = game.interior.buildingAt(game.terrain, selectedOwn.position);
    const plan = building ? game.interior.plan(game, building) : undefined;
    return (
      <InsidePlanPanel
        plan={game.interior.orderFor(selectedOwn.id) ?? {}}
        {...(building && plan ? { holding: { storeys: plan.storeys.length - (plan.basement ? 1 : 0), hasStairs: plan.stairwell !== null, ...(plan.basement ? { basement: true } : {}) } } : {})}
        roofPossible
        onPlan={(p) => handleInsidePlan(selectedOwn.id, p)}
      />
    );
  }

  // ---- saving ----

  /**
   * The battle is kept in the browser after every change, so it can be picked
   * up from the picker at any moment, mid-turn included. Not until something
   * has happened in it: opening a scenario to look must not overwrite a battle
   * saved earlier. A battle that has ended has nothing to resume.
   */
  // Kept after each change to the game (`force`) or to where play stands —
  // not on every render, which a click on a force or a panel also makes.
  const kept = useRef<boolean | null>(resumed ? true : null);
  useEffect(() => {
    // An OPORD battle is kept once its order is given: while the order is written there is nothing to resume.
    if ((opord && !ordered.current) || (defenceMode && !defending.current)) return;
    if (stage === "gameover") {
      clearStoredSession();
      kept.current = null;
      return;
    }
    if (stage === "planning" && !planned) return;
    const first = kept.current === null;
    kept.current = storeSession({
      format: SESSION_FORMAT,
      version: SESSION_VERSION,
      scenarioId: scenario.id,
      recording: game.toRecording(),
      digest: stateDigest(game),
      ui: {
        stage,
        activations,
        actIndex,
        planningIndex,
        planned,
        log,
        missionsUsed: { ...missionsUsed.current },
        reported: [...reported.current],
        toldDown: [...toldDown.current],
      },
      ...(initRef.current?.ai instanceof ComputerDefender ? { computer: initRef.current.ai.snapshot() } : {}),
      ...(initRef.current?.ai instanceof ComputerAttacker ? { computerAttacker: initRef.current.ai.snapshot() } : {}),
      ...(defending.current ? { opordDefence: { choices: defenceChoices, defender: defending.current.snapshot() } } : {}),
      ...(ordered.current && orderPlaces
        ? { opord: { choices: orderChoices, places: orderPlaces, attacker: ordered.current.snapshot(), notesTold: notesTold.current } }
        : {}),
    });
    if (first && kept.current) onSaved?.();
    // The game is mutated in place: `tick` is its change.
  }, [tick, stage, activations, actIndex, planningIndex, planned, log]);

  // ---- render ----

  const showHandoff = (stage === "activation" || stage === "planning") && handoffTo != null;
  const { reader: briefingReader, open: briefingOpen } = briefingShown({
    stage,
    showHandoff,
    singlePlayer: !!human,
    viewingSide,
    read: briefingRead,
    openedAgain: briefingAgain,
  });

  if (debrief) return <Debrief recording={debrief} onClose={() => setDebrief(null)} />;

  // Moving under the map (decision 137, question 5): down a portal in reach, or on from below.
  const belowPanel = (
    <>
                  {belowChoices.length > 0 && (
                    <>
                      <label>תנועה במנהרה:</label>
                      <div className="seg">
                        {belowChoices.map((p) => (
                          <button
                            key={`${p.tunnelId}/${p.portalId}`}
                            className={belowBound?.tunnelId === p.tunnelId && belowBound.portalId === p.portalId ? "on" : ""}
                            onClick={() => handleMoveBelow(p)}
                            title="יורד עם סגירת התור ונע מתחת לקרקע, בלי להיראות, עד הפיר; לכוח שכבר מתחת לקרקע הפקודה מגיעה תור אחד באיחור. לחיצה נוספת עוצרת."
                          >
                            אל הפיר ב{squareHe(p.at)}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {belowBound && !belowBound.pending && selectedOwn && (
                    <p className="hint">בדרך מתחת לקרקע אל הפיר ב{squareHe(game.portal(belowBound)?.portal.at ?? selectedOwn.position)}.</p>
                  )}
    </>
  );

  return (
    <div className="app">
      {briefingOpen && (
        <BriefingView
          reader={!showHandoff && briefingOpen ? briefingReader : null}
          briefings={briefings}
          closeLabel={stage === "planning" ? "לתכנון המשימה" : "חזרה לקרב"}
          onClose={() => {
            setBriefingAgain(false);
            if (stage === "planning" && briefingReader) setBriefingRead((read) => (read.includes(briefingReader) ? read : [...read, briefingReader]));
          }}
        />
      )}
      <header className="topbar">
        <h1>{scn.title}</h1>
        <div className="turn-info">
          {stage === "planning" ? (
            <span>תכנון משימה</span>
          ) : (
            <>
              <span>
                תור {game.turn}
                {(game.delayUntil ?? game.timeLimit) !== undefined ? ` / ${game.delayUntil ?? game.timeLimit}` : ""}
              </span>
              <span className="sep">·</span>
              <span>יוזמה: {activations.map((a) => a.side).filter((s, i, arr) => arr.indexOf(s) === i).join(" → ")}</span>
            </>
          )}
        </div>
        <button
          className={leaveArmed ? "btn-ghost btn-armed" : "btn-ghost"}
          onClick={() => {
            // Nothing is lost until something has been planned or the first
            // turn has been started.
            const untouched = !planned && (stage === "planning" || (game.turn === 1 && stage === "initiative"));
            if (leaveArmed || untouched) onLeave();
            else setLeaveArmed(true);
          }}
          onBlur={() => setLeaveArmed(false)}
          title="חזרה לבחירת תרחיש"
        >
          {leaveArmed ? (kept.current ? "הקרב יישמר להמשך — לחץ שוב" : "הקרב יאבד — לחץ שוב") : "החלף תרחיש"}
        </button>
        {briefingReader && (
          <button className="btn-ghost" onClick={() => setBriefingAgain(true)} title="פקודת המבצע מהדרג הממונה: המצב, המשימה והכוחות">
            תדריך
          </button>
        )}
        <button className="btn-ghost" onClick={handleSaveRecording} title="שמירת הקרב לקובץ לצורך שחזור ותחקיר">
          שמור הקלטה
        </button>
        <label className="btn-ghost" title="טעינת הקלטה שמורה לתחקיר">
          טען לתחקיר
          <input
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // allow re-loading the same file
              if (file) void loadRecording(file);
            }}
          />
        </label>
      </header>

      {stage === "planning" && opord && orderPlaces ? (
        <>
          <div className="plan-tabs" role="tablist">
            <button role="tab" aria-selected={planTab === "order"} className={planTab === "order" ? "on" : ""} onClick={() => setPlanTab("order")}>
              פקודת מבצע
            </button>
            <button role="tab" aria-selected={planTab === "chart"} className={planTab === "chart" ? "on" : ""} onClick={() => setPlanTab("chart")}>
              מפת קרב{chart.length ? ` (${chart.length})` : ""}
            </button>
          </div>
          {planTab === "chart" ? (
            <ChartTab
              width={scn.mapWidth}
              height={scn.mapHeight}
              terrain={game.terrain}
              trenches={game.trenchesKnownTo(orderSide)}
              units={game.units.filter((u) => u.side === orderSide && !isGone(u))}
              chart={chart}
              onChart={setChart}
              selectedId={chartSelected}
              onSelect={setChartSelected}
              history={chartHistory}
              onHistory={(h) => {
                // An edit or an undo on the chart ends a name being typed in the order tab's list.
                listRenaming.current = null;
                setChartHistory(h);
              }}
              marks={formMarks(orderPlaces, orderChoices)}
              onMark={(id) => setOrderChoices((c) => applyMark(c, id, placing, orderPlaces.platoons.length))}
              platoons={orderPlaces.platoons}
              {...(orderPlaces.forces ? { forces: orderPlaces.forces } : {})}
              {...(orderPlaces.weapons ? { weapons: orderPlaces.weapons } : {})}
              objective={orderPlaces.objective}
              suggested={drawSuggestions(orderPlaces, orderChoices, { width: scn.mapWidth, height: scn.mapHeight })}
            />
          ) : (
            <div className="order-tab">
              <div className="panel order-tab-form">
                <h3>
                  <span className={`chip chip-${orderSide.toLowerCase()}`}>{orderSide}</span> פקודת מבצע
                </h3>
                <OrderForm
                  ground={orderPlaces}
                  choices={orderChoices}
                  onChange={setOrderChoices}
                  placing={placing}
                  onPlacing={setPlacing}
                  templates={REFERENCE_ORDERS}
                  problems={orderProblems}
                  {...(game.timeLimit !== undefined ? { timeLimit: game.timeLimit } : {})}
                  onSubmit={handleIssueOrder}
                />
              </div>
              <aside className="panel order-tab-chart">
                <ChartList
                  chart={chart}
                  nameOf={(id) => game.units.find((u) => u.id === id)?.name}
                  onChart={editChartFromList}
                  platoons={orderPlaces.platoons}
                  onShow={(id) => {
                    setChartSelected(id);
                    setPlanTab("chart");
                  }}
                />
                {/* An order refused is said here: the planning tabs have no other log. Read by the same rule as the battle's log. */}
                <LogPanel
                  log={log}
                  reader={human ?? (!showHandoff ? viewingSide : null)}
                />
              </aside>
            </div>
          )}
        </>
      ) : stage === "planning" && defenceMode && defenceGround ? (
        // The defence's order (the author, 2026-12-24): the same two tabs, the intent in words and the measures on the chart.
        <>
          <div className="plan-tabs" role="tablist">
            <button role="tab" aria-selected={planTab === "order"} className={planTab === "order" ? "on" : ""} onClick={() => setPlanTab("order")}>
              פקודת מבצע
            </button>
            <button role="tab" aria-selected={planTab === "chart"} className={planTab === "chart" ? "on" : ""} onClick={() => setPlanTab("chart")}>
              מפת קרב{defenceChart.length ? ` (${defenceChart.length})` : ""}
            </button>
          </div>
          {planTab === "chart" ? (
            <ChartTab
              width={scn.mapWidth}
              height={scn.mapHeight}
              terrain={game.terrain}
              trenches={game.trenchesKnownTo(defenceSide)}
              units={game.units.filter((u) => u.side === defenceSide && !isGone(u))}
              chart={defenceChart}
              onChart={setDefenceChart}
              selectedId={chartSelected}
              onSelect={setChartSelected}
              history={chartHistory}
              onHistory={(h) => {
                listRenaming.current = null;
                setChartHistory(h);
              }}
              marks={[]}
              onMark={() => undefined}
              platoons={defenceGround.platoons}
              objective={defenceGround.approach}
              task="defend"
            />
          ) : (
            <div className="order-tab">
              <div className="panel order-tab-form">
                <h3>
                  <span className={`chip chip-${defenceSide.toLowerCase()}`}>{defenceSide}</span> פקודת מבצע — הגנה
                </h3>
                <DefenceForm
                  choices={defenceChoices}
                  onChange={setDefenceChoices}
                  problems={defenceProblems}
                  {...(game.timeLimit !== undefined ? { timeLimit: game.timeLimit } : {})}
                  onSubmit={handleIssueDefence}
                />
              </div>
              <aside className="panel order-tab-chart">
                <ChartList
                  chart={defenceChart}
                  nameOf={(id) => game.units.find((u) => u.id === id)?.name}
                  onChart={(next, renamingId) => {
                    if (!renamingId || listRenaming.current !== renamingId) setChartHistory((h) => [...h.slice(-(CHART_HISTORY - 1)), [...defenceChart]]);
                    listRenaming.current = renamingId ?? null;
                    setDefenceChart(next);
                  }}
                  platoons={defenceGround.platoons}
                  task="defend"
                  onShow={(id) => {
                    setChartSelected(id);
                    setPlanTab("chart");
                  }}
                />
                {/* An order refused is said here, read by the same rule as the battle's log. */}
                <LogPanel log={log} reader={human ?? (!showHandoff ? viewingSide : null)} />
              </aside>
            </div>
          )}
        </>
      ) : redrawing && ordered.current && orderPlaces ? (
        // The boundary redrawn (decision 134, step 3): the chart screen, the battle's forces where they stand now.
        <ChartTab
          width={scn.mapWidth}
          height={scn.mapHeight}
          terrain={game.terrain}
          trenches={game.trenchesKnownTo(orderSide)}
          units={game.units.filter((u) => u.side === orderSide && !isGone(u))}
          chart={redrawing.chart}
          onChart={(c) => setRedrawing((r) => r && { ...r, chart: c })}
          selectedId={redrawing.selected}
          onSelect={(id) => setRedrawing((r) => r && { ...r, selected: id })}
          history={redrawing.history}
          onHistory={(h) => setRedrawing((r) => r && { ...r, history: h })}
          marks={[]}
          onMark={() => undefined}
          platoons={orderPlaces.platoons}
          objective={orderPlaces.objective}
          redraw={{
            ...(redrawing.platoon !== undefined ? { asking: redrawing.platoon } : {}),
            ...(redrawing.wanted ? { wanted: redrawing.wanted } : {}),
            onDone: finishRedraw,
            onCancel: () => setRedrawing(null),
          }}
        />
      ) : (
      <div className="main">
        <div className={`map-wrap${insideTabsNow.length && !showHandoff ? " with-tabs" : ""}${insideTab && !showHandoff ? " inside-open" : ""}`}>
          {/* The data terms ask for this on the map itself, not only in a file header. */}
          <div className="attribution">
            © OpenStreetMap contributors (ODbL) · Terrain Tiles courtesy of Mapzen · SRTM (NASA)
          </div>
          {stage === "initiative" && !anyOrder ? (
            // Nobody's screen: the device is still in the hands of whoever
            // acted last, and the side to move first is not theirs to see —
            // least of all its plan (rules decisions 17 and 38).
            <div className="handoff">
              <div className="handoff-card">
                <h2>שלב יוזמה — תור {game.turn}</h2>
                <p>סדר פעולה: {activations.map((a) => a.side).filter((s, i, arr) => arr.indexOf(s) === i).join(" → ")}</p>
              </div>
            </div>
          ) : showHandoff ? (
            <Handoff
              side={handoffTo!}
              phaseLabel={stage === "planning" ? "תכנון משימה" : phaseLabelHe[currentActivation!.phase]}
              onReady={() => setHandoffTo(null)}
            />
          ) : (
            <>
            {insideTabsNow.length > 0 && (
              // The fight inside opens as a tab beside the map (the author, 2026-10-20: "as in mobile version of chrome").
              <div className="plan-tabs inside-tabs" role="tablist">
                <button role="tab" aria-selected={!insideTab} className={!insideTab ? "on" : ""} onClick={() => setInsideOn(null)}>
                  מפת הקרב
                </button>
                {insideTabsNow.map((t) => (
                  <button
                    key={t.buildingId}
                    role="tab"
                    aria-selected={insideTab?.buildingId === t.buildingId}
                    className={insideTab?.buildingId === t.buildingId ? "on" : ""}
                    onClick={() => setInsideOn(t.buildingId)}
                  >
                    {insideTabLabel(t)}
                  </button>
                ))}
              </div>
            )}
            {insideTab && insideScreen(insideTab)}
            {/* Kept mounted behind a tab, so its zoom and pan are where the player left them. */}
            <div className="map-holder" style={insideTab ? { display: "none" } : undefined}>
            <MapView
              width={scn.mapWidth}
              height={scn.mapHeight}
              terrain={game.terrain}
              trenches={game.trenchesKnownTo(viewingSide)}
              climbCostPerMetre={game.climbCostPerMetre}
              units={visibleUnits}
              viewingSide={viewingSide}
              selectedId={selectedId}
              phase={stage === "planning" ? "planning" : enginePhase}
              moveCap={moveCap}
              staleContactIds={staleIds}
              reportSpreads={spreads}
              awaitingOrderIds={awaitingOrders}
              untargetable={enginePhase === "combat" ? untargetableFor(game, selectedOwn, combatAction, visibleUnits, refusedShots.current, selectedOwn ? shotWeapon(selectedOwn) : "smallArms") : undefined}
              assaultReach={
                enginePhase === "combat" && combatAction === "assault" && selectedOwn && !game.interior.inFight(selectedOwn.id)
                  ? ASSAULT_RANGE_M
                  : null
              }
              smoke={game.smoke}
              pendingFire={game.pendingFire.filter((m) => m.side === viewingSide)}
              pendingSmoke={smokeInFlight}
              mines={knownMines}
              portals={game.portalsKnownTo(viewingSide)}
              registeredTargets={game.registeredTargets.filter((t) => t.side === viewingSide)}
              alternatePositions={game.preparedPositions.filter((p) => p.side === viewingSide)}
              caches={game.cachesOf(viewingSide)}
              standingOrders={game.units
                .filter((u) => u.side === viewingSide)
                .flatMap((u) => orderOverlay(game.standingOrderFor(u.id), u, visibleUnits))}
              onSelectUnit={handleSelect}
              onFireAt={handleFireAt}
              onMoveTo={handleMoveTo}
              onTargetAt={handleTargetAt}
              {...(opord && ordered.current && orderPlaces
                ? // The order stays on the map once it is given (decision 130), drawn as doctrine draws it (FM 1-02.2; the author,
                  // 2026-12-09): the chart and the form's measures alike, the boundary where it runs now, with its sides now.
                  {
                    chart: battleChart(orderPlaces, orderChoices, { width: scn.mapWidth, height: scn.mapHeight }, ordered.current.boundaryInForce()),
                    chartToward: orderPlaces.objective,
                  }
                : defenceMode && defending.current
                  ? // The defence's order stays on the map too: its own side's, as the chart it drew.
                    { chart: defenceChart, chartToward: defending.current.snapshot().objective }
                  : {})}
            />
            </div>
            </>
          )}
        </div>

        <aside className="sidebar">
          {stage === "planning" && !anyOrder && !showHandoff && planningSide && (
            <div className="panel">
              <h3>
                <span className={`chip chip-${planningSide.toLowerCase()}`}>{planningSide}</span> תכנון משימה
              </h3>
              <p className="hint">
                לפני הקרב: מטרות רשומות, תצפיות ועמדות חלופיות. האויב אינו רואה דבר מזה.
              </p>
              {insidePlanPanel()}
              <div className="controls">
                <label>כלי:</label>
                <div className="seg">
                  {tubes.length > 0 && (
                    <button className={activePlanTool === "target" ? "on" : ""} onClick={() => setPlanTool("target")}>
                      מטרה רשומה
                    </button>
                  )}
                  <button className={activePlanTool === "post" ? "on" : ""} onClick={() => setPlanTool("post")}>
                    תצפית
                  </button>
                  <button className={activePlanTool === "alternate" ? "on" : ""} onClick={() => setPlanTool("alternate")}>
                    עמדה חלופית
                  </button>
                  <button className={activePlanTool === "breach" ? "on" : ""} onClick={() => setPlanTool("breach")}>
                    כיתת פריצה
                  </button>
                  {game.ammunition && (
                    <>
                      {game.attackers.includes(planningSide) && (
                        <button className={activePlanTool === "cache" ? "on" : ""} onClick={() => setPlanTool("cache")}>
                          מטמון תחמושת
                        </button>
                      )}
                      <button className={activePlanTool === "bearers" ? "on" : ""} onClick={() => setPlanTool("bearers")}>
                        כיתת תחמושת
                      </button>
                    </>
                  )}
                </div>

                {activePlanTool === "target" && (
                  <>
                    <label>אמצעי:</label>
                    <div className="seg">
                      {tubes.map((t) => (
                        <button key={t} className={activeTube === t ? "on" : ""} onClick={() => setTube(t)}>
                          {tubeHe[t]}
                        </button>
                      ))}
                    </div>
                    <p className="hint">
                      לחץ על המפה במקום שבו אתה מצפה לאויב. על מטרה רשומה האש יורדת לאפקט מייד, בדיוק המרבי
                      של האמצעי, בטווח {ADJUSTMENT_RADIUS_M} מ' ממנה. נותרו{" "}
                      {MAX_REGISTERED_TARGETS_PER_WEAPON -
                        game.registeredTargets.filter((t) => t.side === planningSide && t.weapon === activeTube).length}{" "}
                      מתוך {MAX_REGISTERED_TARGETS_PER_WEAPON}.
                    </p>
                  </>
                )}
                {tubes.length === 0 && (
                  <p className="hint">{`אין סיוע אש ל${echelonHe[game.commandEchelonOf(planningSide)]}: אין מטרות לרשום.`}</p>
                )}
                {activePlanTool === "post" && (
                  <>
                    <p className="hint">
                      בחר כוח והצב אותו כתצפית: כל עוד אינו זז ואינו יורה, הוא מגלה כוח בתנועה עד{" "}
                      {OBSERVATION_POST_RANGE_M} מ' (במקום 300).
                    </p>
                    <button
                      className="btn-primary"
                      disabled={!selectedOwn || selectedOwn.kind === "vehicle" || !!selectedOwn.observationPost}
                      onClick={handleObservationPost}
                    >
                      {selectedOwn?.observationPost ? `${selectedOwn.name} — תצפית` : "הצב כתצפית"}
                    </button>
                  </>
                )}
                {activePlanTool === "breach" && (
                  <>
                    <p className="hint">
                      בחר כיתת חי"ר וקבע אותה ככיתת הפריצה של המחלקה (אחת לכל מחלקה): היא נושאת{" "}
                      {game.breachingCharges} מטעני פריצה, ומציבה אותם על קיר של מבנה בטווח ההסתערות.
                    </p>
                    <button
                      className="btn-primary"
                      disabled={!selectedOwn || selectedOwn.kind !== "infantry" || selectedOwn.echelon !== "squad"}
                      onClick={handleBreachElement}
                    >
                      {selectedOwn?.breachElement ? `${selectedOwn.name} — כיתת פריצה (בטל)` : "קבע ככיתת פריצה"}
                    </button>
                  </>
                )}
                {activePlanTool === "cache" && game.attackers.includes(planningSide) && (
                  <p className="hint">
                    לחץ על המפה, עד {RESUPPLY.placeWithinM} מ' מכוח שלך: מטמון אחד לכל מחלקה, ובו תחמושת ל-
                    {RESUPPLY.attackerCacheLoads} כיתות. כוח שעומד במקום תור שלם עד {RESUPPLY.reachM} מ' ממנו, בלי לירות ובלי
                    שירו עליו, מתחמש ממנו. האויב אינו רואה מטמון — אבל אם יגיע אליו ואין שם איש משלך, ייקח אותו. לחיצה על
                    מטמון שלך מבטלת אותו.
                  </p>
                )}
                {game.ammunition && !game.attackers.includes(planningSide) && game.attackers.length > 0 && (
                  <p className="hint">
                    תחמושת: בעמדת כל כיתה, ובעמדתה החלופית אם הוכנה, יש מטמון ובו תחמושת לכיתה — הם מוצבים עם סיום התכנון.
                  </p>
                )}
                {activePlanTool === "bearers" && (
                  <>
                    <p className="hint">
                      בחר כיתת חי"ר וקבע אותה ככיתת התחמושת (אחת לכל מחלקה): היא נושאת תחמושת ל-{RESUPPLY.bearerLoads} כיתות,
                      נלחמת ככל כיתה, ומחמשת כוח שעומד עד {RESUPPLY.reachM} מ' ממנה בתור שבו שתיהן לא ירו ולא נורו.
                    </p>
                    <button
                      className="btn-primary"
                      disabled={!selectedOwn || selectedOwn.kind !== "infantry" || selectedOwn.echelon !== "squad"}
                      onClick={handleAmmoBearers}
                    >
                      {selectedOwn?.ammoBearer ? `${selectedOwn.name} — כיתת תחמושת (בטל)` : "קבע ככיתת תחמושת"}
                    </button>
                  </>
                )}
                {activePlanTool === "alternate" && (
                  <p className="hint">
                    בחר כוח ולחץ על המפה במקום עמדתו החלופית: עמדה אחת לכוח, מוכנה כעמדתו הראשונה. כוח שלך שמגיע
                    אליה מקבל את מחסהּ.
                  </p>
                )}
              </div>
              <button className="btn-primary" onClick={handleEndPlanning}>
                סיים תכנון ({planningSide})
              </button>

              <Roster
                game={game}
                units={game.units.filter((u) => u.side === planningSide)}
                selectedId={selectedId}
                awaitingOrders={new Set()}
                onSelect={handleSelect}
              />
            </div>
          )}

          {stage === "initiative" && !anyOrder && (
            <div className="panel">
              <h3>שלב יוזמה — תור {game.turn}</h3>
              <p>סדר פעולה: {activations.map((a) => a.side).filter((s, i, arr) => arr.indexOf(s) === i).join(" → ")}</p>
              <button className="btn-primary" onClick={handleContinue}>
                התחל תור
              </button>
            </div>
          )}

          {stage === "initiative" && anyOrder && (
            <div className="panel">
              <h3>הפקודה בביצוע — תור {game.turn}</h3>
              <p>סדר פעולה: {activations.map((a) => a.side).filter((s, i, arr) => arr.indexOf(s) === i).join(" → ")}</p>
              <div className="row">
                <button className="btn-primary" onClick={handleContinue} disabled={autoplay || !!request}>
                  תור הבא
                </button>
                <button className="btn-ghost" onClick={() => setAutoplay((a) => !a)} disabled={!!request}>
                  {autoplay ? "השהה" : "הרצה אוטומטית"}
                </button>
                <select value={autoplaySpeed} onChange={(e) => setAutoplaySpeed(Number(e.target.value))} title="מהירות ההרצה">
                  <option value={0}>איטי</option>
                  <option value={1}>רגיל</option>
                  <option value={2}>מהיר</option>
                </select>
              </div>
              {request && ordered.current && (
                <div className="boundary-request">
                  <p>{boundaryRequestHe(request, ordered.current.grantable(game, request.platoon))}</p>
                  <div className="row">
                    <button className="btn-primary" onClick={() => answerRequest(true)} disabled={!ordered.current.grantable(game, request.platoon)}>
                      אשר כפי שהמשחק מציע
                    </button>
                    {/* The author's ruling (2026-12-09): the line may be drawn anew instead, opened where the game suggests it. */}
                    <button className="btn-ghost" onClick={() => openRedraw(request.platoon)}>
                      שרטט מחדש
                    </button>
                    <button className="btn-ghost" onClick={() => answerRequest(false)}>
                      דחה
                    </button>
                  </div>
                </div>
              )}
              {/* The commander's word at each phase line that waits for it (decision 134, step 4; the author, 2026-12-23). */}
              {ordered.current?.linesOnOrder().map((l) => (
                <div key={l.line} className="boundary-request phase-line-hold">
                  <p>{phaseLineWaitHe(l)}</p>
                  <button className="btn-primary" onClick={() => releaseLine(l.line)}>
                    {RELEASE_LINE_HE}
                  </button>
                </div>
              ))}
              {/* Between turns the commander may redraw the boundary unasked (decision 134, step 3; the author, 2026-12-09). */}
              {!request && ordered.current?.boundaryLine() && (
                <button className="btn-ghost boundary-redraw" onClick={() => openRedraw()} disabled={autoplay}>
                  שרטט מחדש את גבול הגזרה
                </button>
              )}
              {ordered.current && ordered.current.notes.length > 0 && (
                <p className="order-notes">הפקודה לא אמרה {ordered.current.notes.length} פעמים — פעלו לפי כוונת המפקד (ביומן).</p>
              )}
            </div>
          )}

          {stage === "activation" && !showHandoff && currentActivation && (
            <div className="panel">
              <h3>
                <span className={`chip chip-${viewingSide.toLowerCase()}`}>{viewingSide}</span>{" "}
                {phaseLabelHe[currentActivation.phase]}
              </h3>
              {insidePlanPanel()}

              {currentActivation.phase === "targeting" && (
                <div className="controls">
                  {tubes.length === 0 && (
                    <p className="hint">
                      {`אין סיוע אש ל${echelonHe[game.commandEchelonOf(viewingSide)]}: מרגמות מדרג פלוגה, ארטילריה מדרג גדוד.`}
                    </p>
                  )}
                  <label>משימה:</label>
                  <div className="seg">
                    {tubes.length > 0 && (
                      <button className={activeMission === "he" ? "on" : ""} onClick={() => setMission("he")}>
                        פגז
                      </button>
                    )}
                    <button
                      className={activeMission === "smoke" ? "on" : ""}
                      onClick={() => setMission("smoke")}
                    >
                      עשן
                    </button>
                  </div>

                  <label>אמצעי:</label>
                  {activeMission === "he" ? (
                    <>
                      <div className="seg">
                        {tubes.map((t) => (
                          <button key={t} className={activeTube === t ? "on" : ""} onClick={() => setTube(t)}>
                            {tubeHe[t]}
                          </button>
                        ))}
                      </div>
                      <label>שיטה:</label>
                      <div className="seg">
                        <button className={method === "adjust" ? "on" : ""} onClick={() => setMethod("adjust")}>
                          תיקון
                        </button>
                        <button className={method === "effect" ? "on" : ""} onClick={() => setMethod("effect")}>
                          אש לאפקט מייד
                        </button>
                      </div>
                      <label>מרעום:</label>
                      <div className="seg">
                        <button className={fuze === "impact" ? "on" : ""} onClick={() => setFuze("impact")}>
                          הקשה
                        </button>
                        <button className={fuze === "airburst" ? "on" : ""} onClick={() => setFuze("airburst")}>
                          התפוצצות באוויר
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="seg">
                      {smokes.map((s) => (
                        <button
                          key={s}
                          className={activeSmoke === s ? "on" : ""}
                          onClick={() => setSmokeSource(s)}
                        >
                          {smokeSourceHe[s]}
                        </button>
                      ))}
                    </div>
                  )}

                  <p className="hint">
                    {activeMission === "he" ? (
                      <>
                        לחץ על המפה כדי לבקש אש.{" "}
                        {method === "adjust"
                          ? "בתיקון, המשימה יורה פגז אחר פגז עד שכוח שלך רואה אחד נוחת על המטרה, ואז את פגזי האפקט בבת אחת — מדויק, אבל איטי מול מטרה בתנועה."
                          : "אש לאפקט מייד: כל הפגזים בבת אחת, בדיוק שיש לתותחים שם — מהיר, אבל בלי תיקון הפיזור רחב."}{" "}
                        על מטרה רשומה — אש לאפקט מייד בכל מקרה. פגז נוחת כעבור{" "}
                        {activeTube === "artillery" ? "שני תורות" : "תור"}.
                      </>
                    ) : (
                      <>
                        עשן חוסם ירי לתוכו ודרכו. {smokeSourceHe[activeSmoke]}: רדיוס{" "}
                        {SMOKE_RADIUS_M[activeSmoke]}מ',{" "}
                        {SMOKE_DURATION_TURNS[activeSmoke]} תורות,{" "}
                        {activeSmoke === "grenade"
                          ? `יורד מייד, עד ${SMOKE_GRENADE_THROW_M} מ' מלוחם שלנו`
                          : activeSmoke === "rifleGrenade"
                          ? "יורד מייד, בטווח רימון רובה ממטולאי שלנו"
                          : activeSmoke === "mortar"
                            ? "יורד כעבור תור"
                            : "יורד כעבור שני תורות"}
                        .
                      </>
                    )}
                  </p>
                  {(tubes.some((t) => missionInHand(t)) || game.pendingFire.some((f) => f.side === viewingSide)) && (
                    <button className="btn-ghost" onClick={handleCheckFire}>
                      חדל אש
                    </button>
                  )}
                  <div className="unit-card">
                    {tubes.map((t) => {
                      const left = game.fireMissionsLeft(viewingSide, t);
                      const inHand = missionInHand(t);
                      return (
                        <div key={t} className={inHand || left === 0 ? "warn" : "ok"}>
                          משימות {tubeHe[t]}: {left === undefined ? "ללא הגבלה" : `נותרו ${left}`}
                          {inHand ? ` · משימה בביצוע (${inHand.adjustingRounds} פגזי תיקון)` : ""}
                        </div>
                      );
                    })}
                    <div className={missionSpent(viewingSide, "smoke") ? "warn" : "ok"}>
                      מסך עשן: {missionSpent(viewingSide, "smoke") ? "נוצל בתור זה" : "זמין"}
                    </div>
                  </div>
                </div>
              )}

              {currentActivation.phase === "movement" && selectedOwn?.below && (
                <div className="controls">
                  <p className="hint">
                    {selectedOwn.name} מתחת לקרקע: אינו רואה את המפה ואינו נראה בה.{" "}
                    {game.interior.inFight(selectedOwn.id) ? "הוא נלחם במנהרה — הקרב והתכנית בלשונית שלו." : "תנועתו רק במנהרה, אל אחד הפירים שצדנו מכיר."}
                  </p>
                  {belowPanel}
                </div>
              )}
              {currentActivation.phase === "movement" && !selectedOwn?.below && (
                <div className="controls">
                  <label>קצב תנועה:</label>
                  <div className="seg">
                    <button className={gait === "normal" ? "on" : ""} onClick={() => setGait("normal")}>
                      רגיל (≤50מ')
                    </button>
                    <button
                      className={gait === "run" && effectiveGait === "run" ? "on" : ""}
                      disabled={scoutingSelected || walksLoaded}
                      title={scoutingSelected ? "כוח בסיור נע בהליכה בלבד" : walksLoaded ? "כיתת תחמושת נושאת את המטען — נעה בהליכה בלבד" : undefined}
                      onClick={() => setGait("run")}
                    >
                      ריצה (≤100מ')
                    </button>
                  </div>
                  <label>משימה:</label>
                  <div className="seg">
                    <button
                      className={orderTask === "advance" ? "on" : ""}
                      onClick={() => setOrderTask("advance")}
                    >
                      תנועה בלבד
                    </button>
                    <button
                      className={orderTask === "engage" ? "on" : ""}
                      onClick={() => setOrderTask("engage")}
                    >
                      תנועה ותקיפה
                    </button>
                    <button
                      className={orderTask === "holdFire" ? "on" : ""}
                      onClick={() => setOrderTask("holdFire")}
                      title="הכוח לא יפתח באש עד לפקודה חדשה — כך שלא יתגלה בירי"
                    >
                      אחזקת אש
                    </button>
                    {game.morale && (
                      <button
                        className={orderTask === "withdraw" ? "on" : ""}
                        onClick={() => setOrderTask("withdraw")}
                        title="נסיגה מתוכננת: הכוח נסוג לנקודה שתסמן, בלי לפתוח באש"
                      >
                        נסיגה
                      </button>
                    )}
                  </div>
                  {orderTask === "withdraw" && (
                    <p className="hint">
                      לחץ על המפה לנקודת הנסיגה. כוח נסוג אינו פותח באש, יכול לנוע גם כשהוא
                      מרותק, ואנשיו אינם נבחנים במבחני מורל תקופתיים. נסיגה מתוכננת אינה
                      עולה במורל — מנוסה, שבאה כשמחכים יותר מדי, עולה ביוקר.
                    </p>
                  )}

                  {orderTask === "holdFire" && (
                    <>
                      <label>פתיחה באש בטווח:</label>
                      <div className="seg seg-wrap">
                        <button
                          className={engagementRange == null ? "on" : ""}
                          onClick={() => setEngagementRange(null)}
                        >
                          כלל לא
                        </button>
                        {[300, 200, 100, 50].map((r) => (
                          <button
                            key={r}
                            className={engagementRange === r ? "on" : ""}
                            onClick={() => setEngagementRange(r)}
                          >
                            {r}מ'
                          </button>
                        ))}
                      </div>
                      <p className="hint">
                        {engagementRange == null ? (
                          <>
                            הכוח לא יירה כלל — גם לא בלחיצה שלך — עד שתינתן פקודה אחרת.
                            ירי מסגיר את מיקום הכוח לאויב, ולכן זו הפקודה ששומרת על מארב.
                          </>
                        ) : (
                          <>
                            הכוח שותק עד שאויב ייכנס לטווח {engagementRange}מ', ואז יפתח באש
                            מעצמו על {orderTargetId ? "המטרה המיועדת" : "האויב הקרוב ביותר"} —
                            כך נפרץ מארב.
                          </>
                        )}
                      </p>
                    </>
                  )}

                  {orderTask !== "advance" && orderTask !== "withdraw" &&
                    (visibleEnemies.length === 0 ? (
                      orderTask === "engage" ? (
                        <p className="hint warn">אין אויב מזוהה — אי אפשר לקבוע מטרה בפקודה.</p>
                      ) : null
                    ) : (
                      <>
                        <label>
                          {orderTask === "holdFire" ? "מטרה מיועדת:" : "מטרה לתקיפה:"}
                        </label>
                        <div className="seg seg-wrap">
                          {orderTask === "holdFire" && (
                            <button
                              className={orderTargetId == null ? "on" : ""}
                              onClick={() => setOrderTargetId(null)}
                            >
                              הקרוב ביותר
                            </button>
                          )}
                          {visibleEnemies.map((u) => (
                            <button
                              key={u.id}
                              className={orderTargetId === u.id ? "on" : ""}
                              onClick={() => setOrderTargetId(u.id)}
                            >
                              {u.name}
                            </button>
                          ))}
                        </div>
                        {selectedOwn?.kind === "vehicle" && (
                          <>
                            <label>אמצעי ירי בפקודה:</label>
                            <div className="seg">
                              <button
                                className={orderWeapon === "smallArms" ? "on" : ""}
                                onClick={() => setOrderWeapon("smallArms")}
                              >
                                תותח
                              </button>
                              <button
                                className={orderWeapon === "sustainedMg" ? "on" : ""}
                                onClick={() => setOrderWeapon("sustainedMg")}
                              >
                                מקלע מקביל
                              </button>
                            </div>
                          </>
                        )}
                      </>
                    ))}

                  <button
                    className="btn-ghost"
                    disabled={!selectedOwn || selectedOwn.kind === "command" || orderTask === "withdraw"}
                    onClick={handleHoldOrder}
                    title="פקודה ללא תנועה: הכוח נשאר במקומו ומבצע את המשימה שנקבעה"
                  >
                    {orderTask === "holdFire"
                      ? engagementRange != null
                        ? `ארוב במקום — אש בטווח ${engagementRange}מ'`
                        : "החזק מקום ואל תירה"
                      : orderedEngagement()
                        ? "החזק מקום ותקוף"
                        : "החזק מקום"}
                  </button>

                  <button
                    className={`btn-ghost${scoutingSelected ? " on" : ""}`}
                    disabled={!selectedOwn}
                    onClick={handleScouting}
                    title={`סיור: +${Math.round(SCOUTING.detectionBonus * 100)}% לגילוי, תנועה בהליכה בלבד.`}
                  >
                    {scoutingSelected ? "חזור מסיור" : "צא לסיור"}
                  </button>

                  {/* Fire teams (decision 89): a commander makes one out of
                      his own men. Offered only where it is a real choice —
                      infantry, in the movement phase, with men to spare. */}
                  <button
                    className="btn-ghost"
                    disabled={!canSplit}
                    onClick={handleSplit}
                    title={
                      canSplit
                        ? `חלוקה לשתי חוליות: ${Math.floor(splitFrom / 2)} ו-${Math.ceil(splitFrom / 2)} לוחמים. החוליה החדשה יורשת תנועה וירי של הכוח — חלוקה אינה מקנה תור נוסף.`
                        : selectedOwn?.echelon === "team"
                          ? "חוליה אינה מתחלקת שוב — זו הרמה הנמוכה ביותר של תמרון"
                          : "חלוקה לחוליות: רק כוח רגלים, בשלב התנועה, עם מספיק לוחמים"
                    }
                  >
                    חלק לחוליות
                  </button>

                  {/* Where the force is told to look. An arc, not a bearing:
                      a squad watches a frontage (rules decision 14). */}
                  <label>גזרת תצפית:</label>
                  {/* The width is the bet: the same attention over a narrower
                      arc is worth more inside it, so what each button buys is
                      on the button (rules decision 14). */}
                  <div className="seg">
                    {OBSERVATION_SECTOR.widths.map((w) => (
                      <button
                        key={w}
                        className={sectorWidth === w ? "on" : ""}
                        onClick={() => setSectorWidth(w)}
                        title={`גזרה של ${w}° — +${Math.round(sectorBonus(w) * 100)}% לגילוי בתוכה`}
                      >
                        {w}° · +{Math.round(sectorBonus(w) * 100)}%
                      </button>
                    ))}
                  </div>
                  <div className="seg">
                    <button
                      className={aimingSector ? "on" : ""}
                      disabled={!selectedOwn}
                      onClick={() => setAimingSector((on) => !on)}
                      title={`+${Math.round(sectorBonus(sectorWidth) * 100)}% לגילוי בתוך הגזרה, -${Math.round(OBSERVATION_SECTOR.outsidePenalty * 100)}% מחוצה לה. גזרה צרה שווה יותר בתוכה. לחץ ואז סמן על המפה לאן להסתכל.`}
                    >
                      {aimingSector ? "סמן על המפה…" : "קבע גזרה"}
                    </button>
                    <button
                      disabled={!selectedOwn?.observationSector}
                      onClick={handleClearSector}
                      title="ביטול הגזרה: הכוח צופה לכל הכיוונים, ללא תוספת וללא קנס"
                    >
                      תצפית מעגלית
                    </button>
                  </div>

                  <button
                    className={`btn-ghost${selectedOwn?.camouflaging ? " on" : ""}`}
                    disabled={!selectedOwn}
                    onClick={handleCamouflage}
                    title={`הסוואה: -${Math.round(CAMOUFLAGE.perStep * 100)}% לגילוי כל ${CAMOUFLAGE.turnsPerStep} תורות, עד -${Math.round(CAMOUFLAGE.max * 100)}%. תנועה מבטלת אותה.`}
                  >
                    {selectedOwn?.camouflaging ? "הפסק הסוואה" : "הסווה עמדה"}
                  </button>

                  {/* Laying a charge in front of the position (rules decision
                      16). Only a force trained for it — an insurgent or a
                      special force — gets the control at all, so the panel
                      stays as it was for everyone else. */}
                  {selectedOwn?.canLayCharges && !game.interior.inFight(selectedOwn.id) && (
                    <>
                      <label>הנחת מטען:</label>
                      <div className="seg">
                        {(["antiPersonnel", "antiTank"] as const).map((type) => (
                          <button
                            key={type}
                            className={selectedOwn.layingCharge?.type === type ? "on" : ""}
                            onClick={() => handleLayCharge(type)}
                            title={`${CHARGE_LAYING.turnsToLay} תורות עבודה, והפקודה הקודמת מתבטלת. הכוח חייב לעמוד במקומו ולהישאר מחוץ לקרב — תנועה, ירי או פגיעה בו מאבדות את העבודה.`}
                          >
                            {type === "antiTank" ? 'נ"ט' : 'נ"א'}
                          </button>
                        ))}
                      </div>
                      {selectedOwn.layingCharge && (
                        <p className="hint">
                          מניח {chargeHe(selectedOwn.layingCharge.type)} —{" "}
                          {turnsLeftHe(
                            turnsOfWork(selectedOwn.layingCharge.type) - selectedOwn.layingCharge.turnsWorked,
                          )}
                          . תנועה, ירי או פגיעה בכוח יאבדו את העבודה.
                        </p>
                      )}
                    </>
                  )}

                  {/* Breaching charges (decisions 124, 125): a breach squad's
                      or an engineer force's kit, offered at a house in reach. */}
                  {selectedOwn && (selectedOwn.breachingCharges !== undefined || selectedOwn.layingCharge?.type === "breach") && (
                    <>
                      {/* A breaching charge against a house in reach (decision 124), each house named. */}
                      {breachable.map((house) => (
                        <div key={house.buildingId}>
                          <label>{house.label}</label>
                          {house.breaches.map((b) => (
                            <p className="hint" key={b.facing}>
                              {b.blown
                                ? `הקיר ${facingHe[b.facing]} נפרץ — דרך כניסה`
                                : `מטען פריצה מוצב בקיר ${facingHe[b.facing]} — יופעל עם ההסתערות פנימה`}
                            </p>
                          ))}
                          {house.faces.length > 0 && (
                            <div className="seg">
                              {house.faces.map((facing) => (
                                <button
                                  key={facing}
                                  className={selectedOwn.layingCharge?.breach?.buildingId === house.buildingId && selectedOwn.layingCharge.breach.facing === facing ? "on" : ""}
                                  onClick={() => handleLayBreach(house.buildingId, facing)}
                                  title={`${CHARGE_LAYING.turnsToLay} תורות עבודה ליד הקיר; המטען מופעל כשהכוח מסתער פנימה, והחדר שמאחורי הקיר בהלם. תנועה, ירי או פגיעה בכוח מאבדות את העבודה.`}
                                >
                                  {facingHe[facing]}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                      <p className="hint">
                        מטעני פריצה: {selectedOwn.breachingCharges ?? 0}
                        {selectedOwn.layingCharge?.type === "breach" && !selectedOwn.canLayCharges
                          ? ` · מציב מטען פריצה — ${turnsLeftHe(CHARGE_LAYING.turnsToLay - selectedOwn.layingCharge.turnsWorked)}. תנועה, ירי או פגיעה בכוח יאבדו את העבודה.`
                          : ""}
                      </p>
                    </>
                  )}

                  {/* Sealing a portal in reach (decision 137, question 7): any force on foot, no charge spent. */}
                  {portalsInReach.length > 0 && !game.interior.inFight(selectedOwn!.id) && (
                    <>
                      <label>אטימת פיר:</label>
                      <div className="seg">
                        {portalsInReach.map((p) => (
                          <button
                            key={`${p.tunnelId}/${p.portalId}`}
                            className={selectedOwn!.layingCharge?.type === "seal" && selectedOwn!.layingCharge.portal?.portalId === p.portalId && selectedOwn!.layingCharge.portal.tunnelId === p.tunnelId ? "on" : ""}
                            onClick={() => handleSeal(p)}
                            title={`${turnsOfWork("seal")} תורות עבודה ליד הפיר; אחריהן איש אינו נכנס בו או יוצא ממנו. תנועה, ירי או פגיעה בכוח מאבדות את העבודה.`}
                          >
                            {p.own ? "הפיר שלנו" : "פיר"} ב{squareHe(p.at)}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {belowPanel}
                  {selectedOwn?.layingCharge?.type === "seal" && (
                    <p className="hint">
                      אוטם פיר — {turnsLeftHe(turnsOfWork("seal") - selectedOwn.layingCharge.turnsWorked)}. תנועה, ירי או פגיעה בכוח יאבדו את העבודה.
                    </p>
                  )}

                  <p className="hint">
                    בחר כוח, ולחץ על המפה כדי לתת פקודה (בתוך הטווח המסומן). הפקודה
                    נשארת בתוקף — הכוח ממשיך אליה ומבצע את משימתו בכל תור עד שתוחלף.
                    כוח המסומן בעיגול מקווקו מחוץ למחזור הפקודות: הוא ממשיך בפקודה
                    הקודמת ואי אפשר לשנות לו אותה — קרב את החפ"ק אליו.
                  </p>
                </div>
              )}

              {currentActivation.phase === "combat" && selectedOwn?.below && !game.buriedBunker(selectedOwn) && (
                <div className="controls">
                  <p className="hint">{selectedOwn.name} מתחת לקרקע: אין לו אש על המפה, ואיש עליה אינו יורה בו. קרב בתוך המנהרה נלחם בלשונית שלו.</p>
                </div>
              )}
              {currentActivation.phase === "combat" && selectedOwn?.below && game.buriedBunker(selectedOwn) && (
                <p className="hint">{selectedOwn.name} בבונקר הקבור: יורה מחרכי הירי שסביב הפיר, מכל עבר מלבד כיוון המעבר שמגיע אליו. אש תלולה ופגזים אינם מגיעים אליו.</p>
              )}
              {currentActivation.phase === "combat" && (!selectedOwn?.below || game.buriedBunker(selectedOwn)) && (
                <div className="controls">
                  <label>פעולה:</label>
                  <div className="seg">
                    <button
                      className={combatAction === "fire" ? "on" : ""}
                      onClick={() => setCombatAction("fire")}
                    >
                      ירי
                    </button>
                    <button
                      className={combatAction === "assault" ? "on" : ""}
                      onClick={() => setCombatAction("assault")}
                    >
                      הסתערות
                    </button>
                  </div>

                  {/* חיפוי: the document's third action of phase 6. Spends the
                      force's action, and answers the first enemy it sees move,
                      fire or assault (rules decision 18). */}
                  <button
                    className={`btn-ghost${selectedOwn?.covering ? " on" : ""}`}
                    disabled={!selectedOwn || (!selectedOwn.covering && selectedOwn.firedThisTurn)}
                    onClick={handleCovering}
                    title={`חיפוי: הכוח אינו יורה עכשיו, אלא בראשון מאויביו שינוע, יירה או יסתער — בטווח ובקו ראייה. הפעולה של התור מנוצלת על כך, והירי מסיים את החיפוי.`}
                  >
                    {selectedOwn?.covering ? "רד מחיפוי" : "חפה"}
                  </button>

                  {/* Clearing a tunnel by an enemy portal in reach (decision 137, question 6). */}
                  {portalsInReach.some((p) => !p.own) && (
                    <>
                      <label>מנהרה:</label>
                      <div className="seg">
                        {portalsInReach.filter((p) => !p.own).map((p) => (
                          <button
                            key={`${p.tunnelId}/${p.portalId}`}
                            disabled={selectedOwn!.firedThisTurn}
                            onClick={() => handleClearTunnel(p)}
                            title="הכוח יורד בפיר עם סגירת התור, ומטהר את המנהרה מעבר אחר מעבר, בחושך. רימוני רסס — רק אם התכנית לקרב בתוך מבנה מבקשת."
                          >
                            טהר מנהרה ({`פיר ב${squareHe(p.at)}`})
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  {combatAction === "fire" ? (
                    <>
                      {/* Infantry have one table (נק"ל\מקלעים); ירי מקביל is a
                          vehicle's coaxial gun (decision 25). */}
                      {selectedOwn?.kind === "vehicle" && (
                        <>
                          <label>אמצעי ירי:</label>
                          <div className="seg">
                            <button
                              className={weapon === "smallArms" ? "on" : ""}
                              onClick={() => setWeapon("smallArms")}
                            >
                              תותח
                            </button>
                            <button
                              className={weapon === "sustainedMg" ? "on" : ""}
                              onClick={() => setWeapon("sustainedMg")}
                            >
                              מקלע מקביל
                            </button>
                          </div>
                        </>
                      )}
                      <p className="hint">
                        בחר כוח, ולחץ על אויב מסומן כדי לירות. מוצגים רק כוחות שזוהו;
                        סימון דהוי הוא דיווח מתור קודם — ייתכן שהכוח כבר אינו שם.
                      </p>
                      {/* Friendly fire (decision 133): warned, the player decides; a masked shot is refused. */}
                      {/* Small arms and the coaxial gun only: a vehicle's main gun is a round, never masked. */}
                      {selectedOwn &&
                        game.friendlyFire &&
                        (selectedOwn.kind !== "vehicle" || weapon === "sustainedMg") &&
                        visibleEnemies.map((e) => {
                          // Where its side has the enemy marked, never where it really is (decisions 12–13).
                          const risk = game.friendlyRisk(selectedOwn.id, e.id, e.position);
                          const name = (id: string) => game.units.find((u) => u.id === id)?.name ?? id;
                          if (risk.masked) {
                            return (
                              <p key={e.id} className="hint warn friendly-risk">
                                {e.name}: {reasonHe("masked by our own forces")} ({name(risk.masked)})
                              </p>
                            );
                          }
                          if (!risk.atRisk.length) return null;
                          return (
                            <p key={e.id} className="hint warn friendly-risk">
                              {e.name}: {friendlyRiskHe(risk.atRisk.map((r) => name(r.unitId)))}
                            </p>
                          );
                        })}
                    </>
                  ) : (
                    <>
                      {/* A count a man on the research figures, for the force on the document's (rules decision 46). */}
                      <label>{perManGrenades ? "רימונים ללוחם:" : "רימונים:"}</label>
                      <div className="seg">
                        {(perManGrenades ? [0, 1, 2] : [0, 1, 2, 3]).map((n) => (
                          <button
                            key={n}
                            className={grenades === n ? "on" : ""}
                            onClick={() => setGrenades(n)}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                      <p className="hint">
                        הסתערות עד {ASSAULT_RANGE_M}מ' (מסומן סביב הכוח הנבחר): אש הסתערות 70%
                        לכל לוחם כשיר,{" "}
                        {perManGrenades
                          ? "וכל לוחם זורק את רימוניו אל עמדת האויב (רסס עד כ-5 מ') · 1.5% פגיעה עצמית לכל רימון."
                          : "וכל רימון 30% פגיעה באויב · 5% פגיעה עצמית."}
                      </p>
                    </>
                  )}
                </div>
              )}

              <SelectedUnitCard
                unit={selectedOwn}
                orderInfo={orderInfo}
                order={selectedOrder}
                nameOf={nameOf}
                terrain={game.terrain}
                showReadiness={game.readiness && game.directionalCover}
                morale={selectedOwn ? game.forceMorale(selectedOwn.id) : undefined}
              />

              <button className="btn-primary" onClick={handleEndActivation}>
                סיים {phaseLabelHe[currentActivation.phase]} ({viewingSide})
              </button>

              <Roster
                game={game}
                units={game.units.filter((u) => u.side === viewingSide)}
                selectedId={selectedId}
                awaitingOrders={awaitingOrders}
                onSelect={handleSelect}
              />
            </div>
          )}

          {stage === "gameover" && (
            <div className="panel">
              <h3>סיום</h3>
              <p className="victory">{winner ? `ניצחון לצד ${winner}!` : "תיקו"}</p>
            </div>
          )}

          {/*
            Nobody owns the screen during a handoff or on the initiative panel:
            `viewingSide` is already the *incoming* side there, while the device
            is still in the outgoing player's hands (rules decision 17).
          */}
          <LogPanel
            log={log}
            // Against the computer the screen is the player's throughout.
            reader={human ?? ((stage === "activation" || stage === "planning") && !showHandoff ? viewingSide : null)}
          />
        </aside>
      </div>
      )}
    </div>
  );
}

/** "One turn left" reads differently from "two turns left" in Hebrew. */
function turnsLeftHe(turns: number): string {
  return turns === 1 ? "נותר תור אחד" : `נותרו ${turns} תורות`;
}

interface OrderInfo {
  /** Distance from the force to its command group, in metres. */
  distance: number;
  /** Order interval in turns from the פו"ש table (null = unconstrained). */
  interval: number | null;
  /** The force already received its orders this turn. */
  underOrders: boolean;
  /** It may be moved this turn (already ordered, or new orders are due). */
  canManoeuvre: boolean;
  /** Turn its next orders arrive (null = they are due now). */
  nextOrderTurn: number | null;
}

/** "כל תור" / "כל 2 תורות" — order frequency in readable Hebrew. */
function everyNTurns(interval: number): string {
  return interval === 1 ? "כל תור" : `כל ${interval} תורות`;
}

function SelectedUnitCard({
  unit,
  orderInfo,
  order,
  nameOf,
  terrain,
  showReadiness,
  morale,
}: {
  unit: Unit | null;
  orderInfo: OrderInfo | null;
  /** The order the force is working to — what it will do again next turn. */
  order: StandingOrder | undefined;
  nameOf: (id: string) => string;
  terrain: Terrain;
  /** Whether the game plays readiness (decision 86): no line on a card where it is not in play. */
  showReadiness: boolean;
  /** How it is holding up; absent in a game played without morale. */
  morale?: ForceMorale;
}) {
  if (!unit) return <div className="unit-card empty">לא נבחר כוח</div>;
  return (
    <div className="unit-card">
      <div className="unit-name">
        {unit.name}
        {unit.kind === "command" && <span className="tag">חפ"ק</span>}
      </div>
      {unit.kind === "vehicle" ? (
        <div>
          טנק{unit.vehicle?.destroyed ? " — הושמד" : unit.vehicle?.mobilityKilled ? " — נכשל ניוד" : ""}
        </div>
      ) : (
        <div>כשירים: {fitSoldiers(unit)}/{fullStrength(unit)}</div>
      )}
      {order && (
        <div className="order-line-text">פקודה: {describeStandingOrder(order, nameOf)}</div>
      )}
      {unit.movedThisTurn > 0 && <div className="c2-line">נע בתור זה: {Math.round(unit.movedThisTurn)}מ'</div>}
      {orderInfo && orderInfo.interval != null && (
        <>
          <div className="c2-line">
            מרחק מהחפ"ק: {Math.round(orderInfo.distance)}מ' · פקודות {everyNTurns(orderInfo.interval)}
          </div>
          <div className={orderInfo.canManoeuvre ? "ok" : "warn"}>
            {orderInfo.underOrders
              ? "פועל לפי פקודות התור"
              : orderInfo.canManoeuvre
                ? "ניתן לפקד כעת"
                : `ממשיך בפקודה הקודמת — אין קשר לפקודה חדשה${
                    orderInfo.nextOrderTurn != null ? ` (פקודה חדשה: תור ${orderInfo.nextOrderTurn})` : ""
                  }`}
          </div>
        </>
      )}
      {unit.neutralized && !unit.surrendered && <div className="warn">מנוטרל</div>}
      {morale && <MoraleLine unit={unit} morale={morale} />}
      {unit.movementBlocked && <div className="warn">נפגע — לא יכול לנוע</div>}
      {unit.firedThisTurn && <div className="warn">בוצעה פעולת ירי בתור זה</div>}
      <PostureLine unit={unit} terrain={terrain} showReadiness={showReadiness} />
    </div>
  );
}

/**
 * How the force is holding up (rules decision 19) — states, never numbers: the
 * force as a whole, how hard it is being suppressed, and its men by state, so
 * a commander can see a squad is coming apart before it goes.
 */
function MoraleLine({ unit, morale }: { unit: Unit; morale: ForceMorale }) {
  const bad = morale.state !== "steady";
  const men = (["heroic", "steady", "wavering", "shaken", "broken"] as const)
    .filter((state) => morale.counts[state] > 0)
    .map((state) => `${moraleStateHe[state]} ${morale.counts[state]}`)
    .join(" · ");
  const leader = unit.soldiers?.find((s) => s.leader);
  return (
    <>
      <div className={bad ? "warn" : "ok"}>
        מורל: {forceMoraleHe[morale.state]}
        {morale.suppression !== "none" ? ` · ${suppressionHe[morale.suppression]}` : ""}
      </div>
      {men && <div className="muted">לוחמים: {men}</div>}
      {leader && (
        <div className="muted">
          {unit.kind === "command" ? "המפקד" : "מפקד הכוח"}:{" "}
          {leader.neutralized ? "נפגע — הכוח ללא מפקד" : leader.morale?.state === "broken" ? "שבור" : "בפיקוד"}
        </div>
      )}
    </>
  );
}

const coverHe: Record<string, string> = { full: "מחסה מלא", partial: "מחסה חלקי", none: "בשטח פתוח" };
/** Readiness (rules decision 86), as the force's own card says it. */
const readinessHe: Record<1 | 2 | 3, string> = { 1: "כוננות נמוכה — לא מצפה לאויב", 2: "כוננות — ערני", 3: "כוננות גבוהה — בעמדות" };

/**
 * How exposed the force is: what it is behind, whether it is hidden by holding
 * still, and how far its camouflage has got (rules decision 12).
 */
function PostureLine({ unit, terrain, showReadiness }: { unit: Unit; terrain: Terrain; showReadiness: boolean }) {
  const camouflage = camouflageBonus(unit);
  const stationary = unit.movedThisTurn === 0;
  const digging =
    stationary && unit.cover !== "full" && unit.stationaryTurns >= DIG_IN.startsAfterTurns;
  // What the ground gives (rules decision 15): where the force stands, and
  // what it stands against — so a player can read a crest off the card, and
  // see that the cover on the line above is the wall's rather than dug.
  const ground = coverFromObjects(terrain, unit.position);
  return (
    <>
      <div className={unit.cover === "none" ? "warn" : "ok"}>
        {coverHe[unit.cover]}
        {digging ? " · מתחפר" : ""}
        {stationary ? ` · חבוי (${unit.stationaryTurns} תורות במקום)` : " · נע — גלוי"}
      </div>
      {terrain.heightfield && (
        <div className="muted">
          גובה {Math.round(groundHeight(terrain, unit.position))} מ'
          {ground !== "none" ? ` · השטח נותן ${coverHe[ground]}` : ""}
        </div>
      )}
      {unit.scouting && (
        <div className="ok">
          בסיור: +{Math.round(SCOUTING.detectionBonus * 100)}% לגילוי · הליכה בלבד
        </div>
      )}
      {unit.observationSector && (
        <div className="ok">
          גזרת תצפית: {describeSector(unit.observationSector)} ·{" "}
          {sectorWorthHe(unit.observationSector)}
        </div>
      )}
      {showReadiness && unit.kind !== "vehicle" && (
        <div className={(unit.readiness ?? READINESS.default) === 1 ? "warn" : "ok"}>
          {readinessHe[(unit.readiness ?? READINESS.default) as 1 | 2 | 3]}
        </div>
      )}
      {(unit.camouflaging || camouflage > 0) && (
        <div className="ok">
          הסוואה: {camouflage > 0 ? `-${Math.round(camouflage * 100)}% לגילוי` : "בעבודה"}
          {unit.camouflaging && camouflage < CAMOUFLAGE.max ? ` (${unit.camouflageTurns} תורות)` : ""}
        </div>
      )}
    </>
  );
}

function Roster({
  game,
  units,
  selectedId,
  awaitingOrders,
  onSelect,
}: {
  game: Scenario["game"];
  units: Unit[];
  selectedId: string | null;
  awaitingOrders: Set<string>;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="roster">
      <h4>הכוחות שלי</h4>
      <ul>
        {units.map((u) => (
          <li
            key={u.id}
            className={`${u.id === selectedId ? "sel" : ""} ${u.neutralized ? "dead" : ""} ${
              awaitingOrders.has(u.id) ? "no-orders" : ""
            }`}
            onClick={() => onSelect(u.id)}
            title={ammoDetailHe(ammunitionState(u))}
          >
            {u.name} —{" "}
            {u.kind === "vehicle" ? "טנק" : `${fitSoldiers(u)}/${fullStrength(u)}`}
            {ammoHe(ammunitionState(u))}
            {u.ammoBearer && ` · כיתת תחמושת${u.carried ? ` (${Math.round((100 * u.carried.rounds) / (RESUPPLY.bearerLoads * RESUPPLY.squadMen * BASIC_LOAD.rifleRounds))}%)` : ""}`}
            {u.firedThisTurn && " · ירה"}
            {watchingAsPost(u) && " · תצפית"}
            {game.alternatePositionFor(u.id) && " · עמדה חלופית"}
            {(() => {
              // Only what needs the commander's eye: a force that is steady says nothing.
              const morale = game.forceMorale(u.id);
              return morale && morale.state !== "steady" ? ` · ${forceMoraleHe[morale.state]}` : "";
            })()}
            {awaitingOrders.has(u.id) && ' · בפקודה קודמת'}
          </li>
        ))}
      </ul>
    </div>
  );
}
