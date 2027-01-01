# Handoff — where the project stands

**Start here. Current as of 2026-12-25 (night): merged to `main` (the author, 2026-12-25: "Merge to main now"): (a) the battle log tells a computer phase's refused shots once a reason, not once a force (`refusedShotsHe`, `668129f`); (b) urban design step 5, the screen for the fight inside a building (docs/urban-design.md, *Order of work*, step 5): a tab beside the battle map per house a force of the side at the screen fights in, the minute played second by second under that side's fog, and decision 101's plan set from the sidebar (`InsideView.tsx`, `InsidePlan.tsx`, `insideView.ts`; the engine keeps frames only when asked, `InteriorBattles.playback`); (c) a test APK, the browser build in a Capacitor shell (`android/`, `npm run android:apk`), with the fight-inside screen stacking its storeys on a phone. Before them: the UX/UI pass, round 2, done and merged (`4d9da2e`): decision 134 and everything on the plan before it are done. Round 2, each item in README decision 134's *Begun 2026-12-25* list and driven in the browser: the battle map and the debrief's map zoom and pan (`mapZoom.ts`; symbols keep their size on screen, ground lines their width; a drag, a finger's too, gives no order); a phone's narrow screen puts the map over the panel (a `@media (max-width: 760px)` block at the end of styles.css); a place in the log, the order's card and the debrief's timeline is the map's grid reference, read as TC 21-305-20 paras 7-8 to 7-12 reads one, and the map numbers its 100 m grid (`gridSquare.ts`: "לריבוע 0395", eastings then northings rising north from a false origin); a shot is said in words ("X יורה על Y": an arrow is not mirrored in a right-to-left line) and the debrief's step buttons point their own way; the order's tab gives the form two columns at 1280 px and keeps its problems and its button in view (`.order-submit`). Round 1 (the same day, the same list): the same order again, refused shots remembered, unique names, label declutter, dark form controls, registered targets on one point, the cache's word, the picker's cards. Check `git log` for the commits.**

**Next, in one line: the author tries the test APK on a phone (README *Roadmap*, Stage 4, *Begun 2026-12-25: a test APK*; `npm run android:apk`), and answers the three questions on step 5 under *Waiting on the author*, *The screen for the fight inside (2026-12-25)*. Underground is ruled (2026-12-31, all sixteen of docs/underground-design.md's questions as recommended; README decision 137): its *Order of work* goes ahead step by step, a throwaway prototype first. What the phone shows decides what comes next; the queue under *What I would pick up next* is still open. Building the APK in a cloud container: the session's network must reach dl.google.com (the SDK) and Maven Central, which answered 429 here; a Gradle init script in `~/.gradle/init.d/` pointing `repo.maven.apache.org` at `https://gcp.mirrors.maven.org/maven2/` got round it (this machine's, not the repo's). The author's standing word, 2026-12-24: "you can go ahead and implement all items on our plan. Test, commit and merge at your discretion. Whenever something isn't clear, use doctrine. If it is still not clear, ask me." The larger roadmap (README *Roadmap*, docs/business-plan.md) is drawn as a private artifact page, "Tactical roadmap".**

**Traps from round 2:** SVG text inherits the page's right-to-left direction, so its `text-anchor: end` lands on the left (the grid's northings set `direction: ltr`). React's `onWheel` is passive: a wheel that must not scroll the page needs a native listener with `{ passive: false }` (MapView). A touch drag ends in no click, so a flag cleared only by the click outlives it (MapView clears it at each press). Playwright drives touch through CDP `Input.dispatchTouchEvent` (an iPad Mini context); a fieldset is as wide as its widest select unless given `min-width: 0`.

**The defence's order, carried out headless, 2026-12-24** (README 134, *Step 4, the defence's order*; the author's card: a battle position "starts in it, dug in"; an engagement area "fires in it, open fire there"; "Tel Azeka, roles swapped"): `DefenceOrder` (mission `defend`, intent and drawn measures); a battle position sets its platoon in it in planning (`deployBattlePositions`, `Game.deployInPosition`), a force already inside keeping its post; an engagement area takes the registered targets (`planDefenderFires`'s area) and, with a trigger line, holds every weapon to 200 m until a seen enemy is in it or across the line (`openOnEngagement`). The brief gives the direction only (the author, 2026-12-25: `approach` in the scenario spec, `briefedApproach`): the browser's check reads no enemy, and a position with no room is told when the order is given (`battlePositionsWithoutRoom`). Measured (400 a cell, the browser's attacker): the defender 42.5% with no order, 47% with a battle position on the reverse slope and an engagement area below it (55.5% when it was planned on the true start line), 48% with one round its own posts, 33.5% with the area alone on the forward slope. Offered only where the brief names the edge (`offersOrder`). Tests: `defenceOrder.test.ts` in `src/app` and `src/sim`, `planning.test.ts`, `defenceResume.test.ts`; `scenario-sim --browser-attack --defend <file>`. In the browser at `?scenario=telAzekaAssault&vs=defence` (picker: *פקודת מבצע להגנה*): intent and chart, the order given, both sides played out, saved and resumed; since 2026-12-25 kept as a draft while written, and shown in the debrief.

**The trigger line, built 2026-12-24** (README 134, *Step 4, the trigger line*; the author: "lift fires on crossing"): crossed by a fighting squad of an assaulting platoon (or the platoon it names), it shifts its weapon's fires, or every weapon's, to marks more than 300 m from the company's squads (`crossTriggerLines`, `weaponLifted`); all tubes lifted lifts the fires. Measured: it costs plan A 19.5 at 250 m short (600 a cell), about 6 at 100 m (the edge of the noise): the fire it takes away is on the objective while the assault closes, and it spares nothing, since BLUE's own fire hits 0.01 of its men a battle either way (`tools/tl-trace.ts`). Tests: `triggerLine.test.ts` in `src/app` and `src/sim`, the resume tests in `opordResume.test.ts`; `jev-sim --tl`, `tools/tl-trace.ts`.

**The fire support coordination measures, built 2026-12-24** (README 134, *Step 4, the fire support coordination measures*; decision 128's ruling): a mark in a no-fire area is offered only while it fires on the squads (FM 3-09 B-33), none in a restrictive fire area or beyond a restrictive fire line, nor the priority target there (`fireRefusedAt`); a mark beyond a coordinated fire line or an FSCL, or in a free-fire area or a kill box, is tagged cleared and the order's fire takes it planned or not, sure or not (`fireClearedAt`, `CLEARED_BY`, `fireAnswer`). Measured (600 a cell): a coordinated fire line 300 m short takes plan D 46.3% → 60.0% and A 71.8% → 77.7%; the restrictive ones on the objective cost A 23 to 50. Tests: `fscm.test.ts` in `src/app` and `src/sim`, one in `opordResume.test.ts`; `jev-sim --fscm`, `tools/tl-trace.ts`'s fifth argument. (Then still drawn only: the engagement area and battle position, carried out since in the defence's order; the drawn-only rule went 2026-12-25.)

**The target reference point, built 2026-12-24** (README 134, *Step 4, the target reference point*): each drawn point, up to 3 (`TRPS_A_COMPANY`: a tube's 6 less the plan's 3), is registered for every tube before the battle (`orderTargetReferencePoints`). Measured: no difference, since the plan already registers where the company calls fire. Tests: `targetReferencePoint.test.ts` in `src/app` and `src/sim`; `jev-sim --trp`.

**The attack-by-fire position, built 2026-12-24** (README 134, *Step 4, the attack-by-fire position*): a platoon task of its own, "attackByFire", with its drawn position; each needs the other. It fires from the position to the end, never assaults, is not the assault's support (no wait for it), and is offered by the commander's question only where the position is drawn. Tests: `attackByFire.test.ts` in `src/app` and `src/sim`; `jev-sim --abf`.

**The probable line of deployment, built 2026-12-24** (README 134, *Step 4, the probable line of deployment*): while the company waits for its support to be set, an assaulting squad short of the line waits at it (`orderDeploymentLine`, `supportNotSet`). It is not where the fires lift: counting it there cost plan D 9 points before it was fixed. Measured: no difference (balance.md). Tests: `deploymentLine.test.ts` in `src/app` and `src/sim`.

**The direction of attack, built 2026-12-24** (README 134, *Step 4, the direction of attack*): an axis with `direct` set. Nobody is bypassed, the route is left only for an enemy within 150 m, one a unit of the two. Tests at the end of `axisOfAdvance.test.ts`; `jev-sim --axis <m> --direction`. A company on one straight route wins 47.3% against 72.5% with nothing drawn (plan A): that is what doctrine calls "more restrictive", not a fault to fix.

**The session of 2026-12-23: the doctrine from a cloud session.** `tools/doctrine.py` works without the index, on text fetched from the author's Drive (AGENTS.md, *In a cloud session the index is not there*). **The export is done** (the same day): nine pieces, on the author's Drive in the folder `doctrine_export`, inside his Tactical folder. A new cloud session finds them by searching Drive for the title `doctrine_text`, downloads all nine and runs `--import`; it should report `9 of 9 pieces held` (237,370 chunks, 455 manuals: checked). It needs no index and no question to the author. No game code changed in that session.

**The axis of advance, built 2026-12-23** (four rulings by card; README 134, *Step 4, the axis of advance*; do not re-propose any):

- **What it does:** any unit down to a squad may have one, inside its
  superior's. A force goes to the tail, moves inside the width by covered
  ground, and leaves it to close on the enemy it assaults, or at the tip.
  Enemies outside it are gone by, all of them or up to the size set on it.
- **Built for scale.** The author: "this game will later be scoped up to
  division level". `unitTree.ts` reads who answers to whom from an id of any
  depth; do not write a company-only version of it for the next measures.
- **Where it lives:** `axisOfAdvance.ts` (geometry, bypass); `order.ts`
  `axesInForce`; `orderTask.ts` `axes`; `drill.ts` `axesNow`, `axisShare`,
  `AxisEnemies`, `DrillState.pastAxis` / `axisShares` (saved). Tests:
  `axisOfAdvance.test.ts`.
- **Measured, do not re-derive** (balance.md, *The axis of advance*;
  `jev-sim --axis <m> [--axis-width <m>] [--bypass team|squad]`): plan A
  75.0% with none, 73.5% at 400 m wide, 57.0% at 200 m, 40.0% at 60 m.
- **Found by its tests:** `coveredStep` never looks for cover toward a place
  within one step, so a force given its next point that near takes none.
  Aim it well along the way.
- **Review caught, now tested:** from its own tip a platoon went back to the
  form's flank point; a platoon that bypassed every enemy known held the
  others back as if far behind; moving up, or going to a support position,
  did not go on by the superior's axis. All three were a rule written in one
  place and not in its siblings: use `nextByAxis`.
  And in the fire phase, a squad gave up a bypassed enemy in plain sight for
  one it might not assault yet: `mayAssault` in `drillCombat` is now the one
  place that says who may be assaulted.
- **Driven** (`?scenario=telAzekaAssault&vs=opord&seed=1001`, 1280×900): a
  company, a squad's and a platoon's axis; the platoon's, outside the
  company's, marked drawn only; saved, reloaded at turn 19, the recording
  the same as the unbroken battle's.
- **Saves:** `ORDER_DRAFT_VERSION` 4; an older planning draft is dropped.
- **Width unless set** (`axisWidthM`): 400 m for the company and 200 m for a
  platoon, both the author's rulings the same day; 60 m for a squad, ours.
  Measured (docs/balance.md; `jev-sim --axis-of platoon|squad|<unit>
  [--axis-spread <0 to 1>]`): platoons win 6 to 19 points more at 200 m than
  at 60 m; for a squad 120 m measured no better than 60 m (plan A). A platoon
  is told by its name (`BLUE-1`): before the operation order is offered on a
  scenario whose own forces have two-part names (`telAzeka`, `yokneamIllit`,
  `yokneamUrban`), see to it that a lone machine gun team is not taken for one.
  With it: the width box takes a number typed digit by digit (200 used to come
  out 400), and a wide arrow's head no longer covers most of its length. A
  saved battle keeps the width its order was given with (`withOrderedWidths`).
