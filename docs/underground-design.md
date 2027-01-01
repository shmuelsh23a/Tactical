# Underground and trenches: the design (2026-12-31)

The roadmap's *Underground infrastructure* (README backlog 5: "tunnels,
bunkers, subterranean movement & detection") and urban-design.md's *Order
of work* step 6, *Trenches and tunnels*. **Built since, step by step:
each step's section in *Order of work* says what was built and measured.** The
author asked on 2026-12-31 for **a design first**: doctrine, then the
questions for his rulings, then code, the way the urban work began. Every
figure and every choice not quoted from doctrine is marked ⚠️ ours. The
quotes were found by text search in the corpus (`tools/doctrine.py`,
release 20261009-211022). Where a citation has no paragraph number, it gives
the table or drill step, as urban-doctrine.md does.

Manuals used: ATP 3-21.51 (2019) *Subterranean Operations* (the main one);
ATTP 3-06.11 (2011), Section VII *Subterranean Operations*; ATP 3-06.11
(2024); ATP 3-06 (2022); ATP 3-21.71 (2024), Appendix C, for the trench and
bunker drills; ATP 3-21.8 (2024) and ATP 3-21.10 (2026) for a line each.

## The rulings so far

- ✅ **Decision 96** (the author, 2026-10-15): "Fighting in closed terrain
  (trenches, houses, under ground) should be simulated to the soldier
  level … in a manner similar to 'Door Kickers 2'". At squad and platoon
  the player goes "into a separate screen when the force is going into a
  house/trench"; at company and above the system calculates it "without
  generating the graphics".
- ✅ **Design first** (the author, 2026-12-31): underground is designed
  from doctrine, with the questions for him, before any code.
- ✅ **The sixteen questions, all as recommended** (the author, 2026-12-31:
  "All as recommended"): every answer under *What it has to settle* below
  is the recommended one, and is now his. The figures inside them (paces,
  ranges, the finding chances, the turn's delay, the sealing time, the
  blast's factor) stay ⚠️
  ours until measured: he ruled the choices, not the numbers.
- ✅ **Two follow-ups for step 8** (the author, 2026-12-31, choosing
  between options we put to him; what follows each quote is the option's
  own text, which he chose). A basement: "A real storey of the house" —
  rework the room fight so a storey can lie below the ground floor, and
  the house drill clears it like any other storey, stairs and all (over
  "the tunnel's first room"). A buried bunker: "Fires out, drill goes in"
  — its men below fire onto the map through loopholes round the portal,
  from full cover and out of HE's reach, with a blind spot as on the
  surface bunker; firing shows the portal; the assault throws a grenade
  in through the aperture before going in, as Knock Out a Bunker does,
  though grenades are otherwise not used below unless planned.

His follow-up answers of 2026-10-15 (plans randomised, the commander only
plans, the defender the same, inside and outside coupled) were given about
houses. ⚠️ Ours: that they hold underground too. This design assumes so;
the author's "all as recommended" took question 1's answer for the first
of them (drawn by hand first, the seed after).

## What doctrine says

### Kinds of subterranean space

ATP 3-21.51 sorts every space below ground into three categories (Table
1-1, pdf p. 21):

| Category | Subcategories | Examples |
|---|---|---|
| 1. Tunnels, caves and natural cavities | rudimentary ("Lack of shoring"), sophisticated ("Shoring; basic amenities") | hand-dug tactical tunnels, caves |
| 2. Urban subsurface systems | substructures, civil works | "Basements, parking garages"; "Subways, sewers, aqueducts" |
| 3. Underground facilities (military) | shallow (< 20 m overburden), deep (> 20 m) | "Silos, bunkers"; "Military bases" |

- A system mixes them: "a rudimentary tunnel may utilize a natural cave
  opening … which may lead to a deep underground facility" (para 1-49).
- Nonstate threats "are limited in their capability to build underground
  facilities (category 3). They can repurpose" categories 1 and 2: "Taliban
  caves in Afghanistan, Hezbollah tunnels, and fortified urban areas
  controlled by Hamas" (para 2-6).
- A bunker is a fighting work, not a shelter: "The purposes of military
  bunkers fall under the operations category", which includes a
  "reinforced defensive network of bunkers, tunnels, and fighting
  positions" (para 1-3). "Basement bunkers" are a shallow underground
  facility (para 1-48).
- Terms (Table 1-2): a **tunnel** is "open to the surface at both ends"; a
  **drift** "does not open to the surface on both ends"; a **portal** is
  "the mouth of a cave or tunnel"; a **shaft** is "often vertical".
- **Mobility** is labelled by size (para 1-41): *restricted*, where
  "Soldiers may need to crawl or walk single file"; *semi-restricted*, "one
  or two abreast … similar in size to those found in buildings"; and
  *unrestricted*, "wider than two Soldiers abreast with tactical spacing".
- In towns: basements, garages, subways, utility tunnels, sewers and storm
  drains (ATP 3-06.11 (2024), para 1-35). "Sanitary sewers … are normally
  too small for troop movement"; storm sewers "are often large enough"
  (ATTP 3-06.11 (2011), para 7-220). Subways may be cleared "in the same
  manners as in hallways" (para 7-222). Basements "may contain entrances
  to tunnels" (para 5-97).

### Doctrine's first answer: stay out

- "As a general premise, U.S. forces should avoid entering and operating
  in subterranean environments when possible" (ATP 3-21.51, para 3-1).
  "Attackers should avoid entering subterranean areas unless necessary,
  preferring to instead to seal, guard, or otherwise bypass entrances;
  however, they will likely have to clear them eventually" (ATP 3-06.11,
  para 3-21).
- The commander has five options to mitigate a facility: "Bypass.
  Neutralize. Control. Contain. Clear." (ATP 3-21.51, para 3-40). Figure
  3-2 ranks them by time and combat power, from bypass (low) to clear
  (maximum).
  - **Bypass**: report the portal and go on (paras 4-8, 4-23).
  - **Neutralize**: "overwatch and blocking positions on all known portals"
    (para 4-24).
  - **Control**: elements around each portal, to seize or secure it
    (para 4-25).
  - **Contain**: a security element holds the cordon while a sealing
    element "uses explosives to collapse the portal, engineer support to
    block the entrances with earthen material, or welding equipment"
    (paras 4-26 to 4-28).
  - **Clear**: "the most time and resource intensive of the five options"
    (para 4-30).
- Before a breach comes a **tactical call out**: "The preferred method is
  always enemy capitulation" (para 4-102). Sealing portals and ventilation
  shafts "may force the occupants of the facility to leave or surrender"
  (para 4-104).

### Finding them

- First contact is by fire or by sight of "entry portals or ventilation
  shafts". A unit near one should "always assume they are in visual contact
  with the facility" (para 4-17). Well-camouflaged portals "may go
  undetected until they initiate contact with the unit's main body" (para
  3-34).
- Indicators of a portal: worn handholds on trees, small trails, cut trees,
  "Air holes. Smoke. Mechanical sounds from generators. Dead or discolored
  vegetation. Soil discoloration. Ventilation shafts" (para 4-19). In
  towns: "Sewer, storm drain, or utility grates or manhole covers", and
  "Enemy contact where the enemy withdraws without decisive engagement"
  (ATTP 3-06.11, para 7-218).
- "The key to finding a tunnel system is through terrain analysis and a
  physical ground search of every square meter of an area" (same para).
- The enemy hides them: small tunnels may start "inside existing
  buildings"; portals are built over or netted. "Units should always assume
  that without control of the subterranean environment the enemy has
  freedom of maneuver" (ATP 3-21.51, para 1-35). Enemy may "emerge from
  previously undiscovered or hastily developed portals" (para 4-2), and a
  reserve "rarely" acts if it "would reveal the location of subterranean
  portals" (para 2-13).

### Isolating and entering

- "Soldiers must first fight and win the surface battle before preparing
  to enter". The patrol "should locate other entrances and exits prior to
  entering … covering potential enemy escape routes", but "should avoid
  entering … from multiple locations to avoid potential for fratricide"
  (para 5-2).
- An outer cordon of blocking positions covers every "portal, ventilation
  shaft, or other terrain" (para 4-90). An inner cordon isolates the point
  of breach (para 4-101). "Ensure all known entry portals, ventilation
  shafts, and possible escape routes are covered" (para 4-106).
- The point of breach is "the most lightly defended or the easiest to
  access", usually a personnel portal (para 4-114). Breaching is
  "mechanical, ballistic, thermal, or explosive" (para 4-117). "Explosive
  breaching is the least preferred method in a subterranean facility"
  (para 6-70). Nothing is placed "directly outside of, or on the axis of,
  the planned breach site" (para 4-113).
- Inside the portal: "The clearing force enters and establishes a foothold.
  Once the entry portal is open, air quality must be determined" (para
  5-5). The older manual gives figures: wait 15 minutes with the manhole
  open, the point man goes down on a safety line and stays 10 minutes
  before the rest follow (ATTP 3-06.11, para 7-241).
- After the foothold, "the company commander should take a tactical pause
  and assess the situation" (ATP 3-21.51, para 4-124).

### Clearing and holding

- Inside, the force meets "Tunnels, drifts, and rooms of varying size";
  "Intersections of various types"; "Interior obstacles that require
  breaching"; and "Reaching the limit of clearing force capacity" (para
  4-126). In tunnels and rooms "they execute the appropriate battle drill
  for the given situation" (para 4-132).
- **Never alone.** "No Soldier should move through a passageway alone"
  (para 5-1). If the lead carries a shield, "A number two Soldier … is the
  primary shooter" (para 5-8). "The second Soldier in the element
  coordinates movement", and automatic weapons are "weapons tight" (para
  5-17).
- **Spacing** (ATTP 3-06.11, para 7-242): "the point man moves about 10
  meters in front of the team leader. Other squad members maintain 5-meter
  intervals."
- **Halts at corners.** "never stop in a long straight stretch of the
  passageway. Move to a turn or corner to conduct halts" (ATP 3-21.51,
  para 5-26).
- **Intersections.** "The clearing force should only clear one direction
  at a time, while the control points secure the remaining passageways",
  and abandons a control point only "if the entire element has to
  evacuate" (para 4-133). "At least a two Soldier team" holds each (para
  5-19); a branch left behind gets "two Soldiers, an automatic weapon, and
  an air quality monitor at a minimum" (para 5-25).
- **Levels.** Stairs, ramps and shafts are key terrain; at a minimum a
  security element at each, or "they clear each level independently prior
  to entry into a stairwell" (para 4-140).
