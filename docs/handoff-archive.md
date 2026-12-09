# Handoff archive — what past sessions built

[docs/handoff.md](handoff.md) is the live note and holds **current state only**.
This file is where its history goes, newest first, so the working note stays
short without losing the reasoning behind decisions someone may want to reopen.

Durable facts do not live here either: rules go to the README's **Rules
decisions**, conventions and traps go to [AGENTS.md](../AGENTS.md), and chosen
numbers go to [balance.md](balance.md). What is left — "this is what happened
and why" — is what belongs below.

---


## 2026-12-09 — the header through decision 134, step 2 (the session of 2026-12-08)

**Start here. Current as of 2026-12-08, commit `910b73d` on `main`, pushed; the tree is clean and every `origin/claude/*` branch is already merged into `main`.**

**Next, in one line: the drawn battle chart's step 3 (decision 134) — a granted boundary request redrawn by the player (decision 132; today a grant moves the whole drawn line sideways, `Boundary.shiftWestM` applied by `offsetLine` in `boundaryPath`); then step 4 (the measures not carried out yet, one at a time, each with the author's ruling), then the UX/UI pass.**

**The session of 2026-12-08: decision 134, step 2, and the author's three rulings after it** (commits `cdc7396`, `ff55e31`, `8ed2b4d`, `4315991`, `f252448`, `910b73d`; the header as it ran before is in [handoff-archive.md](handoff-archive.md), *2026-12-08 — the header through decision 134, step 2*):

- **What the battle now carries out, drawn** (the author's six rulings by
  cards, README decision 134, *Step 2* — do not re-propose any of them):
  the boundary (its two sides as drawn, a platoon on one, the other or
  neither — not west/east), the limit of advance, checkpoints (a route, in
  the order drawn), the assault position (gone by on the way in, halted in
  only while the assault is held), the support-by-fire position (the
  platoon stays inside the outline), the objective (the outline; its
  centre is where the company heads and the plan is made round), a sector
  of fire (inside the outline is primary) and the final coordination line
  (no assaulting squad crosses until the fires lift; replaces the drill's
  200 m).
- **Three rulings after the first table** (cards, same day; README 134,
  *The author, after the table*; do not re-propose):
  1. **The form's "move up" stays in force beside a drawn assault
     position** — the drawing says where, the form when
     (`CompanyOrders.upToDrawn`, `checkpointsBefore` in `drill.ts`). Do not
     re-propose switching "move up" off beside a drawn position.
  2. **Break Contact still applies** to a platoon in its drawn
     support-by-fire position.
  3. **The button outlines the covered ground, not a ring of a size.** He
     asked what doctrine says of an assault position's size: nothing — "the
     last covered and concealed position" (FM 3-90 A-44, ATP 3-21.8 7-113).
     Built as `hullRound` (`polyline.ts`), `assaultPlacesFrom`
     (`company.ts`), `SUGGESTED.assaultMarginM` 30 m. Do not re-propose a
     ring of a radius.
- **Where a new measure's meaning goes**: one compile step, `orderTask.ts`,
  feeds both the browser's `OrderedAttacker` and `runScenarioBattle`; the
  meaning goes there and into `drill.ts`, never into either caller.
  "התחל מהצעות המשחק" draws what the form says as measures to move
  (`drawSuggestions`); a drawn measure stands in for the form's own of its
  kind, whose control is switched off and marked (`replacedByChart`,
  `formInForce`) — all but "move up", which stays live and is marked with
  where the company goes. It draws NO support-by-fire position (do not
  re-propose one: a ring on the line of attack took B from 48.5 to 35.5,
  and no placement tried beat 44.0).
- **⏳ TEMPORARY, the author's (2026-11-30), to be removed when step 4 is
  done**: an order with drawn measures the battle does not carry out yet is
  given, each marked "משורטט בלבד" and ignored — the kinds not carried out,
  and a surplus drawing of a kind carried out one of (`drawnOnlyAmong` /
  `measuresInForce` in `order.ts`, `drawnOnlyIds` in `chart.ts`; every
  reader of the order's measures goes through them — a new reader that
  does not is a bug). Do not re-propose refusing such an order.
- **Measured** (balance.md, *The drawn measures*; Tel Azeka, 200 battles a
  cell, seeds 1000–1199, a cell's ±7; as written → form drawn; do not
  re-derive): A 75.0 → 75.5, C 68.0 → 68.0, A + flank 60.0 → 58.5, B 48.5 →
  47.5, D 50.0 → 48.5, E 47.0 → 42.0, **A + move-up 61.0 → 65.0, B +
  move-up 42.5 → 40.0** (the outlined position; the 40 m ring before it
  gave 48.5 and 44.5, and the same ring wider 48.0 / 54.0 / 57.0 at 80 /
  120 / 160 m). Nothing drawn is the same battle (parity 8 of 8). Not
  measured: a drawn boundary, limit or sector; a second window of seeds;
  two to one; any ground but Tel Azeka; the six plans without an assault
  position were not run again after the outline change. Measure with
  `--tally` (a battle once, a quarter of a second), never the logged
  runner.
- **Waiting on the author from step 2** (README 134, ⚠️ Ours): (a) a drawn
  support-by-fire position is not shown to pay on Tel Azeka — every
  placement tried is below none; (b) the final coordination line is a line
  on the ground, where the form's tick is 200 m from the nearest known
  enemy (E −5); (c) a surplus drawing is drawn only rather than refused;
  (d) once the objective has been taken — one phase is enough — the drawn
  support position is done with, and the platoon is not sent back if the
  objective is lost again; (e) the chart will not finish or keep a line
  under 1 m or an outline under 1 m²; (f) the suggestion sizes, the 30 m
  margin of the assault position's outline and the spot grid; (g) how the
  move-up to a drawn position was built: every assaulting and reserve
  squad goes in, by the checkpoints that lead to it (those drawn before
  the first one nearer the objective, in a straight line, than the
  position's middle). Still waiting from before: `MEASURE_HE` (the
  measures' Hebrew names, ours) and decision 132's ⚠️ (partial and blocked
  grants, command groups and routs outside the lanes).
- **Left as it was, low**: a team split off a squad forgets the squad's
  place on the FORM's single axis point (`passedVia`), though not on a
  drawn route — changing it moves the tables of orders with nothing drawn;
  a hand-written order's `occupy` on a SURPLUS drawn assault position is
  dropped when the order goes through the form; "the checkpoints that lead
  to the position" is a straight-line test a wide flanking route could cut
  one checkpoint early; the single-point `OrderGround.assaultPosition` now
  only feeds the fallback ring and the form's own mark.
- **Reviewed**: nine rounds by `code-reviewer`, run on Opus (its first run
  on the session's model was stopped by a safeguards error — start it with
  `model: opus`), the last verdict SHIP with nothing changed after. What it
  caught is in `drawnMeasures.test.ts`: a supporting platoon going to and
  fro between a taken objective and its position, a split team walking
  back into the assault position, a bent line slipped across, drawings the
  chart made and the order refused, an unchecked trigger on a drawn
  position, a move-up marched through checkpoints beyond the position.
- **Driven** on telAzekaAssault `?vs=opord`, 2026-12-08: template D with
  lanes, a limit, "move up" and a sector (seven measures, a battle to turn
  36); template D with "move up: when the enemy is found" (8 tokens inside
  the drawn ring by turn 31, out toward the checkpoint from turn 32, BLUE
  broke on turn 37 before any reached it — **the checkpoints beyond a
  position being taken from it is covered by tests only**); template A +
  move-up with the outlined position (about 200 × 256 m, up to 8 tokens
  inside by turn 31, RED broke on turn 34); a save at turn 18 reloaded
  with its measures. No console errors from those loads.
- **Facts a next session needs**: the order's version is `2026-12-08.1` —
  an older order or saved OPORD battle is read only if it draws nothing;
  the form's draft version is 2, kept as `tactical.orderDraft`, one a
  scenario, until the order is given. A saved order's
  `places.assaultPlaces` is optional (a battle saved before it has none).
  A finished battle keeps no save: reload a battle still going to check
  `&saved=1`.
- **Traps from this session**: in the browser pane a click's or a drag's
  coordinates are the latest screenshot's frame (800×563 for a 1280×900
  viewport), `left_click_drag` needs a screenshot taken first, and a drag
  that starts on an outline's corner moves the corner, not the measure;
  the console keeps errors "from an earlier page load" (an HMR load
  between two edits) — read only the current load's; a mutation check
  edits a source file, so never run one while a tally is going (it reads
  the sources as each job starts); a scratch harness outside the repo must
  import by plain path, not a `file://` URL (the repo's Hebrew path is
  percent-encoded and vite-node cannot load it); a background job dies at
  ten minutes — the full check, the build, tallies and parity do not fit
  in one.

## 2026-12-08 — the header through decision 134, step 2

**Next, in one line: the drawn battle chart's step 3 (decision 134) — a granted boundary request redrawn by the player (decision 132; today a grant moves the whole drawn line sideways, `Boundary.shiftWestM` applied by `offsetLine` in `boundaryPath`); then step 4 (the measures not carried out yet, one at a time, each with the author's ruling), then the UX/UI pass. Step 2 is built (2026-12-08; the author's six rulings by cards are in README decision 134, *Step 2* — do not re-propose any of them): the battle carries out the drawn boundary (its two sides as drawn, a platoon on one, the other or neither — not west/east), the limit of advance, checkpoints (a route, in the order drawn), the assault position (gone by on the way in, halted in only while the assault is held — and moved up to before H-hour when the form's "move up" says so, the author's second ruling of 2026-12-08, built the same day: the drawing says where, the form when; `CompanyOrders.upToDrawn`, `checkpointsBefore` in `drill.ts`; do not re-propose switching the form's "move up" off beside a drawn position), the support-by-fire position (the platoon stays inside the outline), the objective (the outline; its centre is where the company heads and the plan is made round), a sector of fire (inside the outline is primary) and the final coordination line (no assaulting squad crosses until the fires lift; replaces the drill's 200 m). "התחל מהצעות המשחק" on the chart draws what the order form says as measures to move (`drawSuggestions`); a drawn measure stands in for the form's own of its kind, whose control is switched off and marked (`replacedByChart`, `formInForce`) — all but "move up", which stays live beside a drawn assault position and is marked with where the company goes. One compile step, `orderTask.ts`, feeds both the browser's `OrderedAttacker` and `runScenarioBattle`: a new measure's meaning goes there and into `drill.ts`, never into either caller. Step 1 (2026-11-30): two full-screen planning tabs, every 2-134 measure drawable by clicks or freehand, smoothing, snapping, doctrinal graphics, the chart kept in the order, the recording and the save. ⏳ TEMPORARY, the author's (2026-11-30), to be removed when step 4 is done: an order with drawn measures the battle does not carry out yet is given, each marked "משורטט בלבד" and ignored — now the kinds not carried out and a surplus drawing of a kind carried out one of (`drawnOnlyAmong`/`measuresInForce` in `order.ts`, `drawnOnlyIds` in `chart.ts`; every reader of the order's measures goes through them — a new reader that does not is a bug). Do not re-propose refusing such an order. Measured (balance.md, *The drawn measures*; Tel Azeka, 200 battles a cell, as written → form drawn; do not re-derive): A 75.0 → 75.5, C 68.0 → 68.0, A + flank 60.0 → 58.5, B 48.5 → 47.5, D 50.0 → 48.5, E 47.0 → 42.0, A + move-up 61.0 → 49.5 (the one cell outside ±7: the meaning changed, hence the ruling above), B + move-up 42.5 → 46.5; nothing drawn is the same battle (parity 8 of 8). With the move-up ruling built: A + move-up 61.0 → 48.5 and B + move-up 42.5 → 44.5, the end turn back from 37 to 31, the other cells and the parity unmoved; the ring alone drawn wider under A + move-up: 80 m 48.0, 120 m 54.0, 160 m 57.0, the attacker's own-fire losses 3.85 → 2.70 a battle (the form's 2.49) — the 40 m ring crowded the company. The author then asked what doctrine says of the size (nothing: "the last covered and concealed position", FM 3-90 A-44, ATP 3-21.8 7-113) and ruled by card, 2026-12-08: the button outlines the covered ground the form's own move-up would use (`hullRound`, `assaultPlacesFrom`, `SUGGESTED.assaultMarginM` 30 m; do not re-propose a ring of a size) — measured A + move-up 61.0 → 65.0 and B + move-up 42.5 → 40.0 with the form drawn, both inside ±7, parity 8 of 8. The suggestions draw NO support-by-fire position — do not re-propose one: a ring on the line of attack took B from 48.5 to 35.5, and no placement tried beat 44.0. Measure with `--tally` (a battle once, a quarter of a second), never the logged runner (a replay for every question). Ruled by cards 2026-12-08, do not re-propose: Break Contact still applies to a platoon in its drawn support-by-fire position. Waiting on the author from step 2 (README 134, ⚠️ Ours): above all (a) a drawn support-by-fire position is not shown to pay on Tel Azeka — every placement tried is below none; (b) the final coordination line is a line on the ground, where the form's tick is 200 m from the nearest known enemy (E −5); (c) a surplus drawing is drawn only rather than refused; (d) once the objective has been taken — one phase is enough — the drawn support position is done with, and the platoon is not sent back to it if the objective is lost again; (e) the chart will not finish or keep a line under 1 m or an outline under 1 m²; (f) the suggestion sizes and the spot grid. Left as it was, an old weakness: a team split off a squad forgets the squad's place on the FORM's single axis point (`passedVia`), though not on a drawn route — changing it moves the tables of orders with nothing drawn. Four review rounds (the reviewer run on Opus: its first run on the session's model was stopped by a safeguards error): a supporting platoon going to and fro between a taken objective and its position, a split team walking back into the assault position, a bent line slipped across, drawings the chart made and the order refused — all fixed with tests in `drawnMeasures.test.ts`. Three more rounds on the move-up ruling: the trigger on a drawn position was not checked (no scouts with "when the enemy is found" was accepted; a trigger that is none would have stopped a battle), the move-up marched through checkpoints drawn beyond the position, a squad going by the position took one phase straight at the objective — fixed with tests there; left, low: a hand-written order's `occupy` on a SURPLUS drawn assault position is dropped when the order goes through the form (`orderOf` puts the form's trigger on the first drawn position only), and "the checkpoints that lead to the position" is a straight-line test (nearer the objective than the position's middle), which a wide flanking route could cut one checkpoint early. Two rounds on the outlined assault position, both SHIP: the saved order's `places.assaultPlaces` is now checked like the rest of a save, and is optional (a battle saved before it has none). The order's version is `2026-12-08.1`: an older order or saved OPORD battle is read only if it draws nothing; the form's draft version is 2. The order being written is kept as a draft (`tactical.orderDraft`, one a scenario) until it is given. Driven on telAzekaAssault `?vs=opord`, 2026-12-08: template D with lanes, a limit of advance and a sector — the suggestions drew seven measures, the form's controls went off and marked, a boundary's sides were set and shown on the map, a corner of the support position dragged, the order given, and by turn 32 the supporting platoon was in its ring and each laned platoon on its side; template B with lanes saved at turn 18, reloaded with its measures on the map, played on to turn 28; no console errors. Driven again after the review's fixes (same day): template D with lanes, a limit of advance, "move up" and a sector — seven measures and no support position, the switched-off controls showing what is in force, a line's corner dragged onto its other end not taken, the order given and played to its end (turn 36, RED broke, a request to move the drawn boundary granted on turn 32, 52 m); on a fresh chart two clicks 0.6 m apart show "הקו קצר מדי" with the finish button off. Driven for the move-up ruling on its final code (same day): template D with "move up: when the enemy is found" — the suggestions drew four measures (objective, final coordination line, checkpoint, assault position), "move up" stayed live and marked "אל העמדה המשורטטת במפת הקרב" while the axis went off; the order given; from turn 17 the company closed on the drawn ring, 8 tokens inside it and 11 within 80 m by turn 31, then out of it toward the checkpoint from turn 32; BLUE broke on turn 37 before any reached the checkpoint; no console errors from that load. Driven once more for the outlined assault position (same day): template A + move-up — the button drew the objective and one assault position, an outline about 200 × 256 m between the start line and the tel in place of the ring; "move up" live and marked; the order given; up to 8 tokens inside the outline by turns 30–31; RED broke on turn 34; no console errors from that load. Driving trap: in the browser pane a click's or a drag's coordinates are the latest screenshot's frame (800×563 for a 1280×900 viewport), `left_click_drag` needs a screenshot taken first, and a drag that starts on an outline's corner moves the corner, not the measure. A finished battle keeps no save: reload a battle still going to check `&saved=1`. (The order in the debrief is built: the *הפקודה* panel, `orderText.ts`, 2026-11-30; the author's, 2026-11-30: the enemy reads it only once the umpire's picture is revealed, and a note shows from its turn's combat phase — do not re-propose). Decision 128's control measures are all built now except the drawn lines and FSCMs. Done 2026-11-25: decisions 131 (sectors of fire), 132 (boundaries, with in-battle requests to redraw them — the first thing a subordinate asks the player during play) and 133 (small-arms friendly fire and masked fire). 133 moves every attack table: wins −10 to −13 in three cells of four, about a fifth of the attacker's losses its own fire, on our stray chances (0.05 / 0.10), which the author kept for now (2026-11-25) after seeing that figure — tentative, never tuned without him. Split boundaries now save men under B at 3:1 (+7.5); sectors and the rest stay inside the noise on Tel Azeka. Done 2026-11-30: an OPORD battle is saved and resumed like any other (`OrderedAttacker.snapshot`/`restore`, the session's `opord` part, `opordResume.test.ts`), driven on telAzekaAssault seed 1001 with lanes BLUE-1 west / BLUE-2 east: a request on turn 15 survives a reload, its grant moves the line 20 m and the reload draws it there, the picker resumes it as פקודת מבצע. 133 driven in the app 2026-11-30 (a planted hotseat battle on flat ground, docs/driving-the-game.md *Planting a position*): the fire card warns of the masked target and of the friend at risk, a masked shot is refused and logged, a stray is logged live, and the debrief tells it to the umpire and the firer's side only, its lessons counting the firer's losses. The commit gate enforces since 2026-11-25. Waiting on the author: `MEASURE_HE` (the measures' Hebrew names, ours), and decision 132's ⚠️ (partial and blocked grants, command groups and routs outside the lanes). The sideways redraw the author accepted for now (2026-11-25): with drawn lines on the battle chart, a granted change means the player redraws the lines — build it that way then.**