- **Waiting on the author:** the ⚠️ Ours list there.

**The phase line, built 2026-12-23** (three rulings by card; README 134, *Step 4, the phase line*; do not re-propose any):

- **What it does:** each platoon reports once when its first squad crosses.
  Nobody stops unless a halt is set on the line. A halt is released by one
  of four: every assaulting platoon still able to move is up; a set turn;
  the enemy in sight near the objective; the commander's word.
- **Where it lives:** `order.ts` `HoldRelease`; `orderTask.ts` `phaseLines`;
  `drill.ts` `phaseLineHalts`, `settlePhaseLines`, `releasePhaseLine`
  and `DrillState.phaseLineEvents` / `shortOfPhaseLine` (saved);
  `orderedAttacker.ts` `linesOnOrder`, `releaseLine`; `orderText.ts`
  `phaseLineReports`. Tests: `phaseLine.test.ts`.
- **Measured, do not re-derive** (balance.md, *The phase line*;
  `jev-sim --pl <m> [--hold allUp|enemyFound|onOrder|<turn>]`): plan A
  75.0% with none, 72.5–77.0% with a halt: inside the noise.
- **Saves:** a planning draft kept from before is dropped
  (`ORDER_DRAFT_VERSION` 3). The order version is unchanged.
- **The battle log's turn numbers were one too high in an order's battle**,
  and are fixed: `pushLog` read the turn when React drew, after the turn
  had been played. A value used inside a `setX((old) => …)` must be read
  before it.
- **Found, not fixed:** on seed 1053 (plan A, nothing drawn) BLUE-1's
  squads never leave where they began, unhurt; one battle of 200. In
  `drillMovement` they are given a step every other turn and do not move.
  Probably `coverNear` puts the step's end back in the cover they stand in;
  not confirmed. Under "every platoon is up" the others wait for them to
  the time limit.
- **Review caught, now tested:** the halt was judged before a phase's acts
  and released after them. An assault that put out the enemy who had opened
  the line left the rest of the company halted for good (49 of 50 seeds in
  a set-up case; none of the 200 measured battles).
- **Driven** (`?scenario=telAzekaAssault&vs=opord&seed=1001`, 1280×900):
  two lines, the first held for the commander's word. The auto-play paused
  at the halt; it was saved, reloaded and released; the reports stood in
  the log and the debrief on the same turns; RED's debrief showed none.
- **Trap:** a finished battle keeps no save. To look at its debrief, save
  the recording before leaving the page.
- **Waiting on the author:** the ⚠️ Ours list there. First of them: a
  platoon that is able to move and does not come is waited for, however
  long.

**The session of 2026-12-09: decision 134 steps 3 and 4 (first two), and the map's signs by doctrine.** Commits `c5bf0b9`, `6745408`, `b4206bd`, `eb6d9db`, `3c96bcc`, `958d004`, `b8c16dc`, `ab65555`, `94344a3`. The header as it ran before is in [handoff-archive.md](handoff-archive.md), *2026-12-09 — the header through decision 134, step 2 (the session of 2026-12-08)*.

- **Step 3, a boundary request redrawn by the player** (four rulings by
  card; README 134, *Step 3*; do not re-propose):
  - A request is answered three ways: the game's sideways move, a
    redraw on the chart, or a refusal.
  - The form's boundary is redrawn the same way.
  - Any line the player draws is taken.
  - A button between turns redraws it unasked.
  - Headless, `--boundary-requests grant|refuse` answers as before.
- **The signs by FM 1-02.2** (two cards; README 134, *The signs and
  markings by doctrine*; do not re-propose):
  - Friendly measures are drawn black and solid.
  - Each line carries its function at both ends: LD, PL, FCL, LOA…
  - Each area carries its function inside: OBJ, ASLT…
  - A boundary is drawn heavy, with its echelon mark and the designation
    of the unit on each side.
  - Abbreviations are in doctrine's English; designations are short, as
    the game names them.
  - The battle map draws the order the way the chart does, in place of
    the form's yellow marks.
- **Step 4, the drawn line and point of departure** (eight rulings by
  card; README 134, *Step 4*; do not re-propose any):
  - Before H-hour the main body waits behind a drawn LD: in the nearest
    dead ground behind it where the form says dead ground, else 15 m
    short of it.
  - Only the scouts cross before H-hour.
  - Forces already past the LD at the start count as across.
  - A PD is given a platoon on the chart. That platoon waits at it and,
    at H-hour, goes by it first.
  - Moving up is crossing, but only for the squads the company actually
    gave a place (`movedUpSquads`, saved).
  - With no scouts the company goes at once, each platoon by its PD.
  - A PD more than 50 m off the drawn LD (`PD_OFF_LINE_M`) is drawn
    only, with its reason shown (`DRAWN_ONLY_WHY_HE`; since 2026-12-25 refused, `pointOfDepartureOffLine`).
  - **The cost stays as ruled:** a drawn LD never pays on Tel Azeka.
- **Measured, do not re-derive** (balance.md, *The line of departure*;
  `jev-sim --opord ref:<plan> --ld <m> --tally --seed 1000 --n 200`):

  | Plan | No LD | LD at the company's front | 50 m ahead | 150 m ahead |
  |---|---|---|---|---|
  | A | 75.0 | 65.5 | 61.5 | 39.5 |
  | B | 48.5 | — | — | 32.0 |

  - At 150 m the main body waits about 250 m from the defence, in its
    sight. Dead ground is judged from the plan's suspected points, never
    the truth.
  - On seed 1003 the company lost 13 men while held and broke on turn
    12.
  - Spreading the squads apart (they had stacked) moved nothing: 41.5 →
    39.5.
  - Nothing drawn is the same battle: parity 8 of 8.
- **Where it lives:**
  - `order.ts`: `CARRIED_OUT`, `measureRefusals` (the PD-on-LD rule),
    `oneLineOfDeparture`.
  - `orderTask.ts`: `lineOfDeparture` via `departureAlong`;
    `pointsOfDeparture` by platoon.
  - `drill.ts`: `departurePostFor` (each place chosen once and kept in
    `DrillState.departurePosts`; `null` means already across), `clearSpot`
    (15 m apart), `movedUpPast`, and the PD pass-through after release
    (`passedDeparture`).
  - `company.ts`: `movedUpSquads`, `suspected`, `waitInDeadGround` on
    `CompanyOrders`.
  - `session.ts` validates the new saved fields.