- **Contact.** The leader decides "to stay in position (attack by fire),
  assault, or break contact"; "they should only consider assault if they
  have no choice or if the enemy force is small" (para 5-30). The assault
  needs the squad to be "numerically superior" (para 5-35). Break contact
  is bounding back with the shields kept between (para 5-36).
- **Principles**: "Surprise. Speed. Controlled violence of action" (para
  5-31). "Surprise is harder to attain when facing an alert, prepared, and
  well-trained enemy" (para 5-32).
- **Limits.** "It is easy for a unit to underestimate how many rooms and
  corridors exist and become over-extended" (para 1-30). The leader may
  "withdraw to the portal entrance and request additional enablers" (para
  5-22). One technique against fratricide is "breach and hold versus
  breach and clear" (para 5-7).
- **Contingencies**: a fire, "evacuating forces from the immediate area"
  (para 4-152); a collapse (para 4-153).
- **Marking**: the rear security marks the route out; the unit relays
  "distance traveled, azimuth, and approximate incline or decline for every
  leg" (para 5-27).

### The dangers

- **Air.** "Environmental and atmospheric considerations are the most
  complex and dynamic of the five categories and pose the greatest hazard"
  (para 1-11). "Firing of ammunition in a confined space immediately
  increases carbon monoxide content and can achieve incapacitating effect"
  (para 6-106). Below 9 percent oxygen, "Personnel become unconscious"
  (pdf p. 15).
- **Darkness.** "night vision equipment, which intensifies ambient light,
  cannot 'see' in no-light conditions" (para 1-32). "Soldiers can use
  thermal imagers in complete darkness" (para 6-99). In a tunnel, "use an
  infrared source or white light" (ATTP 3-06.11, para 7-234). Obscurants
  "tend to persist for much longer" (ATP 3-21.51, para 1-19).
- **Overpressure.** It is "significantly higher than when on the surface …
  Shock waves reverberate, combine, and cancel" (para 1-17). It "travel[s]
  along walls and around corners" (pdf p. 175). Blast waves are "neither
  absorbed nor attenuated by the environment" (para A-4). Figure 3-12
  shows one breach in a 10 ft by 10 ft tunnel against the open, read 83 m
  away: about 145 psi in the tunnel and 10 psi in the open. Its thresholds
  are "> 60 psi = Lethal", "45 psi = 99% chance of eardrum rupture", "15
  psi = Possible lung damage". ⚠ The figure's title says 73 psi is lethal,
  its legend says 60: these are values read off a chart, so check them
  against the PDF first.
- **Grenades.** "Tightly control the use of hand grenades, grenade
  launchers, and other explosives" (para 5-30). Leaders can replace
  fragmentation grenades with stun grenades, but "the use of these
  grenades still causes over pressure injuries" (para 6-106). Concussion and fragmentation grenades
  "could, if used excessively, collapse the tunnel" (ATTP 3-06.11, para
  7-235). "Employ small-arms weapons as the main weapon system in tunnels
  and sewers" (para 7-225). Passages amplify "the effect of munitions,
  such as grenades" (para 7-224).
- **Ricochet.** Keep off the walls and avoid prone positions (ATP 3-21.51,
  para 5-30); "Bullets can ricochet multiple times" (para 6-106).
- **Communications.** Radios do "not function effectively in subterranean
  environments" (para 6-91). Mesh radios can "hop" eleven times (para
  6-93); otherwise runners (para 6-94) or wire as a tag line (ATTP
  3-06.11, para 7-237).
- **Booby traps** are placed "near openings and hallway junctions" (ATP
  3-21.51, para 5-14), and portals get "military grade munitions and land
  mines" (para 5-15). Standing water hides mines (ATTP 3-06.11, para
  7-228).
- **The enemy's advantage.** The structure lets him "Canalize and control
  movement … Delay and degrade … Maintain observation" (ATP 3-21.51, para
  2-25). His engagement areas use "Sharp turns that limit visibility"
  (para 2-27). In a medium passage, "one defender can hold off a much
  larger force" (para 5-12). He "may have the advantage of marked routes
  and detailed reconnaissance" and "typically has the element of surprise"
  (ATTP 3-06.11, para 7-227). Obstacles at tunnel intersections "turn the
  subterranean passages into a deadly maze" (para 7-223; ATP 3-06.11, para
  4-85). Yet passages are "more a disadvantage to the defender than the
  attacker", who forces him "to fight on two levels" (ATTP 3-06.11, paras
  7-216, 7-215).
- **Movement under the map.** Subterranean areas "Facilitate troop
  movement that is undetectable from the surface", to attack "from
  unexpected locations" or "withdraw safely" (ATP 3-06.11, para 1-35).
  "Connected passageways allow threat forces to withdraw, infiltrate, or
  conduct attacks against friendly communication elements and sustainment
  forces" (ATP 3-21.51, para 2-9).
- **The men.** "isolation, entrapment, and claustrophobia" (para 1-28).
  "Many personnel are unsuited for operations below ground" (ATTP 3-06.11,
  para 7-239).

### How the drill differs from clearing a room

| | Enter and Clear a Room (built) | Underground (doctrine) |
|---|---|---|
| Where | rooms behind doors | passages, drifts, chambers, junctions |
| The team | four in a stack, two corners each side (ATP 3-06.11, paras C-66, C-67) | single file or two abreast by size (ATP 3-21.51, paras 5-10 to 5-13); shield first, #2 shoots (para 5-8) |
| Grenades | one into each room, the author's default | "Tightly control[led]" (para 5-30); stun instead (para 6-106) |
| Behind | the cleared rooms are held ground | a control point of two at each junction, one direction at a time (paras 4-133, 5-19) |
| Pace | brisk, room by room | methodical, halts at corners (para 5-26), air tested first (para 5-5) |
| Weapons | rifles and grenades | small arms the main weapon (ATTP 3-06.11, para 7-225); a pistol in small passages (ATP 3-21.51, para 5-10); a handgun each (para 6-105) |

The big passages are the house drill: "units may use standard close
quarters battle style maneuvering, clearing hallways and rooms the same as
they would buildings on the surface" (para 5-13). The small ones are the
opposite: Soldiers go in "only as the last resort", after call outs, dogs,
"pyro-technics, hand grenades, and other explosives" (para 5-11).

### Equipment

Thermal and enhanced night vision for the clearing team (paras 6-99,
6-100); weapon lights with infrared (para 6-102); suppressors (para
6-103); infrared pointers, which also find tripwires (paras 5-16, 6-104);
ballistic shields, which "only provide temporary protection" (the
warning at pdf p. 148; para 6-107); robots for reconnaissance and air tests (paras 4-128 to
4-131); dogs, whose senses confined spaces "may overwhelm" (para 6-29);
oxygen and CBRN sensors with the lead element (para 5-37); safety and tag
lines (ATTP 3-06.11, paras 7-237, 7-238).

### Trenches and bunkers

- **Enter a Trench to Secure a Foothold – Platoon** (07-PLT-D9510, battle
  drill 7 in ATP 3-21.8 (2024), app. E). Its steps are in ATP 3-21.71
  (2024), app. C:
  - the platoon leader selects the entry point and a covered route (step 3);
  - indirect fire, a base-of-fire squad and smoke cover it (step 4);
  - one team suppresses while the assault team breaches the wire (step 5a);
  - two Soldiers lie "parallel to the trench on their backs", shout "FRAG
    OUT", throw two grenades in, and "roll into the trench, landing on
    their feet, back-to-back" (step 5b);
  - they "move in opposite directions down the trench firing three-round
    bursts clearing to the first corner or intersection" (step 5b), and the
    team clears "to the first trench junction and announces, CLEAR" (step
    5d);
  - "NEXT TEAM IN" widens the foothold (step 6), then the platoon goes on
    "as part of the platoon actions to clear a trench line" (step 7).
- "The assault force normally moves within the enemy's trenches to avoid
  exposure to enemy fire" (ATP 3-21.10 (2026), para 2-179). Positions "are
  connected by tunnels and trenches" (ATP 3-21.8 (2024), para 5-225).
- **Knock Out a Bunker – Squad** (07-SQD-D9406, battle drill 5 in ATP
  3-21.8, app. E; its steps in ATP 3-21.71, app. C): one
  team supports by fire, the other works to "a blind spot". One Soldier
  covers the exit; the other "announces, FRAG OUT, and throws a grenade
  through an aperture". After it detonates, "the first Soldier covering the
  exit enters first and the team clears the bunker" (step 6). A unit in
  contact with a facility's surface defences runs this drill (ATP 3-21.51,
  para 3-35).
- Shallow underground facilities come "in conjunction with supporting
  trenches, bunkers, and hardened artillery sites" (para 2-17).

## How it fits the engine

### What it reuses

- **A grid of its own, the same shape.** `FloorPlan` (floorPlan.ts) is
  cells (`CELL_KIND`: outside, floor, wall, window, door, stair) on a grid
  laid on the map by `origin` and `axis`, storey by storey, with `roomOf`
  and `rooms` from a flood fill bounded by doors. A tunnel can be the same
  data: passage and chamber cells are floor, the rock is wall, portals are
  `outsideDoors`, a shaft or ramp is stair. Then `InteriorFight`, its
  `InteriorFrame` (a fight's seconds, kept in the report's `frames` while
  `InteriorBattles.playback` is on) and the screen read it unchanged.
- **The tick loop.** `InteriorFight.tick()` runs a second at a time: those
  who break give way, each team's `drill`, the trails, the posts, the
  defenders' `fallBack`, `fire`, `judge`. `InteriorBattles.resolveTurn`
  runs 60 of them as the turn closes. Underground needs no other clock.
- **Fire and wounds.** `sees()` (walls block), `fire()` with
  `CLOSE_QUARTERS.hitBySecond`, `woundSoldier()` with decision 26's d10,
  stuns, caught unready (decision 85), and morale's break (decision 103).
- **Plans as data.** `InteriorPlan` (decision 101) and `AttackPlan`. An
  underground plan adds fields; it does not need a new path to the game.
- **Holding behind.** `InteriorSoldier.post` (drill audit, I1) already
  leaves a man to secure a cleared room's way to ground not cleared. That
  is the start of doctrine's control point.
- **The coupling.** `InteriorBattles` caches a plan per building
  (`plan()`), takes a force in by an assault order (`goIn`), starts and
  joins fights, writes wounds back (`writeBack`), and exchanges contacts. A
  portal is a door on the map, as `frontDoor()` is.
- **The rules of the engine.** A plan seeded on its own stream, as
  `floorPlanSeed` is (`unitSeed(gameSeed, "floorplan:" + id)`); never
  `game.rng`, `Math.random` or `Date.now`; DOM-free; basic arithmetic only,
  which `eslint.config.js` already enforces under `src/engine/interior/`.

