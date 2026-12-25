import { type Game, type IndirectFireResult, type Point, type Side, type Unit } from "../engine/index.js";
import { AskedAttacker, observationPoints, type AskedSnapshot } from "./askedCompany.js";
import { assaultPlacesFrom, assaultPointFrom, flankPointsFrom, platoonKey, triggerWeaponsOf, type CompanyGround, type TriggerLineEvent } from "./company.js";
import { attackerPlan, placeCaches, tubesOf } from "./computerSide.js";
import {
  DrillState,
  REFERENCE_DRILL,
  answerBoundaryRequest,
  boundaryAsDrawn,
  boundaryOfRedrawn,
  boundaryPath,
  boundaryRedraw,
  designateBreachSquads,
  drillCombat,
  drillMovement,
  phaseLinesOnOrder,
  pruneBoundaryRequests,
  redrawBoundary,
  releasePhaseLine,
  type BoundaryAnswer,
  type BoundaryOnTurn,
  type BoundaryRedrawn,
  type BoundaryRequest,
  type DrillReport,
  type DrillStateSnapshot,
  type DrillTask,
  type PhaseLineEvent,
  type SquadDrill,
} from "./drill.js";
import type { CompanyOrder, TriggerWeapon } from "./order.js";
import { orderDecider, type IntentNote } from "./orderCommander.js";
import { orderDeploymentLine, orderHoldLine, orderObjective, orderTargetReferencePoints, orderFscms, orderTask, orderTriggerLines } from "./orderTask.js";
import { briefedObjective } from "./planning.js";

/**
 * OPORD mode's attacker (decisions 126 and 128): the player's company carried
 * out by the player's order, phase by phase in the browser, as
 * `ComputerAttacker` carries out the scripted plan. The order is compiled to
 * a commander (`orderDecider`) that answers the company's typed questions
 * (`AskedAttacker`), and the squad drill does the rest: the questions and
 * answers the headless runner plays. Not the runner's battle exactly: here each
 * side fires and moves in its own activation in initiative order, where the
 * runner fires the attacker's mortars first and asks its movement questions
 * before either side moves.
 *
 * Its drill is the one an asked commander is measured with (`jev-sim`): the
 * reference drill, a scout watching one turn at its post. ⚠️ Ours, so the
 * browser plays the order as the tables do.
 */
export const ORDERED_DRILL: SquadDrill = { ...REFERENCE_DRILL, scouting: { watchTurns: 1 } };

/** What the order form needs before there is a company: where the plan puts things. */
export interface OrderGround {
  /** Where the tasking puts the enemy: the brief, spoilt by an observer's error (decision 51). */
  objective: Point;
  /** The company's centre, where it starts. */
  home: Point;
  /** The start line as the battle takes it: the centre of the side's forces, command groups aside (the limit of advance is drawn from it). */
  startLine: Point;
  /** The observation points a scout may be sent to, best first (p1, p2, …). */
  observationPoints: Point[];
  /** The flanks a company coming in on the objective could go round. */
  flanks: { side: "west" | "east"; at: Point }[];
  /** Roughly where the company would move up to: the last cover short of the objective. */
  assaultPosition: Point | undefined;
  /**
   * Each squad's own place in that move-up, from where it starts: the covered ground an assault position is drawn round
   * (decision 134). Not in a battle saved before 2026-12-08, whose order was given already.
   */
  assaultPlaces?: Point[];
  /** The registered points of the fire plan: the centre, its west, its east. */
  planned: readonly Point[];
  /** The side's platoons, as the order names them. */
  platoons: string[];
  /** Its squads and other forces, each of which may have an axis of advance of its own (decision 134, step 4). Not in a battle saved before 2026-12-23. */
  forces?: string[];
  /** The weapons a trigger line of its may lift (`triggerWeaponsOf`). Not in a battle saved before 2026-12-24's trigger line. */
  weapons?: TriggerWeapon[];
}

