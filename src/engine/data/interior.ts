import { EYE_HEIGHT, OBJECT_HEIGHT_M } from "./terrain.js";

/**
 * The inside of a building (README, rules decision 96): closed terrain is
 * fought soldier by soldier on a floor plan generated from the footprint,
 * because the map gives an outline and nothing inside it. These are the
 * generator's figures. Doctrine gives none of them, so every one is **ours**
 * (⚠️), set from typical construction and to be checked against the local
 * building types when the resolver is measured (docs/urban-design.md).
 */

/**
 * The side of a grid cell, in metres. A man's width: the cost prototype
 * measured 0.25 m at three times the cost and buying nothing doctrine asks
 * for (docs/balance.md, *What a fight inside a house costs*). Ours.
 */
export const INTERIOR_CELL_M = 0.5; // ours (⚠️), measured on cost

/** One storey's height, in metres — the same figure `tools/fetch-osm.py` turns `building:levels` into. */
export const STOREY_HEIGHT_M = 3; // ours (⚠️), as fetch-osm.py's STOREY_M

/**
 * Storeys of a building whose map gives no height: the building default's
 * 6 m (decision 15), two storeys (author, 2026-10-15, design accepted).
 */
export const DEFAULT_STOREYS = Math.max(1, Math.round(OBJECT_HEIGHT_M.building / STOREY_HEIGHT_M));

/** The most storeys a generated building is given, whatever its height. */
export const MAX_STOREYS = 30; // ours — a tower block, not a skyscraper

/**
 * How rooms are cut. A region is split while its longer side exceeds
 * `maxSideM`, and never so that a room's side falls under `minSideM`:
 * rooms of 3 to 6 m, a typical dwelling's bedroom to living room. Ours.
 */
export const ROOM = {
  minSideM: 3, // ours (⚠️)
  maxSideM: 6, // ours (⚠️)
} as const;

/**
 * The stairwell: the same rectangle on every storey, so the floors join
 * there. The usual flight of a house, 2 by 3 m, or 2 by 2 m where that
 * will not fit. Ours.
 */
export const STAIRWELL_M = [
  { w: 2, h: 3 },
  { w: 3, h: 2 },
  { w: 2, h: 2 },
] as const; // ours (⚠️)

/** A window about every 3 m of outside wall (ATP 3-06.11 gives no spacing). Ours. */
export const WINDOW_SPACING_M = 3; // ours (⚠️)

/** Doors to the street on the ground floor: a front door. Ours. */
export const OUTSIDE_DOORS = 1; // ours (⚠️)

/**
 * The fight inside (decision 96): figures for the resolver, `interior/resolver.ts`.
 * Doctrine describes the room fight — "very close (within 10 meters) and very
 * fast (with targets exposed for a few seconds only)", TC 3-21.76 (2025),
 * para 11-20 — but gives no hit chance, reaction time or pace in numbers, so
 * **every figure here is ours** (⚠️) and is what the measurement against
 * doctrine's clearing times and casualties judges (docs/urban-design.md).
 */