### What is new

- **A generator for a passage network.** `generateFloorPlan` takes a
  `MapObject` of kind building with a polygon footprint, and throws for
  anything else. A tunnel is not on OpenStreetMap: urban-design.md already
  says "a scenario spec draws them". Something builds a `FloorPlan` from a
  network of points, widths and chambers.
- **Rooms out of passages.** The resolver's room is what a man reaches
  without passing a door. A tunnel with no doors is one room, so a team
  would "clear" the whole network as one. The plan must cut it into
  segments at junctions and turns, or the resolver must learn passages.
- **A passage drill.** `pick`, `stack`, `enter` and `pointsOfDomination`
  are made for a room with corners. A 1 m passage has none. New: move in
  file at doctrine's intervals, the lead and #2 forward, halt at a turn,
  leave two at a junction, clear one branch at a time.
- **Sight with light.** `sees()` is line of sight with no range. In the
  dark, sight depends on the man's night vision and lights, so cells need
  a light level and men a sight range.
- **Blast along a passage.** `grenade()` rolls only for the enemy in the
  team's room, at the document's 30% × `ENCLOSED_BLAST_FACTOR` (2.5, ⚠️
  ours, decision 77). Underground the wave travels the passage and round
  corners and finds men of both sides. Charges and breaches (decision 124)
  get the same.
- **Portals on the map.** `MapObject` has no portal kind and `Terrain` no
  tunnel. A portal is a point a force reaches, sees or does not see, and
  finds. The engine has a finding rule: a concealed charge within 20 m at
  the document's 30% at a walk and 5% at a run (concealment.ts,
  `floorIsConcealedChargeChance`). Decision 86 already waits on this:
  "Tunnel entrances wait for underground warfare (backlog 5)".
- **A force under the map**, if question 5 rules it in: a force in a
  tunnel is on no map point, so nobody sees it, until it comes out of
  another portal.
- **Trenches open to the sky.** A trench grid has no roof. Every cell can
  be fired into from outside and seen into from above it. That is decision
  98's window coupling, along the whole length.

## What it has to settle

Each question is one choice. **✅ Ruled 2026-12-31: all as recommended**
(the author). Each question keeps its options and the reasons, for the
record; the recommended answer is the ruling.

1. **Where tunnels come from.**
   (a) Drawn in the scenario spec only.
   (b) Generated from the game's seed.
   (c) Both: the spec draws the portals and the route, and the generator
   fills in widths, chambers and turns from the seed.
   ✅ *Ruled, as we recommended, (a) for the first slice and (c) after it.* Nothing on the
   map says where a tunnel runs, and doctrine's tunnels are built for a
   purpose (para 1-3). A seed alone would put them anywhere. ⚠️ ours.

2. **Which kind first.**
   (a) A category 1 tactical tunnel: dug, semi-restricted, with chambers
   (Hezbollah, Hamas, Cu Chi).
   (b) Category 2: a basement and sewers in Yokneam.
   (c) Category 3: an underground facility with blast doors.
   ✅ *Ruled, as we recommended, (a).* It tests the passage drill, and nonstate threats use
   categories 1 and 2 (para 2-6). (c) needs blast doors and engineers the
   game does not have (paras 1-40, 4-122).

3. **What a side knows of a portal it has not found.**
   (a) Every portal is known to both sides.
   (b) A side knows its own portals; the other side knows none until found.
   (c) As (b), and the scenario may mark some as known from intelligence.
   ✅ *Ruled, as we recommended, (c).* A manhole is in plain sight (ATTP 3-06.11, para
   7-218), and a dug portal is hidden (para 1-35).

4. **How a portal is found.**
   (a) By the concealed charge's rule: within 20 m, 30% at a walk, 5% at a
   run, and better for a scout.
   (b) Only when the enemy comes out of it or fires from it.
   (c) Both.
   ✅ *Ruled, as we recommended, (c).* Doctrine names both ways (paras 3-34, 4-17). The
   figures are the document's, for a charge; using them for a portal is ⚠️
   ours. A portal found raises the finder's readiness (decision 86).

5. **Movement under the map.**
   (a) None: a tunnel is a place fought where it is.
   (b) A tunnel that joins two portals carries a force between them, unseen,
   at a walking pace.
   (c) As (b), and only through portals and passages its side knows.
   ✅ *Ruled, as we recommended, (c).* Unseen movement is doctrine's main threat (ATP
   3-06.11, para 1-35; ATP 3-21.51, para 2-9). The defender knows his own
   network; an attacker uses only the passages he has cleared. The pace is
   ⚠️ ours.

6. **What sends a force in.**
   (a) As a house: only an assault on an enemy force inside.
   (b) Also an order to clear a tunnel whose occupants are unknown.
   ✅ *Ruled, as we recommended, (b).* A house's defender is seen at its windows. A
   tunnel's enemy is usually not seen at all, and doctrine clears without
   knowing who is there (para 5-7: "The size and scope of the underground
   facility is unknown upon entry"). (c) of question 5 also needs a way in
   without a fight.

7. **The orders short of clearing.**
   (a) None new: overwatch of a portal is an ordinary position.
   (b) A "seal" order: a force at the portal with explosives or tools seals
   it after a time.
   (c) As (b), plus a call out before going in.
   ✅ *Ruled, as we recommended, (b).* Containment is doctrine's next-to-last option (para
   4-26), and it costs no fight inside. A call out waits: the game's
   surrender inside follows a break (decision 103), not an offer. The
   sealing time is ⚠️ ours.

8. **Darkness.**
   (a) Ignored: men see as far as the walls let them.
   (b) A sight range per man, by his equipment: thermal or enhanced night
   vision sees in the dark; night vision without a light source does not;
   a white light shows the man who carries it.
   ✅ *Ruled, as we recommended, (b).* Doctrine makes it the clearing team's need (paras
   6-99 to 6-102). Every range is ⚠️ ours.

9. **Grenades and overpressure.**
   (a) As in a house: a grenade into each space by default.
   (b) No fragmentation grenades underground unless the plan asks for them;
   when used, the blast runs along the passage and finds both sides.
   (c) As (b), and stun grenades as the default.
   ✅ *Ruled, as we recommended, (b).* Doctrine says to control them tightly (para 5-30),
   and the game has no stun grenade. The house's default is the author's;
   underground it is a new default, ruled 2026-12-31. The factor is ⚠️ ours.

10. **Air, fire and collapse.**
    (a) Not modelled.
    (b) Modelled as events: firing raises a passage's bad air until a team
    halts; a collapse cuts a passage.
    ✅ *Ruled, as we recommended, (a) for now.* Doctrine ranks air first (para 1-11), but
    nothing to measure it against is in the corpus, and the figures would
    all be ours.

11. **Booby traps at portals and junctions.**
    (a) None.
    (b) The defender's plan places the charges he has, as on the map, at
    portals and junctions inside, found at the same rule.
    ✅ *Ruled, as we recommended, (b).* That is where doctrine puts them (para 5-14), and
    the engine already has charges and finding them.

12. **Orders to men below.**
    (a) As in a house: a plan may change every turn.
    (b) A change reaches men below one turn late.
    (c) No change after entry until they come out.
    ✅ *Ruled, as we recommended, (b).* Radios fail below (para 6-91) and runners take time
    (para 6-94). The turn's delay is ⚠️ ours.

13. **Bunkers.**
    (a) A building kind: a small house of one room, its loopholes windows
    (decision 98), fought by Knock Out a Bunker.
    (b) A tunnel kind: a chamber at a portal.
    (c) Both: a bunker above ground is (a), a buried one (b).
    ✅ *Ruled, as we recommended, (c).* Doctrine has both (paras 1-3, 1-48).

14. **Trenches.**
    (a) Cover on the map only, as a force dug in is today.
    (b) Always their own grid, fought by Enter a Trench.
    (c) The map until a force assaults into one, then its own grid, as a
    house is.
    ✅ *Ruled, as we recommended, (c).* It keeps the map's fire on a trench as it is, and
    gives the drill where doctrine has one. The trench drill ends at the
    foothold; clearing past it would be ⚠️ ours.

15. **Basements.**
    (a) None.
    (b) A storey below the ground floor in a house's random plan.
    (c) A basement only where a tunnel joins the house.
    ✅ *Ruled, as we recommended, (c).* A basement on its own adds a storey and nothing
    else. A tunnel's way into a house is what matters (ATTP 3-06.11, para
    5-97; ATP 3-06.11, para C-29).

16. **The screen.** The house tab (`InsideView.tsx`, with `shownMen`,
    `shownShots` and `knownRooms` in `src/app/insideView.ts`; built
    2026-12-25) draws the storeys side by side, the shell and the rooms
    the side knows, with a playback a second at a time.
    (a) A tunnel is one more "storey" on the tab of the house it starts in.
    (b) A tab of its own, the same component, with the map's zoom and pan
    (`mapZoom.ts`), because a tunnel is long and thin.
    (c) Drawn on the map itself, where it runs, as a layer.
    ✅ *Ruled, as we recommended, (b), with (a) for a basement.* A 300 m tunnel at the
    plan's 0.5 m cells is 600 cells long. Drawn whole beside a house's
    storeys, it would be a line. ⚠️ ours.

## Order of work

Each step is built, measured and reviewed before the next. The author's
answers came 2026-12-31 (all as recommended), so the steps below go ahead
in order under his standing word.