- **✅ The temporary drawn-only rule (the author's, 2026-11-30) is gone,
  2026-12-25** (README 134, end of step 4): an order with a drawn measure
  the battle would not carry out as drawn is refused (decision 128), the
  chart marking it "נדחה" with the reason (`measureRefusals`,
  `refusedMeasures` in `order.ts`; `chartRefusals` in `chart.ts`). Every
  reader of the order's measures reads `order.execution.measures` as it
  is: a valid order holds none the battle ignores.
- **Facts a next session needs:**
  - **Order files and saves:** an order file the form wrote before
    `b8c16dc` with an LD drawn carries both the start line and the drawn
    line. It is now refused (`oneLineOfDeparture`), and a saved battle
    with one is refused with its reason.
  - **Order version:** still `2026-12-08.1`.
  - **`--ld`:** draws a 900 m LD square to the line of attack.
  - **Where meaning goes:** a new measure's meaning goes into
    `orderTask.ts` and `drill.ts`, never into either caller
    (`OrderedAttacker`, `runScenarioBattle`).
- **Waiting on the author** (README 134, Step 4's ⚠️ Ours, none
  questioned yet):
  - The numbers: 15 m behind the line; 25 m spread at the PD plus up to
    30 m to stay clear; 15 m between places; dead ground sought within
    300 m on a 20 m grid; 250 m enemy-near.
  - Dead ground is read from the plan's points only. With none within
    300 m the squad waits at the line, in sight.
  - "Its own lane" ignores a drawn boundary, so a squad's place can fall
    in the next platoon's lane.
  - A platoon given a PD goes to it even if it started past the LD.
  - Old order files with an LD drawn are refused.
  - Also still waiting: step 2's (a)–(g) and decision 132's ⚠️, listed in
    the archived header.
- **Reviewed:** `code-reviewer` on Opus, three rounds, last SHIP with
  nothing changed after. What it caught is tested in
  `drawnMeasures.test.ts`:
  - A platoon that moved up walked back to its PD.
  - A reserve walked back from the line to its old dead ground.
  - Squads with no assault place were sent back.
  - A split team inherited no "passed".
  - The drawn-only mark gave no reason.
- **Driven** (`?scenario=telAzekaAssault&vs=opord&seed=1001`, 1280×900):
  - The order: an LD at y 760, a PD on it for BLUE-1, and a PD 150 m off
    it for BLUE-2. Only the second was marked "משורטט בלבד", with its
    reason.
  - The battle map labelled the LD and both PDs.
  - At turn 6 the main body stood at the LD and BLUE-1 at its PD.
  - No console errors.
- **Traps from this session:**
  - **The browser pane:** chart drawing is scripted by dispatching
    pointer events on `svg.chart` through `getScreenCTM()`. A line is
    finished by a `dblclick`, then Enter.
  - **Why a cell moved:** `jev-sim --opord <plan> [--ld m] --trace --seed
    N --n 1` (added 2026-12-15) prints a battle turn by turn: held or
    going, H-hour, the men down and who was hit where, a side broken, the
    waits. Use it before writing a `tools/_dbg_*.ts` script; a question it
    cannot answer is a line to add to `battleTrace.ts`.
  - **The stop hook** runs the whole suite (about 2.5 minutes) whenever
    `src/` or `tools/` is dirty.
  - **The fixture:** `chart.test.ts`'s `everyMeasure` puts its PD on the
    fixture's LD. A new placement rule may need the fixture moved; never
    the assertion.

**Before it, still current** (2026-11-25 to 11-30): decisions 131 (sectors of fire), 132 (boundaries, with in-battle requests to redraw them — the first thing a subordinate asks the player during play) and 133 (small-arms friendly fire and masked fire). 133 moves every attack table: wins −10 to −13 in three cells of four, about a fifth of the attacker's losses its own fire, on our stray chances (0.05 / 0.10), which the author kept for now (2026-11-25) after seeing that figure — tentative, never tuned without him. Split boundaries save men under B at 3:1 (+7.5); sectors and the rest stay inside the noise on Tel Azeka. An OPORD battle is saved and resumed like any other (`OrderedAttacker.snapshot`/`restore`, the session's `opord` part, `opordResume.test.ts`). The order in the debrief is built (the *הפקודה* panel, `orderText.ts`; the enemy reads it only once the umpire's picture is revealed — do not re-propose). Decision 128's control measures are all built now except the FSCMs and the drawn kinds still drawn only. The sideways redraw of a granted boundary the author accepted for now (2026-11-25): with drawn lines on the chart, a granted change means the player redraws the lines — that is step 3. The commit gate enforces since 2026-11-25.

**The batches before that, kept for their figures** (the one below is of 2026-10-28).
Since the batch below: decisions 118–122 in the README (122, time costs the
attacker, is the latest), and the debrief's reinforcement narration. The
batch of 2026-10-21, night, kept here for its figures — since the late
handoff (`e41c93d`), every option the author's unless marked ⚠️:
- **The audit** ([drill-audit.md](drill-audit.md)): five areas read
  against the corpus by paragraph — the plain drill, the Western and
  doctrinal drills, the attacker's company, the defender, the fight inside.
  Eight rulings, every one the recommended option.
- **113, the doctrinal drill's fire teams**: a split team stays in its
  squad's platoon, no half-strength break-contact reflex, the 2A support
  team shifts and is released. **The doctrinal drill is the reference**
  (`REFERENCE_DRILL`): the browser computer and every tool, `--drill plain`
  for the untrained variant.
- **114, the attack**: the assault waits for its support to be set;
  halts and bounds in cover; consolidation once the position is seized
  (found first — without that the house went to 0%); the priority target
  where the enemy was found; the reserve before the base of fire; the 2A
  support team screens. **115**: greatest threat first, both sides.
- **116, the defence**: a machine gun's own trigger line (800 m), a
  platoon opens fire together, a reserve fires when attacked (amends 105),
  the mortars cover breaking contact and the counterattack.
- **117, the fight inside**: security left in rooms that hold a way on,
  a man down going in owed at CLEAR, #3/#4 to the entry wall, a squad's
  teams take turns, the leader out of the stack, no grenade upstairs.
- **The re-measure** (balance.md, *The re-measure after the drill audit*):
  reference 71% / 42.5%; plain 54% / 26.5%; the Claude commander 6 of 10
  at 3:1 (2 of 10 before) and 3 of 10 at 2:1, about $10 for twenty.
  `scenario-sim`: company 61%, urban 65%, raid 4%, house 88%.

Every new figure of ours is on balance.md, *The drill audit's own
figures*. Two reviews found real bugs in every batch (a rallied leader
made twice, the support wait reading the enemy's true position, the
reserve spent by other fire); all fixed with tests.

The previous header (decisions 103–112) is in
[handoff-archive.md](handoff-archive.md), *2026-10-21, late — the header
through decision 112*.

This is the working note for whoever
picks the project up next: the state of play, what is waiting on the author, and
what I would take next. It is **current state only** — history lives in
[handoff-archive.md](handoff-archive.md), and anything durable has been moved
out of here on purpose:

- [AGENTS.md](../AGENTS.md) — the operating manual: commands, conventions that
  are easy to get wrong, and how to drive the game in a browser.
- [README.md](../README.md) — the design: what is implemented, the **rules
  decisions**, the gap list and the roadmap.
- [docs/mechanics.he.md](mechanics.he.md) — the rules document itself.
- [docs/balance.md](balance.md) — every number that was chosen rather than
  transcribed, and the interactions to preserve when tuning them.
- [docs/review-checklist.md](review-checklist.md) — what to check before
  committing, written for any reviewer of any make.
- [docs/driving-the-game.md](driving-the-game.md) — scripting the browser to
  verify a change for real.
- [docs/sources.md](sources.md) — the reference library: every report and
  page the numbers were checked against, where to find it, how far it was
  read, the figures in play with their sources, and the air-delivered
  munition figures for when air support comes (backlog 10).
- [docs/business-plan.md](business-plan.md) — who it is for, editions, free
  and paid, build order, and the open business items.
- [docs/validation.md](validation.md) — the game's numbers against the
  research, with sources, and what `npm run validate` measures.

## Green as of decision 134, step 4's line and point of departure (2026-12-09)

```
npm run check       lint + both typechecks clean, 1,523 tests in 100 files
npm run jev-sim -- --rule --no-friendly-fire --scenario telAzekaAssault --seed 1000 --n 200
                    small arms hit only what they are aimed at, as before decision 133
npm run jev-sim -- --opord parity --n 20
                    the reference plans written as orders against their --rule
                    form, question by question (decision 128); all 8 the same
npm run jev-sim -- --opord ref:B --drawn --tally --seed 1000 --n 200
                    an order with its form drawn on the chart ("start from the
                    suggestions", decision 134 step 2); --tally plays each
                    battle once and prints the cell (no logs): seconds, not
                    the replay-per-question minutes of the logged run
npm run jev-sim -- --opord ref:A --ld 150 --tally --seed 1000 --n 200
                    a line of departure drawn that far ahead of the company's
                    foremost force (decision 134 step 4)
npm run jev-sim -- --rule --sectors BLUE-1=west,BLUE-2=east --scenario telAzekaAssault --seed 1000 --n 200
                    sectors of fire (decision 131); an order's own via --opord
npm run jev-sim -- --rule --boundary BLUE-1=west,BLUE-2=east --boundary-requests grant --scenario telAzekaAssault --seed 1000 --n 200
                    boundaries (decision 132); requests refused unless granted
npm run balance     the balance harness; see balance.md for every run recorded
npm run validate    the numbers against the sources; see validation.md
npm run interior-sim [-- --prepared --hold --expect-above --storeys 1 --only door-no]
                    the fight inside on every demo house (decision 96);
                    --hold-storeys 1 (a plan's), --team-size 2 (a measurement)
npm run scenario-sim -- --n 100 --scenario yokneamRaid
                    the raid: 6% after decision 112
npm run scenario-sim -- --n 200 --scenario yokneamHouse
                    the house: 88% (58% before decision 103)
npm run scenario-sim -- … --attack-plan entry=top,grenades=no --defence-plan storeys=1,windows=no,expects=above,hold
                    each side's plan inside a building (decision 101)
node tools/smart-attacker.mjs [scenario] [turns]
                    a scripted attacker plays a scenario in the browser
                    (dev server on :5199 first; SEED=n for other dice)
PYTHONUTF8=1 py tools/doctrine.py --find "base of fire" --doc 3-21.8
                    the doctrine corpus, 455 manuals since 2026-10-14;
                    --semantic needs VOYAGE_API_KEY in .env (AGENTS.md has
                    the traps)
npm run suppression-pays
                    does suppression pay, and can an attacker get it
npm run scenario-sim -- --drill doctrinal --gate --rear-security
                    the doctrine work (rung A) in the harness
npm run jev-sim -- --rule --scenario telAzekaAssault --seed 1000 --n 100
                    one reference plan; eight of them are the balance
                    (medians after decision 112: 69% at 3:1, 36% at 2:1)
npm run jev-sim -- --claude claude-opus-5-5 --order --plan --updates --scenario telAzekaAssault --seed 1000 --n 10
                    the AI commander, about $0.51 a battle (paid: ask first)
npm run scenario-sim -- … --defender-disengage loss=0.25,back=150 --delay-until 20 --quality-off gap
                    measurement switches: disengagement criteria, a delay
                    reading of the score, quality rules off
```

Working tree clean and pushed to `origin/main` at that commit.

## How this repo expects to be worked on

The rules that matter are **enforced, not written down**. `npm run check` is the
one command — lint, typecheck, suite — and the three surfaces divide the work
with one owner per rule: [`eslint.config.js`](../eslint.config.js) for
determinism and layering, [`src/invariants.test.ts`](../src/invariants.test.ts)
for what a selector states badly, and the compiler for the four switches over
`RecordedAction`. Node is pinned to **24** in `.nvmrc`, which `engines` and CI
both read. Prefer adding a check to adding a paragraph.

Instructions are vendor-neutral: [AGENTS.md](../AGENTS.md) is canonical,
`CLAUDE.md` is a pointer to it, and `.claude/` holds adapters only — hooks that
call the project's npm scripts and a reviewer that reads
[review-checklist.md](review-checklist.md). Any assistant should be able to work
here from AGENTS.md alone.

## What governs the work

Two of the author's principles govern every step, and both are in the
README:
- **Results are judged by closeness to real outcomes** (win rates and what
  attacks cost each side, against the sources on validation.md).
- **The layers divide** (backlog 21): rules are tuned to real outcomes,
  drills come from doctrine and stay fixed, and plans are the players'.
  Since 2026-10-20 a third: **today's control is temporary** (README,
  *Design principles*), so behaviour goes into data the engine carries out.

The 2026-10-01 version of this section, with its tables and the rulings of
2026-10-02, is in [handoff-archive.md](handoff-archive.md), *2026-10-01 —
"Start here" as it stood*.

## Waiting on the author

### Ruled 2026-12-26: the order's form once a model reads it

Recorded under decision 126 (README). When the free text is read by a
model, the menus stay as the view of what it understood, and in OPORD mode
they change only by rewriting the order. Nothing is built for it yet: the
menus remain the input until the model layer exists.

### The Hebrew stage (2026-12-26)

Added to the roadmap as Stage 5 (README, *Near-term*) at the author's word;
not started. It is worked through with him a screen at a time, so it begins
with the string inventory and a glossary to rule on, not with rewording.

### The briefing (2026-12-26)

Built as decision 136 (README). Ours, to be confirmed or rewritten: the
Hebrew of every scenario's briefing (`tools/scenarios/*.json`, `briefing`),
above all each side's enemy estimate — how much higher's intelligence knows
in each battle, and where it is deliberately uncertain or wrong (the raid's
militia expects the attack from the north). The format is the company
OPORD's (ATP 3-21.10 Fig B-6) as the README already cites it; the IDF's own
order headings were not available to check against (the corpus is on the
Drive, too large to read from a cloud session).

### Underground and trenches, designed (2026-12-31)