export const CLOSE_QUARTERS = {
  /** One tick, in seconds: a turn (decision 40) holds `TURN_SECONDS / tickSeconds` of them. */
  tickSeconds: 1, // ours
  /**
   * A man's chance to hit, a second, by distance in metres: the document's
   * small arms give 30% a minute at 100 m; a man in a room shoots a man he
   * can see at a few metres. Ours (⚠️), the figure to measure first.
   */
  hitBySecond: [
    { maxRangeM: 5, chance: 0.5 },
    { maxRangeM: 10, chance: 0.35 },
    { maxRangeM: 20, chance: 0.2 },
    { maxRangeM: Infinity, chance: 0.1 },
  ],
  /** Against a man in a prepared position (a loophole, a barricade): the document's cover reading, halved. Ours. */
  coverFactor: 0.5, // ours (⚠️)
  /**
   * Seconds from first seeing a man to firing at him, unless already
   * watching the doorway he came through. The fatal funnel (ATP 3-06.11
   * (2024), paras C-24, C-39) is this second. Ours.
   */
  reactionSeconds: 1, // ours (⚠️)
  /** A brisk walk (ATP 3-06.11, para C-71), metres a second. Ours. */
  walkMps: 1.5, // ours (⚠️)
  /**
   * Seconds to take a flight of stairs, one storey, by direction (the
   * author's top-down ruling, 2026-10-16): up "places heavy demands on
   * Soldiers' muscular and cardiovascular endurance" (ATP 3-06.11 (2024),
   * para C-103); down "is less physically demanding" (para C-30). Ours.
   */
  stairUpSeconds: 6, // ours (⚠️)
  stairDownSeconds: 3, // ours (⚠️)
  /**
   * A grenade thrown into a room: each man in it is caught at the
   * document's 30% (הסתערות) times decision 77's enclosed-room factor, 2.5,
   * and a man it does not hit is stunned for `stunSeconds`. The thrower is
   * hit at the document's 5%. Ours: the stun and the multiplication.
   */
  stunSeconds: 2, // ours (⚠️)
  /** Grenades a man carries into the building. Ours: the document leaves ammunition to backlog 12. */
  grenadesEach: 2, // ours (⚠️)
  /**
   * Seconds a team spends in a room it has taken before the next: the
   * drill's "CLEAR", security posted, the leader's check and the marking
   * (TC 3-21.76 (2025), 07-SQD-D9509, steps 7–9). Ours.
   */
  consolidateSeconds: 20, // ours (⚠️)
  /**
   * The methodical search of a room taken, by its floor area: caches,
   * crawl spaces, the back-clearing doctrine asks for ("UO building
   * clearing is not fast", ATP 3-06.11 (2024), para 3-8). **The author's
   * ruling, 2026-10-16**: sized so a two-storey house **nobody holds**
   * takes a squad **about 20 minutes**, with the fighting adding to it (one
   * defender about 32, accepted the same day) — the low
   * end of the real data (Fallujah's "80 to 100 houses a day with a
   * platoon or a company-sized element", 1SG Smith, *Eyewitness to War*
   * Vol. II, pp. 199–200; an ARL Ranger squad about 30 minutes a 3–4 room
   * section). The figure itself is ours, set by `npm run interior-sim`
   * (docs/balance.md).
   */
  searchSecondsPerM2: 3.5, // ours (⚠️), calibrated 2026-10-16: 20.4 min, the demo map's median house, nobody holding it
  /**
   * What a firefight inside costs in time beyond its shots (the author,
   * 2026-10-16: "reorganising after contact and moving casualties out — so
   * defended houses take longer, toward the 60 minutes the data shows").
   * Doctrine names the steps — consolidate and reorganize after contact
   * (ATP 3-21.8 (2024), paras 4-116, 4-117), casualties brought back to a
   * casualty collection point (ATP 3-06.11 (2024), paras 4-36, 4-37) — and
   * times neither. Both figures are ours, set by `npm run interior-sim`
   * against the real data's 20–60 minutes (docs/balance.md).
   *
   * - `reorganiseSeconds`: a room taken under fire is held this much longer
   *   than a quiet one — ammunition shared out, the men counted, the
   *   leader's report.
   * - `casualtySeconds`: each man of a team put out halts the team this
   *   long — first aid where he fell, and carrying him back out of the
   *   building.
   */
  reorganiseSeconds: 300, // ours (⚠️), 2026-10-16: three prepared defenders take a squad 56.5 min
  casualtySeconds: 600, // ours (⚠️), 2026-10-16: with the search, an empty house still 20 min
  /**
   * Top-down's costs (the author's ruling, 2026-10-16; ATP 3-06.11 (2024),
   * para C-30: roof access is needed and "force size is more limited").
   * Getting the first man onto the roof by an adjacent roof, a ladder or a
   * vehicle; then one team at a time through the hatch, the next only once
   * the stair room is held and this long after the last. Ours.
   */
  roofAccessSeconds: 180, // ours (⚠️)
  roofTeamIntervalSeconds: 120, // ours (⚠️)
  /**
   * A man put out above floors not yet cleared is harder to get out: his
   * team is halted this many times as long (C-30: "more difficult for the
   * clearing element to get support from the outside"). Ours.
   */
  casualtyAboveUnclearedFactor: 1.5, // ours (⚠️)
  /**
   * How long a defender caught unready stays so, in seconds: the man who
   * sees an enemy come through a way he was not watching. While unready he
   * is hit and fires by decision 85's figures (`UNREADY`). Ours: the
   * seconds — with the 1 s reaction he cannot fire the first, so the ×0.4
   * falls on his first shot, and the ×1.5 on what he takes meanwhile.
   */
  unreadySeconds: 2, // ours (⚠️)
  /** The longest a fight inside runs before it is called a standoff, in seconds. */
  maxSeconds: 3 * 60 * 60, // ours, accepted by the author 2026-10-20 ("long enough") — past doctrine's 90 minutes unsupported
} as const;