const centre = (us: readonly Unit[]): Point => ({
  x: us.reduce((t, u) => t + u.position.x, 0) / us.length,
  y: us.reduce((t, u) => t + u.position.y, 0) / us.length,
});

/**
 * Where the attacker's plan puts things, for the order form. Reads the ground
 * only; draws no rng. `drawnObjective` is the centre of an objective the order
 * draws (decision 134; `orderObjective`): the plan is then made round it, as
 * the company given the order makes it, in place of where the tasking puts
 * the enemy.
 */
export function orderGround(g: Game, side: Side, ground: { mapWidth: number; mapHeight: number }, reserves: readonly string[] = [], drawnObjective?: Point): OrderGround {
  const defender = side === "RED" ? "BLUE" : "RED";
  const objective = drawnObjective ? { x: drawnObjective.x, y: drawnObjective.y } : briefedObjective(g, side, defender, undefined, reserves);
  const { planned, suspected } = attackerPlan(objective);
  const infantry = g.units.filter((u) => u.side === side && u.kind === "infantry");
  const home = infantry.length ? centre(infantry) : objective;
  const at: CompanyGround = { terrain: g.terrain, width: ground.mapWidth, height: ground.mapHeight };
  const forces = g.units.filter((u) => u.side === side && u.kind !== "command");
  return {
    objective,
    home,
    startLine: forces.length ? centre(forces) : objective,
    observationPoints: observationPoints(g, side, objective, suspected, ground.mapWidth, ground.mapHeight).candidates,
    flanks: flankPointsFrom(home, objective, suspected, at),
    assaultPosition: assaultPointFrom(home, objective, suspected, at),
    assaultPlaces: assaultPlacesFrom(infantry.map((u) => u.position), objective, suspected, at),
    planned,
    platoons: [...new Set(g.units.filter((u) => u.side === side && u.kind !== "command").map((u) => platoonKey(u.id)))],
    forces: forces.map((u) => u.id),
    weapons: triggerWeaponsOf(g, side),
  };
}

export class OrderedAttacker {
  readonly asked: AskedAttacker;
  /** What the order did not speak to, answered by the intent (decision 128). */
  readonly notes: IntentNote[];
  private readonly task: DrillTask;
  private state = new DrillState();
  private readonly drill: SquadDrill;
  /** Where the company is sent — the centre of the objective its order draws, else where the tasking put the enemy — and where it started: what its lines are drawn from. */
  private readonly objective: Point;
  private readonly startLine: Point;