1. **A throwaway prototype.** Draw one tunnel by hand: 200 m, a few turns,
   two junctions, three chambers, two portals ⚠️ ours. Rasterise it into a
   `FloorPlan`, and run the existing `InteriorFight` on it unchanged, with
   4 to 8 a side. Measure the cost of a turn, and list what the house drill
   does wrong there. We expect it to take the network for one room, stack
   in a 1 m passage and look for corners. Nothing of it is kept.
   **Run 2026-12-31** (the script was thrown away, as planned). The
   tunnel: 1 m passages, 0.5 m cells, a 262×142 grid of about 1,170
   floor cells. 40 fights a case, the house's `defaultDefence`, teams of
   four in by portal A. "One room" is the network uncut; "cut" puts a
   narrow point a few metres down each leg from a junction, 7 rooms.

   | Case | 8 v 4 cleared | 4 v 4 | 8 v 8 | Minutes (8 v 4) | A turn's cost |
   |---|---|---|---|---|---|
   | One room | 98% | 70% | 78% | 37 | about 3 to 10 ms |
   | Cut | 100% | 90% | 93% | 28 | about 7 to 17 ms |

   What the house drill does wrong there:
   - **The network as one room.** Uncut, the drill takes it all for one
     room: in the traced fight (seed 9001) the first team clears it alone,
     and the second team waits at the portal for the whole fight.
   - **The defence stacked.** `defaultDefence` gives each man a room. In
     one room, all four defenders stood on the same cell at its back
     (for any seed: `backOfRoom` gives one cell a room).
   - **A space it cannot reach.** In a first draw, one chamber missed its
     passage by a metre, and nearly every fight stood off (90 to 100%).
     That was the prototype's fault: it left the storey's `cutOff` empty.
     A house's generator fills `cutOff` with the rooms it cannot reach
     (`floorPlan.ts`), the resolver counts such a room as cleared, and no
     defender is put in one. With `cutOff` filled, the same draw had no
     standoffs. ⚠️ Ours, for step 2: refuse a hand-drawn tunnel with a
     space it cannot reach, since a scenario's author drew it to be
     reached; filling `cutOff` as `generateFloorPlan` does is the
     fallback.
   - **Both portals.** Cut, in the traced fight (seed 9001), the second team went in by the far portal on
     its own. That is the house's second door, and it is right only if
     the attacker knows that portal (question 3).
   - **The cost is no obstacle**: under 20 ms a turn on this container
     (Linux, Node), about half a second for a half-hour fight. Timing is
     not seeded; reruns moved it by about 2 ms.

   Not examined: how men stack in a 1 m passage, halts at corners, and the
   control points at junctions. Those belong to step 3's measurement. Seen
   in passing: in the cut trace a team left by one portal and walked
   outside the grid to the other, as round a house; below, step 5's
   coupling decides that.

2. **The tunnel as data.** A `tunnels` entry in the scenario spec
   (`tools/make-scenario.py`), built into a `FloorPlan` on its own seeded
   stream, cut into segments at junctions and turns. Pinned by a golden
   hash; covered by the plain-arithmetic lint.
3. **The passage drill.** Files at doctrine's intervals, the lead and #2,
   halts at turns, a control point of two at each junction, one branch at a
   time. Measured against doctrine: a defender in a passage costs far more
   than one in a room (para 5-12); a team over-extends when it runs out of
   men for control points (para 1-30).

   **Built 2026-12-31** (resolver.ts, wherever the plan is a tunnel's; a
   house fights as before, `interior-sim --houses 20` byte for byte):
   - **One direction at a time** (para 4-133): one team of the whole force
     goes in at once, where a house lets half a squad's teams go.
   - **Control points** (paras 5-19, 4-133): a junction cleared with a
     passage still to clear off it is held by two, from the trail, then the
     team's last men while two are left to clear, and never stood down to
     man the next. The plain passage is not held man by man as a house's
     rooms are. A team that cannot find the two holds the junction itself
     and goes no further: the over-extension of para 1-30
     (`InteriorResult.overExtended`).
   - **Halts** (para 5-26): none in a plain passage; the pause at a turn or
     a junction; the search only in a chamber.
   - **In file** (ATTP 3-06.11, para 7-242): the lead to the passage's far
     end, his #2 a metre behind (⚠️ ours), the next 10 m back, the last 15.
   - **The defence** at the turns, junctions and chambers first (para 2-27).
   - **Masked fire** (⚠️ ours, from paras 5-8, 5-12 and 5-17): underground,
     a man cannot fire through a man of his own side. In a passage a file
     has one shooter, its front.

   Measured with `npm run tunnel-sim` (the step-1 network, 40 fights a
   case, the defence by default; the house drill is the same tool on the
   commit before):

   | Case | Drill | Cleared | Standoff | Over-extended | Attackers out per defender out |
   |---|---|---|---|---|---|
   | 4 v 1 | house | 93% | 0% | | 0.82 |
   | 4 v 1 | passage | 0% | 100% | 98% | 1.06 |
   | 8 v 4 | house | 85% | 0% | | 1.09 |
   | 8 v 4 | passage | 48% | 53% | 98% | 0.95 |
   | 12 v 4 | passage | 95% | 5% | 73% | 1.06 |

   - **Para 1-30, reproduced.** Four men run out at the second junction
     in all but one fight of 40: two stay at the first, and none are left over for the
     second. `overExtended` marks a team that ran out of men, which happens
     in most fights at any strength. Only a force with no other team to go
     on is stopped by it: four men are, twelve clear in 95%.
   - **Para 5-12, only in part.** Like for like (8 against one prepared
     defender who holds, grenades on), a defender costs 1.52 attackers in
     the tunnel, against 1.18 in a house (`interior-sim --houses 40
     --attackers 8 --defenders 1 --prepared --hold`): about 30% more, not
     "far more". Masked fire accounts for part of it; without it the
     figure was 1.41. Step 4's darkness and grenades bear on it next; it
     is measured again there.