/**
 * A tunnel's plan (README decision 137; docs/underground-design.md). Every
 * figure is ours (⚠️): ATP 3-21.51 names the mobility classes (para 1-42) but
 * gives no widths.
 */
export const TUNNEL = {
  /** The widths a passage of each mobility is drawn between, in metres, when its leg gives none. */
  widthM: {
    restricted: [0.6, 0.9],
    semiRestricted: [1, 1.5],
    unrestricted: [2, 3],
  },
  /**
   * How far from a junction, a turn or a chamber's mouth the passage is cut
   * into the next segment, in metres. A segment is the plan's room: the space
   * a team clears and holds before the next (the house's room, decision 96).
   */
  cutM: 2,
  /** Rock left round the network, in cells, so every passage has walls. */
  marginCells: 2,
  /** A wandering leg's turns: how many, and how far each swings aside, as a share of the leg. */
  wanderTurns: [1, 2],
  wanderShare: 0.12,
} as const;

/**
 * Trenches (decision 137, question 14 (c)): the map's cover until a force
 * assaults into one, then a grid of their own, as a house is.
 */
export const TRENCH = {
  /** A leg's width, in metres, when the map gives none. ⚠️ Ours: the corpus gives a fighting position's depth, not a trench's width. */
  widthM: 1,
  /**
   * How far from a trench's line a force is in it, in metres: a force is a
   * point on the map, its men along the trench either side of it. ⚠️ Ours:
   * the reach of an object's cover (`OBJECT_COVER_REACH_M`).
   */
  reachM: 3,
  /**
   * The cover a force in it has on the map: a position dug in, the last
   * level digging reaches (decision 12; "armpit deep", TC 3-90.10 (2026),
   * para 4-19).
   */
  cover: "full",
  /**
   * A man's eye above the ground in it, fighting: over the parapet of a
   * position dug "armpit deep" (TC 3-90.10 (2026), para 4-19), seen and
   * firing as a force behind full cover is (`EYE_HEIGHT.fullCover`). ⚠️ Ours.
   */
  eyeM: EYE_HEIGHT.fullCover,
} as const;

/**
 * Movement under the map (decision 137, question 5 (c)): a force goes down a
 * portal its side knows and comes up another, unseen, along a tunnel it may
 * pass. Doctrine gives the danger, not a pace ("Soldiers may need to crawl or
 * walk single file", ATP 3-21.51, para 1-11); every figure here is ours (⚠️).
 */
export const TUNNEL_MOVE = {
  /** Metres a second along a passage of each mobility: a crawl, single file, an easy walk. */
  mps: {
    restricted: 0.25,
    semiRestricted: 0.5,
    unrestricted: 1,
  },
  /** A force that fires within this of its own portal shows the enemy it fired at where the portal is (question 4). */
  fireFromM: 5,
  /** The enemy sees men come up a portal from this far, given a line to it: a moving force's sighting range (`MOVEMENT_PROFILES.normal`). */
  seenEmergingM: 300,
} as const;

/**
 * The passage drill (decision 137; docs/underground-design.md, step 3): how a
 * team clears a tunnel, where it differs from a house's room by room.
 */
export const TUNNEL_DRILL = {
  /** "At least a two Soldier team" holds each control point (ATP 3-21.51, para 5-19). */
  controlPointMen: 2,
  /** The men a team keeps to clear on: the lead and his #2 (paras 5-1, 5-8). */
  keepClearing: 2,
  /** "the point man moves about 10 meters in front of the team leader. Other squad members maintain 5-meter intervals" (ATTP 3-06.11, para 7-242). */
  pointLeadM: 10,
  intervalM: 5,
  /** The #2 at the lead's back, in metres: ours (⚠️). */
  numberTwoM: 1,
} as const;