  /**
   * Plans what the runner plans before its first turn, in this order: the
   * order's planning answers (scouts, posts, where to wait, the priority
   * target), then the fire plan's points registered and the caches where the
   * squads start, then the breach squads named. Throws `OrderRefused` if the
   * order does not play, before anything is journaled. With `restoreWith` (a
   * saved battle, `restore`) none of that is done again: it is in the
   * recording, and the company's memory is put back instead.
   */
  constructor(
    g: Game,
    readonly side: Side,
    readonly order: CompanyOrder,
    ground: { mapWidth: number; mapHeight: number },
    brief?: string,
    reserves: readonly string[] = [],
    drill: SquadDrill = ORDERED_DRILL,
    restoreWith?: OrderedSnapshot,
  ) {
    this.drill = drill;
    const defender = side === "RED" ? "BLUE" : "RED";
    // An objective drawn on the chart is where the company is sent: its plan — fire, scouts, flanks — is made round the outline's centre (decision 134).
    const objective = restoreWith ? { ...restoreWith.objective } : (orderObjective(order) ?? briefedObjective(g, side, defender, undefined, reserves));
    const plan = attackerPlan(objective);
    const own = g.units.filter((u) => u.side === side && u.kind !== "command");
    // The start line as the order was given: the company has moved since.
    const startLine = restoreWith ? { ...restoreWith.startLine } : own.length ? centre(own) : objective;
    this.objective = objective;
    this.startLine = startLine;
    // A force out of the fight is still in the game, so a saved order is checked against the same platoons it was given to.
    const platoons = [...new Set(own.map((u) => platoonKey(u.id)))];
    const decide = orderDecider(order, platoons, own.map((u) => u.id), triggerWeaponsOf(g, side));
    if (restoreWith) decide.notes.push(...restoreWith.notes.map((n) => ({ ...n })));
    this.notes = decide.notes;
    const companyGround = {
      // The ground as it stands, buildings brought down included (decision 76).
      get terrain() {
        return g.terrain;
      },
      width: ground.mapWidth,
      height: ground.mapHeight,
    };
    // The planning questions first: they read the ground and the side's forces, not its fire plan or caches,
    // and a decider that throws here leaves nothing journaled (no targets registered twice on a second try).
    this.asked = new AskedAttacker(g, side, objective, startLine, plan, companyGround, decide, brief, {}, restoreWith?.asked);
    if (restoreWith) {
      // A save from before the order's target reference points were registered (they were drawn only):
      // its battle has none of them, so it is a battle under other rules, refused (`doesNotReplay`).
      // Every tube the side registered the plan on before the battle: the tubes it had then, not those still free.
      for (const w of new Set(g.registeredTargets.filter((r) => r.side === side).map((r) => r.weapon)))
        for (const t of orderTargetReferencePoints(order))
          if (!g.registeredTargets.some((r) => r.side === side && r.weapon === w && r.at.x === t.x && r.at.y === t.y))
            throw new Error(`target reference point (${t.x}, ${t.y}) is not registered for ${w}: a save from before it was`);
    }
    if (!restoreWith) {
      // The order's target reference points beside the plan's own (decision 134, step 4).
      for (const w of tubesOf(g, side)) for (const t of [...plan.planned, ...orderTargetReferencePoints(order)]) g.registerTarget(side, w, t);
      placeCaches(g, side);
      designateBreachSquads(g, side, drill, (u) => this.asked.company.isScout(u));
    }
    // The order's measures as the drill reads them (decisions 130-132 and 134): the form's, on the line from the
    // start line through the objective, and the chart's, where they were drawn.
    const measures = orderTask(order, startLine, objective);
    this.task = { side, attacking: true, objective, extent: { width: ground.mapWidth, height: ground.mapHeight }, ...measures };
    // Where the order holds the assault: not part of a save, so set again on a restore.
    this.asked.company.setHoldLine(orderHoldLine(measures));
    this.asked.company.setDrawnAssaultPosition(!!measures.assaultPosition);
    this.asked.company.setDeploymentLine(orderDeploymentLine(measures));
    this.asked.company.setAttackByFire(Object.keys(measures.attackByFirePositions ?? {}));
    this.asked.company.setTriggerLines(orderTriggerLines(order, startLine, objective));
    this.asked.company.setFscms(orderFscms(order, startLine, objective));
    if (restoreWith) {
      this.state = DrillState.restore(restoreWith.drill);
      // The line the player last redrew (decision 134, step 3), and where granted requests have moved it since (decision 132).
      const last = this.state.boundaryRedraws[this.state.boundaryRedraws.length - 1];
      if (this.task.boundary && last) this.task.boundary = boundaryOfRedrawn(last, this.startLine);
      if (this.task.boundary) this.task.boundary.shiftWestM = restoreWith.boundaryShiftWestM ?? 0;
      // A battle saved between the movement phase and combat resumes into combat, which reads the turn's orders off the task.
      this.task.company = this.asked.company.currentOrders(g, { asked: true });
    }
  }

  /**
   * What the company carries from turn to turn, as plain data, so a saved
   * battle resumes with the same company: the order, where its lines were
   * drawn from, the questions' memory, the order's intent notes, the drill's
   * memory and the boundary as it now runs.
   */
  snapshot(): OrderedSnapshot {
    return {
      side: this.side,
      order: JSON.parse(JSON.stringify(this.order)) as CompanyOrder,
      objective: { ...this.objective },
      startLine: { ...this.startLine },
      asked: this.asked.snapshot(),
      notes: this.notes.map((n) => ({ ...n })),
      drill: this.state.snapshot(),
      ...(this.task.boundary ? { boundaryShiftWestM: this.task.boundary.shiftWestM } : {}),
    };
  }