4. **Darkness and blast** (questions 8 and 9). Measured: equipment decides
   who fires first; a grenade costs the thrower's side too.

   **Built 2026-12-31** (resolver.ts, data/interior.ts `TUNNEL_DARK`,
   `TUNNEL_BLAST`, `TUNNEL_TRAPS`; a house as before, `interior-sim
   --houses 20` byte for byte):
   - **Sight in the dark** (question 8). Each side has a kit, an optic and
     a lamp (`InteriorFightInput.kit`). A man sees another within touch
     (1.5 m), or one who carries a white light, at any range. He also sees
     by his own white light (30 m), by a thermal imager (40 m), or by
     night vision with its infrared source (25 m). Night vision with no
     source sees nothing. Every range is ⚠️ ours. By default the
     attacker has night vision and infrared (paras 6-100, 6-102). The
     defender has a white light, ⚠️ ours by inference: technical
     intelligence is to find out the "Threat use of power and lighting
     systems" (para 6-53). With nothing, he saw no one and never put an
     attacker out, so the darkness alone decided it.
   - **A muzzle flash** shows the man who fired ("the muzzle flashes will
     pinpoint your location", TC 3-21.98, B-720), for the second after, to
     an enemy with a line to him at any range (⚠️ ours, the second and the
     range). The rule came from the 5b
     review; before it, a man firing from the dark was never seen, so night
     vision made an attacker untouchable by a defender with nothing. It is
     marked once every man has chosen his target, so the order of the men
     in a second decides nothing.
   - **The blast along the passage** (question 9). A grenade bursts 10 m
     into the segment ahead, or at its far end. It finds every man of
     either side by the way a man would walk: within 3 m, the enclosed
     space's chance of a hit; within 8 m, half of it; within 20 m, a stun.
     A segment shorter than the wounding reach is gone into without one
     (TC 3-23.30's warning, ⚠️ ours the rule). Whether grenades are thrown
     is the plan's, as in a house. Step 5 sets a tunnel's default to none.
   - **Booby traps** (question 11), at cells of the plan
     (`InteriorFightInput.traps`). A man within 20 m who can see the cell
     by his light, but not by thermal (a charge is cold), looks for it
     once, at the map's walking chance (30%). A trap found halts his team
     60 s (⚠️ ours). One not found goes off underfoot as a grenade's blast
     × 1.5 (⚠️ ours).
   - **A passage is cleared by going through it.** Its far end is reached,
     not seen from the way in; in the dark it could not be.

   Measured with `npm run tunnel-sim`, 40 fights a case, before the
   muzzle flash and with it:

   | Case | Attackers out per defender out | With the flash |
   |---|---|---|
   | 8 v 1, prepared and holding, the defender with nothing (`--defender none/none`) | 0.00 | 1.05 |
   | the same, a white light (the default) | 1.86 | 1.97 |
   | the same, a thermal imager (`--defender thermal/none`) | 4.36 | 1.97 |
   | 8 v 1, a house (`interior-sim`, as in step 3) | 1.18 | 1.18 |
   | 8 v 4, by default | 0.79 | 0.80 |
   | 8 v 4, four traps at the portals and junctions (`--traps`) | 1.12 | 1.16 |

   - **Equipment decides who fires first,** and the flash decides who
     fires second. Before the flash, the defender's optics alone took the
     cost of a defender from nothing to more than four men. With it, a
     defender in the dark fires back at the flashes; a thermal imager
     gives him the first shot and then shows him by it, so it is worth no
     more than his white light.
   - **Para 5-12, met for a prepared defender.** By default he costs
     1.97 attackers, against 1.18 in a house, two thirds more. It is
     not met for one who falls back: 0.80 at 8 v 4.
   - **Traps cost the attacker** about a man a fight at 8 v 4 (3.83
     attackers out with them, against 2.88), and the clearing: 33% of
     fights cleared, against 60%, since each find halts the team and each
     miss puts men out.
5. **The coupling.** Portals on the map, hidden or known, found by
   question 4's rule; an assault or an order to clear goes in; seal. Measured on
   a scenario with one tunnel.

   **5a, the engine, built 2026-12-31** (game.ts, interior/coupling.ts;
   a map without tunnels plays and draws as before):
   - **Knowing** (question 3). Each side knows its own portals, and those
     its enemy's tunnels mark `knownToEnemy`, from the start
     (`Game.knowsPortal`, `portalsKnownTo`). It finds more, and a tunnel
     it clears is mapped: every portal of it becomes known, since mapping
     "may reveal other hidden entrances" (ATP 3-21.50, para 5-141; ⚠️ ours,
     all of them).
   - **Finding** (question 4). A bound that passes within 20 m of an
     unknown enemy portal rolls the hidden charge's chance at its gait (30%
     walking, 5% running), times the mover's eyes and readiness. A find
     raises readiness, as a charge does, and comes back in
     `MoveResult.foundPortals`. It draws only for a portal in reach. Being
     found by the enemy coming out or firing waits for step 6, since
     nobody comes up yet.
   - **Below** (`Unit.below`). Nothing on the map sees a man below, fires
     at him (small arms, explosive, covering fire), shells him, suppresses
     him with a burst above or reaches him with a charge. He sees, watches
     a fall of shot, fires, covers and throws smoke at nothing on it,
     reaches no cache or bearer on it, and does not move on it; movement
     under the map is step 6. An assault on him is refused: his tunnel is
     cleared.
   - **Clearing** (question 6), `Game.clearTunnel(unit, portal)`. The
     unit must be infantry, in the combat phase, within the assault's 25 m
     of a portal its side knows, nobody has sealed, and its enemy's. It
     goes down as the turn closes and fights the passage drill against
     whoever is below. With nobody below, it clears the tunnel passage by
     passage. Its side's other forces join by a portal. The fight goes by
     `tunnel:<id>` in the reports. The attackers come up their portal at
     the end, or the nearest one not sealed since, and a defender who
     withdraws comes up the portal farthest from them that is not sealed.
     With every portal sealed, a force stays below, out of play for the
     rest of the battle. A game without closed
     terrain (decision 96) refuses the order: nobody would fight below.
   - **Grenades** (question 9). Below, none unless the force's plan asks.
   - **A plan changed below** (question 12) reaches the men a turn late:
     the defenders always, an attacking force from its own second turn
     below. Going down, a force takes the plan it had on the surface,
     whether it went first or joined later.
   - **Sealing** (question 7), `Game.layCharge(unit, "seal", undefined,
     portal)`. Any infantry force can seal, with tools or explosives,
     spending no charge. The portal must be one it knows, within 25 m. It
     takes `PORTAL_SEAL.turnsToSeal` turns (3, ⚠️ ours) of the charge's
     work, lost as a charge's is. A sealed portal lets nobody in or out.
   - **Recorded**: the `clearTunnel` action, and `layCharge`'s `portal`.
     Each side's known portals and the sealed ones are in the state's
     digest.

   **5b, built 2026-12-31:**
   - **The scenario**, `yokneamTunnel` (tools/scenarios/yokneam-tunnel.json),
     to measure this step. A RED tunnel under the field west of the edge
     house: one portal 150 m into the field, known to BLUE from
     intelligence, and one beside a house at the town's edge, not known. A
     RED squad of six holds it with two charges; a BLUE platoon starts among
     the houses. 60 turns (⚠️ ours, as the rest of it). `make-scenario`
     takes `"below": "<tunnel>"` on a force.
   - **On the screen.** The side's known portals are drawn on the map, a
     dark square, crossed out once sealed. A force on foot within 25 m of
     one gets "אטימת פיר" in the movement phase, and "טהר מנהרה" in the
     combat phase at an enemy portal. The log tells a portal found, the
     work of sealing and its end, and the fight below in a tunnel's words
     (passages, traps found and gone off). The fight's tab draws the
     tunnel's plan, under the fog of what the side has seen. The tab's
     headings still read as a house's; the tunnel's own tab is step 7.
   - **Traps** (question 11). A defender who may lay charges (decision 16)
     lays those he carries at `trapSites`: a cell in from each portal,
     then each junction's middle. They are spent as the fight begins.
     Charges not counted (no ammunition rule) fill every site.
   - **Shut in.** A force below whose tunnel has every portal sealed
     counts as out of the battle when victory is judged (`Game.shutBelow`),
     as one put out of action does: the mission's "or seal its portals"
     can be won.
   - **Measured** with `npm run tunnel-scenario-sim`: `yokneamTunnel`
     played as its test plays it, the computer holding the tunnel, a
     BLUE squad walking to the field portal and going down it, at most 60
     turns, 500 battles a row, with the muzzle flash (step 4):

     | Seeds | RED's charges | Cleared | Minutes below | BLUE out | RED out | Traps found / gone off |
     |---|---|---|---|---|---|---|
     | 101-600 | 2, as the scenario gives | 411 | 27.8 | 1.76 | 2.86 | 1.54 / 0.33 |
     | 101-600 | 0 (`--charges 0`) | 425 | 25.3 | 1.63 | 2.81 | — |
     | 601-1100 | 2 | 420 | 27.2 | 1.69 | 2.87 | 1.59 / 0.31 |
     | 601-1100 | 0 | 433 | 26.4 | 1.67 | 2.84 | — |

     The traps cost the attacker: 13 or 14 fights in 500 fewer cleared,
     a minute to two and a half more below, and a few hundredths to a
     tenth of a man more out.
   - **What the review found, and why.** Before the muzzle flash, the
     traps looked as if they helped the attack. It was not noise: the
     review split them, on two windows of 500 seeds, and found the trap at
     the entry portal (found at the first second, 93% of the time) cut
     BLUE's losses by a third of a man, while the one at the back cost
     men. The cause was the minute's halt for a trap found, at the portal:
     - A pure minute's wait at the start, with no trap, did the same (465
       cleared and 1.14 out without it, 491 and 0.71 with it).
     - The defender carries his tunnel's white light, which shows him at
       any range, and sees 30 m by it. A team standing at the portal shot
       him from beyond that reach, from the dark, and was never seen: in
       the bare fight's first minute, 0.49 defenders hit to none of the
       attackers. A team that walks on comes into his light.
     - With the defender in the dark, the halt did nothing but put the
       fight a minute later.
     - So a man firing from the dark was invisible however long he fired:
       the muzzle flash (step 4) is the rule that was missing.
   - **What is left, for the author.** A minute's wait at the portal still
     pays (464 cleared and 1.32 out with it, 425 and 1.63 without, seeds
     101-600), now from the first shot: the man in the dark sees the man
     with a light at once, who sees him only by his first flash, and then
     must take aim. That much is sound: the side that shows a light gives
     the other the first shot. The drill does not wait on purpose. A
     defender fired on from the dark keeps his light on, which a man would
     not: whether he puts it out is a rule to rule on. The review split
     the traps again with the flash (500 seeds, 101-600): the entry trap
     alone still cuts BLUE's losses (438 cleared and 1.43 out, against 425
     and 1.63 with none; 447 and 1.41 against 433 and 1.67 on 601-1100),
     by the same first shot from a halt at the portal, and the back trap
     alone costs them (387 and 1.95). The two together cost the attacker.
   - **What each side's screen shows** of the enemy took the line of sight
     and not the dark (`seenBy`; the review counted 13% of the enemy men
     drawn at 8 v 4 as men no one of that side could see). It now takes
     what a man sees by, the flash included.
   - **The defender's strength.** RED loses 2.9 men of 6 a fight. The
     map's own rule then puts its squad out of action at half strength,
     and it leaves the fight, as a house's defenders do (decision 96), so
     the passages left are cleared unopposed. That is in part why the
     attacker pays less here (1.76 out for 2.86) than in `tunnel-sim`
     (1.16 attackers out per defender at 8 v 4 with traps, where the
     defenders fight to the last). The two are not like for like, though: another tunnel,
     six defenders and not four, and morale on. **For the author:** below,
     where doctrine has the defender fight on, the half-strength rule may
     deserve its own ruling.
   - **Driven in the browser** (Playwright on the dev server): a BLUE
     squad found the house portal on its first bound, went down the field
     portal and fought it out, while another sealed the house portal in
     three turns. Both lines reached the log, the tab drew the plan, and
     the console stayed clean.
6. **Movement under the map** (question 5). Measured: what an
   unseen way round does to a defence.

   **Built 2026-12-31.**
   - **The order** (`Game.moveBelow`, the movement phase), for a force on
     foot:
     - **Where from.** It may go down a portal its side knows, not sealed,
       within the assault's last bound (25 m). Or it is already below.
     - **Where to.** It makes for another known, open portal of the same
       tunnel.
     - **Which tunnels.** Only its own side's network, or one it has
       cleared (question 5 (c); `TUNNEL_REFUSAL.notPassable`).
     - **Timing.** It goes down as the turn closes and walks from the
       next. An order to men already below reaches them a turn late
       (question 12), and so does an order to stop.
     - **Unseen** on the way: nothing on the map sees a man below, as in
       step 5.
   - **The pace** (`TUNNEL_MOVE`, ⚠️ ours; doctrine gives the danger, not a
     figure): 0.25 m a second in a restricted passage, 0.5 in a
     semi-restricted one, 1 in an unrestricted one. The route is the
     quickest along the drawn legs (`tunnelRoute`).
   - **Coming up.**
     - It comes up its portal, or the open one nearest if that was sealed
       on the way. With every portal sealed it is shut in, and counts as
       out of the battle (5b).
     - An enemy force on the map with a line to the portal, within 300 m
       (a moving force's sighting range), sees it come up and finds the
       portal (question 4).
   - **Firing from a portal** shows it to the side fired at: a force
     within 5 m of its own side's portal (question 4; ⚠️ ours, the
     distance).
   - **Meeting the enemy** (⚠️ ours).
     - A force that would go down a tunnel where an enemy force is, or a
       fight is on, stays up.
     - One already on its way comes back up the nearest open portal.
     - Who is below is judged once the close's fights below are over and
       before anyone moves, so two forces going down at once meet alike, a
       turn later.
     - It finds out by going there, never by an order refused, so the
       order tells the enemy nothing.
   - **On the screen.**
     - In the movement phase, a force with a way below gets "תנועה במנהרה",
       a button for each portal it could come up. Pressed again, it stops.
     - The log tells the force's own side when it goes down, comes up,
       meets the enemy or is shut in. A side that saw a force come up is
       told only that an enemy came up there.
     - Any portal a side comes to know is told to it once, however found.
     - The debrief reads the same.
   - **Measured** with `npm run way-round-sim`: one RED squad dug in on
     open ground, its position facing the attack (decision 85), against a
     BLUE squad of eight that starts 275 m off.
     - BLUE either walks at it and assaults, or goes round under it by
       its own tunnel (405 m), coming up 25 m behind the position.
     - RED fires every combat phase it can. BLUE only moves and assaults,
       so the row measures the way in, not fire and movement.
     - Research figures, 200 seeds a row (7001-7200):

     | Way in | Tunnel | Won | Turns to win | BLUE men down | RED men down |
     |---|---|---|---|---|---|
     | over the top | — | 23% | 8.4 | 3.48 | 1.29 |
     | round under it | unrestricted (7 turns below) | 94% | 10.0 | 1.20 | 4.66 |
     | round under it | semi-restricted (14 turns) | 92% | 16.1 | 1.16 | 4.63 |

     RED found the portal every time, as BLUE came up 25 m from it, and
     it made no difference. **For the author:** this is the threat
     doctrine warns of (ATP 3-06.11, para 1-35; ATP 3-21.51, para 2-9),
     here at its starkest: the way round wins four times as often at a
     third of the cost, and only time is paid for it. Two things temper
     it:
     - RED has no way to watch its rear but the all-round eye it already
       had, and no rule yet makes a defender turn to a threat behind it.
     - The computer side does not use tunnels yet: only a player does.
   - **What the review found, and why** (fixed before the merge). Step 6
     sends a force below under any point of the map, not only to wait at
     its portal, which made three paths from below to the map easy to hit:
     - **Fire on the map** was masked by friends below, and its misses
       could hit them (`friendsOf` counted every friend). A force below is
       now no friend in the line of fire.
     - **Morale** measured from force to force across the ground: an
       enemy walking its tunnel within 50 m of a broken force made it
       surrender (`isCornered`), and the same held for the outnumbered,
       nearby-losses, leader and rally reaches. Every distance there is
       now on the same ground, both on the map or both in one tunnel
       (`apart` in morale.ts); on different ground they are out of reach.
     - **A standing order** given on the map outlived the move below: the
       force walked off its portal before the close and the move was
       dropped unsaid, or came up and walked back over the open ground.
       Going down now drops the order's destination and target, as laying
       a charge does, and a move below that came to nothing tells the
       side (`notDown`, "לא ירד למנהרה").
     - **Setting a force in its position** in planning no longer counts an
       enemy below against it: the refusal would have shown where he was.
     - Left as they are: shells landing over a force below still raise its
       readiness (decision 86), since men below hear them; and a force
       already watching a known portal is not told a force came up there,
       but finds it by the detection step that follows.