/**
 * Darkness below (decision 137, question 8): a tunnel has no light but what
 * men bring. "night vision equipment, which intensifies ambient light, cannot
 * 'see' in no-light conditions" (ATP 3-21.51, para 1-32); "Soldiers can use
 * thermal imagers in complete darkness" (para 6-99); in a tunnel, "use an
 * infrared source or white light" (ATTP 3-06.11, para 7-234). Every range is
 * ours (⚠️); a house is lit and sees as before.
 */
export const TUNNEL_DARK = {
  /** Close enough to hear and touch a man, with nothing to see by. */
  touchM: 1.5,
  /** How far a thermal imager picks out a man (and not a cold charge). */
  thermalM: 40,
  /** How far night vision sees by its own infrared source. */
  infraredM: 25,
  /** How far a white light shows what it falls on; the man who carries it is shown at any range. */
  whiteLightM: 30,
  /**
   * What each side brings when its plan says nothing: the clearing force's
   * night vision with its infrared (paras 6-100, 6-102); the defender, his
   * own white light, the light of his tunnel, which shows him as it shows
   * them. ⚠️ Ours, the defender's, by inference: technical intelligence is
   * to find out the "Threat use of power and lighting systems" (para 6-53),
   * so a threat lights its tunnels. In his own dark, with nothing, he saw no
   * one beyond touch and never put an attacker out, so the darkness alone
   * decided it.
   */
  kit: {
    attacker: { optics: "nightVision", lamp: "infrared" },
    defender: { optics: "none", lamp: "white" },
  },
} as const;

/**
 * A grenade or a charge below (decision 137, question 9): the blast runs along
 * the passage and finds both sides. It "travel[s] along walls and around
 * corners" (ATP 3-21.51, pdf p. 175) and is "neither absorbed nor attenuated
 * by the environment" (para A-4). The distances are along the passage, ours (⚠️).
 */
export const TUNNEL_BLAST = {
  /**
   * How far into the segment ahead a grenade is thrown: far enough that the
   * team at the cut is stunned, not hit — unless the segment is shorter, when
   * it goes off at its far end and nearer them.
   */
  throwM: 10,
  /** Within this, the enclosed space's full chance of a hit (`ENCLOSED_BLAST_FACTOR` on the document's 30%). */
  fullM: 3,
  /** Within this, half of it. */
  woundM: 8,
  /** Within this, stunned if not hit. */
  stunM: 20,
} as const;

/**
 * A bunker above ground (decision 137, question 13 (a)): one room, its exit
 * on the face it is drawn with, and loopholes ("an aperture", ATP 3-21.71,
 * Knock Out a Bunker, drill 07-SQD-D9406, step 6e) round its other faces.
 */
export const BUNKER = {
  /** One loophole every this far along a face, in metres. Ours (⚠️): closer than a house's windows. */
  loopholeSpacingM: 1.5,
  /**
   * The blind spot (Knock Out a Bunker, step 6c: the assault team "moves to a
   * blind spot"): no loophole looks out of the exit's face, so its men fire at
   * nothing within 45° either side of the way the exit faces: the arc as its
   * cosine, so no device's trigonometry decides it. Ours (⚠️): the arc.
   */
  blindCos: Math.SQRT1_2,
  /**
   * A buried bunker (the author, 2026-12-31): how near its portal a force
   * below is in it, at the loopholes. Ours (⚠️): about a chamber's half-width.
   */
  buriedReachM: 3,
} as const;

/**
 * Booby traps below (decision 137, question 11): the defender's charges at the
 * portals and junctions, where doctrine puts them ("near openings and hallway
 * junctions", ATP 3-21.51, para 5-14), found by the map's rule for a hidden
 * charge: 30% within 20 m at a walk (`MOVEMENT_PROFILES.normal`), once a man
 * a trap, by what he can see by (not a thermal imager: a charge is cold).
 */
export const TUNNEL_TRAPS = {
  /** A trap found is made safe or marked and passed: the team halts this long. Ours (⚠️). */
  clearSeconds: 60,
  /** Its blast: a grenade's along the passage, times this. Ours (⚠️): an anti-personnel charge, not a hand grenade. */
  blastFactor: 1.5,
} as const;