  /** The company a saved battle left, on the game replayed from its recording. Throws `OrderRefused` if the saved order no longer plays. */
  static restore(g: Game, snap: OrderedSnapshot, ground: { mapWidth: number; mapHeight: number }, brief?: string, drill: SquadDrill = ORDERED_DRILL): OrderedAttacker {
    return new OrderedAttacker(g, snap.side, snap.order, ground, brief, [], drill, snap);
  }

  /** Every phase's resolved fire, so the company is told what its mortars did (`AskedAttacker.heard`). */
  heard(res: IndirectFireResult[] | undefined): void {
    this.asked.heard(res);
  }

  /** The targeting phase: the order's fire. */
  targeting(_g: Game): void {
    this.asked.targeting();
  }

  /** The movement phase: the order's answers for the turn, then the drill carrying them out. */
  movement(g: Game, report?: DrillReport): void {
    this.task.company = this.asked.movement(g.turn, this.state);
    drillMovement(g, this.task, this.drill, this.state, report);
  }

  combat(g: Game, report?: DrillReport): void {
    drillCombat(g, this.task, this.drill, this.state, report);
  }

  /** The phase lines that wait for the commander's word, and whether the company has halted at each yet (decision 134, step 4). */
  linesOnOrder(): { line: number; name: string; halted: boolean }[] {
    return phaseLinesOnOrder(this.task, this.state);
  }

  /** The commander's word: the halt at the `line`th phase line is released. Undefined where it waits for none. */
  releaseLine(g: Game, line: number): PhaseLineEvent | undefined {
    return releasePhaseLine(g, this.task, this.state, line);
  }

  /** The order's trigger lines crossed so far, in order (decision 134, step 4): its own side's to be told. */
  get triggerLineEvents(): readonly TriggerLineEvent[] {
    return this.asked.company.triggerEvents;
  }

  /** Everything that has happened at the order's phase lines, in order (decision 134, step 4). */
  get phaseLineEvents(): readonly PhaseLineEvent[] {
    return this.state.phaseLineEvents;
  }

  /** The request waiting on the commander to redraw the boundary, the earliest first (decision 132). */
  pendingRequest(g?: Game): BoundaryRequest | undefined {
    if (g) pruneBoundaryRequests(g, this.task, this.state);
    return [...this.state.boundaryRequests.values()].sort((a, b) => a.turn - b.turn || a.platoon.localeCompare(b.platoon))[0];
  }

  /** Whether `platoon`'s request can be granted at all, and whether only partly: the neighbours' lane may not let the line move. */
  grantable(g: Game, platoon: string): { partly: boolean } | undefined {
    const r = boundaryRedraw(g, this.task, this.state, platoon);
    return r ? { partly: r.partly } : undefined;
  }

  /** The commander's answer to `platoon`'s request. */
  answer(g: Game, platoon: string, grant: boolean): BoundaryAnswer | undefined {
    return answerBoundaryRequest(g, this.task, this.state, platoon, grant);
  }

  /** Every request answered, in order: what changed the order (decision 126). */
  get boundaryAnswers(): readonly BoundaryAnswer[] {
    return this.state.boundaryAnswers;
  }

  /** The boundary in force as a line with its sides (`boundaryAsDrawn`): for the battle map. Undefined with none. */
  boundaryInForce(): { line: Point[]; left: string[]; right: string[] } | undefined {
    return this.task.boundary ? boundaryAsDrawn(this.task.boundary) : undefined;
  }