The author asked for the screen for the fight inside buildings "and sub
terranean areas"; nothing underground exists in the engine, and he chose
"design first". docs/underground-design.md quotes ATP 3-21.51 (2019) and
the urban manuals, and ends in sixteen questions, each with options and our
recommendation (*What it has to settle*), and an *Order of work* whose step
1 is a throwaway prototype. **Ruled the same day: "All as recommended"**
(README decision 137). Not waiting any more; kept here for the record.
Built since, step by step (the design doc's *Order of work*): steps 2-6,
tunnels as data, the coupling to the map, the scenario `yokneamTunnel`,
movement under the map and the tunnel's own tab; and of step 8, the
bunker above ground (8a: one room, its exit, the blind spot, reinforced
against HE; the scenario `yokneamBunker`), and 8b, the buried bunker (a
portal's chamber that fires out through loopholes and is gone into by the
drill, a grenade through the aperture first; the scenario
`yokneamBuriedBunker`), and 8c, the basement (a storey below the ground
floor of a house a tunnel comes up in, cleared by the house drill last;
its defenders may withdraw down the portal; the scenario
`yokneamBasement`), and step 9, trenches (question 14 (c): an open trench
on both maps, a covered one a tunnel (the author, 2027-01-01); full cover from
every side; an assault goes in over the side by Enter a Trench and the
fight is on the trench's own grid; the scenario `telAzekaTrench`). All
nine steps are built. In a trench the attack loses less than at a
house's door, but more of it in the first minute, two hits in three from
the defenders at the corners firing down the run. The author ruled
(2027-01-01) "Suppress the corners": a defending force suppressed on the
map has its men in the pieces beside the foothold fire at its suppressed
aim (README decision 137, the third follow-up ruling; the design doc,
step 9, *The base of fire on the corners*). And (2027-01-01) "covered
trenches should be treated like tunnels. Open trenches should be
visable": a spec's `"covered": true` trench is written as a tunnel, with
a portal at each free end; `telAzekaTrench` has one, a communication
trench from the reserve down to the west trench. Deliberate divergence
(REVIEW.md, *Recordings and saves*): the state's digest no longer carries
the enemy trenches each side has found, so a game on a map with trenches
saved or recorded at c848f2d–105df2b no longer matches. A saved, unfinished
one is refused on resume as not replaying, and the debrief shows a
recording of one as drifted.
That session also built a second screen for the fight inside from an
out-of-date base; the review found main's (aa49d0b) and it was reverted
unmerged (`698cb57`).

### The screen for the fight inside (2026-12-25)

Two departures from the 2026-10-15/20 rulings, built as ⚠️ ours and to be
confirmed or reversed (docs/urban-design.md, step 5):

- **The attacker's view of the shell.** The ruling gives him "the doors and
  windows his men have seen"; the screen draws every outer door and window
  from the first second. Doing it as ruled means noting, outside the house,
  which faces a force has seen (the contacts ledger has no such record).
- **An ended fight's tab.** The ruling says a tab "closes when the fight
  there ends"; the screen keeps it, so the last minute can be watched,
  until that side closes it.
- **The roof, refused** (older than the screen; it now meets players more
  often, since the plan always offers the roof): an assault from the roof
  on a house whose floor plan has no stairs is refused with "no way in
  from the roof", which tells the attacker the plan has one storey even
  where the map tags two (no stairwell fitted). Doctrine sees a roof from
  outside, not the stairs; whether the refusal should be told, or the
  team go in by the door, is the author's (REVIEW, *What a side is told*).

### The verification procedure (2026-11-18)

- **The commit gate enforces** (the author, 2026-11-25, after a week in
  observe mode logged nothing: all 29 commits carried a `Verified:` line).
  A commit without one is blocked, twice, then let through and logged to
  `~/.claude/sop-gate.log`. The installer needs `PYTHONUTF8=1` here (the
  repo's Hebrew path).
- **`.claude/agents/code-reviewer.md` was kept** (the installer leaves a
  filled-in agent alone). It reads REVIEW.md through
  `docs/review-checklist.md` section 7; the kit's own agent is the
  alternative.

### Open (2026-10-21, night)

- **Ruled 2026-10-23**: fires in depth are the doctrinal drill's only
  (`fireInDepth`); a probe showed they alone lifted the plain drill's 3:1
  to 59% (the lift clearance changed nothing). Plain back to 54%.
- **Decision 119's ⚠️, none questioned yet**: displace with no enemy
  within 300 m, the long-range band 500–800 m, the target 50 m behind,
  the flank 100 m (balance.md, *The drill audit's own figures*).
- **Ruled, decision 118**: the doctrinal drill is the bands'
  strong-suppression case (70–75% at 3:1; 45–50% at 2:1, ⚠️ ours by
  decision 68's own step); the plain drill keeps 40–55% / 20–35%. Both in
  (2:1 doctrinal 2.5 under, accepted as noise). `SUPPRESSED_TARGETS`.
- **Today's ⚠️, none questioned yet** (balance.md, *The drill audit's own
  figures*): 25 m to cover, 6 turns waiting for a support, 400 m mortar
  cover, the massed opening's turn of lag, a team keeps two, half a
  squad's teams in at once, three clears.
- **Not ruled, left as they are** (drill-audit.md): A12, A13, A15, D6, I6,
  I7's short room and marking. (The plans inside: ruled as decision 124.)

### Done 2026-10-21, night: the drill audit (steps 1–3 of his plan)

- **The drill audit, then the balance** (the author's plan, 2026-10-21):
  1. Check every drill against doctrine — `PLAIN_SCRIPT`, `WESTERN_DRILL`
     and `DOCTRINAL_DRILL` in `src/app/drill.ts`, the company's orders in
     `company.ts`, the defender's (posts, the reserve, the house), and the
     interior drill in `resolver.ts`. For each behaviour: what doctrine
     says (TC 3-21.76 ch. 8's battle drills, ATP 3-21.8, ATP 3-21.10, ATP
     3-06.11, through `tools/doctrine.py`, quoted by paragraph), what the
     drill does, and whether they diverge. `docs/doctrine-gap.md` is an
     earlier, partial pass to start from.
  2. Fix what diverges, each as its own ruling (cards), with a test that
     the behaviour holds.
  3. Re-measure with the scripted commander (the sixteen reference cells,
     `jev-sim --rule`, and the standard measurement) and with the AI
     commander (`jev-sim --claude claude-opus-5-5 --order --plan --updates`,
     about $0.51 a battle — a budget from the author).
  4. Then judge how balanced everything is against decision 68's bands
     and the sources — including whether a 3:1 attack with a base of fire
     that pins is the bands' "strong suppression" case (70–75%).
- Superseded by the re-measure and decision 118: decision 112's
  plain-drill medians (69% / 36%).

### Open (2026-10-20)

- **The plain script's Tel Azeka fell 36% → 21%** once the brief left the
  reserve out; the reference plans did not move. Closed 2026-11-19: seed
  noise (balance.md, *Tel Azeka and the brief, closed*).
- **Today's ⚠️, none questioned yet:** cornered means found (an attacker
  has him in sight), and he gives himself up before that attacker fires;
  a broken attacker or counterattacker is gone at once (no walk out); a
  room is retaken only with nobody of the attacker's in it; a
  counterattack goes in only at the front door, with grenades.
- **For the UX pass:** the screen marks the enemy a force is fighting
  inside as a target; the engine refuses that shot ("נלחם בתוך מבנה").
- **Today's ⚠️, none questioned yet:** a squad spent at half the men it
  took in (decision 100, his choice, `SPENT_SHARE`); a man on a roof seen at
  the edge nearest the viewer, at full height, and as far from a burst as
  the roof is (101); two forces going in at once by the first's way in;
  both sides broken at once, the house stays the defender's (102);
  `yokneamHouse`'s positions, 90-turn limit, quality and the squad facing
  west.

- **The fire question to doctrine** (decision 110): closed 2026-11-19 —
  it had been done on 2026-10-12 (`80d8f62`) and measured not to be what
  holds the 2:1 down; decision 110's bullet was stale and is corrected.
- **Running the AI commanders costs real API spend.** Not blocked
  (`tools/env.ts` reads `.env`, keys set); starting them is his call.
- **Our own figures in the fight inside**, all ⚠️ and listed on balance.md:
  - `CLOSE_QUARTERS`: the hit chance a second, reaction, stun, grenades a
    man, consolidation, the 3.5 s/m² search, 5 minutes to reorganise and
    10 a casualty, the roof's 3 minutes, the hatch's 2;
  - the room sizes and window spacing of the floor plans;
  - a defender counted prepared if his force has a front.

  Decision 97's 10 m rifle-grenade screen is ours too. None has been
  questioned; all were set against the real data or doctrine where any
  existed.

### Ruled 2026-10-15 to 20, for reference

Each is in the README's decision 96 or 97. The short form:
- Closed terrain is fought soldier by soldier on randomised floor plans.
  Commanders plan, soldiers act by doctrine; plan-then-execute ticks;
  headless at company and up.
- The urban band is decision 68's. A town costs time, not outcome, and
  9:1–15:1 is planning advice.
- The attacker knows only what can be seen from outside. Special
  operations are a topic of their own.
- Clearing time: 20 minutes for a house nobody holds, about 32 with one
  defender.
- Top-down: all seven mechanisms. Defenders fall back under fire, and with
  one stairwell held they are cornered ("realistic for a house").
- Only an assault order goes in; a force at the walls fights from outside.
- The plans inside, unless otherwise planned: the front door, a grenade a
  room, teams of four; one defender a room.
- Played by hand, the fight inside opens as a tab, as on a phone's browser.
  It goes with the UX/UI pass.
- Smoke: a thrower within reach, a grenadier for rifle-grenade smoke, a
  smaller screen than a pot. Further limits wait for ammunition
  (backlog 12).
- Through the windows (decision 98): the plan says who stands at a window
  (by default, at one facing the enemy); fire in finds only men at facing
  windows; fire out counts only them; a round that gets in bursts in its
  room; only where a fight is going on. Spotting and morale's seeing
  follow the windows too. The three-hour clock stays.
- Joining (decision 99): the attacking side joins as new teams at the
  door, by the same defaults; the defending side is refused for now.
- The next squad (decision 100, the drill): the platoon's nearest other
  squad follows to cover near the door and goes in while the house has
  more storeys than fit squads; spent at half its men out.
- Plans inside (decision 101): an order per force, any turn; door or
  roof, grenades; storeys, windows or back, expected from, hold or fall
  back. Teams are doctrine's four (teams of two dropped as a dominated
  lever); the computer keeps the defaults for now.
- Plans inside, the same evening: men on a roof are seen and hit; the
  plan rules grenades inside; the computer keeps the defaults.
- A side's break (decision 102): its men inside stop — a defender's
  surrender, an attacker's leave — judged after every action. Morale
  inside the house, and the battle waiting for a fight inside, are the
  author's "later", with the counterattack inside.
- Today's control is temporary: OPORD, a map battle plan and written
  orders. The UX/UI pass goes with it, and his played battle's findings
  are under backlog 13.

### The older queue

**The artillery, as the 2026-09-23 sessions left it.** Decisions
36–39 are ✅ and built (README):
- **36:** rounds for effect by weapon, 6 artillery / 12 mortar. A call for
  fire journals its number; a recording from before replays at what it
  fired (`madeBeforeDecision36` in `recording.ts` tells the eras apart).
- **37:** who may call — mortars company+, artillery battalion+
  (`Game.mayCall`, `GameOptions.commandEchelon`, `FIRE_SUPPORT_MIN_ECHELON`).
  Both platoon demos lost their indirect fire.
- **39:** the caller chooses adjust fire or fire for effect
  (`callForFire`'s `method`; `שיטה` in the UI; Jev for simulated echelons).
- **38:** mission planning on turn 0 — `registerTarget`,
  `designateObservationPost`, `prepareAlternatePosition` — in the engine,
  the harness (`--defender-ops`, `--alternate`) and the live UI.

**The artillery stage is closed** (author, 2026-09-23). He accepted the
mission-planning numbers (6 targets a weapon, OPs to 1,000 m, one alternate
a force, 25 m, partial for a force with none). They, and the open questions
below, are to be **tested and balanced when the artillery is**, at
battalion, with echelon scaling (backlog 3, where the README says so):
- how far an alternate position may be (an attacker may prepare one on the
  objective today);
- whether one mission in hand a weapon is a rule (today the UI's and the
  harness's);
- why displacing to an alternate still hurts the defender (the drill moves
  in the open under fire);
- the artillery itself: 6 rounds for effect, 270 m to 50 m, never measured.

Not yet shown to him: the company battle on Tel Azeka (`telAzekaCompany`),
whose layout is ours. He has not played the planning stage or the call for
fire either; nothing about this session has been played by a person yet.

His guiding principle, checked against the sources and agreed, is that
explosives cause **about 75% of casualties** in modern war
([balance.md](balance.md), *Fifth round*). With fire missions on both sides
it measures 82–99%, because the fight is decided before small arms get a
say (see *Start here*).

**What the balance work has settled** (2026-09-22/23, decisions 20–27, all on
balance.md):
- A harness of headless NATO-style battles, judged against four planning
  targets at each of three echelons (`TARGETS` in
  [`sim/balance.ts`](../src/sim/balance.ts)).
- A **squad drill** as data ([`app/drill.ts`](../src/app/drill.ts)), which is
  the executor future simulated subordinates will use (backlog 15) and what
  the TTP editor will edit (backlog 20).
- Under the Western drill and today's rules: **10 of 12 targets**. The two
  misses:
  - a winning platoon attacker at 3–4:1 loses 8%, where the target is
    10–30%;
  - a company attacking at 2:1 wins 20%, where the target is 30–70%. This
    has been the trade for making explosives count; with a fire plan it
    recovers to 50%.

**The company mirror's BLUE lean was not a bug** (closed 2026-09-23, the
session after decision 27). It was the seed window. Over 7,400 battles on
disjoint seeds the mirror is 3386 BLUE to 3370 RED, and the lean flips sign
between windows. See balance.md, just above *How the engine scales*.
`npm run balance` takes `--seed <first>` now; rerun a lean on a fresh window
before chasing it.

**Added 2026-10-11, and these have piled up:**

- **Decision 90's ⚠️ tail band**: a dismounted medium machine gun's
  701–800 m hit chance is **10%, and ours**. The document stops at 700 m
  and ATP 3-21.8 gives the reach without a hit chance. It is the one
  invented number in the machine gun.
- **Flanking and moving up now measure as mistakes** (see *What I would
  pick up next*). Before anyone tunes the ground to fix that, it is worth
  saying whether a flank *should* pay on a tel like this one, or whether
  40% against a frontal 57% is the right answer and our instinct is wrong.
- **Should the browser's computer fight doctrinally?** It fights by
  `PLAIN_SCRIPT` today, so none of rung A reaches the game — no fire teams,
  no 800 m machine guns, no consolidation. On current evidence making it
  doctrinal would make it *weaker* (17% against 13% in `scenario-sim`),
  which argues for leaving it until the doctrinal drill measures level.

**Added 2026-10-09:**

- **Rules decision 88 is ⚠️ and unseen**: the browser hands its attacking
  computer a competent plan (two scouts on vantage points, guns held for a
  mark sure to 40 m, smoke on the crossing) rather than the harness's bare
  defaults, which beat themselves. The open question with it: **should
  single-player offer a difficulty at all**, and what would a weaker
  setting take away — fewer scouts, no smoke, or the bare defaults as an
  "easy"? The measurement that chose it is on balance.md, *What the
  browser's attacking computer is given*.
- **Should a player defending face an attacker whose plan is wrong?**
  The computer attacker is briefed with decision 51's observer error, the
  same as the harness's. That is defensible and symmetrical, but it has not
  been played by a person, and it is the kind of thing that feels different
  from the defending side.

**Still open, and his:**
- **The company battle's layout** (above). The rest of the artillery waits for battalion.
- **The Western drill's numbers**: all ours.
- **The assault reply rate** (ruling 1, on trial as `assaultReplyChance`).
  It measures as irrelevant, and we suggest 30%.
- **The size of the prepared-defender bonus** (decision 24, his rule, our
  numbers).
- ~~The traits' other effects~~: ruled 2026-10-02 (decision 69).

**Morale is built (rules decision 19), and so are the traits (decision
82).** Strength, intelligence, wisdom, agility, charisma and luck are drawn
for every man and act through morale and, with `traitEffects`, on his own
pace at a rush, aim, spotting, being hit and his luck; `fatigue` tires him
by strength.
Also the author's, and not built: **campaigns carry the pool of will, and only rest refills it** (backlog 16), and **taking the
objective** as a morale gain, which needs backlog 18 first.

**Two further things, both raised 2026-09-21, neither blocking today's work.**

1. **Mission and victory conditions** (backlog 18) — the shape, before
   anything is built on a reading. Today a battle ends only when one side is
   wiped out (`sideDefeated`), and the document names no משימה, no objective
   and no victory condition. This is the load-bearing one: backlog 16 needs a
   result to carry forward and backlog 17 needs "objective" to mean something.
2. **Weather and light** (backlog 19) — same, and the same reason as morale:
   the document has none of it, so every number would be ours.

Everything raised before those two is closed. The **`LICENSE` carve-out** was
raised and settled the same day (✅ 2026-09-21): it named the two Ramat Menashe
map modules and not the two Tel Azeka ones, which had shipped on 2026-09-16
without it. It is grouped by source now, and `src/invariants.test.ts` fails
when a module under `src/app/maps/` is missing from it, so the next window
cannot repeat the omission. On 2026-09-24 it stopped naming files: it covers
map data **by source, wherever it is found** — the whole `src/app/maps/`
directory, the runtime cache and every exported file — so backlog 17 does not
break it. The test now checks that coverage, and that each map module carries
its own attribution. **Drafted by us, not reviewed by a lawyer.**

Six rulings closed on 2026-09-16 (decisions 16, 17 and 18, and two riders on
12), and rules decision 15 on 2026-09-06. The reasoning behind all of them is
in [handoff-archive.md](handoff-archive.md), and the figures he gave are on
[balance.md](balance.md). **Do not reopen a decision without him.**

Some are ✅ *as decisions* while their **numbers** are still ours. They belong to
the balance pass, not to the rules list, and live on
[balance.md](balance.md):

| | Chosen | Note |
|---|---|---|
| Decision 9 | smoke radii **25 / 50 / 100 m** | The document sizes no screen. |
| Decision 13 | casualty bands **0 / 1–2 / 3–5 / 6+** | He confirmed that reports are banded, not where the bands fall. |
| Decision 15 | eye heights **1.5 / 2.5 / 0.5 m**, object cover, **5 m per metre climbed** (decision 61, was 8), **30°** for vehicles | All his, all "tentative until balance"; the climb cost set from the sources 2026-09-30. |
| Decision 16 | laying a charge takes **2 turns** | "Tentatively", 2026-09-16. What the two turns *cost*, and that the charge goes where the force stands, he confirmed the same day. |
| Decision 19 | **every morale number** — losses, gains, test, rally, suppression, reach, breaking points | The shape is his; not one magnitude is. The whole table is on [balance.md](balance.md), with the one measurement that shaped it. |

**Decision 11's riders** (no assault on armour, no ammunition tracking) remain
assumptions he has not contradicted; ammunition is backlog 12's job.

One rules question is **open but not asked**, because nothing needs it yet:

- **Roads as going.** The map draws roads and the engine ignores them. Faster
  along a road, a vehicle confined to one — the document does not raise it.

## Do not re-propose

- **A defender's caches as a planning choice, or a bearer squad that pays
  nothing.** Ruled 2026-11-19 (decision 127): placing a defender's cache was
  never worse, so it is automatic; bearers walk while loaded. The
  attacker's cache stays a choice — where is the decision.

- **Tuning the reinforcement to level the mass assault's lead.** Ruled
  2026-10-28: the lead is the price of a slow attack, and the window is in
  the brief. Without the reinforcement the plans are level, so the lead is
  timing, not a fault in the fight.

- **Tuning the doctrinal drill down to 40–55%.** Decision 118: it is the
  bands' strong-suppression case (70–75% at 3:1, 45–50% at 2:1); the
  plain drill is the one judged on 40–55% / 20–35%.
- **Balance rulings on drills that diverge from doctrine.** A blind base
  of fire skewed every reference table for weeks (decision 112): audit a
  drill against doctrine before ruling on what it measures.

- **Narrowing the force-quality matrix's corners.** Re-run 2026-10-21
  (balance.md): the breakpoint shift was halved (decision 111) and the
  author ruled the remaining spread right — elite against irregular
  should be lopsided. Only a new ruling reopens it.

- **Breaking contact as a trap to fix.** Measured never to beat holding
  (decisions 107-109, balance.md); the author ruled it a deliberate cost:
  breaking contact under pressure costs, as doctrine warns (ATP 3-06.11
  (2024), para 4-137). Covered routes were the remaining lever, not
  pursued.

- **A battle that waits for an empty house.** Decision 103 waits only
  while men of both sides are in a fight inside; waiting for the
  attacker's twenty-minute search of a house its defenders had left put
  the raid at 2%, nearly all out of time.

Closed deliberately, with reasons that are not obvious from the code:

- **Team size in a plan inside.** Measured 2026-10-20: teams of two cleared
  a quarter quicker for the same losses, a dominated choice, because the
  resolver runs more teams at once and charges a pair nothing for corners.
  The author dropped the lever: teams are doctrine's four. (Turn-taking per
  C-106 was the alternative; it would need the 20-minute calibration redone.)
- **Placing defenders man by man.** A defence plan is a force's order
  (storeys, windows or back, expects, hold); decision 96 rules out moving
  soldiers.

- **A limit on how many charges a force may lay.** No stock and no cooldown is
  deliberate: put to the author 2026-09-16 and **deferred to ammunition**
  (backlog 12), because a stock of charges per force is the same mechanism as
  rounds per force and a separate one here would only have to be unpicked. It
  is a known dominated option in the meantime — for a force that was going to
  sit still anyway the two turns are free (decision 16).

- **An artillery battery as a standalone unit.** Indirect fire is off-map
  *because* the playable slice is the platoon-leader view — a platoon commander
  calls for fire rather than owning guns. The battery arrives with **echelon
  scaling** (backlog 3) and not before (decision 8). The author set where
  (decision 35): mortars on the map at company and above, artillery at
  battalion and above. Counter-battery fire comes with them, and there is
  none for off-map guns.
- **Reading the cover modifier as percentage points.** Settled on the document's
  own grammar, not on the arithmetic (decision 7).
- **A flat bonus for a sector of observation.** It made the width control a trap
  — the widest arc dominated every narrower one. The bonus is divided by the
  arc's width for that reason (decision 14).
- **Raising the charge trigger radius to the 20 m search band.** The gap between
  10 m and 20 m is the ground where a charge is found without being trodden on,
  which is the only thing the search roll buys (decision 10).
- **Terrain types** (wood, built-up, each with a cover grade, a sight rule and
  a movement cost). Proposed and **withdrawn on the author's steer**
  2026-09-06: the game is to scale from soldier to brigade with metre-level
  resolution underneath, so the map carries *objects* and *elevation*, never
  a zone with a rules table. A wood is a footprint from OpenStreetMap, not a
  type (decision 15).
- **An elevation bonus to hit or to detect.** "No hit modifier for now" — the
  sight lines already reward the high ground. To be looked at again at
  balance, not before (decision 15).
- **Judging "no climb" on the whole order line.** It was the shortcut in
  `reachAlong`, and on the real map it disagreed with the bound's own
  samples one order in 260 and threw out of the order loop. The climb is
  judged on the bound taken; a test holds a field on which the old shortcut
  overspends.

## Do not re-derive

- **What friendly fire costs** (2026-11-25, balance.md, *Friendly fire
  and masked fire*): plans A and B at 3:1 and 2:1, off / on / on with split
  boundaries / on with split sectors, 200 battles a cell, about fifteen
  minutes at six jobs; the off cells are decision 132's control rows to the
  decimal. `tools/jev-sim.ts`'s RESULT line prints each side's men lost to
  its own fire; a run's `result.friendlyFire` has hits and casualties.
  Seed-picked tests moved because of it: suppressionGate (1002 → 1001),
  orderedAttacker's LOA test (1002 → 1013).

- **What boundaries are worth** (2026-11-25, balance.md, *Boundaries*):
  plans A and B at 3:1 and 2:1, none / split (refused, granted) / one
  lane, 200 battles a cell, about twelve minutes at six jobs; split within
  noise either way, one lane leaning worse (+1 to 2 points of men lost);
  not re-run on a disjoint window.

- **What sectors of fire are worth** (2026-11-25, balance.md, *Sectors of
  fire*): plans A and B at 3:1 and 2:1, none / split / massed west, 200
  battles a cell, about ten minutes at six jobs; every row within 2
  points of its control. Re-measure only on a scenario with the enemy in
  more than one place.

- **What the reinforcement costs each plan** (2026-10-28, balance.md): the
  eight 3:1 plans on both drills with `--no-reinforcement` and without, 32
  cells, about 15 minutes at eight jobs (`jev-sim --rule <variant> --drill
  <reference|plain> --seed 1000 --n 100 --out <dir per cell>`; the default
  `--out` is shared and each cell overwrites the last). A battle still
  going at the arrival is won about half as often; the plans differ in how
  often they are still going.

- **The re-measure after the drill audit** (2026-10-21, balance.md): the
  16 reference cells on both drills, about 25 minutes for 32 cells at four
  jobs; the script is `jev-sim --rule <variant> --drill <reference|plain>
  --seed 1000 --n 100` (A at 3:1 200), the variants on balance.md, *The
  reference plans*.

- **Why a base of fire lost to massing** (2026-10-21, balance.md): the
  plain drill kept a supporting platoon in dead ground, in reach but
  blind; it fired on 48 force-turns a battle against 304 assaulting, and
  the defence was 37% pinned against 54% when the assault reached 100 m.
  With firing positions and machine-gun reach: base of fire 80% against
  massing's 68% (100 battles, rule commander, the probe not kept).
- **The Claude commander's costs** (balance.md): memory mode $0.96 a
  battle, of which 80% uncached input; `--conversation` caches everything
  but carries full pictures ($0.92); `--updates` $0.51.

- **What ends the fights inside** (2026-10-20, `yokneamHouse`): with the
  platoon 300 m out in the open, 5 fights in 100 battles (decided outside);
  against the house, about 130 in 200, and **none ever finishes** — a side
  breaks a few minutes in (median battle 9 turns). Win rates do not move
  with decision 102; it changes the ending, not the judgement.
- **What each plan lever is worth** (balance.md, two tables): in
  `interior-sim`, teams of two a quarter quicker (dropped); on the house,
  only grenades outside noise (58% → 49%); in the raid, nothing.
- **Why the windows barely show in the raid**: 1 shot in 1,031 into a fight
  had a sight line, and the old force-to-force line was blocked in every
  case looked at. The houses block it, not the rule.
- **The standoff tally** (2026-10-20): 0 stalls in 3,984 fights over all 16
  `interior-sim` configurations; six clock endings on `osm-w633110594` (184
  rooms) and `osm-w634370214` (117).

- **How long clearing really takes** (2026-10-16, urban-doctrine.md,
  *Research on clearing time*):
  - No controlled study times building clearing against known opposition.
  - The real data agrees on about 20–60 minutes for a squad and a defended
    two-storey house: Fallujah's "80 to 100 houses a day with a platoon or
    a company-sized element" (checked on the text), an ARL Ranger squad
    about 30 minutes, and about 8 s for a room's entry itself.
  - ATP 3-06.11's "40-60-minutes" is one illustration, not a planning
    figure.
- **Urban attacks in the research** (2026-10-15): TDI 2002 and Dstl 2023
  find attackers win as often or *more* in towns, at about half the daily
  loss, taking 2–3× longer. No historical basis for 9:1–15:1 was found.
- **`interior-sim` baselines** (all on balance.md):
  - a house nobody holds, 20.4 minutes; one defender 32;
  - three prepared defenders 54–58;
  - top-down against defenders who fall back: 12% fewer men lost and 5–9
    minutes slower, saving nothing against ones who hold.
- **The coupling's first measurement** (2026-10-20, 100 battles): the raid
  3% → 13% with assault-only entry (22% while the walls also went in),
  urban 60% → 58%, the tel identical.
- **Decision 97 against the drills**: the doctrinal drill and the standard
  measurement identical before and after the thrower rule (60 battles).
  After the 10 m screen, the drill keeps 53% / 25% (200 battles), with one
  3:1 battle a draw instead of a loss.

- **What a fight inside a house costs** (2026-10-16, throwaway prototype,
  real Yokneam footprints, 0.5 m grid, two storeys, 60 ticks of 1 s):
  **1.2–1.7 ms a house-turn** at 8 a side, 3.3 ms at 30 a side, 5.3 ms on a
  0.25 m grid, **0.4 s** for all 249 houses at once; plans 0.2 ms a storey.
  Ryzen 7 8845HS, Node 24. Table on balance.md.

Measurements that cost real time and are already recorded:

- **Charges, before the decision-10 fix:** a charge 5 m off the route at the
  midpoint of a 50 m walk fired **200/200 seeds and was found 0/200**.
- **Hidden enemy, same shape:** a stationary squad 15 m beside a 50 m walk was
  found **0/400** from the endpoint against **~26%** beside the halt.
- **Sector bonus by width:** `13.5 ÷ width` → +23% / +15% / +8% at
  60° / 90° / 180°, against a flat −20% outside.
- **Dead ground on the demo map:** BLUE-2 running up the centre from
  (400, 60) is seen by nobody on turn 1 at (400, 160) — **0/200 seeds** —
  and by someone on turn 2 at (400, 260) — **200/200**, RED-1 itself 185
  times. The shoulder at about y = 250 is where the northern low ground comes
  into view.
- **Node support windows** (from `nodejs/Release`, checked 2026-09-05): 20 went
  EOL **2026-04-30**, 22 ends 2027-04-30, 24 ends **2028-04-30** and leaves
  Active LTS on 2026-10-20. That is why the pin is 24 and not 22.
- **What a NATO symbol costs to draw** (measured in the dev browser,
  2026-09-21): **0.037 ms** per `renderUnitSymbol` call before it was cached,
  **0.0006 ms** on a cache hit after — about 60×. Worth knowing what that does
  *not* buy: at the 5–8 tokens a platoon battle draws it is well under a
  millisecond per re-render either way, so this was never the cause of the
  "ten button clicks in one script call is too many" ceiling further down
  this file. That cause is still unmeasured. The cache earns its place at the
  token counts echelon scaling (backlog 3) brings, and on a phone (Stage 4),
  not on a desktop platoon.
- **What Jev actually exposes** (from `typesafe-ai/typesafe-sdk-js`, read
  2026-09-21, for backlog 15): three question kinds — `noul`, `choice`, `score`
  — answers carrying a confidence and per-label probabilities, and **no seed and
  no temperature among the exported types**. Hosted API, Node 20+,
  `TYPESAFE_API_KEY`, no published weights and no self-hosting. The vendor's own
  documentation site was unreachable from a sandboxed session, so the SDK source
  on GitHub is the reference that can actually be read.

- **The doctrine corpus is contextualized, so semantic scores run low**
  (measured 2026-10-09). Re-embedding a chunk's own `embed_text` alone
  scores **0.73** against its stored vector, not 1.0, because each chunk
  was embedded in a group with its neighbours. Embedding a query as a
  `document` instead of a `query` is worse: **0.67**. Query scores
  therefore sit at **0.3–0.55** and the ranking is only approximate — a
  near-verbatim query put its own target **third**, under two chunks merely
  adjacent in subject. `--semantic` is a way in, not a proof; quote a
  literal hit. Do not spend another API budget rediscovering this.
- **The move of the attacker's fire plan out of `sim/` changed nothing**
  (2026-10-07). Both standard measurements came out byte-identical, checked
  by `git stash`ing the change and rerunning: `scenario-sim --n 60` gives
  0% / 0%, medians 15 / 14, and the full scouts-and-smoke run gives
  **10% / 15%**, medians 33 / 33. Those two tables are the before-and-after
  for any further move of that code.
- **The browser's attacker needs scouts, and waiting for contact alone is
  worse than nothing** (2026-10-07, 40–60 battles a row, seed 1000,
  `telAzekaAssault`): the harness's bare defaults win **0%** and break
  themselves on their own danger-close fire; `--wait-for-contact` with no
  scouts also wins 0% but loses **17%** of its men against 5% and dies in a
  median 9 turns instead of 15; the two scouts plus held guns plus smoke
  win **10%**. The middle option looks like a half-measure and is a
  regression — do not reach for it.
- **The ComputerAttacker resume hole is latent, not observed**
  (2026-10-07). `task.company` is genuinely unset on a resume and genuinely
  read by `drillCombat`, and the fix (`currentOrders`) is in — but a scan of
  **every** save point across four seeds (~700 resumes) produced **no**
  divergence, because the scouts never have a target in that window on this
  scenario. If it ever needs reproducing, it wants a scenario where a scout
  can see something early.

- **The reference plans on the corrected baseline** (2026-10-11, 100 seeds
  a cell): A calibrated 57/43, A + flank 40/45, B deliberate 45/23, E
  fire-heavy 46/38, D flank 29/19, A + move up 29/23, B + move up 26/21, C
  hasty 43/35; medians **41.5%** and **29%**. Sixteen cells, about twelve
  minutes four at a time. A cell is worth ±10 points at 95%, so read the
  medians.
- **Suppression, measured in isolation** (`npm run suppression-pays`):
  pinning cuts a defender's fire to **×0.24** at 200 m; one rifle squad
  suppresses and **two pin**; two machine gun teams pin from 600 m, where
  rifles cannot reach; at equal numbers the firefight is symmetric
  (×1.03–1.11), and **at 3:1 the attacker pins while staying unsuppressed**
  (6 against 65). Suppression halves every turn, so a sustained input of X
  settles at about 2X.
- **What the targeting fix is worth**: +7 points to every drill (the plain
  script's 3:1 went 10% → 17% in `scenario-sim`). The base-of-fire firing
  position is worth +5, isolated with `--no-firing-position`, and only
  bites once a platoon is tasked `support` — which the scripted company
  does only under the suppression gate.

- **The stale tables on the 91–94 baseline** (2026-10-12, about forty
  minutes four jobs at a time): reference plans with `jev-sim --rule
  <variant> --seed 1000 --n 100` (A at 3:1 `--n 200`); the raid with
  `scenario-sim --n 100 --scenario yokneamRaid` — **not** the standard
  measurement's company flags, which send three scouts out of a platoon
  and give 0%. Results on balance.md. The raid's control at 9696f48
  reproduces 26% exactly.
- **The re-run of every stale table** (2026-10-11, about twenty minutes of
  runs, four jobs at a time). Standard measurement at **200** battles,
  `--recon 3 --watch 1 --look 4 --wait-for-contact --aim 40 --scout-from
  vantage --wait-in dead-ground --target-first squads`: 3:1 **56%**, 2:1
  **40%**, urban **14%**, explosives **46% / 48%**, attacker down 8%,
  defender down 22%. `yokneamRaid` **26%** (out of time 49%). Hasty with
  one scout (`--rule onescout,rush`) **22%** at 3:1 and **32%** at 2:1.
  *A calibrated* at 200 seeds **61%**. A 200-battle cell is worth ±7
  points at 95%, a 100-battle cell ±9.
- **Which tables the targeting fix did *not* move**: `yokneamUrban`
  (18% → 14%, explosives 97%) and the raid (26%, unchanged). Both are
  fought at close range among houses, so decisions 75–78 and 87 do not
  need revisiting on this account. Do not re-run them again looking for a
  change.

## What I would pick up next

**Now:** the author's choice (the header at the top of this note lists the
three asked on 2026-12-25 and my pick). The UX/UI pass's two rounds are done,
2026-12-25. The items below are the older queue, still open.

**Ammunition's follow-ups (decision 127, 2026-11-19):** (1) the computer
seeking resupply — its squads refill only where they stand, so a player who
plans resupply beats the tables; (2) a vehicle's rounds; (3) smoke pots and
rifle-grenade smoke counted (the doctrine load is in sources.md); (4) fuel
and wider sustainment, and logistics units with echelons above company
(backlog 3, the author's word). Traps: `scenario-sim --no-ammo` strips the
loads after `addUnit` journals them — a measurement switch, never replayed;
a defender's caches are placed inside the first `beginTurn` and draw ids
there, so every later id in such a game shifted; `ROUNDS_A_TURN` is the
one figure that decides how soon a force runs low. Review's low notes left
for later: a run order given to a loaded bearer is stored as a walk (the
App issues the engine's gait), so it walks on once empty until re-ordered;
the lane-donor test's guard would also pass on a throw before the break.
The lane: nine grenades up it near the old full load, not dominant on two
windows (balance.md).

**First:** build decision 124, the plans inside a house (ruled
2026-10-28, all recommended). (1) Done the same day: `entry: "stair"`,
measured with `interior-sim --storied` (balance.md, *The inside stair*) —
between the door and the roof, close to the roof; the ⚠️ to watch: without
grenades against defenders who hold it is the worst of the three. Then the
open lane: casualties go down the held stairs (no ×1.5). **Do not
re-propose** grenades up the lane as a full load at each CLEAR: it beat
both other ways in on every count; the author: "we will deal with ammo
later" — resupply inside comes back with a finite stock. (2) The breach,
done 2026-10-29: `layCharge(unit, "breach", { buildingId, facing })`, 2
turns, blown as the side goes in, the room behind stunned; inside it beats
the door on every count (balance.md, *The breach*) — its price is outside.
Its minutes are the hole's place (the middle of the wall), probed and
accepted 2026-10-29. Driven in the app 2026-11-17 (yokneamHouse: name
`כיתה 1` the breach squad in planning; the defended house is "21 מ' מערבה"
on its card): the card lists every house in reach by distance and direction,
a force fighting inside lays no charge, the blast is told. Driving trap: the
house's squad stays unseen until a BLUE squad stands at its wall, around
(385, 561) — 5–9 turns before an assault can be ordered. Ruled the same
day, all the author's: a house takes one charge or hole **a wall**, several
a house; an enemy's charge is no bar; the first blown on a wall sends the
other side's charge there back to its force; a force joining a fight goes in
by its own breach, blowing it, and a force goes in by the charge it set even
past a nearer hole. A second hole, measured the same day
(balance.md, *A second hole*, `interior-sim --second-breach`): a small gain,
1–4 points cleared, 0–4 minutes — do not re-derive. (3) Room order stays the drill's (nearest uncleared room
through held ground) — do not re-propose it as a plan setting. (The computer defender's alternate
positions, long listed here, were decisions 120–121; decision 121's ⚠️ to
watch: its 50 m trigger equals the reserve's "lost within" 50 m.)

**Done 2026-10-28, the probe** (balance.md, *Why the mass assault still
leads*): the lead is the reinforcement, all of it — without it the top
four plans are level at 3:1. Ruled: accepted as the price of a slow
attack. The probe found decision 123 (`98673fc`): a battle is judged as
the turn closed; 3:1 medians 70.5 / 49.5, both in band. `jev-sim
--no-reinforcement` is the switch. Cosmetic, left: on a close-of-turn
ending the App logs the reinforcement's arrival before the game-over.

**Done 2026-10-28**: the engine-only build compiles (`structuredClone` in
`interior/coupling.ts` replaced by a typed copy), and `npm run check` runs
`typecheck:engine`, so CI catches a platform API in the engine.

**Done 2026-10-28**: the debrief narrates a reinforcement's arrival
(`85093c3`). The replay carries `arrived` on the step that opened the turn
— a `beginTurn` outcome, or the `phase` outcome of the step that closed
the summary — and `describeOutcome` tells it to the reinforced side and
the umpire only. Checked in the browser on Tel Azeka (arrival turn 36):
RED and the umpire read it, BLUE nothing. Review found the lessons'
"never detected" counting a reinforcement before it came (`a2fba10`).

**Ruled 2026-10-25**: the medians after decision 122 accepted as in band;
a reinforcement's window ends at least 5 turns before the deadline (the
delay mission 5–10).

**Done 2026-10-24: decisions 120–121 measured** (balance.md): over both
bands after 120, back in after 121's untenable trigger. The recipe, kept:
`jev-sim --rule <variant> --drill reference --seed 1000 --n 100` for the
eight plans on both tel assaults (A at 3:1 200), and `scenario-sim` on
company, urban, raid (100) and house (200). It wakes decision 60's rule
that a displaced squad's post is not counterattacked; watch the house
and urban cells.

**The audit's leftovers are built** (decision 119), the plain drill's
3:1 is ruled, and decisions 120–123 are built.

**Done 2026-11-19: the reserve's worth separated** (balance.md, *The
reserve's worth, separated*; `scenario-sim --no-counterattack-inside`):
about 40 points (88% → 51% / 45% on two seed ranges), nearly all of it the
reserve being there; the counterattack inside changes how, not who (shorter,
bloodier battles) — kept as built (the author) — do not re-derive.

**Done 2026-11-19: Tel Azeka and the brief, closed** (balance.md, *Tel
Azeka and the brief, closed*; `--brief-reserves` on `scenario-sim` and
`jev-sim`): October's 36% → 21% was seed noise — the same two commits go
30% → 39% from seed 2000 — and today the brief moves nothing above the
noise — do not re-derive.

**Done 2026-11-19: the typed fire question, closed** — already brought to
doctrine on 2026-10-12 (`80d8f62`; balance.md, *The fire question by
doctrine*); decision 110's note that it was not is corrected — do not
re-propose.

**Done 2026-11-19: the enemy fought inside is no longer marked as a target**
for the force fighting it (`src/app/insideTargets.ts`): no crosshair, a
tooltip "הכוח הנבחר נלחם בתוך מבנה"; none marked for a force inside under
assault, or under fire with window fire off — the engine's own refusals.
Driven in yokneamHouse (כיתה 1 inside, כיתה 2 outside). The assault ring is
no longer drawn round a force fighting inside. Left as it is (⚠️, the review):
a force *outside* can still meet the same refusal assaulting into a fight it
may not join (joinFights off, the enemy not in that fight, a fight entered
from the roof) and sees a crosshair — marking those would tell it who is in
the fight.

**Done 2026-11-19: the computer breaches** (README decision 125, *The
computer breaches*; balance.md, *The computer's breach*): the author's four
rulings and two after the review, built and accepted on the fixed figures —
the lone house 88% → 78%, the house with a reserve as often at half the
losses; `scenario-sim --no-breach` for the old tables — do not re-derive.

**The queue is empty.** Next: a backlog item (README *Later development
iterations*).

## Traps that cost real time

- **`advanceToPhase(p)` while already in `p` does nothing**: a test loop
  `while (g.turn < n) g.advanceToPhase("initiative")` never advances and
  runs vitest out of memory. Go to "summary" first, then "initiative".
- **Long heredocs with Hebrew or nested quotes break Git Bash's parser**
  ("unexpected EOF"): write the edit as a Python script with the Write
  tool and run it with `py <file> "$(pwd)"`.
- **A scenario that ends by turn 12–14 cannot show a time rule**: the
  `scenario-sim` cells (company, urban, house) did not move with decision
  122 because their battles end before any reinforcement comes. Measure
  time on the tel assaults.

- **A long measurement reads the source files as each job starts**: edit
  code while one runs and its cells are measured on mixed code. Stop it
  (the `node` children outlive the shell: `Stop-Process` the ones whose
  command line has `jev-sim`) and run it again.
- **A win rate of 0% with nobody down is a stall, not balance**: the
  house went to 0%, every battle out of time, when consolidation took an
  unseen defender's house for seized. Read the down and out-of-time
  columns before reading the win rate.

- **Win rate cannot measure a lever inside a house.** The battle is judged
  at a side's break, minutes into the fight; measure the fights themselves
  (men out a fight, cleared or not) with an `onTurn` probe over
  `g.interior.engagements` — the shape is on balance.md.
- **A defender at the middle of a big house is blind both ways.** Six metres
  of his own building is the most a force sees out through
  (`OWN_OBJECT_SIGHT_M`); at the centroid of a 130 m² house neither side saw
  the other for 30 turns. Place a defender within 3 m of the wall he faces.
- **A new scenario must face its start line** (`scenarioFacing.test.ts`),
  or be listed in `FACES_AWAY` with its reason, as the raid and the house are.
- **A glob in a cleanup can take the job list with it**: `rm dir/inside-*.txt`
  also matched `inside-jobs.txt`. Name job lists apart from outputs.
- **A test that changes state by hand cannot be replayed** (wounds set
  directly are not journaled): test replay only with recorded actions.
- **Each of decisions 98–102 had real faults only review found** — a roof
  critical on a wall falling back to the whole building, a break mid-turn
  never reaching inside, a rallied force crashing the turn, phantom hits
  from an exhausted pool, a follower assaulting from out of reach. Run the
  reviewer, fix, and run it again: the second pass found more every time.

- **Every interior change had real faults the reviewer found** — on
  2026-10-16 to 20, five reviews of the floor plans, the resolver,
  top-down, smoke and the coupling found two stalls, lost wounds, a free
  move, a fog-of-war leak and three silent no-ops. Decision 98's first
  review found nine more: a roof critical on a wall fell back to the whole
  building, a room burst read distance from the force's mark, phantom hits
  once the pool ran out, the drill aiming by a different sight line. Run the `code-reviewer`
  agent before committing anything under `src/engine/interior/`, and
  measure with `interior-sim` after; the tests alone passed every time.
- **A stall check is part of the fight's clock.** `lastProgress` must only
  move forward (`Math.max`), and anything that holds a team on a timer
  (consolidating, a halt for casualties, the roof) must push it forward,
  or a long legitimate wait reads as a standoff.
- **`cat > file` with no heredoc in a compound command waits on stdin** and
  hangs the tool for its full timeout. Write files with the Write tool, or
  give every `cat` a heredoc; run vitest with `< /dev/null`.
- **`rm -rf` is denied by `.claude/settings.json`** — the whole compound
  command is refused, not only the `rm`. Remove files one by one, or a
  directory with `rmdir` once empty.
- **Before-and-after measurements on Windows**: `git worktree add <dir>
  HEAD`, then `cmd //c mklink //J <dir>\node_modules <repo>\node_modules`
  (a junction, so no copy), run both trees in parallel, and remove the
  junction with `cmd //c rmdir` **before** `git worktree remove --force`.
- **The Browser pane can report a 0×0 viewport** when it is hidden: set
  `resize_window` 1280×900, and click the map by dispatching on `svg.map`
  at coordinates from its own `getScreenCTM()` (driving-the-game.md), not
  by screen coordinates off a scaled screenshot.
- **A replay script outside the repo** runs with `npx vite-node <file>` from
  the repo root, importing the engine by absolute path
  (`C:/Unity/תיק עבודות/Tactical/src/engine/index.ts`). That is how the
  author's saved battle was analysed on 2026-10-20.

- **`git checkout -- <file>` as a fallback in a `||` chain destroyed a
  file's work.** `cmd 2>/dev/null || py -c "revert..."` ran the *first*
  branch, which succeeded, so the fallback never fired — and the first
  branch was a checkout that reverted `scenarioBattle.ts` to HEAD, losing
  an hour of edits (recovered, because the moved code lived in another
  file). Never put `git checkout --` in a one-liner next to anything else.
  To undo a temporary edit, reverse the exact string with a script.
- **`PYTHONUTF8=1` for anything touching the doctrine corpus**, not just
  Hebrew. Without it a Windows console turns the manuals' quotes and en
  dashes into `?`, and a designator reads `ADP 1 ? The Army`. The data is
  clean UTF-8; the terminal is not.
- **A long Python heredoc through Bash mangles `
` inside string
  literals.** Writing `tools/doctrine.py` that way produced real newlines
  inside `"..."` and a syntax error twice. Write a file that size with the
  Write tool, or keep the escapes out of it.
- **A deny rule of `Read(.env.*)` also blocks `.env.example`**, which is a
  tracked template with no values in it and wants to stay readable. The
  rules in `.claude/settings.json` name the real secret files instead:
  `.env`, `.env.local`, and `**/` of each.
- **The six-offset resume test needs `i >= from`, not `i > from`.** A save
  landing exactly on a turn boundary (an activation index divisible by six)
  leaves the unbroken run having closed that turn and the resumed one not,
  which looks like a product divergence and is the test harness. See
  `computerAttacker.test.ts`.
- **A measurement can be wrong in *direction*, not just in value, and
  nothing warns you.** Three days of tables, and the conclusions drawn
  from them, were taken through a drill whose forces never fired: the
  harness reported win rates, losses and explosive shares throughout, all
  internally consistent, all wrong. What caught it was instrumenting one
  turn of one battle and printing per force whether it was in range, had
  line of sight, and had fired — four columns that took ten minutes to
  add. **When a table is surprising, print what the forces are actually
  doing before reasoning about the rules.** The suppression work
  (`npm run suppression-pays`) is the shape to copy: measure the
  mechanism in isolation first, then look for it in a battle.
- **An exhaustive `Record` catches a new enum member; a `switch` with a
  `default` swallows it.** Adding the `team` echelon (decision 89) broke
  `symbols.ts`, which mapped echelons with a `switch`/`default`, so every
  fire team and machine gun team drew with **no echelon amplifier** — and
  nothing failed. The three other places that map an echelon are
  `Record<Echelon, …>` and the compiler named all three. Prefer the
  `Record`.
- **Drive the browser as you go, not at the end.** Three days of doctrine
  work went in without once opening the game; the first hour of driving
  afterwards found the symbol fault above, machine gun teams named
  `חולית מקלע 1/A` in a roster that reads `מחלקה א'/1` everywhere else, and
  that **the player had no way to form a fire team at all** — the thing the
  author had actually asked for. None of it was visible from the harness.
- **`xargs` collapses an empty field and silently mis-groups every later
  job.** A queue of `name|rules|scenario` piped through `tr '|' ' '` and
  `xargs -n 3` put the *next* job's token into the empty `rules` slot, and
  sixteen reference-plan runs came out scrambled and fast enough to look
  fine. Pass the whole job as one argument (`xargs -I LINE`) and split it
  inside the worker.
- **A pull that lands new dependencies leaves `npm run check` broken.**
  `git pull` does not install. After 2026-10-07's sync of 133 commits,
  `@anthropic-ai/sdk` and `@typesafe-ai/sdk` were declared in
  `package.json` and absent from `node_modules`, and the typecheck failed
  with seven TS2307/TS7006 errors in `src/sim/claude.ts` and
  `src/sim/jev.ts` — which read like broken code and are not. Run
  `npm ci` after any sync that touches `package.json`.
- **A background measurement reads the code as each job starts.** A run of
  `jev-sim --rule` jobs (`xargs -P 4`) launches a fresh process per job, so
  editing `src/` while it runs changes the later jobs. Develop in a
  `git worktree` (symlink `node_modules`) while a measurement runs, and merge
  after (2026-10-01 did this throughout).
- **"Lost" is not "casualties".** `ScenarioBattleResult.lost` counts the
  broken and fled with the killed, wounded and captured; the sources'
  casualty figures do not count a failing attacker's broken men, who rally.
  Compare a failed attacker by `down`, a lost position's defender by `lost`
  (balance.md, fortieth round: round 39 got this wrong).
- **A 20-seed table can be wrong by 50 points without anyone noticing.**
  Round 34's "holding short wins 10%" did not reproduce at its own commit
  (65%), and three rounds reasoned from it. Rerun a surprising row at 100
  seeds before building on it.


Browser-driving traps live in [driving-the-game.md](driving-the-game.md) and
testing ones in [AGENTS.md](../AGENTS.md). These are the ones specific to where
the code currently stands:

- **A map symbol is not centred on its unit.** APP-6 amplifiers sit above the
  frame, so an image's centre is ~36 m off the unit's position. Read a
  selected unit's position from its `circle.selection-ring` (`cx`, `cy`).
  The smart attacker read image centres for its first runs and crept forward
  14 m a bound; every result from that version is marked in validation.md.
- **A squad far from its command group takes orders every other turn**
  (`g.token-no-orders`). A script that alternates bound/hold by turn parity
  can lock such a squad on "hold" for the whole battle.
- **Research-figure rules are gated on `lethality`**, and a recording without
  the field reads as `"document"`. Decisions 40–50 all follow this: a new
  research rule goes behind `this.lethality === "research"` so older
  recordings replay.
- **The container blocks most military-manual sites** (globalsecurity,
  infantrydrills, archive.org, DTIC). The Apify connector's `web-fetch` and
  `rag-web-browser` get through; a large result is saved to a file and can be
  searched with `jq`. Chromium in the container also phones Google, which
  the proxy rejects — harmless noise.

- **A battle does not begin when it is built.** The App opens on mission
  planning at turn 0 and calls `beginTurn` only when both sides have planned
  (decision 38). The harness and the tests still begin at once, which is
  fine: planning is optional. But anything in the App that assumes turn 1 on
  mount — `activations[0]`, `game.turn`, the initiative line — is wrong
  during planning.
- **Three eras of rounds for effect in a recording.** Before decision 36 a
  mortar mission fired 6. Between decision 36 and the fix that journals the
  number, it fired the weapon's default and the call carried none. Since
  then, every call carries its number. `madeBeforeDecision36` tells the first
  two apart by the header (the decision 37 flag, numbers written into the
  allotments). A player's call never takes a number from the caller: only
  `replayCallForFire` does.
- **The harness strikes what the battle's echelon may not call** (decision
  37) and says so on the first line of its output. A company row given
  `artillery=2` plays without it. `--any-echelon` measures without the rule.
- **A force's men are drawn from their own rng, not the game's** (rules
  decision 19). `generateMorale` seeds from the game's seed and the force's
  id, because a recording carries the men as drawn and a replay does not draw
  them again. Move that draw onto `game.rng` and every recording diverges
  after setup — the digests will say so, but the reason will not be obvious.
- **Morale finds casualties by itself; suppression does not.** The morale step
  compares every soldier with the snapshot taken when the turn began, so any
  way of hurting a force is counted. But *being shot at* — suppression, and
  which way the fire came from for flanking — is only known where the engine
  calls `noteFire`. A new way to fire at a force must call it, or it will kill
  without frightening anyone.
- **`--swap` is not a second sample.** It replays the same seeds with the
  sides' places exchanged, so a fluke of the seed window survives it and
  looks like a bias that "follows the side". It put a bug that was not there
  at the top of the 2026-09-23 handoff. Check a lean on a disjoint window with `--seed`.
- **Tests that end a turn need two steps.** `advanceToPhase("initiative")`
  straight after `beginTurn()` does nothing — the game is already there. Go to
  `summary` first; `morale.test.ts` has an `endTurn` helper.

- **Recordings saved from the demo before Naismith (2026-09-06) replay
  differently**: an order's bound now stops short uphill, so every position
  after the first climb moves. `verifyRecording` will say so.
- **Sealed recordings made before 2026-08-16 that cross a minefield will fail
  `verifyRecording`.** Decision 10 changed how many rng draws a move near a
  charge makes. That is the tool doing its job, not a regression.
- **Covering fire answers a bound *late*, and that is the ruling working.** A
  force answers only an enemy its side has **detected** (author, 2026-09-16),
  and the roll that picks a mover up happens on the way into the *fire* phase,
  after movement. So the first bound that breaks cover in front of a coverer is
  not answered; the ambush fires on the next one. A force already on its side's
  map is answered the moment it moves. Both halves are pinned by tests. It is
  the sort of thing that reads as broken at the table before it is explained,
  and the alternative — the coverer rolling its own look at the moment of the
  trigger — is a change he would have to make, not us.
- **Measure before believing a performance claim, including this file's.**
  Caching the drawn NATO symbol was taken on because two notes here said
  milsymbol re-rendering was why long click scripts time out. It is 0.037 ms a
  call, which at a platoon's 5–8 tokens is under a millisecond per re-render:
  real, worth caching for what echelon scaling and a phone will bring, and
  **not** the cause of that ceiling. The cause is still unmeasured. The dev
  server's modules import inside `page.evaluate`, so timing something takes
  about ten minutes — see [driving-the-game.md](driving-the-game.md).
- **A rule with two halves is where the bugs have actually been — every time.**
  Three of the five decisions settled on 2026-08-16 turned up real defects this
  way; on 2026-09-16 it was **eleven**, across three features, and not one of
  them was a typo or a bad algorithm. Each was one rule applied in two places
  off different state, each half defensible alone: cover written at placement
  but read mid-bound, exactness keyed to the firer where the document keys it
  to the owner of the casualties, three of four attack paths carrying a
  refusal, an action economy borrowing a flag two other rules read. See
  [handoff-archive.md](handoff-archive.md) for that day's list.

  **When you touch one half, go and read the other** — and when a comment says
  a rule "cannot disagree" with another, check that it is true rather than
  intended. One of the day's bugs was a comment of mine claiming exactly that
  about two expressions that were not the same.
- **A sealed recording of a game whose forces had `baseCover`, made before
  2026-09-16, will fail `verifyRecording`.** Placement now gives a prepared
  force its cover, so the first turn resolves differently. No such recording
  exists in the repo — nothing set `baseCover` at setup before Tel Azeka — but
  a recording saved from a scenario of your own might.
- **A new spec is not a playable battle until it is listed.** The tool writes
  `<slug>Listing` beside the builder; add it to `SCENARIOS` in
  `src/app/scenario.ts`. `scenarioCatalogue.test.ts` fails until you do, and a
  spec without a `brief` is refused by the tool — the picker shows it to both
  players, so it is a tasking, never forces or charges.
- **`src/app/scenario.ts` is a list, not the scenario.** The demo lives in
  `src/app/scenarios/yokneamIllit.ts`, which is generated — editing it is
  editing a build product, and the next run of the tool throws the edit away.
  The spec is `tools/scenarios/yokneam-illit.json`.
- **Switching battles remounts `App`** ([`Root.tsx`](../src/app/Root.tsx)),
  keyed on the scenario and a pick counter, so picking the same battle again
  is still a new game. The engine is a mutable instance in a ref with a turn's
  worth of state beside it, so a new battle is a new `App` rather than a reset
  that would have to be extended every time a piece of state is added.
  Anything that must survive a switch has to live in `Root`, above the key —
  today that is only a debrief opened from the picker.
- **`addMine` is setup only now** (decision 16). A test or tool that emplaced a
  charge mid-game gets a `PhaseError`; in play a force lays one, which takes
  turns. Every call site was already before `beginTurn`, so nothing had to
  move — but a new one written from memory will fail.
- **`addUnit` records the force as it stands.** Setting `camouflaging` or
  `baseCover` after adding a unit desyncs the recording from the live game — the
  replay gets an undressed unit. Set it before `addUnit`.
- **The demo seed can miss a 90% roll twice.** On seed 2026 BLUE-2 crests the
  shoulder on turn 2 in full view of the tank and the ridge squad, and on that
  seed both missed before the wall fix; after it the tank sees it. Over 200
  seeds it is seen every time. A "nobody saw it" in the browser is a seed
  before it is a bug — measure before ruling.
- **Ten button clicks in one browser script call is too many.** The pane
  re-renders every token through milsymbol between clicks; eight is the
  ceiling, six is safe, and the handoff button's label starts with the side
  (`RED מוכן — הצג את המפה`), so match on the word, not the prefix.
- **The tank's cover is 1.6 m from flipping.** `RED-TANK` stands 4.6 m from
  the nearest house and the cover reach is 3 m; full cover would drop its
  eye to 0.5 m and switch off the "far low ground" lesson.
  `src/app/scenario.test.ts` pins it — if a regenerated map fails there, move
  the tank, do not loosen the test.
- **A log line without an audience does not compile, and that is deliberate.**
  `pushLog`'s third argument says who may read the line (rules decision 17).
  Reaching for the old `pushLog(text, kind, viewingSide)` shape passes a `Side`
  where an `Audience` belongs — the compiler says so, and
  `src/invariants.test.ts` catches it as text too. Use `onlyFor(side)` for a
  decision behind one's own lines, `sharedBy(side)` for an exchange both sides
  were in, `TABLE` for the umpire's bookkeeping, and `pushPerSide` when the two
  sides are entitled to different words — which is every line carrying losses.
- **A force's own object is left off its sight line for 6 m only.** The first
  cut skipped the whole object and let a squad against a house be seen
  straight through it from the far side. `OWN_OBJECT_SIGHT_M` is twice the
  cover reach for exactly the wall-versus-building distinction; read
  `terrainBlocksSight`'s comment before touching either number.
- **A zero-size Browser pane makes every map click land at (0, -1).** With the
  pane hidden the page gets no layout at all — `innerWidth` is 0 — so a click
  aimed as a fraction of `svg.map`'s rect maps to the origin, the order *is*
  accepted, and the log shows a plausible-looking bound to nowhere. Set a
  viewport (`resize_window` 1280×900) before aiming at map coordinates, and
  re-measure the rect *after* the map is on screen rather than at a handoff.
- **The console buffer in the Browser pane survives reloads.** After changing
  an export's shape (a component becoming a `memo`), the buffer shows
  "Component is not a function" with an *older* module timestamp than the
  page. If a clean reload renders tokens and buildings, it is history.
