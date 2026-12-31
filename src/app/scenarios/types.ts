import type { Game } from "../../engine/index.js";

/**
 * A battle the app can play: a game with its forces already on it, and the
 * extent of the ground it is laid on.
 *
 * It lives here rather than beside the demo because the scenarios in this
 * directory are **generated** — `tools/make-scenario.py` writes one from a
 * JSON spec — and a generated module must not have to import the thing that
 * imports it.
 */
export interface Scenario {
  game: Game;
  /** Map extent in metres. */
  mapWidth: number;
  mapHeight: number;
  title: string;
  /**
   * The squads held back as their platoon's reserve (rules decision 60): each
   * holds its own position until one of its platoon's forward positions is
   * lost, then retakes it by the drill (`counterattack` in `drill.ts`). Read
   * by whatever scripts the defence; a player commands his reserve himself.
   */
  reserves?: readonly string[];
}

/**
 * A battle as the scenario picker offers it: enough to choose by, and a way
 * to build it. Generated beside the builder from the same spec; the title and
 * the extent are written into both, and `scenarioCatalogue.test.ts` pins that
 * the card and the battle it builds agree.
 */
export interface ScenarioListing {
  /** The spec's slug; also what `?scenario=` names. */
  id: string;
  title: string;
  /**
   * Read by both players before either has taken a side, so it is a tasking —
   * who attacks, who holds, where — and never what a side would have to find
   * out for itself.
   */
  brief: string;
  /**
   * The map edge the attackers come from, as the defender's brief gives it:
   * the likely avenue of approach the defence is planned on (ATP 3-21.10),
   * never where the attackers stand. Absent: a battle with no defence's order.
   */
  approach?: "north" | "south" | "east" | "west";
  /** What each side's briefing says that the battle cannot (`briefing.ts`): its ground, enemy, higher and mission. */
  briefing: BriefingSpec;
  mapWidth: number;
  mapHeight: number;
  build: (seed?: number) => Scenario;
}

/** What only judgement can say, for one side. */
export interface SideBriefingText {
  /** 1b: what higher's intelligence knows of the enemy: size, kind, where, what it is likely to do. */
  enemy: string;
  /** 1c: higher's own mission, and the forces beside this side's. */
  higher: string;
  /** 3a: higher commander's intent: its purpose and end state. */
  intent: string;
  /** 2: the side's mission: who, what, where, and why. The deadline is added from the battle. */
  mission: string;
}

/** A scenario's written part of both sides' briefings. */
export interface BriefingSpec {
  /** 1a: the ground, as both sides know it (they hold maps of it). */
  terrain: string;
  BLUE: SideBriefingText;
  RED: SideBriefingText;
}