  /**
   * The boundary as it ran from each turn it changed, for the debrief's map (decision 134): as the order drew it (turn 0),
   * then after each request granted by the game's sideways move and each line the player redrew. Rebuilt from the order,
   * the answers and the redraws, the only two ways it changes (`answerBoundaryRequest`, `redrawBoundary`). A turn's
   * answers come as it opens, a request answered by a redraw in its place among them; a line redrawn unasked comes at a
   * pause after them. Empty with no boundary.
   */
  boundaryHistory(): BoundaryOnTurn[] {
    let b = orderTask(this.order, this.startLine, this.objective).boundary;
    if (!b) return [];
    const out: BoundaryOnTurn[] = [{ turn: 0, ...boundaryAsDrawn(b), redrawn: false }];
    let redrawn = false;
    const redraws = [...this.state.boundaryRedraws];
    const take = (r: BoundaryRedrawn, turn: number) => {
      redraws.splice(redraws.indexOf(r), 1);
      b = boundaryOfRedrawn(r, this.startLine);
      redrawn = true;
      out.push({ turn, ...boundaryAsDrawn(b), redrawn });
    };
    const turns = [...new Set([...this.state.boundaryAnswers.map((a) => a.turn), ...redraws.map((r) => r.turn)])].sort((x, y) => x - y);
    for (const turn of turns) {
      for (const a of this.state.boundaryAnswers.filter((x) => x.turn === turn)) {
        if (a.redrawn) {
          const r = redraws.find((x) => x.turn === turn && x.platoon === a.platoon);
          if (r) take(r, turn);
        } else if (a.granted && a.to !== b.shiftWestM) {
          b = { ...b, shiftWestM: a.to };
          out.push({ turn, ...boundaryAsDrawn(b), redrawn });
        }
      }
      for (const r of redraws.filter((x) => x.turn === turn)) take(r, turn);
    }
    return out;
  }

  /** Every boundary the player redrew, in order (decision 134, step 3). */
  get boundaryRedraws(): readonly BoundaryRedrawn[] {
    return this.state.boundaryRedraws;
  }

  /**
   * The line the player starts a redraw from (decision 134, step 3): answering
   * `platoon`'s request, where the game would grant it — the line moved
   * sideways as "grant as suggested" moves it — or as it runs now where it
   * cannot; unasked, as it runs now. Undefined with no boundary.
   */
  suggestedRedraw(g: Game, platoon?: string): { line: Point[]; left: string[]; right: string[] } | undefined {
    const b = this.task.boundary;
    if (!b) return undefined;
    const to = platoon !== undefined ? boundaryRedraw(g, this.task, this.state, platoon)?.to : undefined;
    return boundaryAsDrawn(to === undefined ? b : { ...b, shiftWestM: to });
  }

  /** The player's redrawn boundary put in force, answering `platoon`'s request or unasked (decision 134, step 3). */
  redraw(g: Game, drawn: { line: readonly Point[]; left: readonly string[]; right: readonly string[] }, platoon?: string): BoundaryAnswer | undefined {
    return redrawBoundary(g, this.task, this.state, drawn, this.startLine, platoon);
  }

  /** The boundary as it now runs, for the map — a drawn one's every bend; undefined with none. */
  boundaryLine(): Point[] | undefined {
    return this.task.boundary ? boundaryPath(this.task.boundary) : undefined;
  }

  /**
   * Whether the boundary is a drawn line — drawn on the chart, or redrawn by
   * the player (decision 134, step 3) — and whether a request granted as the
   * game suggests has moved it sideways from where it was last drawn.
   */
  get boundaryDrawn(): { moved: boolean } | undefined {
    const b = this.task.boundary;
    return b?.line ? { moved: b.shiftWestM !== 0 } : undefined;
  }
}

/** {@link OrderedAttacker} as plain data, for a saved battle. */
export interface OrderedSnapshot {
  side: Side;
  order: CompanyOrder;
  objective: Point;
  startLine: Point;
  asked: AskedSnapshot;
  notes: IntentNote[];
  drill: DrillStateSnapshot;
  /** How far granted requests have moved the boundary (`Boundary.shiftWestM`); absent with no boundary. */
  boundaryShiftWestM?: number;
}