## 2026-11-23, midday — the header through decision 129

**Next, in one line: pick OPORD mode's next piece with the author — the control measures one at a time (pursuit without an LOA and the LOA's security push first: it moves every attack table), the drawn battle chart with the UX/UI pass (decision 129: the form is functional now, the pass comes with the chart), resuming an OPORD battle (`OrderedAttacker` has no snapshot; an OPORD battle neither saves nor clears the slot), the order in the debrief, or giving the other modes' human attacker the briefed objective on the map (the author ruled it the tasking). Done 2026-11-23: decision 129 — OPORD mode in the app (`?vs=opord`, the two Tel Azeka attacks): the order form in the sidebar with its places clicked on the map, eight templates, problems in Hebrew; the battle a turn a click or auto-played; intent lines in the log; the recording carries the order. The company's question loop moved to `src/app/askedCompany.ts` (`AskedAttacker`), one loop for the runner and the browser, proven by 100 asked battles identical before and after. English for the whole game is backlog 24. ⚠️ to show the author: `MEASURE_HE` (the measures' Hebrew names, ours) and `ORDERED_DRILL`.**

## 2026-11-23, morning — the header through decision 128

**Next, in one line: OPORD mode's step 2 — move the company question loop (`askPlan`, `askGo`, `askPlatoons`, `askScouts`, `askAttackerFire` in `src/sim/scenarioBattle.ts`) into `app/` so the browser can carry an order, then the order form with pins on Tel Azeka (decision 128). Done 2026-11-23: OPORD mode's first slice, decision 128 — the order as data (`src/app/order.ts`), compiled to the typed questions (`src/sim/orderCommander.ts`), the eight reference plans written as orders (`src/sim/referenceOrders.ts`) answering exactly as their `--rule` form over 320 battles (`npm run jev-sim -- --opord parity --n 20`), and what each 2-134 measure will do (seven rulings, README decision 128). Every measure is typed; those not carried out yet are refused by `validateOrder`, so each one that lands is a line moved into `CARRIED_OUT`. Waiting on nothing from the author for step 2. Before the form: `validateOrder`'s problems become codes the app words in Hebrew and English (they are English prose today), and a file's unknown keys and a flank `side` outside west/east are refused (both still pass silently; the review's leftovers). After it, the measures one at a time, each measured: pursuit and the LOA's security push (moves every attack table), sectors and boundaries, the FSCMs, the PLD, phase lines, pins; then the defence order. Ammunition (decision 127) follow-ups stay in backlog 12.**

## 2026-11-19 — the header through decision 127

**Next, in one line: pick the next roadmap item. Done 2026-11-19 (late): ammunition, backlog 12, built as decision 127 — per man, conserved below half, shared out, caches (a defender's automatic) and a bearer squad that walks while loaded, grenades inside from the stock and up the open lane, mines and IEDs a stock; measured on two windows (the tel attacks −1 to −7 points, through conserving; balance.md). Follow-ups in backlog 12: the computer seeking resupply, a vehicle's rounds, smoke counted, fuel. Done 2026-11-17: the breach driven in the app (yokneamHouse) — three fixes, README decision 124 *Driven in the app*; and holes one a wall, several a house, joiners by their own (the author's rulings), and a second hole measured (a small gain, balance.md). Done 2026-11-19: the reserve's worth separated in yokneamHouseReserve, kept as built; and Tel Azeka and the brief closed (October's drop was seed noise); and the typed fire question closed (done 2026-10-12, decision 110 corrected); and the enemy fought inside no longer marked as a target (the UX pass); and the computer breaches (four rulings, accepted). Done 2026-10-29: decisions 124 (inside stair, open lane, breach) and 125 (a designated breach squad, 2 charges). The breach's minutes are where the hole is, accepted (balance.md). Resupply inside waits for ammunition (backlog 12), the author's word.**

## 2026-10-21, late — the header through decision 112

As it stood at `bea63fd`..`e41c93d`, before the drill audit (decisions 113–117).

**Next, in one line: we found a drill that diverged from doctrine and skewed the whole balance — the plain drill's base of fire sat blind in dead ground (fixed, decision 112), and the reference medians jumped from 46% to 69% at 3:1. Before any balance ruling: audit every drill against doctrine, fix what diverges, then re-measure with the scripted commander and the AI commander and judge how balanced everything is (the author, 2026-10-21).**

**Current as of 2026-10-21, late** (`bea63fd`, pushed). Since this
morning's handoff (`e4f1d29`), decisions 103–112 in the README's rules
decisions, every option the author's unless marked ⚠️:
- **103–104, the fight inside reacts:** morale inside (a broken man
  leaves or, found, gives himself up) and the battle waiting for a
  contested fight; defenders retake rooms, and a defending force
  counterattacks in at the door.
- **105–106, the reserve and the house:** a reserve holds fire until
  committed and is left out of the attacker's brief; a defender in a
  house leaves it only by its commander's order (doctrine prescribes no
  case; sources.md).
- **107–109, breaking contact:** disengagement criteria in a defender's
  plan (a line, or losses), carried out by Break Contact (two teams
  bounding, smoke first); a battle's score (mission 100, men 40, time 30);
  a delay mission (`delayUntil`). Breaking contact pays nowhere measured:
  ruled a deliberate cost, as doctrine warns (ATP 3-06.11 4-137).
- **110–111, the long-waiting rulings:** the 2:1 median accepted at 19.5%
  (since superseded by 112's re-measure); the force-quality matrix re-run,
  its breakpoint shift halved, its spread ruled.
- **The AI commander** (balance.md, *A Claude commander*): Claude Opus 5.5
  won 2 of 10 on Tel Azeka at about $0.96 a battle; `--conversation
  --updates` brings it to about $0.51. It lost by playing doctrine's plan
  (base of fire, flank) — which led to the finding below.
- **112, the finding:** a platoon on "support" in the plain drill
  (`PLAIN_SCRIPT`, which the reference plans and the AI commanders play
  by) stayed in the dead ground it waited in, seeing the enemy or not,
  and fired a sixth as much as an assaulting platoon. The fix — firing
  positions with a field of fire (ATP 3-21.8 3-102) and machine guns to
  800 m (decision 90), which only the doctrinal drill had — flipped the
  plans' order to doctrine's (deliberate 29% → 73%) and lifted every plan:
  **3:1 median 46% → 69%** (band 40–55%), **2:1 19.5% → 36%** (band
  20–35%). Plans without a base of fire rose too (mass assault 67% →
  73%), most likely from the machine guns' reach. **The band question is
  deliberately not ruled**: the author wants the drills right first.

The previous header (decisions 103–109, earlier today) is in
[handoff-archive.md](handoff-archive.md), *2026-10-21 — the header through
decision 109*.


## 2026-10-21 — the header through decision 109

As it stood at `5354453`..`92fc26a`, before decisions 110–112.

**Next, in one line: decisions 103-111 are built and ruled, the long-waiting ones closed: the 2:1 median accepted at 19.5% (110), and the force-quality matrix re-run, its breakpoint shift halved and its spread ruled (111). Next on the threads: bring the typed fire question to doctrine (a priority target, missions held back), and the AI commander: the first pilot ran (Claude Opus 5.5, 10 battles on Tel Azeka: 2 wins, about $0.96 a battle, balance.md); it lost by playing doctrine's flank-and-base-of-fire plan, which this engine rewards less than massing; with `--updates` a battle costs about $0.51 (from $0.96). Open for him: does the engine underrate a base of fire?**

**Current as of 2026-10-21, night** (decision 109's commit; pushed as far as GitHub could be reached). Since the last handoff
(`e4f1d29`), both in the README's rules decisions, every option the
author's unless marked ⚠️:
- **103, morale inside, and the battle waits.** A man the morale step
  broke stops fighting inside: an attacker leaves, a defender falls back
  (holding or not) and, found by an attacker, gives himself up
  (`Soldier.captured`). Neither side's break is judged while a fight with
  men of both sides in it goes on (a house left empty is searched, not
  waited for). `GameOptions.moraleInside`.
- **104, the counterattack inside.** Defenders inside retake rooms the
  attacker took and left; a defending force's assault on an attacker
  fighting in its house goes in at the door and clears the rooms back by
  the same drill (the resolver's teams now belong to either side).
  Decision 60's reserve counts a post whose house is being cleared as
  lost and makes for the door. `GameOptions.counterattackInside`.
- **105, the reserve held back** (ruled the same day): a reserve neither
  fires nor assaults until committed, and the attacker's brief is the
  position held, reserves left out (`briefedObjective` requires them).
  `yokneamHouseReserve`: the reserve 88 m south of the house, in cover.
  Re-measured (balance.md, *The reserve held back*): reference medians
  3:1 46% and 2:1 19.5% (unmoved); plain-script Tel Azeka 36% → 21% (the
  brief); raid 10% → 5%; the house with a reserve 43%.
- **106, a house left only by order** (ruled in three steps the same
  evening): the drill's defender in a house fires from it and never moves
  or assaults out; leaving is the commander's decision — doctrine
  prescribes no case (sources.md, *Who decides that a defender leaves*).
  House 83% → 88%; with the reserve 43% → 38%, the reserve inside in 83 of
  200 (balance.md, *The house held from inside*).
- **107, disengagement criteria** (`Game.setDisengagement`): an enemy past
  a line, or losses at a share; to a named position; by the Break Contact
  drill (two teams bounding, smoke, no charging). Never fires at half
  (the side breaks first); at a quarter it hands Tel Azeka over (21% →
  49%).
- **108, a battle's score** (`src/app/score.ts`): mission 100, men up to
  40, time up to 30, beside the winner; in the debrief and the harness.
  Breaking contact still loses points (balance.md, *The score*).
- **109, smoke before the bound and a delay mission**: Break Contact
  screens first; `delayUntil` (a delay's turn, the attack's deadline,
  never beside a time limit); `telAzekaDelay`.
- **Measured** (balance.md, *Morale inside and the counterattack*): house
  58% → 83%, no grenades 49% → 72%, raid 16% → 10%. A reserve's
  counterattack has no scenario yet: two placements tried, both decided
  in turn 1 by assaults in the open.

Yesterday's header (decisions 98–102, the house scenario) is in
[handoff-archive.md](handoff-archive.md), *2026-10-20, night — the header*.

## 2026-10-20, night — the header

As it stood at `e4f1d29`, before decisions 103 and 104.

**Next, in one line: the fight inside a house is now fully coupled to the battle — windows (98), joining (99), the drill's next squad (100), plans as data (101), and a side's break reaching inside (102) — and `yokneamHouse` measures it. Next on this thread is the author's "later": morale inside the house, the battle waiting for a fight inside, and the defender's counterattack inside, designed together. The 2:1 median, the force-quality matrix and the AI commanders still wait on him.**

**Current as of 2026-10-20, night** (`334b7bb`, pushed). Since the morning's
handoff (`401ae1e`), all in the README's rules decisions, every option the
author's unless marked ⚠️:
- **The standoff fault is closed**: no stall in 3,984 fights inside; the six
  left were the three-hour clock on two building blocks, which he kept.
- **98, through the windows.** A defender stands at a window facing the
  assault unless planned otherwise; fire in finds only men at facing
  windows (and attackers in the street); fire out counts only them; a round
  that gets in bursts in its room. Spotting, the fall of shot and morale's
  seeing (armour fear, contagion, a rout watched) follow the windows too.
- **99, joining a fight.** The attacking side's further forces join as new
  teams at the door; a rallied force goes back in; the defending side is
  refused until the counterattack inside is designed.
- **100, the next squad** (the drill, from ATP 3-06.11 C-3 and C-107): the
  platoon's nearest other squad follows to cover near the door and goes in
  while the house has more storeys than squads fit to clear it.
- **101, plans inside as data** (`Game.setInteriorPlan`, journaled): door or
  roof, grenades; storeys held, windows or back, expected from, hold or fall
  back. Men on a roof are seen and hit; the plan rules grenades inside.
  Teams are doctrine's four (teams of two measured as a dominated lever).
  The harness gives plans (`--attack-plan`, `--defence-plan`); the computer
  keeps the defaults.
- **`yokneamHouse`**, the scenario for telling plans apart: a RED squad in
  Yokneam's westernmost house, a BLUE platoon already against it from the
  town. Only grenades count (58% with, 49% without).
- **102, a side's break reaches inside.** A broken defender's men inside
  surrender, a broken attacker's leave by the door, judged after every
  action; the log and debrief say so even when the game stops at the break.

The morning's header (decisions 96–97 and the start of 98) is in
[handoff-archive.md](handoff-archive.md), *2026-10-20 — the header as it
ran through the day*.

## 2026-10-20 — the header as it ran through the day

Moved from the handoff at the night's handoff (`334b7bb`).

**Next, in one line: urban warfare is in the game, and since decision 98 it meets the street through the windows (a defender at one fires out and is seen; a round that gets in bursts in one room). The standoff fault is gone. Next is joining a fight already going on, then the players' plans inside as data. Spotting follows the windows too. The 2:1 reference median, the force-quality matrix and the AI commanders wait on the author.**

**Current as of 2026-10-20, evening.** Later the same day:
- **Decision 98, through the windows** (README; every option as proposed,
  by the author). Built, reviewed twice, driven in the browser on a saved
  battle: RED fired out of a house fight with its one window man ("1
  יורים"), BLUE-2 fired in. The raid 14%, urban 59%: within noise, because
  the town's houses block almost every sight line to a fight (balance.md,
  *Through the windows*).
- **The standoff fault is closed**, and the three-hour clock accepted.

Earlier (`3c28ae0`). Since the header before (2026-10-12):
- **Decision 96, urban warfare.** The author's design, built in steps:
  - floor plans generated from footprints, bit-identical on any device;
  - a headless fight inside, run by the doctrinal room-clearing drill;
  - clearing time calibrated to real data: 20 minutes for a house nobody
    holds, toward an hour against prepared defenders;
  - top-down entry with doctrine's gains and costs;
  - the coupling to the turn: entered only by an assault order, each side
    told only its own losses.
- **Decision 97, a grenade's smoke needs a thrower.** A hand pot within
  35 m of a man of the side; rifle-grenade smoke within 100 m of infantry
  with a grenadier, as a 10 m screen.
- **Today's control is temporary** (README, *Design principles*, first).
  The product commands by OPORD, a battle plan drawn on the map and
  written orders during play. A serious UX/UI pass is scheduled with that
  work (backlog 13).

The 2026-10-12 header and the long running line are in
[handoff-archive.md](handoff-archive.md), *2026-10-12 to 20 — the header
as it ran*.


## 2026-10-01 — "Start here" as it stood

Moved from the handoff on 2026-10-20: its numbers are from early October.

### Start here: what governs the next step (2026-10-01)

**Everything is merged to `main`** (PR #12; this handoff, PR #13). Two
things changed the course of the project in the last two days, and both
govern the next step:

1. **The author's guideline: results are judged by closeness to real-life
   outcomes** — win rates, and what attacks cost each side, against the
   sources (validation.md). Balance means **reasonable plans** land in the
   targets, not one scripted plan.
2. **The layers divide** (README, backlog 21): **rules** are tuned to real
   outcomes; **drills** come from doctrine and stay fixed; **plans** are the
   players' or the AI's. Today's drills are still ours, and the next large
   piece of work is replacing them from the manuals:
   **[doctrine-handoff.md](doctrine-handoff.md)**. It is commercial-edition
   work on open-source manuals and goes in this public repo; it waits only
   for the manuals the author has collected, which are on the author's
   computer and are to be embedded too (author, 2026-10-02).

**Where the balance stands, 2026-10-03** (balance.md, fiftieth to
fifty-second rounds; README, decisions 75–80; every figure in play and its
source in [sources.md](sources.md)). Standard measurement, 200 battles each:

| Measure | Now | Target / source |
|---|---|---|
| Tel Azeka 3:1 | **41%** | 40–55% (decision 68) |
| Tel Azeka 2:1 | **36%** | 20–35%; accepted (decision 81) |
| Yokneam urban (company, 2 tanks, 2 APCs against a platoon in houses) | **18%** | — (the test bed for decisions 75–78) |
| Explosives' share of losses, tel | **64%** | 60–80% (decision 81) |
| Urban: BLUE's vehicles out a battle | 21% | — |
| Urban: window / slit criticals a battle | 3.2 | — |

The author looked at these and found them fine (2026-10-03). Before
decisions 75–80 the same measurement gave 49% and 27%. The reference
plans (below) have not been measured since; their medians were 42% and 24%
on 2026-10-01.

The **reference plans** are `--rule` variants of `npm run jev-sim` (A
calibrated `—`; A + flank `flank`; B deliberate `basefire,bound,holdshort`;
E fire-heavy `holdshort,prep`; D flank `basefire,holdshort,flank`; A + move
up `moveup`; B + move up `…,moveup`; C hasty `rush`), 100 seeds a scenario
from 1000, both tel assaults. They cost no tokens; a full set takes about an
hour four at a time.

**The AI commanders** (balance.md, thirty-fourth to thirty-sixth and
forty-sixth rounds): on today's rules Jev wins **15% / 5%** and Haiku
**5% / 5%**. Most of the gap is their own plans (Jev: the hasty attack with
bounding and holding short; Haiku: the flank and moving up before the enemy
is found — a real mistake the game rightly punishes). Opus and Sonnet behave
alike and cost far more: compare Haiku and Jev only. Keys:
`TYPESAFE_API_KEY` (Jev), **`JEV_ANTHROPIC_API_KEY`** (Claude; the cloud
session keeps `ANTHROPIC_API_KEY` for itself). The next design for the AI is
backlog 22 (plan once, compute, execute cheaply), after the doctrine work.

**Rulings of 2026-10-02** (the author, answering every open question):

| Question | Ruling |
|---|---|
| Hasty attack 45% at 3:1, flank plan 25% | Wait for doctrine: measure the reference plans again on the doctrinal drill, then rule |
| Fire on the move (`fireOnTheMove`, off) | Keep, off, until doctrine says whether infantry fires while moving |
| Fire support by odds | Per scenario, in its spec (README decision 70) |
| The OPORD (`src/sim/opord.ts`) | Rewrite it from doctrine; not to be used again before |
| Mission and victory conditions (backlog 18) | From doctrine: the manuals' definitions of mission accomplishment |
| Direct-fire HE | Review it now — cloud work, no manuals needed |
| Reserves for the other layouts | From doctrine |
| The traits' other effects | Built (decision 82): per soldier, ±20%; the slowest man sets a rush's pace, not a walk's |
| Fatigue | Built (decision 82): by strength; ⚠️ points and thresholds ours, after Ito 1999 |
| Who fires first | Built (decision 82): within a side, still forces first, then agility; the hotseat player still chooses his own order |
| Skills | Every soldier has an MOS from doctrine, with weapon, weight, ammunition and equipment, a skill level per man, and a comrade takes up a fallen specialist's weapon (decision 73) — not built |
| Campaign traits | Learning by wisdom, named quirks, relationships within a squad only (decision 74) — with campaigns |

Decisions 69–74 came from a survey of what other tactical games use traits
for, with the cost at scale kept in view: none adds a sight line, and none
adds a die where the force rolls once today (README, after decision 74).

The doctrine items are in [doctrine-handoff.md](doctrine-handoff.md)'s
scope. The author asked for the rulings to be recorded and nothing built
yet.

How the last two days went, round by round, is in
[handoff-archive.md](handoff-archive.md), *2026-09-30 to 2026-10-01*.

**Where the game stands** (README, *Rules decisions*; balance.md):

- **60–65** (2026-09-30): a defending platoon's reserve counterattacks; a
  metre climbed costs 5 m; full cover against a shell by the sources;
  suppression (reach 30–75 m, pinned is heads down, roofs halve it, danger
  close, a pinned defender assaulted tests its nerve); nerve lost by cover; a
  pinned force fires to 400 m at half its chance beyond 100 m.
- **66** nerve in the open ×1 (and division-level targets, 55–70% / 30–45%).
  **67** an attacker's breakpoint at **30%** again. **68** targets for
  small-unit attacks: 3:1 on a prepared position **40–55%** (70–75% with
  surprise or strong suppression), 2:1 **20–35%** — judged on reasonable
  plans and on losses.
- **Drill (ours), 2026-10-01:** bounding by platoon at one level and only
  within 400 m of a known enemy; squads step by covered ground once released;
  platoons wait at the last cover to close together (≤ 5 turns); the company
  can move up to an assault position chosen against what the scouts found,
  and go round a flank on the enemy's side. Each has a `--no-…` switch in
  `jev-sim` where it was measured.
- **The question set is `2026-10-01.3`.** The scout question says what
  scouts do (bare, it drew one scout from every model). Change a question's
  wording only after `npm run jev-probe` / `npm run scout-probe` shows what
  it does, and bump `QUESTION_SET_VERSION`.
- **Harness policies (ours, not rules):** the scripted defender registers its
  mortars on the dead ground in front of it (measured: where it registers
  barely matters); a defending command post stays put; the scripted company
  sends three scouts.
- **The standard measurement:**
  `npm run scenario-sim -- --recon 3 --watch 1 --look 4 --wait-for-contact --aim 40 --scout-from vantage --wait-in dead-ground --n 200 --target-first squads`
  — 3:1 **49%**, 2:1 **27%**, explosives 72–75%.

**Open, in rough order:**

1. **The doctrine engine** (backlog 21), when the author brings the manuals:
   [doctrine-handoff.md](doctrine-handoff.md). Its scope now takes in
   victory conditions, reserves, the OPORD, fire on the move and the hasty
   attack's ruling. Then the reference plans measured again on doctrinal
   drills.
2. **Direct-fire HE** — **done 2026-10-03** as rules decision 75: the
   author's ruling was to put it on the same rules as indirect fire, and
   it is on for a new game (`directHeAsShell`). It cost the attacker
   6 / 3 points on the standard measurement (48% → 42%, 32% → 29%;
   balance.md, *Forty-eighth round*). Left open: **measure the reference
   plans again under it**, since the 3:1 median was 42% before and may
   now fall below decision 68's 40%; the armour damage table (a flat 20%
   penetration whatever the weapon and facing), which this did not touch;
   and whether direct HE should cost `bombarded` nerve like a shell.
2a. **Buildings, critical hits, armour** — **built 2026-10-03** as rules
   decisions 76–78, on by default. Most of their figures are ours (⚠️ in
   the README; sources on validation.md). They could not be measured: the
   harness's battles have no buildings and no vehicles (balance.md,
   *Forty-ninth round*). **The test bed is built**: `yokneamUrban`
   (balance.md, fiftieth to fifty-second rounds), 18% for the attacker
   today. Its houses are twice the reference size, so none comes down in a
   battle (about 5 tank rounds a battle against about 20 needed). The
   sources were read on the page on
   2026-10-03 (validation.md, *second pass*), and four rules were
   corrected from them. Still unsourced: rounds to bring a house down,
   window, slit and roof chances. Not built: rubble slowing
   movement, breaching walls, an ATGM weapon, machine guns against light
   vehicles, active protection, passengers.
3. **The traits are built** (decision 82). **For the author:** the reference plans' 3:1 median is about 30%, under its band, and plan B (base of fire of riflemen, waiting out its suppression) is the weakest deliberate plan, for the doctrine manuals to settle (balance.md, fifty-sixth and fifty-seventh rounds). **The MOS**
   (decision 73) needs the doctrine's squad organisation first, and moves
   weapons from the force to the man; **campaign traits** (74) wait for
   campaigns (backlog 16).
4. **Play the new rules in the browser as a player** (the author, on the
   author's computer). Suppression, heads down, danger close, the nerve
   test, the counterattack, the 30% breakpoint: none has been played by a
   person. The browser game is hotseat; the scripted company's choices
   (scouts, moving up, bounding) exist only in the headless harness.
5. **The AI commander in three parts** (backlog 22), stage 1 (plan once,
   evaluate once by rule from the side's belief) — after 1.
6. **Force quality matrix**: **built 2026-10-04** (decision 83). **For the author:** checked against Dupuy and the rest (validation.md, *Force quality*), the mapping moves only nerve: the casualty exchange hardly moves with the attacker's quality, where Dupuy's CEV (1.2–1.5 within armies, 1.75–2 Israel against Egypt) would move it a lot. **Ruled and built as decision 84** (the quality gap); the author accepted its size and the nerve between equals on the measurement (2026-10-04). Closed. No scenario uses a cell yet. No scenario uses a cell yet: the test beds are all regular, experienced. **House types** (decision 81), with the urban combat work, are next.
7. **Flat-ground misses**, **overhead cover for higher echelons**,
   **ammunition** (backlog 12) — for battalion battles.


## 2026-10-12 to 20 — the header as it ran

Replaced on 2026-10-20 by the header of the urban-warfare work.

**Next, in one line: decisions 91–95 are in and the standard measurement is in band (3:1 50%, 2:1 31%); the reference plans are 46% / 18.5% after the 2:1 stall was fixed; urban is ruled (decision 96, soldier-level closed terrain) and designed in docs/urban-design.md, its cost prototype measured 1.2–1.7 ms a house-turn and the floor-plan generator and the headless fight inside are built (2026-10-16); clearing time is ruled and built (2026-10-16): a house nobody holds takes a squad 20 minutes, three prepared defenders 56, within the real data's 20–60; he accepted that 20 minutes is a house nobody holds and one defender about 32; top-down's seven mechanisms are built (2026-10-16): 12% fewer men lost against defenders who fall back, nothing saved against ones who hold, 5–9 minutes slower; men under fire now fall back too (ruled 2026-10-16), and still only 0.12–0.16 a fight are driven out, because a house has one stairwell and a top-down team holds it first — left so by the author ("realistic for a house"); next is the coupling to the outside map (urban-design.md step 3b), after his go; and about 1% of defended fights still end in a standoff (a fault to find); the force-quality matrix and AI commanders wait on the author's go.**

**Current as of 2026-10-12: the attack bands are met, by doctrine rather than by tuning.** The day took the out-of-band attack (3:1 56%, 2:1 40%) through three reviews, each ruled by the author and built as a decision: **91** a burst of small arms suppresses by its volume and the target's cover (CDEC's SASE II/SUPEX); **92** a shell's suppression is a chance, as FM 7-90 states its radii, not an amount; **93** mortars by doctrine — the 60 and 120 mm beside the 81 mm, two-tube sections, the tel battles re-based (attacker 2 × 60 mm and the battalion's 4 × 81 mm; defender 2 × 60 mm) and fire plans that hold rounds back for a priority target and an FPF. Standard measurement now: **3:1 50%, 2:1 25%**, both in band; explosives 23–25%, which **decision 94** makes a battalion-and-above figure, reported but not a company target. The evidence is in `docs/small-arms-suppression.md`, `docs/indirect-suppression.md` and `docs/mortar-allotment.md`; the tables in balance.md's three 2026-10-12 entries.

**The stale tables, re-run** (balance.md, *The stale tables on the new baseline*): reference plans 3:1 median **45%** (in band), 2:1 median **13%** (under — their attacker fires through the typed question, which cannot hold a reserve, so it is the old attacker policy on the new allotment); hasty one-scout **50% / 25%** (3:1 over history's 15–35); the raid **3%**, 93% out of time — its 26% came from the old defender shelling the raid among its own houses, and it now waits on backlog 23. Still stale: the force-quality matrix and the AI commanders.

Older entries, 2026-10-06 and back, are in
[handoff-archive.md](handoff-archive.md), *Where the header used to
run*.**

## 2026-10-11 to 12 — the attack out of band, and three reviews by doctrine

Moved from the handoff on 2026-10-12, after decision 94, verbatim.

### The header as it ran

**Current as of 2026-10-11: the stale tables are re-run, and the attack is now too strong.** With the line-of-sight targeting fix in, the standard measurement gives **3:1 at 56%** (band 40–55), **2:1 at 40%** (band 20–35), and **explosives at 46%** of losses against a 60–80% band — the author's own 75%-of-casualties principle. The reference plan *A calibrated* re-run at 200 seeds gives **61%**, so the earlier 57% was not noise. Three bands are out, all the same way: **the rules need tuning down for the attacker**, which is the opposite of what every entry before this was reaching for (balance.md, *The stale tables re-run*).

Two tables barely moved and are **not** invalidated: `yokneamUrban` went 18% → 14% with a 97% explosives share, and the raid is **26%**, unchanged to the point. Both are fought at close range among houses, where the targeting fix buys an attacker little — so decisions 75–78 and 87 stand. History's hasty attack is **22% at 3:1**, still inside history's 15–35%, but now about forty points under the calibrated plan where history has the gap at 20–35.

Before that, the balance had just come *into* its targets on the reference plans (3:1 median 41.5%, 2:1 29%); the 200-seed re-runs above supersede that reading. What moved everything was a bug, not a rule: **`pickTarget` never checked line of sight**, so a force aimed at the nearest enemy its *side* knew of whether or not *it* could see it, the engine refused the shot, and the drill discarded the refusal — zero of fourteen forces firing, turn after turn. **Every pessimistic conclusion of 2026-10-09 to 11 was measuring that bug**; they are withdrawn.

**The doctrine work, in one paragraph.** The manuals arrived (`docs/Doctrine`, 426 publications; `tools/doctrine.py`) and `docs/doctrine-gap.md` is the gap list that drove everything after. Rung A: eight gaps, each a switch on `SquadDrill`/`CompanyPlan` citing its numbered battle-drill step, all off unless asked for, `DOCTRINAL_DRILL` turning them on. Decision 89: **a commander makes fire teams out of his own men** (`Game.detachTeam`), which is what made Battle Drill 2A playable and is the one doctrinal element that clearly pays — and which a **player can now do too** (`חלק לחוליות`). Decision 90: the **dismounted medium machine gun** at ATP 3-21.8's published 800 m, with every platoon given a weapons squad and **every scenario re-based** on it; the named ratios survive exactly because both sides gained them at the doctrinal rate. Suppression was measured and it pays (`npm run suppression-pays`): pinning cuts a defender's fire to a quarter, two squads impose it, and at 3:1 the attacker pins the defence while staying unsuppressed itself.

**Stale, and needing a re-run on the corrected baseline**: the urban test bed, the force-quality matrix, the AI commanders, the raid, and the one-scout hasty attack whose 29% was checked against history's 15–35%. All predate the targeting fix. Before that, 2026-10-09:Before that, 2026-10-09: the doctrine manuals have arrived, and **backlog 21 is unblocked.** `docs/Doctrine` holds 426 US Army publications and 77,597 pages, parsed and chunked, searched with `tools/doctrine.py` — text search in about a second, or `--semantic` with the author's `VOYAGE_API_KEY` in `.env` (AGENTS.md, *The doctrine corpus is the authority on drills*, has the traps; provenance in sources.md; the brief, with the drill-by-drill table, in doctrine-handoff.md). Three things the reading settled. **The battle drills are in TC 3-21.76 (Ranger Handbook, 2025) chapter 8, pp. 169–203** — all six ATP 3-21.8 names and four more, in the official task-step format; ATP 3-21.8's own Appendix E merely names them and points at the Army Training Network. An **asterisk in those steps marks a leader performance step**, which is the game's layer split already drawn for us: asterisked is a decision (the commander's, or the player's), unasterisked is the drill executing. And **ATP 3-21.8 (2024) para 3-102** settles the base of fire — the platoon leader designates a general location, the element leader selects the exact one, so the general location is a `CompanyOrders` field and the exact position is the drill's. On the search itself: `--semantic` works but ranks loosely, for a structural reason recorded under *Do not re-derive* — use it to learn what doctrine calls a thing, then quote a literal hit. The chunk index and its vector cache are gitignored (530 MB and 436 MB); the manifest and documents.csv beside them are tracked, so the repo still records which corpus a finding came from. Before that, 2026-10-07: the computer plays the attacker (README decision 88): the picker's third choice, *מול המחשב (אתה המגן)* (`?vs=attacker`) — the player holds and the scripted company comes on against him, briefed on a position spoilt by an observer's error as the harness's attacker is. It is given a competent plan, not the harness's bare defaults: those fire on the plan from turn 1 with nobody looking, walk into their own danger-close rounds and break without the defender firing a shot (driven: the attack broke on turn 16 against a player who gave no order; measured at 0% wins). With two scouts on vantage points, the guns held for a mark sure to 40 m and smoke on the crossing, it is the harness's 10% attacker; driven in the browser it took the position on turn 29, and a battle saved mid-attack and reloaded went on to the same turn-29 result. The attacker's fire plan, its fire calls and the pre-battle estimate now live with the defender's in `app/computerSide.ts` and `app/planning.ts`, imported back by `sim/`; both standard measurements are byte-identical across the move.


### The blocking section, and the day's notes under it

### The one that blocks work (2026-10-11)

**Three balance numbers are out of band, all on the attacker's side, and
the next step is a ruling rather than code.**

| | Measured | Target | Source of the target |
|---|---|---|---|
| 2:1 attack | **40%** | 20–35% | decision 68 |
| Explosives' share of losses | **46%** | 60–80% | the author's 75%-of-casualties principle |
| Hasty vs deliberate gap | **~40 points** | 20–35 | validation.md, history |
| *(3:1 attack)* | *56%* | *40–55%* | *on the edge at ±7* |

The likeliest single cause is that **direct fire is now too effective at
the ranges a 3:1 attack brings to bear** — the targeting fix made every
force shoot at what it can see, and the firefight now goes the attacker's
way. Two levers would move all three together:

1. **The small-arms table's *application*** — never its figures, which are
   transcribed (decision 7's rule: change how a value is applied, in
   `engine/combat/`, not the value).
2. **The suppression a burst delivers**, which is `SUPPRESSION.directFire
   = 10` flat, "hit or not", with only the 5-a-hit part reduced by cover —
   so **a man in a hole is suppressed almost as easily as one in the
   open** (balance.md, *Does suppression pay?*, part 3). That is the one
   figure in the chain that is plainly unrealistic, and it is ours.

**2026-10-12, last: decision 93 is in — mortars by doctrine.** 3:1 **50%**
and 2:1 **25%**, both in band; explosives **23–25%**, far below 60–80;
urban **56%** (was 16%; the fire plans moved it, not the allotment). The
company battles have no artillery at all, the likeliest reason explosives
are so far off — for the author: does a main-effort company get the
brigade's guns? And do decisions 75–78 want re-reading on the new urban
figure? (balance.md, *Mortars by doctrine*). A browser battle saved
before 93 resumes on the new fire plan.

**2026-10-12, after 92: the mortar allotment review is with him**
([mortar-allotment.md](mortar-allotment.md)). Doctrine: a rifle company owns
two 60 mm, the battalion's 81/120 mm come by priority of fires, a section is
two tubes, three to five targets, one priority target, one FPF, rounds set
aside. The game gives each side a three-tube 81 mm section and 288 bombs,
spent on any sighting. Proposed: the 60 and 120 mm, two-tube sections,
ammunition in rounds, and doctrinal fire plans for both scripted sides.
Ruled and built as decision 93 (below). The "seldom … five rounds for
each mortar" quote, first reported as not in FM 7-90, *is* in it (App. B,
p. B-9, worded "should seldom consist of any less than five rounds"); it
stays, exactly quoted.

**2026-10-12, end: decision 92 is in, and the 3:1 is in band.** A shell's
suppression is a chance (FM 7-90's radii read as probabilities, combined
per mission-turn, half of what is left added). 3:1 54% → **45%** (band
40–55), 2:1 **36%** unmoved (band 20–35), explosives 49% (band 60–80).
The defence is still pinned 53% of its contact turns by shells, because
twelve missions keep them falling most turns — the attacker's *volume*
of fire, not a rule. Next for the author: the 2:1 and the explosives
share, and whether the scenarios' twelve missions a side are right.

**2026-10-12, latest: the indirect-fire review is done and a proposal is
with him** ([indirect-suppression.md](indirect-suppression.md)). FM 7-90's
radii are *probabilities* of suppression and the game adds them as
amounts, so one mission saturates a force at 100. Proposed: combine a
turn's rounds as 1 − Π(1 − p), add half of what is left; halving, radii
and the roof unchanged. Waiting on his ruling.

**2026-10-12, later: decision 91 is in, and it is not the lever.** The
author ruled yes to the proposal, the hit side left alone, and the halving
kept. Measured (balance.md, *Suppression by volume*): 3:1 56% → 54%, 2:1
40% → 36%, explosives unmoved — all noise. Instrumented, the defence is
pinned in 60% of its contact turns and **two-thirds of that is the
attacker's shells alone**; small arms alone pin it 1–3% of the time. The
next lever is indirect fire's suppression (B-36: it lessens as fire
continues) — **a ruling for the author before any code**.

**2026-10-12: the review is done and a proposal is with him.**
[small-arms-suppression.md](small-arms-suppression.md) has doctrine, the
CDEC suppression experiments and a survey of other games: volume drives
suppression and cover cuts it, more against rifles than machine guns.
The proposal replaces the flat 10 with one scaled by the men firing, the
weapon and the target's cover — lever 2 — and leaves the hit side alone.

Nothing should be tuned before the author rules: these are *his*
definition of balance, and three of them are now out on the side nobody
was expecting.

**Two smaller ones, both cheap to answer:**

- **Running the AI commanders costs real API spend.** They are no longer
  blocked (`tools/env.ts` lets the Node tools read `.env`, and all three
  keys are set), but starting them is his call.
- **The force-quality matrix** (decision 83) has been waiting on his view
  of its spread since 2026-10-05. It is deliberately *not* re-run: 18
  cells at 400 battles each, and reading them against a baseline that is
  itself out of band would mean measuring it twice. The tuning ruling
  comes first.


### What I would have picked up next


**Tune the attacker down — and get the author's ruling first.** Three
bands are out the same way (2:1 at 40% against 20–35, explosives at 46%
against 60–80, the hasty-to-deliberate gap at about forty points against
history's 20–35). The most likely single cause is that **direct fire is
now too effective at the ranges a 3:1 attack brings to bear**, and the two
levers that would move all three together are the small-arms table's
*application* (never its figures — decision 7's rule) and the suppression
a burst delivers, which parts 3 and 4 of *Does suppression pay?* already
measured as nearly cover-blind: a flat 10 a burst, hit or not, so a man in
a hole is suppressed almost as easily as one in the open.

Do not start tuning before the author rules. The numbers are his
definition of balance and three of them are now out on the other side.

**Re-run the AI commanders** (Jev 15%/5%, Haiku 5%/5%). They were blocked
by plumbing rather than keys — all three keys are in `.env` and no Node
tool loaded it; `tools/env.ts` fixes that now. **It costs real API
spend**, so it is the author's call to start, not a thing to kick off
unasked.

**Still not re-run**: the force-quality matrix (decision 83). It is 18
cells at 400 battles each and the author has been waiting on its spread
since 2026-10-05 — but its numbers would now be read against a baseline
that is itself out of band, so the tuning ruling above comes first or the
matrix will be measured twice.


## Where the header used to run (to 2026-10-06)

The handoff's opening paragraph grew into a chain of fifteen "before that"
clauses, which is history rather than current state. The chain as it stood
on 2026-10-09, newest first, moved here whole:

Before that, 2026-10-06: the raid diagnosed (balance.md, *The raid, diagnosed*): a command-group NaN fixed; half the raids end with no shot because a force deep in a house can neither see out nor be seen — urban combat as a whole is backlog 23, for a later session. Quality beyond small arms built (README decision 87): the quality gap on rifle grenades, the breakpoint by force type; the raid wins 26% (from 10%), the standard measurement unchanged (sixty-third round). Before that: readiness built (README decision 86): three levels a force, set by the scenario, raised by what it sees; unaware forces are caught unready from any side, alert ones from outside their arc, stood-to ones never; recovery from surprise halves with each step of experience; an unaware force spots at half, one stood to a little better. Standard measurement unchanged within noise; the scripted raid does worse against an unaware militia, which stays hidden (balance.md, sixty-second round). Before that, the same day: directional cover built (README decision 85): a position has a front, cover counts by direction, fire from outside the watched arc catches a force unready; the standard measurement does not move, and the scripted flank plans do not either, because about nine in ten of their shots still come from the defenders' front (balance.md, sixty-first round). Before that, 2026-10-05: a designed scenario for force quality, `yokneamRaid` — an elite raid inserted into the town against an irregular militia nearly twice its size, no support weapons; the harness's scripted attack cannot judge it (it stalls in the town), so it waits for the author's play (balance.md, sixtieth round); and save and resume — a battle in progress is kept in the browser after every change and resumed from the picker or by a reload, mid-turn included, replaying exactly (`src/app/session.ts`; pinned in `computerSide.test.ts`, driven in the browser both ways). Before that, the same day: single-player, first cut — the picker's *מול המחשב* plays the attack against the computer, which defends as the harness's defender does (`src/app/computerSide.ts`, shared with `scenarioBattle.ts`; the harness's standard measurement byte-identical after the move); driven in the browser to a RED win at the 2:1 on turn 6. Before that, 2026-10-04: the quality gap built (README decision 84): small arms and the assault, ×1 between equals, ×3 at the widest, on the normal curve turned over; elite against irregular wins 85% with mortars, 100% without, and the other way 4% and 0% (balance.md, fifty-ninth round). Before that: the force-quality matrix built (README decision 83), mapped onto `motivation` / `experience` as the author asked. ⚠️ The mapping is ours. Measured on the tel at 3:1, 400 battles a cell: attacker cells 32–53%, defender cells 14.5–65.5% for the attacker, every row and column ordered, and the baseline unchanged at 40% (balance.md, fifty-eighth round). Before that, 2026-10-03: the traits built (README decision 82: decisions 69, 71, 72; a force rushes at its slowest man's pace, walking is the gait's own, by the author's ruling on the measurement). Standard measurement: tel 3:1 41%, 2:1 33%, urban 18%; the eight reference plans' 3:1 median about 30% with the traits or without (200 battles a plan; under its 40–55%; the fall came with decisions 75–81), and the plan that "beat the deliberate one" turned out to be fire and movement with full reconnaissance, renamed by the author; history's hasty attack (one scout) wins 29% at 3:1, inside history's 15–35% (balance.md, fifty-fourth to fifty-seventh rounds). Before that: PR #16 merged; the author's rulings on the open questions (README decision 81: explosives 60–80%, 2:1 accepted, direct HE bombards, house types and a force-quality matrix to come, traits go-ahead after merge). Before that: the urban test bed (`yokneamUrban`), the figures checked against the sources (decision 79) and ARES's indirect-fire figures (decision 80). Then: tel 3:1 41%, 2:1 36% (accepted), explosives' share 64% (inside 60–80%), urban 18%. Before that: direct-fire HE on the shell's rules (README decision 75); buildings that take damage, critical hits through windows, slits and roofs, and armour by weapon, class and facing (76–78). Before that, 2026-10-02: the author's rulings on every open question (below, *Rulings of 2026-10-02*; README decisions 69–70); the doctrine engine is public, commercial-edition work and waits for the author's manuals. Before that, 2026-10-01: PR #12 merged (balance rounds 34–47, rules decisions 67–68); the balance is judged by closeness to real-life outcomes on a set of reasonable plans, and meets the small-unit targets; the AI commanders compared; the doctrine engine (backlog 21) is next ([doctrine-handoff.md](doctrine-handoff.md)). Before that: decisions 60–66 (2026-09-30), 51–59 (PR #10), 40–50 (PR #9), 36–39 (2026-09-23); the business plan (2026-09-24): [business-plan.md](business-plan.md).


## 2026-10-02 — the author's rulings, and what other games use traits for

PR #14. The author answered every open question with the reasons below. The rulings
themselves are in the README (decisions 69–74) and in handoff.md's
*Rulings of 2026-10-02*. What led to 71–74 was a survey of what other
tactical and role-playing games use a soldier's traits for, read with the
cost at scale in mind.

**The survey** (2026-10-02):

| Use | Games | Outcome |
|---|---|---|
| Accuracy | XCOM (Aim, +1% a point), Jagged Alliance 2 (marksmanship, dexterity), Combat Mission and Close Combat (experience) | Intelligence (69) |
| Spotting | Combat Mission, Close Combat (experience spots sooner), Fallout and Phoenix Point (Perception) | Wisdom (69) |
| Movement | XCOM (Mobility), Phoenix Point (Speed), Fallout and Jagged Alliance 2 (agility gives action points) | Agility, strength under load (69) |
| Morale and panic | XCOM (Will), Battle Brothers (Resolve), Combat Mission | Already decision 19 |
| A hit that wounds instead of kills | XCOM (Will: critically wounded rather than killed) | Luck (69) |
| Fatigue | Battle Brothers (every action costs fatigue, recovered each turn), Close Combat (tired men shoot worse, obey less), Combat Mission (fitness: how fast men tire and recover) | Strength (71) |
| Who acts first | Battle Brothers (Initiative), Jagged Alliance 2 (interrupts), Fallout (Sequence) | Agility (72) |
| Load and throwing | Phoenix Point (Strength: weight, throw range), Jagged Alliance 2 | Load, through the MOS's kit (73); throw range not chosen |
| Learning | Jagged Alliance 2 (wisdom sets how fast skills grow), Close Combat | Wisdom (74) |
| Skills apart from traits | Jagged Alliance 2 (medical, explosives, mechanical), XCOM (hacking) | Widened by the author to an MOS for every soldier, with kit and a skill level (73) |
| Named quirks | Battle Brothers (Fearless, Iron Lungs, Eagle Eyes, Night Blind) | Yes (74) |
| Relationships | Jagged Alliance 2, Battle Brothers | Within a squad only, for cost (74) |

**The cost, measured the same day:** ten company battles headless in 1.5 s.
The step that grows fastest is the line of sight between forces, which
samples the ground and grows with the square of the forces. Combat Mission
gives every soldier his own view ("relative spotting"). Copying it would
multiply sight lines by the squad's size, about 50 to 100 times at battalion. So the
rulings keep sight lines between forces, read traits as modifiers, and roll
no new die per man where the force rolls once. `src/engine/scaling.test.ts`
now holds the first of these.

**The other rulings:**
- **Wait for doctrine:** the hasty attack's 45%, fire on the move, reserves
  and victory conditions. The answers should come from doctrine, not from us.
- **Rewrite the OPORD from doctrine:** it is ours.
- **Fire support per scenario:** the specs already set it.
- **Doctrine engine public:** the author corrected the 2026-10-01 note that it
  was local, private work. The commercial edition is built on open-source
  manuals, and the work waits only for the author's collection.

Sources: [XCOM 2 soldier](https://xcom.fandom.com/wiki/Soldier_(XCOM_2)),
[XCOM 2 stats](https://xcom2.wiki.fextralife.com/Stats),
[Phoenix Point stats](https://phoenixpoint.wiki.fextralife.com/Stats),
[Combat Mission: experience, motivation and leadership](https://community.battlefront.com/topic/137563-experience-motivation-and-leadership-kg-peiper/),
[soft factors, morale and fatigue](https://www.thefewgoodmen.com/thefgmforum/goto/post?id=239477),
[why CMx2 infantry combat is different](https://community.battlefront.com/topic/93490-why-infantry-combat-in-cmx2-is-so-different/),
[Close Combat (series)](https://en.wikipedia.org/wiki/Close_Combat_(series)),
[Close Combat manual](https://manualmachine.com/microsoft/closecombat/660292-user-manual/),
[Jagged Alliance 2](https://en.wikipedia.org/wiki/Jagged_Alliance_2),
[JA2 official secrets](https://www.fadden.com/gaming/ja2/ja2-official-secrets.txt),
[Battle Brothers dev blog #111](https://www.gamebanshee.com/k4hc8),
[Battle Brothers tips](https://battlebrothers.fandom.com/wiki/Loading_Screen_Tips),
[Fallout SPECIAL](https://geck.uesp.net/wiki/SPECIAL).

---

## 2026-09-30 to 2026-10-01 — Jev and Claude as commander, then the balance by reference plans

Moved here from handoff.md at the end of 2026-10-01 (PR #12 merged). The
rounds are balance.md's thirty-fourth to forty-seventh; the decisions are the
README's 67 and 68. In one line: the AI comparison showed that every
commander but the scripted one lost, which led back to the balance itself —
judged now by real-life outcomes on reasonable plans — and through it to
drill fixes (bounding, covered routes, closing together, the assault
position, the flank), the breakpoint back at 30%, small-unit targets, and the
roadmap's doctrine engine (backlog 21) and three-part AI commander (22).

### Start here, as it stood at the end of 2026-10-01 (round by round)

**Everything is merged to `main`** (PR #12, 2026-10-01: balance rounds
34–47, rules decisions 67–68). The reference plans meet the author's
small-unit targets on the tel (balance.md, *Forty-fifth round*).

**Jev and three Claude models have played** (2026-09-30 and 2026-10-01): `TYPESAFE_API_KEY` is set
and `api.typesafe.ai` allowed in the cloud environment. Read balance.md,
*Thirty-fourth round* (Jev) and the *thirty-fifth* and *thirty-sixth* (Claude) before anything
else about them. In short:

- **Working with Jev**: it is steady, judges rather than plans, and leans to
  an option whose words the state repeats. The question set now frames each
  question with the commander's role and mission (`MISSION`, naming no
  option — tested), words each option by what it does to the attack, and
  tells it what the company has been ordered. Change a question's wording
  only after `npm run jev-probe` shows what it does on Jev's own recorded
  questions, and bump `QUESTION_SET_VERSION` (now `2026-09-30.3`).
- **Balance with Jev**: 3:1 **10%**, 2:1 **15%** (20 seeds each) against the
  scripted commander's 65% and 25% on the same seeds. The questions are not
  the gap — `jev-sim --rule` answers them as the scripted commander decides
  and wins 63% and 34% over 100 seeds; given Jev's four plan choices, 23% and
  14% — Jev's choices are: it bounds by platoon and holds short
  under its fires, textbook both, and each costs the attack about as much as
  a platoon never committed. **Waiting on the author**: should they (drill
  mechanics, ours), and are the targets meant to hold for Jev too?
- **Claude in Jev's place** (balance.md, *Thirty-fifth round*):
  `jev-sim --claude <model>` (`src/sim/claude.ts`) answers the same questions
  through the Anthropic API. **The key goes in as `JEV_ANTHROPIC_API_KEY`**
  (the cloud session keeps `ANTHROPIC_API_KEY` for Claude Code itself).
  20 seeds a scenario from 1000, 3:1 / 2:1: `claude-haiku-4-5` **20% / 0%**,
  `claude-sonnet-5-5` **5% / 0%**, `claude-opus-5-5` **5% / 5%**, beside Jev
  10% / 15% and the rule 63% / 34%. A model that reasons does not beat one
  that judges, and the small one does best, because it waits for the enemy
  to be found. Sonnet and Opus go in at turn 5, the enemy not found, in
  every battle ("waiting wastes time" against the deadline), and hoard their
  mortars for an approach they never reach. All three send one scout and
  bound by platoon; Haiku and Opus hold short (Opus then won't lift the
  fires until the company has massed).
- **An order, a plan and a memory** (balance.md, *Thirty-sixth round*):
  `--order` gives the OPORD from battalion (`src/sim/opord.ts`, ours: the
  author's to check), `--plan` a plan the model writes before the first
  question, `--memory` its decisions so far. **No commander wins more**
  (0–15% everywhere). Told how long closing under fire takes, Opus and Sonnet
  stop bounding and Jev stops holding short, so those two textbook costs
  were not what held the wins down. The costly choice is going in blind:
  `--rule blind` (the rule sent in at turn 5) wins **18% / 4%** against 63% /
  34%. The order's time line pushes every commander to go sooner, and the
  plans they write (move up under cover to an assault position, find and
  shell the enemy, then go) **cannot be played**: "send the company in"
  commits it to the attack, and there is no step to move up and hold.
- **Back to the balance** (balance.md, *Thirty-seventh round*, 2026-10-01).
  The author's guideline: results are judged by **closeness to real-life
  outcomes**, and balance means **reasonable plans**, not the calibrated one,
  land in the targets, with tactics worth about the 20 points the sources
  show. A set of reference plans (A calibrated, B deliberate, C hasty,
  D flank, E fire-heavy, each with and without moving up to an assault
  position, and two controls) is measured by `--rule`, 100 seeds, no tokens.
  Found: the defender's mortar plan is not the cause; **bounding was a drill
  artefact** (two layers of it and from the first sighting: 8 m a minute
  against the sources' 15–30), fixed in the drill — deliberate attack 29% →
  50% at 3:1; **holding short costs about 6 points, not 50** (round 34's
  10% does not reproduce; corrected there). Fire on the move
  (`GameOptions.fireOnTheMove`) is offered, off, and not recommended. The
  median reasonable plan is 47% (3:1) and 33% (2:1); the floor fails on
  three plans, each for a harness reason: the **assault position** is chosen
  against the plan's estimate before the enemy is found (seen in 18 of 20,
  men lost at 254 m), the **flank** goes by the scouts' observation point
  (a detour), and the **hasty** attack's gap (19%) is untraced.
- **The assault position and the flank** (balance.md, *Thirty-eighth
  round*): moving up now chooses ground against what the scouts found (A +
  move up 10% → 37% at 3:1), and a flank option goes in on the enemy's side
  (flank plan 11% → 42%). The reasonable plans' median is **45% (3:1)** and
  **30% (2:1)**; the spread is about 30 points, the hasty attack (19%) aside.
- **The hasty attack and what attacks cost** (balance.md, *Thirty-ninth
  round*; validation.md, *Loss exchange in attacks*): the hasty attack is two
  ordinary costs (one scout finds the enemy 7 turns later, −33; no fire
  before going in, −20). Against the sources, a **won** attack costs what
  history says (attacker 8–14%, defender ~50%, mostly prisoners and the
  fled); a **failed** one goes on too long (attacker 35–41% lost, sources
  10–25%), because the attacker's breakpoint is 40% (decision 66).
- **The breakpoint at 30%** (balance.md, *Fortieth round*): losses in failed
  attacks come into the sources' range (attacker killed and wounded 16–22%,
  against 19–28% at 40%; round 39's "twice" was a counting error, corrected);
  the reasonable plans' median falls to **40% (3:1)** and **21.5% (2:1)**.
- **Decisions 67 and 68** (author, 2026-10-01): the attacker's breakpoint
  is 30% again, and the win targets are set for small-unit attacks (3:1
  40–55%, 2:1 20–35%). **The reference plans meet them** (balance.md,
  *Forty-third round*): median 40% (3:1) and 21.5% (2:1), at the bottom of
  each band; losses in the sources' range; the hasty attack (three scouts,
  no fire first — no one sends a lone scout, author) wins 30%, inside
  history's 15–35%. Tried and withdrawn: fire on the move, an overwatch and
  binoculars for command groups (thirty-seventh and forty-second rounds).
- **The scout question** (balance.md, *Forty-fourth round*): reworded with
  what scouts do (question set `2026-10-01.3`); Jev now sends three, Haiku
  two. **Two scouts win 18% at 3:1** (three 59%, one 24%): traced to the
  western platoon's approach, where the attack is lost piecemeal — the third
  scout wins by keeping a squad off it. The drill sends squads straight at
  the enemy by no covered route. **Done** (balance.md, *Forty-fifth round*): the
  drill now steps by covered ground and brings platoons in together; scouts
  count in order (one 28%, two 35%, three 57%); the reference plans' median
  42% (3:1) and 24% (2:1), inside the targets. The hasty attack rose to 45%
  (history 15–35%), the flank fell to 25%: open with the author. The AI
  comparison on these rules (forty-sixth round): Jev 15% / 5%, Haiku 5% /
  5% — mostly their plans (the hasty attack with bounding; the flank and
  moving up), and Haiku moves up before the enemy is found. Next: playing it
  in the browser.

**Where the game stands** (README, *Rules decisions*; balance.md,
twenty-second to thirty-third rounds; validation.md):

- **60** a defending platoon holds a squad in reserve and counterattacks a
  lost position at once, by drill (`SquadDrill.counterattack`,
  `"reserve": true` in a spec). **61** a metre climbed costs 5 m of a bound.
  **62** full cover against a shell by the sources (hole 0.03/0.13, roof
  0.02/0.005). **63** suppression: reach 30–75 m from a burst, pinned means
  heads down, roofs halve it, danger close is the caller's risk, a pinned
  defender assaulted tests its nerve (surrender or rout on a roll). **64**
  nerve lost to fire by cover (open ×1 since 66, partial ×1, hole ×0.3, roof
  ×0.15). **65** a pinned force fires to 400 m at half its chance beyond
  100 m. **66** nerve in the open ×1 (and division-level targets, 55–70% and
  30–45%). **67** an attacker's breakpoint at 30% again. **68** the targets
  for small-unit attacks — 3:1 on a prepared position **40–55%** (70–75%
  with surprise or strong suppression), 2:1 **20–35%** — judged on
  reasonable plans and on losses.
- **75% of losses by explosives is for real ground** (author): the tel meets
  it (73–77%); the flat harness gives about 51% and is not held to it.
- **Harness policies (ours, not rules):** the scripted defender registers its
  mortar targets on the dead ground in front of it; a defending command post
  stays put (it used to walk into the shelling and lose the side its fire
  control); the scripted company sends three scouts; smoke and plan fires
  for the scripted attacker exist as options and are off (they hurt).
- **Both harnesses play the game's rules by default** (decisions 51–55 on, a
  scout from each attacking platoon); `--classic` gives the old harness.
- **The standard measurement:**
  `npm run scenario-sim -- --recon 3 --watch 1 --look 4 --wait-for-contact --aim 40 --scout-from vantage --wait-in dead-ground --n 200 --target-first squads`
  — since decision 67 (the attacker's breakpoint at 30%): 3:1 **49%**, 2:1
  **27%** (58% and 38% at 40%), explosives 72–75%, the reserve
  counterattacking in about one battle in seven.

**Open, in rough order:**

1. **The balance by reference plans** (above), then **Jev** with Haiku beside it.
2. **Play the new rules in the browser as a player.** Suppression, heads
   down, danger close, the nerve test under assault and the counterattack
   have only been played by scripts. The live game plays no drill for a
   player's side, so a reserve there is the player's to commit.
3. **Flat-ground misses** (balance.md, *Thirty-third round*): platoon 3:1
   94% and company 2:1 1–10% on flat open ground; the tel meets both
   targets. Probably ground, not rules — a flat harness with some dead
   ground would say.
4. **Reserves for the other layouts** — the platoon battle, the company
   battle's platoon B, Yokneam: which squad each holds back is the author's.
5. **Fire support by odds** — asked on 2026-09-28, never answered: should an
   attacker at 3:1 bring more fire? (Doubling the scripted attacker's
   missions did not help on the tel: balance.md, *Twenty-ninth round*.)
6. **Direct-fire HE** (tanks, RPGs, rifle grenades, ATGMs) — the author's
   old agenda item 4; decisions 29–31 and 62 cover indirect fire only.
7. **Overhead cover for the higher echelons** and **ammunition**
   (backlog 12) — for when battalion battles come.

How today went, step by step, and everything superseded is in
[handoff-archive.md](handoff-archive.md), *2026-09-28 to 2026-09-30*.


### Next session: what is left of the author's agenda (2026-09-23)

The author set four items and said to take them in order. The first two
were done in the second session of 2026-09-23:

1. ✅ **The artillery balance.** He answered all five questions (decisions
   36–38): rounds for effect **6 for artillery, 12 for a mortar**; **planned
   targets, observation posts and alternate positions are set in mission
   planning** by the player; binoculars and UAVs later (backlog 4); the live
   UI calls missions. All built and driven in the browser.
2. ✅ **A minimum echelon for fire support.** Tested (balance.md, *Eleventh
   round*) and ruled: **mortars at company and above, artillery at
   battalion and above** (decision 37).

**Start with item 3, first thing** (the author's words at the end of the
session).

3. **The game's business plan.** A conversation, not code. Come with what
   the repo already says about the product direction: the roadmap's Stage 4
   (mobile and desktop app on the same engine) and backlog 16–19
   (campaigns, mission builder over real ground, mission and victory
   conditions, weather).
4. **Direct-fire HE: tanks, RPGs, rifle grenades, ATGMs.** After the
   business plan, review it the way indirect fire was reviewed:
   - What the document's tables give: `resolveDirectExplosive` and the
     `EXPLOSIVES` entries with `delivery: "directFire"`.
   - What decisions 29–31 already changed: they apply to indirect fire only,
     so a tank round or an RPG still ignores cover, posture and roofs.
   - What the sources say.
   - The harness has no vehicles yet; that is the first thing to add.


### What I would pick up next, as it stood

**Ordered. The first three want a word from him before anything is built;
the fourth does not.** The author's own agenda for the next session comes
first: see *Next session* at the top.

0. **The author's agenda** (*Next session*): the business plan, then
   direct-fire HE. (The artillery balance and the minimum echelon are done.)
1. **Mission and victory conditions** (backlog 18) — **ask first, and ask
   about this one first.** It sits under the whole product direction: a
   campaign needs a result to carry (16), a mission builder needs "objective"
   to mean something (17), and the debrief would finally measure a plan
   against its mission instead of a body count. Today `sideDefeated` ends a
   battle only when a side is wiped out.
2. **The traits' other rules** — the author's next session. Wait for it.
3. **The AI commander** (backlog 15). **Its first slice is built** (2026-09-30):
   Jev answers the attacking company commander's typed questions in the
   headless runner (`src/sim/jev.ts`, `jev-sim --jev`); run it first (see
   *Start here*). The rest is Stage 3 work while the repo is mid-Stage 2, and
   it brings a hosted third-party dependency with it. Note the item covers two
   jobs: the opponent in single-player, and the **simulated subordinates under
   every player** once echelons scale past company (author, 2026-09-21), where
   a platoon commander under a human's order still has to decide how to carry
   it out. The second is the larger job and arrives with backlog 3. Read the
   item before touching any of it, particularly the part about `sideView`
   versus `game.units`: that mistake would pass every test in the suite.

**Morale is built** (rules decision 19, 2026-09-22), so that item is off this
list: the author gave the shape, compared it with Total War, Company of
Heroes, XCOM, Close Combat, Combat Mission, ASL, Steel Division, Battle
Brothers and Darkest Dungeon, and took every suggestion. Both scenarios play
with it on. It was driven in the demo to a break and a rally; nobody has yet
*played* an attack under it (see balance.md).

**The scenario picker is built**, so that item is off this list. It was built
twice: once on 2026-09-21 as a `בחר קרב` dialog in the header, and again on
2026-09-22 as the opening screen, by a session that started from `main` and
never saw the first branch. The merge kept the **opening screen and its
briefs** (the author's choice): a brief is a tasking both players read before
taking a side, so it names no forces and does not give away the ground's
lesson. From the first build it kept the catalogue tests (Hebrew labels,
forces inside the window, ground covering it); its dialog, keyboard close and
ground-lesson briefs went. Adding a battle is a spec, a run of the tool, and
one line in [`scenario.ts`](../src/app/scenario.ts).

**The roadmap now carries the product direction** (2026-09-21): the browser
build is the development shell, and **Stage 4** is the mobile and desktop app
on the same engine. Backlog **16–19** are the four things the author described
that the repo did not have — campaigns, a mission builder over real ground and
mission parameters, mission and victory conditions, and weather.

**The live log is filtered by side** (rules decision 17, 2026-09-16).
`LogEntry` carries `readers`, `pushLog` takes a required audience, and
`LogPanel` renders only what the side at the screen may read.


---

## 2026-09-28 to 2026-09-30 — the validation pass, unknown positions, and the day that fixed the balance

Moved here from handoff.md at the end of 2026-09-30, as it stood. Its
superseded "Waiting on the author" items were answered in rules decisions
51–66 (README).

### Start here: the validation pass (2026-09-28)

The author asked how valid the numbers are, and ruled (decisions 40–41):
**a turn is 60 s**, and **the tables follow the research**. Built:
`data/lethality.ts` derives each explosive's blast bands from its published
lethal area, the tank gun hits to 2 km, and `GameOptions.lethality` keeps the
document's tables a per-game option (a recording from before replays on them).
`npm run validate` measures the result. Everything is on
[validation.md](validation.md), with sources.

**Rates of fire and the 75% calibration** followed the same day (decisions
42–43). A weapon's rate is a range, drawn each turn: the lowest figure
(tank 1, mortar 3 a tube) is the likeliest, the highest published one the
outlier, and a crew tires over 10 turns of firing. To bring explosives to 75%
of losses, on the research figures small arms hit a third as often and a
mortar mission fires 24 bombs for effect. With a mortar section on call all
battle (`--fires calibrated --defender-fires calibrated`) the company attacks
come out at 82% and 77%, and the 2:1 attacker wins 63%.

**Then the breakpoints and grenadiers** (decision 44). On the research
figures a side gives up at 30% of its men down, broken or fled when
attacking, 60% when defending (`GameOptions.attackers`, set in every spec):
attackers now quit at a median 16–25% casualties, defenders at 42–50%, and
the calibrated 2:1 attack still wins 61%. The drill fires one 40 mm launcher
per four men inside 100 m; platoon battles are 22–36% explosives, company
battles with mortars 78–83%.

**Then a playtest** of all three battles through the UI (a scripted player
on both sides, the recordings read back as umpire) found two things, fixed
in decision 45: a single squad's rout ended an attack at 12% casualties,
because a routed force counted whole — on the research figures it now
counts its men down or broken — and a player's squads had no grenadiers;
they fire them now, by the drill's rule. The demo now goes to turn 7 and
ends at 33% really lost; the company battle with mortars called ends on
turn 8, 61% of its casualties by explosives.

**Then hand grenades** (decision 46): every man going in throws his, up to
the two he carries, each a blast of the M67's lethal area; a grenade wounds
its own side 1.5% of the time (decision 47), not the document's 5%. Platoon
battles are now 30–40% explosives; the calibrated company battles did not
move.

**Then a smarter attacker and a 3:1 scenario** (`telAzekaAssault`: a
company against a platoon, 12 missions a side; `telAzekaAssault2`, two
platoons, for 2:1). The scripted player (`tools/smart-attacker.mjs`) bounds
by halves behind a fire plan and lays smoke; with its position-reading bug
fixed it wins the 3:1 attack 7 of 8 and the 2:1 attack 3 of 8
(validation.md, *The design principles, measured*). `?seed=N` plays a
scenario on other dice.

**Then decision 48**: prepared positions start in full (overhead) cover,
and on the research figures a squad the attrition rule neutralised counts
by its casualties. The calibrated 3:1 attack wins 87%, 75% by explosives;
the 2:1 wins 2% (was 56%) — mostly the overhead cover. A sweep of mortar
missions × rounds found that more than about 8 missions a side are never
fired, and that rounds a mission matter more (validation.md).

**Then decisions 49–50**: a defender gives up at 50%, and on the research
figures digging takes minutes — partial cover after 30, full after 90 (FM
5-15, 1944), never overhead cover. A 2:1 company attack without mortars
wins 59% against a hasty defence and 8% against a prepared one.

**The author's design principles** (README, 2026-09-28), which every
balance change should be measured against: a prepared position gives the
defender its superiority and makes an attack need 3:1; a meeting engagement
has no defender's bonus, so numbers win (measured: 72–88% at ~2:1, 80–100% at
3:1); fortifying during battle belongs to the higher echelons, whose battles
last hours; the scenarios are test beds. Measured with the smart attacker:
3:1 on a prepared platoon wins 7 of 8, 2:1 wins 3 of 8 (2 draws).

**Then decisions 51–52 (2026-09-28/29)**, from the author's question
"in an attack neither side knows exactly where the other is — did you take
that into account?" Only in the engine: the harness and the smart attacker
planned fires on the defence's true centre. Now a sighting reports an
observer's estimate (`GameOptions.locationError`, on in every scenario), and
the test players plan on an estimate (`--planning-error`, `PLANNING_ERROR`).
The calibrated 3:1 company attack falls from 95% to 20%; the smart attacker
from 8 of 8 to 2 of 8. Reconnaissance (decision 52: `--recon 1` with
`--fires calibrated-wait`, `RECON=1`) brings the harness's 3:1 back to 59%
when the defender opens fire at 400 m — and does nothing against a defender
with fire discipline, because a still force is found only inside 20 m.
In the browser the smart attacker's scout did not pay (1 of 8 at 3:1, 2 of
8 without it): the reports did not make the mortars hurt the dug-in defence
more, and the scout's losses counted toward the breakpoint. Why the harness
and the browser differ is the next thing to trace.
balance.md, *Fourteenth* and *Fifteenth round*.

**Start the next session here** — open, in rough order:
0. **Where 2026-09-30 ended: the balance inside the author's targets.**
   The day ran: the reserve and counterattack (60), pace researched, climb
   8 → 5 (61), the sources' cover against shells (62), suppression in five
   parts (63, [suppression-design.md](suppression-design.md)), nerve by
   cover (64), a pinned force firing to 400 m at a penalty (65), the
   scripted defender's fire plan and a defending command post that stays
   put (harness), a smarter scripted attacker (smoke and plan fires,
   options, off: they did not help), and **decision 66**: the targets
   **55–70% at 3:1 and 30–45% at 2:1** against a prepared position (from
   research), nerve in the open ×1, an attacker's breakpoint at 40%. With
   the scripted company sending three scouts, **3:1 wins 58% and 2:1 38%**
   (balance.md, *Thirty-first round*, which also gives the standard
   `scenario-sim` command); the reserve counterattacks in about one battle
   in seven. The flat-ground harness was rerun on today's rules
   (balance.md, *Thirty-second round*): the company 3:1 with the full rules
   wins 58%, inside the target, but the harness's defaults have fallen
   behind the game (decisions 51–55 off, recon that does not scale with the
   echelon), so its squad and platoon cells no longer judge anything; its
   `TARGETS` carry decision 66's bands. Then the harness was brought up to
   the game (*Thirty-third round*): decisions 51–55 on by default, an eye's
   planning error, a scout from each attacking platoon (`--classic` for the
   old harness). Squad 3:1 69%, company 3:1 59% (69% with calibrated
   fire); the sweep meets 7–8 of 12. Still off target on flat ground:
   platoon 3:1 94%, company 2:1 1–10%. `npm run validate` now plays the
   game's rules too (validation.md, *The breakpoints and explosives' share,
   on the game's rules*): attackers give up at 16–28% casualties, defenders
   at 25–31%, battles take twice as long, and **explosives' share with
   calibrated fire is 51% on flat ground** where decision 43 set 75% — the
   author ruled that **75% is for real ground**, which the tel meets
   (73–77%). **Jev:** the author has a TypeSafe API key; the SDK is
   `@typesafe-ai/sdk` (0.6.0, reads `TYPESAFE_API_KEY`, talks to
   `api.typesafe.ai`), and this environment's network denied that host on
   2026-09-30. **The Jev decider is built** (`src/sim/jev.ts`, `npm run
   jev-sim -- --jev --seed 1000 --n 10`), tested against a stand-in; once the
   key is set as an environment variable and the host allowed, run it and
   measure Jev's company against the scripted one (3:1 58%, balance.md
   *Thirty-first round*).
   **Next, in rough order:**
   drive the new
   rules in the browser as a player (suppression, heads down, danger close
   and a counterattack have only been played by scripts); the layouts
   without a reserve (the platoon battle, the company battle's platoon B,
   Yokneam) are the author's to lay out.
0. **Where the day ended (2026-09-30): the defender's reserve.** Two
   rulings from the author. **Which target the company's guns take is a
   command decision** — Jev's, or the player's; there is to be no scripted
   rule for it. `jev-sim` already asks it. The scripted company in the
   headless runner still has to choose to measure balance; we proposed it
   plays a competent commander (squads first, 3:1 56–62%) with the other
   orders kept as the range a choice spans (23–62%) — not confirmed.
   Then, asked whether the defender ever counterattacked or used a reserve
   (it never had either): **"a squad in reserve; platoon counterattacks by
   drill"** — rules decision 60, built: `SquadDrill.counterattack`,
   `DrillTask.reserves`, `"reserve": true` in a spec, `Scenario.reserves`,
   RED-A-1 pulled back on the three Tel Azeka layouts that share platoon A,
   `--no-counterattack` on `scenario-sim`. What it found (balance.md,
   *Twenty-second round*):
   - **No attack on the tel ever closes.** Over 40 traced battles no
     attacker came within 148 m of a forward position; every one ended at
     a breakpoint after fire. So the counterattack never goes in, and the
     change in the tables (3:1 up 6–11 points) is the layout alone.
   - **Without mortars it goes in half the time and helps the attacker**
     (3:1 57% → 72%), because it goes as the platoon reaches its breakpoint.
   **Settled the same day:** it counterattacks **at once, before the
   attacker consolidates** — no strength or odds check, no waiting for
   fire — which is what was built.
   **Not done:** the reserve in the balance harness's flat-ground layouts;
   the platoon battle, the company battle's platoon B and Yokneam, whose
   layouts each teach a lesson and have no reserve — which squad each
   holds back is a layout question for the author. The first thing worth
   doing is item 2 below: a counterattack only matters in an attack that
   reaches the position — and the pace research found fire, not pace, is
   what stops it.
0. **Where the day ended (2026-09-29): the mortar thread, and what is open.**
   The day began with the author's question whether pre-planned fires
   account for neither side knowing where the other is. They did not: with
   fires planned from an estimate (decision 51) the calibrated 3:1 fell from
   95% to about 20%. Recon (decisions 52–54) brings the guns to a median 22 m
   off. On the tel, headless, the scripted 3:1 wins 41–59% by target order
   (squads first best, command first worst, 25%); 2:1 30–39%; on the truth
   68–76%. So 3:1 sits well under the author's 85% ceiling (decision
   rulings), and a company using platoon control (decision 59) does better
   than the script. **Open, in the order proposed to the author:**
   1. **Waiting on the author:** which target the company's guns take
      first. Squads first measures best; decision 55 found a dug-in
      defender's command group is low value.
   2. Mortar lethality against men dug in, checked against the research
      figures (the author asked whether the research has numbers; not done).
   3. Why the tel stays low with good aim: no spot on the attacker's side
      sees all three of RED's squads, so some fire goes on stale marks.
   4. Another agent round as Jev on the new questions (decisions 58–59 and
      the item 1 fixes), each agent in its own folder.
0. **Then (author: "do 1 and 2, keep marks on last seen, mark them with
   broken lines; mission will have time limit in briefing"):** decision 57
   (a mark stays where last seen, drawn with a dashed frame) and 58 (each
   mission's deadline, 45 turns on the tel, in the brief and the turn line;
   costs the scripted 3:1 about 5 points, balance.md *Twentieth round*),
   both driven in the browser. Item 1, the agents' bugs in the questions:
   a scout at its point seeing nothing is now asked about (with a decider
   it no longer walks on by itself), "on" there sends it toward the
   objective, the scout questions offer observation points on marks found
   away from the plan, jev-sim counts HE and smoke separately and exits 2
   with one line on an answer that is not an option, and the go question
   says what was found near the objective instead of "not found yet".
   Item 2 (decision 59): the commander tasks each platoon at "go"
   (assault, base of fire, reserve), can bound by platoon, hold the
   assault short until it lifts the fires, and is asked when a platoon
   takes casualties, with what it is under fire from. A fixed policy using
   it wins the 3:1 16 of 30 instead of 12 (balance.md, *Twenty-first
   round*). **Next: another agent round on the new questions, in separate
   folders.**
0. **Then (author: "can you spin up an agent that takes Jev's role", then
   "destroying the command group should have effect; do 1-3"):**
   `npm run jev-sim` puts the company commander's decisions as typed
   questions; two Claude agents played them (3:1: 3 of 4; 2:1: 0 of 4) and
   found a scout bug, fixed. Rules decision 55 (command succession), more
   information and control in the questions. The scripted commander now
   wins the tel's 3:1 59% firing on squads first (balance.md, *Nineteenth
   round*). A second agent run on the fixed questions is recorded there.
0. **Then (author: "do both"):** traced why the tel stays low, and moved the
   company choices out of `SquadDrill` into `app/company.ts`
   (`CompanyOrders`, `ScriptedCompany`). No spot in reach sees all three
   of RED's squads, so the commander now sends two scouts to two
   observation points. On the tel that gives 3:1 28–37% and 2:1 23–25%. The
   guns aim well (median 22 m) but half their missions go at command groups
   in the open. **Waiting on the author:** which target the company's guns
   take when several are found (balance.md, *Why the tel stays low*).
0. **Built 2026-09-29 (author: "go ahead with the headless runner and
   dead-ground finder"):** `npm run scenario-sim` plays the scenarios on
   their real ground headless with a scripted company commander; dead
   ground and a vantage point for it are in `src/app/deadGround.ts`. It
   agrees with the browser: on the tel, recon lifts 3:1 only from about 20%
   to 28% (balance.md, *Eighteenth round*); flat ground gave 82%. Tracing
   why is the next step. Moving the company choices out of `SquadDrill`
   (item a below) is still to do.
0. **Proposed to the author (2026-09-29):** only squad and platoon
   are scripted in the real game; company and up is Jev plus an LLM call.
   So: (a) move the company-level choices (recon, the look, fires waiting)
   out of `SquadDrill` into a company plan that a scripted commander plays
   in the harness and Jev will play in the game; (b) a dead-ground finder
   (where a force is out of sight of known and likely enemy observers),
   used by both; (c) a headless runner that plays the scripted commander on
   the scenarios' real ground, so balance is measured on a hill with
   observation posts, not only on flat ground. The browser stays for
   end-to-end checks.
0. **Decision 54 (2026-09-29), built and measured:** scouts carry
   binoculars and a longer look sharpens a report. With a 4-turn look the
   harness's 3:1 company attack on realistic intelligence wins 86–95%
   (balance.md, *Seventeenth round*). Browser results in validation.md.
   What is left for the author: whether 3:1 at 86–95% and 2:1 at 1–21% is
   the balance wanted, and the 600 m / 1,000 m / halving, all ours.
0. **Waiting on the author (decision 53, 2026-09-29):** a force in
   position now finds a still enemy out to 300 m (600 m from an OP), and the
   scouts can bound and observe, but it moves nothing: the defender sees
   the halted scout as easily and shells it. An experiment giving a halted
   scout an OP's 600 m (binoculars) takes the Western-drill 3:1 attack from
   1% to 42%. Should scouts carry binoculars (backlog 4), and should a
   longer look sharpen the report? balance.md, *Sixteenth round*.
0. **Waiting on the author (decisions 51–52):** what should let an attacker
   find a still, dug-in defender before the assault — a longer detection
   band for a force that stops and watches, binoculars (backlog 4), UAVs,
   or none (recon only by drawing fire)? And whether 3:1 should still win
   against a prepared platoon once intelligence is realistic.
1. **Fire support by odds.** Both sides of the test scenarios have the same
   mortar section, and the mortars decide the battle before the infantry
   closes (8–10 minutes; infantry advances 14–25 m a minute uphill under
   fire). So the odds act through what a side can lose, not through its
   fire. An attacker at 3:1 usually brings more fire than the defender:
   asked the author whether the real scenarios should; no answer yet.
2. **Infantry pace under fire — researched 2026-09-30, nothing changed**
   (validation.md, *Infantry pace under fire*). The sources put an advance
   under fire at 15–30 m a minute net (rush and drop); the tel's attack
   already nets about 20. Pace is not why it never closes: fire decides
   the battle 6–9 minutes after the company goes, where 350 m takes 15–20.
   **The climb cost is 5 m a metre since decision 61** (author, the same
   day; balance.md, *Twenty-third round*): the tel's 3:1 wins 67–77%,
   the 2:1 41–58% — the 2:1 now sits badly with the design principle
   that a prepared position needs 3:1. Still no attack closes. Left as
   it is: the drill's pace in contact on flat ground (about 50 m a minute
   when nobody is suppressed). **Next: how long a dug-in platoon holds under a
   mortar section**, against the sources — the morning's item 2.
3. **The plain drill against the smart attacker.** The harness's drill wins
   the 3:1 attack 95% and the 2:1 8%; the smart attacker 7/8 and 3/8. The
   drill is what balance numbers are measured with; how far it is from a
   good player is itself a finding.
4. **Overhead cover for the higher echelons** (decision 50 leaves it out: it
   takes hours). When battalion battles come (backlog 3), it needs a step on
   the digging clock (6–8 h for a two-soldier position, 2–4 more for
   overhead cover — secondary sources; FM 5-103's table is an image).
5. **Ammunition** (backlog 12): nothing runs out by the bomb; the mission
   allotment is the only limit, and past ~8 missions a side they go unfired.

Not yet played by a person on the new figures; the scripted players are the
only ones who have.


---

## 2026-09-22/23 — morale, the balance harness, and five rounds of rulings

Morale was built (decision 19, merged as PR #2). Then the author asked for
the rules to be measured: 100 battles each at squad, platoon and company.
Each round ruled on what the last one found. The figures are on
[balance.md](balance.md). What the live note said at each step:

**Fourth round, 2026-09-23: the squad drill.** The harness's squads now fight
by a `SquadDrill` ([`app/drill.ts`](../src/app/drill.ts)) — data, carried out
by one executor that sees only its side's view. That is the future default
for simulated subordinates (backlog 15), and the thing the TTP editor
(backlog 20, added by the author today) will edit. The Western drill meets
**11 of 12** balance targets, against the plain script's 9; the platoon gap
is closed. Open: the drill's numbers (all ours), the one remaining miss (a
winning platoon attacker loses 8%), and the assault reply's rate, which
measures as irrelevant under every drill.

**Third round, 2026-09-23.** ירי מקביל is the **coaxial gun** (decision 25):
infantry no longer fire that table, and vehicles now can. The **wound-severity
roll** is on trial (`woundSeverity`), and at a 4/4/2 split it is the first
change that moves the balance — 9 of 12 targets, squad fights all four. It
leaves the platoon fights lopsided. **Both since adopted**: 4/4/2 is decision 26, and the coaxial gun's one roll a
turn is confirmed in decision 25. Still open: what closes the platoon gap. He
asked whether to simulate every echelon above the squad as its soldiers
fighting; the scaling measurements are on balance.md, *How the engine scales*.

**Second round, 2026-09-23.** Rulings 2c and 3b are made (decisions 22 and
23), and so is a steadier prepared defender (24). Ruling 1 — the defender
returns fire in an assault — is ruled in principle, with the rate on trial.
Swept: the rate makes no difference, because the defender breaks before any
assault. The harness has now shown that the attack balance is a **square-law**
effect. A prepared defender needs roughly 4–9 times an attacker's per-man
effectiveness to meet the planning figures, and has about 1.5–2 times. Put to
him: the casualty model (a hit-severity roll), and what **ירי מקביל** means —
the engine reads it as a sustained machine gun, and the harness has never fired
a gun on that table. Both are on balance.md, *Second round*.

**Rulings 4 and 5 are made** (decisions 20 and 21, 2026-09-23). **Rulings
1–3 were put on trial** as switches in `engine/data/variants.ts` and swept
(`npm run balance -- --sweep`). **None of the eight combinations fixes the
attack** (balance.md, *Rulings 1–3 on trial*), because the problem is elsewhere:
the defender breaks before any assault, and the document's 1d4-of-8 casualty
model spreads a small force's hits too thin to matter. He picks 1–3 on meaning;
the variants file goes once he has.

**The five questions as first raised** (2026-09-22,
[balance.md](balance.md), *The balance harness*). 2,400 headless battles between
NATO-organised forces show an attack is close to a switch — a dug-in defender
holds at 1:1, falls at 2:1 — and a winning attacker at 3–4:1 loses 0–8% of his
men. Three rules do it, and all three are his to rule on, not ours to tune:
**an assault is one-sided** (the defender never fires back), **ordinary fire
ignores the document's movement modifier** (+30% walker / −20% runner — only
covering fire applies it), and **a defender loses full cover the moment it
fires**. Two more: the **initiative tie-break** always favours RED (55% of
turns first; worth under 5 points of win rate, but a bias with no reason), and
**`sideDefeated` counts command groups**, so without morale a battle whose
fighting forces are all gone never ends. Rerun `npm run balance` after any
answer changes a rule.

**Fifth round, 2026-09-23.** One wound rule for bullets and explosives: A
(a severity shift by die size), A0 (a flat d10) and B (the document's dice,
out at 5) were put on trial. A0 was adopted as decision 27.

---

## 2026-09-21 — the second battle becomes reachable, and the roadmap grows a product

Ended at `5bef6a8`. 428 tests in 22 files, lint and typecheck clean (404 at the
start of the day). No rules decisions: everything here is app, tooling or
writing things down.

### The scenario picker — the item 2026-09-16 called the smallest on the list

`בחר קרב` in the header lists every battle by title and by one line about its
ground. Tel Azeka had been generated, tested and unreachable in the hotseat for
five days; it is playable now.

**The line comes from the spec, not from the UI.** `make-scenario.py` gained a
required `brief` key and refuses an empty one, and each generated module now
exports its own catalogue entry — id, title, brief, builder — so the label the
player picks by and the title the header draws are the same generated string.
`src/app/scenario.ts` became the list of those entries, which makes adding a
battle a spec, a run of the tool, and one hand-written line. The generator was
checked against both committed modules first: byte-for-byte identical but the
`Written` date.

**Switching remounts `App` under the scenario's id** rather than resetting
state piece by piece. The engine is a mutable instance in a ref with a turn's
worth of React state beside it; a reset would need extending every time a piece
of state was added, and the piece someone forgot would carry the last battle's
state into the next one.

One bug fixed on the way in: the header's controls reached the far end via
`margin-inline-start: auto` on the first button, which works only while there
is exactly one — a second button carrying it splits the free space instead.

### What the licence was missing, and the check that now holds it

The third-party carve-out named the two Ramat Menashe map modules and not the
two Tel Azeka ones, which had shipped with the second scenario on 2026-09-16.
Same data, same terms — OpenStreetMap under ODbL, AWS Terrain Tiles from SRTM
— so the clause is grouped by source now and names all four.

**Nothing in the build noticed for five days.** `src/invariants.test.ts` fails
when a module under `src/app/maps/` is not named in `LICENSE`, and pins both
attributions as text, since losing one is a breach rather than a typo. Checked
by dropping a file from the clause and watching it go red — a test that cannot
fail is not a check.

### The roadmap gained a product, and four gaps under it

The author's direction: the browser is the development stage, the destination
is a full mobile and desktop app, with pre-built scenarios and campaigns on one
side and generation from real-world terrain plus mission parameters on the
other. **Stage 4** and backlog **16–19** are that, written down.

The finding worth keeping: **three of the four mission parameters named do not
exist as rules.** Starting positions are scenario layout and already work.
Objectives and mission type do not exist — `sideDefeated` ends a battle only
when a side is wiped out, and the document names no משימה, no objective and no
victory condition. Weather does not exist either; the only visibility rule in
the game is smoke. So the generator is blocked less on tooling than on rules,
and the two rulings that unblock it are on the live handoff.

The tooling half, by contrast, is nearly built — and the engine can already
*score* a candidate layout, which is the part that surprised: `hasLineOfSight`
over real relief, `boundCost` for a climb, `coverAgainst` for what a force is
behind. "Give the attacker one covered approach and make it the slow one" is a
search scored by the rules themselves rather than by invented heuristics, and
drawn from `Rng` it is a seed plus a template.

### An AI player, and why a System One model fits the seam

Backlog 15 (decided 2026-09-21): a model at the action seam, emitting the same
actions a player clicks, with nothing about the mechanics moving. It has **two
jobs**, and the author named the second the same day: the opponent in
single-player, and the **simulated subordinates under every player** once
echelons scale above company — a platoon commander under a human's order still
has to decide how to carry it out. That is the larger job, it arrives with
echelon scaling (backlog 3), and it is what turns the never-call-during-a-replay
rule from a nicety into the thing protecting every recording rather than only
single-player ones. TypeSafe's **Jev** is the intended vehicle — typed questions in, typed
decisions with a confidence out, no string generation — which answers three of
backlog 13's five open questions by construction: it can only choose among
alternatives it is handed, it is fast enough that every subordinate reasoning
is not a budget question, and its answer is already typed, so a `choice` over
objectives *is* a `setStandingOrder`.

The item is mostly limits, written before there is code to get them wrong in:
no rule consults the model; it is never called during a replay, a
`verifyRecording` or a what-if (it has no seed and no temperature); it is fed
`sideView(game, side)` and **never** `game.units`; it lives in the app layer;
it is a `GameOptions` toggle. The open one that matters: Jev returns no
explanation, and this is a teaching instrument.

### A performance claim that did not survive being measured

`Token` rendered a NATO symbol on every render of every token, uncached, while
`Relief.tsx` had memoised the terrain layer long ago. Cached now, keyed on the
four values the render reads — and emphatically not on the unit, because the
engine mutates a force in place and the same reference is the squad before and
after it loses three men. A `React.memo` on `Token` would draw 8/8 over the
casualties; `symbols.test.ts` pins that case.

**But the reason it was taken on was wrong.** Two notes said milsymbol
re-rendering was why long click scripts time out. Measured: 0.037 ms a call
before, 0.0006 ms after — about 60× on the hit, and under a millisecond per
re-render either way at the 5–8 tokens a platoon battle draws. It earns its
place at echelon scaling's token counts and on a phone, not on a desktop
platoon, and the real cause of that ceiling is still unmeasured. Both figures
are on the live handoff so nobody pays for them twice.

The picker also closes on Escape now, with focus moving into the card and back
to the button that opened it. The guard on that effect is the part worth
reading: without it, it runs on mount too, where `open` is false, and the
header button took focus off the page as the game loaded.

### Also this session

`driving-the-game.md` gained how to get a browser at all in a sandboxed
session: Playwright's library needs `createRequire` because ESM ignores
`NODE_PATH`, Chromium sits under a *versioned* directory rather than the one
`PLAYWRIGHT_BROWSERS_PATH` implies, `playwright install` should not be run, and
the dev server's own modules import inside `page.evaluate` — which is how the
figures above were taken.

---

## 2026-08-16 — sectors of observation, and the last five rules decisions

Ended at `d61a646`. 281 tests, typecheck clean. The session closed rules
decisions **7, 8, 10, 13 and 14**, emptying the README's ⚠️ list for the first
time, and shipped one new feature.

### Sectors of observation (decision 14)

A force can be told which way to look: an arc with a bearing and a width, worth
a bonus inside it and −20% outside. The bearing is absolute, so displacing a
force does not re-aim it. It raises the concealed-charge floor the way scouting
does but never lowers it, it goes into the recording as a decision, and the
per-side debrief shows it to its owner only (the umpire sees both). The hotseat
lays one by picking a width and clicking the map, and draws the wedge out to
300 m.

**The width is the bet, and getting there took two goes.** The first cut paid a
flat +15% at any width, which made the control a trap — widening only ever
converted a penalised direction into a bonused one, so 180° strictly dominated
60° and there was no decision to take. The author caught it by asking what the
tradeoff was. The fix: attention is a fixed budget spread over the arc, so the
bonus is `13.5 ÷ width` (+23% / +15% / +8% at 60° / 90° / 180°).

> **Worth remembering as a shape, not just a number:** a modifier that applies
> to a region has to be checked against that region's *size*, or the control
> that sets the size is decoration.

Driven in the browser before it was called done: wedge drawn at each width, log
line, posture line, the sector surviving a move, and release back to all-round.

### Decision 7 — cover is proportional

Settled on the **grammar**, not the arithmetic. The document writes the cover
modifier with the partitive מ־ and the definite article (`-50% מסיכויי הפגיעה`)
and the movement-table modifier without either (`+30% סיכויי פגיעה`) — the same
kind of quantity, in the same document, phrased two ways on purpose. That also
confirmed the movement modifiers as additive, which had been sitting separately
in the "reasonable assumption" list. No code changed; the reading was already
the implemented one.

> **Worth reusing:** when the document is ambiguous, look for the *same quantity
> phrased twice*. This had been open since 2026-08-12 on an arithmetic argument
> alone, and a two-line grep across two tables closed it.

### Decision 8 — indirect fire is scoped, not provisional

It had been recorded as a stopgap ("the game has no battery piece; a battery
unit would replace it"), which invited someone to build one as a missing
feature. It is not missing: the playable slice is the platoon-leader view, and a
platoon commander *calls for* fire rather than owning a battery. Off-map is
correct at this echelon and stops being correct at battalion. The battery
therefore arrives with **echelon scaling** (backlog 3) and is recorded on both
ends — the decision says when, the backlog item says what it inherits.

### Decision 10 — the search has to cover the ground the trigger does

Settling it found a real bug. Charges were triggered along the **whole path**
walked while the search for them was rolled from the **endpoint alone** — two
halves of one rule measured off different geometry. Measured: a charge 5 m off
the route at the midpoint of a 50 m walk went off **200/200 seeds and was found
0/200**, so the document's 30%-walking / 5%-running split was doing nothing on a
mined approach — the one decision it exists to price.

The ruling: a walking force searches the ground it crossed; a runner gets no
look on the way and its 5% applies only where it halts. Trigger radius stays
10 m, deliberately below the 20 m search band.

The **same hole existed for a hidden enemy** (0/400 beside the midpoint against
~26% beside the halt), and the same ruling closed it — the document names
charges, shafts and hidden enemy in one 20 m clause. Only the *range* is swept;
chance and line of sight are still judged from where the bound finished. Checked
that this does not undo the ambush: the defender observes continuously at 300 m
and sees the attacker several bounds out, and camouflage still holds the
attacker to the concealed-charge floor.

Verified in play: `דרך על מטען נ"א — לא הופעל` fired 40 m behind where the bound
ended. A sweep-caused *detection* was never observed in the browser — the demo's
squad failed three 30% rolls and was then shot — so that half rests on the
measured tests.

### Decision 13 — two leaks in opposite directions

The disclosure line was mine and is now the author's, with two corrections:

- **The לקחים panel leaked the order of battle.** *How many enemy forces were
  never identified* was shown before the truth reveal — the only line in that
  panel that was umpire knowledge rather than the side's own experience. Since a
  side knows what it *did* detect, a bare count gives away the enemy's total. It
  now waits for the reveal.
- **A shot at an unseen force reported nothing at all**, contradicting the
  already-confirmed half of the same decision: a force always knows how many of
  its own men fired and at what chance. It now reads
  `N יורים ב-X% — ללא תצפית על המטרה`.

> **The shape behind both:** `outcomeVisibleTo` decides whether a line appears;
> `describeOutcome` decides what it may say. Putting an observation test in the
> first of those suppresses things a side plainly knows. The fix moved the test
> down a layer rather than loosening it.

### Also this session

The `.claude/` scaffold — permissions, the two hooks, the `code-reviewer`
subagent — had been in use for several sessions without ever being committed. It
is in the repo now; `settings.local.json` stays ignored.

---

## 2026-09-06 — the map is real ground

Ended at `056d056`. 325 tests. Rules decision 15 in one day, settled in two
rounds with the author, twelve commits, each driven in the browser:

1. **The proposal that was withdrawn.** Terrain *types* — wood, built-up,
   with cover, a 20 m sight rule and a double movement cost — went to him
   first. His steer: the game scales from soldier to brigade with metre-level
   resolution underneath, so the map carries **objects** and **elevation**,
   not types. Recorded under *do not re-propose*.
2. **Real ground** (`347b3e2`, `56055d7`, `520d527`) — a heightfield cut
   from public terrain tiles by `tools/fetch-dtm.py`, objects with a height on
   it, one binary symmetric sight test from an eye to a silhouette, eye height
   by posture (1.5 / 2.5 / 0.5 m), object cover as the ground's own
   `baseCover`. The review caught the first sight-line exclusion letting a
   force be seen straight through a building; fixed to near faces only.
3. **Naismith** (`34e7e5b`) — 8 m of the bound per metre climbed, descent
   free, vehicles refuse 30° up or down, no hit modifier for now. The review
   caught `reachAlong` judging the climb on the whole order line while
   `moveUnit` costs the bound: one order in 260 on the real map threw out of
   the execution loop. Judged on the bound taken, with a regression test that
   holds the failing field.
4. **The reach drawn** (`7379bbf`) — the movement ring became the true shape
   of the bound over the ground, a fan of `reachAlong` on 72 bearings.
5. **Real objects** (`f19e2a5`, `09c72e6`) — `tools/fetch-osm.py` pulled 249
   houses and two woods from OpenStreetMap; the invented farm and walls went.
   The street names settled where the ground really is: the southern edge of
   Yokneam Illit, not "near Elyakim". The ground taught its own lesson: the
   tank's 2.5 m hatches see over the shoulder to the far low ground 440 m off
   and not the slope just below it. `scenario.test.ts` pins it.
6. **Roads drawn** (`35c1943`) — a line layer the recording carries and no
   rule reads, with a digest-equality test to keep it that way; the licence
   carve-out for the ODbL data (`056d056`) at his word.

Measured and recorded: the demo's dead ground, 0/200 seeds on turn 1 and
200/200 on turn 2. The session's own lesson, twice over: the two halves of a
rule — cover reach and sight exclusion, order-line climb and bound cost — were
where both real bugs lived, and both were found by the reviewer, not the
tests. Run it before committing.

---

## 2026-08-13 — knowledge, posture, ambush and the debrief

Ended at `4c01fa8`, handed over at `e42205e`. 248 tests. One arc in six commits,
each verified in play:

1. **Orders carry a task** (`5b2c660`) — an order is an objective *and* what to
   do about the enemy there: advance, engage a named force, hold fire.
2. **A knowledge model** (`eb5be1b`, `830b510`) — the engine keeps per-side
   contacts (`intel.ts`); the hotseat draws contacts, not forces.
3. **Posture** (`d9a5bfc`, `e88ca59`, `9cc72eb`, `b55b197`) — hidden while
   stationary, continuous observation from position, digging in, camouflage,
   scouting, and the concealed-charge floor under camouflage.
4. **Ambush** (`1c27683`, `056518f`) — hold fire with an engagement range that
   springs itself on the nearest enemy, or on a designated one.
5. **Per-side debrief** (`ca9e18f`, `dd34261`, `901e4a0`) — the review reads
   through the umpire's eyes or either side's, with banded reports, a לקחים
   panel and a truth reveal.
6. **What-if** (`4c01fa8`) — re-fight the same decisions under other dice,
   skipping decisions the alternate history has made impossible and reporting
   how many were skipped.


## 2026-09-16 — the day of the two-halves bugs

Six rulings in one day (decisions 16, 17, 18, and two riders on 12), and almost
every defect found along the way was the same shape: one rule applied in two
places, off different state, each half defensible alone. Kept here because the
pattern is the point, not the individual bugs.

### Covering fire (decision 18)

It was the most expensive feature yet to get right, and every cost was a rule
with two halves:

- The live log keyed *how exactly losses are counted* off the force that
  **fired** rather than the force that was **hit**, so a side read "no
  casualties observed" about its own men. Found by driving it in the browser,
  not by a test.
- The shot was resolved against `unit.cover`, which is written only at
  placement and at upkeep — so a force that had broken out of a prepared
  position was shot at mid-bound as though still in it. Covering fire is the
  exception the end-of-turn cover ruling anticipated, and the README paragraph
  that predicted it had been deleted rather than acted on.
- `MOVEMENT_PROFILES.enemyHitModifier` — the document's own +30%/-20% for
  shooting at a moving force — had **no consumer in the engine** until this.
  Without it, running under covering fire was never worse than walking.
- Three of the four attack paths carried the rule and `fireExplosive` carried
  neither half, so a force could declare חיפוי and still fire an RPG.
- The interrupt was only half built: a bound was interrupted at the point of
  exposure, but a shot and an assault were *replied to* after the fact, so a
  coverer that was itself the target could be dead before it answered. Both
  are interrupts now (author, 2026-09-16).
- "Spends the force's action" was true only on the turn it was declared,
  because `firedThisTurn` is cleared at upkeep while the posture is not. The
  economy is derived now (`Game.actionSpent`), which also stops a watching
  force being treated as one that has fired — that flag is read by two other
  rules, and borrowing it stood the force up and halved its cover.

### The live log's side filter (decision 17)

Chasing it turned up four things the filter alone would not have fixed, each
worth knowing because each was a rule with two halves:

- The log **baked exact-vs-banded losses from whoever was viewing** when the
  line was written, then showed that line to everybody.
- The fire line printed `${shooters} יורים` — the firer's **exact fit
  strength** — to the target, which makes banding its casualties pointless.
- The debrief hid `executeStandingOrders` from the enemy **wholesale**, so a
  force shot at under a standing order was never told; and the **לקחים** panel
  read only explicit `fire` / `assault` actions, so the same ambush left
  `hitByUnseen` at nought.
- Filtering to `viewingSide` at a **handoff** shows the outgoing player the
  incoming side's private log — `viewingSide` is already the incoming side
  there. The panel takes a nullable reader for exactly this.
- **A shot has three readers, not two.** The debrief's `exact` means "the
  reader owns the target", which is true of the umpire *and* of the force being
  shot at — so the side under fire read the firer's exact strength, its hit
  chance and the damage it took. `Lens.side` is required now (`null` is the
  umpire) so a lens has to say which it is; before, a lens built without one
  silently became the umpire.
- **`knows` is not "is looking now".** It says a contact record exists. Reading
  it as a sighting let a side read `נראה מנוטרל` off a three-turn-old mark its
  own map still drew alive — decision 13 had already ruled the other way.

**Backlog 6 is closed.** A battle is laid out by describing it:
`tools/make-scenario.py` takes a JSON spec and writes the scenario module, and
the demo is its output — which is what keeps the tool honest, since the suite
plays the generated battle.

**There are two maps now.** The second, Tel Azeka over the Elah valley
(`tools/scenarios/tel-azeka.json`), was written to test the claim that a
scenario is a spec file and nothing else, and it is also the only run so far of
`--fetch-map` on a window nobody had fetched before. It teaches out of relief
alone — one tree, no buildings — and it teaches the opposite of the demo: the
tel cannot see its own eastern face, so the covered route up is the one
Naismith charges 250–360 m of bound per 100 m of ground. Its test pins those
claims the way the demo's does.

Read the ground before placing anything on it. The lesson that map actually
teaches was the opposite of the one it was picked for, and a throwaway probe
over sight lines, heights and bound costs is what said so — half an hour, and
it changed the whole battle.

**The app still opens exactly one battle**, though: `src/app/scenario.ts` names
the demo, and choosing between scenarios is UI that does not exist. Tel Azeka
is generated, tested and unreachable in the hotseat — the smallest piece of
work on this list, and the one that makes the second map worth having.

Small things noticed and left: for an **ordered tank-round** engagement,
`engaged.newCasualties` sums every unit caught in the blast against the
target's id (`game.ts`), so the firer's own men caught in its own burst land in
the debrief's `inflicted` rather than `suffered` — pre-existing normalisation,
newly visible now that the לקחים panel counts ordered engagements; a tank round
that hits reports no casualties in the live log at all (`handleFireAt`'s `fireExplosive` branch) — pre-existing,
and now a two-line fix since `logLosses` exists; the debrief has no *height*
readout for a force; `fetch-osm.py` keeps a way whole when any vertex is inside, so Route 6
carries 1.3 km of off-map points that the SVG clips — file size only.

Two I would *not* rush: **echelon scaling** (backlog 3) touches the C2 model
everywhere and has since picked up the artillery battery, which makes it larger
rather than more urgent; and **OPORD mode** (backlog 13) is a research project
with a section of its own in the README.