7. **The screen** for a tunnel (question 16).

   **Built 2026-12-31** (components/InsideView.tsx, insideView.ts, App.tsx):
   - **A tab of its own** (question 16 (b)). It is the house's component,
     drawn as a window on the plan, 16 to 9, that zooms and pans as the
     battle map does: the wheel and the buttons zoom, a drag pans, "⤢"
     shows the whole, and "אל כוחותינו" centres on the reader's men. It
     opens on them, 60 m across (`TUNNEL_VIEW`, ours), and closes in to
     10 m. Its words are a tunnel's: passages cleared, not rooms, and
     the plan card is a tunnel's too. Below, grenades are left off
     unless the plan asks (question 9), with a warning that the blast
     runs back along the passage.
   - **Fog.** Three leaks showed on the screen, not in the tests (a fourth,
     `seenBy` and the dark, came with the 5b review):
     - The plan's edge counted as a house's shell, seen from the street:
       a bright frame showed how far the tunnel ran. A tunnel has no
       shell (`cellKnown`).
     - Unknown rock was filled, so the filled rectangle showed the same.
       Below, nothing is drawn where the reader knows nothing.
     - The view stopped at the plan's edge. The attacker's view is now held
       to what he knows, plus 40 cells (`knownBox`), wherever the plan ends.
       The defender knows his tunnel whole.
   - **A force below** gets no map orders. In the movement phase its
     panel holds only the tunnel's movement, and in the combat phase a
     line that it has no fire on the map. A click on the map for it says
     why nothing happened, where the engine's refusal used to say it.
   - **Driven in the browser** (Playwright, `yokneamTunnel` against the
     computer). BLUE found the field portal, went down it, and the tab
     opened on the squad at the portal. Two zooms in, a drag of 200 px,
     the wheel out, the whole and back all moved the window, and the
     panel and the map click for the squad below read as above. The
     console stayed clean. The defender's view of the tab, and a phone's
     width, were not driven.
8. **Bunkers** (question 13) and **basements** (question 15).

   **8a, the bunker above ground, built 2026-12-31** (question 13 (c), its
   half (a); terrain.ts `MapObject.bunker`, floorPlan.ts `bunkerPlan`,
   data/interior.ts `BUNKER`, game.ts). Knock Out a Bunker (drill
   07-SQD-D9406, ATP 3-21.71) is the drill it is fought by: the SBF team
   suppresses, buddy team #2 "moves to a blind spot", throws a grenade
   "through an aperture", and "the first Soldier covering the exit enters
   first and the team clears the bunker" (step 6).
   - **What it is.** A building with `bunker: { exit }`: one room, its
     only door in the middle of the exit's face, and a loophole (a window
     to decision 98) every 1.5 m round the other faces, none on the
     exit's (⚠️ ours, the spacing).
   - **The blind spot** (⚠️ ours, the arc). Its men fire at nothing within
     45° either side of the way its exit faces, from its middle: no shot,
     no HE and no covering fire that way (`Game.inBunkerBlindSpot`). They
     may still see out of the exit: sight stays symmetric. The arc is kept
     as its cosine, so no device's trigonometry decides it.
   - **Gone into by its exit.** A breaching charge on its wall is refused
     ("a bunker is gone into by its exit"); it has one storey, so no roof
     entry either. The assault goes in by the exit, as the drill does.
   - **Reinforced** (⚠️ ours: the drill suppresses it and takes it with a
     grenade and men, and says nothing of what HE does to it). HE neither
     holes it nor brings it down, and a round on its roof bursts on it,
     not in it (`strikeStructure`, `throughTheRoof`). A round in through a
     loophole still counts (`throughTheWindow`), as the drill's grenade
     goes "through an aperture".
   - **On the map** it is drawn as concrete (`object-bunker`), and the
     fight's tab is "בונקר ב…". A spec draws one with a `bunkers` key
     (make-scenario.py); no map carries them. The scenario
     `yokneamBunker`: a RED fire team in a bunker on the open ground 85 m
     west of Yokneam's westernmost house, its exit west, the BLUE platoon
     of the tunnel scenario in the houses east of it.
   - **Measured** with `npm run bunker-sim`: a RED fire team of four in a
     6 × 4 m work, a BLUE squad of eight walking at it from 200 m and
     assaulting, RED firing every combat phase it can, BLUE never firing
     (the way in is the measure, as in way-round-sim). Research figures,
     200 seeds a row (8001-8200):

     | Case | Won | Turns to win | BLUE men down | RED men down |
     |---|---|---|---|---|
     | bunker, from the exit's side | 100% | 5.0 | 2.09 | 4.00 |
     | bunker, from the loopholes' side | 84% | 6.2 | 3.08 | 3.31 |
     | a house of that outline, from the south | 82% | 6.2 | 3.96 | 3.21 |

     From the blind spot the attack costs about two men and always wins.
     From the front it still costs less than a house (3.08 men down
     against 3.96, and a house from the north is the same as from the
     south): its one door is its exit, so even a frontal assault walks
     round to it and makes its last bound in the blind spot. What the
     bunker adds is that, by our rule, fire cannot take it: only the drill
     can.
   - **The computer attacker** names no breach job on a bunker, nor waits
     on one (`breachableHouse`; found by the review: its breach squad
     walked up to the wall and was refused for up to six turns, the
     drill's `waitTurns`, while the platoon waited). `scenario-sim --scenario yokneamBunker --n 40`
     (seeds 1000-1039): attacker wins 75%, defender 15%, draws 10%; before
     the fix 50% and 38%.
   - **Driven** in the browser on `yokneamBunker` against the computer: a
     squad sent round to the west by waypoints went in by the exit on turn
     7, unfired at on the last bound, and the defenders surrendered on
     turn 8; the tab read "בונקר בריבוע 0394 · 0/1 · הסתיים".

   **8b, the buried bunker, built 2026-12-31** (question 13 (c), its half
   (b), and the author's ruling of that day, "Fires out, drill goes in";
   terrain.ts `TunnelPortal.bunker`, game.ts `buriedBunker`, coupling.ts,
   resolver.ts `AttackPlan.aperture`). A tunnel's portal drawn with
   `bunker: { exit }` is a buried bunker: the chamber below it, with its
   loopholes round the portal.
   - **Fires out.** A force of the tunnel's side below within 3 m of the
     portal (⚠️ ours, `BUNKER.buriedReachM`), not fighting below, and the
     portal not sealed, is on the map for direct fire and sight
     (`reachableOnMap`): it fires small arms and HE out, is seen, and is
     fired at with small arms and covering fire. It holds covering fire
     on its arc too (`setCovering`; found missing by the review: the
     computer's team was refused the posture every turn), and a pinned
     command group counts it among the enemy it may only fall back from.
     Anyone else below is as before, out of the map's reach. A sealed
     portal shuts the loopholes with it (⚠️ ours). Morale still counts a
     man at the loopholes as on other ground than the map's (⚠️ ours, for
     now): he neither corners nor is cornered by a force on it.
   - **Full cover**, from the ground, every upkeep (the setup's and the
     turn's), as long as it is at the loopholes, and walked away with by
     nobody: it is not a prepared position. It shows as partial in the
     turn it fires, as any full cover does (decision 7).
   - **Out of HE's reach.** Shells, mortars and charges on the map never
     reach anyone below (`onSurface`), and an HE shot at a man in a buried
     bunker is refused ("the enemy is below ground"). Directional cover is
     not asked: the ground has no side.
   - **The blind spot** is the surface bunker's, from the portal: 45°
     either side of the way the passage leads in (`exit`).
   - **Firing shows the portal**, as any fire from within 5 m of a
     portal of one's own tunnel does (step 5, `fireShowsPortal`).
   - **The drill goes in.** An assault on a force in a buried bunker is
     Knock Out a Bunker's: from within the assault's last bound of the
     portal, the portal known, the attacker goes down it as the turn
     closes, and the fight is the tunnel's, room by room. A grenade goes
     in through the aperture before the first room is entered, the
     drill's step 6e, though no grenade is thrown below unless planned
     (question 9), and even where the passage turns too soon for one
     below, being thrown in from outside (⚠️ ours, that last). The same
     holds for an order to clear the tunnel given at a bunker's portal:
     the drill is the same whichever order sends the men down. The
     defenders at the loopholes start in the room at the portal, nearest
     it first, prepared, more than its cells sharing its last; the rest of
     the tunnel's men as step 5 posts them.
   - **On the map**, a known buried bunker's portal is ringed with a
     dashed circle, its title "בונקר קבור של האויב". A force in it gets
     the combat panel's fire controls, with a line on what the bunker
     does. A spec draws one with a portal's `bunker` key (make-scenario.py).
     The scenario `yokneamBuriedBunker`: yokneamBunker's ground and forces,
     the fire team below at a portal where that bunker stands, its passage
     leading 60 m west to a second portal BLUE does not know.
   - **Measured** with `npm run bunker-sim` (rows added; 100 seeds,
     8001-8100):

     | Case | Won | Turns to win | BLUE men down | RED men down |
     |---|---|---|---|---|
     | bunker, from the exit's side | 100% | 5.0 | 1.87 | 4.00 |
     | bunker, from the loopholes' side | 82% | 6.2 | 3.10 | 3.25 |
     | a house of that outline | 82% | 6.2 | 3.86 | 3.22 |
     | buried, from its passage's side | 31% | 5.0 | 1.47 | 1.15 |
     | buried, from the loopholes' side | 79% | 6.1 | 4.78 | 2.88 |

     From the front it wins as often as the bunker above ground does, at
     half as many men again (4.78 against 3.10): the last bound is under
     its fire, and the fight below is in the dark. From behind it never
     fires, so its portal stays unknown, and the squad goes in only where
     it walks onto the portal and finds it (31%): a silent buried bunker
     is not found by an attack that does not look for it.
     `scenario-sim --scenario yokneamBuriedBunker --n 20` (seeds
     1000-1019): attacker wins 90%, defender 5% (5%), draws 5%, in 3
     turns. The platoon's fire draws the bunker's, which shows its portal,
     and its three squads go down it at once, 24 men on 4. Rerun once the
     team could hold covering fire (it does, from turn 1): the same
     figures. From the bunker's eye height the rise toward the town hides
     everything past about 40 m, as it does from the bunker above ground,
     so the covering fire has nothing to answer until the last bound.
   - **A fight below over in the turn it began** now keeps its portal:
     the report carries it (`InteriorReport.portalAt`), so the tab names
     its square and, gone in by a buried bunker's portal, reads "בונקר
     קבור ב…". Before, such a tab named no square, the engagement having
     gone with its `way` before the app read it; found by the drive.
   - **Driven** in the browser on `yokneamBuriedBunker`. Against the
     computer: a squad sent to 22 m east of the portal drew the bunker's
     fire on turn 8 ("חוליית הבונקר יורה על כיתה 1: רימוני רובה"), the
     ringed portal appeared with the title "בונקר קבור של האויב" and the
     log "נודע על בונקר קבור של האויב בריבוע 0394", the assault read
     "יורד אל הבונקר הקבור — הקרב מתחת לקרקע", and on turn 9 the
     defenders surrendered; the tab read "בונקר קבור בריבוע 0394 · 0/6 ·
     הסתיים". Hotseat: RED's combat panel for the fire team showed the
     bunker's line and its fire controls. The console stayed clean.

   **8c, the basement, built 2026-12-31** (question 15 (c), question 16
   (a), and the author's ruling of that day, "A real storey of the
   house"; floorPlan.ts `FloorPlan.basement` and `groundOf`, resolver.ts,
   coupling.ts). A house a tunnel's portal lies in has a basement, the
   first such portal's in the map's order; no other house has one.
   - **A storey under the ground floor.** It is the plan's first storey,
     level -1, under the storeys as they were in a house of two storeys
     or more (a one-storey house gains stairs for it, which change its
     ground floor's rooms): its rooms are cut as any storey's, from the
     same outline, with the house's stairs going down to it, no door out
     and no windows (⚠️ ours), and the portal on the floor cell nearest
     it. Everything that meant "the ground floor" by storey 0 now means
     `groundOf(plan)`: the breach and its blast, the front door, the
     street the men at the windows see, the windows' heights, the climb
     by the stairs, the stair lane and the security left at its foot.
     Found by writing the tests: `breachCell` and `facingOf` read the
     basement as the ground floor and put a breach where the basement's
     rooms said.
   - **Cleared by the house drill, last.** The storeys from the ground
     floor up (or from the top down, from the roof or by the inside
     stairs) as before, then the basement, down the stairs with a grenade
     down the stairwell as the drill throws one. ⚠️ Ours, the order: the
     drill says nothing of a basement; going down is the way it clears,
     and an "underground route into the basement" is an approach the unit
     guards once the building is taken (TC 3-21.76 (2025), para A-11).
   - **Its defenders.** By default the house's defenders are posted a man
     a room through every storey, the basement's rooms with the rest. A
     defending force's plan may hold it: storey -1 (the plan card lists
     "מרתף" with the storeys; the log words it "מחזיק במרתף"). A defender
     falling back in the basement with no room left goes down the
     portal, if the tunnel is his side's and the portal not sealed (else
     he fights where he stands), and a defending force most of whose men
     left that way goes below at the portal, into the tunnel, as a force
     that went down it does (⚠️ ours, "most"). The force goes as a whole
     where most of its men went: its men who left by the door go below with
     it, or, where most left by the door, those who went down are at the
     door with the rest (⚠️ ours: a force is one mark on the map).
   - **Joining.** A force joining the fight, or counterattacking into it,
     comes in on the ground floor (found by the review: it was put on the
     plan's first storey, the basement, on a cell outside, and never got
     in; 0 of 15 battles against 14 of 15 without a basement).
   - **Found by clearing the house.** The side that clears the house
     knows every portal under it, the basement's and any other; a house with no room for stairs down
     has no basement (⚠️ ours), the portal in its ground floor, found by
     clearing it the same way. A force going by the house does not
     find it, as it may a portal in the open within 20 m of its bound
     (found by the measurement: BLUE, starting 19-23 m east of the house,
     knew the portal at the end of 13 battles in 20, battles it lost in
     one turn among them; the test's squad walking 14 m past the house
     found it 10 times in 30 with the fix undone).
   - **The tab** draws the basement as a storey of the house, named
     "מרתף", beside the others, with its portal ringed ("פתח המנהרה"):
     the defender's always, the attacker's once he knows its room. The
     attacker sees the basement, and counts its rooms, only once he knows
     something on it (a man of his has been there, or he saw one there):
     until then it would tell him of the tunnel (found by the review). The
     computer's drill sends squads in for the storeys seen from outside,
     not for a basement. Its rooms, men and grenades are counted by the
     storey's place in the plan, not its level.
   - **Checks.** `interior-sim --houses 20` the same to the byte as before
     (no house in it has a basement). No scenario had a portal in a house
     before this one, so no existing battle changed. The scenario
     `yokneamBasement` is `yokneamHouse` with a RED tunnel from under the
     house about 70 m west to a portal in the gully, neither portal known
     to BLUE. `scenario-sim --scenario yokneamBasement --n 20` (seeds
     1000-1019): attacker wins 60%, defender 30% (0% out of time), draws
     10%, in 2 turns (median); `yokneamHouse` the same way: 55%, 35%, 10%,
     in 2. Measured before the fix to finding the portal: 55%, 45%, 0%. In both the squad is mostly broken from
     outside first (out by HE 55%): 5 battles in 20 opened a fight
     inside, none ended in it, and no defender went below. So the figures
     measure the house's approach, not its basement; the tests measure
     the basement (`basement.test.ts`): over 20 houses, the defenders
     there withdraw down an open portal and never a shut one.
   - **Driven** in the browser on `yokneamBasement`. Hotseat: RED's plan
     card for the house listed "מרתף", "קומת קרקע" and "קומה 1", and held
     the basement alone ("תכנית הקרב בתוך מבנה עודכנה"). Playing RED
     against the computer attacking (`vs=attacker`, seed 7): BLUE blew the
     east wall and went in on turn 14; the tab read "בית בריבוע 0394 ·
     1/24", its storeys "מרתף", "קומת קרקע", "קומה 1", the basement with
     no windows, its stairs under the house's, RED's men in it and the
     portal ringed. The fight went on to 9 of 24 rooms by turn 38, when
     RED's side was out of the fight: the attack never reached the
     basement. With the basement alone held (seed 1), the squad was
     broken by fire from outside on turn 15 before any assault: a plan
     inside counts only once a fight inside begins. The console stayed
     clean. Not driven: a defender going down the portal in the browser;
     the tests have it.
9. **Trenches** (question 14): the trench grid and Enter a Trench.

   **Built 2026-12-31** (question 14 (c); terrain.ts `Trench` and
   `trenchAt`, tunnel.ts `generateTrenchPlan` and `openTrench`,
   coupling.ts `startTrenchFights`, resolver.ts `bothWays`, game.ts's
   assault). The map until a force assaults into one, then its own grid,
   as a house is.
   - **On the map.** A spec draws trenches (make-scenario.py `trenches`):
     legs of points, each 1 m wide unless it says (⚠️ ours). An open
     trench is on both sides' maps from the start, a dark cut with its
     spoil either side (the author, 2027-01-01: "Open trenches should be
     visable"). A covered trench, `"covered": true` in the spec, is a tunnel
     ("covered trenches should be treated like tunnels"): make-scenario.py
     writes it into the map's tunnels, its legs the passages at the
     trench's width, walked single file (`semiRestricted`, ⚠️ ours: a
     trench dug armpit deep with a roof over it), a portal at each end no
     other leg shares, known to its own side only; nothing of it is on the
     map, and everything a tunnel is follows (finding its portals, moving
     below, the fight in the dark). Between the review and the ruling an
     enemy trench was hidden until seen; the ruling took that out. A force within 3 m of a
     leg and its half-width (⚠️ ours, `TRENCH.reachM`) is in it, the first
     in the map's order, and has full cover there: a position dug "armpit
     deep" (TC 3-90.10 (2026), para 4-19), the last level digging reaches
     (decision 12). Fire and shells reach it on the map as any force in
     full cover, from every side, as a house covers (decision 85,
     `directionalCoverModifier`). Found in review: a force with a prepared
     position facing its front kept only that position's share from the
     flank and rear, the trench adding nothing.
   - **The assault goes in.** An infantry assault on infantry or a command
     group in a trench goes in over its side at the trench's point nearest
     the attacker (step 3a, "Selects the entry point"; ⚠️ ours, the
     nearest), the target and that point both within the assault's 25 m.
     The log says "נכנס אל התעלה מעל דופנה — הקרב בתוכה". The fight begins
     as the turn closes with every free enemy infantry or command force in
     that trench, wherever along it; a force outside it is not in the
     fight. The attacker stands at the opening.
   - **The grid** is dug as a tunnel's: the legs are runs, cut into
     segments at every corner and junction ("clearing to the first corner
     or intersection", step 5b), the segments its rooms; open to the sky,
     so no darkness. It has no way in until an assault opens one, on a run
     and not a corner's or a junction's short piece: the two who go in
     "move in opposite directions down the trench", so they land between
     corners. Found by driving it: gone in at the apex of a zigzag, the
     attack lost 4.45 men of 8 in the first minute (20 seeds), most of them
     to the defenders of the two runs that meet there. The opening stays
     open, as a breach does, and a second squad comes in by it.
   - **The drill.** A grenade first (step 5b throws "two grenades in"; the
     room drill's one into the run, every man in it hit or stunned, as in
     a room), unless the force's plan forgoes it. Then the first two "move
     in opposite directions down the trench", #1 to the run's end one way
     and #2 to its end the other, and "halt and take up positions to block
     any enemy movement toward the entry point"; #3 and #4 a metre either
     side of the way in (⚠️ ours, as the room drill's last two, ATP
     3-06.11, para C-67). Before that, the house's points of domination,
     the corners of the run's extent, sent men along a diagonal run to its
     far corners: 3.9 men out in the first minute, now 2.7. The run gone
     into, cleared, is the foothold ("CLEAR", step 5d; "the foothold is
     secure", step 7): reported once, to both sides ("נתפסה דריסת רגל
     בתעלה", "האויב תפס דריסת רגל בתעלה"). Past it the room drill goes on
     run by run (⚠️ ours: step 7's "platoon actions to clear a trench line"
     are named and not given).
   - **Joining, counterattack, breaking**, as a house's (decisions 99,
     104): a second squad joins by the same opening, and a defender's
     reserve counterattacks into the fight. A defending force that breaks
     goes back along the trench toward the end of its legs farthest from
     the opening, a run's bound at most (100 m), on the trench's line
     (⚠️ ours), where another assault can find it. A force in the fight is
     refused anything outside it in a trench's words, "נלחם בתוך תעלה".
   - **Seen.** A man in the fight is on the map at his cell, his eye 0.5 m
     above the ground (`TRENCH.eyeM`, the full-cover eye, ⚠️ ours): seen
     and fired at from outside, and seeing out.
   - **The tab** is "תעלה בריבוע X · c/n", the square where the assault
     went in (in the report the turn it began, as a tunnel's portal is:
     found driving it, a fight thrown back in its first minute lost its
     square). It is the tunnel's window, zooming and panning, drawn whole
     for both sides (the trench is on both maps), headed "הסתערות לתוך
     התעלה" or "הגנה על התעלה", counting "קטעים טוהרו". The log reads
     "קרב בתעלה: …".
   - **Measured**, 100 seeds each (1-100, and 101-200 after the slash):
     a squad of 8 into a zigzag fire trench 60 m long, a corner every
     15 m, against the same defenders at a 16 × 12 m two-storey house:

     | Defenders | Where | Cleared | Turns (mean) | Attackers out | In the first minute | Defenders out |
     |---|---|---|---|---|---|---|
     | 4 | trench | 91 / 91 | 22.3 / 22.4 | 1.55 / 1.59 | 0.73 / 0.69 | 2.22 / 2.09 |
     | 4 | house | 76 / 65 | 29.1 / 28.6 | 2.08 / 2.54 | 0.16 / 0.18 | 2.03 / 2.05 |
     | 8 | trench | 54 / 58 | 21.4 / 24.9 | 3.00 / 2.96 | 1.66 / 1.51 | 3.79 / 3.79 |
     | 8 | house | 40 / 45 | 29.4 / 30.4 | 3.61 / 3.62 | 0.50 / 0.45 | 3.47 / 3.59 |
     | 11 | trench | 22 / 23 | 19.7 / 19.1 | 4.06 / 4.30 | 2.38 / 2.67 | 5.00 / 5.03 |
     | 11 | house | 17 / 20 | 30.3 / 28.4 | 4.33 / 4.23 | 0.74 / 0.60 | 4.02 / 4.43 |

     The trench costs the attack less than the house, or the same against
     11, and is cleared more often and sooner; but more of its losses come
     in the first minute. Of the 298 hits on the attack in the first
     minute of 100 fights against 8, 202 came from defenders in the corner
     pieces, firing down the run the attack went into. Doctrine has the
     base of fire "continues to suppress adjacent enemy positions"
     meanwhile (step 5e). The author's ruling (2027-01-01): "Suppress the
     corners"; built as *The base of fire on the corners*, below. The long fights, at the house as in the trench,
     are the room drill's halt of 600 s a man down (`casualtySeconds`, the
     existing calibration). Found in review: the table this replaces, at
     20 seeds, was taken before the last change to the opening and
     overstated the first minute (2.70 against 8; 1.55 at the commit, on
     the same seeds).
   - **The base of fire on the corners** (the author, 2027-01-01,
     "Suppress the corners"; coupling.ts `heldDown`, resolver.ts
     `InteriorFight.heldDown`). The base of fire "shift[s] fire away from
     entry point and continues to suppress adjacent enemy positions"
     (step 5e). Each minute of a trench's fight, a defending force under
     suppression on the map (decision 91's count, as the turn closes,
     before upkeep halves it) has each of its men in a piece that meets the
     foothold's run, through the cut at either end, fire at the force's aim
     under it: ×0.75 suppressed, ×0.5 pinned (`suppressionAccuracy`, the
     map's figures). Not in a piece the attack has gone into: there the
     fire has shifted "as the assault squad advances" (step 5f). ⚠️ Ours:
     the pieces (those that meet the foothold, the corners at a zigzag's
     run), and its aim alone (a man held down still moves as the drill
     says). No fire on the map, no change: the fire must come, and must
     reach a dug-in force hard enough to suppress it. One rifle squad
     firing once a turn from 100 m puts 7 on a squad in full cover, which
     halves to a standing 14, short of the 15 that suppresses; a squad and
     a machine gun together suppress it at every assault.

     Measured, 100 seeds each (1-100, and 101-200 after the slash), a
     squad of 8 into the 60 m zigzag, with morale; the base of fire a
     squad of 8 and a machine gun of 3 on the flank, 100 m east of the
     trench's end, firing at the defenders every turn from the turn of the
     assault:

     | Defenders | Base of fire | Rule | Cleared | Attackers out | In the first minute | Defenders out |
     |---|---|---|---|---|---|---|
     | 4 | none | — | 90 / 93 | 1.64 / 1.45 | 0.72 / 0.69 | 2.19 / 2.17 |
     | 4 | squad and gun | off | 86 / 81 | 0.87 / 0.82 | 0.65 / 0.62 | 1.24 / 1.20 |
     | 4 | squad and gun | on | 88 / 89 | 0.79 / 0.62 | 0.57 / 0.44 | 1.25 / 1.19 |
     | 8 | none | — | 55 / 54 | 3.18 / 3.14 | 1.71 / 1.51 | 3.91 / 3.88 |
     | 8 | squad and gun | off | 61 / 58 | 1.81 / 1.57 | 1.63 / 1.33 | 2.34 / 2.20 |
     | 8 | squad and gun | on | 69 / 66 | 1.46 / 1.30 | 1.22 / 1.05 | 2.37 / 2.22 |
     | 11 | none | — | 21 / 19 | 4.36 / 4.40 | 2.46 / 2.64 | 5.10 / 4.96 |
     | 11 | squad and gun | off | 46 / 41 | 2.38 / 2.81 | 2.05 / 2.59 | 3.20 / 3.18 |
     | 11 | squad and gun | on | 53 / 49 | 2.12 / 2.33 | 1.86 / 2.04 | 3.22 / 3.27 |

     With no base of fire nothing moves, to the digit. The base of fire
     was already worth half the attack's losses, by the fire that hits the
     defenders' men seen from outside; the rule takes a further quarter
     off the first minute and clears more trenches. The first minute is
     still dearer than at a house's door (0.50 against 8): the corners are
     held down, not silenced, and the grenade and the drill are as they
     were. Seen working: the defending squad suppressed at every one of
     the 200 assaults, and the pieces held down the two corners at the
     ends of the run gone into.
   - **Checks.** `interior-sim --houses 20` the same to the byte (no house
     changed). No scenario had a trench before this one. The scenario
     `telAzekaTrench` is `telAzekaAssault` with RED's positions dug as
     three zigzag trenches, one to each (the west squad and machine gun,
     the east squad, the reserve and the other gun). `scenario-sim
     --scenario telAzekaTrench --n 100` (seeds 1000-1099): attacker wins
     49%, defender 47% (0% out of time), draws 4%, in 15 turns (median),
     the same as `telAzekaAssault` but for its counterattacks (3% against
     2%): the computer's company attack reached an assault once in 15
     battles measured (out of range), so its battles are decided by fire
     and morale before any trench is entered; and RED's positions there
     are prepared and face the attack already, so the trench's cover from
     the flank is the only cover it adds. A trench fight there is a
     player's assault.
   - **Driven** in the browser on `telAzekaTrench`, hotseat, seed 1: the
     three trenches drawn on the map; BLUE's 3rd squad of 1st platoon
     walked up the ridge in 11 turns (RED holding its fire) and assaulted
     the west trench's machine gun from 20 m; the log read "נכנס אל
     התעלה מעל דופנה — הקרב בתוכה". Against 11 men the attack was thrown
     back in 20 seconds ("התקיפה בתעלה נהדפה", BLUE's losses heavy, RED's
     one man). The tab, "תעלה בריבוע 0494 · 0/7 · הסתיים", read from
     RED's side "הגנה על התעלה" over the zigzag, the opening on a run's
     south side beside the apex, RED's men a segment each, and RED's plan
     cards "לסגת מקטע שקטע שכן לו נכבש". An earlier run, before the way in
     came with the report, showed the same fight's tab with no square. Against the
     computer's RED (`vs=computer`) the same squad arrived neutralised by
     the platoon's fire on every turn from 14 to 60 and never assaulted.
     The console stayed clean.

## Cost and determinism

**Cost** (an estimate to prove, ⚠️ ours):
- A 200 m tunnel, 1–2 m wide, at 0.5 m cells is about 1,600 floor cells,
  about the size of a two-storey house (urban-design.md: about 800 a
  storey).
- Sight lines are longer down a straight passage, up to a few hundred
  cells, and fewer, since turns break them.
- A house cost 1.2–1.7 ms a turn (balance.md), so a tunnel should cost a
  few ms.
- **The trap is the grid's box.** A `FloorPlan` is a dense rectangle. A
  winding 300 m network in a 300 m by 300 m box is 360,000 cells a storey,
  nearly all rock: a `Uint8Array` and an `Int32Array` of that size, and
  flood fills over all of it. Step 1 measures this. If it costs too much,
  a tunnel is cut into local grids joined at their ends, or stored
  sparsely.

**Determinism** is as for the house: the generator on its own `unitSeed`
stream, every draw in the fight from `Rng`, every plan journaled, and only
basic arithmetic. Sight ranges compare squared distances, and anything
more uses floorPlan.ts's own `squareRoot`.

## Not found in the corpus

- **No pace or time** for clearing a tunnel or a trench. The searches for
  "per hour", "minutes" and "rate of" in ATP 3-21.51 found none. The one
  figure near it is ATTP 3-06.11's 15 and 10 minutes at a manhole
  (para 7-241).
- **No steps past the foothold in a trench.** The drill ends with "the
  platoon actions to clear a trench line", which ATP 3-21.71 names but
  does not give.
- **TC 3-21.76 (2025) has no trench or bunker drill text** in the corpus.
  The text of both drills is ATP 3-21.71 (2024)'s.
- **FM 3-34.170**, which ATTP 3-06.11 (para 7-217) sends the reader to
  for "subterranean detection, reconnaissance, maneuver, and destruction",
  is not in the corpus. Neither is FM 3-21.8.
- **No hit or blast figures for a hand grenade in a tunnel.** Figure 3-12
  is one breaching charge, as an example.
- "Ground penetrating" radar: no hit.
