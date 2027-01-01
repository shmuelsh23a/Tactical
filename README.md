# Tactical Wargame — Rules Engine (משחק מלחמה לפו"ם)

A deterministic, fully-tested **TypeScript rules engine** implementing the
tabletop tactical wargame described in [`Tactical - Mechanics.docx`](Tactical%20-%20Mechanics.docx)
(Hebrew; readable as Markdown at
[`docs/mechanics.he.md`](docs/mechanics.he.md)). Stage 1 — the engine — is
complete; stage 2, the hotseat browser game on top of it, is in progress. The
browser is the **development shell**, not the destination: mobile, desktop and
networked/single-player modes sit on the same module later (stages 3 and 4).

Working on this repo with an AI assistant? Start with [AGENTS.md](AGENTS.md), then
[docs/handoff.md](docs/handoff.md) for where the work stands.

## Why it's built this way

- **The engine has no runtime dependencies** — pure TypeScript, no React and no
  browser APIs, so the same module powers the browser game now and the mobile
  app later. (React, react-dom and milsymbol belong to the app layer only.)
- **Single seeded RNG** ([`Rng`](src/engine/rng.ts)) — every random outcome is
  drawn from one seedable generator, so a whole game is replayable bit-for-bit.
  Essential for tests, debugging, and future networked play (all clients
  resolve identically from the same inputs).
- **Data tables transcribed verbatim** from the document, kept separate from
  the logic ([`src/engine/data/`](src/engine/data)), so a rules tweak is a data
  edit, not a code change.

## Commands

```bash
npm install
npm run dev          # start the browser game (Vite dev server, hotseat UI)
npm run build        # production build of the app -> dist/
npm run preview      # preview the production build
npm run check        # lint + typecheck + suite (284 tests) — the one to run
npm test             # the suite alone
npm run typecheck    # strict type-check alone (engine + app)
npm run lint         # the architectural rules alone (eslint.config.js)
npm run build:engine # emit the engine as a standalone library -> dist/
npm run validate     # the game's numbers measured against the sources -> docs/validation.md
```

## Stage 2 — browser UI (hotseat) — in progress

A React + Vite + SVG app in [`src/app/`](src/app) (see **Layout** below) drives
the engine in **hotseat** mode, using **NATO symbols** (via the `milsymbol`
library) for all units. Affiliation is drawn relative to the **viewing** side.

Implemented in the slice: initiative roll, hotseat handoff overlay (hides the
board between players so fog-of-war isn't leaked), **per-side fog-of-war on
what each side has actually detected** (rules decision 12), unit selection with a movement
range ring, range-validated movement with detection, direct fire (small-arms /
MG and tank round) with a combat log, casualty/neutralisation display, **one
fire action per force per fire phase**, a **command group (חפ"ק)** per side that
the player moves (shown with the APP-6 HQ staff), **enforced command & control**
(the פו"ש order interval governs how often a force can be given *new* orders —
see rules decision 6 — with a live readout of distance to the command group,
order frequency, and the turn fresh orders become possible; a force out of
contact goes on with the order it holds, drawn on its own side's map), **orders
that carry a task** — an order is an objective *and* what to do about the enemy
there: advance, advance and engage a named force, hold where you are and engage,
or **hold fire** — enforced against the player's own click, and with an optional
range at which the force springs the ambush by itself; the order the selected force is working to is written out on its card,
and its objective and its target are both drawn on the map, **fixed faction colours** (BLUE always friendly/blue, RED always
hostile/red, regardless of whose turn it is), **mission planning** before the
first turn — each side in turn, behind the handoff screen, registers targets,
puts out observation posts and prepares alternate positions, all drawn on its
own map only (rules decision 38) — and a **targeting phase**: a side whose
echelon may call mortars or artillery (decision 37) **calls for fire** — one
call and one smoke screen a side a turn (decision 8), and one mission in hand
a weapon — with its missions left, a fuze (impact or air burst) and a
**check fire** (decisions 31 and 34). The engine adjusts a mission onto the mark and fires it for
effect; a marked aim point is drawn only on its owner's map, with the turn it
will land, and the combat log reports the miss distance and every casualty. Smoke comes from any of
the document's three sources — a thrown רימון is in place at once, a פצמ"ר or
פגז ארטילריה has to be fired and arrives with its weapon's שיהוי, each with its
own screen size (rules decision 9); a screen in flight shows its future
footprint so it can be sited on a line. **Smoke blocks fire into and through it**
(אין ירי לתוך\דרך עשן) — the engine derives line of sight from the screens on
the map rather than the app asserting it.

**Fog-of-war is the document's own detections, not a radius.** The document has
the umpire reflect גילויים onto each player's map, so a side sees the enemy it
has picked up — by the movement table's rolls (70% at a walk, 50% at a run,
within 300 m), by a UAV sweep, or by being shot at — and nothing else. A contact
is drawn **where it was last seen**: a force that has moved since leaves a faded
mark behind, and firing at that mark is resolved against the truth, so it can
turn up out of range.

**A force that holds still is hidden** — looked for in the document's 20 m band
rather than its 300 m one — while a force in position watches its sector every
turn, and better for not being on the move. So the defender sees the attack
coming and the attacker does not see the defence: an ambush. A force can be told
to **camouflage** its position (a step every two turns, up to -50% to be found,
thrown away the moment it moves), and one that stays put long enough **digs in**,
improving its protection every two turns up to the protection of a force behind
cover. Against that, a force can be sent out **scouting** — it looks harder and
walks while it does, and the range ring and the gait control follow it. The
selected force's card reads its posture back: what it is behind, whether it is
hidden, whether it is out scouting, and how far its camouflage and its digging
have got (rules decision 12).

None of that, though, is a decision about *where* to look: scouting sharpens a
force's eyes in every direction at once. So a force can also be given a **sector
of observation** (גזרת תצפית) — an arc drawn on the map, worth a bonus inside it
and -20% outside it. Attention is a fixed budget spread over the arc, so a narrow
sector is worth more where it points (+23% at 60°, +8% at 180°): a narrow one is
a wager that you know the axis of advance, a wide one is insurance against not
knowing. That makes attention a thing a commander allocates and can get wrong —
the squad watching the eastern approach is the squad that does not see the
flanking move (rules decision 14).

RED also defends behind a **minefield** in the demo scenario. A side sees its own
charges; the enemy's only once they have been spotted, and a force that walks
into one takes the blast mid-bound (rules decision 10).

In the fire phase a force can shoot or **assault** (הסתערות) a neighbouring
enemy: pick the action, choose how many grenades to throw, and the selected
force is ringed with its 25 m reach (rules decision 11). The log reports assault
fire, grenade hits, and any casualties the throwers inflict on themselves.

**More than one battle, and somewhere to choose between them.** The app opens
on a **scenario picker**: every battle by its Hebrew title, its brief and the
size of its ground, and `?scenario=<slug>` goes straight into one. Two are in:
**יקנעם עילית**, where the shoulder hides the attack's opening and the dead
ground is nearer than it looks, and **תל עזקה**, where the covered route up the
tel is the slow one and the comfortable ridge is in view of the summit for its
whole length. The brief says only who attacks and who holds, and where — both
players read it before either has taken a side, so what the ground teaches is
left for the ground to teach. Both are generated from specs, and each module
exports its own listing, so the card the player picks by and the title on the
header are one string. **החלף תרחיש** goes back to the picker, and once the
first turn has started it asks for a second click, because the battle in
progress is discarded — save it with **שמור הקלטה** first. A saved battle can
also be opened for review straight from the picker.

**שמור הקלטה** in the header saves the battle as a recording — the seed plus the
action log, a few kilobytes rather than a state dump, because the seeded engine
can rebuild everything else. [`replayGame()`](src/engine/recording.ts) replays
it to the same state, ids and RNG position included.

**טען לתחקיר** loads one back into a **debrief** ([`Debrief.tsx`](src/app/Debrief.tsx)):
step or scrub through the battle action by action, with a narrated timeline you
can click to jump. It can be read through three sets of eyes — **the umpire's**
(both sides, every outcome, the default) or **either side's**, which shows that
side's own forces, the enemy only where it had been detected, and a timeline
with everything it never saw taken out of it: the enemy's orders, its
undetected forces, and the results of shots into ground it could not observe.
What a side *is* shown of its own fire is a report rather than a tally —
`נפגעים בודדים` where the umpire reads `2 נפגעים` — and the live combat log
reads the same way during play.

That makes the review a **teaching instrument**: read the battle blind as the
side fought it, with a **לקחים** panel counting what it never found, how often
it was ambushed by a force it had not seen, and how often it fired at ground it
had no eyes on — then **חשוף את תמונת המנחה** to put the truth beside it, adding
back every step the side never saw and the umpire's version of every report it
was given (rules decision 13).

And **תוכנית או מזל?** re-fights the whole thing 20 times under different dice —
same orders, same shots, same timing — and reports the spread beside what
actually happened, so a plan can be told apart from the luck it ran into.
State at step N is replayed from the seed rather than stored as snapshots, so
what is on screen is what the engine actually does with that recording.

Each step also shows **what it rolled** — hits out of shooters and at what
chance, casualties, dispersion, charges tripped, whether the assault carried.
These outcomes are **derived, never stored**: they come back out of the
resolvers as replay re-applies the decisions, so an outcome cannot disagree
with the engine that just computed it, and the recording stays a log of
intent. Indirect fire is narrated on the step that *resolved* it rather than
the one that marked it, which is where it actually lands.

A saved recording is **sealed** with a state fingerprint per action, and a
loaded one is checked against them. If the rules have moved since it was
recorded, the debrief says so and names the action the battle first diverges
at — the decisions still replay, but what they produce has changed. That
matters here: rules decisions 7 and 10 both altered how an existing number is
applied, which silently rewrites every recording made before them.

Because a battle is now fought almost entirely through orders, a recording of
one contains **no `moveUnit` actions at all** — only the orders and the turns
they were carried out on, with every bound and every shot derived by the replay.
The debrief names the objective on the step that ordered it and reports each
force's bound on the step that executed it.

Engine capability the UI does not reach yet — the next obvious work:

- **An order has no sector, and only one trigger.** `StandingOrder` holds a
  destination, a gait, one named target, and hold-fire with an engagement range
  — a range is the only condition the engine watches for. "Engage anything that
  appears on this axis", "hold fire until the artillery lands", or a fire plan
  tied to the indirect-fire missions would all need the order model widened.
- **A force cannot be told to lay a charge as part of an order.** It can lay
  one — `layCharge`, rules decision 16, with a control in the movement panel —
  but the work is a decision taken force by force each time, not something a
  standing order can carry.
- **The reach is drawn, not the ring.** The selected force's movement range
  is the true shape of its bound over the ground (rules decision 15): the
  flat circle where the ground is flat, less where it climbs, and for a
  vehicle nothing past the grade it refuses. Advisory — the engine still
  judges each bound — so a click just outside it can still be refused with
  the cost in the log.
- **Roads are drawn, and nothing more.** The streets, Route 6 and the tracks
  are on the map from OpenStreetMap, as a line layer the recording carries and
  no rule reads: no height, no cover, no movement bonus. A road as *going* —
  faster along it, a vehicle confined to it — is a rules question the
  document does not raise; ask before building it.

## Layout

```
src/engine/
  rng.ts            Seedable Mulberry32 PRNG
  intel.ts          What each side has detected, and where it last saw it
  dice.ts           Dice notation (1d8 / Hebrew 1ק8), rolling
  geometry.ts       Distance, range-band lookup, blast radius, LOS through smoke
  types.ts          Units, soldiers, vehicles, mines, smoke, fire missions
  units.ts          Casualty bookkeeping + unit constructors
  upkeep.ts         Bleeding, smoke decay, end-of-turn flag reset
  orders.ts         Standing orders: advance, engage, hold at the objective
  recording.ts      Battle recording: action log -> replayable game
  digest.ts         State fingerprints, for spotting rules drift in a recording
  game.ts           Game class: 7-phase turn loop, C2 gating, action API
  index.ts          Public API barrel
  data/
    movement.ts     Normal/run gaits, detection %, enemy-hit modifiers
    directFire.ts   Small-arms & sustained-MG range bands, cover modifiers
    explosives.ts   RPG, mortar, artillery, tank, mines, ATGM
    smoke.ts        Smoke duration + screen radius by source
    uav.ts          Fixed-wing & drone profiles
    armor.ts        Armour hit-location / penetration / effect table
    artillery.ts    Dispersion (short/long, left/right) configuration
    c2.ts           Command-interval-by-distance table (פו"ש)
    concealment.ts  Observation, digging in and camouflage figures
    casualties.ts   nq"p thresholds + assault values
  combat/
    directFire.ts   Ballistic fire resolution
    explosives.ts   Blast + direct-fire-explosive resolution
    indirectFire.ts Dispersion → impact → blast (mortar/artillery)
    artillery.ts    Dispersion roll
    armorDamage.ts  Armour hit resolution
    assault.ts      Assault (fire + grenades)
    detection.ts    Movement-based and UAV-based detection
    mines.ts        Charges triggered along a force's path

src/app/                Hotseat browser game (React + Vite + SVG)
  App.tsx           Controller: turn loop, activations, selection, actions
  Debrief.tsx       After-action review: step through a saved recording
  debriefText.ts    Hebrew narration: recorded actions, orders, refusals, extent
  debriefView.ts    What each side may be shown of its own battle (decision 13)
  whatIf.ts         Re-fighting the same decisions under other dice
  hotseat.ts        Activation order, fog-of-war, victory check
  Root.tsx          Which battle: the scenario picker, or the game (?scenario=)
  scenario.ts       The battles the picker offers, and the demo by name
  scenarios/        Generated battles (tools/make-scenario.py), one per spec
  symbols.ts        APP-6/2525 SIDC per unit, rendered via milsymbol
  components/       MapView (SVG map + interaction), Handoff, LogPanel, ScenarioPicker

docs/mechanics.he.md    The rules document as Markdown (+ table → code map)
docs/handoff.md         State of play: what is waiting, what next (current only)
docs/review-checklist.md What to check before committing — any reviewer, any make
docs/driving-the-game.md Scripting the browser to verify a change for real
docs/handoff-archive.md What past sessions built, and why decisions went as they did
docs/balance.md         Every number that was chosen rather than transcribed
tools/dump-docx.py      Raw .docx extraction, to re-verify that transcription

AGENTS.md               Operating manual for any AI assistant (CLAUDE.md points here)
eslint.config.js        The architectural rules: determinism, layering, the barrel
src/invariants.test.ts  The rules a selector states badly, and the guards' guard
.nvmrc                  Node 24 — read by version managers and by CI
.github/workflows/ci.yml  Runs `npm run check` on every push and pull request
```

Tests live beside the code they cover (`*.test.ts`).

## Quick example

```ts
import { Game, makeInfantry } from "./src/engine/index.js";

const g = new Game({ seed: 2024 });
const blue = g.addUnit(makeInfantry("BLUE-1", "BLUE", "squad", { x: 0, y: 0 }, 8));
const red  = g.addUnit(makeInfantry("RED-1",  "RED",  "squad", { x: 0, y: 80 }, 6));

g.beginTurn();                 // turn 1, rolls initiative
g.advanceToPhase("combat");
const result = g.fire(blue.id, red.id, { weapon: "smallArms" });
// → { fired, hitChance, shooters, hits, totalDamage, newCasualties, ... }
```

## What's implemented (from the document)

- 7-phase turn order with initiative (1d10/side), delayed indirect fire
- Movement gaits (normal/run), under-fire half-pace, no-move-after-hit
- Detection on movement, in both directions; UAV/drone footprint detection
- Per-side contacts: what a side has detected, and where it last saw it
- Posture: hidden while stationary, digging in over time, camouflage (with a
  floor at the concealed-charge chance), scouting, and the detection modifiers
  each carries
- Sectors of observation: an arc a force is told to watch, better inside it and
  worse outside
- Direct fire: range bands, cover, target-movement modifiers, split fire, 1d4
- Explosives: RPG, mortar, artillery (with rate-of-fire & impact delay), tank
  round, ATGM (vs infantry / vs armour)
- AP/AT mines: spotted on the approach, or triggered by the path a force walks
- Artillery dispersion (short/long, left/right; launcher & UAV scaling)
- Smoke screens: per-source duration, size and flight time, blocking fire into
  and through them
- Assault (assault fire + grenades, self-hit) within 25 m, infantry only
- Armour damage table (location → penetration → crew/component/critical effect)
- Casualties: nq"p accumulation, 5-pt bleeding (1d4 / 5 turns), 8-pt neutralise,
  50%-attrition force neutralisation
- Real ground: elevation from a public DTM and objects on it (buildings,
  walls, trees) — one line-of-sight test for seeing and shooting, eye height by
  posture, cover from the object a force stands in or against, and Naismith's
  climb cost on every bound
- Command & control order intervals by distance (פו"ש), gating *new* orders
- Standing orders: a force keeps to its last order until it is replaced
- Battle recording: a game replays exactly from its seed and action log

- Covering fire (חיפוי): a force holds its action to answer the first enemy it
  sees move, fire or assault (rules decision 18)
- Blast, the tank gun and rates of fire from published data, calibrated so
  explosives cause 75% of losses where fire support is used (rules decisions
  41–43), with the document's tables kept as a per-game option; a turn is 60 s
  (decision 40)
- Morale and suppression — **not from the document**, which has none: traits,
  a pool of will, leaders, tests, rallies, routs, surrender and a side that
  breaks (rules decision 19, a module like the others)

## Rules decisions

Where the document is silent or ambiguous, the reading is decided here rather
than in the code. ✅ = confirmed with the author (2026-05-29); ⚠️ = implemented
on the stated reasoning, still awaiting the author's word.

1. ✅ **מטול = under-rifle grenade launcher** (key `rifleGrenade`).
2. ✅ **נגד רק"מ = RPG** (key `rpgVsArmor`), usable to **700 m** at 10%. A guided
   ATGM will be added as a separate weapon later.
3. ✅ **HE vs tanks**: artillery/mortar/rifle-grenade within blast radius have a
   **20% chance to do 2 nq"p to the tracks**; two such hits (the 4-pt track
   pool) immobilise the vehicle — [`armor.ts`](src/engine/data/armor.ts).
4. ✅ **Infantry casualty allocation is random** among fit soldiers when a force
   is targeted; a player may instead name a specific soldier via
   `targetSoldierId` — [`units.ts`](src/engine/units.ts).
5. ✅ **Engine/track damage**: the 8/4 nq"p are component pools; a penetrating
   hit deals the full pool (one-hit mobility kill), light HE chips 2 at a time.
6. ✅ **A force out of contact keeps executing its standing orders**
   (ruled by the author 2026-08-12). Being beyond the פו"ש interval does not
   freeze a force: it goes on doing what it was last told to do until new
   orders can reach it. Distance from the חפ"ק therefore measures how *stale*
   a force's orders are, not whether it may act at all.

   **An order stands until it is replaced.** The engine carries it out every
   turn for every force holding one — being in contact means the player *may*
   rewrite the order, not that the force waits to be told again. Issuing a new
   order is the override, and so is moving the force by hand.

   An order is deliberately small — a destination, a gait, and optionally a
   task: a force to engage, or **hold fire** (אחזקת אש), under which the force
   does not shoot at all, not even at the player's click, until the order is
   replaced. Hold fire is what keeps an ambush an ambush, since firing puts a
   force on the enemy's map (decision 12).

   Hold fire takes an optional **engagement range** — the fire-discipline line
   an ambush is laid on — and that line is a **trigger**: the force opens fire
   by itself the moment an enemy is inside it, on the **nearest** one unless
   the order designates a target, in which case it waits for that one
   (ruled 2026-08-13). With no range given it simply holds, at any range. It
   will not spring on a force its own side has never detected, and it holds
   again if the enemy pulls back out of the line. A tank ambushes with its own
   round. Reaching the objective drops the
   destination, which is what turns "advance" into "hold at the objective".
   The no-move-after-being-hit and half-pace-under-fire rules bite while it
   executes, exactly as they do under the player's hand.
   [`orders.ts`](src/engine/orders.ts), `Game.setStandingOrder` /
   `Game.executeStandingOrders`.

   Two consequences worth knowing. The פו"ש interval still governs *new*
   orders, so a force out of contact keeps marching but cannot be redirected —
   which is the whole point of the rule. And because the interval is measured
   live, a force advancing towards its חפ"ק works its way back into the
   every-turn band under its own orders.

   Unchanged: the command group is never gated, fire is never gated, and the
   interval module switches off with `new Game({ seed, enforceC2: false })` —
   which governs the interval on new orders, not whether a force carries out
   the ones it has.
7. ✅ **Cover cuts the hit chance proportionally, not by percentage points**
   (read from the document 2026-08-12, **confirmed with the author 2026-08-16**).
   The source reads `-50% מסיכויי הפגיעה` — "-50% *of* the hit chance" — and the
   partitive מ־ makes it a proportional cut: full cover halves the shot
   (20% → 10%), partial cover shaves a tenth off it.

   **The document distinguishes the two phrasings itself**, which is what
   settles it. The cover bullets carry the partitive and the definite article
   (`מסיכויי הפגיעה`, "of *the* hit chances"); the movement table's modifier is
   bare (`+30% סיכויי פגיעה לאש אויב`). Same kind of quantity, same document,
   deliberately different wording — so cover is proportional and the movement
   modifiers stay additive.

   The arithmetic agrees. Read as a subtraction of 50 points, full cover would
   zero the entire small-arms table (30/20/10 → 0/0/0) and leave the sustained
   MG live only inside 300 m (70/50/20 → 20/0/0) — an entire weapon class
   switched off by a parenthetical bullet, and the 400 m band unreachable
   against any covered target. Proportionally it stays a real defence without
   being an immunity: 15/10/5 and 35/25/10.

   (The reasoning originally leaned on every stationary force counting as in
   full cover; decision 12 has since made cover something a force digs or starts
   with — and the document's own behavioural condition,
   `לא לנוע ולא לירות בתור הקודם`, is honoured through that machinery: moving
   resets cover at upkeep, and `coverAgainst` downgrades full to partial for a
   force that has fired. The arithmetic above is unchanged either way.) The
   table values stay verbatim (`-0.5` / `-0.1`); only their application changed
   — [`combat/directFire.ts`](src/engine/combat/directFire.ts).
8. ✅ **Indirect fire is an off-map asset, one mission per side per turn — at
   this echelon** (ruled by the author 2026-08-16). The document gives rates of
   fire per barrel (3 bombs for a mortar, 2 shells for artillery) but the game
   has no battery piece to own them, so the hotseat UI allows each side one fire
   mission and one smoke screen per turn. This is a UI limit over an engine that
   already models `roundsPerTurn`.

   **This is scoped, not provisional.** The playable slice is the
   platoon-leader view, and a platoon commander does not own a battery — he
   *calls for* fire from something that is not on his map. So an off-map asset
   is the right model here, and it stops being right at **battalion and above**,
   where the artillery belongs to the force the player commands. The battery
   therefore becomes a real unit as part of **echelon scaling** (backlog 3) and
   not before: it is a consequence of the level of control, which is why it
   should not be built ahead of it.

   What that later unit inherits: the rates of fire are already in the data and
   already applied per barrel, so a battery is a piece to own them and a
   position to be counter-batteried at, rather than a new fire model.
9. ✅ **A smoke screen waits for its delivery, and is sized by it** (confirmed
   with the author 2026-08-12). The document lists the three sources with their
   durations but neither a delay nor a size, so:

   | מקור | רדיוס | משך | שיהוי |
   |---|---|---|---|
   | רימון | 25 m | 1 turn | none — in place when thrown |
   | פצמ"ר | 50 m | 2 turns | 1 turn |
   | פגז ארטילריה | 100 m | 4 turns | 2 turns |

   The **delay is not a separate table**: it is read from the delivering
   weapon's own שיהוי in the explosives table, so the two can never drift apart.
   The **radii are chosen** (⚠️ — the document sizes no screen) to scale with
   the delivery: a thrown pot screens a bound, a mortar bomb a squad's frontage,
   a shell a platoon's — [`data/smoke.ts`](src/engine/data/smoke.ts). A screen in
   flight is queued like an HE mission and lands in `resolvePriorArty`; screens
   go down *before* the rounds do, so a barrage cannot walk through its own
   smoke on the turn both arrive.
10. ✅ **A charge is triggered by the path walked, within 10 m — and only a
    walking force searches that path** (radius assumed 2026-08-12, the whole
    rule **confirmed with the author 2026-08-16**). The document gives the
    trigger as `דריכה` — stepping on it — with a 50% activation roll, but no
    distance, and a token here is a squad spread over some frontage rather than
    one man. So:
    - the **whole bound** is tested, not just where it ends, or a 100 m rush
      would vault a minefield;
    - **10 m** is the trigger radius — half the 20 m at which a charge can be
      *spotted*, so there is ground where a charge is found without ever being
      trodden on ([`combat/mines.ts`](src/engine/combat/mines.ts));
    - **a walking force searches the ground it crossed**; a running one gets no
      look on the way, and its 5% applies only around where the bound ends
      (`sweepsGroundCrossed`);
    - a charge already **found is stepped around**;
    - a charge that fires is **spent**; one that fails its activation roll stays
      armed for the next force through;
    - **no force triggers its own side's charges.**

    **The sweep is the half that was missing, and it was a real bug.** Charges
    were triggered along the whole path while the search was rolled from the
    *endpoint alone*, so the two were measured off different geometry. A charge
    5 m off the route, halfway along a 50 m walk, was inside the trigger
    corridor and 25 m from where the bound ended: over 200 seeds it went off 200
    times and was found 0 times. The document's own 30%-walking / 5%-running
    split — which sits in the **movement** table, as an effect of moving — was
    therefore doing almost nothing on a mined approach, which is precisely the
    decision it exists to price. Sweeping the walked path at 30% makes the gait
    the gamble the document implies: walk and you may find what you are about to
    tread on, run and you will not.

    Until this, `activationChance` sat in the data and nothing read it — charges
    could be found but never went off.

    **The sweep covers a hidden enemy too, not only charges** (ruled 2026-08-16).
    The document names all three in one clause —
    `30% מציאת מטענים\פירים\אויב חבוי בטווח של עד 20 מ'` — so it is one rule.
    The same measurement applies: a stationary RED squad 15 m to the side of a
    50 m walk was found **0 times in 400** when the search came off the endpoint,
    against ~26% for the identical squad beside the halt. A force could walk
    within 15 m of a prepared position and never roll for it. The 300 m
    *visible* band never had the problem — it already dwarfs any bound — so the
    sweep barely touches it.

    **Only the range is swept.** The chance and the line of sight are still
    judged from where the bound finished, so a force's gait, its sector
    (decision 14) and what it can see through are all read off one position
    rather than varying along the path.

    **This does not undo the ambush** (decision 12), which is the thing to check
    when widening what an attacker may find. A defender that holds still
    observes *continuously* at **300 m** and picks the attacker up several
    bounds before the attacker is within 20 m to sweep it — and camouflage still
    holds the attacker's chance down to the concealed-charge floor. The sweep
    says *where* a force looks, not how well. There is a test for exactly this.
11. ✅ **An assault reaches 25 m** (confirmed with the author 2026-08-12). The
    document puts הסתערות in the fire phase and makes the grenade
    `הסתערות בלבד`, but states no range; closing the last stretch is a
    movement-phase job, so the assault itself only checks that the force is
    already there — [`combat/assault.ts`](src/engine/combat/assault.ts).
    Two riders (⚠️): **armour cannot be assaulted** — the document models no
    infantry close assault on a vehicle, only נגד רק"מ as a weapon — and the
    **number of grenades is the player's choice** (0–3 in the UI) with no
    ammunition tracked, since logistics is still a roadmap item. *Since
    decision 127 a man throws no more than he still carries.*

12. ✅ **A side sees what it has detected — and a force that holds still is
    hidden** (ruled by the author 2026-08-13). The document is explicit that the
    game is played on separate maps and that
    "גילויי אדום\כחול ישוקפו על מפות השחקנים על ידי המנחה" — the umpire reflects
    *detections* onto each player's map. It gives detection percentages (70% at
    a walk, 50% at a run against a **visible** enemy within 300 m; 30% / 5%
    against a **hidden** one within 20 m) but only as an effect of *moving*, and
    never says what makes a force hidden. The author settled the rest:

    - **A hidden force is a stationary one.** A force that has not moved this
      turn is looked for in the 20 m band, not the 300 m one. That is how an
      ambush works, and it is what a force gives up by moving.
    - **A force in position observes continuously**, at **+10%** — it does not
      need the enemy to walk into it, and it is not distracted by its own
      movement. Run once a turn, on the way into the fire phase, so it sees the
      turn's movement.
    - **A running force is easier to find**; **cover** and **camouflage** make a
      force harder to find.
    - **A stationary force in the open digs in**: nothing for 3 turns, then a
      level of protection every 2 turns, up to the protection of a force that
      was behind cover to begin with. Getting up and moving leaves the hole
      behind. This replaces the old "held still ⇒ in full cover" derivation:
      cover is now something a force has, or earns, not a side effect of a quiet
      turn.
    - **A force that prepared its position before the battle starts dug in**
      (✅ author, 2026-09-16). `baseCover` is in effect from placement, not from
      the first upkeep, so a prepared defender is in its position for turn 1's
      exchange of fire rather than standing in the open through it. This is the
      other half of the camouflage rule below — a defender who prepared is
      already at the full -50% to be detected, and now has the protection to
      match it from the same moment.

      Latent until 2026-09-16: `addUnit` raised a force's cover from the
      ground's objects at once but left `baseCover` to `endTurnUnitUpkeep`,
      and nothing in the repo set `baseCover` at setup, so nothing noticed
      until the Tel Azeka scenario did.

      **…and leaves it behind when it walks away** (✅ author, 2026-09-16).
      Moving clears `baseCover` exactly as it clears the digging and the
      camouflage: a prepared position is ground a force made ready, not a
      property it carries. Before this a prepared defender that displaced took
      its cover with it and was safer on the move than a force that had never
      dug at all. What it does still get is whatever the *ground* offers where
      it stops — the object it now stands against is the map's, not its own
      work — which is what keeps "moving falls back to the ground, not to
      nothing" true.

      **Cover is read at the end of the turn, not on arrival** (✅ author,
      2026-09-16). A force that moves into a building is behind it from the
      next turn, not from the moment it arrives, and one that leaves is in the
      open from the next turn. Confirmed as correct rather than changed. It
      would need revisiting if **covering fire** (חיפוי) were ever built — see
      the gap list — since a force shot at mid-bound would be resolved against
      the cover it had where it started.

      **Dress a force for setup with `baseCover`, never with `cover`.**
      Placement *raises* `cover`; upkeep *recomputes* it from `baseCover`, the
      ground and the digging. A force handed a `cover` directly therefore holds
      it for turn 1 and loses it at the first upkeep — the same shape as the
      bug above, one field over.
    - **Camouflage is a command** (הסוואה): -10% to be detected every 2 turns,
      up to -50%. A moving force cannot be camouflaged and loses what it had
      banked. A defender may declare a force camouflaged at setup — read here as
      a position prepared before the battle, so it **starts at the full -50%**
      (⚠️ the one part of the camouflage rule that is an interpretation).
    - **Scouting is a command** (סיור): a force that looks rather than covers
      ground detects better and **may only walk** while it does. An order to run
      is walked rather than refused, so a force can be sent out to look without
      rewriting the order it holds.
    - **A camouflaged force has a floor under it**: whatever cover and
      camouflage take off, it is never harder to find than a **concealed
      charge** — the document's own 30% at a walk, 5% at a run, inside 20 m.
      Camouflage can cancel out an observer's advantages; it cannot make a
      squad impossible to find. **A scout beats the floor by its own bonus**
      (40% at a walk), so looking properly remains the answer to a camouflaged
      position rather than being swallowed by the floor.
    - **A contact unobserved for 3 turns is dropped** from the map.
    - **A shot puts both forces on each other's map** — the firer plainly sees
      what it is shooting at, and the target learns where the fire came from.
      Indirect fire gives nothing away: it comes from off the map.
    - **Smoke stops the eye as well as the bullet**: observation runs through
      the same line-of-sight check as fire. The document only says
      "אין ירי לתוך\דרך עשן".
    - **A contact is a report, not a tracker**: it is drawn where the force was
      last seen, so a stale mark can be fired at and turn up out of range.

    The module is a `GameOptions` flag (`trackIntel`, off by default; the
    hotseat turns it on) and is stamped into a recording, so a battle recorded
    without it replays without it and asks the rng for exactly what it asked at
    the time. Contacts live in [`intel.ts`](src/engine/intel.ts), the figures in
    [`data/concealment.ts`](src/engine/data/concealment.ts).

    **Tentative numbers, for the balance pass.** The author gave +10% for
    observing from position, -10%/2 turns to -50% for camouflage, 3 turns to
    start digging and 2 per level, and 3 turns to drop a contact. Two he left
    open, and they are marked `tentative` in the data: how much easier a
    **running** force is to find (**+10%**), how much **cover** hides it
    (**-10%** partial, **-20%** full), and what **scouting** is worth
    (**+10%**). The concealed-charge floor is his answer to the first version of
    this rule, where a fully camouflaged force could not be found by looking at
    all; with the floor, a walking searcher always has the document's 30%
    inside 20 m, and a scout 40%. What camouflage really buys is cancelling out
    the bonuses an ordinary observer brings — but not a scout's.

13. ✅ **What a side may be told in its own debrief** (drawn 2026-08-13,
    **confirmed with the author 2026-08-16**). Reviewing a battle as one side
    saw it needs a line drawn that the document never discusses, because the
    engine returns ground truth and the review must not teach a player what they
    never observed. The line drawn is:

    - **Its own decisions, always** — orders, postures, fire missions, UAV
      sweeps. The enemy's never: an order is not something you can watch.
    - **The enemy's forces only where it held a contact**, from the same ledger
      the battle was played on (decision 12). A force never detected is absent
      from the review rather than merely unmentioned, and a stale contact is
      drawn where it was last seen.
    - **Being fired on is always known** — you know you are under fire, and
      firing puts the firer on your map anyway.
    - **Your own casualties are always known**; the enemy's only for a force
      you can currently see.
    - **The dividing line is observation, not ownership of the shot** (settled
      2026-08-16). A side fires on a stale mark and is told **how many of its
      own men fired and at what chance** — that is its own business, and the
      same clause that grants it for an observed shot grants it here — followed
      by `ללא תצפית על המטרה` and not one word about what it found. Previously
      the whole outcome line was suppressed, which contradicted the ✅ rule
      below: a force that ordered fire and watched its own men shoot knows that
      much. Only the *effect* was ever meant to depend on watching.
    - ✅ **And what it does learn is a report, not a count** (confirmed with the
      author 2026-08-13: *the umpire has the entire picture, players are
      fuzzier — banding is good, it should be a learning tool*). A force is told
      how many of its own men fired and at what chance — its own business — and
      then what its fire appeared to do: `ללא נפגעים שנצפו`, `נפגעים בודדים`,
      `מספר נפגעים`, `אבידות כבדות`. An enemy force that goes down reads as
      `נראה מנוטרל` rather than as a fact. Own losses stay exact; the umpire's
      view is unchanged, which is where the tally lives. The **cut-points are
      still ours** (0 / 1–2 / 3–5 / 6+) — the author confirmed that reports
      should be banded, not where the bands fall — so they sit on the balance
      list with the other chosen numbers rather than as an open rules question.

      Because the point is to teach, the per-side review is meant to be read
      **blind first**: the side's own picture, its own reports, and the lessons
      drawn from **what it actually experienced** — how often it was fired on by
      a force it had never found, how often it fired at ground it had no eyes
      on, and what those failures cost it. Then **חשוף את תמונת המנחה** puts the
      truth beside it: the steps it never saw are added to the timeline, marked
      as such, and each report it was given gets the umpire's line under it.

      **The לקחים panel holds that line too** (settled 2026-08-16). *How many
      enemy forces were never identified* now waits for the reveal, alongside
      their names and the casualties-inflicted tally. A bare count is still the
      umpire's knowledge: it answers the question the blind read exists to pose,
      and — since a side knows what it *did* detect — it hands over the enemy's
      order of battle for free. What survives the blind read is only what the
      side lived through.
    - **A stale contact carries the state it was last seen in**, not the force's
      current one — a squad neutralised after it dropped out of sight still
      reads as a live mark until somebody looks again.
    - **The turn structure is common to the table** — turns, phases and
      initiative are the umpire's bookkeeping, not intelligence.

    The umpire's view is unchanged and remains the default. A recording made
    without the knowledge model has no per-side picture to show, and the
    viewpoint buttons are disabled for it.

14. ✅ **A force can be told where to look, and pays for it elsewhere**
    (גזרת תצפית — confirmed with the author 2026-08-16, shape *and* figures).
    The document has **no sector rule at
    all**, so all of this is invented. What forced it: decision 12 makes a force
    better or worse at looking, but never makes looking a *choice*. Scouting in
    particular raises detection in every direction at once, which is not what a
    commander assigns — he gives a force a frontage and accepts that its flank
    is thinner. The reading:

    - **A sector is an arc, not a bearing** — a bearing and a width, because a
      squad watches a frontage. The hotseat offers **60° / 90° / 180°**, and 90°
      is the default.
    - **It cuts both ways**: a bonus inside the arc, **-20%** outside it,
      whatever its width.
    - ✅ **Attention is a fixed budget spread over the arc** (confirmed with the
      author 2026-08-16). The bonus inside a sector is **13.5 ÷ its width in
      degrees**, so:

      | גזרה | בתוכה | מחוצה לה |
      |---|---|---|
      | 60° | **+23%** | -20% |
      | 90° | **+15%** | -20% |
      | 180° | **+8%** | -20% |

      The first version of this rule paid a **flat** +15% at any width, which
      made width a trap: widening only ever converted a penalised direction into
      a bonused one, so 180° strictly dominated 60° and the control existed only
      to punish the player for touching it. Dividing the bonus by the width is
      what makes the three a real choice — a narrow arc is a sharp wager that
      you know the axis of advance, a wide one is cheap insurance against not
      knowing, and releasing the sector is the neutral bet that beats a wide arc
      pointed the wrong way. A sector is capped at **+30%** however thin it is
      drawn, and a **360° arc is worth nothing at all**: watching everything is
      not watching anything in particular, and it must not be a way to collect
      the bonus with no ground left outside to pay the penalty.
    - **A force with no sector watches all round** at exactly the plain figures,
      so a game that never assigns one plays as it did before. This is what
      makes the module additive rather than a rewrite of decision 12.
    - **The bearing is absolute, not relative to the force.** A squad told to
      watch the eastern approach is still watching east after it has displaced;
      re-pointing it is a fresh decision, taken deliberately.
    - **It raises the concealed-charge floor, and never lowers it.** The floor
      is the *observer's*, so a force watching the right sector beats it by its
      bonus, exactly as a scout does. A force facing the wrong way is **held at
      the plain floor** rather than pushed under it: the floor is the thing
      camouflage cannot take away, and where a force is looking is not
      camouflage's doing. Letting the penalty through would put a *running*
      observer's floor (5%) at a flat zero and make a camouflaged force literally
      impossible to find — which decision 12 forbids in so many words.
    - **A sector never changes how far a force sees.** The 300 m / 20 m bands
      are the document's and are untouched; a sector only says how well the
      force is attending to what is inside them.
    - **Where a force is looking is its own business.** The sector goes in the
      recording as a decision like any other, and the per-side debrief shows it
      to its owner only (decision 13) — an arc is not something the enemy can
      watch being drawn.

    Both the **shape** (bonus scaled by width, penalty flat) and the **sizes**
    (the 13.5 budget, the -20% penalty, the +30% cap) are the author's, settled
    2026-08-16. Unlike decision 12's figures, none of them is on the balance
    list awaiting a verdict — the reasoning is above and in
    [`data/concealment.ts`](src/engine/data/concealment.ts) so a future change
    is a decision to revisit rather than a number to discover.
    [`Game.setObservationSector` / `Game.watchTowards`](src/engine/game.ts),
    `sectorBonus` in [`data/concealment.ts`](src/engine/data/concealment.ts) and
    `sectorFocus` in [`combat/detection.ts`](src/engine/combat/detection.ts).

15. ✅ **The map is real ground: elevation and objects, one line of sight**
    (settled with the author 2026-09-06 — shape ✅, every number tentative).
    The document has **no terrain table at all**: it plays on a real map
    (מפה, תצ"ל) and leaves the ground to the umpire. A first proposal of
    *terrain types* — wood, built-up, each with a cover grade, a sight rule and
    a movement cost — was withdrawn on his steer: the game is to scale from a
    squad to a brigade with metre-level resolution underneath, so the map
    carries **objects** (a building, a wall, a tree) rather than types, and the
    thing to resolve is **elevation**.

    - **One height function.** A heightfield of real ground elevations, plus
      objects as footprints with a height on top of it. Line of sight is one
      test over that: sample the profile from the observer's eye to the
      target's silhouette and block where ground or object rises above it.
      Smoke stays a second blocker on the same predicate. Scales as he wants —
      a brigade map is the same grid sampled coarser.
    - **Sight is binary and symmetric** (✅, to be tweaked at balance). A
      crest hides a force and blinds it equally, so reverse slope versus crest
      is the player's dial with no invented number behind it. No hull-down or
      partial-defilade state.
    - **Eye height follows posture** (✅ figures, tentative): infantry
      **1.5 m**, a vehicle **2.5 m**, a force in full cover **0.5 m**. The same
      figure serves both ends of a line, so digging in now has a cost it
      lacked: a lower silhouette is harder to see over a rise, and sees less
      over it.
    - **Cover comes from objects, not from height** (✅ grades, tentative): in
      or against a **building, full**; at a **wall or a tree, partial** — read
      within **3 m** of the footprint, ours. It goes in as the ground's own
      cover under the prepared position and the digging (rules decision 12),
      so a force in a building is where a force behind cover has always been.
    - **A force looks out of its own cover, not at it.** The faces of the
      object a force is in or against — within the same 3 m that gives it
      cover — are left off its sight lines for the first **6 m**: both faces of
      the wall it lies behind, never the far wall of the building it stands
      against, so a house still hides what is against it from the other side.
      Found the hard way: a squad lying behind a chest-high terrace wall on a
      forward slope was blinded by its own wall the moment it looked downhill;
      the first fix skipped the whole object and let a force be seen straight
      through a building. The two halves share one reach for that reason.
      Known gap: two forces both *inside* one large footprint — a wood from
      OpenStreetMap — see each other at any distance, since a line wholly
      inside a polygon crosses no face of it. A wood as a real terrain type
      is the terrain-types proposal the author withdrew; leave it until it
      matters in play.
    - **Cover and eye height are one posture.** A force that fired from full
      cover stood up to do it: it is partial to the shot back (decision 7) and
      stands 1.5 m on the sight line, from one function (`effectiveCover`).
    - **Climbing costs the bound — Naismith** (✅ author 2026-09-06, figures
      tentative). Every metre climbed costs **8 m** of the gait's budget,
      descent is free, and a **vehicle refuses a grade over 30°, up or
      down**. A standing
      order climbs as far as the budget reaches and carries on next turn. This
      is what makes the high ground cost what it is worth: a crest buys sight
      lines and is paid for in bounds, where before it was free to take. On
      flat ground the budget is the distance, exactly as before.
    - **No elevation bonus to hit or to detect** (✅ author 2026-09-06, "no
      hit modifier for now"). The document has none, and the sight lines
      already reward the high ground. To be looked at again at balance.
    - **The ground is real, and so is what stands on it.** The demo plays on
      the southern edge of Yokneam Illit on Ramat Menashe, 900 × 800 m centred
      on 32.645 N 35.085 E: the relief cut from public terrain tiles by
      `tools/fetch-dtm.py`, the town's 249 houses, its two woods and its
      roads from OpenStreetMap by `tools/fetch-osm.py`. Nothing on the map is
      invented. Roads are drawn only — decoration the recording carries and
      no rule reads.
      A recording carries the ground, and a game built without one plays flat
      and empty, exactly as before.

    Figures: [`data/terrain.ts`](src/engine/data/terrain.ts). Mechanism:
    [`terrain.ts`](src/engine/terrain.ts), `Game.hasLineOfSight` now taking
    the two forces. Drawn by [`Relief.tsx`](src/app/components/Relief.tsx).

16. ✅ **Charges are laid in setup, or laid in play at a cost in turns**
    (ruled by the author 2026-09-16). The document describes charges only as
    something already on the ground and never mentions engineering work during
    a battle. The ruling has two halves:

    - **The defender lays his minefields and IEDs during the setup phase.**
      That is what `addMine` now is — it refuses once the first turn has begun,
      so a charge cannot appear behind the enemy in mid-battle by a call the
      player was never charged for.
    - **An insurgent or a special force may lay a charge during play, and it
      takes 2 turns** (tentative, like every figure — on
      [balance.md](docs/balance.md)). `Game.layCharge(unitId, type)` sets the
      work going in the movement phase; the charge goes into the ground armed
      and undetected at the end of the second turn, where the work was begun.

    **Selection of force types is deliberately not built.** The author's word:
    it arrives with **echelon scaling** (backlog 3). Until then the capability
    is a flag on the force — `canLayCharges` — that a scenario sets, and only a
    force carrying it gets the control at all.

    ✅ **What the two turns cost** (confirmed by the author 2026-09-16, from
    our proposal). The force must spend them doing nothing else: a turn in which it moves, fires, **is hit**
    or is neutralised loses the work outright rather than banking it, and
    starting the work replaces the order the force was holding. That is the
    whole tradeoff — the charge is bought with two turns of a force that
    neither manoeuvres nor shoots, and an enemy who finds the layer can take it
    away by hitting him.

    Note **hit**, not *fired on*: nothing in the engine marks a force that was
    shot at and missed, so a force under ineffective fire goes on working. The
    alternative would need a new flag set on a miss, which would change what
    `underFire` means for movement as well.

    **Nothing limits how many charges a force lays — deliberately, for now.**
    There is no stock and no cooldown: a force that survives two quiet turns
    may start again the next. For a force that would sit still anyway — the
    demo's camouflaged hold-fire ambusher is exactly one — the two turns cost
    it nothing it was going to spend, so laying charges all battle is never
    worse than not. Put to the author 2026-09-16 and **deferred to
    logistics/ammunition (backlog 12)** at his word: a stock of charges per
    force is the same mechanism as rounds per force, and inventing a separate
    one here would be a limit to unpick later. *Settled by decision 127: the
    scenario's charges, 2 when it says nothing, as breaching charges.*

    **The live log now says where, too.** This decision originally left the
    charge's position off the live log line, because every entry in that log
    was readable from both sides of the table — a patch on one line rather than
    a fix. Decision 17 filtered the log by side, so the reason is gone and the
    line says what the debrief has always been allowed to say.

    ✅ **The charge is laid where the force stands** (confirmed 2026-09-16),
    not at a point it chooses within reach. Nothing in the document gives a
    reach, and the charge's own trigger radius (10 m, decision 10) already
    covers a squad's frontage.

    One rule, one owner: the work is judged at the end of the turn from the
    per-turn flags the force finished with (`progressChargeLaying` in
    [`game.ts`](src/engine/game.ts)), rather than being cancelled at each of
    the places a force might do something else — the two-halves trap this
    repo keeps paying for. Figures:
    [`data/engineering.ts`](src/engine/data/engineering.ts).

17. ✅ **What the live hotseat log may show each side** (drawn 2026-09-16,
    **confirmed with the author the same day**). The live combat log was the
    last place in the game that did not filter by side. Both players read one
    list on one screen across a handoff — the handoff screen covers the map,
    not the sidebar — and an entry's `side` was a colour chip, never a filter.
    So RED's detections, its postures, its orders and its fire plan were all
    readable on BLUE's screen, and were readable *before* the incoming player
    had even pressed "ready".

    The debrief had drawn this line properly since decision 13; the live log
    now draws the same one, in three cases that mirror
    [`debriefView.ts`](src/app/debriefView.ts):

    - **The umpire's bookkeeping goes to the table** — turn, phase, initiative,
      victory, and the operator's own recording controls. Turns and phases are
      not intelligence (decision 13), and so are the things on the map anybody
      can look at: a smoke screen coming down, a round landing.
    - **A decision taken behind one's own lines is that side's alone** — orders
      and the refusals that answer them, postures (camouflage, scouting, sector
      of observation), charge-laying work, fire missions and smoke *as marked*,
      what a force picked up (`איתר`, `גילוי`, charges found), and every engine
      error the player's own click produced. An order is not something the
      enemy can watch being given.
    - **An exchange both sides were in crosses, worded once per reader** —
      direct fire, an assault, an engagement fired under a standing order, a
      charge going off. Being fired on is always known (decision 13), and
      firing puts the firer on the target's map anyway (decision 12). The line
      still flies the *acting* side's colour on both screens.

      **But the two readers are told different things, not merely in tone.**
      How many men fired and at what chance is the firer's own business
      (decision 13) — and `shooters` is the force's *exact fit strength*, so
      printing it at the target would hand over, every turn it is shot at, the
      very state the casualty bands exist to hide. The target is told what
      landed on its own men instead. The same split governs an assault: grenades
      **thrown** are the attacker's ammunition state, grenades that **hit** are
      the defender's to count, and what a force did to itself with its own
      grenades is nobody else's business.

      **A shot has three readers, not two** — and the debrief was reading it
      with two. `exact` there means "the reader owns the target", which is true
      of the umpire *and* of the force being shot at, so one flag could not
      separate *entitled to the whole picture* from *entitled to count its own
      dead*: the side under fire was reading the firer's exact strength, its hit
      chance and the damage it took. `Lens.side` is now **required** (`null` is
      the umpire) so that a lens has to say which it is — a lens that could
      leave it out would default to the umpire, the omission-defaults-to-visible
      trap the `RecordedAction` switches exist to prevent. The same applies to
      `describeExecution`, which is the path **most** fire in this game takes: a
      hotseat battle journals *orders*, not shots.

    **Nobody owns the screen until a player claims it.** `viewingSide` follows
    the *incoming* activation, but the handoff screen exists precisely because
    the device is still in the **outgoing** player's hands — so filtering the
    log to `viewingSide` there would have shown him the next side's private
    log, the same hole mirrored. During a handoff and on the initiative panel
    the log shows only what belongs to the table.

    Three consequences worth stating, since each was a question in its own
    right:

    - ✅ **Movement lines are own-side only.** The map already draws a detected
      enemy **where it was last seen**; a log line would have given its current
      endpoint, quietly undoing the staleness the map is careful about. The map
      carries what the enemy may see of a move, and the log does not.
    - ✅ **A stale mark is not a sighting.** The live log asks for a contact
      reported *this turn* before it tells a side anything about an enemy force
      — the same `seenNow` test the map is drawn with. `knows` only says a
      contact record exists, and decision 13 already ruled that a stale contact
      carries the state it was last seen in: without this a side would read
      `נראה מנוטרל` off a three-turn-old mark that its own map still draws
      alive.
    - ✅ **How far a round fell from its aim point goes only to the gunner.**
      The deviation measures the shell against the *firer's* aim, which is not
      something the side underneath it is in a position to know. It is told
      that the round fell. Applied to the debrief as well, so the two cannot
      drift — `IndirectFireResult` now carries the side that called the mission
      for exactly this.
    - ✅ **A side is told what an engagement under a standing order did to
      it.** Chasing the live-log split turned up the matching hole in the
      debrief: `executeStandingOrders` was hidden from the enemy *wholesale*,
      so a force shot at under a standing order was never told, contradicting
      decision 13's "being fired on is always known". The step is now filtered
      execution by execution (`executionVisibleTo`) rather than whole.

      The **לקחים** panel had the same blind spot, and it mattered more there:
      a hotseat battle journals *orders*, not shots, so the ambush the panel
      exists to count usually arrives inside a standing-order step. Reading
      only the explicit `fire` / `assault` actions left `hitByUnseen` at nought
      for a side shot at under orders, and `suffered` short by those men.

    **Losses are worded per reader, not per viewer.** The old log baked
    exact-vs-banded from whoever happened to be at the screen when the line was
    written, and then showed that line to everybody — so a RED casualty count
    written during RED's activation was read by BLUE. A line both sides read is
    now written once per reader: the owner of the force that took the losses
    counts them, a side watching gets a report (decision 13's bands), and a
    side with no contact on the force is told nothing about it at all.

    ✅ **A force is told when a charge it laid goes off — if it can see it
    happen** (ruled by the author 2026-09-16). Not ownership, and not a
    telephone: **line of sight**. A layer watching the ground he mined sees the
    explosion; one who has pulled back behind a crest learns nothing until he
    goes and looks, and his charge's marker simply leaves his map.

    Sight is the weaker test on purpose — weaker than holding a contact, which
    is a detection roll (decision 12). So the two readings differ: a side
    *holding a contact* on the force that trod on it is told who; the layer who
    can merely see the ground is told that his charge fired and no more. The
    predicate is [`hasEyesOn`](src/app/hotseat.ts), and it asks the engine's own
    `canObserve` rather than a second opinion — a neutralised squad is still
    drawn on the map and is still not watching anything.

    **Enforced, not written down.** `pushLog`'s audience is a *required*
    argument, so a new log line cannot be added without saying who may read it
    — the same trick as the four exhaustive switches over `RecordedAction`, at
    the only chokepoint the live log has. `src/invariants.test.ts` also catches
    the shape a reader reaches for from memory (a bare `Side` where an
    `Audience` belongs) and pins the panel's filter.

18. ✅ **Covering fire (חיפוי)** — the document's third action of phase 6,
    built 2026-09-16. The document gives the resolution in one line —
    *פגיעה במקרה של פעולה על ידי האויב: כמו ירי*, "a hit in the case of an
    action by the enemy: like fire" — and nothing else. The author gave the
    four answers it does not, and they are the whole rule:

    - **It triggers on an enemy moving, firing or assaulting.** All three, not
      movement alone.
    - **It is declared in advance** (`setCovering`, in the fire phase), not
      chosen when the moment comes.
    - **It resolves immediately, and the force it caught carries on.** On a
      bound the shot is taken at the first point of the path the coverer could
      see *and* reach — not where the bound ended, which the force goes on to
      reach anyway. A bound is interrupted, never cancelled.
    - **It spends the force's action**: a force covers or attacks in a turn,
      never both, which is what makes it a choice. A force holding חיפוי is
      refused a deliberate shot (`HOLDING_COVERING_FIRE`), and standing it
      down does not hand the action back.

    Two riders follow from the four and are ours, though neither is much of a
    reading:

    - **A reaction is not an action**, so covering fire never triggers covering
      fire. Without that, two opposing covering forces answer each other until
      the stack gives out.
    - **Firing consumes the posture.** It answers once and must be declared
      again — the XCom rule, and the one that stops a single force covering a
      whole side's turn.

    ⚠️ **The shot is resolved on the ground the force was caught on**, not on
    the cover it is still carrying in the field. Cover is read at the end of
    the turn (decision 12) precisely because nothing used to shoot mid-bound,
    so a force that has broken out of a prepared position still holds that
    position's cover all turn — and a covering shot resolved against it would
    be halved for ground the force left two hundred metres back. Covering fire
    is the exception the end-of-turn ruling anticipated. Ours.

    ⚠️ **A force caught in a bound takes the movement modifier** — +30% against
    a walker, -20% against a runner, the document's own numbers from the
    movement table. They had no consumer in the engine until now, because
    nothing had ever fired at a force *during* its move. Without them, running
    under covering fire is never worse than walking, which would make the gait
    control a trap.

    ✅ **A shot and an assault are interrupted exactly as a bound is**
    (author, 2026-09-16). The covering force answers *before* the enemy's
    attack resolves, not after — so a coverer that is itself the target is not
    dead before it replies. The attack still goes in, interrupted and never
    cancelled, but with whatever the covering fire has left it: a force that
    has just lost men has fewer shooters.

    ✅ **A force answers only an enemy its side has detected** (author,
    2026-09-16) — the same standard `orderedTargetFor` holds an order to, where
    the engine refuses to aim a force at something nobody has seen.

    **What that costs, and it is meant.** The enemy's chance to pick a mover up
    is rolled on the way into the *fire* phase (`observeFromPositions`), which
    is after the movement phase — so **the first bound that breaks cover in
    front of a covering force is not answered**. The ambush fires on the next
    one. A force that was already on its side's map is answered the moment it
    moves, which is the common case once contact is made; a force coming out of
    dead ground gets one bound free. Pinned by a test, both halves.

    A standing order to **hold fire** still wins over the posture: decision 6
    enforces hold-fire even against the player's own click, so it is not to be
    got round by declaring חיפוי. Mechanism:
    [`combat/covering.ts`](src/engine/combat/covering.ts) for where along a
    bound the shot falls, `Game.answerWithCoveringFire` for who may take it —
    one owner, reached from all three triggers, rather than three copies of the
    rule at three call sites.

19. ✅ **Morale (מורל) and suppression (דיכוי)** — the shape given by the author
    on 2026-09-22, built the same day. **The document has no morale at all**:
    not מורל, not שבירה, not דיכוי, not a table. So the *shape* below is his
    (✅) and **every number is ours** (⚠️), all of them in one file,
    [`data/morale.ts`](src/engine/data/morale.ts), and on
    [balance.md](docs/balance.md). A module like the others: `morale: true`
    on `GameOptions` (and in a scenario spec). Without it a game plays exactly
    as before — no extra draws, no slower forces, no worse aim — and 432
    existing tests passed untouched to prove it.

    What he set:

    - ✅ **Six traits per soldier**, 1–10: strength, intelligence, wisdom,
      agility, charisma, luck. (Drawn as the rounded-up mean of two d10, so most
      men are average — ⚠️ ours.) Only wisdom, luck and a leader's intelligence
      and charisma do anything yet; the rest are ruled in decision 69, not yet built.
    - ✅ **Leadership = intelligence + wisdom + charisma**, for leaders only: a
      squad's first man is its squad leader, a command group's is its
      commander. A regular soldier has no leadership.
    - ✅ **A starting pool between the scenario's minimum and 100.** The minimum
      is the force's `motivation` (poor 40 · low 50 · normal 60 · high 70 ·
      fanatic 85 ⚠️), and the draw is the mean of two, so most men start
      mid-range.
    - ✅ **A live leader bonus, up to battalion.** Not added to the pool at the
      start: it is recomputed every time it is read, so it disappears the moment
      the leader is lost or out of reach. Each leader whose reach covers the man
      adds leadership ÷ 3, halved for each link already counted below him, capped
      at ±15 (⚠️). A squad leader covers his squad; a command group's commander
      covers every lower echelon of his side within the every-turn band of the
      פו"ש table (300 m platoon, 500 m company; 1000 m battalion ⚠️). **A broken
      leader counts against his men.**
    - ✅ **Out of every leader's reach, half the charisma** (1–5) of the most
      charismatic comrade within 50 m (⚠️ the radius), and never his own.
    - ✅ **Thresholds on effective morale** (pool + leader bonus − what
      suppression is doing to his nerve): **≤ 50 wavering**, tested every 3 turns
      (⚠️ the interval); **≤ 30 shaken**, tested every turn; **≤ 10, or a failed
      test: broken.** A broken soldier keeps his head down: he does not shoot.
    - ✅ **Losing a commander hits hard**: −15 when a man's own squad leader goes
      down, −10 when a commander whose reach covered him does, on top of the
      bonus that vanishes with him.
    - ✅ **Aggregation at higher echelons**: a force's morale is its men's. The
      same rule reads a squad or a company fielded as one force.
    - ✅ **A separate suppression layer.** A force-level count, added the moment
      fire arrives (a burst 10 + 5 per hit, ×1.5 from a sustained MG; shells 25,
      an RPG 15–30, a charge 20, an assault 30 ⚠️) and **halved at every end of
      turn**. ≥ 15 **suppressed**: half pace (the same slowing as the
      document's under-fire rule, never both), three-quarter accuracy, −5 to
      nerve. ≥ 40 **pinned**: moves only to withdraw, half accuracy, −10.
      Because it lands with the fire, **firing first matters**: a squad shot at
      early in the fire phase shoots worse later in it.
    - ✅ **States, not numbers, on screen**, and only one's own. The enemy is
      shown behaviour — a force running, or giving itself up — and only one it
      is **watching that turn**: a contact refreshed this turn with the
      knowledge model on, a line of sight without it. The engine decides that
      once, in the report's `seenBy`, and the live log and the debrief both
      read it — so a force the side never found cannot be named by its rout.
      Its men's traits and pools, its motivation, experience and suppression
      are stripped from the side's view of it (`outsideView`), and a stale mark
      shows no rout.
    - ✅ **Recovery is hard and capped: the pool of will.** Every loss takes the
      ceiling a man can recover to down by half of it (⚠️ the share), so at best
      half of what a fight takes ever comes back, and **a pool that reaches the
      bottom is dry — broken for good, never rallied.** A quiet turn gives back
      2, a turn well clear of the enemy 4, drawing blood 3, putting an enemy force
      out 6 — never past the ceiling.
    - ✅ **A broken man can be rallied by a leader, and it is hard.** Chance =
      2 × leadership + experience − 15 per earlier rally − 20 under fire (⚠️):
      about one in three at average leadership the first time, almost never the
      third. His own squad leader can try; a commander must **come to him**
      (within 50 m ⚠️). Nobody rallies a man with the enemy on top of him.

    What the author accepted from the comparison with other games (✅ that they
    are in; ⚠️ every number):

    - **Tests triggered by events** (Battle Brothers, XCOM) as well as by the
      clock: a turn that costs a man 12 or more (⚠️) tests him there and then.
      What costs what is in `LOSS` / `GAIN`: fired on, shelled, wounded, a
      comrade hit or down, a friend nearby down, flanked (fire from two
      directions 90° apart, or from outside the sector the force watches),
      outnumbered 2:1 by what it *knows of*, enemy armour in sight with none of
      its own, friends breaking. A light 1d4 hit is priced as the light wound
      it is (−6 him, −1 each comrade), which is what keeps morale from
      out-killing the dice — see *measured* below.
    - **Contagion** (Total War): a friendly force within 200 m routing or
      surrendering costs every man who saw it — a line of sight, not only the
      distance — 8, and each comrade who breaks
      costs his squad 4. Felt at once, tested next turn.
    - **Heroic response** (Close Combat, Darkest Dungeon): a failed test is
      heroism instead of a break on d100 ≤ 2 × luck — luck's only job here. The
      hero is untested for 3 turns, shoots ×1.25, and his squad draws +5.
    - **Morale changes performance** (Steel Division): each man shoots at his
      state's accuracy — wavering ×0.9, shaken ×0.75 — on top of suppression.
    - **Motivation and experience** per force (Combat Mission): experience
      (green · regular · veteran · elite) adds −10 / 0 / +10 / +15 to every test
      and rally, and scales suppression ×1.25 / 1 / 0.8 / 0.7.
    - **Forces break.** Broken men and casualties at half its strength, or its
      standing men averaging ≤ 10, and the force goes: it **routs** to its
      command group (or 200 m away from the nearest enemy if it has none), under
      an order the engine gives it — it takes no orders, fires at nothing, and
      loses 10 more — until enough of it is rallied, when it holds where it is.
    - **Cornered** (ASL's desperation morale): a force that breaks with an enemy
      within 50 m **surrenders** instead, and its broken men cannot be rallied.
      So the author's three outcomes are placed rather than rolled: a broken
      *man* stops responding; a broken *force* runs, or surrenders where it
      cannot.
    - **Voluntary withdrawal** (Company of Heroes): the `withdraw` standing
      order (נסיגה). The force falls back without firing, can move even when
      pinned, and its men skip the periodic tests — it costs no morale. The
      rout is what waiting too long buys. The command group, driven by hand
      rather than by orders, withdraws the same way: pinned, it may still be
      moved, but only further from the nearest enemy its side knows of.
    - **The side breaks** (Close Combat): two thirds of its fighting strength
      down, broken, routed, surrendered or neutralised (command groups do not
      count), and the battle is over for it — `sideDefeated` says so and the
      log says **נשבר** rather than נוטרל. ⚠️ Both sides can break in the same
      summary step; that is a **draw** (תיקו), ours until backlog 18 says what
      a result is.

    **Mechanism, one owner.** The slow layer is judged once per turn in the
    summary phase (סיכום והתארגנות — the document's turn already has a
    reorganisation step), by `resolveMorale` in
    [`morale.ts`](src/engine/morale.ts). It reads two ledgers kept as fire is
    resolved: which forces were shot at and from where, and every soldier as he
    stood when the turn began. **Casualties are found by comparing the two**,
    whatever caused them, so a new way of hurting a force cannot forget to tell
    morale; a new way of *shooting at* one must still call `noteFire` for the
    suppression and the flank (the bearing is fixed there, where the force
    was when it was shot — a force caught mid-bound is flanked or not by that
    shot, not by where it ended the turn). Every man's effective morale is read
    **before** anyone is tested, so the order forces and men are listed in
    cannot decide who breaks: a squad leader who breaks costs his men from the
    next turn, like any other breaking.

    **Determinism.** The men's traits and pools are drawn from **their own
    stream**, seeded by the game's seed and the force's id, not from the game's
    rng. A recording carries each force as it was added, so a replay does not
    draw them again, and drawn from the main stream every roll after setup
    would have diverged. Tests and rallies draw from the main stream, and only
    when one is actually taken.

    **Measured** (300 seeds, two squads trading rifle fire at 150 m, both
    command groups 200 m back): without morale the loser is neutralised at a
    median turn 12, 4.1 men down. With it, a median turn 11 — **273 of 300 end
    in a rout**, at 2.3 men down and 2.5 broken. The first cut, which charged
    every 1d4 hit as a serious wound, routed a squad at turn 7 with **0.9 men
    down**: morale was out-killing the dice, which is the thing to watch in any
    re-tune. Under a sustained MG at the same range: turn 4 either way, 124 of
    300 routing before the attrition rule gets there.

    Campaigns (✅ the author's word, not built): the pool carries between
    battles and **only rest refills it** — how, is the campaign discussion
    (backlog 16).

20. ✅ **Initiative ties are rolled again** (author, 2026-09-23). The document
    gives initiative as "1ק10 לכל שחקן, תורות בסדר יורד" and says nothing about
    a tie. The engine used to give it to the side listed first, which put RED
    first on 55% of turns (docs/balance.md, *The balance harness*). A tie is
    now rolled again until the sides differ. This changes the number of dice a
    turn draws when a tie comes up, so **a sealed recording made before this
    that crossed a tie fails `verifyRecording`** — the tool doing its job.
21. ✅ **A side with no fighting forces left has lost** (author, 2026-09-23 —
    "a now, we will get back to it later", i.e. until backlog 18 settles
    victory conditions properly). `sideDefeated` used to want *every* unit
    out, command groups included, and a command group with nobody to command
    sits still, is therefore hidden (decision 12), and can be found only
    inside 20 m — so a battle without morale could go silent for ever. It now
    judges the fighting forces, the same exclusion the morale rule's side
    break already made. A side fielding nothing but command groups is judged
    on those.

22. ✅ **The movement table's modifier applies to every direct shot, and
    proportionally** (author, 2026-09-23 — option c). The table gives
    "סיכויי פגיעה לאש אויב" +30% against a force that walked, −20% against one
    that ran. Until now only covering fire read it (decision 18), and read it
    as an addition. Now every direct shot at a force that moved this turn reads
    it, as **×1.3 and ×0.8** on the band — the document's own figures, only
    their application ruled, as decision 7 did for cover. This **overrides
    decision 7's rider** that the movement modifiers stay additive. Added, a
    runner beyond 100 m could not be hit at all (20% − 20%).
23. ✅ **Firing from full cover keeps −30%** (author, 2026-09-23 — option b).
    The document drops a force that fires from full cover to partial (−10%)
    for that turn. That left a defender who shoots back barely protected, so
    it now keeps −30% (`FIRING_FROM_COVER_MODIFIER`). Genuine partial cover — a
    wall, a tree, a position prepared before the battle — stays at the
    table's −10%.
24. ✅ **A prepared defender is steadier** (author, 2026-09-23; ⚠️ the size is
    ours). A force **in position** — it did not move this turn and is behind
    something: the ground, a building, a hole it dug or a position it prepared
    — adds **+15** to every morale test and feels **×0.75** of every loss
    (`PREPARED` in data/morale.ts). A force that gets up to attack leaves it
    behind.

    **Ruling 1 is still on trial.** The author ruled that a defender facing an
    assault returns fire (2026-09-23), with the rate to be settled by
    measurement. It is a switch, `assaultReplyChance` in
    [`data/variants.ts`](src/engine/data/variants.ts), off by default —
    because the rate made no measurable difference (docs/balance.md, *Second
    round*).

25. ✅ **ירי מקביל is the coaxial machine gun — a vehicle's weapon** (author,
    2026-09-23). The document's second direct-fire table (70 / 50 / 20% out to
    700 m) is the gun mounted beside an armoured vehicle's main armament
    (מקלע מקביל). The engine had read it as an infantry "sustained MG" since
    the first commit, and the hotseat offered it to every squad as "מקלע" — so
    a squad could fire at more than twice the rifle table's chance, and a tank
    could not fire its coax at all. Now:
    - infantry fire the נק"ל\מקלעים table only — its own heading already
      includes machine guns — and are refused the other (`NOT_A_COAXIAL_WEAPON`);
    - a vehicle may fire its coaxial gun (a shot, an order, or covering fire),
      or its main gun as before.

    ✅ **One roll a turn, by the gunner while he is fit** (proposed as ours,
    confirmed by the author 2026-09-23): one gun, one man firing it.
    The key stays `sustainedMg`, so recordings still load — but **a recording
    in which a squad fired the MG table now replays that shot as refused, and
    fails `verifyRecording`**.

26. ✅ **A small-arms hit rolls how bad it is** (author, 2026-09-23 — adopted
    after the harness's third round, docs/balance.md). Each hit by small arms,
    the coaxial gun or an assault's fire rolls a **d10 instead of the
    document's 1d4 of damage**:
    - **1–4, a light wound**: the man fights on, 2 points towards the
      document's 8;
    - **5–8, a serious wound**: out of the fight, and bleeding;
    - **9–10, killed**.

    It is one die either way, so the rng is asked as often as before. The
    document's 8-point threshold and its bleeding rule stand under it.
    Explosives kept the document's own dice until decision 27. **Why:** a 1d4 hit against an
    8-point threshold never takes a man out alone, and it scatters a small
    force's fire across a large one to no effect. Each hit is now worth the
    same on 36 men as on 9. At this split the squad fights met every balance
    target (`WOUND_SEVERITY` in data/casualties.ts). This changes every
    battle's outcome, so **any sealed recording made before it fails
    `verifyRecording`**.
27. ✅ **One wound rule for bullets and explosives** (author, 2026-09-23 —
    option A0, adopted after the harness's fifth round, docs/balance.md).
    Every hit that lands on a man rolls decision 26's d10 severity, whatever
    hit him. That covers small arms, the coaxial gun, an assault's fire, a
    grenade, a rifle grenade, a mortar bomb, a shell, a tank round, an RPG and
    a mine. The document's damage dice are no longer rolled against
    infantry. They stay in `data/explosives.ts`, and the vehicle rules still
    use them.
    - **Explosives still hit more men.** Their weight is in the blast table:
      how many men a round catches, and from how far.
    - **Why:** the author's principle is that explosives cause most of the
      casualties in modern war. The sources give 65–78% of wounds since WWII.
      They also show a fragment wound is *less* likely to kill than a bullet
      wound (about 10–20% against 33%). So explosives dominate by how many
      they hit, not by how bad each hit is.
    - **The numbers:** 10 of 12 balance targets. With one mortar bomb a turn
      on the objective, explosives put out 76% of the men in a company
      attack.
    - **Rejected:** a severity shift by die size (option A), and the
      document's dice with a man out at 5 (option B).
    - Every man put out records what did it (`Soldier.outBy`).
    - It changes the outcome of any battle with explosives, so a sealed
      recording of one made before it fails `verifyRecording`.

28. ✅ **One round is one shell** (author, 2026-09-23). An entry in the
    indirect-fire and blast tables is a single shell or bomb, not a
    battery's volley. A battery's mission is several rounds, each scattered
    and each with its own blast. This is how the engine already read it, so
    nothing changed.
29. ✅ **Cover counts against a shell** (author, 2026-09-23 — option a, after
    the harness's sixth round, docs/balance.md). A man's chance of being
    caught by a shell or mortar bomb is ×½ if his force is in partial cover
    and **×⅛** in full. The document's blast table ignores cover. The full-cover
    factor was ×¼ until the author moved it to ×⅛ the same day, to match the
    published lethal areas: a foxhole is ×0.10–0.13 against standing men.
    **The factors are ours**, from those sources, and so is the scope:
    indirect fire only. Grenades, rifle grenades, RPGs, tank rounds and mines
    are unchanged. *Since decision 75 rifle grenades, RPGs and tank rounds
    follow them too.* The figures are `SHELL_VS_MEN` in `data/explosives.ts`.
    - **Rejected:** option b, where only full cover counts.
30. ✅ **The first volley catches men on their feet** (author, 2026-09-23).
    A shell's blast chance is the document's against men standing. Once a
    force has been shelled, its men are down for the next rounds, ×0.36, until
    it moves (`Unit.downUnderShelling`). Everything that lands in the same
    turn, whatever mission or side fired it, lands together and finds the
    men as they were. That is why massing fire into one turn is worth more
    than the same rounds spread over several.
    - Partial cover takes the lower of its own ×½ and the men's posture:
      ×½ on their feet, ×0.36 once down. Under an air burst it counts for
      nothing (decision 31).
    - A mission can fire several rounds (`queueIndirectFire`'s `rounds`),
      each scattered on its own. The live UI calls missions (decision 34).
    - ⚠️ ×0.36 is ours: prone ÷ standing lethal area for a 105 or 155 mm round.
    - Source: the US Army's posture test of the 1970s. 58% of the men were
      standing at the first impact, 29% two seconds later, none after eight.
31. ✅ **Shells can be fuzed to burst in the air** (author, 2026-09-23). A
    mission is fuzed for impact, as the document has it, or for air burst.
    - An air burst is ×1.28 against standing men and ×0.97 against men down,
      because going to ground barely helps.
    - A wall or a fold gives nothing against it.
    - It finds an open hole, full cover with no roof: ×⅝ against impact's ×⅛.
      A dug or prepared position is an open hole.
    - A building is a roof, and stays ×⅛ (`underRoof` in `terrain.ts`). So
      is a position prepared before the battle in full cover (author,
      2026-09-23: prepared positions have overhead cover). A hole dug during
      the battle is open.
    - It does nothing to a vehicle's tracks.
    - ⚠️ Every factor is ours. They come from the lethal areas of a 155 mm
      round (standing 971 → 1,240 m², prone 346 → 939 m²) and from FM 7-90:
      a proximity fuze is five times as effective against open positions.
      The two sources disagree on open holes. We followed FM 7-90, which is
      what the author agreed to.
    - The engine and the harness take a fuze (`queueIndirectFire`'s `fuze`).
      The live UI offers the choice when a side calls for fire.

    Decisions 29–31 change the outcome of any battle in which a shell lands on
    men, so a sealed recording of one made before them fails
    `verifyRecording`.

32. ✅ **Accuracy is a CEP, walked onto the mark by adjusting fire** (author,
    2026-09-23; after the harness's ninth and tenth rounds, docs/balance.md).
    This is **in place of the document's dispersion table**, which stays
    transcribed in `data/artillery.ts` but is no longer rolled.
    - A round scatters as a circular normal. The CEP is the weapon's
      first-round figure, halved by each earlier *observed* round of the same
      side's same weapon within 100 m of the aim, down to the weapon's best
      (`INDIRECT_ACCURACY`, `cepAfter`).
    - Artillery is **270 m to 50 m** (the author's 50–270 m, from the sources
      for unguided 155 mm at range). A mortar is **100 m to 25 m** (a 120 mm
      bomb is 76–136 m unadjusted; the 25 m is ours).
    - Once a round is seen to land within **50 m** of its aim, the side is
      **on the mark** there (`Game.isOnTheMark`): anything it fires within
      100 m of that point fires at the weapon's best. It does not follow a
      moving aim beyond that.
    - **Registered targets** (`GameOptions.registeredTargets`, recorded) are
      points a side planned before the battle. Its guns start on the mark
      there: a defender's fires on its approaches.
    - ⚠️ The 50 m and the 100 m are ours, from the doctrinal "fire for effect
      within 50 m of the adjusting point".
33. ✅ **Adjusting needs an observer** (author, 2026-09-23). A round teaches
    the guns only if its side sees it land: one of its forces in the fight
    within 2,000 m with a clear sight line to the burst, smoke included, or a
    UAV over the target (`observes` in `game.ts`). A force that is out,
    routing or surrendered watches nothing for its side. Fire nobody sees stays at first-round
    accuracy. Killing or blinding the observer is how to stop it walking in.
    ⚠️ The 2,000 m and the 3 m burst height are ours.
34. ✅ **At company and below, fire support is assigned missions** (author,
    2026-09-23). A side is given so many fire missions of each weapon
    (`GameOptions.fireSupport`), each firing a set number of rounds for
    effect, by default **6 for artillery and 12 for a mortar** (decision 36,
    `DEFAULT_ROUNDS_FOR_EFFECT`). A mission called
    (`Game.callForFire`) runs itself:
    - one round to adjust, waiting to see where it lands before the next, until
      one is seen on the mark (decisions 32–33) — a mortar adjusts every
      second turn, artillery every third;
    - then its rounds for effect, all landing together; then it is spent.
    - It goes straight to effect on a registered target, when nobody of the
      side can see the target, or after 4 adjusting rounds (ours).
    - **Check fire** (`Game.checkFire`) stops a side's missions and its rounds
      not yet landed: an attacker lifting its fires. A mission stopped is
      spent.
    - A side on missions cannot fire outside them (`queueIndirectFire`
      refuses it). A side left out of `fireSupport` is not rationed.
    - **Ammunition** is the battalion's and above, set by the mission's
      parameters (backlog 12). It is not built.
    - The debrief narrates a call for fire, and the live UI calls one: one
      call a side a turn (decision 8's UI limit), and a weapon with a mission
      in hand takes no other call until it is done or checked (a section or a battery fires one mission at a time — the UI's
      rule and the harness's, not the engine's).
    - Why 6 was the first default: a 6-gun battery's single volley.
      Decision 36 split it by weapon.
35. ✅ **Counter-battery fire exists only for guns on the map** (author,
    2026-09-23). Mortars are on the map at **company and above**, artillery at
    **battalion and above**. On the map they are units, and can be found and
    fired on; that arrives with echelon scaling (backlog 3). Off the map there
    is no counter-battery fire. Today every game is off-map for both, so
    there is none.
36. ✅ **Rounds for effect by weapon: 6 for artillery, 12 for a mortar**
    (author, 2026-09-23, after the tenth round). Artillery's 6 is a 6-gun
    battery's single volley. A mortar's 12 is four bombs a tube from a 3-tube
    section, nearer FM 7-90's "should seldom consist of any less than five
    rounds for each mortar" (1992, App. B, p. B-9). In balance, a company's 2:1 attack with mortars at 6 won 20%;
    at 12 it wins 47–56%, in the 30–70% target band (balance.md, *Tenth* and
    *Eleventh round*).
    - An allotment may still set its own (`FireAllotment.roundsForEffect`).
      The game writes the number into each allotment, so a recording carries
      what it was played with.
    - A call for fire journals its rounds for effect, so a replay fires what
      was fired whatever the default has become. A recording made before
      this decision carries no number, and replays at the 6 it was played
      with.
37. ✅ **Who may call fire: mortars at company and above, artillery at
    battalion and above** (author, 2026-09-23, after the eleventh round;
    *amended by decision 95: a company calls what its superior echelon
    allots it*).
    Below that a fight has no indirect fire, and no smoke from the tubes: a
    grenade's smoke is the squad's own. It is who may *call* a weapon, not
    whether its guns are on the map (decision 35).
    - The echelon is the one the side's player commands
      (`GameOptions.commandEchelon`). Undeclared, it is the highest echelon
      of the side's forces on the map (`Game.commandEchelonOf`). A harness
      battle declares it, since a company's defending platoon may be the only
      one of its company on the map.
    - `callForFire`, `queueIndirectFire` and `deploySmoke` refuse a weapon
      the side may not call (`Game.mayCall`, `FIRE_SUPPORT_MIN_ECHELON`). So
      does an allotment or a registered target made for it: at once when the
      echelon is declared, and when the first turn begins when it is read off
      the forces. A force that is out still counts toward the echelon: losing
      the company's command group does not make its player a platoon
      commander.
    - **Why:** in the harness, any indirect fire swamps a squad or a platoon
      fight (two mortar missions take a prepared position at 1:1 82% of the
      time), and mortars alone balance a company attack.
    - **Both demo battles are platoon fights, so neither side has indirect
      fire there any more.** The live UI offers only what a side may call.
    - Recorded (`fireSupportByEchelon`). A recording made before the rule
      reads it as off, so the fire it called is still allowed on replay.
38. ✅ **Mission planning: registered targets, observation posts and
    alternate positions are the player's to set before the battle** (author,
    2026-09-23). They are command decisions, taken in mission planning, on
    turn 0 (`Game.planning`), and journalled like any other action.
    - **Registered targets** (`Game.registerTarget`). The attacker registers
      targets as the defender does. A player registers them for their own echelon
      and the one below. There is no artillery for platoon or squad
      (decision 37). A target is registered where the player expects the enemy
      and tells them nothing about whether it is there. At brigade and above a
      player registers for two echelons below, on the enemy's estimated
      positions, still without revealing the fog of war (not built: there is
      no brigade yet). The side's guns start on the mark there (decision 32).
      At most **6 a weapon** (`MAX_REGISTERED_TARGETS_PER_WEAPON`) is
      ours.
    - **Observation posts** (`Game.designateObservationPost`). A force set as
      an OP that stays put sees a force *on the move* out to **1,000 m**
      (`OBSERVATION_POST_RANGE_M`, ours), against the document's 300 m. A
      hidden force it looks for like anybody else, in the 20 m band. Moving
      or firing ends it at once (`watchingAsPost`). It is a force, not men detached from one. Not a
      vehicle. The squad drill leaves a command group that is an OP where it
      stands.
    - **Alternate positions** (`Game.prepareAlternatePosition`). One per
      force, prepared as its first position was (partial if it had
      none), and more than 25 m from where the force stands — a position
      prepared underfoot would be cover for nothing. Any force of the side
      within 25 m of it holds that cover, the turn it arrives; not a vehicle,
      and not the enemy. The drill's displacement goes there when there is
      one. **There is no upper bound yet**: an attacker may prepare one on the
      objective. A question for the author.
    - **The numbers** — 6 targets a weapon, 1,000 m, one alternate a force,
      25 m, partial for a force with none — were ours; **the author accepted
      them on 2026-09-23, to be tested when the artillery is balanced** at
      battalion (backlog 3), with the open questions: how far an alternate
      position may be, whether one mission in hand a weapon is a rule, and
      why displacing still hurts the defender.
    - **Binoculars and UAVs** are for a later stage (backlog 4).
    - **The live UI** has a planning stage before the first turn (see the
      Stage 2 section above). The company battle on Tel Azeka
      (`telAzekaCompany`) is the one where fire can be registered and called.
    - An OP needs the knowledge model (`trackIntel`): without it a side sees
      by a flat radius and the OP changes nothing. Every battle in the app
      plays with it.
39. ✅ **The caller chooses: adjust fire, or fire for effect at once**
    (author, 2026-09-23, after the twelfth round). `callForFire`'s `method`:
    - `adjust` (the default, and what decision 34 did alone): single rounds
      walked onto the mark while the side can see them land, then the rounds
      for effect;
    - `effect`: every round for effect at once, at whatever accuracy the guns
      have there — their best on a registered target or a mark earned,
      first-round otherwise.
    - A registered target goes straight to effect either way, and so does a
      call nobody of the side can see, as before.
    - **Why:** decision 34 let the engine choose, and it adjusted exactly when
      the side could see — against a moving attacker, the slower method. With
      observation posts the defender's missions were observed, adjusted, and
      were spent before the assault (company 2:1 attack 46% → 83%). With the
      choice, OPs and fire for effect meet all four company targets
      (balance.md, *Thirteenth round*).
    - The player chooses in the live UI (`שיטה`). For a simulated lower
      echelon, Jev will (backlog 15).
    - Journalled only when `effect`, so a call from before reads as the
      adjusting it was.
40. ✅ **A turn is 60 seconds** (author, 2026-09-28). The document never
    said. `TURN_SECONDS` in [`data/lethality.ts`](src/engine/data/lethality.ts).
    It is what lets a rate in the rules be read against a rate in the sources
    — rounds a minute, hits a minute, losses a minute — and it is the time
    basis of [docs/validation.md](docs/validation.md). The document's movement
    (50 m a turn walking, 100 m running) reads as tactical movement in bounds
    at this scale. Nothing else changed with it: no rate was rescaled.
41. ✅ **Blast and the tank gun from published data** (author, 2026-09-28:
    "adapt our table to what is acceptable in research"). The document's
    blast bands reached men 50–200 m from a round at 25–70% each; published
    lethal areas reach a few tens of metres. On a squad in the open, a round
    anywhere within 50 m put out **3.5×** (155 mm) to **20×** (40 mm grenade)
    the men its lethal area predicts. Now, with `GameOptions.lethality`
    `research` (the default):
    - **Each weapon's blast bands are derived from its lethal area** against
      standing men (`LETHAL_AREA_M2`): the share of a force's 25 m-radius
      footprint the lethal area covers, divided by the 0.6 of hits that put a
      man out, in 10 m rings. The bands give the lethal area back exactly —
      a test integrates them. Posture, cover and fuze scale them as before
      (decisions 29–31).
    - **Against men only.** A vehicle is reached, and a tank round or a
      charge connects with it, by the document's bands, under either setting.
    - Artillery **971 m²** (155 mm), mortar **476 m²** (81 mm, ours: scaled by
      the published casualty radii), tank HE **390 m²** (ours: a 105 mm
      shell's), rifle grenade **79 m²** (40 mm, 5 m radius), RPG against men
      **154 m²** (ours, unverified). A shell on the point is about as deadly
      as before; it stops reaching at about 40 m instead of 200.
    - **The tank gun hits 90% to 2,000 m, 50% to 3,000 m** (modern fire
      control; the 3,000 m band is ours), where the document stopped at
      1,500 m with 90% only to 300 m.
    - Unchanged, and why, on [docs/validation.md](docs/validation.md): small
      arms and the coaxial gun (no source gives a per-minute rate to set them
      by), the RPG against armour and the wound roll (they agree with the
      sources), the hand grenade and the charges (not researched).
    - The document's tables stay verbatim in `data/explosives.ts`;
      `lethality: "document"` plays them. A recording made before the
      decision carries no `lethality` and replays on them.
    - **What it moved:** without a fire plan, explosives now put out about 4%
      of the men in a company attack (was 23–31%); with the mortar plan, 13–31%
      (was 46–76%). The principle that explosives cause about 75% of losses
      now has to come from the **volume** of fire, not the reach of one round
      — a question for the balance pass (docs/validation.md, *Open*).
42. ✅ **Rates of fire: a range, drawn each turn, lower as a crew tires**
    (author, 2026-09-28). First cut the same day at the published rates, and
    revised: "these are firing range numbers — no tank fires 5 rounds a
    minute." Under `lethality: "research"` (`RATE_OF_FIRE` in
    [`data/lethality.ts`](src/engine/data/lethality.ts)):
    - **Each weapon has a low rate and a high one.** The low is the lowest
      figure there is (the document's where it gave one) and is the
      **likeliest**; the high is the highest published rate, the **outlier**:
      tank gun 1–7, rifle grenade 1–7, RPG 1–6, mortar 3–30 a tube,
      artillery 2–5 a gun (5 since 2026-10-03: the M777A2's maximum).
    - **What a crew fires in a turn is drawn**: a geometric tail above the
      low rate, each round above it 0.6 as likely as the one below for a fresh
      crew and 0.15 for a tired one (`TAIL_WEIGHT`, ours). A crew goes from
      fresh to tired over **10 turns of firing** (`FATIGUE_TURNS`, ours). A
      fresh tank crew averages 2.3 rounds a minute, a tired one 1.2.
    - A direct-fire launcher fires its drawn rate in one action, each round
      rolled to hit, and stops when its target is down. A fire unit (3 tubes,
      6 guns) lands its tubes × its drawn rate a turn, and a mission's rounds
      for effect beyond that land on the turns after; the fire unit tires with
      the turns it has fired.
    - Under `document` nothing changed: one round, no ceiling, the same rng
      draws. `turnsFiring` is kept only on the research figures.
    - Nothing counts ammunition (backlog 12).
43. ✅ **Calibrated to 75% of losses by explosives — a 60–80% range since
    decision 81** (author, 2026-09-28: "I
    want the numbers to reflect 75% HE casualties"; the sources give 72–78%,
    docs/validation.md). **The 75% is for battles on real ground** (author,
    2026-09-30): the tel meets it (73–77%); the flat harness, where a scouted
    attack closes to rifle range in the open, gives about 51% and is not held
    to it. Measured, not argued: with the rates of decision 42
    the share of explosives stayed at 13–31%, and the fire's **volume** and
    the rifle's **deadliness** were what moved it. Under
    `lethality: "research"`:
    - **Small arms hit a third as often** (`SMALL_ARMS_COMBAT_FACTOR`): men
      under fire hit 7–10 times less than in trials (Rowland 1987); ⅓ is the
      smallest factor that reaches the target, the table's figures not being
      trial figures either. The coaxial gun and the assault keep their tables.
    - **A mortar mission fires 24 bombs for effect** (`RESEARCH_ROUNDS_FOR_EFFECT`),
      8 a tube from a 3-tube section, where decision 36 gave 12 — FM 7-90
      asks a light section's FFE to "seldom consist of any less than five
      rounds for each mortar". Artillery stays 6.
    - **The fire it was calibrated on** is a company's mortar section on
      call all battle: twelve missions a side, fired for effect at once
      (`CALIBRATED_FIRE_PLAN`, `npm run balance -- --fires calibrated
      --defender-fires calibrated`). There explosives put out **82%** (3:1
      attack) and **77%** (2:1) of the men, and the 2:1 attacker wins
      **63%**, inside its 30–70% planning target.
    - **The company battle on Tel Azeka plays it**: twelve mortar missions a
      side (author, 2026-09-28; it had 4 and 3) — until decision 93 re-based
      the tel's battles on doctrine's mortars.
    - **Where it does not reach 75%**: a battle with little fire — the
      harness's default of one bomb a turn (19–21%) — and every platoon
      battle, which has no indirect fire (decision 37); its explosives are
      its squads' grenadiers (decision 44). The share follows the fire a
      battle is given, as it does in the sources.
44. ✅ **A side gives up at the historical breakpoints** (author,
    2026-09-28: "adapt the morale to historical rules of thumb"). An attack
    stops at about 20–25% losses and a defence cannot hold at about 40% (the
    Dupuy Institute; US doctrine calls a unit destroyed at 30%); ours broke at
    44–78%. On the research figures a side breaks when this share of its men
    are down, broken, or in a force that fled (`SIDE_BREAK_BY_POSTURE`):
    **30% attacking, 60% defending** (40% and 50% since decisions 66 and 49), where decision 19 gave two thirds to
    both. The shares sit above the losses they stand for because broken and
    fled men count too; measured, an attacker gives up at a median **16–25%
    casualties** and a defender at **42–50%**, and the 2:1 company attack
    with fire support still wins **61%**. 55% for the defender came closer to
    40% and let that attack win 78%.
    - **Who attacks is said, not guessed**: `GameOptions.attackers` (a side
      not named defends; both, in a meeting engagement), carried by the
      recording and set in each scenario spec (`"attackers": ["BLUE"]`).
    - Still morale, not a fixed casualty rule: broken and fled men count, and
      a force still breaks by its own pool (the peer-reviewed work warns
      against a fixed breakpoint — Helmbold 1971, Wainstein 1986).
    - The squad drill's **grenadiers** arrived with it (author, same day): one
      40 mm launcher for every four men still fighting, firing rifle grenades
      at the squad's target inside 100 m alongside its rifles
      ([`app/drill.ts`](src/app/drill.ts), ⚠️ ours). They are a platoon
      battle's own explosives: 22–36% of its losses, against 75–80% where a
      company's mortars are on call — most explosives come from higher
      echelons, as the author expected.
45. ✅ **A rout counts by its casualties, and a player's squads fire their
    grenadiers** (author, 2026-09-28, after a playtest of all three
    battles). In the demo one tank round put 3 men of a squad out and broke a
    fourth; the squad routed, a routed force counted **whole** against its
    side (decision 19), and BLUE's attack was over at 3 casualties of 24 —
    12%, where decision 44's rule of thumb is 20–25%. On the research
    figures:
    - **A routed force counts only its men down or broken** towards its
      side's breakpoint. A surrendered or neutralised force still counts
      whole. Replayed, the demo now fights on to turn 7 and ends at 8 of 24
      really lost; in the harness a losing attacker's casualties at the break
      rose from a median 19% (p10 14%) to 22% (p10 17%) in the platoon 2:1
      attack, and the calibrated 2:1 company attack wins 56% (was 61%).
    - **A player's squad fires its grenadiers with its rifles**, by the same
      rule as the drill (`fireGrenadiers`, `SQUAD_GRENADIERS` in
      [`app/drill.ts`](src/app/drill.ts)): one 40 mm launcher per four men
      still fighting, inside 100 m. Until now only the drill's squads had
      them. The log tells the firer rounds, hits and the chance, and the
      target what landed on it.
    - On the document's figures a rout still counts whole, as decision 19
      set it.
46. ✅ **Hand grenades: every man throws his, and each is an M67** (author,
    2026-09-28). They caused 1–3% of the losses: an assault threw two for
    the whole squad (the drill) or 0–3 (a player), each 30% to hit one man.
    On the research figures:
    - **An assault's grenades are counted a man**: every man still going in
      throws up to the two he carries (`GRENADES_CARRIED`). The drill throws
      one each; a player picks 0, 1 or 2 a man (`רימונים ללוחם`).
    - **Each grenade is a blast** on the defender's position, of the M67's
      lethal area — its 5 m killing radius, **79 m²**, the same criterion as
      the 40 mm's (`LETHAL_AREA_M2.grenade`). One grenade puts out 0.39 men
      of a squad in the open, as its lethal area predicts (0.36). A nine-man
      assault's grenades put out about 3.5 men, beside its fire's 3.8.
    - The self-hit was the document's 5% a grenade, so a squad's own
      grenades wounded it about four times as often — see decision 47.
    - **What it moved:** explosives' share in the platoon battles rose from
      22–37% to 30–40%; company battles moved a point; the calibrated
      company battles did not (83%, 78%; the 2:1 attack wins 56%).
    - On the document's figures a count is for the force and each grenade
      30% to hit one man, as before.
47. ✅ **A grenade wounds its own side 1.5% of the time**, on the research
    figures (author, 2026-09-28), where the document gives 5%
    (`RESEARCH_GRENADE_SELF_HIT`, ours: no published rate was found). With
    every man throwing (decision 46), 5% wounded a squad's own men four times
    as often as before; at 1.5%, over 60 battles, 16 → 5 in the platoon 3:1
    attack, 8 → 2 in the 2:1, 18 → 4 in the company 2:1 — about what it was
    when a squad threw two. The grenades still catching someone did not
    change (36, 24, 100).
48. ✅ **A prepared position is dug in with overhead cover, and a squad left
    at half strength is not a squad lost** (author, 2026-09-28).
    - **Prepared positions start in full cover**, not partial: the Tel Azeka
      specs set `baseCover: "full"`, and it is the harness's default
      (`--prepared-cover partial` for the old). A defender that stays put
      dug itself to full cover by turn 7 anyway, so small arms met the
      same cover; the difference was overhead cover against shells, and the
      first turns — until decision 50 slowed the digging.
    - **On the research figures, a force the attrition rule neutralised
      counts only its men down or broken** toward its side's breakpoint, as
      a routed one does (decision 45). A surrendered force still counts
      whole; on the document's figures, all three count whole.
    - **What it moved** (calibrated company battles, 100 a cell): the 3:1
      attack wins 87% (was 95%), 75% by explosives; the 2:1 attack wins 2%
      (was 56%), 69% by explosives. Full cover alone takes the 2:1 to 7%.
      The 2:1 attack's 30–70% target (decision 44) is lost; open for the
      author.
    - **Mortar ammunition**: a sweep of missions × rounds (validation.md)
      found that more than about 8 missions a side are never fired in a
      company battle, and rounds a mission matter more than missions. No
      bomb count was added; the mission allotment is the limit.
49. ✅ **A defender gives up at 50%, not 60%**, on the research figures
    (author, 2026-09-28; `SIDE_BREAK_BY_POSTURE.defending`). Swept from 60%
    down to 35% (validation.md): at 50% defenders break at a median 33–49%
    casualties, centred on the rule of thumb's 40%, and the calibrated 3:1
    company attack wins 95% at 75% explosives. The 2:1 attack on a dug-in
    position wins 8%, which is accepted — doctrine asks 3:1 — and decision
    44's 30–70% target for it is dropped. Lower settings bring the 2:1 back
    only by making the 3:1 a walkover (91–95% explosives) and defenders
    quit under 30%.
50. ✅ **Digging in takes minutes, not turns**, on the research figures
    (author, 2026-09-28: "research dig-in times and adapt them";
    `RESEARCH_DIG_IN`). After the 3 turns before the tools come out, a force
    that stays put reaches **partial cover in 30 minutes** (a hasty prone
    shelter, about ½ m deep — FM 21-75, FM 5-103; the time ours) and **full
    cover in 90** (a rifleman's foxhole: the US Army's FM 5-15, 1944). It
    never digs overhead cover — hours of work (FM 5-103) — which only a
    position prepared before the battle has (decision 48). The document's
    clock (full cover in 7 turns) stays for `lethality: "document"`.
    - **What it moved**: a 2:1 company attack without mortars now wins 59%
      against a hasty defence and 8% against a prepared one (both were 8%);
      with a mortar section, a hasty defender is lost (100%). Prepared
      defences and `npm run validate` did not move (validation.md).
51. ⚠️ **Neither side knows exactly where the other is** (author,
    2026-09-28: "the blue and red won't know exactly where the other side
    is and the pre-planned fires won't be accurate"). Two halves:
    - **A sighting carries location error** (`GameOptions.locationError`,
      [`data/locationError.ts`](src/engine/data/locationError.ts)). A contact
      is where its observer judged the force to be: off along the sight line
      by **20% of the range** and across it by **10 mils** (standard
      deviations), never under 5 m. An observation post's range card halves
      the range error, and a UAV is off by 15 m whatever the range. A force
      that stays put and is seen again is placed better, the estimates
      weighted by how good each is — each observer adding to it at most once
      a turn, since the same eye seconds later makes the same mistake. One
      that has made a bound since is placed afresh, even back where it stood.
      The debrief tells an enemy's bound without where it went. The
      side's map draws every enemy at its report, even one in sight this
      turn. Fire still resolves on the truth, so a mission called on a report
      lands around where the force was judged to be. The error is drawn
      from its own seeded stream, so it moves no other roll. It is on in
      every scenario (the spec's `locationError`, default on), off in a
      game that does not ask for it, and read as off in a recording made
      before it.
    - **The test players plan their fires on an estimate.** The harness's
      attacker used to register its fires on the exact centre of each
      defending position, and the smart attacker built its fire plan
      around it. Now both use where the attacker's start line would judge
      the position to be, by the same figures (`--planning-error`,
      `PLANNING_ERROR`). The harness's defender registers its approach
      points off the line the attacker really takes, by the same share of
      the distance.
    - **Why the figures:** troops' range estimates by eye err by 20% or
      more (Armored Medical Research Laboratory, 1945), and a compass by
      10–17 mils. Doctrine's target location error categories put an
      observer with map and compass at CAT IV–V (31–305 m). The 5 m floor,
      the post's halving and the UAV's 15 m are ours. The fusion of
      repeated sightings is ours too, and optimistic: one observer's
      errors are not independent from minute to minute. Sources in
      [docs/validation.md](docs/validation.md), *Where the enemy is*.
    - **What it moved** (calibrated company battles, 300 a cell,
      [balance.md](docs/balance.md), *Fourteenth round*): the 3:1 attack
      falls from **95% to 20%**, and the 2:1 from 7% to 0%. It is almost all
      the fire plan: location error alone moves neither attack more than
      2 points. An attacker firing on a plan off by 5% of the range already
      wins only 66%. Adjusting fire does not bring it back, because an
      adjusted mission walks its rounds onto the point it was given, and
      the dug-in defender is not seen in time to give it a better one.
    - ⚠️ **What still gives the true range away:** fire resolves on the
      truth, so a firer's hit chance (in its log line) and an "out of range"
      refusal read off the true range band, not the estimate. Accepted for
      now — the shooter's own sight picture is not what this rule is about.
    - **Open for the author:** with this, 3:1 no longer wins against a
      prepared platoon under the plain drill, which breaks the design
      principle. What should give the attacker the defender's location
      before the assault? Reconnaissance, observation posts for the
      attacker (decision 38 gave them only to the defender in the harness),
      UAVs (backlog 4), or more fire. The 20% itself is also open: a
      position that has been reconnoitred is known better.
52. ⚠️ **Reconnaissance before the attack** (author, 2026-09-29: "let's see
    how sending recon affects this — the use of recon is a lesson worth
    teaching"). Nothing new in the rules: a player already has scouting
    (decision 12), hold fire (decision 6) and standing orders. What is new is
    that the test players use them, so the lesson can be measured:
    - **The drill** (`SquadDrill.recon`, `--recon N` in the harness): the N
      squads nearest the objective go ahead scouting, on hold-fire, while the
      rest of the attack waits at its start line. It is released when the
      side has found something, when the scouts reach the objective, or when
      none of them is left. The scouts then lie up and watch without firing,
      so what they found stays on the map and the guns have eyes.
    - **The fire plan waits for them** (`--fires calibrated-wait`, or
      `wait=on`): the attacker's mortars fire only on what the side has
      seen, never on the planned estimate. The fires lift on the main body's
      approach, not a scout's.
    - **The smart attacker** does the same through the UI (`RECON=1`).
    - **What it moved** (balance.md, *Fifteenth round*; fires planned on an
      estimate, location error on): against the plain drill's defender,
      which opens fire at 400 m, one scout squad with the guns waiting takes
      the 3:1 attack from **20% to 59%**. Two scouts give 33%, three 12%:
      more men out in front is more men under the defender's fire, and they
      count toward the attacker's breakpoint. Waiting while firing on the
      estimate anyway gives 37%. The 2:1 attack stays lost (0–6%).
    - **In the browser it did not pay** (validation.md): the smart attacker
      with `RECON=1` won the 3:1 scenario 1 of 8 (2 of 8 without), and the
      2:1 1 of 8 (2 of 8). Its scout found the defence every time and lost
      6–8 of its 8 men doing it, but the mortars firing on its reports hurt
      the dug-in defence no more than fire on the estimate had. Why the
      harness and the browser differ is not yet traced.
    - **Against a defender with fire discipline it does not work** (the
      Western drill, which holds fire to 200 m): 7% without recon, 1% with.
      The scout walks to 250 m and never sees the dug-in position, because
      a force holding still is found only inside the document's 20 m band.
      The defender's mortars see the scout and destroy it without giving
      anything away, and the main body then goes in blind.
    - **Open for the author:** recon here works only by drawing fire. A
      real patrol finds a position by watching it, with optics, from
      hundreds of metres. The 20 m band is the document's (the movement
      table's hidden-enemy row), and binoculars are backlog 4. Should a
      force that stops and watches, or has binoculars, find a still force
      further out than 20 m? That is the rule that decides whether ground
      reconnaissance can be taught.
53. ⚠️ **A force in position finds a still enemy beyond 20 m** (author,
    2026-09-29: "let observers find a still enemy further than 20 m";
    `GameOptions.stillDetection`, `STILL_DETECTION` in
    [`data/concealment.ts`](src/engine/data/concealment.ts)). The
    document's 20 m band is in its **movement** table: what a force turns up
    as it goes. A force that has not moved this turn now finds a still enemy
    out to **300 m** (the table's visible band), **600 m** from an
    observation post. Its chance is the one it has inside 20 m (cover,
    camouflage, scouting and sector as before), falling off in a straight
    line to nothing at the edge. A force on the move keeps the 20 m.
    - **Why these figures:** the US Army's camouflage trials (Natick, 2009,
      913 observers) put the range at which half the observers pick out a
      camouflaged soldier at a few hundred metres. The 300 m, the 600 m and
      the straight line are ours.
    - It rolls for more pairs of forces, so it is a recorded option: on in
      every scenario (the spec's `stillDetection`, default on),
      `--still-detection` in the harness, and read as off in a recording
      made before it.
    - The drill's scouts can now **bound and observe**: halt `watchTurns`
      turns after each 50 m bound (`--watch N`, `WATCH` in the smart
      attacker).
    - **What it moved: almost nothing** (balance.md, *Sixteenth round*).
      The rule is symmetric, and the defender has more eyes and the mortars.
      A scout halted 300 m out is seen by five defending forces as easily as
      it sees them, and is shelled before it finds anything. Against the
      Western drill the 3:1 attack stays at 1%.
    - **What would move it: optics.** As an experiment only (not in the
      code), a halted scout that sees as far as an observation post (600 m)
      takes that 3:1 attack from **1% to 42%**. Against the plain drill,
      which gives itself away at 400 m anyway, the same change lowers it
      (64% → 35%): the scout finds the position sooner but from twice as far,
      so its report is twice as far off. So the lesson "recon observes
      before it is observed" needs the scout to out-see the defender:
      binoculars (backlog 4). **Open for the author**: should a scout (or any
      force told to scout) carry binoculars that give it an observation
      post's 600 m against a still force, and should that come with a longer
      look (more turns halted) to sharpen the report?
54. ⚠️ **Scouts carry binoculars, and a longer look sharpens a report**
    (author, 2026-09-29: "yes, give scouts binoculars and let a longer look
    sharpen it"). Two recorded options, on in every scenario:
    - **`GameOptions.binoculars`**: a scouting force that has halted (not
      moved, not fired this turn) watches as an observation post does: a
      still enemy to 600 m, a moving one to 1,000 m, and half the eye's
      range error (`lookingThroughBinoculars`).
    - **`GameOptions.keepEyesOn`**: a force in position keeps its eyes on a
      still enemy its side holds fresh (seen this turn or last), within its
      reach and sight, without rolling to find it again. Each turn's look
      is one more estimate, one per observer per turn (decision 51), so a
      report watched for n turns is √n times sharper. A force that moves
      is placed afresh.
    - **The map rings each enemy mark** with the circle it is inside half
      the time (1.18 standard deviations), in play and in the side's
      debrief. The player sees the look sharpen.
    - **The drill** (decision 52) now finds, fixes, then assaults. The
      scouts bound and observe, look for the position at the objective (an
      enemy within 250 m of it), halt while they hold it in sight, and the
      main body waits `lookTurns` consecutive turns of that (`--look N`,
      `LOOK`). A contact lost starts the count again. The guns can wait for
      a sharp report (`aim=N` in `--fires`, `AIM`).
    - **What it moved** (balance.md, *Seventeenth round*; company, fires
      planned on an estimate, location error on, one scout, guns waiting
      for its report): with binoculars and a 4-turn look the 3:1 attack
      wins **86%** against a defender with fire discipline (was 1%) and
      **95%** against one that opens up at 400 m (was 66%). That is what
      perfect intelligence gave before decision 51. The 2:1 attack stays
      lost (1%), and an 8-turn look lifts it to 21%. Binoculars without
      the look do worse (21–26%): the scout finds the enemy at 600 m, the
      company goes at once, and the guns fire on a rough report.
    - The 600 m and 1,000 m are the observation post's (decision 38), the
      halving its range card's (decision 51). All ⚠️ ours.
    - **A look sharpens a report only down to CAT IV's best, 31 m** (author,
      2026-09-29: "95% is a bit high; 85% should be the higher bound";
      `BEST_VISUAL_FIX_CE_M`). Doctrine grades an observer without a laser
      rangefinder CAT IV at best (31–91 m circular error), so looking longer
      stops paying there: the map, compass and eye have errors of their own
      that averaging does not remove. A single close look better than that
      stands. With it the 3:1 attack wins **82–83%** against the Western
      drill (was 85–86%) and 91–92% against the plain script (was 92–95%),
      and the 2:1 attack 0–2% (the 8-turn look's 21% was the unlimited
      sharpening). The plain script's defender opens fire at 400 m and so
      gives itself away; against the Western drill's fire discipline the
      3:1 attack is inside the author's 85%.
    - **Research behind the 85%:** in the Dupuy Institute's 752 division-level
      engagements (1904–1991) attackers at 2.5–2.99:1 won 83%. In 42 French
      engagements of 1944, every attack at 2.71:1 or better advanced. Read
      through search results.
    - **In the browser it has not paid yet** (validation.md): the smart
      attacker's company waits at its start line in the open, below the
      defender's observation posts on the tel, and is shelled while its
      scout looks (1 win in 32). The company has to wait out of sight. That
      is a decision for the company commander, which in the game is Jev's
      (backlog 15), and a dead-ground finder for it is the next thing to
      build.

55. ⚠️ **Losing a command group has effect** (author, 2026-09-29:
    "destroying the command group should have effect";
    `GameOptions.commandSuccession`, `SUCCESSION_TURNS` in
    [`data/c2.ts`](src/engine/data/c2.ts)). Before, a command group out of
    action still passed orders (the order interval was measured from it
    wherever it lay) and the side still called its guns; only morale felt
    it.
    - When a command group goes out of action (its men down, routing or
      surrendered), the forces it commanded (lower echelons within its
      command reach, the morale rules' 300 m for a platoon, 500 m for a
      company) take **no new orders for 2 turns** while someone takes
      over. Their standing orders go on.
    - When it is the side's senior command group, command passes to the
      next in line after the same 2 turns, and meanwhile **the side calls
      no fire**. With none left, it gives no new orders and calls no fire
      at all.
    - Doctrine prescribes a succession of command at every level; no time
      for it was found. The 2 turns are ours.
    - On in every scenario (the spec's `commandSuccession`),
      `--command-succession` in the harness, recorded, and read as off in
      an older recording.
    - **What it moved**: little for an attacker firing on a dug-in
      defender (balance.md, *Nineteenth round*). A defender holds its
      ground on standing orders and hardly needs new ones, and its senior
      command post, which calls its mortars, sits behind the summit where
      it is rarely seen. The scripted commander firing command groups first
      wins the tel's 3:1 attack 25%, squads first 59%.

56. ✅ **Smoke from the tubes costs a fire mission** (author, 2026-09-29:
    "yes, smoke should cost a mission"; `GameOptions.smokeCostsMission`).
    Before, mortar and artillery smoke was free and unlimited once a side
    could call the weapon. Now a screen is drawn from the side's allotment
    (decision 34) like a mission of HE, and is refused when none are left.
    A grenade's smoke is the squad's own and stays free. On by default; a
    recording made before it reads it as off and replays with free smoke.
    The live UI says "no missions left" for smoke as it does for HE.
57. ✅ **A mark stays where the enemy was last seen, drawn as stale**
    (author, 2026-09-29: "keep marks on last seen, mark them with broken
    lines so the player knows they are stale"; `GameOptions.keepStaleMarks`).
    Before, a contact nobody had seen for `contactExpiryTurns` turns was
    dropped from the side's picture, so a force that went to ground simply
    vanished off the map. Now the mark stays at its last-seen position until
    the side sees it again or learns it is gone, and a mark not in sight this
    turn or last is drawn with a broken frame (APP-6 status "anticipated",
    the dashed outline) so the player reads it as where the enemy *was*.
    On by default; a recording made before it reads it as off and replays
    with marks that expire.
58. ✅ **A mission has a deadline, stated in its briefing** (author,
    2026-09-29: "mission will have time limit in briefing (must achieve
    objectives by turn x)"; `GameOptions.timeLimit`). An attack that has not
    won by the end of turn X has failed and the defender wins; a win on the
    last turn stands. The briefing gains "יש להשלים את המשימה עד תור X." (the
    generator writes it from the spec's `timeLimit`), and the turn line reads
    "תור T / X". ⚠️ The deadlines are ours: 45 turns for the Tel Azeka
    battles, 40 for Yokneam. A company attack that scouts first wins in a
    median 32–34 turns (p90 37–45) on the headless runner, so 45 leaves room
    for a patient attack and cuts off one that waits too long; it costs the
    scripted company about 5 points at 3:1 and 2 at 2:1 (docs/balance.md,
    twentieth round). No deadline unless the scenario sets one; a recording
    made before it has none.
59. ⚠️ **The company commander controls the assault by platoon** (author,
    2026-09-29: "do 1 and 2", item 2 from the agent round, which lost 10–14
    men in a turn to an uncontrolled piecemeal assault). Once the company
    goes, each platoon is given a task: assault, base of fire (close to
    small-arms reach and fire from there), or reserve; later it can be
    halted (to ground), pulled back to the start line, or committed. The
    assaulting platoons can bound in turn, one moving while the others halt
    and fire. The assault can wait for the fires to lift: squads stop 200 m
    from the enemy (outside the mortar's 150 m danger close) until the
    commander lifts the fires, which then shift to depth (nothing within
    300 m of the company's squads); with no missions left the fires have
    lifted by themselves. The commander's picture says which of its forces
    is under fire and from what: the firer's mark if the side holds one,
    otherwise only the direction ("an enemy it cannot see, to its east"),
    and "shelled". A platoon is read from the force's name (`BLUE-2-1` is
    the second platoon's first squad). All of it is ours: the 200 m and 300 m
    figures, what a squad can tell of who is firing at it, and the tasks
    offered. These are the company's orders (`CompanyOrders`), not rules
    of the engine; the drill carries them out, and a scripted company gives
    none, so the harness and headless figures are unchanged.
60. ✅ **A defending platoon holds a squad in reserve, and counterattacks
    by drill** (author, 2026-09-30: "a squad in reserve; platoon
    counterattacks by drill", after we found every attack so far had been
    against a defender that never left its holes). The reserve is one of
    the platoon's own squads, held back behind its forward positions
    (`"reserve": true` in a scenario spec, `Scenario.reserves`). It holds
    its position until one of the platoon's forward positions is lost, then
    retakes it without an order: it goes at a run for the nearest enemy
    known on the position, assaults it by the drill's assault rule, and once
    no enemy is known there it takes the position and holds it
    (`SquadDrill.counterattack`, `DrillTask.reserves`). It goes **at once,
    before the attacker consolidates** (author, 2026-09-30): committed in
    the first movement phase after the position is lost, without weighing
    the odds or waiting for fire on the position. It is the platoon's
    drill, so it is scripted, as squads and platoons are; which squad is
    the reserve, and where it stands, are the scenario's. ⚠️ Ours: a
    position counts as lost when its squad is out of the fight or more than
    25 m from it (a squad that moved to its alternate position on purpose
    does not count) and an enemy seen this turn or last is within 50 m of
    it — an older mark, which may be where the enemy no longer is, does not
    start or aim a counterattack; and the Tel Azeka layout, where
    RED-A-1 (whose post saw no ground the other two did not) is pulled back
    to 100–112 m behind the other two, beside the platoon command group.
    The live game plays no drill for a player's side, so there the reserve
    is the defending player's to commit. The balance harness's flat-ground
    battles have no reserve yet, so their tables are unchanged.
    Measured (docs/balance.md, *Twenty-second round*): on the tel with the
    mortars no attacker ever comes within about 150 m of a forward position,
    so no counterattack ever goes in; without them, the reserve goes in half
    the battles, usually once the platoon is already at its breakpoint, and
    helps the attacker. The author kept it at once all the same: when it
    goes is the drill's, and whether a counterattack pays is for play and
    for attacks that reach the position to show.
61. ✅ **A metre climbed costs five metres of a bound, not eight** (author,
    2026-09-30: "set climb cost to 5"). Decision 15 took Naismith's eight,
    the figure for a long hill walk. For a one-minute bound on the 10–25%
    grades of the maps the sources give less: Tobler's hiking function 4–6,
    running studies 3–4; no source has a figure for loaded soldiers
    (docs/validation.md, *Infantry pace under fire*). `SLOPE.climbCostPerMetre`
    is 5 and a game carries its own (`GameOptions.climbCostPerMetre`); the
    reach fan the map draws uses the game's. A recording made before it
    replays at 8. Descent stays free. What it moves is on docs/balance.md,
    *Twenty-third round*.
62. ✅ **Full cover against a shell, by the sources** (author, 2026-09-30:
    "adopt the factors"). Decision 31's hole was several times too
    dangerous and its roof no safer than a hole. From FM 7-90 (men in open
    holes take "only 10 percent" of an air burst's effect; under overhead
    cover "few, if any" casualties) and the WWII British trench figures
    (1/15–1/100 of a standing man's risk): impact, open hole **0.03**, roof
    **0.02**; air burst, open hole **0.13**, roof **0.005** (`SHELL_VS_MEN`;
    were 0.125 / 0.125 / 0.625 / 0.125). Posture in the open is unchanged.
    `GameOptions.shellCover`; a recording made before it replays on decision
    31's (`SHELL_VS_MEN_BEFORE_62`). docs/validation.md, *Mortars against
    men dug in*; what it moves, docs/balance.md, *Twenty-fourth round*.
63. ✅ **Suppression: fire that pins, and an assault that arrives in time**
    (author, 2026-09-30: "shape approved; danger close as risk, roll between
    surrender and rout"). The design and its sources are in
    docs/suppression-design.md; it extends decision 19's layer. Five parts,
    each a `GameOptions` switch, on for a new game and off for a recording
    made before:
    - **S1, reach** (`suppressionReach`): a shell or a bomb suppresses every
      force whose nearest man is within its suppression reach — for the 81 mm
      the whole 25 inside 30 m, half out to 75 m (FM 7-90, B-7) — other
      weapons by the square root of their lethal areas. Before, only the
      forces its lethal blast reached (about 37 m from a force's point).
    - **S2, heads down** (`headsDown`): a pinned force makes and keeps no
      sighting beyond 50 m, is no observer for a fire mission, and fires at
      nothing beyond 100 m; a suppressed force keeps each sighting at even
      odds.
    - **S3, roofs** (`roofsDampSuppression`): a force under a roof takes half
      a shell's suppression (FM 7-90: "harder to suppress").
    - **S4, danger close is a risk**: the engine already rolls every bomb
      against everyone in reach; the 150 m refusal in the headless runner and
      the browser tool is gone. Jev is offered a mark within 150 m of his
      squads flagged DANGER CLOSE; the scripted company keeps its fire on
      until its squads are 100 m from the mark; the live log says "סכנה
      קרובה".
    - **S5, assaulted while pinned** (`assaultNerve`): before an assault is
      resolved each man of a pinned (−20) or suppressed (−10) defender tests
      his nerve; a force that breaks surrenders or runs on an even roll.
    ⚠️ Ours: the half at 75 m, the scaling by lethal area, the roof's half,
    50 m and 100 m for heads down, the even odds for a suppressed look, 100 m
    for the lift, −20 / −10 and the even roll. **As built, a force within a
    round's suppression reach also counts as bombarded**, and loses decision
    19's nerve for it (5 a turn) — which widens that loss with the reach;
    the author has not ruled on it (docs/balance.md, *Twenty-fifth round*).
    He answered with decision 64.
64. ✅ **Nerve lost to fire depends on cover** (author, 2026-09-30: "nerve
    lost for a force in the open should be far more severe than for a dug
    in force"). The nerve the enemy's fire itself costs a man each turn —
    decision 19's `firedOn` (1) and `bombarded` (5) — is multiplied by his
    force's cover: **×2 in the open, ×1 behind partial cover, ×0.3 in a
    hole, ×0.15 under a roof** (a position prepared before the battle); the
    prepared defender's 0.75 still applies on top. ⚠️ The four factors are
    ours — the open about thirteen times a prepared position. Losses to
    casualties, leaders and the rest are unchanged. `GameOptions.nerveByCover`
    (`NERVE_BY_COVER`, `fireNerveFactor`); a recording made before it reads
    it as off. What it moved: docs/balance.md, *Twenty-sixth round*.
    **The open is ×1 since decision 66.**
65. ✅ **A pinned force still fires within rifle range, at a penalty**
    (author, 2026-09-30: "try pinned firing within rifle range at a
    penalty"; it replaces decision 63's 100 m limit on a pinned force's
    fire). A pinned force fires out to the small-arms table's last band
    (400 m) and, beyond 100 m, at half its chance again — over the parapet,
    with little aim — on top of the pinned half accuracy (`HEADS_DOWN`,
    `aimFactor` on direct fire). ⚠️ The 100 m and the half are ours. Its
    sight is unchanged (nothing beyond 50 m). `GameOptions.pinnedFiresAtRange`;
    a recording made before it plays decision 63's 100 m. What it moved:
    docs/balance.md, *Twenty-seventh round* — little.
66. ✅ **The balance targets, the open at ×1, an attacker's breakpoint at
    40%** (author, 2026-09-30: "adopt all three: 55–70% target, open ×1, 40%
    breakpoint"). After the command-post fix a 3:1 attack on the tel won
    about 22%, and no single lever brought it near the 85% ceiling
    (docs/balance.md, twenty-eighth to thirtieth rounds). Research put what
    an attack at 3:1 on a prepared position should win at about 55–70%
    (docs/validation.md, *What an attack at 3:1 should win*). Three parts:
    - **The targets** (the design principles, below): 3:1 on a prepared
      position 55–70%, 75–85% only with surprise or strong suppression; 2:1
      30–45%.
    - **Nerve in the open ×1** (decision 64 had ×2): still about seven times
      a prepared position. `GameOptions.nerveInOpen`; a recording made before
      replays at 2 (`NERVE_IN_OPEN_BEFORE_66`).
    - **An attacking side gives up at 40%** of its men down, broken or fled
      (decision 44 had 30%, from the historical breakpoints; this departs from
      that source to meet the target). `GameOptions.attackerBreakpoint`; a
      recording made before replays at 0.3 (`ATTACKER_BREAK_BEFORE_66`). A
      defence still gives up at 50%.
    The scripted company the balance is measured with now sends **three
    scouts** (ours, `--recon 3`). What it gives: docs/balance.md,
    *Thirty-first round*.
67. ✅ **An attacking side gives up at 30% again** (author, 2026-10-01). The
    reference plans (docs/balance.md, thirty-seventh to fortieth rounds) put
    a failed attack's cost to the attacker at 19–28% killed and wounded under
    decision 66's 40%, at or over the top of the sources' 10–25%
    (docs/validation.md, *Loss exchange in attacks*); at 30% it is 16–22%.
    Closeness to real-life outcomes is the guideline (author), so the
    breakpoint returns to decision 44's figure, and the win targets are to be
    set for small-unit attacks separately (pending). `SIDE_BREAK_BY_POSTURE`;
    a recording carries its own breakpoint. Question set `2026-10-01.2` (the
    commander's picture states it).
68. ✅ **Win targets for small-unit attacks** (author, 2026-10-01: "I
    accept the new bands"). Squad-to-company attacks on a prepared position:
    3:1 **40–55%** (Rowland: 54% at 3:1 without surprise, all positions; a
    prepared position ×1.65 puts 3:1 at about 1.8:1 in effect, about 46%),
    **70–75%** with surprise or strong suppression (Rowland's 76%); 2:1
    **20–35%** (no small-unit source; the division-level bands' 25-point
    step below 3:1 kept, as doctrine's "below 3:1 usually fails" — a
    judgement). Judged on the reasonable plans' median, with losses against
    the sources (docs/validation.md, *Loss exchange in attacks*). Where it
    stands at decision 67: the standard measurement 49% and 27%, the
    reasonable plans' median 42% and 24% (docs/balance.md, fortieth round).
    `TARGETS` in `src/sim/balance.ts`. **The same bands hold for an attack
    in a town** (decision 96, 2026-10-15).
69. ✅ **What the traits do beyond morale** (author, 2026-10-02 — the
    traits session decision 19 left open). **Built 2026-10-03 (decision 82).** Each
    effect applies **per soldier**, to his own actions, and is worth up to
    **±20%** at a trait of 1 or 10 against the average (5–6):
    - **Strength**: pace under load (climbing, long rushes) and pace while
      carrying the wounded.
    - **Agility**: harder to hit on a rush, quicker to cover under fire,
      and pace.
    - **Wisdom**: spotting the enemy, and noticing mines and traps.
    - **Intelligence**: accuracy.
    - **Luck**: when he is hit, a chance it misses after all, and a shift
      from a kill towards a wound.
    - **Charisma**: unchanged (leadership, and steadying comrades out of a
      leader's reach).
    - **A force moves at its slowest man's pace** — on a rush only, as
      built (author, 2026-10-03, decision 82).

    ⚠️ Ours, to settle when it is built: the ±20% scaled linearly from 5.5
    to the extremes; luck's shift applied to decision 26's d10 (no new
    die); where a roll is made once for the force (detection), the trait of
    the man it belongs to (the best observer) rather than a roll per man —
    a new draw per man would reorder the rng; a `GameOptions` flag, needing
    `morale` (the traits are drawn only with it). **As built (decision
    82):** on for a new game and off for a recording made before it, like
    every switch since decision 75; it did move the balance (the slowest man
    at every gait cost the 3:1 attack 14 points), and the author ruled it
    to a rush. The traits are drawn as ⌈2d10 ÷ 2⌉, whose mean is 5.75, not
    5.5: an average force leans about 1% up on each effect.
70. ✅ **Fire support is set per scenario, not by the odds** (author,
    2026-10-02, answering the question of 2026-09-28). An attacker at 3:1
    brings what its scenario spec gives it; no rule scales missions or
    tubes with the force ratio.
71. ✅ **Fatigue, by strength** (author, 2026-10-02, after a survey of
    Combat Mission, Close Combat and Battle Brothers). **Built 2026-10-03 (decision 82).**
    Each man keeps a fatigue count that rises with running, climbing and
    being under fire and falls each quiet turn; his strength sets how much
    he takes before it tells. A tired man moves slower and shoots worse.
    ⚠️ Ours, to settle when built: the costs, the recovery, the thresholds
    and the penalties — measured, with the sources where they exist. One
    counter per man, updated at end of turn: no sight lines, no new draws.
72. ✅ **Who fires first, by agility** (author, 2026-10-02; Battle
    Brothers' initiative, Jagged Alliance 2's interrupts). **Built
    2026-10-03 (decision 82).** Suppression lands with the fire (decision 63), so the order of
    the fire phase matters; forces fire in order of their men's agility.
    ⚠️ Ours: posture still comes first (a force already aiming beats one on
    the move), and how a force's agility is read (its men's mean). One sort
    of the forces a turn.
73. ✅ **Every soldier has an MOS, with his kit and his skill** (author,
    2026-10-02). **Ruled, not built.**
    - **The MOS list and each squad's makeup come from doctrine** — the
      manuals' squad and platoon organisation, cited (doctrine-handoff.md).
    - **Kit**: his **weapon** (each man fires his own weapon's table, so a
      squad's fire changes as its gunner falls), the **weight** he carries
      (read by decisions 69 and 71), his **ammunition**, used up as he
      fires (this settles backlog 12 at the man; *built by decision 127*,
      rounds and grenades a man, the 40 mm and rockets on the squad until
      weapons move to the man), and **equipment** —
      binoculars, radio, night sights, medical kit, demolitions — which is
      what makes a skill possible.
    - **A comrade takes up a fallen specialist's weapon** after a turn, at
      his own skill.
    - **A skill level per man in his MOS**, drawn like the traits and grown
      by learning (decision 74). Among the skills: the **medic** (slows a
      serious wound's bleeding, returns a light wound to the fight), the
      **sapper** (lays a charge faster than decision 16's two turns, clears
      mines more safely), the **marksman and MG gunner** (accuracy with his
      own weapon, apart from intelligence).

    ⚠️ Ours: every number. Weapons move from the force to the man, which
    changes how fire is resolved; the per-man hit roll is already there
    ("hit% × fit soldiers", rolled per soldier), so the draws stay one a
    man. Ammunition is one counter a man.
74. ✅ **Campaign traits: learning, quirks, relationships** (author,
    2026-10-02). **Ruled, not built; they matter with campaigns (backlog
    16).** Men who survive a battle **learn** — their MOS skill grows, at a
    rate set by **wisdom** (Jagged Alliance 2). A few rare **named quirks**
    with a fixed effect (Battle Brothers: Fearless, Iron Lungs, Night
    Blind). **Relationships** — liking and disliking — **within a squad
    only**, felt in morale when a friend falls. ⚠️ The squad bound is a
    cost rule: relationships grow with the square of the men, so never
    company- or campaign-wide.

    **Cost as the game scales (2026-10-02, measured: ten company battles
    in 1.5 s).** What makes a turn expensive is sight lines between pairs
    of forces. Decisions 69–74 add none: each reads a man's values once an
    action or once a turn, which stays trivial at a brigade's 3,000 men.
    Keep it so: a force's summaries (slowest pace, best observer, fire
    order) computed in upkeep from its men's current values, never cached on
    the unit; **no sight lines per soldier** (Combat Mission's relative
    spotting multiplies them by 50–100 at battalion); **no new die per man**
    where the force rolls once today (cost, and it reorders the rng). The
    first is checked: `src/engine/scaling.test.ts` fails when squads five
    times larger ask for half as many sight lines again.

75. ✅ **Direct-fire HE follows the shell's rules** (author, 2026-10-03:
    "put it on the same rule set as indirect fires with respect to logic").
    Until now decisions 29–31, 62 and 63 applied to indirect fire only, so
    a tank round, an RPG or a rifle grenade ignored cover, posture and
    roofs, caught only the force it was aimed at, and suppressed no one
    beside it. With `GameOptions.directHeAsShell` (on for a new game; a
    recording made before it reads it as off), a round that hits:
    - **Counts posture and cover against men** as an impact-fuzed shell
      does (`shellFactor`): ×½ behind partial cover, ×0.36 once down, a
      hole ×0.03 and a roof ×0.02 (decision 62's figures, or decision 31's
      under `shellCover: "before62"`).
    - **Catches whoever is in its blast**, the firer's own side too,
      measured from the target. An anti-armour round (`usesArmorTable`)
      connects only with the vehicle it was aimed at; plain HE rolls for
      any vehicle's tracks in its blast, as decision 3 has a shell do.
    - **Puts the men it came down on to ground** (`downUnderShelling`,
      decision 30) until they move. Direct fire is taken shot by shot, so
      the next shot that turn finds them down; a shell's rounds that land
      in one turn find them as they were.
    - **Suppresses within its reach** (decision 63, S1, under
      `suppressionReach`): forces its blast reached take a direct round's
      15, and those beyond it but within the weapon's suppression reach
      take `roundSuppression` scaled from a shell's 25 to a direct round's
      15. A roof halves all of it, the target's too (S3, under
      `roofsDampSuppression`). A miss suppresses the target as before; an
      RPG against armour has no lethal area against men and suppresses
      only the forces in its blast.
    - **Unchanged:** the to-hit roll, the target's own suppression figures
      (15, 15 more on a hit), and the nerve. Direct HE costs decision 19's
      `firedOn`, not `bombarded`.
    - ⚠️ **The factors are a shell's.** They come from lethal areas and
      trench figures for 105–155 mm rounds falling from above, applied
      as they stand to a flat-trajectory round. A round that goes in
      through a window or a firing slit is decision 77.

76. ✅ **Buildings take damage: intact, damaged, rubble** (author,
    2026-10-03, option "3 states"). The document says nothing of
    structures; until now a building was cover and a sight-line block that
    nothing could touch. With `GameOptions.structuresTakeDamage` (on for a
    new game, off for a recording made before it):
    - A round that hits a force in a building, or a shell that lands on
      one, wears it down in damage points (`STRUCTURE_DAMAGE`): artillery
      15, tank round 10, mortar 4, RPG 3, and the 40 mm grenade nothing.
      Small arms do nothing, and an air burst goes off above the roof
      and does not touch it. A round aimed at a vehicle beside a house
      does not strike the house.
    - The damage is done after the fire that caused it: everything due
      in a turn lands on the roofs as they were, and a direct round's
      blast and suppression find the men under the roof as it was.
    - **Damaged** at 10 points, **rubble** at 100, for a 100 m² house;
      a larger building takes proportionally more (never under half).
    - A damaged building is still full cover, but its roof is holed: a
      shell finds the men as in an open hole. Rubble is **full cover with
      no roof**, 2 m high for sight lines. FM 3-06.11: a town reduced to
      rubble is "a stronger position for defending troops than it was
      before".
    - The map the battle was set on is never changed: the game keeps a
      live view (`game.terrain`) with the damage on it, and a recording
      carries the original and replays the damage. The map draws a
      damaged building dashed and rubble pale; both sides see it.
    - The log and the debrief say "המבנה נפגע" / "המבנה קרס להריסות".
    - ⚠️ One tank round damaging a house is sourced: FM 3-06.11, "one
      MPAT round normally creates a breach hole in all but the thickest
      masonry". **How many rounds bring a house down is ours**: no source
      gives it ("large expenditures of ammunition are required").
    - **A tank round breaches the wall** of the building its target is
      in. The men inside are then behind partial cover (×0.5, or their
      posture if lower), not under a roof (×0.02). FM 3-06.11: tank HEAT
      is "large enough to displace enough spall to inflict casualties
      inside a building" (`SPALLS_INSIDE`; ⚠️ the 0.5 is ours).
    - **A building brought down kills a quarter of the men inside it**
      (`COLLAPSE_KILLS`). Arnold et al. 2004, 29 bombings: immediate
      mortality was 25% where the structure collapsed, and 4% in the
      open. The log says "נקבר בהריסות", to whoever may know of the force.
    - Not built: rubble slowing movement, walls breached, charges against
      buildings.
77. ✅ **Critical hits: through the window, the slit or the roof**
    (author, 2026-10-03: "a shell going directly through a window and
    doing full damage to people inside"; scope: tank rounds, RPGs and
    rifle grenades, firing slits too, and indirect fire through a roof;
    effect: amplified). With `GameOptions.criticalHits` (on for a new
    game, off for a recording made before it):
    - **Direct fire:** each round that hits a force in a building may have
      gone in through a window; one that hits a force in a position
      prepared before the battle, through its firing slit. The chance is
      by weapon and range (`CRITICAL_CHANCE`), a slit about a third of a
      window: tank round 85% / 40% to 500 m, 50% / 15% to 1,000 m; rifle
      grenade 35% / 10% to 50 m, 15% / 5% to 150 m. **Not the RPG**: FM
      3-06.11, read on the page, says a shaped charge "passing through a
      window wastes much of its energy on the back wall", and aims it
      beside the window instead.
    - **Indirect fire:** an impact-fuzed round that lands on a building
      goes through its roof at 2% for a mortar bomb and 30% for a 155 mm
      shell (`ROOF_PENETRATION`). An air burst never does. FM 3-06.11:
      even with a delay fuze the 60 mm "cannot penetrate most rooftops",
      and the 81 mm gets through only "the roofs of light buildings".
    - **What it does:** the burst is among the men inside. Each man's
      blast chance is the open ground's ×**2.5**, capped at 1
      (`ENCLOSED_BLAST_FACTOR`). Cover and roof count for nothing against
      it. The sources put a room at ×2 to ×6 the open air: ×2 from 29
      bombings pooled (Arnold et al. 2004), ×6 from bus bombings
      (Leibovici et al. 1996). Other forces in the blast are resolved as before. Only infantry
      takes one: a command group has no blast roll to amplify.
    - The log and the debrief say "חדר דרך חלון או חרך" / "חדר דרך הגג".
    - ⚠️ **Every figure is ours.** No source gives the chance a round goes
      in through a window, or through a roof by fuze. They come from
      dispersion: a tank gun's 0.2–0.3 mil; FM 3-22.31 on the M203, which
      can put a grenade through a window at about 125 m but whose gunners
      "cannot consistently hit windows at 50 m when forced to aim and fire
      quickly"; an RPG-7 hits a tank-sized target about half the time at
      200 m. The ×2.5 is anchored on bombs that killed 7.8% of their
      casualties in the open and 49% in buses (Leibovici et al., J Trauma
      1996). A room with windows is less enclosed than a bus, so the
      factor was set at 2.5, inside a ×2–3 range, rather than ×6.
78. ✅ **Armour by weapon, by vehicle class and by the side struck**
    (author, 2026-10-03, option "+ vehicle types"). The document's table
    gives every weapon a 20% penetration from any side. With
    `GameOptions.armour` `research` (the default; `document` plays the
    table, and a recording made before it reads `document`):
    - **Vehicle classes:** `mbt` (Merkava 4, T-72), `heavyApc` (Namer,
      Achzarit), `lightApc` (M113), `soft` (a truck). `makeVehicle`'s
      sixth argument and a scenario spec's `vehicleClass`; absent, a tank.
    - **The side struck** is read from the hull's heading and where the
      round came from: front within 45°, rear within 45° of behind, side
      otherwise. A vehicle's hull now turns to face the way it drives,
      except when it withdraws or routs: armour reverses out of contact,
      keeping its front to the enemy it leaves (⚠️ ours).
    - **Penetration** (`PENETRATION`), front / side / rear against a tank:
      tank round 40% / 100% / 100%, RPG 2% / 40% / 90%; a light APC or a
      truck is penetrated every time. An anti-tank mine strikes the belly:
      20% against a tank, 90% against an M113. A track keeps the table's
      70% whatever the weapon. Where it hits and what a penetration does
      stay the table's.
    - **A penetration kills crews:** each crewman is put out at 35%
      (`CREW_OUT_ON_PENETRATION`), which is 1.4 of a crew of four. This
      applies to every penetration but the track's, and replaces the
      table's crew rows. 2006 Lebanon, read on the page: 22 Merkavas
      penetrated and 23 tankers killed. The table had given about 0.2
      crew hits a penetration. ⚠️ The 35% is ours.
    - **A thin-skinned vehicle burns:** a penetration destroys an M113
      outright at 30% and a truck at 70% (`CATASTROPHIC_ON_PENETRATION`),
      on top of the table's own 5% on the ammunition.
    - **Plain HE** (mortar, artillery, rifle grenade) within its blast of an
      M113 sends fragments in at 50%, and of a truck at 80%
      (`HE_FRAGMENTS_IN`); a tank and a heavy APC keep the document's
      track roll.
    - ⚠️ **The armour of a Merkava 4 or a Namer is classified**, so their
      columns are estimates. The penetrations are published figures (PG-7VL
      500 mm, Kornet 1,000 mm, 120 mm APFSDS 700–850 mm), but they were read
      through search summaries and not checked against the pages. They are
      turned into a chance by a logistic curve whose spread, a tenth of the
      armour, is ours. 2006 Lebanon agrees: about 40–45% of Merkavas hit by
      ATGMs were penetrated, and 11 of 14 APCs.
    - Not built: an ATGM (Kornet) as a weapon, heavy machine guns against
      light vehicles, a direct artillery hit on a vehicle, active
      protection (Trophy), passengers in an APC.

79. ✅ **The research figures, checked against the sources** (author,
    2026-10-03, each item chosen after the third pass on
    docs/validation.md). With `GameOptions.checkedFigures` (on for a new
    game; a recording made before it reads it as off):
    - **Tank HE: 280 m²**, the 105 mm round's lethal area on impact. The
      390 m² used before was its air-burst figure in the same source.
    - **The RPG against armour, by the 1976 US Army trial** against a
      moving tank-sized panel: 100% to 50 m, 96% to 100 m, 51% to 200 m,
      22% to 300 m, 9% to 400 m, 4% to 500 m, and nothing beyond.
    - **An anti-personnel charge is a Claymore**: a 60° fan facing the
      way the enemy came, 30% to 50 m and 10% to 100 m. The force that set
      it off is always in the fan.
    - **An anti-tank charge is a 155 mm shell IED**: 971 m² against men,
      and only the vehicle within 20 m of it. The document's charges
      reached 200 m, all round.
    - **A mortar bomb finds men down at ×0.5**, not ×0.36. FM 7-90:
      "almost twice as effective" against standing men as prone. The 0.36
      stays for the 155 mm.
    - **Suppression by FM 7-90's table**:
      - 81 mm: 30 m probable, 75 m even, a quarter to 125 m;
      - 155 mm: the heavy mortar's row, 65 m / 125 m / 200 m;
      - other weapons: scaled from the 81 mm's row as before.
    - **Plain HE reaches a vehicle's tracks only within its blast against
      men**, not the document's 100–200 m. On the urban test bed this cut
      BLUE's vehicles lost to mortars from 53% to 25%.
    - ⚠️ Ours:
      - the quarter out to "little";
      - the heavy mortar's row standing for the 155 mm;
      - the 20 m reach of a charge against a vehicle;
      - the fan facing the way the enemy came.

      The lethal areas themselves rest on one 2025 forum post that derives
      them from BRL 530, since JMEM is classified (docs/validation.md).
    - **What it moved** (balance.md, *Fifty-first round*):
      - the 3:1 tel attack 43% → 49%;
      - the 2:1 tel attack 29% → 39%, **above decision 68's 20–35%**;
      - the urban attack 38% → 17%.

80. ✅ **ARES Special Report No. 3's indirect-fire figures** (author,
    2026-10-03: "check it out", then all three chosen). The report is
    Dullum, Jenzen-Jones et al., *Indirect Fire*, Armament Research
    Services, 2017; docs/validation.md has what was read in it. With
    `GameOptions.aresFigures` (on for a new game; a recording made before
    it reads it as off), on top of decision 79:
    - **Lethal areas from ARES**, Tables 1.1–1.2: **155 mm 665 m²**
      (was 971) and **81 mm 250 m²** (was 476). A shell IED is 665 m².
      Tank HE stays at decision 79's **280 m²**. ARES gives 495 m² for a
      105 mm artillery round, but GICHD's *Explosive Weapon Effects*
      (2017) found "tank munitions … a more limited lethal area than
      others" (author, 2026-10-03, after reading it). The report is
      citable, where the old figures were a forum post; but it calls these
      "fragmentation" areas and never defines them.
    - **A gun's first-round CEP by its range**, Table 3.1: 95 m at 15 km,
      115 m at 20 km, 140 m at 25 km, 275 m at 30 km. Until a scenario
      says otherwise, the guns are 20 km back (⚠️ ours), so the first
      round is **115 m**, not 270 m. Adjusting still halves it to 50 m.
    - **An air burst ×1.15** against standing men, not ×1.28. ARES's
      rocket table puts the air burst's lethal area at 1.08–1.22× the
      impact's. Partial cover still gives nothing against it, and an open
      hole takes a tenth (×0.115).
    - Suppression reach still follows FM 7-90's table for the mortar and
      the 155 mm. For other weapons it scales with the square root of these
      lethal areas, against the 81 mm's 250 m².
    - **What it moved** (balance.md, *Fifty-second round*):
      - the tel attacks: 3:1 49% → 41%, 2:1 39% → 36%;
      - **explosives' share of losses: 70% → 64%, below decision 43's
        75%**;
      - the urban attack: 36% with tank HE at 495 m², and **18%** at the
        280 m² kept after GICHD.

81. ✅ **Rulings of 2026-10-03, after decisions 75–80** (the author,
    answering the open questions one at a time):
    - **Explosives' share of losses: a 60–80% range**, not 75% (amends
      decision 43). The tel's 64% is inside it.
    - **The 2:1 attack at 36% is accepted**, one point over decision 68's
      20–35%.
    - **Direct HE costs a bombardment's nerve**, as a shell does.
      `GameOptions.directHeBombards` is on for a new game, and a recording
      made before it reads it as off. A tank round, RPG or rifle grenade
      now counts as decision 19's `bombarded` (5 a turn, scaled by cover
      under decision 64), not only `firedOn` (1).
    - **Several types of house**, each with its own strength. To be
      defined with the urban combat work. Until then a house of 208 m²
      takes about 20 tank rounds, and none comes down in the urban battle.
    - **Force quality as a matrix.** Ruled; built as decision 83. Three levels of
      force type (irregular, regular, elite) against three of experience
      (inexperienced, experienced, very experienced). Morale is affected
      by both, as well as by the other factors already described. Today's
      breakpoints (30% attacker, 50% defender; decisions 44, 49, 67) are
      **a trained, regular, experienced force's**, and the other eight
      cells are measured against it. The literature's warning stays
      recorded: no study establishes fixed breakpoints, and McQuie found
      most forces quit under 10% (docs/validation.md, *third pass*). The
      game already carries `experience` (green, regular, veteran, elite)
      and `motivation` per force; the matrix replaces or maps them.
    - **The traits** (decisions 69, 71, 72): **go-ahead to build**, after
      this branch is merged and discussed.
82. ✅ **The traits, built** (2026-10-03: decisions 69, 71 and 72;
    `src/engine/traits.ts`, `data/traits.ts`). Three `GameOptions`
    switches, each on for a new game and off for a recording made before
    it: `traitEffects` (69), `fatigue` (71) and `agilityFireOrder` (72).
    All three act only with `morale`, which draws the traits. The game marks
    each force's men at `addUnit` (`Unit.traitRules`), so the combat
    functions read the switch off the force. No rule here draws from the
    rng.
    - **Pace (69), ruled by the author on the measurement:** on a rush (a
      run), agility × strength set each man's pace, and **a force rushes at
      its slowest man's**. Walking is the gait's own. The slowest man at
      every gait cost the tel's 3:1 attack 41% → 27% and the 2:1 36% →
      22%, with battles running out of time (balance.md, fifty-third
      round); at a run only, 41% and 34%. ⚠️ Ours: strength's "climbing"
      is left to fatigue (a metre climbed tires a man) rather than pace;
      carrying the wounded waits for a casualty-evacuation rule.
    - **Agility (69):** a force that ran is hit at ×0.8–1.2 by its men's
      mean (the hit is rolled before the man it lands on is chosen). Under
      a shell, men on their feet are moved toward the "down" figure by up
      to a fifth (and the least agile away from it). ⚠️ Ours: both on the
      mean.
    - **Wisdom (69):** the force's best observer's, on every detection
      chance and on finding charges.
    - **Intelligence (69):** each man's own aim (small arms and the
      assault's fire).
    - **Luck (69):** read off decision 26's d10 taken as one continuous
      draw (the same draw `rng.die(10)` makes): a lucky man is missed after
      all on the bottom 2 × his luck's share of the faces (up to 20% of
      the hits on him), and the kill band shrinks or grows by up to a fifth
      of itself. Without the switch the faces are exactly the d10's.
    - **Fatigue (71):** a run 3 points, a metre climbed 0.1, a turn under
      fire 1, a quiet turn −3; tired at 6 and exhausted at 12, ×0.8–1.2 by
      strength; tired ×0.9 and exhausted ×0.75 on pace and aim, at any
      gait. After Ito et al. 1999 (hits −26% after running, back within
      1.5 minutes) and Hunt 2016 / Billing 2015 (repeated sprints under
      load). ⚠️ The points and thresholds are ours (docs/validation.md,
      *Traits and fatigue*).
    - **Fire order (72), within a side** (author, 2026-10-03): initiative
      still picks the side; inside it, still forces first, then by their
      men's mean agility (`Game.firingOrder`). The engine's fire under
      standing orders and the scripted drill follow it. ⚠️ In the hotseat
      the player still fires his forces in the order he chooses.
83. ✅ **The force-quality matrix, built** (2026-10-04: decision 81's
    matrix; the author: "the new matrix maps into experience /
    motivation"). `FORCE_QUALITY` in `data/morale.ts` reads each cell of
    force type (irregular, regular, elite) × combat experience
    (inexperienced, experienced, very experienced) onto the two dials
    decision 19 already had. `forceQuality({ type, experience })` returns
    them, and a force is dressed with them **before** `addUnit`, which
    draws its pools and records it. The regular, experienced cell is
    `normal` / `regular`, today's force, so a game that names no quality
    plays and replays exactly as before. The breakpoints (decisions 44, 49,
    67) stay that cell's. No new rule, no new draw, no recording change. A
    scenario spec takes `"quality": {"type": …, "experience": …}`
    (`make-scenario.py`), with a `motivation` beside it overriding the
    cell's (a fanatical irregular). The harness takes `--quality
    SIDE=type/experience` (`scenario-sim`).
    - ⚠️ **The mapping is ours.** Type sets the motivation floor
      (irregular `low`, regular `normal`, elite `high`). Combat experience
      sets `experience` a step a level (green, regular, veteran), and an
      elite force's training is worth a step more (regular, veteran,
      elite). No two cells map alike, and a step up on either axis never
      costs a force nerve (`morale.test.ts` pins both).
    - **Measured** (docs/balance.md, fifty-eighth round; tel 3:1, 400
      battles a cell): the attacker's cells give 32–53% wins, and the
      defender's cells give the attacker 14.5–65.5%, with every row and
      column ordered (pooled; ±2.5 one standard error). The losses hardly move: quality decides when a side
      gives up. For the author: is the spread right? (Answered by decision
      84.)
84. ✅ **The quality gap** (2026-10-04, the author, after the sources
    were checked: "given the majority of casualties are from HE, personal
    quality matters little in most things other than morale. It should be
    on a regular distribution, where the middle, which represents a clash
    of equal forces, has zero effect and the extreme (elite against
    irregular) a very large effect, especially in special operations where
    artillery and other support weapons aren't involved"). The cell now
    travels on the force (`Unit.quality`, set with the rest by
    `forceQuality`). `GameOptions.qualityGap` is on for a new game and off
    for a recording made before it.
    - **Where it acts:** a force's small-arms chance against another, in
      fire, covering fire, the assault's fire and the assault's reply,
      multiplied by `qualityGapFactor`. Shells, mortar bombs, tank rounds,
      RPGs, rifle grenades and hand grenades are untouched. Nerve stays
      decision 83's.
    - **Its shape:** each force scores −2 to +2 (type step plus experience
      step; regular and experienced, or no quality given, is 0). The
      factor is ×3 ^ (sign(gap) × bell(gap) / bell(4)), with
      bell(g) = 1 − exp(−g² / 8): the normal curve turned over. A gap of 0
      is exactly ×1, 1 step ×1.16, 2 ×1.65, 3 ×2.36, 4 ×3, and the inverse
      the other way. σ = 2, the ×3 at the widest, and type and experience
      counting one for one were ours, and **the author accepted them on the
      measurement** (2026-10-04: "looks good").
    - **Measured** (docs/balance.md, fifty-ninth round; tel 3:1, 400
      battles a row). Elite, very experienced against irregular,
      inexperienced: the attack wins **85%** with mortars and **100%**
      without. The other way round it wins **4%** and **0%**, and without
      mortars the irregular attacker loses **10.75** men for each elite
      man. That is close to Mogadishu 1993 (18 US dead and 73 wounded
      against roughly 900–1,700 Somali casualties). Mortars damp the gap,
      as the ruling expects. The full 9-cell grid on each side, against a
      regular, experienced enemy, is in balance.md.
    - **Accepted with it:** between equals the gap is zero, but nerve is
      not. Two elite forces give the 3:1 attack 24.5% with mortars and 45%
      without; two irregular ones give 60% and 33.5% (baseline 40%).
      Decision 83's morale mapping is absolute, so a steady defender
      outlasts the shelling.

85. ✅ **Directional cover** (2026-10-06, the author: "I want all of the
    above", on the proposal that a position has a front, cover counts by
    the side fire comes from, and fire from outside the arc a force watches
    catches it unready). `GameOptions.directionalCover`, on for a new game,
    off for a recording made before it. Small arms only (`fire` and
    covering fire, which also catches and is caught unready); ⚠️ explosives
    and the assault keep today's cover. Direction only ever takes cover
    away: each source is held to the cover the force has, so with no front
    and no wall in play nothing changes (`directional.test.ts`).
    - **A position has a front** (`Unit.front`): a scenario's `facing` for
      a prepared position, else the arc it watches, else — when it digs —
      the nearest enemy its side knows of; moving gives it up, and a later
      change of sector does not turn it. A spec's `facing` needs a
      `baseCover`. The specs' prepared defenders face the attack's start
      line (the brief's tasking): the bearing to it, worked out once and
      checked by `scenarioFacing.test.ts`.
    - **Cover by direction** (`DIRECTIONAL_COVER`, `combat/directional.ts`):
      a dug or prepared position's cover counts in full within ±60° of its
      front, 60% of it from the flank, 30% from beyond ±120° — FM 3-21.8's
      parapets, front 2–3 sandbags high and 7 ft long, flanks half the
      length, rear one sandbag; ⚠️ the shares are ours, no source gives
      protection by angle. A house covers on every side (FM 3-06.11: 70
      rifle rounds through 9 in of brick); a wall or a tree only from its
      own side, by the bearing to its nearest point (⚠️ ours). The best of
      them stands.
    - **Caught unready** (`UNREADY`): fire from an enemy the target's side
      had not seen, from outside the arc it watches (its sector, else
      ±60° of its front), hits at ×1.5 (⚠️ ours, a share of Storr's
      casualty ratios by direction: frontal about 2:1 against the attacker,
      flank 2:1 and rear 4:1 for it), and the force caught fires at ×0.4
      until the turn is out (Rowland: surprise in "timing, place or
      direction" cut the defence's effectiveness by 60%). A force watching
      no arc is not caught this way; the nerve lost to being flanked
      (decision 19) stands beside it.
    - **Measured** (docs/balance.md, sixty-first round): the standard
      measurement does not move (41%, 34%, 18%), and nor do the scripted
      flank plans (36%, 20%) — because about nine in ten of their shots
      still arrive within ±60° of the defenders' front: the scripted
      company swings wide but attacks into the face of the position. The
      rule is for a player who gets round a flank.

86. ✅ **Readiness** (2026-10-06, the author: "a readiness level for a
    force; its starting level is determined by the scenario and it
    increases if the force sees an enemy coming or an indication of an
    enemy (IED, tunnel entrances…); three levels; an attacking force starts
    at level 2 by default. Length of recovery from surprise should be
    proportional to experience, but not linear"). `GameOptions.readiness`,
    on for a new game, off for a recording made before it; it works through
    decision 85's being caught unready, so — like it — on small arms and
    covering fire only (⚠️ an RPG, a tank round or an assault catches no
    one unready).
    - **Three levels** (`Unit.readiness`, `READINESS`): **1** unaware — caught
      unready by fire from any enemy it had not seen, from any side; **2**
      alert — only from outside the arc it watches (decision 85); **3**
      stood to — not caught. Set in a scenario per side
      (`"readiness": {"RED": 1}`) or per force; ⚠️ a defender not given one
      is alert too. Not quite as before, though: a default (regular) force
      caught unready is now shaken two turns, not one, and a force is caught
      at most once before it stands to — the standard measurement does not
      move (below).
    - **Rises, never falls** (⚠️ ours, all three): a level for an indication
      of the enemy — a charge it finds, shells landing within 300 m (in
      practice beyond a shell's suppression reach, since a force inside it
      has been fired on); to 3 at the sight of an enemy force, when it aims
      at one or gives covering fire, and the moment it is fired on. Tunnel
      entrances wait for underground warfare (backlog 5).
    - **Recovery by experience** (`SURPRISE_RECOVERY_TURNS`): a force caught
      unready fires at ×0.4 for 4 turns green, 2 regular, 1 veteran, and an
      elite one is not shaken at all — halving with each step (⚠️ ours).
    - **Spotting** (`READINESS_SPOTTING`, the author's go-ahead the same
      day): the chance a force picks up an enemy force, or finds a charge,
      ×0.5 unaware, ×1 alert, ×1.15 stood to (⚠️ ours). Without it an
      unaware force saw the enemy coming as well as any other and stood to
      before the first shot. A drone's look is the drone's, not the force's.
    - **Its own, not the enemy's**: the card shows a force's readiness to its
      own side, in a game that plays the rule; `outsideView` strips
      readiness, surprise, the position's front and the watched arc from
      what the other side sees.
    - **Measured** (docs/balance.md, sixty-second round): the standard
      measurement does not move beyond noise (44%, 32%, 19%; flank plans
      33%, 17%) — every force in those battles starts alert and stands to
      at contact. In the raid (the militia unaware), the scripted raid does
      *worse* against a militia that sees less (7% and 2% against 9% and 8%
      with it alert): a militia that has not seen the raid does not fire,
      so it stays hidden, and the scripted attack does not search for it —
      more battles run out of time (52% against 36%).

87. ✅ **Quality beyond small arms** (2026-10-06, the author, on the raid's
    diagnosis: "rifle grenades should act similar to grenades and small
    arms"; the breakpoint "by quality type"). Two `GameOptions`, both on for
    a new game and off for a recording made before them:
    - **Rifle grenades** (`qualityGapGrenades`, `QUALITY_GAP_EXPLOSIVES`):
      decision 84's gap is a factor on each man's chance in the burst, as it
      is on a rifleman's chance to hit — a rifle grenade within reach always
      lands (the document's 100%), so the skill is in where. Against the
      enemy only — the grenadier's own men caught in it take it as before —
      and with the quality gap and direct HE as a shell, as both are in a
      new game. A man's chance moved to or from certainty changes how many
      times the dice are drawn, so a new game plays differently from an
      old recording of the same seed. ⚠️ Ours: the RPG and the tank round
      are left as they were.
    - **The breakpoint by force type** (`qualityBreakpoint`,
      `QUALITY_BREAK_SHIFT`): irregular −10 points, regular 0, elite +20, on
      the posture's breakpoint (decision 67) — an attacker gives up at 20%,
      30% and 50%, a defender at 40%, 50% and 70%; a side of several types
      takes the mean of its men on foot (a vehicle's crew does not move
      it), a force with no quality counted regular.
      ⚠️ The shifts are ours.
    - **Measured** (docs/balance.md, sixty-third round): the standard
      measurement does not move (no force in it has a quality); the raid
      wins 26% and 23% (from 10%). Its 48 battles in 100 that end without a
      shot are the sight inside houses, left for the urban combat work
      (backlog 23).

88. ⚠️ **The attacking computer plays a competent plan, not the harness's
    bare defaults** (2026-10-07, **ours — the author has not seen it**).
    `BROWSER_ATTACK_PLAN` / `BROWSER_ATTACK_FIRE` in
    [`computerSide.ts`](src/app/computerSide.ts): two scouts to observation
    points that overlook the objective (`scoutFrom: "vantage"`), the rest
    waiting in dead ground, the guns held until a scout has a mark it is
    sure of to 40 m, four smoke missions to screen the crossing, and the
    plan kept under fire when nothing is sure.
    - **Why not the defaults.** `DEFAULT_FIRE_CHOICES` fires on the plan's
      registered points from turn 1 with nobody looking. The company then
      walks into its own danger-close rounds (decision 63, S4) and breaks
      without the defender firing a shot — driven in the browser on
      `telAzekaAssault`, the attack broke on turn 16 against a player who
      gave no order at all, and the harness measures the same choices at
      **0% attacker wins**. That is not an opponent.
    - **Nor is waiting for contact enough on its own**: with no scouts the
      company walks blind onto the position and is measured worse still —
      0% wins, 17% of its men down against 5%, the median battle 9 turns.
      The scouts are what make the fire policy worth having.
    - **Measured**: the same choices give **10%** on `telAzekaAssault` and
      15% on `telAzekaAssault2` (60 battles from seed 1000). Driven in the
      browser, the computer took the position on turn 29 against a passive
      defender, laying three smoke screens on the way in.
    - The figures are the harness's, carried over; no new balance round,
      and the standard measurement is unchanged. This changes only which
      options the *browser* hands its attacker, never the rules — which is
      why it is a ⚠️ to be confirmed rather than a rule to be measured.
      Recorded on [balance.md](docs/balance.md), *What the browser's
      attacking computer is given*, with the commands that reproduce it.
    - **Open for the author**: whether single-player should offer a
      difficulty at all, and what a weaker setting would take away —
      fewer scouts, no smoke, or the bare defaults as an "easy".

89. ✅ **A commander makes fire teams out of his own forces** (2026-10-11,
    the author: "a commander should be able to build fire teams out of his
    forces, including on the fly — then it becomes a force just as any
    other"). `Game.detachTeam` takes named men out of a force and makes
    them a force at the same place, with the same protection, carrying
    their wounds, fatigue and morale. `Echelon` gains `team`.
    - **Nothing treats it specially** afterwards: it is found, shot at,
      suppressed, broken and ordered like any other infantry — which is
      what the ruling asks for.
    - **It buys no extra action**: the team inherits `firedThisTurn`,
      `movedThisTurn` and `ranThisTurn`, and inherits `stationaryTurns`
      and `camouflageTurns` so it gains no fresh concealment either.
      Without that, splitting would be free and so always right.
    - **What it costs**: a force is neutralised by a share of its own
      strength, so a four-man team is finished by its second casualty
      where a squad takes four. The *side's* breakpoint does not move —
      `sideBroken` counts men, not forces.
    - ⚠️ A team with no leader among its men makes its first man one: ours,
      because there is no seniority to read and a roll would move every
      later die.
    - **It is what makes Battle Drill 2A playable at all**
      (`SquadDrill.fireTeams`), and that is the one doctrinal element that
      pays: `telAzekaAssault` 5% → 12% on the old order of battle, with
      fewer losses (docs/balance.md).

90. ✅ **The dismounted medium machine gun, at doctrine's reach**
    (2026-10-11, the author: "doctrine and real life (high fidelity) data >
    our rule, and in that case we adjust our rules").
    - **The conflict**: ATP 3-21.8 (2024) para **C-119** has medium machine
      guns in a base of fire engaging to **800 m**, and its Appendix C
      table gives the M240-series bipod/area 800 m, bipod/point 600 m,
      tripod/area 1,100 m, grazing 600 m. Our infantry table stops at
      **400 m**.
    - **The adjustment**: a force carrying one (`Unit.mediumMg`,
      `makeMachineGunTeam`) fires `MEDIUM_MG_BANDS` — the document's own
      machine-gun table, transcribed, plus one band carrying it to the
      published 800 m. `GameOptions.mediumMg`, on for a new game and off
      for a recording made before it.
    - **Decision 25 is not reversed.** ירי מקביל is still a vehicle's
      coaxial gun, and a *rifle squad* still fires נק"ל\מקלעים only. What
      decision 25 refused was giving every squad's rifles machine-gun
      chances; a crew-served medium machine gun is the weapon that table
      was always describing.
    - ⚠️ Ours: the 701–800 m band's 10%. The document stops at 700 m and
      gives no value past it; doctrine gives the reach but no hit chance.
    - **Every platoon now has a weapons squad** of two such teams, and the
      scenarios were **re-based** on it (the author: "re-base"). The
      ratios the scenarios are named for survive exactly, because both
      sides gained them at the doctrinal rate. The raid is left alone: a
      special force without fire support, against a militia.
    - **Measured**: the machine gun helps the defence more than the
      attack — the attacker now loses a median 3 men before it goes in,
      where it lost none. The 3:1 attack is at 5–10% against decision 68's
      40–55%, and the gap has widened (balance.md, *RE-BASED*).
91. ✅ **A burst of small arms suppresses by its volume** (2026-10-12, the
    author: "yes to all three, implement and measure", on the review in
    [docs/small-arms-suppression.md](docs/small-arms-suppression.md)).
    - **Before**: a flat `SUPPRESSION.directFire` 10 a burst, hit or not,
      whoever fired it, at whatever cover — so a two-man team suppressed
      as much as a squad, and a hole spared a man about 12% of the
      suppression against half the casualties.
    - **Now** (`VOLUME_SUPPRESSION`): 1.7 a man firing — a machine gun,
      a team's or a coaxial, counts as nine — × the target's cover factor,
      + 5 a hit as before. Cover factor at full cover 0.5 against rifles,
      0.75 against a machine gun; at partial 0.75 and 0.9; in a straight
      line between, so a dug-in position's flank or rear (decision 85)
      spares less. Firing from the hole costs hits (decision 23), not
      this. An assault's reply (the trial variant) meets men who have
      left their cover, so it reads none, as its hits do. Calibrated on CDEC's SASE II/SUPEX: one squad keeps about half
      a line of foxholes down, three keep nine in ten.
    - ⚠️ Ours: the four cover factors, `perRifleman`, and the machine gun's
      nine. The data gives the volumes and the direction, not the ratios.
    - **Unchanged on the author's ruling**: the hit side (no source gives a
      hole's cut in hits — BRL Report 761 was not found), and the halving
      every turn (the lifting-of-fires question).
    - `GameOptions.suppressionByVolume`, on for a new game, off for a
      recording made before it; `scenario-sim --flat-suppression` plays the
      old rule.
    - **Measured** (balance.md, *Suppression by volume*): exactly as
      calibrated in isolation — one squad suppresses a dug-in squad, two
      still only suppress, three pin — and **almost nothing in the
      battles**: 3:1 56% → 54%, 2:1 40% → 36%, explosives 46% → 46%, all
      within ±7. The defence is pinned in about 60% of its turns in
      contact, under either rule, and two-thirds of that is the attacker's
      shells alone; small arms alone pin it in 1–3%.
92. ✅ **A shell's suppression is a chance, not an amount** (2026-10-12,
    the author: "yes to all three, implement and measure", on the review
    in [docs/indirect-suppression.md](docs/indirect-suppression.md)).
    - **Before**: every round near a force added 25 / 12.5 / 6.25 by
      FM 7-90's radii, the first or the twentieth alike, so one 24-bomb
      mission put a force at the cap of 100 — two turns pinned and a third
      suppressed for every mission.
    - **The reading**: FM 7-90 B-7 states those radii as *probabilities* —
      "probably" within 30 m, "a 50 percent chance" within 75 m,
      "little" beyond 125 m.
    - **Now** (`SUPPRESSION_CHANCE`): each round a chance of 0.9 / 0.5 /
      0.1 by band (1 inside its blast); a turn's rounds of one mission
      combine as P = 1 − Π(1 − p); the force takes 0.5 × P × (100 − its
      suppression). One sure mission on a fresh force gives 50 — pinned
      that turn, suppressed the next, clear the third, as British WWII
      OR's 3–5 minutes say; one bomb within 30 m pins; fire without end
      settles near 67. Every round still counts as shelling for the nerve
      and the fire log.
    - ⚠️ Ours: the 0.5 share, and "little" read as 0.1.
    - **Direct HE fired as a shell stays on decision 75**: one round in its
      own fire action, weighted as a direct-fire round, with no 24-round sum
      to saturate. The same FM 7-90 bands are read as chances for shells and
      as scaled amounts for direct HE, on purpose — change it only on a ruling.
    - The chances combine **per mission**: two missions on one force in a
      turn add 50 + 25. With fire assigned as missions (every scenario) the
      second costs a mission, which is the tradeoff; a sandbox side with
      unlimited fire could split it into one-round calls and saturate a
      force again, as it always could.
    - **Unchanged on the author's ruling**: the radii, the roof's half,
      the halving every turn; no factor for an open hole (SUPEX IIIA found
      none for the 81 mm) and none for a burst behind a force.
    - `GameOptions.suppressionByChance`, on for a new game, off for a
      recording made before it; `scenario-sim --shell-amounts` plays the
      old rule.
    - **Measured** (balance.md, *A shell's suppression as a chance*): 3:1
      **54% → 45%**, into its 40–55% band, the attacker's losses 8% → 11%;
      2:1 **36%, unmoved**, still just over 20–35%; explosives 46% → 49%;
      urban 13% → 16%. The defence is still pinned in about 53% of its
      contact turns, by shells: twelve missions keep fire on it most
      turns, and continuous fire still pins — as doctrine says it should.
93. ✅ **Mortars by doctrine: the weapons, the allotment, the fire plans**
    (2026-10-12, the author: "yes to all three, implement and measure", on
    [docs/mortar-allotment.md](docs/mortar-allotment.md)).
    - **Weapons** (`DOCTRINE_MORTARS`, beside the document's table, research
      figures only): the **60 mm** (`lightMortar`, a company's own, ATP
      3-21.10 1-25; ARES 150 m²; suppression 20 / 35 / 50 m; 30 a minute)
      and the **120 mm** (`heavyMortar`, the battalion's; ARES 650 m²;
      65 / 125 / 200 m; 16 a minute). The document's `mortar` is the 81 mm,
      named so in the UI now ("מרגמה 81").
    - **Tubes** (`FireAllotment.tubes`): a section two, a platoon four
      (ATP 3-21.90 1-65). Absent, the old figure — the 81 mm's three — so
      every recording replays.
    - **Allotment** on the three company battles on the tel: the attacker,
      the main effort, its own **2 × 60 mm** (eight missions of 10, 80 rounds)
      and the battalion's **4 × 81 mm** with priority of fires (twenty of
      8, 160 rounds); the defender its company's **2 × 60 mm** (80 rounds).
      ⚠️ The rounds are ours — doctrine gives no basic load; the anchors are
      a company Stryker's 77 rounds of 60 mm and the 320-round task-force
      example. `yokneamUrban` keeps its allotment.
    - **Fire plans** (`callAttackerFire`, `callDefenderFire`; both sides,
      the browser's and the harness's): three to five planned targets; a
      **priority target** with missions held back (`FIRE_RESERVE`, ⚠️ the
      counts ours) — the attacker's on its heaviest tube, fired as the
      assault closes from 400 m and lifted at 100 m; the defender's **FPF**
      (its first registered target, 100–400 m out on the line of attack)
      fired when an attacker reaches it, until the rounds run out; and
      otherwise fire only on a planned target or, as **immediate
      suppression**, on a firer of its own squads. No mission on a sighting
      off the plan. `scenario-sim --legacy-fire-plan` plays the old policy.
    - FM 7-90's "should seldom consist of any less than five rounds for
      each mortar" (1992, App. B, p. B-9) is genuine — the corpus lacks the
      superseded FM 7-90, and the code had paraphrased it — so it stays,
      quoted exactly. It is said of the 60 mm section, which is why its FFE
      is **10**, five a tube.
    - ⚠️ Also ours: the 120 mm's low rate (1), its roof penetration (0.1)
      and building damage (8), the 60 mm's (2; 0 through a roof, FM
      3-06.11's "cannot penetrate most rooftops"), the attacker's 400 m to
      call its priority target. **Tube smoke stays the 81 mm's**: a side
      with only 60 mm — the defender on the tel — lays none from its tubes.
    - A browser battle saved before this resumes on the new fire plan, its
      six old targets read as FPF, priority target and plan.
    - **The typed questions** (Jev, Claude and the rule commander) ask a
      priority target in planning, hold its missions back, and offer it in
      every fire question; each mark says if it is on a planned target or
      firing on the squads (question set 2026-10-12.1). The reference
      plans' 2:1 median stays low under every fire policy (balance.md, *The
      fire question by doctrine*).
    - **The raid** (decision 87) falls to 3%: its 26% came largely from
      the old defender's missions on the raid among its own houses
      (balance.md, *The stale tables on the new baseline*).
    - **Measured** (balance.md, *Mortars by doctrine*): 3:1 **50%** and
      2:1 **25%**, both in band; explosives **23% / 25%**, far below 60–80
      (no artillery in the company battles); urban **56%** (16% before —
      the fire plans, not the allotment, which it kept).
94. ✅ **The 75% is a whole-war figure, for battalion and above** (the
    author, 2026-10-12: "We will treat the 75% casualty rates as a whole
    war figure that will mainly be relevant for battalion and above. When
    we get there, we will add artillery and air support, which will be
    available for company on a scenario by scenario basis according to
    allotment by superior echelon.")
    - **Amends decisions 43 and 81**: the explosives' share of losses
      (60–80%) is **no longer a target for a company battle**. It is
      reported, not tuned to. A company fights with the mortars doctrine
      gives it (decision 93); the 23–25% it now measures is what that fire
      does, not a fault.
    - **It becomes a target at battalion and above**, when artillery and
      air support arrive (backlog 10 and echelon scaling).
    - **A company gets artillery or air only by scenario**, as its
      superior echelon allots it — as the battalion's 81 mm reach the
      tel's attacker now (decision 93), never by default.
    - The company bands that stand: 3:1 40–55% and 2:1 20–35% (decision
      68), now 50% and 25%.
95. ✅ **Artillery allotted to a company by its superior echelon** (the
    author, 2026-10-12: "give the attacker more fire", after decision 94;
    twelve missions his choice of the measured points).
    - **Calling**: a company calls a weapon its superior echelon allots it,
      though decision 37 puts that weapon at battalion and above. Below
      company there is still no indirect fire at all (37), and a commander
      must be in control to call (55).
    - **`telAzekaAssault2`** (the 2:1): BLUE is allotted a **155 mm battery,
      twelve missions of six**. As its heaviest tube the guns carry the
      priority target's four held missions (decision 93), the rest free for
      planned targets. The 3:1 is given none — it is in band without.
    - **The guns' distances** (⚠️ ours): called for the priority target from
      600 m, the mortars' 400 m plus two turns' walk, since they land two
      turns after the call; lifted at **300 m**, the 155 mm's risk-estimate
      distance for 0.1% incapacitation at a third of its range (TC 3-21.76,
      2025, Table 3-3), held **at landing** — the call needs 400 m, two
      turns' walk more — for the squads that close; a force that stands
      still, a scout at its post, needs the 300 m. The mortars lift at 100 m
      at the call, from the moving squads, as before. Every path holds it:
      the scripted plans, the legacy plan, the fire question (a mark no tube
      may fire on is not offered).
    - **Measured** (balance.md, *Artillery for the 2:1*): standard 2:1 25% →
      **31%**; reference plans' 2:1 median 8% → **15.5%** (4 missions:
      21% and 13.5%). The fire and flank plans reach the band; the move-up
      and deliberate plans stay at 6–13% whatever fire they are given.

96. ✅ **Closed terrain is fought soldier by soldier, on a plan** (the
    author, 2026-10-15: "Fighting in closed terrain (trenches, houses,
    under ground) should be simulated to the soldier level … in a manner
    similar to 'Door Kickers 2'"). Designed in
    [docs/urban-design.md](docs/urban-design.md); **in the game since
    2026-10-20** (the coupling's first slice, below).
    - **Two layers.** The tactical map is unchanged. Inside a house, a
      trench or a tunnel, soldiers are individuals on a grid of their
      own. The two are coupled: a soldier at a window fires out and is
      seen through it, and a round through a window, a roof or a breach
      lands in a room.
    - **Floor plans are randomised**, generated from the footprint and
      seeded from the game's seed and the building's id, so a replay and
      both sides get the same house.
    - **Commanders plan; soldiers act by doctrine.** On both sides,
      inside as outside, nobody moves a soldier. The attacker plans
      entry, order and grenades. The defender plans rooms held,
      loopholes and fallback. The drill is TC 3-21.76's Enter and Clear
      a Room. The interior advances in plan-then-execute ticks inside
      the 60 s turn, not in real time.
    - **One resolver, two modes.** Squad and platoon played by hand
      open a separate planning and playback screen. Company and above
      resolve the same fights headless, without graphics.
    - **Where it runs**: on the PC itself. A phone may hand it to a
      server, which is why the resolver must stay bit-identical across
      devices, using basic arithmetic only (urban-design.md, *Cost and
      determinism*).
    - **In the game: the fight inside, coupled to the turn** (2026-10-20,
      `GameOptions.closedTerrain`, on for a new game, off for a recording
      made before it; [`interior/coupling.ts`](src/engine/interior/coupling.ts)).
      - A force assaults a force inside a building, which takes it to the
        front door. **Only an assault order goes in; a force at the walls
        fights from outside** (the author, 2026-10-20). The two then fight
        it out room by room on the building's floor plan, a minute a turn,
        as the turn closes and before the morale step.
      - While it lasts, neither force moves or fires outside. Wounds and
        losses come back onto the men, and a force routed, given up or
        spent leaves the fight. Defenders who withdraw come out of the front
        door. Each side learns whom it is fighting, and the log names only
        its own forces.
      - The assault that goes in keeps an assault's rules: once a turn,
        answered by covering fire, and only within the assault's 25 m of
        the door.
      - Measured, 100 battles from seed 1000: **the raid 3% → 13%**
        attacker wins (22% while reaching the walls also went in), out of
        time 93% → 76%. `yokneamUrban` 60% → 58%: its defenders hold the
        edge houses and are fought from outside. The tel is unchanged
        (balance.md, *The fight inside, in the game*).
      - **Played by hand, the fight inside opens as a tab** beside the
        outside map, as a phone's browser opens one (the author,
        2026-10-20; urban-design.md, *Two modes, one resolver*). **Built
        2026-12-25** (urban-design.md, *Order of work*, step 5): the tab
        plays the last minute second by second under the side's own fog,
        and takes the force's plan inside (decision 101).
      - **The plans inside, unless otherwise planned** (✅ the author,
        2026-10-20): the attacker goes in by the front door with a grenade
        into each room, in teams of four, and the defender spreads one man
        per room (`defaultDefence`). ⚠️ Ours: that he holds them prepared
        if his force has a front.
      - Not yet: windows firing out and being fired into, rounds landing
        in a room, joining a fight already going on, and the players'
        own plans inside.
    - **Built before it** (2026-10-16):
      - the floor plans,
        [`interior/floorPlan.ts`](src/engine/interior/floorPlan.ts);
      - the headless fight inside,
        [`interior/resolver.ts`](src/engine/interior/resolver.ts):
        commanders' plans as data, the room-clearing drill, fire,
        grenades and the d10 wounds, second by second. Measured with
        `npm run interior-sim` (balance.md, *The fight inside, first
        measured*).
      - **A methodical search of each room taken** (the author,
        2026-10-16): sized so a squad takes **about 20 minutes** over a
        lightly held two-storey house, with the fighting adding to it.
        3.5 s a square metre (⚠️ ours, by the ruling), from the real data:
        Fallujah's "80 to 100 houses a day with a platoon or a
        company-sized element" and an ARL Ranger squad's 30 minutes
        (urban-doctrine.md).
      - **A firefight's own time** (the author, 2026-10-16): a room
        taken under fire is held **5 minutes** longer to reorganise, and
        each man put out halts his team **10 minutes** to see to him and
        carry him out (⚠️ both ours, ATP 3-21.8 and ATP 3-06.11 name the
        steps without times). A house nobody holds takes a squad about
        20 minutes, three prepared defenders toward an hour: the real
        data's 20–60 (balance.md, *What a firefight inside costs in
        time*). The author accepted the anchor the same day: about 20
        minutes is a house nobody holds, and one defender takes about 32.
      - **Top-down with its gains and its costs** (the author,
        2026-10-16, from ATP 3-06.11 C-30 and C-103 and ATTP 3-06.11
        7-146 to 7-148):
        - Gains: the defender watches the way in he expects, and is
          caught unready from behind. He falls back, down and out when
          the attack comes from above, or up and cornered when it comes
          from below. Stairs take 3 s down and 6 s up.
        - Costs: 3 minutes to get onto the roof, one team at a time
          through the hatch, casualties above uncleared floors halting
          their team half as long again, and coming down the stairs is
          heard.
        - Result: against defenders who fall back it costs 12% fewer men
          and 5–9 minutes more. Against defenders who hold it saves
          nothing (balance.md, *Top-down, built and measured*).
        - Defenders fall back under fire too. In a house of one
          stairwell, a top-down team that holds the stairs corners the men
          on each floor: few are driven out, and the author ruled that
          realistic for a house (2026-10-16).

      Figures in [`data/interior.ts`](src/engine/data/interior.ts), all
      ours (⚠️), listed on balance.md.
    - Supersedes `OWN_OBJECT_SIGHT_M` for a force inside a building, and
      the first draft's postures (at the windows, back in the room).
    - **The attacker knows of a house only what is reasonable to know
      from the outside**: its outline, storeys, and the doors and windows
      his men have seen. Special operations planned on intelligence of
      the inside are a separate topic. The scenarios' time limits wait
      for the resolver to measure a clearance (both answers by the
      author, 2026-10-15).
    - **The urban target band is decision 68's** (the author, 2026-10-15,
      accepting the proposal from the research): 3:1 against a prepared
      position 40–55%, 2:1 20–35%. **A town costs the attacker time, not
      outcome**: an urban attack should take about **2×** as long as the
      same attack on open ground (⚠️ the brigade figure, extrapolated to a
      company), and should not cost more losses per turn. ATP 3-06's
      9:1–15:1 (Table 5-1) is doctrine's planning advice, not a target
      the rules are tuned to. Evidence: The Dupuy Institute's *Combat in
      Cities* (2002), 137 division battles of 1944, no urban attack
      failing between 1.15:1 and 2.56:1 (0 of 14, against 12 of 55 in the
      open); Dstl (Syms 2023), 145 battles, attackers winning 88% in
      towns against 59% in the open; both at about half the attacker's
      daily loss, and the advance at ½–⅓ of the open rate. Neither has
      more than a handful of company-level cases (urban-design.md, *The
      urban band*).

97. ✅ **A grenade's smoke needs a man to deliver it** (the author,
    2026-10-20: "a hand-thrown smoke grenade needs a thrower of the side
    within throwing range of where it lands"). Found in a played battle: BLUE
    laid a pot on turn 1 470 m from its nearest man, beside RED's command
    post, because `deploySmoke` checked only who may call it. With
    `GameOptions.smokeNeedsThrower` (on for a new game, off for a recording
    made before it, which replays as played):
    - **A hand pot** (`grenade`) lands within **35 m** of a fit man of the
      side: an infantry force or a command group, not a vehicle. TC 3-23.30
      (2021), app. B, gives the M18's "Average Throwing Distance" as 35 m
      standing (25 kneeling, 20 prone).
    - **Rifle-grenade smoke** (`rifleGrenade`, a new source) lands within a
      rifle grenade's reach (100 m, the explosives table) of **"any infantry
      with a rifle grenadier"** (the author, 2026-10-20). That is a launcher
      for every four men still fighting (`RIFLE_GRENADIERS`, his ruling of
      2026-09-28, moved from the drill into the engine so both read one
      figure): a squad or a fire team of four, not a machine gun team of
      three, a command group or a vehicle. Until now the drill's screening
      smoke (Battle Drill 2) fired it as `grenade`, which is what let the
      pot fly anywhere.
    - **A smaller screen than a pot** (the author): **10 m** (⚠️ ours, no
      source sizes a 40 mm smoke cloud) against the pot's 25, for one turn.
      Further limits wait for ammunition (backlog 12). Measured, 200
      battles from seed 1000: the doctrinal drill (`--drill doctrinal
      --gate --rear-security`) keeps 53% / 25% attacker wins, with one 3:1
      battle a draw rather than a defender's win, and the standard
      measurement is identical (50% / 31%).
    - A force routing, given up or neutralised throws nothing, and nor does
      a man put out or broken, as `fireGrenadiers` treats him. Refused with
      a reason the app words (`SMOKE_REFUSAL`), and the UI offers a source
      only to a side that has somebody to deliver it.
    - Like a hand pot, it needs no line of sight to where it lands.
98. ✅ **Through the windows: a fight inside meets the street** (the
    author, 2026-10-20, every option as proposed). Decision 96's coupling
    left a force fighting inside unable to fire, and open to fire from
    outside on any of its men, wherever he stood. With
    `GameOptions.windowFire` (on for a new game, off for a recording made
    before it, which replays as played), and **only in a building where a
    fight is going on** (a garrison with no assault yet keeps the rules as
    they stand):
    - **Who stands at a window is the plan's.** Unless otherwise planned,
      a defender whose room has a window facing the enemy stands at it;
      one whose room has none stands back in it, "back from the windows in
      the shadows of the room" (ATTP 3-06.11 (2011), para 6-50). At the
      window he fires out and is seen; back in the room he is neither, and
      fights only inside. ⚠️ Ours: "facing the enemy" is a window whose
      outside faces the assault, where it stands at the door as the fight
      begins (not the whole side, which a defender has not all seen). A man
      who falls back to another room leaves his window.
    - **Fire into the building** finds only men at a window facing the
      firer, each seen through that window alone: the sight line runs to
      the window. Nobody at such a window is no target, and the shot is
      refused before anything answers it. ⚠️ Ours: the attackers clearing
      it man no windows, so only those still in the street outside the
      door can be hit from outside, with any defender who fell back out of
      it. Two forces fighting each other inside fight there, room by room,
      and do not also shoot each other by the rules outside.
    - **Fire out** is the force's, by the rules outside, counting only its
      men at windows facing the target, each with his own sight line; its
      rifle grenades, no more launchers than those men.
    - The computer's drill aims by what the engine fires by
      (`Game.canEngage`), and a force fighting inside picks no target in
      its own fight.
    - **Spotting follows the windows too** (the author, the same day: "yes,
      like fire does"). A force fighting inside is spotted, and spots,
      only through its windows, by the same test the shot is taken by
      (`Game.spots`); two forces fighting each other inside see each other.
      So is the fall of a round watched (decision 33), and what a side is
      told it saw happen (decision 17). A hold-fire order's engagement
      range chooses by `Game.canEngage`. **Morale's seeing too** (the
      author, the same day): armour fear, a friend breaking in sight, and
      who watched a rout.
    - **Rounds that get in go off in the room they strike.** A window
      critical (decision 77) bursts in the room of the man at that window;
      a round through the roof, in the top-storey room under where it
      landed. Its ×2.5 falls on every man in that room, of both sides, and
      on nobody else in the building.
99. ✅ **Joining a fight already going on** (the author, 2026-10-20, every
    option as proposed). Until now a second assault on a building with a
    fight in it was refused. With `GameOptions.joinFights` (on for a new
    game, off for a recording made before it, which replays as played):
    - **A force of the attacking side** that assaults into a building its
      side is already clearing joins the fight as the turn closes: new
      teams of four at the front door, each taking rooms not yet taken, by
      the same drill (`InteriorFight.join`).
    - **Unless otherwise planned, the same defaults** as the first force:
      by the front door, a grenade into each room, teams of four.
    - **A force of the defending side is refused** for now: a counterattack
      inside means clearing back through rooms the attacker holds, which is
      its own design. Until then it fights from outside.
    - The log names the joining force to its own side and the umpire; the
      defender reads only "כוח אויב נוסף נכנס למבנה".
    - A force that broke and left the fight, and has rallied, goes back in
      the same way. ⚠️ Ours: only an assault on a force in that fight
      joins it; an enemy force inside the building but not in the fight is
      not reached by it, and the assault is refused as before.
    - The computer's drill did not use it at first (12 fights in 20 raids,
      no joins); decision 100 is how it does.
100. ✅ **The next squad follows the one clearing a house** (the author,
    2026-10-20, every option as proposed). The computer's drill, from ATP
    3-06.11 (2024): "at least one Infantry squad per floor to maintain
    momentum" (para C-3), and "the platoon sergeant must follow close
    behind with the next squad ready to reinforce the clearing squad"
    (para C-107):
    - For each house its side is clearing, **the nearest other squad of the
      clearing squad's platoon** follows — not a scout, a base of fire, a
      supporting platoon or a squad in a fight of its own.
    - It **waits in cover near the door**, within assault reach of the door
      and of the defender's mark, outside every building.
    - It **goes in** (an assault, which joins the fight: decision 99) while
      the house has more storeys than squads fit to clear it: a floor
      needing a squad (C-3), or the clearing squad spent (C-107). **Never
      more than a squad a floor** (C-107: more "can become unwieldy").
    - ⚠️ Ours, the author's choice: a squad is spent once **half the men it
      took in** are out of the fight. Doctrine names no number.
    - Only the following squad goes in after a defender already in a
      fight; the drill's other squads fight him from outside.
101. ✅ **The plans inside, as data** (the author, 2026-10-20, every option
    as proposed). A force's plan for a fight inside a building is an order
    the engine carries out (`Game.setInteriorPlan`, journaled), never where
    each man stands. What it leaves out is the default, "unless otherwise
    planned". By today's control being temporary, this is what an OPORD
    fills one day; there is no screen for it yet (the UX pass).
    - **Attacking:** by the front door or **from the roof** (by decision
      96's figures: the climb, then teams through the hatch at the
      interval), a grenade into each room or not. The roof needs stairs:
      a house of one storey, or none, refuses it. **Teams are doctrine's
      four**, not the plan's (the author, the same day): teams of two
      measured a quarter quicker for the same losses, a dominated choice
      (balance.md).
    - **The computer gives no plan yet** (the author): it fights by the
      defaults until a scenario with fights inside can tell the levers
      apart; in the raid none but teams of two moved outside noise.
    - **Defending:** the storeys held, at the windows facing the enemy or
      back in the rooms, the attack expected from below or above, fall
      back or hold to the last. The drill spreads the men over the rooms.
    - **When:** at planning or any turn. Once a fight begins its way in is
      fixed; grenades, and falling back or holding, are read again every
      turn.
    - **Men on the roof are seen and hit** (the author, the same day):
      while they wait for the climb and the hatch they are shown to the
      street at the roof's edge, at roof height, and a round that comes
      down on that roof catches them in the open, whatever its fuze.
    - **The plan rules grenades inside** (the author): the assault's own
      grenades are for an assault fought outside.
    - A team split off a force takes the force's plan.
    - ⚠️ Ours: two forces going in at once with different ways in go by
      the first's; two defending forces' expectations, by the first that
      states one. A fight entered from the roof is not joined through the
      door (decision 99). On the roof, a man is seen at the edge nearest
      the one looking, at his full height; a round is as far from him as
      it is from the roof — at him, when it comes down on it.
    - Breaches, mouseholes, loopholes, the order of rooms and the support
      element's place come later (urban-design.md).
102. ✅ **A side's break reaches inside** (the author, 2026-10-20, on the
    recommendation "2 now, 3 later"). A side that breaks (decisions 44 and
    67: a defender at half its men down or broken, an attacker at 30%)
    ended the battle while its men inside went on fighting room by room:
    in `yokneamHouse` no fight inside ever finished. With
    `GameOptions.breakEndsInside` (on for a new game, off for a recording
    made before it), as the turn closes, after the morale step:
    - **A broken defender's men inside give themselves up** where they are
      (the author: "surrender"), as morale's surrender does outside, and
      the house is the attacker's.
    - **A broken attacker's men inside leave by the front door**, and the
      attack inside is over.
    - The log tells each side in its own words; the enemy is not named.
    - Judged whenever a side may have broken — after every action, and as
      the turn closes — since the game is judged over the moment it does.
    - ⚠️ Ours: both sides broken at once, the attack inside is over and
      the house stays the defender's. A force gives up whole, as morale's
      surrender does, with any of its men who had already left the house.
    - **Later (the author's "3"):** morale inside the house itself — a man
      who breaks stops fighting there — and the battle not judged while a
      fight inside goes on. With the defender's counterattack inside, since
      both need men inside who react to how it is going.
103. ✅ **Morale inside the house, and the battle waits for it** (the
    author, 2026-10-21, every option as proposed: the first two of his
    "later" from decision 102). With `GameOptions.moraleInside` (on for a
    new game, off for a recording made before it):
    - **A man who breaks stops fighting inside.** Morale is judged outside,
      once a turn, by the same rules as anywhere (the author: "same rules
      as outside" — a comrade down, wounded, under fire, outnumbered); the
      fight reads it as the minute begins. A broken man fires no more. **A
      broken attacker leaves** the fight by the front door. **A broken
      defender falls back** when pressed, even under a plan to hold, and
      **gives himself up** once he is cornered: out of the battle, a
      prisoner, not hit (`Soldier.captured`). A man rallied fights again
      where he stands.
    - **The battle waits for a fight inside**: neither side's break is
      judged while one goes on — men of both sides still in it. It is
      judged when the last one ends — cleared, repulsed, or its men broken
      — or at the scenario's limit; the battle outside goes on meanwhile.
      A house its defenders have all left or given up is being searched,
      not fought for, and nothing waits for that. Decision 102's surrender
      and withdrawal stay for a battle recorded before this one.
    - An attacking force whose men have all broken and left is out of the
      fight, at the door: free for orders, and to go back in once rallied
      (decision 99).
    - The log tells the defender how many of his men gave themselves up,
      and the attacker only `casualtyReport`'s band (a prisoner is a loss).
    - ⚠️ Ours: cornered is **found** — an attacker has him in sight, and he
      gives himself up before that attacker fires; a broken attacker is
      gone at once, the walk back out through the rooms cleared not
      modelled. As before, a force whose men break together breaks whole
      (decision 19): it routs out of the fight, or, cornered, gives itself
      up whole. `Soldier.captured` is recorded but not yet shown apart from
      a casualty (the UX pass).
104. ✅ **The defender's counterattack inside** (the author, 2026-10-21:
    "both from the outside like you suggested, and the defender in the
    house tries to retake rooms and is not static"; ATP 3-06.11 (2024),
    para 4-96: "local counterattacks with the smallest available
    resources to prevent enemy forces from consolidating"). With
    `GameOptions.counterattackInside` (on for a new game, off for a
    recording made before it):
    - **The defenders inside are not static.** A defender goes back into a
      room beside his that the attacker took and has left — nobody of the
      attacker's in it — and once he is in it, it is the defender's again:
      fire teams "can only secure where they are, not where they have been"
      (para C-79). The attacker has to take it again, and a team beyond it
      is cut off from the door until it does. One man a room; never a man
      broken, or one whose plan holds him to the last.
    - **From outside** (decision 99's refusal lifted): a force of the
      defending side that assaults an attacker fighting in its house goes
      in at the front door, as new teams of four, and clears the
      attacker's rooms back by the same drill — a grenade into each, through
      the ground the defender still holds, storey by storey to the nearest
      with rooms of the attacker's; the attacker's men hold what they took
      as the defender's do. A broken counterattacker leaves, as a broken
      attacker does (decision 103). The fight is not cleared while a
      counterattack is still at it.
    - **The computer's drill**: decision 60's reserve counts a post whose
      squad is defending a house being cleared round it as lost, and goes
      for the enemy at it at once, before the house is cleared; its assault
      on an attacker fighting inside goes in.
    - The log names the counterattacking force to its own side and the
      umpire; the attacker reads "האויב פתח בהתקפת נגד בתוך המבנה".
    - Fighting room by room, each side goes on knowing who it is fighting,
      minute by minute (a reserve commits on what its side knows fresh), and
      the reserve makes for the house's door, not for its marks of the enemy
      fighting inside it.
    - ⚠️ Ours: retaking a room needs nobody of the attacker's in it, and a
      defender with no enemy in his own room; a counterattack goes in only
      at the front door, with grenades. Where a reserve stands decided the
      battle before any counterattack until decision 105.
    - **Measured 2026-11-19** (balance.md, *The reserve's worth,
      separated*; `scenario-sim --no-counterattack-inside`): in
      `yokneamHouseReserve` the counterattack inside changes how, not who
      wins — 51% against 44% off on one seed range, 45% against 47% on
      another — and makes the battle short and costly: decided by turn
      9–10 instead of 28–30, half again as many men down on both sides.
      **Kept as built** (the author, the recommended option): doctrine's
      local counterattack, at a measured price.
105. ✅ **A reserve holds its fire until committed, and the attacker is not
    briefed on it** (the author, 2026-10-21, both as recommended). Placed
    near the house, a reserve assaulted the attacker in the open in turn 1,
    and the attacker's brief, aimed at the mean of every defending force,
    sent the platoon to a point between the house and a reserve 80 m off it.
    - **The reserve** (decision 60's drill, `counterattack.holdFire`) does
      not fire or assault until it is committed: it is kept for the
      counterattack. Its standing order already held its fire; now its
      assault is held too.
    - **The brief is the position held**: the computer attacker's objective
      (`briefedObjective`, and the harness's tasking) leaves a scenario's
      reserves out. This moves every scenario with a reserve, the reference
      battles among them; re-measured on balance.md.
    - `yokneamHouseReserve`: `yokneamHouse` with a second RED squad as the
      platoon's reserve 88 m south of the house's door, in full cover, out
      of sight of the platoon's start (the author: "farther back").
      ⚠️ Ours: the exact spot.
106. ✅ **A defender holding a house leaves it only by a commander's
    decision** (the author, 2026-10-21, ruled in three steps the same
    evening: it does not assault the force about to come in; "I don't want
    the defender to be static", it should be able to leave to reposition or
    to attack; and leaving "should be a commander's decision", unless
    doctrine prescribes a case). The computer's drill gave every defender
    the assault rule, so a squad in a house came out on turn 1 and
    assaulted the platoon in the open at its door: in `yokneamHouse` and
    `yokneamHouseReserve` that decided most battles before any fight
    inside.
    - **Doctrine prescribes no leaving at squad level** (searched,
      docs/sources.md): React to Indirect Fire and Break Contact both have
      the squad leader order the move, and a strongpoint is held until the
      commander orders it out (ATTP 3-06.11 (2011), para 6-76; ATP 3-06.11
      (2024), para 4-137).
    - **So the drill's defender in a house fights from it**: it fires, and
      never assaults out or moves out on its own. Leaving — to reposition, or
      to go out and attack — is ordered by its commander: a player today, a
      simulated commander (Jev) later. The engine refuses no such order.
    - **Not static:** any order the commander gives takes it out; a force
      whose plan holds to the last (decision 101) is the commander's
      decision to stay.
    - A force in the open assaults as before, a committed reserve among
      them.
    - A decision made in advance — disengagement criteria (ATP 3-21.8
      (2024), paras 5-35, 5-38) — would be a plan field the commander
      fills; not built.
107. ✅ **Disengagement criteria in a defender's plan** (the author,
    2026-10-21, as recommended except as noted). The commander's decision,
    made in advance, of when a defending force breaks contact and where it
    goes: "the protocols that specify those circumstances where a friendly
    force must break contact" (ATP 3-21.8 (2024), para 5-35, after FM 3-90).
    `Game.setDisengagement`, journaled; `null` calls them off.
    - **What may trigger it** (the author chose two of four): an enemy seen
      past a **disengagement line** the commander draws (ADP 3-90's term), or
      the force's **losses** at a share he sets, counted from its strength
      when given — "to preserve friendly combat power". Any one met.
    - **Where it goes**: a position the plan names, its next one; left out,
      its prepared alternate position (decision 38); with neither, the
      criteria are refused.
    - **How it goes: by Break Contact** (the author's choice over a plain
      withdrawal; TC 3-21.76 (2025), 07-SQD-D9505): the squad splits in two
      teams; the moving team bounds back while the team in contact stays
      and suppresses, with rifle-grenade smoke where the side can (two
      screens a break, ⚠️ ours); neither charges while it goes; then they
      change over, bound by bound, until both are in the
      named position, where they hold. A bound is at most 100 m — the drill
      says it "should not exceed small arms range to ensure supporting
      fire" (⚠️ the figure ours); a squad of fewer than four fit men goes
      back whole (⚠️ ours).
    - **Not once fighting inside a house**: too late then — the criteria are
      to go before being decisively engaged; and never under a plan to hold
      to the last (decision 101), the commander's decision to stay.
    - A team split off the force carries its criteria and its place to go;
      losses count from the men fit when the criteria were given, those down
      before staying with the parent. The line is judged on the side's marks
      of the enemy, not where he truly is; a force may not stand on its own
      line.
    - Measured (balance.md, *Disengagement criteria*): at losses of half it
      never fires — the side breaks first; at a quarter it hands the
      attacker the ground (Tel Azeka 21% → 49%), **a dominated option** as
      the game scores battles today. Put to the author.
    - The drill carries them out for a side the computer plays and in the
      harness (`--defender-disengage loss=0.5,back=150`); a player executes
      his own, as with any order. No screen sets them yet (the UX pass).
108. ✅ **A battle's score, beside who won** (the author, 2026-10-21, on
    breaking contact never paying: it should buy "time and people … Men
    saved should continue to the next scenario if it is part of a campaign
    and be counted as part of the score in a single scenario. Either way,
    they should give less points than achieving the mission").
    `battleScore` (`src/app/score.ts`), each side for itself:
    - **Mission, 100**: the side won.
    - **Men, up to 40**: the share of its men fit at the end — not down, not
      taken, not in a force that gave itself up.
    - **Time, up to 30**: the defender's share of the time limit held before
      the battle ended against it (all of it, if it held); a winning
      attacker's, the share it had left. None without a time limit.
    - Men and time together (70) never reach the mission. The score does
      **not** decide who won; the mission's winner stays the break's and the
      time limit's.
    - **Shown in the debrief** at the battle's end: both sides to the umpire,
      a side its own score in its own review (the men part is its own
      losses; the enemy's are not its to read, decision 13). The harness
      prints each side's mean.
    - **Campaigns** (backlog 16, not built): the score lists each force's men
      fit at the end, which a campaign will start its next battle from.
      Nothing carries yet.
    - Measured (balance.md, *The score*): with it, breaking contact on Tel
      Azeka still costs the defender — 128.5 → 92.4 points at 3:1, 145.4 →
      134.1 at 2:1 — because the squads that break contact lose as many men
      going back (28% → 31%) and the mission more often.
109. ✅ **Smoke before the bound, and a delay mission** (the author,
    2026-10-21, both as recommended, after breaking contact was measured
    never to pay).
    - **Break Contact screens first** (decision 107's drill; step 5, the
      moving team "employs smoke"): the turn its criteria are met the squad
      splits and lays smoke; it bounds the next turn, under it. Measured on
      Tel Azeka: worth 15 points to the defender on a loss trigger, nothing
      either way on going early.
    - **A delay mission** (`GameOptions.delayUntil`, a scenario spec's
      `delayUntil`; ATP 3-06.11 (2024), para 4-130, a force that "trades
      space for time"): the defenders not beaten by the end of that turn have
      achieved their mission, whatever ground they gave. Its turn is the
      attack's deadline too: a scenario gives a delay or a time limit, never
      both, and the score's time runs on it. The brief says so; the browser,
      the harness and the score judge it alike, after the side-defeated
      check.
    - `telAzekaDelay`: one RED squad of `telAzekaAssault` on the tel against
      one BLUE platoon of it, a delay to turn 15 (⚠️ ours: the forces cut
      down, the turn). Its brief names no force (AGENTS.md).
    - **Measured** (balance.md, *Where breaking contact might pay*):
      breaking contact pays nowhere yet. On the delay the squad is overrun
      by turn 8 holding or going (attacker 95–100%); going costs as many men
      as staying, the teams caught in the open — doctrine's own warning
      about displacing "while still under enemy pressure" (ATP 3-06.11
      (2024), para 4-137).

    - **A deliberate cost, not a trap** (the author, the same evening:
      "breaking contact under pressure costs, as doctrine warns"). That no
      setting of the criteria beats holding in the scenarios measured is
      the rule working, not a dominated control to fix: the criteria are
      the commander's to use when holding is worse still, and going early
      costs next to nothing. Not to be re-proposed as a trap.
110. ✅ **The 2:1 median stands at 19.5%** (the author, 2026-10-21, on
    the recommendation). The reference plans at two to one give the
    attacker 19.5% against decision 68's 20–35%: within the noise of the
    band (a cell is worth ±10 points), and what doctrine expects of an
    attack at two to one — three to one at the point of assault, and
    decision 68's own "usually fails". Accepted, not tuned.
    - **The real gap is the fire question**: the reference plans' attacker
      calls fire through the typed question, which offers no priority
      target and no missions held back, so decision 93's doctrinal fire
      plan cannot be expressed through it (the standard measurement, which
      can, reads 31% at 2:1). Bringing that question to doctrine is the
      next step on this thread: it is also what Jev will be asked.
    - **Corrected 2026-11-19** (the author, the recommended option): the
      bullet above was stale when written. The typed question had been
      brought to doctrine on 2026-10-12 (`80d8f62`, question set
      2026-10-12.1, decision 93's *The typed questions*): a priority target
      asked in planning, its missions held back, offered in every fire
      question. Measured that day (balance.md, *The fire question by
      doctrine*), on that day's baseline: the fire policy is not what holds
      the 2:1 down — its median 8–13% under the old, the doctrinal and the
      doctrinal-with-opportunity answers (decision 112 later found what did:
      a base of fire that could not see). The bullet copied balance.md's *The stale tables on the new
      baseline*, written earlier that day, before the change. Closed.
111. ✅ **The breakpoint by force type halved** (the author, 2026-10-21,
    on the force-quality matrix re-run: "soften the compounding").
    Decision 87's shift is now irregular −5 points, elite +10 (was −10,
    +20): an attacker gives up at 25%, 30% and 40%, a defender at 45%, 50%
    and 60%. Decision 84's gap is kept at full strength. ⚠️ The shifts stay
    ours.
    - **Measured** (balance.md, *The force-quality matrix re-run*): the
      matrix had widened to 4.5–96.5% and 0.5–97% (from 32–53% and
      14.5–65.5% on 2026-10-04), decisions 84 and 87 compounding over a
      baseline moved from 40% to 58.5%. Halved, the middle cells come 5–10
      points in; the corners stay near-certain (7–95.5%, 1–95.5%), carried
      by the gap and the morale dials.
    - **The spread is ruled** (the author, the same evening, closing
      decision 83's question open since 2026-10-05): the extremes should be
      lopsided — elite against irregular is decision 84's "very large
      effect" — and the middle is now gentler. Not to be narrowed further
      without a new ruling.
112. ✅ **The plain drill's base of fire goes where it can see** (the
    author, 2026-10-21, on the investigation of why a base of fire lost to
    massing). A platoon on "support" in `PLAIN_SCRIPT` stayed in the dead
    ground it waited in whenever the enemy was in reach, seeing him or not,
    and hardly fired (48 force-turns a battle against 304 assaulting), so
    every plan that kept a base of fire lost to massing all three platoons.
    The plain drill now has the doctrinal drill's two parts: a blind base
    of fire moves to a position with a field of fire (ATP 3-21.8 (2024),
    para 3-102, `baseOfFirePosition`), and machine guns shoot to 800 m
    (decision 90). With no better post to be had, a base of fire holds in
    reach and never charges (both drills).
    - **Measured** (balance.md, *Why a base of fire loses to massing*): the
      doctrinal plans go from worst to best (deliberate 29% → 73%); the
      reference medians rise to 69% at 3:1 and 36% at 2:1, both over
      decision 68's bands. The Claude commander's plan was right; the drill
      was blinding it.
113. ✅ **The doctrinal drill's fire teams, fixed** (the author, 2026-10-21,
    on the drill audit, [docs/drill-audit.md](docs/drill-audit.md): the
    doctrinal drill, fixed, becomes the reference). Three divergences in
    `DOCTRINAL_DRILL`, all against Battle Drills 2 and 2A (TC 3-21.76
    (2025), ch. 8):
    - **A split-off fire team is in its squad's platoon** (`platoonIn`). The
      company's map was drawn before the team existed, so the team fell to
      the default task, "assault": half of every support squad within 300 m
      went in alone and counted as the assault its base of fire shifted
      off. And only an assaulting squad divides — 2A is the squad assault.
    - **No break-contact reflex** (`breakContact: null`): Break Contact
      starts "on orders", and a squad that cannot go on suppresses (step
      13c). A defender still breaks on its commander's criteria (decision
      107).
    - **The 2A support team shifts and is released**: it drops targets
      within 100 m of its own assault team (step 8c), and once that team
      stands on the objective with nothing within 100 m it goes on with its
      platoon (step 12b) instead of holding where it split for good.
    - **It is the reference** (`REFERENCE_DRILL`): the browser computer,
      `scenario-sim`, `jev-sim`, `jev-probe` and `npm run balance` fight by
      it unless given `--drill plain` (the untrained variant) or `western`.
      Code that names no drill (`runBalance`, tests) keeps the plain one,
      so the tables recorded with it still reproduce.
114. ✅ **The attack carried out as doctrine has it** (the author, 2026-10-21,
    on the drill audit; every option the recommended one, the clear-cut
    ones without a card each). How a plan is executed, not what it is:
    - **The assault waits for its support to be set** (A1): the assault
      holds short (`holdShort`, 200 m) until every supporting force — the
      platoons on "support", and the scouts when they give a base of fire —
      can engage a known enemy within its weapon's reach (400 m, a machine
      gun 800 m), ATP 3-21.10 (2026) para 2-170 — judged on the enemy's
      marks, as the drill holds the assault short of them, never on where
      he really is. Once set, never held for it again. ⚠️ Ours:
      `SUPPORT_SET_MAX_TURNS`, 6 turns of the assault actually waiting, so a support that finds no field of fire does not
      hold the attack for good. The browser computer's plan now gives one:
      its scouts (`scoutsSupport`).
    - **Lift or shift as written** (A2): already the doctrinal drill's
      `shiftToFarFlank` (100 m), now the reference. ⚠️ The reason doctrine
      gives — the risk to one's own men — is not modelled.
    - **Halts and bounds end in cover** (A5, `coverInPlace`, 25 m ⚠️ ours):
      Battle Drill 2 steps 10 and 13b(6)(e).
    - **Consolidation on the seized position** (A7): only once the side
      has found the enemy at the objective and nothing is known within
      100 m of it or of the squad now, and the base of fire then moves up
      onto it (step 14b). A position never found is not seized: without
      that, the re-measure's `yokneamHouse` went to 0%, the company
      consolidating outside a house whose defender it had not yet seen.
    - **The priority target where the enemy was found** (A8): within reach
      of the briefed point (the adjustment radius, so still on the mark) on
      the nearest sure fresh mark (the asked commander's: the nearest fresh
      one), ATP 3-21.10 para 2-173 — its squads cleared of, and told the
      distance to, the point it will land on. The reserve counts what its
      tube fired within that reach, and while the reserve is held that tube
      fires nothing else there: fire on the priority target is the
      priority target's.
    - **The reserve before the base of fire** (A9): a spent assault commits
      the reserve, and the base of fire only when there is none (paras
      2-130, 2-176). The asked commander's question names which.
    - **The 2A support team screens too** (A14): the base of fire at 150 m
      and more never reached with a 100 m rifle grenade.
115. ✅ **Greatest threat first, both sides** (the author, 2026-10-21, on
    the drill audit, A6/D2). The doctrinal drill's `threatFirst`: in the
    fire phase a force takes whoever is firing on it, whatever its sector;
    then a crew-served weapon or a vehicle before riflemen; in its sector
    before outside it; the nearest first — Battle Drill 2 step 11a(1), 2A
    step 6c(2), ATP 3-21.8 (2024) para A-3. An enemy already pinned comes
    last, while anything else is in reach ("avoid target overkill", A-6) —
    pinned as the firer's side can watch it (`hasEyesOn`), not as it is.
    Before, every force took the nearest in its sector, and `returnFire`
    lost a gun on the flank to anything in the arc.
116. ✅ **The defence carried out as doctrine has it** (the author,
    2026-10-21, on the drill audit; every option the recommended one):
    - **A machine gun's own trigger line** (D1): a defender's hold-fire
      order held every weapon to `openFireRange`, so decision 90's 800 m
      gun never fired past 400 m. Now a gun holds to its reach, rifles to
      theirs — "separate trigger lines for each weapon or type of weapon
      system" (ATP 3-21.8 (2024), para 5-208). Every drill with
      `machineGuns`, the plain one too.
    - **A platoon opens fire together** (D4, the doctrinal drill's
      `massedOpening`): once one of its forces has fired, the rest of the
      platoon fires from the next turn at anything in the drill's attack
      range, rather than each squad giving itself away alone (para 5-208).
      Opened by a shot that went, not one aimed.
      ⚠️ The turn's lag is ours: a standing order is changed in the
      movement phase.
    - **A reserve fires when it is attacked** (D5), amending decision 105:
      shot at since last turn, or an enemy within assault reach (para
      5-67). Otherwise it still holds, hidden, until committed.
    - **The mortars cover a force breaking contact or counterattacking**
      (D3): after the FPF and the priority target, a spare mission falls
      on the enemy nearest such a force, within `COVER_MOVE_M` (400 m, ⚠️
      ours: small arms' reach) of it and clear of our own (para 5-72).
      Before, decision 93's defender fired off its plan only at a firer.
117. ✅ **The fight inside cleared as doctrine has it** (the author,
    2026-10-21, on the drill audit; I1 his ruling, the rest the clear-cut
    ones). ATP 3-06.11 (2024), appendix C:
    - **Security left behind** (I1, C-107): a cleared room that holds a way
      to ground not yet cleared — a door to an uncleared room, the stairs
      while a storey is still to clear, the street door — keeps a man at
      it: the squad's trail first, then the team's last man while it keeps
      two to clear (⚠️ ours, the two). A room with a man of the attacker's
      in it is never retaken. A team with nobody left is re-formed from its
      trail, else from the men posted on its storey, who leave their posts
      — without that the house stood half cleared, held by sentries.
    - **A man down going in does not stop the entry** (I2, C-63): his time
      (`casualtySeconds`) is owed at "CLEAR", not spent frozen in the
      doorway.
    - **#3 and #4 to the entry wall** (I3, C-67): against the wall at least
      a metre either side of the way in; the far corner stands in only
      where the wall gives no such cell or the way in is the stairs.
    - **One of a squad's teams goes in while another overwatches** (I4,
      C-106): of a squad's teams on a storey, half at most go in at once (⚠️
      ours, the half), a lone team by itself; another squad's teams take
      their own turns.
    - **The leader and an odd man out of the stack** (I5, C-79, C-108):
      teams of four from the men who do not lead, a remainder of three
      clearing as a team (⚠️ ours), a smaller one and the leader following
      as the trail.
    - **No grenade up the stairs** (I7, C-103).
    - The owed time is a defender's counterattack's too: it runs the same
      drill.
    - The coupling test "clears a house sooner with a second squad" now
      measures turns to *clear*: with security draining a lone squad, it
      is repulsed sooner, and turns to any end rewarded losing quickly.
    - **A recording with a fight inside, made before this, replays
      differently**: posts, the trail, the overwatch and the grenade not
      thrown change who fires and so the dice drawn (as decisions 113–116
      change who fires outside). The figures it brings are on balance.md,
      *The drill audit's own figures*.
118. ✅ **A company fighting by doctrine is the bands' strong-suppression
    case** (the author, 2026-10-21, night, on the re-measure after the
    drill audit; both options the recommended one). Decision 68's bands
    have two rows at 3:1: 40–55%, and 70–75% "with surprise or strong
    suppression" (Rowland's 76%). The doctrinal drill — a base of fire set
    and suppressing before the assault goes in — is judged on the second
    row; the plain drill, the untrained variant, on the first.
    - **3:1**: doctrinal 71% against 70–75%, **in**; plain 54% against
      40–55%, **in**.
    - **2:1**: the strong-suppression band takes decision 68's own 25-point
      step down from 3:1, **45–50%** (⚠️ ours, as 20–35% is: no small-unit
      source gives 2:1). Doctrinal 42.5%, 2.5 points under, within the
      noise of 100 battles a plan: **accepted, not tuned**. Plain 26.5%
      against 20–35%, **in**.
    - In code: `SUPPRESSED_TARGETS` beside `TARGETS` in
      `src/sim/balance.ts`. Nothing in the rules moves.
119. ✅ **The drill audit's leftovers** (the author, 2026-10-23; every
    option the recommended one, and both further D6 options too):
    - **The hold short in cover** (A13): an assault held short of the
      enemy halts in the nearest cover within 25 m (`coverInPlace`) — the
      element "deploys into covered positions" (ATP 3-21.10 (2026), para
      2-172) — never nearer the enemy than it stopped, which keeps it out
      of its own shells' danger close; a squad already in a house stays in
      it. No smoke of its own: the company's mortars already screen.
    - **#1 and #2 search a room's dead space** (I6): #3 and #4 stay on
      their points and cover them (TC 3-21.76 (2025), 07-SQD-D9509).
    - **A shelled defender to its alternate position** (D6, the doctrinal
      drill's `displace.alternateOnly`): only a force with one prepared
      goes, and to it, with no enemy known within 300 m (⚠️ ours); never
      one holding a house (decision 106). ATP 3-21.8 (2024), para 5-22.
      In computer play since decision 120, which prepares them.
    - **The defender's fire plan in depth** (D6; **the doctrinal drill's
      only**, `fireInDepth` — the author, 2026-10-23, after a probe showed
      it alone lifted the plain drill's 3:1 from 54% to 59%; the plain
      drill plans its five targets close, as before): of decision 93's five
      targets, the FPF, the priority target and one more in the close
      band as before; then one far out on ground its positions watch,
      500–800 m (para 5-123), and one 50 m behind its forward positions,
      the reserve left out (para B-17), for a penetration (⚠️ ours, the band
      and the 50 m). With no watched ground in the band clear of the close
      targets, there is no long-range target, and the plan has four. A planned mission now fires only with the defender's
      own forces beyond the mortar's 100 m lift of the mark, as every other
      mission (decision 116's cover mission did already) — so the target
      behind prepares the counterattack and lifts as the reserve closes; it
      does not go in with it.
    - **The counterattack by a flank** (D6, `counterattack.flank`): the
      reserve goes first to a point 100 m (⚠️ ours) to one side of the
      lost post, across the enemy's line of approach, the side nearer it,
      in the nearest cover there, then goes in — "from a new or unexpected
      direction" (para 3-105). The point is chosen once and held to, the
      enemy on the post in sight or not; on the map and out of every house,
      else the other side, else straight in. With the enemy already in
      assault reach, it goes straight in. A house is still gone into by its
      door (decision 104).
    - A recording with a fight inside, made before this, replays
      differently (I6 moves #3 and #4).
120. ✅ **The computer defender prepares alternate positions** (the author,
    2026-10-23; every option the recommended one). In planning, for each
    forward infantry force and machine-gun team — not the reserve (it has
    no post, decision 60), not a force in a house (it leaves only by order,
    decision 106) — the nearest point 50–100 m to the flank or rear of its
    post, never forward, on ground with cover outside every building, from
    which it still sees the point 200 m in front of its post toward the
    attack: "the alternate position covers the same area as the primary
    position … slightly to the front, flank, or rear" (ATP 3-21.8 (2024),
    para 5-22). None where no such point exists; none beside another of
    the side's forces (a prepared position's cover reaches any force within
    25 m); none for an observation post or a scout. Searched outward ring
    by ring every 5 m of arc, the rearmost on the nearest ring first; seen
    from the eye of a man in full cover, the strictest. ⚠️ Ours: the 50–100
    m, the 200 m and the 5 m. **The doctrinal drill only**
    (`displace.alternateOnly`, the drill that moves to them), in the
    browser defender and the harness both; decision 119's displace now acts
    in computer play — and with it an older rule wakes: a squad that went to
    its alternate position left its post on purpose, so the reserve does
    not counterattack that post (decision 60).
121. ✅ **A defender goes to its alternate position only when its post is
    untenable** (the author, 2026-10-24, his own option, on the probe of
    decision 120). Pinned under the shelling — shelled this turn or last
    (his reading, asked: not "once, since it last moved"), and pinned now —
    and an enemy seen this turn or last within 50 m of it on any bearing,
    the flank included — "when the primary position becomes untenable"
    (ATP 3-21.8 (2024), para 5-22). It replaces the doctrinal drill's old
    guard, which moved a squad under any shelling with no enemy within
    300 m. The probe (balance.md, 2026-10-24): moving under any shelling
    cost the defender 4.5 points at 3:1 and 6 at 2:1, all of decision 120's
    effect; the reserve not counterattacking a post left on purpose
    (decision 60) cost nothing. Only the doctrinal drill has `displace`.
    ⚠️ To watch: the trigger's 50 m is the same as the reserve's "lost
    within" 50 m, so a squad that displaces leaves a post with the enemy
    on it, which the reserve does not counterattack (decision 60).
122. ✅ **Time costs the attacker: a longer deadline, and a defender who is
    reinforced** (the author, 2026-10-25, on the probe of why the mass
    assault led: patient plans lost to the 45-turn clock, not the fight;
    every option the recommended one unless said). Doctrine: "the more
    time a commander takes to prepare for an operation, the more
    opportunity the enemy has to prepare" (ADP 3-90 (2019), para 1-39); a
    deadline is stated in the order (FM 5-0), but doctrine gives no figure
    for how long a company attack takes.
    - **Deadlines of 60 turns where they were shorter** (decision 58's
      figure, ours): the Tel Azeka battles, Yokneam Illit and urban. The
      house keeps 90, the raid 30 (a raid is meant to be quick), the delay
      mission its own turn. At 60 every battle is decided (90 measured
      identical), so the clock no longer picks the plan.
    - **A reinforcement for the defender, in every scenario** (the
      author's: every scenario; at an approximate time; with more fire
      missions). About a quarter of the defenders' men, rounded to a fire
      team (4) or to squads (8); arriving at a turn drawn from the battle's
      seed within ⅔ of the deadline ±5 (Tel Azeka 35–45); at the map edge
      behind the defenders, on the line from the attackers' start through
      them; with 4 more missions of the defender's lightest tube (⚠️ ours:
      the 4). The attacker's brief states the window ("תגבורת של המגן
      עשויה להגיע בין תור 35 לתור 45"; doctrine's enemy timeline, ATP
      3-21.10 B-69), and so does the AI commander's order; the defender's
      own side is told when it arrives, the attacker learns of it by seeing
      it. Written by `make-scenario.py` from the spec (`"reinforcement":
      false` for none).
    - **On arrival it joins as a reserve** (the author's): it goes up to
      where the side's reserve waits, or 100 m behind its posts (⚠️ ours),
      its fire held (decision 105), and counterattacks a lost post — any
      platoon's (decisions 60, 119).
    - In the engine: `GameOptions.reinforcements`, its turn drawn from its
      own stream so the game's dice are untouched; the recording carries
      the option, its drawn turn and its men, and a replay — or a re-fight
      under other dice — brings it in again, its missions counted once.
    - **A window ends at least 5 turns before the deadline** (the author,
      2026-10-25): a reinforcement on the last turn could no longer matter.
      Only the delay mission moves, to 5–10 against its turn 15.
    - **Re-measured and accepted** (the author, 2026-10-25; balance.md):
      doctrinal 69% / 45.5%, plain 49% / 19.5% — two of them a point or
      less outside decision 118's bands, inside the noise of 100 battles a
      plan, and recorded as in band. Nothing tuned.
    - **The mass assault's lead is the price of a slow attack, accepted**
      (the author, 2026-10-28; balance.md, *Why the mass assault still
      leads*): without the reinforcement the top four plans are level at
      3:1 (83–87%); A leads because it goes in at turn 21 and meets the
      reinforcement in a third of its battles, the fire-heavy plan in 70%.
      The window is in the brief, so a player can plan to finish first.

123. ✅ **A battle is judged as the turn closed** (the author, 2026-10-28,
    the recommended option). A side beaten or broken at the close of a turn
    is beaten: a reinforcement arriving as the next turn begins does not
    revive it. Before, the end was judged after both, and a defender beaten
    the turn before an arrival fought on — 38 battles in 1,800, the result
    changed in 10 (balance.md). `Game.judgedUnits` leaves a reinforcement
    that came this turn out of the reckoning while its turn is in the
    initiative phase, where nothing happens; `sideBroken` and
    `sideDefeated` both judge on it, and so do the score and the what-if
    re-rolls. Derived and drawing nothing, so recordings replay unchanged.
    Re-measured at 3:1: every cell 0–2 points up, the doctrinal median 69
    → 70.5 (into its band), plain 49 → 49.5.
124. ✅ **The plans inside a house: the inside stair, a breach, and the
    drill's room order** (the author, 2026-10-28, every option the
    recommended one; the inside stair built 2026-10-28, the breach
    2026-10-29):
    - **Top-down by an inside stair is a third entry** beside the door and
      the roof (ATP 3-06.11 (2024), para C-110). The teams go in by the door,
      take only the stair room, climb to the top storey and clear down; the
      ground floor is cleared last. The security men hold the stair foot,
      C-110's "open lane to resupply and reinforce" (and C-107's stairways).
      Gains: the whole force goes in at once (no hatch), no climb onto the
      roof, and top-down's fallback effect. Costs: 6 s a flight up, heard,
      and climbing under floors nobody has cleared. Measured against the
      door and the roof so that none of the three is dominated.
      - **Built** (`InteriorPlan.entry: "stair"`, `--attack-plan
        entry=stair`): on the ground floor only the way to the stairs is
        taken, the room whose door is nearest the stairwell first; the
        stair foot is held first (a security man, else a clearing man
        while two are left); the climb is a flight a storey to the highest
        storey not cleared, and alerts every storey it reaches, as coming
        down does (C-103, ⚠️ ours for the way up). Fights entered this way
        are joined like the door's. A one-storey house is entered by the
        door. Measured (balance.md, *The inside stair, built and
        measured*): between the door and the roof — with grenades against
        three prepared defenders 89% cleared, 3.85 men out, 45.9 minutes,
        against the door's 87% / 3.90 / 43.3 and the roof's 92% / 3.62 /
        46.7; it drives nobody out.
      - **The open lane** (the author, 2026-10-28, on that measure: "give it
        doctrine's gain"; then "casualties now, we will deal with ammo
        later"). While an attacker holds the stair foot, a man put out
        above is carried down the held stairs: no ×1.5 halt for floors
        below not yet cleared (the roof keeps it). Re-measured: 89% / 3.83
        / 43.0 against three prepared defenders. Grenades up the lane were
        built and measured too — a full load at each "CLEAR" beat both
        other ways in on every count (93% / 3.42 / 42.9) — and taken out:
        **resupply inside is for later**, with a finite stock — postponed
        to ammunition (backlog 12), the author, 2026-10-29.
    - **The entry point: a breach in a wall the player picks.** The player
      names a side of the house's outline; a force with charges blows a
      breach hole there at the laid charge's cost in turns (decision 16)
      and goes into the room behind it. A defence watching the door is
      caught facing the wrong way. With no charge, the door. Whether an
      infantry squad carries a breaching charge is a ruling for later.
      - **Its shape** (the author, 2026-10-29, every option the recommended
        one): its own choice beside the floor order — it replaces the front
        door for "door" and "stair", the roof ignores it; laid by decision
        16's rules, `Game.layCharge(unit, "breach", { buildingId, facing })`,
        by a force with charges within the assault's last bound (25 m) of
        the wall, 2 turns lost if it moves, fires or is hit; the blast
        stuns the room behind as a grenade does (2 s), and nobody's watch
        changes.
      - **Built**: the face is named by the compass, north being −y as the
        hotseat draws the map (⚠️ ours); the hole is the middle of the wall
        a man can walk through that faces nearest that way. The charge is
        set at the end of the second turn and blown as its side next goes
        in; the hole stays a way in for both sides after. The app offers it
        for each face in reach of a force trained for charges.
        After the code review: the force goes to the hole, not the door;
        one breach a house, by either side (one a wall since 2026-11-17,
        below), set from outside it; once
        blown, a force goes in by whichever of the door and the hole is
        nearer it (⚠️ ours), the roof never by it; the defence's windows
        face the front door when the breach is blown as they go in.
        Measured (balance.md, *The breach*): opposite the door, with
        grenades against three prepared defenders, 90% cleared, 3.67 out,
        38.3 minutes against the door's 87% / 3.90 / 43.3 — better inside
        on every count; its price is outside, two turns of a force at the
        wall. Its minutes come from where the hole is — the middle of the
        wall, against a front door drawn anywhere on it — not the stun or
        the surprise (probe, balance.md); **accepted** as the planner's
        gain (the author, 2026-10-29).
      - **Driven in the app** (2026-11-17, yokneamHouse): three fixes.
        The card offered only the nearest house, unnamed — from BLUE's
        start that is its own cover house, so the charge went there and
        the assault went in by the front door. It now lists **every house
        in reach, named by distance (to its nearest wall in reach) and
        direction**, a house with an enemy in sight inside first (⚠️ ours);
        an enemy's charge not yet blown is not shown. **A force fighting
        inside lays no charge**, and work already under way is lost when
        it is drawn into a fight (one rule, judged at the turn's end):
        refused at `layCharge`, lost as `"fought"`. Recordings with such
        work no longer replay. **The blast is told** to both sides in the
        log and the debrief (`InteriorReport.breached`).
      - **Holes, one a wall** (the author, 2026-11-17, in three steps).
        First an enemy's charge was made no bar (the refusal told a player
        the enemy had charged that house); then the author asked why one
        hole should block another — it was ours, the fight's one way in —
        and ruled **several holes a house, one a wall**. A wall takes one
        charge or hole: a side's own charge on it, or a hole blown in it,
        bars a second there; an enemy's charge not yet blown does not, nor
        anything on another wall. A side may set charges on as many walls
        as it has charges in reach (the recommended option).
        `breachOn(building, facing, side)` and `breachesIn(building,
        side)` tell a side only its own charges and the holes. The first
        blown on a wall sends the other side's charge there **back to the
        force that set it** (the recommended option), as a charge still
        being laid when that wall is opened comes back — timing never
        decides whether it is spent.
      - **A force joining a fight goes in by its own breach** (the author,
        2026-11-17, the recommended option): its charge blown as it comes,
        the room behind stunned (`InteriorFight.join(teams, security, {
        breach, blast })`), or an open hole of the house. So do forces
        going in together by different walls: the first starts the fight,
        the rest come in by their own. **A force goes in by a charge it set
        itself**, the nearest if several, though a hole is nearer it (the
        author, 2026-11-17, the recommended option); else by the nearest of
        its side's charges and the open holes — with neither, a hole only
        where nearer than the door, or than the fight's way (⚠️ ours). Both
        sides are told (`InteriorReport.joinBreached`). ⚠️ Ours, from the
        review: every attacking team on the ground floor, and a
        counterattack, may use a hole once it is open; an attacker who
        breaks leaves by the fight's way, not his own hole; the blast
        spares the attacker's own men already in that room. Measured
        (balance.md, *A second hole*): half the teams by a second hole
        beside the first, at once, against three prepared defenders —
        1–4 points more cleared, 0.1–0.3 fewer out, 0–4 minutes quicker;
        a small gain, not a dominating one, its price a second charge and
        a second force at a wall. The single-breach figures are unchanged.
        Recordings where both sides laid a charge on one house in
        overlapping turns, or with charges on two walls of one house from
        earlier today's builds, no longer replay.
    - **The room order is the drill's**, not the plan's: the attacker sees
      only the outline, and doctrine leaves room by room to the team leader
      on the spot. Each team takes the nearest uncleared room through held
      ground, as now; the player's say is the floor order (door, stair,
      roof) and the entry point.
    - **The climb is heard** (the author, 2026-10-28, the recommended
      option): every storey it reaches turns to watch the stairs, as
      coming down does. C-103 speaks only of coming down; the way up is
      ours (⚠️).

125. ✅ **Who carries a breaching charge, and how many** (the author,
    2026-10-29, asked to check doctrine first, then the recommended options;
    built the same day):
    - **A breach squad the player designates**: in planning, one infantry
      squad a platoon may be named its breach element (ATP 3-21.9 (2025),
      para 3-178: "a dismounted Infantry squad as the breach element"), and
      it carries breaching charges; so does any engineer force a scenario
      attaches (ATTP 3-06.11 (2011), para 5-92: engineers "should support
      all breach operations"). Doctrine: riflemen serve on "demolitions and
      wire/mine breach teams" (ATP 3-21.8 (2024), para 1-31), and explosive
      breaching needs training beyond theirs (ATTP 3-06.11, para 5-15).
      The breaching charge is kit of its own, apart from decision 16's
      mines and IEDs (`canLayCharges`).
    - **How many: the scenario's, 2 when it says nothing** (⚠️ ours, on
      balance.md). Doctrine gives no number — supplies are sized "to breach
      many doors based on the size of the objective" (ATP 3-06.11 (2024),
      para 6-107). A charge lost with the work is spent.
    - **Built**: `Game.designateBreachElement(squad)` in mission planning
      (the app's "כיתת פריצה" tool); `Unit.breachingCharges`,
      `GameOptions.breachingCharges`. A side may name one breach squad for
      every three of its squads — the engine knows no platoons (⚠️ ours).
      A charge is taken out as the work starts, comes back if the work is
      called off while it still stands, or if it is never set because the
      house fell or was breached meanwhile (⚠️ ours), and is spent if the
      work is lost or the charge set. A team split off the squad takes
      none. A force trained only for mines and IEDs (decision 16) no longer
      breaches: recordings from decision 124's day with such a breach will
      not replay. A scenario file (`tools/make-scenario.py`) gives an
      infantry force charges of its own — an attached engineer force —
      with `"breachingCharges"` on the force, and sets a breach squad's
      count with `"breachingCharges"` at the top.
    - **The computer breaches** (the author, 2026-11-19, four rulings, each
      the recommended option, on ATP 3-06.11 (2024) app. C):
      - **Every defended house**: where its side knows an enemy inside and
        has a breach squad with a charge — doors are "where enemy forces
        are most likely to focus their defenses" (para C-45).
      - **The wall in reach nearest it, never the front door's face**:
        "compromise easy access for surprise" (para C-23).
      - **The rest wait, then go in by it**: the breach squad sets the
        charge and does not clear — breach "with a separate element"
        (para C-41) — and the squads that would assault that house hold
        until it is set, then go in at once (para C-40). It stays whole —
        no Battle Drill 2A split while it has the breach to make — and
        holds its fire while it works (the author, after the review).
      - **A charge nobody goes in by lets the squad go** (the author, the
        same day): 6 turns after it is set, or once no enemy is known in
        the house, it fights by the drill again — by its own charge, if it
        goes in.
      - **A second charge on another wall if the first is lost, then the
        door** — doctrine is silent on a failed building breach; the
        nearest is "breach at a secondary portal" (ATP 3-21.51 (2019),
        para 3-142).
      - Built: `SquadDrill.breach` (the reference drill's; the plain drill
        has none), `designateBreachSquads` at mission planning in the
        harness and the browser's computer attacker, the drill's
        `breachJobs` kept in a saved battle. ⚠️ Ours: the breach squad is
        each platoon's last squad that is not a scout; the rest stop
        waiting after 6 turns, and the squad is let go 6 after its charge
        is set; an enemy's mark within 15 m of a house
        (`HOUSE_MARK_M`) is taken to be in it — a report is drawn with its
        error; a breach squad standing within a house's outline steps out
        to 5 m off the wall to lay. It stays whole only while it has a
        breach to make; on open ground it splits as any squad. Driven in
        the app after the review's fixes (yokneamHouse, `vs=attacker`, the
        human RED): the breach squad, whole, set its charge on the east
        wall (the door on the north) by turn 7; with the company's other
        two squads scouting nobody came to go in by it, so on turn 13 it
        was let go and on turn 14 went in by its own hole; RED read only
        "האויב פרץ את הקיר המזרחי ונכנס דרכו".
      - **Measured and accepted** (the author, the same day, twice — the
        first time on figures a bug skewed; balance.md, *The computer's
        breach*): the lone house 88% → 78% (two windows: 89% → 77%); the
        house with a reserve 51% → 50% at half the attacker's losses; the
        battle over sooner, the defender breaking under rifle grenades
        while the platoon waits. `scenario-sim --no-breach` plays it as
        before.
126. ✅ **OPORD mode (backlog 13): how it is built** (the author, 2026-11-19,
    ten ruling cards on a research brief; nothing built yet). Doctrine read
    for it: the company OPORD's five paragraphs (ATP 3-21.10 (2026), Fig B-6,
    paras B-122–B-128), the platoon's (ATP 3-21.8 (2024), Fig 2-5), WARNORD
    and FRAGORD (B-13, B-29; ATP 3-21.8 para 2-53), the commander's intent
    (ADP 6-0 paras 1-64–1-66, 1-77–1-78) and the attack's control measures
    (ATP 3-21.10 para 2-134).
    - **Build order:** a structured order (typed fields, tasks bound to
      pins on the map) compiled to the company plan the engine already
      carries out (`CompanyPlan`, `PlatoonTask`, standing orders, fire
      plans, `InteriorPlan`); then the drawn battle chart; free text parsed
      by a model last, as a layer over the same structure.
      **Ruled 2026-12-26 (the author):** once a model reads the free text,
      the structured form stays, as **the place to check what it
      understood**; but in OPORD mode it is not edited by hand: "the way to
      change them isn't manually, but by changing the opord". The player
      rewrites the order, the model reads it again, and the form shows the
      new reading. ⚠️ Ours, until he says otherwise: until that layer is
      built, the form's menus stay the
      way an order is written: there is no model to read the words yet,
      and the free-text paragraphs (1, the intent, 4, 5; decision 136)
      are carried and printed but read by nothing.
    - **Who carries it out, by echelon:** below company, the order is
      compiled by rule and a subordinate is asked a typed question only
      where the plan breaks; above company, a hosted LLM with RAG over the
      doctrine, when it is developed. Narrows backlog 15's "Jev decides
      for platoon and up".
    - **First scenario:** the Tel Azeka company attack, whose order text
      (`src/sim/opord.ts`) and eight reference plans exist: the plans
      written as orders must play the same as their hand-built form.
    - **When the plan breaks** a subordinate acts by the commander's intent
      (ADP 6-0 paras 1-77–1-78), and **the player can issue a FRAGORD** any
      turn, gated by the פו"ש table (decision 6) plus one turn's delay.
      No planning clock before H-hour: the order is written before turn 1.
    - **Control measures:** the whole of ATP 3-21.10 para 2-134 — LD, phase
      lines, checkpoints, boundaries, probable line of deployment, final
      coordination line, assault positions, support-by-fire and
      attack-by-fire positions, limit of advance, fire support
      coordination measures, and the defence's engagement areas. ⚠️ Not the
      smaller set recommended; the first slice may still take a core of
      them as one data type, the author's call.
    - **A toggle per game**; click control stays as the development shell.
    - **Both Hebrew and English** for the order and its wording. ⚠️ Not the
      recommended Hebrew-only UI; it doubles the wording to keep.
    - **The recording holds the order and the resulting actions:** the
      order, versioned, for the debrief and תוכנית או מזל; the actions for
      exact replay.
    - **Gaps this leaves to build** (none exists): control measures as
      journaled map objects; tasks bound to a place; triggers and
      conditions ("on PL X", "on order", "be prepared"); the FRAGORD as an
      order object; intent read when a plan stops fitting; an order check
      (backbrief), which belongs to the UX pass. An LOA or any such
      measure the player can leave off must cost something, or it is a
      dominated choice.

127. ✅ **Ammunition (backlog 12): per man, conserved, shared out, cached
    and carried** (the author, 2026-11-19, two rounds of cards on doctrine,
    every option the recommended one; "check doctrine" on caches, then the
    recommended; three more on the tradeoffs after the review). Doctrine:
    docs/sources.md, *Ammunition*. On by default (`GameOptions.ammunition`);
    a recording made before it reads it as off, where nobody ran out.
    - **What is counted — per man** (decision 73 as ruled): each man's
      rounds and hand grenades; until weapons move to the man, a squad's
      40 mm and rockets on the squad. Doctrine's example load (ATP 3-21.9
      (2025) fig 6-8; TC 3-21.76 (2025) table 2-9): **210 rounds, 2 M67**
      a man; an M240's **825** split over its team; **21 × 40 mm** a
      launcher the squad starts with; **2 rockets** a rifle squad (ATP
      3-21.8 (2024), note after para 1-11). A fallen man's stays with his
      squad. A vehicle's rounds are not counted yet. ⚠️ Ours: every man of a
      rifle squad a rifleman (the automatic rifleman's 625 is not apart);
      the belts split by crew; a team split off a squad takes its share of
      the 40 mm and rockets, rounded.
    - **Spending**: a man who fires spends the sustained rate — **15** a
      rifleman, **100** an M240 shared by its crew (TC 3-22.9 (2016) 8-18;
      ATP 3-21.8 (2024) table C-8). ⚠️ Ours: a turn of fire read as a
      minute of it. A man with none does not fire; a force with none is
      refused ("אזלה התחמושת"), drawing no die. A launcher fires no more
      than the 40 mm left; an assault throws no more grenades than each man
      carries.
    - **Running low — conserve below half**: below half its load (its fit
      men's rounds) a force fires only **half its men**, those holding most —
      to "arrive at the objective with ammunition" (ATP 3-21.8 (2024),
      table B-2). **It spares none in an assault or on an enemy within
      100 m** (para A-51, "spare no ammunition"). ⚠️ Ours: 100 m, which
      half.
    - **Resupply** (the author: "share out + caches + carrying party; when
      we develop above company — logistics elements", which come with
      backlog 3):
      - **Share out**: a force pools its men's rounds and grenades, a
        fallen man's too, on a turn it neither fires nor is fired on (ATP
        3-21.8 (2024), para 4-118).
      - **Caches** (ATP 3-21.8 (2024), paras 5-74, 5-103, 5-112; ATP
        3-06.11 (2024), para 4-38; ATP 3-21.10 (2026), para 4-46):
        **a defender's are automatic** — a squad's load at each defending
        squad's position and at its alternate, placed as planning ends (the
        author, after the review: a control that is never worse is no
        control); **an attacker's** are placed in planning, **one for every
        three squads, within 100 m of its forces, three squads' loads** — a
        choice kept (the author: where to put it is the decision, safe and
        far or forward and findable). A defending force that arrives later
        as a reinforcement (decision 122) gets no cache: they stand at the
        positions as planning ends. Their ids are drawn then, so every later
        id in such a game moves by them.
        An enemy force that reaches a cache with none of its owner's within
        25 m takes it; its owner is not told until one of its own forces
        comes to it and finds it gone.
      - **A bearer squad** (the first sergeant's work, ATP 3-21.8 (2024),
        para 8-34): one for every three squads may be named in planning; it
        carries **three squads' loads**, fights as a squad, and **walks
        while it carries any of it** (the author, after the review: its
        price) — so it may also top its own men up from it. Not also the
        breach squad.
      - A force draws from a cache or a bearer within **25 m** on a turn it
        **holds still**, neither firing nor fired on (the author), toward
        its basic load; a cache before a bearer.
      - ⚠️ Ours: the sizes (a squad's load is nine men's), 100 m, 25 m.
    - **Inside a house** (closing decision 124's postponement): a man goes
      in with the grenades he has left, and what he throws is spent. While
      the stair foot is held, at each "CLEAR" grenades come **up the open
      lane** (ATP 3-06.11 (2024), para C-110) to bring each man back to two:
      from his own force's men outside the fight, then from a cache or
      bearer of his side within 25 m of the house — a finite stock, where
      the full load from nowhere (balance.md, *The inside stair*) beat every
      other way in.
    - **Mines and IEDs a stock** (closing decision 16's deferral): a force
      that may lay them carries the scenario's (`chargesCarried`), **2** when
      it says nothing, as breaching charges; one called off goes back, one
      lost with the work is spent.
    - **Built**: `src/engine/ammunition.ts`, `data/ammunition.ts`;
      `Game.placeCache`, `removeCache`, `designateAmmoBearers`, `cachesOf`;
      the app's "מטמון תחמושת" and "כיתת תחמושת" planning tools, a force's
      share of its load on the roster ("תחמ' 64% (חוסך באש)", the full count
      in its tooltip), its side's caches on its map, and the turn's refills
      and finds in its log. The enemy's ammunition and caches are never
      shown. The computer: its defender's caches are the engine's; its
      attacker puts one a platoon where its squads start and names no
      bearers (⚠️ ours). `scenario-sim --no-ammo` plays every table before
      it; `interior-sim --lane N --own N` measures the lane.
    - **Measured** (balance.md, *Ammunition, built and measured*): the tel
      attacks lose 1–7 points on two windows (mean −3.8, every cell the
      same way), through conserving — a third to three-fifths of forces go
      below half at some turn, 2–5% of men are dry at the end; the houses
      are unchanged, over before anyone runs low. Inside, nothing passed up
      the lane plays the old fight exactly; nine grenades up it buy what the
      full load did (93% / 3.46 / 42.9 against three prepared defenders) —
      ahead of the door and the roof on one window, not on a second (the
      roof loses fewer men, the door is quicker), so ⚠️ nothing dominated;
      its price is the stock outside (a bearer or cache by the house).

128. ✅ **OPORD mode's first slice: the order as data, and what each
    control measure does** (the author, 2026-11-23, seven ruling cards;
    doctrine: ATP 3-21.10 (2026) paras 2-134, 2-170–2-171; FM 3-90 (2023)
    App. A, paras A-16, A-44–A-61, A-80–A-95).
    - **The order model first; the app form after.** A company order is
      data (`src/app/order.ts`: the five paragraphs, tasks bound to places,
      the measures, triggers, fires) compiled to answers to the typed
      company questions (`src/sim/orderCommander.ts`) — the seam Jev, a
      Claude model and the scripted commander already answer, so the
      engine stays the referee. The form in the app needs the question loop
      moved from `sim/` into `app/` first (the browser's computer attacker
      carries the thinner `CompanyPlan`); that is the next step.
    - **The eight reference plans, written as orders, play as their
      hand-built form** (`src/sim/referenceOrders.ts`): the suite holds each
      to its `--rule` choices question by question on one battle, and
      `jev-sim --opord parity` did on 320 (both tel assaults, seeds
      1000–1019: about 19,000 questions, none answered differently).
    - **What the order does not speak to is answered by the intent,
      logged.** Below company that is the scripted commander's own choice
      (a scout under fire, a platoon hit, the assault spent, the fires to
      lift), and each such answer is an `IntentNote` the log carries with
      the order, for the debrief and the backbrief to come.
    - **All of 2-134 is carried out, not a core**; each measure is typed now
      and refused by the order check ("not yet carried out") until it
      works, never silently dropped (amended for a time by decision 134:
      a measure *drawn* on the battle chart is given and marked "drawn
      only" until its drawn form is carried out). Carried out today: the LD and the
      objective as the scenario gives them, H-hour as a trigger, one
      checkpoint (a flank or a scout's post), the assault position, the
      support-by-fire task, the FCL at the drill's hold-short distance.
    - **The limit of advance: both** (amended by decision 130, on
      doctrine: the trained drill never pursues). Without an LOA the drill pursues an
      enemy that flees the objective, into its depth fires; with one, the
      company stops at it and pushes a security squad out to it (FM 3-90
      A-53), which sees the counterattack or the reinforcement coming and
      is exposed doing so. Pursuit is a new drill behaviour and moves every
      attack table: measured when built.
    - **Sectors of fire and boundaries: both** (built as decisions 131
      and 132). Now: a sector holds a force
      to targets in its arc, spreading fire over more of the enemy at the
      cost of massing on the greatest threat (A-83, against decision 115's
      greatest-threat-first); a boundary keeps each platoon's route in its
      lane, dispersed under the mortars but sometimes off the best cover,
      where without one two platoons may take one covered route and be
      shelled together. Fratricide and masked fire as a combat rule,
      which boundaries and sectors then also prevent: built as decision 133.
    - **Every FSCM drawable** at company, the FSCL and kill box included:
      restrictive ones (no-fire area, restrictive fire area and line)
      refuse a call into or across them; permissive ones (coordinated fire
      line, free-fire area, FSCL, kill box) free the order's fire to take
      any mark beyond or inside them, not only sure planned ones.
    - **The defence's order after the attack's parity**: the type carries
      the engagement area and the battle position now; its compiler, onto
      the computer defender's posts and drill, comes once the attack is
      proven.
    - ⚠️ Ours: an order's places are, for now, the ones the engine offers
      (its observation points, flanks, last cover); a pin is refused until
      the questions can take one. The assault position is occupied before
      H-hour when both come at once (A-44: final preparations, then the
      assault). An order carries `ORDER_VERSION` and is refused under
      another. A trigger is read when the company is asked whether to go:
      every turn while it holds the enemy in sight, every fifth otherwise
      (`GO_ASKED_EVERY`), so an H-hour by the clock must fall on a fifth
      turn or it is refused rather than slipping unannounced. "Enemy
      found" reads the question's words: with the scouts all lost it is
      not found, even if another squad sees it, so an order with no
      scouts needs a turn, "at once" or "scouts lost" for its H-hour.
      Refused too, as dominated: a priority target under a fire policy
      that never calls one (it only holds missions back).
    - **The first review's fix to the rule commander**: where the ground
      offers no observation point at all, a scout goes straight; the rule
      answered "p1" there, which was not an option, and the battle stopped
      (`yokneamUrban` from seed 4002). Only battles that used to stop
      change.

129. ✅ **OPORD mode in the app: the order form, and watching it carried
    out** (the author, 2026-11-23, four ruling cards). The picker offers
    *פקודת מבצע (מול המחשב)* (`?vs=opord`) on the two Tel Azeka attacks
    (`OPORD_SCENARIOS`): the player writes the attacking company's order,
    the computer holds the position, and both sides are played by the
    engine.
    - **Watching: a turn a click, and auto-play with a pause.** *תור הבא*
      plays a whole turn; *הרצה אוטומטית* plays one every 3, 1.5 or 0.6
      seconds until paused or the battle ends. The map stays the
      attacker's picture throughout (its fog of war), and the log tells it
      what its forces saw.
    - **The form in the sidebar, the places on the map**: the five
      paragraphs where the planning tools are; the observation points,
      flanks, assault position and the fire plan's three points drawn as
      markers, a click choosing one (an observation point goes to the
      scout being placed). Eight templates: the reference plans. What is
      wrong with the order is listed under it in Hebrew, and it cannot be
      given until nothing is.
    - **Functional now, the UX/UI pass later**, with the drawn battle
      chart (step 3), once it is clear what the screens are.
    - **Hebrew now** (amends decision 126's Hebrew and English): the order
      is worded in Hebrew; its structure stays language-neutral. **An
      English version of the whole game is a roadmap stage of its own**
      (backlog 24).
    - **One question loop, two drivers.** The company's typed questions
      moved from `src/sim/scenarioBattle.ts` to `src/app/askedCompany.ts`
      (`AskedAttacker`), with the question set and the order's commander;
      the headless runner and the browser (`OrderedAttacker`) both play
      it. Proven by playing 100 asked battles (five scenarios, four rule
      variants, five seeds) before and after: every question, picture,
      answer and result the same; and `scenario-sim` the same on three
      scenarios. The browser's battle is not the runner's to the shot:
      there each side fires and moves in its own activation in initiative
      order, where the runner fires the attacker's mortars first and asks
      its movement questions before either side moves.
    - **The objective as briefed is shown** (the author, on review: "it's
      the tasking"): the map marks where the brief puts the enemy — its
      true centre spoilt by decision 51's error, the point the computer
      attacker and the harness plan on — and the observation points,
      flanks and assault position built from it. A human attacker in the
      other modes still has only the brief's words; giving them the same
      marked objective is for later, so the modes match.
    - **The recording file carries the order** (decision 126): *שמור
      הקלטה* in OPORD mode writes the order and what was done by the
      intent (`opord`) beside the actions that replay the battle.
    - **An OPORD battle is kept for resuming** (2026-11-30), as any other
      battle is, once its order is given: beside the recording and the
      defence's memory, the save holds the order, the company's memory of
      its questions (its plan, priority target, what it has fired and seen),
      the intent's notes, the drill's memory with the boundary's requests and
      answers, the line where grants left it, and the form and the places it
      offered, so the map draws the order's lines as before. A saved order
      that no longer plays is refused like a recording that no longer
      replays (`opordResume.test.ts`). While the order is still being
      written nothing is kept.
    - **The debrief shows the order** (2026-11-30): a recording with an
      order opens with a *הפקודה* panel — its paragraphs in the form's own
      words (one set, `orderText.ts`, read by the form and the debrief
      alike), and under it what was done against the order up to the step
      on screen: each answer by the intent where the order said nothing,
      and each boundary request answered, by turn (planning's as *תכנון*).
      The author's (2026-11-30, accepting ours): the umpire and the order's
      side read it; the enemy only once the umpire's picture is revealed
      (decision 13); and a note is told from its turn's combat phase on,
      since the file keeps only its turn: a step late at most, never ahead
      of the step that caused it. An order
      part the game cannot word (a hand-edited file) is said to be
      unreadable, never opened in part and never a page that fails. The
      form's words are used only when the form's choices make the order
      again; an order written outside the form is shown as far as its own
      words. ⚠️ Ours, too: paragraphs 4 and 5 are not on the form (nothing
      reads them); the flank and assault-position markers are where the
      battle would put them on the brief's enemy, not on the enemy found;
      the order's company fights by `ORDERED_DRILL`, the drill the asked
      commander is measured with (`jev-sim`: the reference drill, a scout
      watching a turn at its post); the Hebrew names of the control
      measures (`MEASURE_HE`) are ours, for the author to put in the
      IDF's terms.

130. ✅ **After the objective: the far side, and the limit of advance**
    (the author, 2026-11-23, three ruling cards; amends decision 128's
    "pursuit without an LOA" once doctrine was read). Doctrine: ATP
    3-21.10 (2026) para 2-181 — the assaulting squads "move quickly across
    the objective. When they reach the far side, they take up hasty
    fighting positions and continue to fire at the withdrawing enemy";
    para 2-3 — a rifle company pursues "only… as part of a larger element
    of a higher HQ"; FM 3-90 (2023) para A-53 — the attacking unit "does
    not advance any of its elements or assets beyond the LOA, but… can
    push its security forces to that limit".
    - **Doctrine for the trained drill**: the reference (doctrinal) drill,
      once the objective is seized, crosses to the far side
      (`consolidate.farSide`) and holds there in the nearest cover, facing
      on along the line of attack, firing at what withdraws and never
      following it; an enemy that comes into reach there is left to the
      fire phase, not chased. **The untrained (plain) drill keeps chasing**
      the nearest enemy it knows of, as it always has; an LOA stops it at
      the line.
    - **One fresh squad to the LOA**: with an LOA, once the objective is
      seized, the assaulting squad on it with the most fit men (free: not
      breaching, following into a house, fallen back, a held base of fire
      or breaking contact) goes to the line on the line of attack, takes
      the nearest cover short of it and watches outward; only if another
      squad stays on the objective. Chosen once.
    - **The LOA is a line nobody crosses**: every attacking force's move
      is held short of it, no assault goes onto an enemy past it, and the
      command group's place behind its company is held short of it too.
    - **On the order form: a distance past the objective**, 100 to 400 m,
      drawn across the map square to the line of attack, and kept on the
      map through the battle. A drawn line comes with the battle chart.
    - **The command group stays behind its company**: once the company
      has crossed to the far side, "behind" is measured back toward the
      start line rather than away from the objective (it walked out in
      front of a company standing past the objective). Before then, as it
      always was: applied from the first turn, it moved every battle from
      its approach (the house scenarios 4–12 points, with nobody ever
      consolidating), which a seed-by-seed probe found and this undid.
    - **Measured** (docs/balance.md, *The far side and the limit of
      advance*): the standard windows move a point at most, but
      yokneamHouseReserve's second window (48% → 44%); the reference
      plans' medians 63.5% → 64% at 3:1 and 37% → 36.5% at 2:1.
      `--no-far-side` reproduces the old code digit for digit, so off is
      off. A battle ends when a side breaks, and the defence nearly always
      breaks before the objective is seized, so the far side plays only
      where it holds on — and the LOA changes nothing measurable: the
      tradeoff decision 128 asked of it (it must cost something to leave
      off) has nothing to act on in today's scenarios, and waits for one
      where the battle goes on past the objective (a counterattack, a
      reinforcement, a deeper mission). The author, 2026-11-23: such a
      scenario is to be designed later, with him.
    - ⚠️ Ours: the far side 50 m past the objective; squads keep their
      place across the line of attack (within half the objective's 100 m)
      and a 12 m gap, stepping along in 15 m to find one, and stay within
      95 m of the objective; no room there (houses, other squads, the
      line) and a squad consolidates where it stands, facing on. The
      security squad's cover within 40 m of its point; a force stopped
      5 m short of the line; the line drawn 1,500 m each way. A squad
      pulled off the objective by a counterattack walks back to its far
      side once the objective is seized again. A job whose place is past
      the LOA (a breach, a scout post, a door to follow in by) is held at
      the line and never given up. A force out of command keeps the order
      it had and may cross the line: it never got the word.

131. ✅ **Sectors of fire: a half of the objective, and a shift to the
    other** (the author, 2026-11-25, three ruling cards, every one the
    recommended option; decision 128's "sectors of fire … both", the first
    of its two). Doctrine: FM 3-90 (2023) para A-83 — a sector is "the area
    assigned to a unit … in which it will engage the enemy in accordance
    with established engagement priorities", it "can be an enclosed area at
    a distance from the firing position", and "fire shifts to the secondary
    sector … when there are no targets in the primary sector", the
    secondary being "another element's primary sector … to obtain mutual
    support"; para A-16 — direct fire "may be placed across boundaries on
    clearly identified enemy targets".
    - **A sector is a half of the objective** for now: the line of attack
      (start line to the objective as briefed) through the objective's
      centre splits the ground into a west and an east half, west the side
      of the lesser x, as a flank's side is. It is read from wherever the
      force stands, so it stays right as the squads move. The form offers
      each platoon *כל היעד* (no sector: the drill's own arc, as before),
      *חצי מערבי* or *חצי מזרחי*; the line between the halves is drawn on
      the map and kept through the battle. A drawn sector comes with the
      battle chart.
    - **The secondary is the other half**, and fire shifts to it by
      itself when nothing in the primary is in reach: A-83's condition read
      as standing, no FRAGORD needed.
    - **Shooting back needs no sector**: under the reference drill, whose
      return fire it is (`returnFire`), a force fired on answers its firer
      wherever it is (decision 115 kept); the plain drill answers nobody
      first, with or without one. A sector only narrows which enemies are
      targets; the drill then ranks them as it always has — not pinned
      before pinned, a crew-served weapon before riflemen, the nearest — so
      a sector whose half holds every enemy changes nothing (the review).
    - **Every platoon on one half is allowed**: it is massing, the other
      side of the tradeoff, and is measured with the rest.
    - **The tradeoff it asks** (decision 128): a sector spreads the
      company's fire over more of the position, at the cost of a platoon
      not massing on the greatest threat when it stands in the other half.
      **Measured** (docs/balance.md, *Sectors of fire*; plans A and B at
      3:1 and 2:1, 200 battles a cell): the sector changes 15% to 69% of
      the battles, and moves no win rate by more than 2 points nor any loss by
      more than a point — split, massed on one half and none are level.
      Nothing is dominated, and nothing is gained or paid today; as with
      the limit of advance, the tradeoff waits for ground where the enemy
      is in more than one place. Off is off: without sectors, every battle
      is the same as before, seed by seed.
    - The order's measure is `{ kind: "sectorOfFire", platoon, primary }`;
      the bearings it was typed with on 2026-11-23 were never carried out,
      and a file that still has them is refused as not an order, never
      played as another. `ORDER_VERSION` is unchanged for that reason.
    - ⚠️ Ours: an enemy within the drill's assault reach is engaged
      whatever its half, as a force's own ground; the drill's arc no
      longer refuses a sectored platoon a target (it still breaks ties);
      on the dividing line itself, west; on ground where the line of attack
      runs east–west the halves are north and south, and which is called
      west turns on the sign of a few metres of planning error, so there
      it is arbitrary from battle to battle — both OPORD scenarios attack
      north–south (|dx|/|dy| 0.24 and 0.00), and `jev-sim --sectors`
      should not be read on such ground; the line drawn 400 m each way
      from the objective. Boundaries, the second of decision 128's pair, are
      decision 132.

132. ✅ **Boundaries: a lane for each platoon, and asking to move it**
    (the author, 2026-11-25, two rounds of ruling cards; decision 128's
    "boundaries … both", the second of its pair). Doctrine: FM 3-90 (2023)
    para A-16 — within its area a unit "may maneuver … without close
    coordination", "direct fire may be placed across boundaries on clearly
    identified enemy targets … provided friendly forces are not
    endangered", and boundaries "should not split responsibilities for key
    or decisive terrain"; ATP 3-21.8 (2024) para 4-101 — lateral
    boundaries among what leaders designate "beyond the LD".
    - **The line**: the line of attack (start line to the objective as
      briefed, the sectors' line) from the start line to 100 m short of the
      objective's centre (`BOUNDARY_SHORT_M`): lanes govern the approach,
      and the objective itself is not split. Past the end there are none.
    - **Each platoon west, east or none** on the form; two may share a
      lane, and a platoon with none moves freely. One boundary a company.
    - **No move across** — not a bound, not an assault, not following into
      a house; a destination across is held just inside the lane.
    - **Fire across only where no friend can be hit**: withheld if any of
      our forces stands within 50 m of the target, or within 10 m of the
      line of fire short of it (`ACROSS_SAFE`, the author's distances).
    - **A platoon the line holds back asks the commander to redraw it**
      ("no move outside boundaries without a boundary change request to the
      player"): once, and after a refusal again no sooner than 5 turns from
      when it asked. In the app play stops on it — auto-play pauses, the
      next turn waits — with *אשר — הזז את הגבול* and *דחה*; the answer is
      logged, and saved with the order in the recording
      (`opord.boundaryRequests`). Headless, `--boundary-requests
      grant|refuse` answers as the next turn opens, as the player does;
      refused by default.
    - **Granted, the boundary is redrawn** for the platoon and the
      neighbours across it (the author's words). Built as: the whole line
      moved sideways so the place asked for is 25 m inside the lane, but no
      nearer any force of the other lane than 25 m
      (`BOUNDARY_REDRAW_MARGIN_M`); short of that it moves part of the way;
      if it cannot move toward it at all the request cannot be granted, the
      panel says so, and only refusing is offered. **The author accepted
      this for now** (2026-11-25): once lines are drawn on the battle
      chart, a granted change will mean the player redrawing the lines.
      **Built 2026-12-09** (decision 134, step 3): the request is granted
      as suggested, or the player redraws the line on the chart.
    - **Scouts are free until H-hour**: they go to the posts the order gave
      them; once the company goes, they are held like the rest.
    - **Measured** (docs/balance.md, *Boundaries*; plans A and B at 3:1
      and 2:1, 200 battles a cell): every row is inside a cell's ±7. Split
      lanes lean better at 3:1 and a little worse under A at 2:1; every
      platoon in one lane leans worse at both (1 to 2 points more men
      lost); granting changes nothing measurable (at 2:1 the neighbours
      block 286 grants in 294). **Not shown to be dominated — and no way
      for a boundary to pay has been shown either**: with no small-arms
      fire that hit friends, the safety rule cost targets and saved
      nobody, so the tradeoff decision 128 asked of it is open for the
      author. (Decision 133 adds that fire; its table has split lanes
      saving men under B at 3:1.)
      Requests come 0.55–1.6 times a battle with split lanes, 1.9–4.4 with
      every platoon in one lane. Off is off: without a boundary every
      battle is the same as before, seed by seed.
    - The order's measure is `{ kind: "boundary", lanes }`; the shape it
      was typed with on 2026-11-23 (a drawn line between two platoons) was
      never carried out and is refused as not an order. A drawn boundary
      comes with the battle chart.
    - ⚠️ Ours: partial grants, a blocked grant counting as a refusal (the
      sideways move itself the author accepted, above); a force held 5 m
      inside its lane (`LANE_INSIDE_M`); no request for a destination less
      than 5 m across (on the line itself, say), nor from a force only
      being brought into its lane where the start line put it; a request
      nobody needs any more (another grant moved the line past what it
      asked for, or its platoon is gone) dropped with no wait against it;
      a firer's own 10 m not counted on the line of fire; command groups,
      the platoons' included, move outside the lanes (they are not
      manoeuvre elements, and follow the company); a rout, or a force out
      of command, keeps the order it has and may cross — it never got the
      word — and asks nothing; a bound from inside the lane to past the
      end may cut the other lane's corner; screening and break-contact
      smoke may still go onto an enemy across. When this was built small
      arms hit no friend (decision 128's "later"); decision 133 makes
      them, so the safety rule now keeps the misses off friends. It still
      reads its own friend set (vehicles counted, friends inside not),
      apart from decision 133's: one rule each, measured as built.

133. ✅ **Friendly fire and masked fire, for small arms** (the author,
    2026-11-25, two rounds of ruling cards; decision 128's "later:
    fratricide and masked fire as a combat rule, which boundaries and
    sectors then also prevent"). A blast already caught whoever was in it,
    the firer's side too (decisions 3, 75 and 79); until this a rifle or
    machine-gun shot hit only what it was aimed at.
    - **A miss can hit a friend** within 50 m of the target or within
      10 m of the line of fire short of it (decision 132's distances,
      the author's). Each miss is rolled against the friends at risk,
      likeliest first, and hits the first it catches; the friend's cover
      counts. The chance is 0.05 for a friend at the target, falling to
      none at 50 m, and 0.10 on the line, falling to none at 10 m
      (`FRIENDLY_FIRE`): ours, and **the author kept them for now**
      (2026-11-25), having seen that they make about a fifth of the
      attacker's losses its own; tentative on docs/balance.md.
    - **Masked: no force fires through its own men.** A friend whose
      centre is within 10 m of the line (a squad's half-front, the
      author's), short of the target, refuses the shot — for the player,
      a standing order and covering fire alike. **Height counts** (the
      author): fire passing at least 3 m over the friend's head (⚠️ ours,
      `overheadClearM`) — a firer on a rise, the friend in dead ground —
      is not masked, and the friend stays at risk.
    - **The drill never fires through its own men, and takes the risk
      beside the line** (the author): a masked enemy is not a target, nor
      for its grenadiers; a held force under a standing order takes the
      nearest enemy it is not masked from.
    - **The player is warned and decides** (the author): the fire card
      names, for each marked enemy, the friends near it or the line, or
      that the shot is masked; judged where the side has it marked, never
      where it really is (decisions 12–13). Not for a vehicle's main gun,
      a round that is never masked.
    - **Friends fighting inside a building are at risk behind its walls**
      (the author): by the men they show at their windows toward the
      firer, with full cover's factor; they never mask.
    - **The assault gate counts only the enemy's suppression of us** (the
      author): a stray suppresses the friend it hits, kept apart
      (`strayedSuppression`, halved with the rest), and decision 112's
      "their fire is not stopping us" leaves it out.
    - Told: the firer's side reads its strays exactly, in the log and the
      debrief, and counts them among its losses; the enemy is told
      nothing of them, nor of the share they put on its suppression.
    - **Measured** (docs/balance.md, *Friendly fire and masked fire*):
      it costs the attack beyond the noise in three cells of four (wins
      −10 to −13; A at 3:1 −1); 1.3–2.6 of the attacker's men a battle are
      put out by its own small arms — about a fifth of its losses. Split
      boundaries cut that under B at 3:1 (2.38 → 1.69) and lean +7.5 there;
      elsewhere they and sectors stay inside the noise. Off is off:
      without the rule every battle is the same as before, seed by seed.
    - A recording or save made before it replays with it off.
    - ⚠️ Ours: the firer's own first 10 m are not its line of fire; a
      friend within 10 m of the target is at it, not masking; a stray's
      suppression is the burst's for its hits (`directSuppression`) and
      does not shake its nerve as enemy fire would (no fire-log entry),
      though its casualties count in end-of-turn morale like any; the men
      a friend inside shows include men on its roof or in the street,
      and they all take full cover's factor; the drill judges the mask
      where the enemy really is (it never wastes a shot `fire()` would
      refuse), the player's card where it is marked; a shot the player
      takes at a masked mark is refused on where the enemy really is, as
      a want of sight is; "ירי דו-צדדי" for friendly fire (IDF usage —
      the author may prefer another word).

134. ✅ **The drawn battle chart (מפת קרב), step 1: the tabs and the
    drawing** (the author, 2026-11-30, three rounds of cards). The order's
    control measures are drawn on the map by the player, where until now
    they were picked from the game's suggestions.
    - **The author's rulings:**
      - **Every measure of ATP 3-21.10 para 2-134 can be drawn**, not a
        first slice of them.
      - **Drawn as doctrine draws them** (FM 1-02.2): lines — the line of
        departure, phase line, boundary, probable line of deployment, final
        coordination line, limit of advance, trigger line, axis of advance,
        direction of attack; points — checkpoint, point of departure,
        target reference point; outlines — objective, assault position,
        attack-by-fire and support-by-fire positions, battle position,
        engagement area, sector of fire. A fire support coordination
        measure is a line or an outline by its type.
      - **Doctrinal tactical graphics**, not coloured lines: a line named
        at both ends, a boundary broken by its echelon mark, an axis as an
        open arrow, a checkpoint as its pointed box.
      - **The signs and markings by doctrine, on every map** (the author,
        2026-12-09: "boundaries should be black and thick and contain the
        appropriate force label … on either side"; two cards). As FM
        1-02.2 (2025) draws them: **black** (para 5-3: friendly measures
        "use black or blue"; hostile red); **solid** when in force, but the
        probable line of deployment, dashed "in present and anticipated
        status" (para 5-6, table 5-8) — the limit of advance is no longer
        dashed; **a line's function on top at both ends** and its name
        outside them (para 5-23, figure 5-9: LD, PL, PLD, FCL, LOA, CFL,
        FSCL, RFL); **an area's inside, above its name** (figure 5-7: OBJ,
        ASLT, EA, NFA, RFA, FFA, BKB); a checkpoint's **CP** (table 5-6);
        **a boundary heavy, broken by its echelon mark (•••, platoons), the
        designation of the unit on each side beside it** and no name at its
        ends (para 5-14, table 5-3). **The author's rulings:** the
        abbreviations in doctrine's own English, part of the symbol, the
        names Hebrew; a unit's designation short, as the game names it —
        "1" | "2" beside a ••• boundary, "א'" | "ב'" beside an I one. **The
        battle map draws the order the same way** — the chart, and the
        form's own measures as the chart would draw them where the battle
        carries them out there (the objective, the limit of advance, the
        sectors, the checkpoint), the boundary where it runs now with its
        sides now — in place of the form's yellow marks. Not the form's
        final coordination line or assault position: the drill holds short
        of the nearest enemy and moves up where the scouts found ground on
        the day, so a line drawn for them would show a place the company
        will not use. A boundary drawn and not carried out stays on the
        map, marked, as every drawn-only measure does.
      - **⚠️ Ours (the signs):** the boundary's weight (5.5 against the
        others' 3; doctrine gives none); a light casing under every black
        line and words black on a white edge, to read over the map's dark
        ground (black alone all but vanishes there); a point's frame filled
        white; a no-fire area hatched across; the side names (צד א, צד ב)
        shown beside a boundary only while it is selected on the chart, to
        match its side lists; SBF and ABF inside the fire positions (FM 1-02.2 has them
        only as tasks, table 6-1; ATP 3-21.10's abbreviations); a trigger
        line labelled PL (ADRP 1-02: a phase line; FM 1-02.2 has no row);
        the sector of fire and the coordinated fire line keep their dashes
        (their drawings are not in our copy of the manual). **The debrief's
        map draws the order as the battle map drew it** (2026-12-25): the
        chart and the form's measures, and the boundary as it ran on the
        step's turn — moved by a request granted as the game suggests, or
        redrawn — kept in the recording (`opord.map`, `boundaryHistory`,
        `orderMapOnTurn`). A recording saved before draws the chart alone,
        its boundary the last one redrawn.
      - **Drawing by clicked points and by freehand drag, both**, with
        **smoothing**, and **snapping to the grid, the contour lines, the
        roads and streets, and the terrain features**, each switched on or
        off.
      - **Two tabs, each the whole screen**: the order, and the chart. A
        measure's name in one is its name in the other, and the order's own
        places stand on the chart by name.
      - **Named automatically, editable**: its kind and the next number
        (קו בקרה 1, נקודת ציון 2), renamed in either tab.
      - **A fresh chart: both** — the game's suggestions, and a blank one.
      - **The order of work: tabs and drawing, then meaning.** (1) This
        step. (2) The battle reads the drawn form of the measures it
        already carries out (boundary, limit of advance, checkpoint,
        assault position, support by fire, objective, sectors), measured
        against today. (3) A granted boundary request redrawn by the
        player (decision 132). (4) The measures not carried out yet, one
        at a time, each with its own ruling.
      - **✅ Removed 2026-12-25 (see the end of step 4 below):** what
        follows was the temporary rule. **An order
        with drawn measures the battle does not carry out yet is still
        given, and each such measure is marked "משורטט בלבד" (drawn
        only).** It is shown, marked, in both tabs, on the battle map, in
        the log when the order is given and in the debrief, and the battle
        ignores it. The mark comes off a measure the day the battle carries
        its drawn form out; when every measure is carried out this rule is
        gone. It amends decision 128 for drawn measures only: a measure
        with **no** drawing that the battle does not read (engagement
        criteria, engagement priority) is still refused, never dropped
        (`drawnOnly`, `measuresInForce` in `order.ts`: every reader of the
        order's measures goes through them).
    - **Built** (`chart.ts`, `components/ChartTab.tsx`,
      `ChartGraphics.tsx`, `ChartList.tsx`, `contours.ts`): the two tabs;
      the tools above; corners dragged, added from a side's half-way
      handle, removed by a double-click; a measure moved bodily, renamed,
      given to a platoon, deleted; undo; zoom about the pointer and
      panning. The chart is part of the order (`orderOf`, `choicesOf`), so
      a recording and a saved battle hold it, and both read it as untrusted
      input. Contours are computed once for the map and for snapping, so a
      line snapped to a contour lies on the contour drawn.
    - **Measured:** nothing to measure — a battle with a chart of
      drawn-only measures is the same battle, action for action
      (`chart.test.ts`).
    - **The author's (2026-11-30, accepting ours): "both" for a fresh
      chart, in this step,** is the game's suggested places as a layer on
      the chart that can be hidden (a blank chart); turning them into drawn
      measures the player can move waits for step 2, when the battle reads
      a drawn measure. Until then a moved suggestion would be a place the
      battle does not go to.
    - **⚠️ Ours:**
      - The fire support coordination measures' Hebrew names
        (`chartText.ts`), like `MEASURE_HE`'s.
      - Snapping reaches 12 screen pixels; the grid snaps to its 100 m
        lines and the points half-way; a squad's axis of advance
        is 60 m wide unless set (the company's 400 m and a platoon's 200 m
        are the author's: *Step 4, the axis of advance*); a freehand
        stroke is followed to 3 pixels; a drawing has at most 400
        points. A drawn line's two default switches are
        roads and terrain features on, grid and contours off.
      - On the battle map and in the debrief the chart's symbols are sized
        for a 900-pixel map, which does not zoom; the chart's own tab does.
      - The order form on its full screen is the same form, laid out in
        columns: the UX/UI pass is still to come.
      - **The order being written is kept as a draft** in the browser,
        its chart with it, one draft for one scenario, until the order is
        given: a chart drawn by hand is work, and a reload used to lose
        the whole form. Written once the player pauses (0.4 s), read back
        as untrusted input like a save, and stamped with its own version
        so a draft from an older form is dropped, not guessed at.
      - **A chart holds 150 measures** and an order 200, so a full chart
        beside the fullest form is still an order. **A file's order holds
        what the chart's screen can:** names of 80 characters at most, a place in one form only (a
        pin, an outline, a line, or a suggestion — never two), a drawn
        route of two points or more. Anything else is not an order.
      - In the debrief a fire position's arrows are not drawn: the
        recording does not hold where the tasking put the enemy.
      - (Settled by step 2, below: a drawn final coordination line holds
        the assault until the fires lift, and a drawn assault position is
        gone by on the way in; neither has a setting.)

    **Step 2: the battle reads the drawn measures** (the author,
    2026-12-08, two rounds of cards). ✅ Built: the battle carries out the
    drawn form of the boundary, the limit of advance, the checkpoint, the
    assault position, the support-by-fire position, the objective, the
    sector of fire and the final coordination line; "start from the game's
    suggestions" draws what the order form says as measures the player
    moves.
    - **The author's rulings:**
      - **Several drawn checkpoints are a route, in the order drawn.**
      - **A boundary: "Each side of a line gets a force designation in
        planning. This side is this force's side, no matter the direction
        the line curves to."** Not west and east: the line's two sides as
        it was drawn, a platoon on one, the other, or neither (free).
      - **An assault position, as doctrine: on the way in.** The assaulting
        squads go by it, each through covered ground inside it, and halt in
        it only while the assault is held — the support not yet set, the
        fires not yet lifted. No setting on the chart. The order form's own
        "move up" stays what it was (ATP 3-21.8 paras 4-114, 4-147, 4-148;
        ATP 3-21.10 paras 2-169, 2-172; FM 3-90 paras A-44, 5-71).
      - **A final coordination line, as doctrine, built now.** The
        assaulting squads do not cross the drawn line until the fires
        lift; it takes the place of the drill's own 200 m from the enemy.
        No setting (FM 3-90 para A-52; ATP 3-21.10 paras 2-171, 2-173;
        ATP 3-21.8 para 4-114).
      - **The outline is the objective.** Taken when an assaulting force
        is inside it and no known enemy is; its centre is where the
        company heads, and where the fire plan, the observation points and
        "enemy found" are worked out from (FM 3-90 paras A-29, B-57).
      - **A support-by-fire position: the platoon stays inside the
        outline**, each squad at the spot inside that sees the enemy
        best; with nothing inside that sees, it stays, blind — a badly
        drawn position is the plan's mistake (FM 3-90 paras A-58,
        B-58–B-60).
    - **Built** (`polyline.ts`, `orderTask.ts`, `drill.ts`, `chart.ts`,
      `orderForm.ts`): one compile step turns an order's measures into the
      drill's task (`orderTask`), shared by the browser's company and the
      headless runner, so an order is the same battle in both. The chart's
      boundary carries its two sides and names them on the map (צד א, צד
      ב); a selected boundary lists each platoon with its side. A drawn
      measure **stands in for the order form's own of its kind**, whose
      control is then switched off and marked "משורטט במפת הקרב";
      deleting the drawing gives the form's back. The order form's places
      (the fire plan, the observation points) are worked out afresh round
      a drawn objective's centre. A saved battle keeps where each squad is
      on the route and in its position (`DrillState`).
    - **Still drawn only** (the temporary rule above; since 2026-12-25
      refused, as every "drawn only" in this decision's history): the
      kinds the battle does not carry out yet — line of departure, phase
      line, probable line of deployment, trigger line, axis of advance,
      direction of attack, point of departure, target reference point,
      attack-by-fire position, battle position, engagement area, the fire
      support coordination measures — and **a surplus drawing of a kind it
      carries out one of**: a second assault position, limit of advance,
      final coordination line or boundary, a platoon's second
      support-by-fire position or sector, and an objective outline the
      mission does not name.
    - **Measured** (Tel Azeka, the eight reference plans as orders, 200
      battles a cell, seeds 1000–1199, `jev-sim --opord ref:<plan>
      [--drawn] --tally`; a cell's ±7; balance.md, *The drawn measures*),
      as written → with its form drawn by "התחל מהצעות המשחק": A 75.0 →
      75.5 and C 68.0 → 68.0 (the objective's ring); A + flank 60.0 → 58.5
      (and the checkpoint); B 48.5 → 47.5, D 50.0 → 48.5, E 47.0 → 42.0
      (and the final coordination line); **A + move-up 61.0 → 49.5**, B +
      move-up 42.5 → 46.5 (and the assault position). With nothing drawn
      every order is the same battle as before, question by question (8
      of 8). Only the assault position's cell is outside the noise, and
      there it is the meaning that changed, not the place — gone by on the
      way in where the form moved the company up — which the author then
      ruled on (below). A support-by-fire ring on the line of attack,
      since taken out of the suggestions, took B from 48.5 to 35.5; no
      placement tried for one did better than 44.0, against 48.5 with
      none: **a drawn support-by-fire position is not shown to pay on this
      ground** — open for the author.
    - **The author, after the table (2026-12-08, two cards):**
      - **The order form's "move up" stays in force beside a drawn assault
        position**: the drawing says where, the form when — the company
        moves up to the drawn outline when the form says (enemy found, or
        at once) and assaults from there; with "move up: none" the drawn
        position is gone by on the way in, as ruled before. **Built**
        (`company.ts`, `drill.ts`, `orderForm.ts`): the form's "move up"
        is no longer switched off by a drawn position, and is marked "אל
        העמדה המשורטטת במפת הקרב" (with "none": "עוברים דרכה בדרך ליעד");
        the order carries the form's trigger on the drawn position
        (`occupy`), checked as the form's own is. **Measured** with it
        (balance.md, *The drawn measures*): A + move-up 61.0 as written →
        48.5 with its form drawn (49.5 before the ruling), B + move-up
        42.5 → 44.5 (46.5 before); the attack ends on turn 31 again, not
        37. The time is the form's again; under A the wins are not, and
        what is left is the place — the button's one ring of 40 m for the
        whole company, where the form gives each squad its own dead
        ground. The same ring drawn wider: 80 m 48.0, 120 m 54.0, 160 m
        57.0, and the attacker's losses to its own fire fall from 3.85 a
        battle to 2.70 (the form's: 2.49).
      - **The button draws the assault position round the covered
        ground, not as a ring of a size** (the author, same day, having
        asked what doctrine says of the size: nothing — it is "a covered
        and concealed position short of the objective", "normally the
        last covered and concealed position before reaching the
        objective", where a halted force "deploys into covered
        positions"; FM 3-90 paras A-44, 5-71; ATP 3-21.8 para 7-113; ATP
        3-21.10 para 2-172). **Built** (`hullRound` in `polyline.ts`,
        `assaultPlacesFrom` in `company.ts`, `drawSuggestions`): an
        outline round the dead ground each squad would move up to by the
        form's own rule. **Measured** with it: A + move-up 61.0 as
        written → **65.0** with its form drawn, B + move-up 42.5 → 40.0,
        both inside a cell's ±7; the attack ends on turn 31 and 33.
      - **The Break Contact drill still applies to a platoon in its drawn
        support-by-fire position**: the position says where it supports
        from, not that it holds there under effective fire.
    - **⚠️ Ours:**
      - **A drawn line's ends run on straight** (a limit of advance and a
        final coordination line bind past where they were drawn to), and
        "past" such a line is the side away from the start line, whichever
        way it was drawn. A force is stopped 5 m short of a line, as of
        the form's; a move toward a bent one stops at the first place it
        meets it (the move walked 5 m at a time), and a force already at
        a bent line is never sent further past it than it stands.
      - **A drawn boundary is read from its end nearer the start line**,
        and its lanes stop at its far end (past it nobody is in a lane),
        as the form's stop 100 m short of the objective. A request granted
        as the game suggests moves the whole drawn line sideways, bodily;
        the player may instead redraw it (step 3, below).
      - **A new boundary opens with each platoon on the side it starts
        on**; the sides' names (צד א the left as drawn, צד ב the right)
        are ours.
      - **A drawn sector's primary is everything inside the outline**;
        outside it is the secondary, as the other half was.
      - **A drawn measure replaces the form's own of its kind** — a drawn
        assault position the form's "move up", drawn checkpoints the
        form's axis, a drawn final coordination line the form's
        hold-short tick (the order still waits for the fires to lift), a
        platoon's drawn sector its half. The two never both act. (The
        assault position is the exception by the author's ruling above:
        the drawing is the place, the form's "move up" the time.)
      - **A surplus drawing is drawn only, not refused** (refused since
        2026-12-25: `oneACompany`, `onePositionAPlatoon` and the like); a checkpoint
        route may not mix drawn points with a place the game offers
        (refused).
      - **A support-by-fire position is a supporting platoon's**: given to
        a platoon without the support task the order is refused. The
        platoon goes straight to it. (That the Break Contact drill still
        takes it out under effective fire is now the author's, above.)
      - **Places inside an outline**: a 20 m grid of spots at least 12 m
        in from its edge (any inside it where it is narrower; its centre
        where narrower still), squads 15 m apart where there is room, a
        squad there once within 10 m of its spot and inside the outline.
        In an assault position a squad takes the nearest spot out of the
        known enemy's sight, chosen once; a checkpoint is passed within
        60 m, as the form's axis point is. A squad within 30 m short of
        the drawn final coordination line counts as held at it.
      - **"Start from the game's suggestions"** draws: the objective as a
        ring of 100 m radius round the tasking's place for the enemy
        (always); the limit of advance and the final coordination line
        (200 m short of that place) as straight lines 400 m each way; the
        boundary from the start line to 100 m short; a sector as the
        rectangle of its half; the flank's or a scout post's checkpoint;
        the assault position as an outline round the covered ground (the
        author's, above; how is ours): the place the form's own move-up
        would give every infantry force from where it starts — scouts
        and machine-gun teams too, with the enemy where the tasking puts
        it, not where the scouts later find it — and the least outline
        without a dent that is 30 m clear of each (so that a place the
        drill hands out inside is at each squad's own ground). It takes
        in whatever open ground lies between the pockets of cover; each
        squad still takes the nearest spot inside out of the enemy's
        sight. Where the ground gives no squad a place, a ring of 40 m
        round the last cover, as before. The lines and the boundary are
        where the form's own are; **a drawn final coordination line does
        not mean what the form's choice did** (a line on the ground, not
        200 m from the nearest enemy), and the objective's ring is taken
        by being inside it.
      - **Moving up to a drawn assault position** (the author's ruling
        above; these are how we built it): every assaulting and reserve
        squad of the company moves up into the outline, each to its own
        place inside, and waits there — the scouts and the fire support
        as the form has them. It goes up by the drawn checkpoints **that
        lead to the position**: those drawn before the first one nearer
        the objective, in a straight line, than the position's middle;
        the rest are taken from the position on, and the same holds for a
        company only going by it. A squad in the position when the
        company is sent in has gone by it: it assaults from there and is
        not brought back to it by a checkpoint or the form's axis point.
        While the assault is held it keeps its place; a reserve stays at
        its place in the position. A drawn position with no trigger
        ("move up: none", or a hand-written order without `occupy`) is
        gone by on the way in.
      - **It draws no support-by-fire position.** The game has no place
        to suggest for one: its base of fire stops where each squad first
        has the enemy in reach and in sight, its machine guns far back. A
        ring tried on the line of attack, 220 m from the objective, cost
        a supporting plan 11 to 13 points in 100 (balance.md, *The drawn
        measures*); a supporting platoon's position is the player's to
        draw.
      - **A drawn objective's centre is the middle of its area**, and
        where that falls outside the outline (an L, a crescent) the spot
        inside it nearest that; in an outline too thin for any spot of a
        10 m grid, a hair inside the middle of an edge.
      - **A team split off a squad goes on from where its squad was** on
        the drawn route and past the assault position — a team split off
        a team from that team's, one step up at a time. (The form's single
        axis point does not do this yet: an old weakness, left so the
        tables do not move.)
      - **While the assault is held a squad halts at its own spot in the
        assault position; when nothing holds it, it has gone by once it
        is inside the outline.**
      - **A supporting squad keeps its spot while it sees any enemy from
        it**, and looks for the best again only when it sees none; the
        spot is chosen by line of sight within the drill's fire range,
        where "the support is set" is judged by the engine's own test
        (`canEngage`) within the weapon's full reach. Once the objective
        is taken the platoon moves up onto it, as one with no position
        drawn does — **and the position is done with**: an objective lost
        again does not send the platoon back to it, it fights from where
        it stands as the drill's base of fire does. One phase in which
        the objective reads as taken (the known enemy inside it lost from
        view with an assaulting squad inside) is enough to release it.
      - **What may be drawn, on the chart or in a file**: a point within
        100 km of the map's corner, a line with a point 1 m from its
        first, an outline with 1 m² inside it (its signed area: one
        crossed over itself into two equal lobes has none); anything else
        is not an order. The chart finishes and keeps no other — a draft
        too small is not finished, and the status line says why ("הקו קצר
        מדי", "אין שטח בתוך התחום"); an edit that would flatten a drawing
        is not taken; a saved chart with one is not read — so no order
        made in the app is refused for its shape. An outline wider than
        4,000 spots of the 20 m grid is searched on a coarser one.
      - **The order's version is new** (`2026-12-08.1`): an order or a
        saved OPORD battle written before is read only if it draws
        nothing; a draft of the order form from before is dropped.
      - **A switched-off control of the order form shows what is in
        force** (nothing of the form's), not the choice left under it,
        which comes back when the drawing is deleted.
      - In the runner an order's own measures win over the command line's
        (`--loa`, `--sectors`, `--boundary`).

    **Step 3: a boundary request redrawn by the player** (the author,
    2026-12-09, four cards).
    - **The author's rulings:**
      - **Suggested or redraw.** A platoon's request (decision 132) is
        answered by one of three: *אשר כפי שהמשחק מציע* (the game's
        sideways move, one click, as before), *שרטט מחדש* (the chart opens
        on the boundary with the suggested line already drawn, to move or
        draw anew), or *דחה*.
      - **The form's boundary the same way.** A boundary of the form's
        (west and east lanes, a straight line) is redrawn on the chart as
        a drawn one is, and from then on it is a drawn line; west and east
        stay the platoons' sides.
      - **Any line.** Whatever line the player draws is taken (a line 1 m
        long or more, as the chart takes any); a force left on the wrong
        side of it is brought back into its own lane, as one out of its
        lane always is. A badly drawn line is the plan's mistake.
      - **Also unasked.** Between turns a button, *שרטט מחדש את גבול
        הגזרה*, opens the chart on the boundary to redraw it at will — the
        door to FRAGORDs, for this one measure.
    - **Built** (`drill.ts` `redrawBoundary`, `boundaryAsDrawn`;
      `orderedAttacker.ts` `suggestedRedraw`, `redraw`;
      `components/ChartTab.tsx`'s `redraw` mode; `App.tsx`): the chart
      screen takes the battle map's place, showing the forces where they
      stand, the line (with its sides), and the place the platoon asked to
      go to marked. *שרטט קו חדש* draws a line in place of the one there;
      *אשר את הקו* puts it in force, *ביטול* leaves the line as it was.
      The redrawn line answers the request (granted, logged *גבול הגזרה
      שורטט מחדש, לבקשת מחלקה …*); unasked it is logged *ביוזמת המפקד*.
      Every redraw is kept with its turn, its line and its sides: in a
      saved battle (it resumes the same), in the recording, in the
      debrief's list of what was done against the order, and on the
      battle map and the debrief's map (from its turn on) with its sides.
      A later grant moves the redrawn line sideways, as it moves any drawn
      one, and the battle map draws where it now runs beside it. A line
      with no length is not taken (the confirm is off, and the drill
      refuses it).
    - **Measured:** nothing to measure — the headless runner answers as
      before (`--boundary-requests grant|refuse`, the sideways move), so
      no table moves; the parity run is unchanged.
    - **⚠️ Ours:**
      - **A redraw that leaves the place asked for still across** grants
        the request (the line was redrawn) but the platoon waits as after
        a refusal — no new request until 5 turns after it asked — and the
        log and the debrief say so.
      - **The unasked button is there only when the order has a
        boundary**; a boundary cannot be added in the battle.
      - **The sides may be given anew** in the redraw, a platoon freed or
        put on the other side, as on the planning chart. A new line drawn
        in the redraw opens with each platoon the old line had a side for
        on the side it stands on now; a platoon the old line left free
        stays free.
      - **The redraw does not delete**: the one line is moved or drawn
        anew, never left out.
      - **The debrief's map draws the line last redrawn** by the step on
        screen, not a later sideways grant of it — as it draws a boundary
        drawn on the chart where it was drawn, not where grants moved it.

    **Step 4, the first two: the drawn line and point of departure** (the
    author, 2026-12-09, eight cards). Doctrine: an LD is "a line designated
    to coordinate the departure of attack elements", a PD "the point where
    the unit crosses the line of departure and begins moving along a
    direction of attack" (ATP 3-21.10 2-164; FM 1-02.1); the time of attack
    is "the moment the leading elements of the main body cross the line of
    departure" (ADP 3-90); recon crosses ahead of the main body (ATP 3-92
    6-38); "the company may move directly from its TAA to the LD" (ATP
    3-21.10 2-164).
    - **The author's rulings:**
      - **A drawn LD: wait behind it.** Before H-hour the main body moves
        up and waits on the near side of it — in the nearest dead ground
        behind it where the form says to wait in dead ground, else at the
        line in its own lane. Only the scouts cross before H-hour; at
        H-hour the company crosses and attacks. A drawn LD takes the place
        of the scenario's start line.
      - **Drawn behind platoons: already crossed.** A force past the line
        at the start counts as across and waits where the form puts it;
        one behind waits behind it. (An LD drawn behind the whole company
        is the battle with none drawn, seed for seed.)
      - **A PD is a platoon's crossing.** Each PD is given a platoon, as a
        support-by-fire position is; that platoon waits at it before
        H-hour and leaves from it at H-hour. A platoon without one uses
        the LD; with no LD drawn a PD stands in for one.
      - **Moving up is crossing.** The main body waits behind the LD until
        it moves up (the form's "move up") or H-hour, whichever comes
        first.
      - **H-hour before a platoon reaches its PD:** it goes by its PD
        first, then on.
      - **The cost stays (measured below).** On Tel Azeka a drawn LD
        never pays: the company waits further forward than the form puts
        it, and is seen and shot there. Kept as ruled — where the LD is
        drawn is the player's choice, as the assault position is.
      - **No scouts: the company goes at once.** With no scouts nothing
        holds it: H-hour is now, and each platoon still goes by its PD.
      - **A PD must be on the LD.** With an LD drawn, a PD more than 50 m
        from it (`PD_OFF_LINE_M`) is drawn only (marked, ignored), with
        the reason given; refused since 2026-12-25
        (`pointOfDepartureOffLine`).
    - **Built** (`order.ts`, `orderTask.ts`, `drill.ts`
      `departureAlong`/`departurePostFor`/`movedUpPast`, `company.ts`
      `movedUpSquads`): the chart's PD is given a platoon as a
      support-by-fire position is; the order carries `{ kind:
      "pointOfDeparture", platoon, at }`. Each squad's waiting place is
      chosen the first time it waits and kept (saved and resumed); a
      platoon's squads wait round its PD at their places in the platoon.
      After release a squad of a platoon with a PD goes to its place
      there before anything else, and is marked gone by. A second drawn
      LD, a PD with no platoon or a second for the same platoon is drawn
      only; an order file with two LDs in force is refused
      (`oneLineOfDeparture`), as is a PD for a platoon the side has not.
      `jev-sim --ld <m>` draws an LD m metres ahead of the company's
      foremost force, square to the line of attack.
    - **Measured** (docs/balance.md, *The line of departure*): plan A
      75.0% with none drawn, 65.5% with one at the company's front, 61.5%
      50 m ahead, 39.5% 150 m ahead; B 48.5% → 32.0% at 150 m. With
      nothing drawn every battle is as before (parity 8 of 8).
    - **⚠️ Ours:**
      - **The numbers:** 15 m behind the line where it waits at the line
        (`DEPARTURE_BEHIND_M`); a squad at most 25 m from its PD at its
        place in the platoon (`DEPARTURE_SPREAD_M`), moved at most 30 m
        more to be clear of another (`DEPARTURE_CLEAR_M`); every waiting
        place at least 15 m from another's (the drawn posts' own gap);
        dead ground sought within 300 m on a 20 m grid; the PD not gone
        back to with a known enemy within 250 m (`DEPARTURE_ENEMY_NEAR_M`,
        the drill's own figure for leaving its axis); the PD within 50 m
        of the LD.
      - **Dead ground is judged from where the plan puts the enemy** (the
        company's suspected points), as the company's own wait in dead
        ground is: never from the truth, and not from marks found later.
        With none behind the line within 300 m the squad waits at the
        line, in sight.
      - **"In its own lane" is the squad's nearest stretch of the line**:
        the search for its place does not read a drawn boundary, so with
        one drawn the nearest dead ground may lie across it, in the
        neighbouring lane.
      - **Moving up crosses only the squads given a place**: one the
        company found no assault place for keeps its place behind the
        line. A reserve not moved up holds at its place behind the line.
      - **A squad that divides in contact** (Battle Drill 2A) has left
        its PD behind: neither team goes back to it.
      - **A platoon given a PD goes to it even if it started past the
        LD**: the player's order for that platoon wins over "already
        crossed".
      - **Old order files** written by the form with an LD drawn carry
        both the start line and the drawn line, and are now refused
        (`oneLineOfDeparture`); a saved battle with a drawn LD no longer
        replays and is refused with its reason.

    **Step 4, the phase line** (✅ the author's rulings, 2026-12-23,
    three cards; built the same day). Doctrine: a phase line is "an easily
    identified feature in the operational area utilized for control and
    coordination of military operations"; "Units normally report crossing
    PLs, but do not halt unless specifically directed"; PLs "are not
    boundaries unless designated as such" (FM 3-90 (2023) para A-33). The
    platoon leader "controls the movement to contact of the platoon by
    using phase lines, contact points, and checkpoints as required" (ATP
    3-21.8 (2024) para 4-65).
    - **The author's rulings:**
      - **Crossing is reported, and nobody stops unless the order says
        so.** A halt is an option set on that one line.
      - **What releases a halt, each a choice on the line:** every
        assaulting platoon still able to move has reached it; a set turn;
        the enemy near the objective in sight; the commander's word, a
        button between turns.
      - **Each platoon reports once**, when its first squad crosses: in
        its own side's log and in the debrief. The enemy does not see the
        report during the battle.
    - **Built** (`order.ts` `HoldRelease`, `orderTask.ts`, `drill.ts`
      `phaseLineAlong`/`settlePhaseLines`/`releasePhaseLine`): the
      chart's phase line carries `holdUntil` when a halt is set on it. The
      halt is held in the movement phase, after the lanes, and an assault
      does not go in across a held line. In the app: the choice on the
      selected line, a card between turns with the commander's word, the
      reports in the side's log, and a list of them in the debrief's
      *הפקודה* panel. The battle log now stamps each line with the turn it
      was written in; in an order's battle it had stamped the next one.
      `jev-sim --pl <m> [--hold allUp|enemyFound|onOrder|<turn>]` draws a
      line m metres ahead of the company's foremost force.
    - **Measured** (docs/balance.md, *The phase line*): plan A 75.0% with
      none drawn, 75.0% with one only reported (the same battles), and
      72.5–77.0% with a halt on it: inside the noise.
    - **⚠️ Ours:**
      - **One release a line**, not several joined; a set turn is any
        whole turn.
      - **Who halts:** every force of the main body, whatever its
        platoon's task, support and reserve too. Scouts and command groups
        are neither halted nor counted. Before H-hour the halt holds as
        well, so moving up does not cross it.
      - **"Reached"** is a platoon's first squad within 30 m of the line
        (`HELD_AT_LINE_M`, the final coordination line's own figure) or
        past it.
      - **"Still able to move"** leaves out a platoon with nobody left in
        play, or with every force pinned. A platoon that is able and does
        not come is waited for, however long: on seed 1053 an unhurt
        platoon never leaves its start (it does not with nothing drawn
        either) and the halt lasts to the time limit.
      - **No assaulting platoon left** to wait for releases the line.
      - **Who assaults, before H-hour,** is read from the order's tasks:
        the company is given them only as it goes.
      - **A line is judged once a phase, before anybody acts**: a squad let
        in over an open line that puts out the enemy who opened it has
        released it for everyone.
      - **Two corners left as they are:** if that squad is itself put out
        in the same phase, with nobody else within 30 m of the line, the
        release is not recorded and the rest halt when they come up. And
        with one platoon left at H-hour that the order had in support or
        reserve, the release may be worded "no assaulting platoon left".
      - **A halt is released only with somebody at the line.** An enemy
        seen while the company is still far back, and lost again, does not
        release it. The commander's word counts at once, and may be given
        ahead. Once released, a line stays released.
      - **Past the line** is the objective's side of it; for a line drawn
        beyond the objective, the far side. A force past it when the
        battle opens is across, and reports nothing.
      - **The auto-play stops once** when the company halts for the
        commander's word. The headless runner gives the word the turn
        after the halt.

    **Step 4, the axis of advance** (✅ the author's rulings, 2026-12-23,
    four cards; built the same day). Doctrine: an axis of advance
    "designates the general area through which the bulk of a unit's combat
    power must move", and the force clears it "based on specified bypass
    criteria" (FM 3-90 (2023) para A-48). It "can be used by any maneuver
    echelon. Subordinate maneuver units can develop their own axis of
    advance within the confines of their higher headquarters axis of
    advance", "as long as each company's axis of advance remains within
    the bounds of the battalion's" (para A-49). Bypass criteria "specify
    the conditions and size under which enemy units and contact may be
    avoided" (para 12-27).
    - **The author's rulings:**
      - **Any unit down to a squad may have one**, "according to the axis
        of advance of its superior. Remember, this game will later be
        scoped up to division level". A unit with none of its own moves by
        the nearest above it.
      - **A force leaves it when closing to assault.** Until then it moves
        inside it, choosing covered ground within its width; it is free
        once it is close to the enemy it assaults, or at the arrow's tip.
        Fire on the way does not push it out.
      - **The bypass size is set on the axis:** everyone outside it, or
        only an enemy up to a team, or up to a squad. One bypassed is
        fired on in reach and not closed with; a larger one is attacked
        off the axis.
      - **It is joined at its start:** every force goes to the arrow's
        tail first. One already past the tail joins at the nearest point.
      - **A company axis is 400 m wide unless set** (the author, the same
        day, on the measurements below; it was 60 m). A platoon's is
        200 m (the author, the same day): platoons win 6 to 19 points more
        at 200 m than at 60 m (plans A and C, each difference ±4 to ±6),
        and no more at 300 m (docs/balance.md). A squad's stays 60 m,
        ⚠️ ours; 120 m measured no better (plan A).
    - **Built** (`axisOfAdvance.ts` the geometry and the bypass rule;
      `unitTree.ts` who answers to whom, read from the id at any depth;
      `order.ts` `axesInForce`; `drill.ts` `axesNow`, `AxisEnemies`): the
      chart's axis carries `unit` (none: the whole company), `widthM` and
      `bypass`, each a choice on the selected arrow. Where each force is
      on it is saved with the battle. `jev-sim --axis <m bent left>
      [--axis-width <m>] [--bypass team|squad]` draws the company's.
    - **Measured** (docs/balance.md, *The axis of advance*): plan A 75.0%
      with none, 73.5% with one 400 m wide straight up the line of attack,
      57.0% at 200 m and **40.0% at 60 m**;
      the same order on a second block of seeds.
    - **⚠️ Ours:**
      - **A subordinate's axis must have its line inside every superior's.**
        One that does not is drawn only, and the unit moves by its
        superior's. An arrow drawn wider than its superior's is cut to it.
        A second axis for the same unit is drawn only. (Both refused since
        2026-12-25: `wayOfAdvanceNotInForce`.)
      - **Close** is 150 m from an enemy on the axis or the objective, and
        250 m from one too large to bypass.
      - **Size:** enemies within 50 m of one another are one force. Two
        teams are a squad; a command group counts as a team. An enemy on
        the objective is never bypassed.
      - **A bypassed enemy** also does not divide a squad for the assault,
        draw its breach squad or keep it whole, or bring its follow-in
        squad. He does not count for platoons arriving together or bounding
        by turns, and a supporting platoon neither stops for him nor
        chooses its firing position against him. A platoon that bypasses
        every enemy known is not waited for. He **does** still hold an
        assault that waits for the fires to lift 200 m short of him, as
        with no axis: he may be under them. He is not reported on, handed
        over or kept under observation, as doctrine would have it (FM 3-90
        paras 4-21, B-9 to B-11): not ruled on, not built.
      - **Side by side:** the forces on one axis spread across its width in
        the order they stood in.
      - **Who is on it:** the assaulting and the supporting platoons, once
        the company goes, and a company moving up. Not the scouts, the
        command groups, the reserve or a platoon on security.
      - **The other measures:** the checkpoints beside an axis are passed
        with it, and those beyond its tip are still gone by. A drawn
        assault or support position is reached by the axis as far as
        abreast of it. A company's axis replaces the order form's own, and
        any axis replaces the form's flank point for the unit moving by it,
        past its tip too. A drawn point of departure is gone to before the
        tail. The boundary, phase lines, final coordination line and limit
        of advance hold as before.
      - **A boundary can cut a platoon off from the company's axis**: one
        drawn wholly in the other platoon's lane is not reached, and the
        platoon waits at its boundary, its redraw request pending, however
        long. Nothing on the chart warns of it.
      - **An order's battle saved before this with an axis drawn** on it,
        which nothing obeyed then, obeys it when resumed: the whole
        company's, as wide as its order was given with, which was 60 m
        where no width was set. The order and save versions are unchanged.
        An order still being written takes today's width instead.
      - **From its own tip a squad or platoon goes on by its superior's
        axis**, where that goes further.
      - **A squad that divides in contact leaves its base of fire where it
        stands**, and a base of fire may take its position off the axis, as
        with none drawn.
      - **A force that leaves its axis for an enemy goes at him** (fixed
        2026-12-24, on the review of the direction of attack): it used to go
        on at whichever enemy the drill would aim at from there, further on
        and nearer the line of attack, and pass the one it had left the
        axis for. With an axis that bypasses everyone outside it, rarely
        anyone is left to be confused with.
      - **The holds judge the enemy it would go at** (the same day, on the
        second review): a supporting force stops in reach of the near enemy
        it would leave its way for, and never charges him; a squad held for
        the fires stops 200 m short of the nearest enemy it knows of, as the
        commander's half judges it, not of the drill's target further on.
        With no way drawn both are as before.
      - **It does not leave its way for an enemy it may not close with**:
        past the limit of advance, across the boundary, over a phase line it
        is halted at — those the assault may not go at (decisions 130, 132,
        134). It used to leave its way for him and stand at the edge of its
        lane, asking for the line to be redrawn.
      - **Not fixed:** a force that leaves its way for an enemy within
        150 m, where the drill goes straight in, still looks for covered
        ground while the drill's own target, further on, is more than 150 m
        off. The covered step still closes on the near enemy, so he is not
        bypassed. Counted by the review (plans A, B and C, 40 seeds, three
        drawings): 12 to 56 such moves a cell, a covered step taken in seven
        of the nine cells, at most 25 of 101 leaving moves (plan B, the
        company's axis).

    **Step 4, the rest: doctrine decides** (✅ the author, 2026-12-24: "you
    can go ahead and implement all items on our plan. Test, commit and merge
    at your discretion. Whenever something isn't clear, use doctrine. If it
    is still not clear, ask me"). The measures below have no ruling by card:
    what doctrine says is quoted, and what it leaves open is marked ⚠️ ours.

    **Step 4, the direction of attack** (built 2026-12-24). Doctrine: "a
    specific direction or assigned route a force uses and does not deviate
    from when attacking", which "requires a subordinate unit to attack as
    indicated and is not normally allowed to bypass the enemy"; "a more
    restrictive control measure than axis of advance and units are not free
    to maneuver off the assigned route" (FM 3-90 (2023) para A-51). A
    commander "can use either an axis of advance or a direction of attack"
    (ATP 3-21.10 (2026) para 2-134).
    - **What it does:** any unit down to a squad may have one, as an axis,
      inside its superior's; **one or the other**, the first drawn. The force
      goes to its tail, then along it to the tip. **It bypasses nobody**: it
      leaves the route only for an enemy within 150 m, attacks him, and
      comes back to it — on the way to a drawn assault position too, where
      an axis goes by whoever is close. **It binds the units under it**: an
      axis of a platoon's or a squad's own inside it bypasses nobody either.
    - **Built** as an axis with `direct` set (`axisOfAdvance.ts`,
      `orderTask.ts`; `order.ts` `isWayOfAdvance`): the unit is chosen on the
      selected arrow. No width or bypass size is offered: doctrine gives it
      neither. `jev-sim --axis <m> --direction [--axis-of …]`.
    - **Measured** (docs/balance.md, *The direction of attack*): it costs,
      as the more restrictive measure should. Plan A 72.5% with none, 47.3%
      with the whole company on one straight route; plan C 71.3% and 54.3%.
      Each platoon on its own, side by side: plan A 74.8%, no measured
      difference; plan C 62.8%, some 9 points lost.
    - **⚠️ Ours:**
      - **How wide a route is:** 150 m for the company, 60 m for a platoon,
        40 m for a squad — about the unit in formation, and narrower than
        its axis. Covered ground is used inside it only.
      - **150 m** is the distance at which the drill goes straight in on an
        enemy. One further off is fired on in reach and not gone after, so
        a force can pass him at more than that: "does not deviate" wins
        over "not … bypass" there.
      - **A PD at its beginning** ("commanders designate a PD at the
        beginning", A-51) is not demanded: with none drawn the tail is
        where the force joins it, after H-hour.
      - **An axis inside a direction of attack** keeps its own line and
        width, and takes its enemies as the direction does: nobody gone by,
        left for one within 150 m. Its bypass size is not read, and the
        order and the chart say so in its place. A-51 says only that the
        direction's unit may not bypass; that its units may not either is
        ours.
      - All the axis's ⚠️ above hold for it: who is on it, side by side
        across it, the checkpoints beside it, its superior's bounds.
      - **An order's battle saved before this with a direction drawn**, which
        nothing obeyed then, obeys it when resumed, and one drawn before an
        axis for the same unit puts that axis out of force. One whose order
        form gave a flank axis and whose chart draws the company's direction
        no longer makes the order it was given, and is refused as one that
        does not replay.

    **Step 4, the probable line of deployment** (built 2026-12-24).
    Doctrine: "All forces supporting the assault force should be set in
    their support by fire positions before the assault force crosses the
    probable line of deployment", and "the attacking unit maintains the pace
    of its advance as it approaches" it (ATP 3-21.10 (2026) para 2-170; the
    same in FM 3-90 (2023) para 5-70). It "can be collocated with the assault
    position" (2-171).
    - **What it does:** while the company waits for its support to be set
      (decision 114's wait), an assaulting squad short of the line stops at
      it, or wherever it is held first: 200 m from the enemy when the line is
      nearer him than that, a drawn assault position short of it. Once the
      support is set it goes on without stopping there. A squad already past
      it waits as before, 200 m short. One a company: the first drawn in
      force. The chart's card says so, the wait's six turns too.
    - **Built** as a line along the attack (`limitAlong`, as the FCL is):
      `orderTask.ts` `probableLineOfDeployment`, `orderDeploymentLine`;
      `company.ts` `setDeploymentLine`, `CompanyOrders.supportNotSet`;
      `drill.ts` holds the squad at it as at the FCL. `jev-sim --pld <m short
      of the objective>`.
    - **It is not where the fires lift.** A squad at it is waiting for the
      support, not for the fires: the commander is not asked there to lift
      them, as he is at a drawn FCL or assault position. First built
      otherwise, the fires were lifted with the assault 300 m out, and plan
      D lost 9 points with the line 400 m short.
    - **Measured** (docs/balance.md, *The probable line of deployment*): no
      measured difference. Plans B and D, the line 250, 300 or 400 m short of
      the objective: from −2.0 to +2.3 points against none (each ±6.9).
    - **⚠️ Ours:**
      - **Deploying into the assault formation** at the line (2-166, 2-170)
        is not modelled: squads move in the drill's own formation throughout.
        Nor is a report of crossing it.
      - **With nothing supporting the assault** — no platoon on support, no
        scouts giving a base of fire — the line holds nobody: there is no
        support to wait for. Dismounting at it does not apply on foot.
      - **Its waiting turns count as the wait's** (decision 114's limit of
        turns): the company goes in when the support is set or the limit is
        reached, as with no line drawn. So **a line drawn far out is crossed
        with the support not set more often**: the six turns start when the
        first squad reaches it, the support still moving up. Counted by the
        review, 30 battles a cell, the wait ending on the limit: plan B 2
        with none, 5 with the line 400 m short; plan D 1 and 5.
      - **A battle saved before this with the line drawn**, which nothing
        obeyed then, obeys it when resumed.

    **Step 4, the attack-by-fire position** (built 2026-12-24). Doctrine: "the
    general position from which a unit performs the tactical task of attack
    by fire"; it "does not indicate the specific site", and "rarely applies
    to units larger than a company" (FM 3-90 (2023) para A-46). The task
    uses "direct fires, supported by indirect fires, to engage an enemy
    force without closing with the enemy"; "An attack by fire is not done in
    conjunction with a maneuvering force", and "the chief difference" from
    support by fire "is that one unit conducts the support by fire task to
    support another unit, so the second unit can maneuver" (paras B-3, B-4).
    - **What it does:** a platoon given the **attack-by-fire task** ("תקיפה
      באש", a task of its own beside assault, support and reserve) goes into
      its drawn position, each squad to the spot inside that sees the enemy
      best, by its axis of advance if it has one, and fires from it **to the
      end of the battle**. It never assaults, whoever comes near, never
      moves up onto the objective, and its breach squad lays no charge: a
      house in reach is another platoon's to breach, and nobody waits for
      this one's. **It is not the assault's support**: the
      company does not wait for it to be set, and does not commit it when
      the assault is spent.
    - **Each wants the other:** the position is for a platoon given the
      task, and the task for a platoon whose position is drawn — "the
      general area from which" it is delivered. Either alone refuses the
      order. One a platoon: the first drawn in force. The commander is
      offered the task only for a platoon whose position the order draws, so
      every other battle is asked as before.
    - **Built** in `order.ts` (`OrderTask` "attackByFire", the two
      refusals), `orderTask.ts` `attackByFirePositions`, `company.ts`
      `setAttackByFire`, `askedCompany.ts` (the option), `drill.ts` (the
      position, no assault, no breach: `breachMoves` and `waitsForBreach`).
      `jev-sim --abf <platoon>[:<m short>[:<m left>]]`.
    - **Its squads fire to 300 m**, the drill's `attackFireRange`, and its
      machine guns to 800 m: the chart's card says so, from the drill's
      own figures, so a position drawn further out is known to be for the
      machine guns.
    - **Measured** (docs/balance.md, *The attack-by-fire position*): plans
      B and D, their support platoon given the task instead, its position
      120 by 80 m. 300 m short on the line of attack: −5.6 and −3.3 points
      (±6.9). 300 m short and 250 m to the left, or 400 m short: from −11
      to −15. On the line, the assault goes in without the fire it waited
      for, as doctrine has it: the measure is not for the assault's
      support. Further out it is also the rifles' reach: both positions
      stand about 390 m from the objective, and the squads open at 300 m.
      More battles run out of time (plan D near: 26 of 400, against 3): a
      spent assault has no one to commit.
    - **⚠️ Ours:**
      - **After the objective is taken** it stays where it is: doctrine says
        nothing of it. A base of fire moves up (step 14b); this does not.
      - **It keeps its fire off the company's own assault** (100 m), as a
        base of fire shifts to the far flank: B-3 has it on its own, but
        the company's other platoons still close on the objective.
      - **The effect the commander must state** ("such as neutralize, fix,
        or disrupt", B-3) is not modelled: it fires as a base of fire does.
      - **In the battle** the commander may still move it to another task
        when it is hit, as any platoon; not back to this one. If it is the
        last platoon that can fight, it is not asked (`go.platoon` is asked
        only with more than one), and it assaults by default, as a support
        platoon does.
    - **An older save** with this position drawn is now
      refused (a recording still reads: its order is read for shape, not
      checked), as with the measures before it: until now the position was
      drawn only, whatever the platoon's task, and now an order with it but
      without the task is refused (`attackByFireNotTasked`), so the save
      ends as one that does not replay.
    - **Known, not fixed here:** a support or reserve platoon's breach
      squad still goes to a house in reach and lays its charge, and there
      goes on to assault. That predates this measure, and changing it
      changes every battle with houses: a decision of its own.
    **Step 4, the target reference point** (built 2026-12-24). Doctrine: "a
    predetermined point of reference … used to initiate, distribute, and
    control fires"; "Once approved by the echelon fire support officer, TRPs
    can be designated as indirect fire targets" (FM 3-90 (2023) para A-84);
    "Once designated, TRPs may also constitute indirect fire targets" (ATP
    3-21.10 (2026) para 3-59).
    - **What it does:** each drawn point is **registered before the battle
      for every tube the side has**, beside the plan's own points (the
      objective and 90 m to either side, `attackerPlan`). A mission within
      100 m of it (`ADJUSTMENT_RADIUS_M`) fires for effect at once, with no
      adjusting: the same rule as any registered target (decisions 32, 38).
    - **How many:** a tube holds 6 registered targets
      (`MAX_REGISTERED_TARGETS_PER_WEAPON`) and the plan takes 3, so the
      first **3** drawn are registered (`TRPS_A_COMPANY`, tied to both by a
      test); any more are drawn only, and the card says why (refused since
      2026-12-25: `tooManyTargetReferencePoints`).
    - **Built** in `order.ts` (in force as a point; the count),
      `orderTask.ts` `orderTargetReferencePoints`, registered in
      `orderedAttacker.ts` (the browser) and `scenarioBattle.ts` (the
      harness). `jev-sim --trp <m past the objective>:<m left>[,…]`.
    - **Measured** (docs/balance.md, *The target reference point*): plans
      A and D, one TRP 200 m past the objective on the reinforcement's
      way, or that and one 150 m to either flank: no difference (A 72.5%
      → 72.3% and 72.0%; D 47.0% → 47.5% and 47.5%; ±6.9). A trace says
      why: of 688 calls for fire in 40 battles of plan D, 636 fall within
      100 m of the plan's own points, which already cover the flank TRPs;
      9 fall near the one in depth. In this battle the plan already
      registers where the company calls fire: a TRP counts where it does
      not.
    - **⚠️ Ours:**
      - **Every drawn TRP is taken as approved as an indirect fire
        target**: A-84 says TRPs "can be" designated so, and one that is not
        "is designated using numeric marking only" (a direct-fire TRP, as
        TRP 032). The two are not told apart here; the numbering could
        later be the way.
      - **Every tube** registers each one, as the plan's points are, the
        battalion's guns too where the side has them (`telAzekaAssault2`):
        the order says nothing of which weapon, and doctrine leaves the
        approval to the fire support officer.
      - **Direct fire is not shaped by it:** A-84's TRPs also "define unit
        or individual sectors of fire", which the sector of fire does here
        (step 2). The TRP does not.
      - **Numbering** ("two letters and four numbers" for an indirect fire
        target) is not asked for: the name is the player's.
      - **The defender's TRPs** (A-84: "usually within an engagement
        area") wait for the defence's order (decision 128).
    - **An older save** with a TRP drawn is refused: then it was drawn only,
      so its battle has nothing registered there, and resuming it under the
      order that now registers it would play a battle other than the one
      the chart shows (`OrderedAttacker`, on restore; `doesNotReplay`). A
      recording still replays, from its own journal.

    **Step 4, the trigger line** (✅ the author, 2026-12-24: "lift fires on
    crossing"; built 2026-12-24). Doctrine: "a phase line used to initiate
    and mass fires into an engagement area or an objective at a
    predetermined range for all or like weapon systems … Commanders can
    designate one trigger line for all weapon systems or separate trigger
    lines for each weapon or type of weapon system" (FM 3-90 (2023) para
    A-85); for the attack, "As the maneuver unit closes the distance en
    route to the objective, the fires cease or shift. This triggers the
    engagement of the targets by the delivery system with the next largest
    RED … between the RED trigger lines" (ATP 3-21.10 (2026) para D-76).
    - **What it does:** once a fighting squad of an assaulting platoon is
      past the line, in the attack's direction as a phase line is crossed,
      the fires it names **shift to depth**: that weapon fires only on a
      mark more than 300 m from the company's squads (`LIFTED_CLEAR_M`, the
      distance the fires already shift to once lifted), nor on the
      priority target while the squads are within that of where it lands.
      A line naming no weapon lifts them all (`liftFires`), as the
      commander's lift does, the priority target with them;
      and once every tube the side has is lifted, line by line, so are the
      fires, and an assault held short for them goes in.
    - **Its choices on the card:** the weapon (the 60 mm, the 81 mm, the
      guns, or every indirect fire weapon) and the platoon whose crossing
      counts (or any assaulting one). Any number a company: D-76's
      echelon is one line a weapon.
    - **Told:** the crossing to the log, the ordered side's own ("מחלקה X
      חצתה את …: אש המרגמה 81 מוסטת לעומק"); the commander's fire question
      says which tubes are lifted, and only once one is, so a battle with no
      line is asked as before (parity, 8 of 8).
    - **Built** in `order.ts` (in force as a line; its weapon and platoon
      checked), `orderTask.ts` `orderTriggerLines`, `company.ts`
      `crossTriggerLines` (crossed at the start of the targeting phase;
      what was crossed and lifted is kept in a save), the fire question in
      `askedCompany.ts`, the card in `ChartTab.tsx`. `jev-sim --tl <m short
      of the objective>[:<weapon>][,…]`.
    - **Measured** (docs/balance.md, *The trigger line*): the far lines
      cost plainly: plan A 71.8% → 52.3% with a line 250 m short (600
      battles a cell, ±5.6), 72.5% → 56.3% with D-76's echelon (the 81s at
      400 m, the 60s at 200 m; 400, ±6.9). A line 100 m short (−6.3) and
      plan D at 250 m (−5.8) are at the edge of the noise; plan B, and the
      81s alone at 400 m on D, inside it. What it takes away is the fire
      on the objective while the assault closes (BLUE's missions 20.6 →
      14.5 a battle at 250 m, RED's men it hits 1.42 → 0.94). What it
      spares is nothing here: BLUE's own fire hits 0.01 of its men a
      battle with a line or without, since the call's own rules already
      keep it off the company's squads (`tools/tl-trace.ts`).
    - **⚠️ Ours:**
      - **"Shift" is to 300 m clear of the squads, for every weapon**: D-76
        ties each line to its weapon's risk-estimate distance, and the
        engine has one distance for fires shifted (decision 95's lift for
        the guns aside). Where to draw each weapon's line is the player's.
      - **Who crosses**: any unit of an assaulting platoon, or of the
        platoon the line names: its squads, machine-gun teams and fire
        teams; not a scout, nor one gone, running or given up. A-85's
        "certain number or certain types" is not asked for: the first
        unit trips it.
      - **A mission already called** goes on landing its rounds after the
        line is crossed, as after the commander's lift: the line stops the
        next call, not the one in the air.
      - **The priority target**: a line naming one weapon keeps that tube
        off it only while the squads are within 300 m of where it lands; a
        line naming none lifts the fires, and the priority target is not
        fired again, in depth or not, as after the commander's lift.
      - **A line naming a weapon the side was not given** would lift
        nothing: the order is refused (`noSuchWeapon`, as a platoon it
        lacks is), and the card offers only the side's own
        (`triggerWeaponsOf`: its allotment, or the 81 mm alone with none).
        `jev-sim` checks its orders the same way and refuses such a line;
        an order checked without the side's weapons (the harness called
        directly) is played with it not read (`crossTriggerLines`).
      - **The engine's own scripted fire** (`callAttackerFire`, the
        computer with no order) does not read it: an order's battle is
        always commanded by the asked commander, which does.
      - **The defender's trigger line**, A-85's first use (open fire as the
        enemy crosses it), waits for the defence's order (decision 128),
        with the engagement area it fires into. Its Hebrew name, "קו פתיחה
        באש", is that use's; the card says what it does in the attack.
      - **A save from the first hours of the line** (8f01b02) whose line
        names a weapon the side lacks is refused (`doesNotReplay`): its
        order no longer plays: the restore checks every save's order against
        the side's weapons in the game. Only the form of such a save (its
        problem list, the card's choices), whose places predate the side's
        weapons, goes without them; the battle does not.
      - **An older save** with a trigger line drawn resumes: then it was
        drawn only, so nothing was crossed, and the line is read from the
        next targeting phase on, crossed at once if the assault is already
        past it. Nothing played before is changed, unlike a TRP's
        registration before the first turn.

    **Step 4, the fire support coordination measures** (✅ the author,
    decision 128: "restrictive ones (no-fire area, restrictive fire area
    and line) refuse a call into or across them; permissive ones
    (coordinated fire line, free-fire area, FSCL, kill box) free the
    order's fire to take any mark beyond or inside them, not only sure
    planned ones"; built 2026-12-24). Doctrine, FM 3-09 (2024) appendix B:
    a *no-fire area* is one "into which fires or their effects are
    prohibited", with two exceptions, the second "When an enemy force
    within the NFA engages a friendly force and the engaged commander
    determines there is a requirement for immediate protection and
    responds with the minimal force needed to defend the force" (B-33); a
    *restrictive fire area*, one into which "fires that exceed those
    restrictions will not be delivered without coordination with the
    establishing headquarters" (B-36); a *restrictive fire line*
    "prohibits fires or their effects from crossing" (B-39); beyond a
    *coordinated fire line* fire support "may fire at any time within the
    boundaries of the establishing headquarters without additional
    coordination" (B-2); the FSCL is for "the expeditious attack of surface
    targets of opportunity beyond the coordinating measure" (B-5); a
    *free-fire area* is one "into which any weapon system may fire without
    additional coordination" (B-13); a *kill box* "a three-dimensional
    permissive fire support coordination measure" (FM 1-02.1).
    - **What each does**, in the commander's fire question
      (`askAttackerFire`): a mark in a no-fire area is not offered unless
      it fired on the company's squads last turn (B-33's exception), and is
      then offered marked "in your no-fire area: fire on it only to defend
      your squads"; a mark in a restrictive fire area, or beyond a
      restrictive fire line, is not offered at all; nor is the priority
      target where it would land in any of the three, nor smoke (it is
      laid on a mark offered). A mark beyond a coordinated fire line or an
      FSCL, or inside a free-fire area or a kill box, is marked "cleared
      for fire by your …", and the order's fire (`fireAnswer`) takes it
      planned or not, sure or not: after the priority target and the sure
      planned marks under the doctrine policy, beside the sure marks under
      the others. Under the doctrine policy a cleared mark within the lift
      distance of the company's squads is still left alone; the others
      never checked that distance for a sure mark and do not for a cleared
      one.
    - **A line's "beyond"** is past it in the attack's direction, as a
      phase line is crossed (`phaseLineAlong`, `pastLimit`): from the
      company's side, where its fires would cross it.
    - **Told:** the fire question says what the measures do, once, only
      where the order draws one, so a battle with none is asked exactly as
      before (parity, 8 of 8); the card says what each type does
      (`FSCM_MEANING_HE`).
    - **Built** in `order.ts` (in force, any number; a line type drawn as
      a line and an area type as an area, or refused), `orderTask.ts`
      `orderFscms`, `company.ts` `setFscms`, `fireRefusedAt`,
      `fireClearedAt` (read from the order, so nothing of them is in a
      save), the fire question in `askedCompany.ts`, `fireAnswer` in
      `ruleCommander.ts`, the card in `ChartTab.tsx`. `jev-sim --fscm
      <type>:<m short of the objective>[:<half side>][,…]`.
    - **Measured** (docs/balance.md, *The fire support coordination
      measures*): a **coordinated fire line 300 m short pays**: plan D
      46.3% → 60.0% (600 battles a cell, ±5.6), plan A 71.8% → 77.7% (at
      the edge of the noise); the attacker loses about 0.8 to 1.0 man a
      battle fewer. It frees the doctrine policy's fire on marks seen
      once or not sure (BLUE's missions under D 17.2 → 22.4 a battle),
      which pins more than it kills (RED's men hit 1.01 → 1.26). Drawn
      150 m short, or a free-fire area on the objective, A's gain is
      inside the noise. **The restrictive ones cost as drawn**: a no-fire
      area on the objective takes A from 72.5% to 49.8%, a restrictive
      fire line 100 m short to 22.0% (400 a cell, ±6.9): they take the
      fire off the enemy, which is what they are for, and in this battle
      nothing of one's own stands where they would protect it.
    - **⚠️ Ours:**
      - **A restrictive fire area restricts every indirect fire**: B-36's
        restrictions are the establishing headquarters', and the order
        has no way to name them yet (B-38's "a particular type of
        ammunition"); with none named, nothing is delivered into it.
      - **The no-fire area's exception** is read as the mark having fired
        on the company's squads last turn, the same "FIRING ON YOUR
        SQUADS" the question already marks; B-33's first exception (the
        establishing headquarters approves, mission by mission) has no
        one above the company to ask.
      - **Who establishes it**: doctrine gives the CFL to a brigade (a
        battalion with approval, B-2), the FFA to a division or higher
        (B-13), the FSCL to the joint force (B-5); the company draws them
        as its higher headquarters' measures, given to it in the order.
        The kill box's airspace, the FSCL's air side and the CFL's
        airspace caveat have nothing to act on: the battle has no
        aircraft.
      - **Permissive means the order's own fire** (decision 128's words):
        a person's or Jev's answer is theirs, told what is cleared; the
        rule commander's sure-marks and doctrine policies now take a
        cleared mark that is not sure. A permissive measure never opens a
        restrictive one: a mark both cleared and refused is not offered.
        The no-fire area's exception goes through, though: a mark in one
        that fires on the squads, inside a free-fire area or a kill box
        too, is offered with both marks, and the order's fire takes it
        even not sure, as defence of the squads.
      - **The engine's own scripted fire** (`callAttackerFire`, the
        computer with no order) does not read them, as with the trigger
        line: an order's battle is always the asked commander's.
      - **The defender's FSCMs** wait for the defence's order.
      - **An older save** with an FSCM drawn resumes with it read from the
        next question on; nothing played before is changed.

    **Step 4, the defence's order: carried out, headless first** (✅ the
    author, 2026-12-24, one ruling card: a drawn battle position "starts in
    it, dug in"; an engagement area "fires in it, open fire there" — its
    registered mortar targets go in the area and the squads hold fire
    until the enemy is in it, or crosses a trigger line, then fire
    together; it is played first on the Tel Azeka attacks, "roles
    swapped": the player writes the defending company's order and the
    computer attacks; built 2026-12-24). Decision 128 deferred it until
    the attack's parity held, which it does (8 of 8). Doctrine: a *battle
    position* is "a defensive location oriented on a likely enemy avenue
    of approach" (FM 1-02.2 para 5-17), whose "orientation" it prescribes
    (ATP 3-21.10 (2026) para 3-17); an *engagement area* is "where the
    commander intends to trap and destroy an enemy force using massed
    fires", integrating "the obstacle plan, the indirect fire plan, and
    the direct fire plan" (ATP 4-90 para 2-89); a *trigger line* is "a
    phase line located on identifiable terrain used to initiate and mass
    fires into an engagement area at a predetermined range" (ATP 3-21.10
    para 3-60). Of para 3-61's seven steps of engagement area development,
    the battle carries out the fourth ("position subordinate forces and
    weapons systems") and the sixth ("plan and integrate fires"); the
    obstacles are the scenario's.
    - **The order** (`order.ts` `DefenceOrder`; `AnyOrder` for the readers
      of either): mission `defend` with its purpose, and paragraph 3's
      intent and drawn measures, nothing of the attack's (a file with
      them is refused). In force: a battle position a platoon, the
      company's engagement area, its trigger line, up to three target
      reference points and a sector of fire a platoon (below); a second of
      each, a fourth point, a trigger line for one weapon or platoon, and
      every attack measure drawn on it are refused (decision 128, since the
      temporary rule went, 2026-12-25; `measureRefusals` with the task
      `defend`); in an attack order the defence's two are refused too
      (`notCarriedOut`). Also refused: a measure with no drawing that the defence does
      not carry out (an objective, a checkpoint, a limit of advance by
      distance, engagement criteria; decision 128), an undrawn form of one
      it does (a point the engine would place, a sector by halves:
      `formNotYet`), a battle position or sector for a platoon the side
      lacks, and — headless only, see the brief below — a battle position
      with no ground 300 m clear of the enemy (`battlePositionForward`).
    - **✅ Target reference points and sectors of fire in the defence (the
      author, 2026-12-25: "Build TRP + sector first", before the drawn-only
      rule goes).** "The company and subordinate units may designate TRPs
      to define unit or individual sectors of fire and observation, usually
      within the EA" (ATP 3-21.10 (2026) paras 3-58–3-59); "Emplace or
      select target reference points to control fires, and for use of
      indirect fires" (ATP 3-09.23 para 7-104). As in the attack (decision
      134, step 4), a point drawn is registered for every tube before the
      battle and called on as a planned target (`withTargetReferencePoints`):
      after the plan's final protective fire and priority target, ahead of
      its own others, the plan's five kept ("not more than three to five
      targets", ATP 3-21.10 note at D-20), so three points
      (`TRPS_IN_DEFENCE`). A sector drawn is its platoon's primary sector,
      read by the drill as the attack's drawn sector is (`sectorOf`): an
      enemy in it in reach is fired on first, and the rest is its
      secondary ("Rifle platoons orient on their respective sectors of
      fire", ATP 3-21.10 para 3-37). Both are carried by a saved battle
      (`ComputerSnapshot.targets`, `.sectors`) and planned alike by the
      browser's defender and the harness (`withTargetReferencePoints`,
      `setDefence`). The final protective fire and the priority target are
      the plan's own, whatever it found: where it found fewer than two (a
      small engagement area), a point is still a planned target, fired on
      only with our own men 100 m clear of it, never one of those two
      (`planRoles`, kept in a save as `roles`). Measured (docs/balance.md,
      2026-12-25; 400 battles a cell) on the reverse slope's cells: three
      points 37.5% (37% without), 44% with the engagement area (47%
      without), a sector over it 45%: none past the noise.
    - **A battle position** (`deployBattlePositions`, in planning before
      anything else): a force whose prepared post is inside its platoon's
      outline keeps it — the platoon occupies the positions it prepared —
      and the rest are moved in with `Game.deployInPosition` (a new
      planning action, journaled and replayed), keeping the cover the
      scenario prepared them with, their parapets toward the engagement
      area, else toward where the enemy comes from. Machine guns first,
      then the squads, each on a spot that sees nearly as much of the
      engagement area within its weapon's reach as the best spot does,
      the nearest its own post among those; then the reserves and the
      command group, on the spots furthest back along the line of the
      attack. The alternate positions (decision 120) and the fire plan are
      made from where they are set, and so is the attacker's tasking: it
      is briefed on the defence as it stands at the start.
    - **An engagement area**: the defender's registered targets
      (`planDefenderFires`) are all inside it, dead ground first and the
      nearest the positions first, so the final protective fire is the
      nearest; none in depth. With it or a trigger line, every force of
      the side holds its fire to the drill's 200 m, its machine guns too,
      until an enemy it has seen this turn or last is inside the area or
      across the line; then every platoon's fire is open, each force to
      its weapon's reach (`openOnEngagement`, the movement phase and the
      fire phase), and it stays open. The line's far side is the enemy's,
      read from where the platoons are set.
    - **Built** in `order.ts`, `orderTask.ts` `defenceMeasures`,
      `computerSide.ts` (`deployBattlePositions`, `planDefenderFires`'s
      area, `ComputerDefender` taking the measures and saving its area and
      line), `drill.ts` (`DrillTask.engagementArea`, `openFireLine`,
      `fireOpened`), the harness (`ScenarioBattleOptions.defenceOrder`;
      `scenario-sim --browser-attack --defend <file>`).
    - **In the browser** (`?vs=defence`, *פקודת מבצע להגנה (מול המחשב)* on
      the two Tel Azeka attacks): the planning screen's two tabs, the intent
      in words (`DefenceForm`, `defenceForm.ts`) and the measures on the
      battle chart, each card saying what the defence does with it
      (`DEFENCE_MEANING_HE`), the chart offering only the tools the defence
      carries out (`carriesOut`), and any measure it would refuse marked
      "נדחה" with the reason (`chartRefusals`'s task). The order check reads the enemy at
      the start for a battle position too far forward. Given, the player's
      company is set and planned by it (`ComputerDefender` with the
      measures), and only then is the computer's attacker built, briefed and
      planned on the defence as it stands; both are played out a turn a
      click or auto-played, as in OPORD mode, and the opening of the fire is
      told to the defence's side (`FIRE_OPENED_HE`). Saved and resumed (the
      session's `opordDefence`: the form and the company's snapshot, beside
      the attacker's; `defenceResume.test.ts`). Kept as a draft while it is written, as the
      attack's is (`storeDefenceDraft`, under its own key), and carried in
      the recording to the debrief, whose *הפקודה* panel words it by its
      task — "הפלוגה מגינה על המשלט", the intent, the chart — and whose map
      draws its chart (2026-12-25).
    - **Measured** (docs/balance.md, *The defence's order*; the browser's
      attacker on Tel Azeka's company attack, 400 battles a cell, ±6.9):
      the defender won 42.5% with no order. Planned on the brief's
      direction (below), a battle position round its own posts 48% (only
      the command group, outside the outline, moves; inside the noise of
      none); on the reverse slope behind the shoulder 37%, and with an
      engagement area on the forward slope below it **47%**. An engagement
      area alone on that slope 33.5%, with the battle position round its
      posts 35.5%, a trigger line alone 36.5% (inside the noise): the hold
      costs where the positions look straight down the slope, since the
      machine guns no longer reach out to 800 m at the attacker's scouts.
      Planned on the attacker's true start line, as first built, the
      reverse slope with its area won 55.5% and alone 42%: a position
      behind the crest pays most for being faced a little wrong (5° and
      further off). The order's choices move the battle both ways, which
      is what they are for.
    - **⚠️ Ours:**
      - **Where inside the outline**: the 80, 40 and 15 m apart, the
        nearly-best at four fifths of the best, the 40 m sample of the
        ground watched and, with no engagement area, a fan of 100–400 m
        30° either side toward the enemy. Doctrine gives no spacing, only
        mutual support by "weapon ranges and terrain" (ATP 3-21.8 (2024)
        para 3-90). Measured: taking the single best-seeing spot set the
        forces on the most exposed ground (a battle position round the
        posts 26%, the reverse slope 24%); spreading them 100 m apart was
        worse still (15.5%).
      - **300 m clear of the enemy** (`DEPLOY_CLEAR_OF_ENEMY_M`): a
        position is prepared behind one's own lines; doctrine gives no
        figure.
      - **The hold at 200 m** is the drill's own, kept as self-defence, so
        an enemy coming another way is not let into the position
        unopposed; a force that fires inside it opens its platoon's fire,
        as the drill's massed opening does.
      - **Not read yet**: engagement criteria and priorities (refused, as
        before), a trigger line for one weapon, the defence's FSCMs, the
        reserve's task (the scenario's reserves stay its reserves).
    - **✅ What the defender's brief gives (the author, 2026-12-25):
      "Direction only"** — the likely avenue of approach, never where the
      enemy stands. "Identify likely enemy avenues of approach" is the first
      step of building an engagement area (ATP 3-21.10 para 3-61). A
      scenario's spec names the edge the attackers come from (`approach`;
      both Tel Azeka attacks: `south`), and the defence's order is planned
      and carried out toward the middle of that edge (`briefedApproach`):
      the chart's arrows, where its parapets face, its fan of watched
      ground, its rear and its fires. In the browser the order's check
      reads no enemy, so no outline drawn and checked tells the player
      where the enemy is; a battle position with no ground 300 m clear of
      the enemy is found out once, when the order is given, and told: its
      platoon stays in its posts (`battlePositionsWithoutRoom`). That, and
      where the forces of an outline partly too far forward land (only on
      ground 300 m clear), is what the order tells of the enemy, once it is
      given and the battle about to show it anyway. The
      headless order (`scenario-sim --defend`) is still refused for it
      (`battlePositionForward`): no player there to keep from the truth.
      ⚠️ Ours: the edge's middle, for want of a drawn avenue; the
      computer's own defence, under no order, still takes the attacker's
      start line, as the harness always has.
135. ⚠️ **A hold a force already has is not given again** (ours,
    2026-12-25; balance.md, *A bound missed for the order cycle*). Squads
    in contact take turns, half bounding while half overwatch, and
    platoons bounding by platoon take turns the same way; a squad far from
    its headquarters takes a new order only every second or third turn
    (the פו"ש interval). The drill told a holding squad to hold again every
    turn, and the order spent its cycle: where its chances fell on its
    holding turns it was told to hold every time and refused every bound,
    and never set off — a whole platoon sat on its start line for a
    battle. Now a hold it already has (no destination, no target, no hold
    of fire, no withdrawal) is not given again, and its chance is left for
    its next bound; squads on one cycle still take turns (a first fix,
    bounding at the next chance whatever the turn, had two such squads
    bound together with nobody in overwatch). ATP 3-21.10 (2026) para
    2-20: "The unit moves by bounds. One element is always halted in
    position to overwatch another element while it moves." Doctrine says
    nothing of an order that cannot reach the element due to bound; how
    the drill spends its orders is ours. The same check governs three
    more of the drill's holds: waiting for H-hour, close enough to
    assault, and by a house being cleared (the same day, the review's
    follow-up), and the breach squad's: holding while its charge is laid
    or set, and holding when its charge is refused under fire. Still
    re-sent every turn: a squad that has fallen back, which never acts
    again. Break Contact's holds have a check of their own, which still
    counts a change of gait alone (once, after a team's bound at a run).
136. ✅ **Every battle opens with a briefing: higher's order, in the five
    paragraphs** (the author, 2026-12-26: "Each mission should start with
    a briefing. The player has no way of describing his forces and the
    enemy. I don't think the format is according to doctrine"; two cards
    the same day, both the recommended: the briefing *and* the player's
    order in five paragraphs; the enemy as an intelligence estimate, not
    its order of battle). Before a side plans — behind the handoff in
    hotseat, in every mode — it reads its higher headquarters' order to
    it, in the company OPORD's format (ATP 3-21.10 (2026), Fig B-6, paras
    B-122–B-128; decision 126): the task organization, then 1 Situation
    (a terrain, b enemy, c friendly forces, d attachments and
    detachments), 2 Mission, 3 Execution (a higher's intent, b
    coordinating instructions), 4 Sustainment, 5 Command and signal. A
    **תדריך** button in the header opens it again, in planning or in the
    battle (`src/app/briefing.ts`, `components/BriefingView.tsx`).
    - **What is generated, from the battle as built:** the task
      organization (every own force, grouped by platoon, vehicles under
      the company as attached; a resumed battle is built again from its
      seed, so the forces listed are those it began with); its fire
      support (decision 93's allotments); its own reinforcement, with its
      forces and window, and of the enemy's only the window (the picker
      already told it, decision 122); the deadline (decisions 58, 109:
      against a delay the attacker's deadline is the delay's turn); the
      defender's avenue of approach (`approach`); paragraph 4 from the
      ammunition rules (decision 127: the load, the caches and bearers a
      side may set, the breach squad's charges for the attacker, decision
      125); paragraph 5 from the command groups, the פו"ש table
      (decision 6) and succession (decision 55).
    - **What is written, per scenario and per side** (the spec's
      `briefing`, written into the listing by `tools/make-scenario.py`):
      the ground; the enemy as higher's estimate — size, kind, where, and
      its likely course of action, hedged ("ככל הנראה", "ייתכנו"), never
      read off the enemy's forces (`briefing.test.ts` changes them and
      expects the briefing unchanged); higher's mission and the forces
      beside; higher's intent, purpose and end state; the side's mission,
      task and purpose. ⚠️ The words are ours, not the author's: the
      enemy estimates follow each spec's `about`, at a level a battalion's
      intelligence would plausibly have, and some are deliberately
      uncertain or partly wrong (the raid's militia expects the attack
      from the north and has only unconfirmed word of a force in the
      east).
    - **The order's wording (the author, 2026-12-26: "in Hebrew you use
      3rd person future active", "הפלוגה תתקדם אל...ותכבוש את יעד...עד
      ש+..."):** every mission, higher's and the side's own, is written in
      the third person future ("המחלקה תגן על...", "הגדוד יתקוף..."), and
      paragraph 2 is one sentence: the task, then "עד סוף תור N", then the
      purpose (`missionStatement`). The forms' fixed mission lines too
      ("הפלוגה תתקוף ותכבוש את היעד", "הפלוגה תגן על המשלט"). A test holds
      every scenario's missions to it.
    - **The player's own order in five paragraphs:** the OPORD form gains
      4 Sustainment and 5 Command and signal, and the defence's order 1,
      4 and 5; paragraph 1 opens as the briefing gives it (Fig B-6: the
      company's paragraph 1 restates its higher's), for the player to
      restate. 4 and 5 are the player's words, not compiled, carried in
      the order (`sustainment`, `command`, already in its type) and
      printed in the debrief. A form saved before them opens as it was.
    - The picker's one-line brief stays: it is read before a side is
      taken, as the card on the box.

137. ✅ **Underground and trenches, as designed** (the author, 2026-12-31:
    "Design first", then, on the sixteen questions of
    [docs/underground-design.md](docs/underground-design.md), "All as
    recommended"). Decision 96's "under ground" fought soldier by soldier,
    ruled choice by choice; the figures inside the choices stay ⚠️ ours
    until measured. The design's *Order of work* goes step by step; built
    so far (each step's measurements are in the design doc): tunnels as
    data, drawn in the spec and laid on a grid by `generateTunnelPlan`
    (step 2); the passage drill (step 3); darkness, the blast along the
    passage and booby traps (step 4); the engine's coupling to the map
    (step 5a): portals known and found, men below out of the map's reach,
    the orders to clear a tunnel and to seal a portal, and a plan reaching
    the men below a turn late; and on the screen (step 5b): a scenario
    with a tunnel (`yokneamTunnel`), the portals drawn on the map, the
    buttons to clear and to seal, the defender's charges laid as traps
    at the portals and junctions, and a side shut in below beaten; and
    movement under the map (step 6): down one known portal and up
    another, unseen, through its own tunnel or one it has cleared, a
    portal found by the enemy who sees men come up it or fire from it. A
    man firing below is shown by his muzzle flash for the second after
    (TC 3-21.98, B-720), found missing by the 5b review; and the
    tunnel's own tab (step 7), which zooms and pans and shows the
    attacker nothing of the tunnel's extent he has not found; and the
    bunker above ground (step 8a): one room, gone into by its exit, its
    men firing at nothing out of the exit's face; and the buried bunker
    (step 8b): its men below at the portal fire out and are fired at, in
    full cover and out of HE's reach, and the assault goes down the portal,
    a grenade through the aperture first; and the basement (step 8c): a
    storey under the ground floor of a house a tunnel comes up in, cleared
    by the house drill last, which a defender may hold, and withdraw down
    the portal from, and whose portal the side that clears the house
    finds; and trenches (step 9): an open trench drawn on both sides'
    maps and a covered one a tunnel (the author, 2027-01-01: "covered
    trenches should be treated like tunnels. Open trenches should be
    visable"; ⚠️ ours, a covered trench's passages walked single file and
    a portal at each free end), full
    cover from every side to the men in them, and the map until a force assaults into one, then its own
    grid, fought by Enter a Trench to the foothold and on by the room drill
    run by run (⚠️ ours past the foothold: the drill names "the platoon
    actions to clear a trench line" and does not give them). Two points of ours (⚠️) in step 4 are
    for the author to overrule: a defender with no kit of his own carries a
    white light, the light of his tunnel (an inference: technical
    intelligence is to find out the "Threat use of power and lighting
    systems", ATP 3-21.51, para 6-53); and a grenade is thrown below only
    where it goes off beyond its wounding reach of the thrower's own team.
    In short:
    - **The first tunnels** are a dug tactical tunnel with chambers (ATP
      3-21.51's category 1), drawn by hand in the scenario spec; the seed
      fills in the details later.
    - **Knowing and finding.** A side knows its own portals, plus any the
      scenario marks as known from intelligence. A portal is found by the
      concealed charge's rule, or by the enemy coming out of it or firing
      from it.
    - **Moving below.** A force moves under the map between portals,
      unseen, only through portals and passages its side knows.
    - **Going in.** An assault, or an order to clear a tunnel whose
      occupants are unknown. Short of clearing: a "seal" order.
    - **Fighting below.** Sight in the dark by each man's equipment. No
      fragmentation grenades unless planned; a blast runs along the passage
      and finds both sides. A changed plan reaches the men below a turn
      late. Booby traps at portals and junctions from the defender's
      charges. Air, fire and collapse not modelled for now.
    - **Bunkers** are both: a one-room building above ground (Knock Out a
      Bunker), a chamber at a portal below. **Trenches** are cover on the
      map until a force assaults into one, then a grid of their own (Enter
      a Trench). **Basements** only where a tunnel joins a house.
    - **The screen:** a tunnel has a tab of its own with the map's zoom and
      pan; a basement is a storey on its house's tab.
    - **Two follow-up rulings** (the author, 2026-12-31, choosing between
      options we put to him in building step 8; the words are the options
      he chose): a **basement** is a real storey of the house,
      under its ground floor, cleared by the house drill with its stairs,
      not the tunnel's first room; and a **buried bunker** fires out: its
      men below fire onto the map through loopholes round the portal, from
      full cover and out of HE's reach, with a blind spot as on the surface
      bunker, firing shows the portal, and the assault throws a grenade in
      through the aperture before going in, as Knock Out a Bunker does,
      though grenades are otherwise not used below unless planned.
    - **A third follow-up ruling** (the author, 2027-01-01, on the trench's
      first-minute losses: "Suppress the corners"): the fire on the map
      holds down the defenders in the trench's pieces beside the foothold,
      as the base of fire "continues to suppress adjacent enemy positions"
      (Enter a Trench, step 5e, ATP 3-21.71 (2024), app. C). A defending
      force under suppression on the map has each of its men there fire at
      its suppressed or pinned aim (the map's ×0.75 and ×0.5), until the
      attack goes into his piece, where the fire has shifted "as the
      assault squad advances" (step 5f). ⚠️ Ours: which pieces, and its aim
      alone. Measured in the design doc, step 9: against 8 dug in, a squad
      and a machine gun firing from the flank cut the attack's first-minute
      losses from 1.63 to 1.22 men (1.33 to 1.05 on another 100 seeds).

Still modelled by reasonable assumption (flag if you want them changed):

- **Small-arms band edges** (`299-100`, `400-300`) encoded as ≤100 / ≤299 / ≤400.
- **Target-movement modifiers** (`+30%` / `-20%` from the movement table) kept
  **additive**. This is the other half of decision 7 rather than a separate
  assumption: what the author confirmed on 2026-08-16 is that the partitive מ־
  is doing real work, and the movement table is phrased *without* it
  (`+30% סיכויי פגיעה`, bare). So cover is proportional and these are additive,
  and they stay in range read that way (30% → 60% against a walking target).
- **Artillery "2d10 per axis"** read as a **d100 percentile** per axis (matching
  the ≤15% / 16–30% / 31%+ thresholds).
- **"hit% × fit soldiers"** modelled as each fit soldier rolling the hit chance
  independently (binomial), then 1d4 per hit.

## Design principles (apply to everything below)

- **Today's control is temporary** (the author, 2026-10-20: "the current
  way of control is temporary. In the product itself, control will be
  done via OPORD, battle plan drawn on a map and intermediate written
  orders during play"). The product commands by:
  - **the OPORD**, the operation order;
  - **a battle plan drawn on the map**: axes, objectives, control
    measures, the fire plan;
  - **written orders during play**, between the plan and its execution.

  Clicking a force and moving it is a development shell, as the browser
  build is. So build rules, drills and plans as data the engine carries
  out (standing orders, `CompanyOrders`, the plans inside a building), not
  as handlers on a button. A feature that works only by clicking a piece
  is in the wrong layer. Backlog 13 is that mode, and the UX/UI pass goes
  with it.

- **Scalable & modular.** Every feature ships as a module that can be **toggled
  on/off** per game. A match is configured by a feature set, not a fixed
  ruleset, so a quick squad firefight and a full brigade exercise run on the
  same engine.
- **Selectable level of control — the player operates "one level down".** The
  player picks the echelon they command and directly manoeuvres the echelon
  **one level below** it:
  | Player commands | Directly moves | (Lower levels abstracted) |
  |---|---|---|
  | Squad leader | individual soldiers | — |
  | Platoon leader | squads | soldiers within each squad |
  | Company commander | platoons | squads/soldiers |
  | Battalion commander | companies | … |
  | Brigade commander | battalions | … |

  The current playable slice is the **platoon-leader** view (the pieces are
  squads). Selecting other levels is the *echelon-scaling* iteration.
- **The player controls their own command group (חפ"ק).** Each side has a
  movable command-group icon. Its position is the reference point for the C2
  (פו"ש) order-frequency table: the farther a subordinate is from the command
  group, the less often it can receive new orders. It can be targeted and take
  casualties, and it can engage in combat — but only with its small personnel
  (e.g. 3 shooters → 3 attack rolls), not a full squad's strength.
- **UI uses NATO symbology (APP-6 / MIL-STD-2525)** for all units and control
  measures on the map.
- **Deterministic core preserved.** New systems draw from the single seeded RNG
  so replays, networked play, and recordings stay reproducible. An AI player
  (backlog 15) is not an exception to this: it chooses *decisions*, in the same
  places a human chooses them, and every outcome is still rolled by the engine.
- **The battle teaches the lessons leaders should learn** (author,
  2026-09-28). The outcomes a force ratio and a preparation give should come
  out of the rules the way doctrine and history say, so a player learns them
  by playing:
  - **A prepared position is what gives the defender its superiority**, and
    what makes an attack need **3:1**. Attacked below it, a prepared defender
    should hold; at 3:1 the attack should succeed more often than not, and
    only just. **The targets for small-unit attacks** (author, 2026-10-01,
    rules decision 68, from Rowland's small-unit data in validation.md, *What
    an attack at 3:1 should win*): a 3:1 attack on a prepared position wins
    **40–55%** — 70–75% with surprise or strong suppression, the 85% of
    decision 54 a ceiling — and a 2:1 attack **20–35%**. They are judged on
    **reasonable plans**, not one plan (docs/balance.md, thirty-seventh
    round), and against real-life losses as well as wins. Decision 66's
    55–70% and 30–45% were read from division-level tables, and stand for
    battles of that size.
  - **In a meeting engagement nobody has prepared anything**, so nobody has a
    defender's bonus: the larger force should win. What the ground offers —
    a building, a crest — still favours whoever reaches it first.
  - **Fortifying during the battle belongs to the higher echelons**, whose
    battles last hours. A squad-to-company fight is over before anyone digs
    (rules decision 50: 30 minutes to a prone shelter, 90 to a foxhole).
  - **The scenarios so far are test beds**, not the battles the game will
    ship; real ones come later (backlog 17).

  Measured against these in validation.md, *The design principles, measured*.

## Roadmap

### Near-term

- **Stage 2 — browser UI (hotseat).** Interactive map, NATO-symbol tokens,
  fog-of-war, turn/phase panel, driving this engine.
- **Stage 3 — networked multiplayer** (per-side fog-of-war) and
  **single-player vs AI**. Both already supported by the seed-driven design.
  The AI opponent and backlog item 13 (OPORD mode) are the same engine seam
  seen from two directions: something other than a human emitting the actions.
  The opponent itself is specified in **backlog 15** — which also covers the
  simulated subordinates under *every* player once echelons scale, and names
  what neither is allowed to touch.

  **Single-player, first cut (2026-10-05):** the picker offers *מול המחשב*
  (`?vs=computer`). The player attacks; the computer takes the side that is
  not attacking and holds it as the headless harness's defender does
  ([`computerSide.ts`](src/app/computerSide.ts)): its mortars planned on the
  dead ground in front of it before the battle and called on what it has
  seen, its squads fighting by the plain drill, holding fire to the drill's
  range, covering when idle, the reserve retaking a lost position. It reads
  only its own side's picture, as the drill always has. Its activations play
  out at once with no handoff, and what it does reaches the player's log
  through the same wording as a player's own fire (`DrillReport` in
  `drill.ts`).

  **The computer as the attacker (2026-10-07):** the picker's third choice,
  *מול המחשב (אתה המגן)* (`?vs=attacker`). The player holds the position and
  the computer comes on against it as the harness's attacker does: a
  `ScriptedCompany` ([`company.ts`](src/app/company.ts)) deciding the
  company's business — which squads scout, from where, where the rest wait, when they go — and the squad drill
  carrying it out, with the company's mortars fired by the policy the tables
  measure. It is briefed on where the defence is, not told: the position's
  centre spoilt by an observer's error (decision 51), drawn from the same
  planning stream the harness uses, so the plan is wrong in the same way a
  measured battle's is. See decision 88 for which plan it is given and why.

  **Save and resume (2026-10-05):** a battle in progress is kept in the
  browser after every change ([`session.ts`](src/app/session.ts)): its
  recording, where play stands in the turn, the live log, and the
  computer's memory — its drill, and, when it attacks, its company
  commander and what it has fired. The picker offers it as *המשך קרב שמור*, and a
  reload comes back to it; a hotseat battle resumes behind the handoff
  screen for the side to act. Resumed mid-turn, a battle goes on exactly as
  if it had never stopped — `computerSide.test.ts` pins it, and it was driven
  in the browser to the same 102 actions both ways. The save carries the
  game's state fingerprint (`stateDigest`): one that no longer replays to it
  — the rules have changed since — is refused with a reason on the picker
  and set aside, never resumed as another battle. A reload resumes only a
  battle that has been saved (`&saved=1`); a fresh pick stays fresh. One
  battle is kept; it is cleared when the battle ends. Not yet: several saves, or a save file to
  carry to another device (backlog: user-generated content).
- **Stage 4 — the app proper: mobile and desktop.** The browser build is the
  development shell. What ports for free is the part that matters: the engine
  has **no runtime dependencies**, no DOM and no node globals — `build:engine`
  emits it standalone with `"types": []` precisely so it cannot acquire any —
  so every platform runs the same rules and the same seeded rng, and a
  networked game can send decisions rather than state.

  What does **not** port is the app layer, and it is worth being honest about
  which parts:

  - **The map is SVG.** One window already carries over 200 OpenStreetMap
    footprints (`src/app/scenario.test.ts` pins that), redrawn through
    milsymbol on every state change — which is already the reason a browser
    driving script cannot click more than about eight times in one go. A phone
    wants canvas or WebGL, and that is a rewrite of `MapView`, not a port.
  - **Hotseat is the mode that ports best**, not the worst: one device passed
    between two players is a phone's natural shape, and the handoff overlay
    that hides the board already exists.
  - **Ground becomes a service.** `fetch-dtm.py` and `fetch-osm.py` are Python
    dev tools run deliberately; an app that lets a player choose their own
    ground has to fetch, cache and hold tiles at runtime, and decide what
    happens with no signal. See backlog 17.
  - **The data licences travel with it.** The OpenStreetMap and SRTM carve-out
    in [`LICENSE`](LICENSE) covers map data by source wherever it is found —
    the source tree, the runtime cache, and every exported file (generalised
    2026-09-24; it used to name files). What remains is keeping the promise it
    makes: the attribution the map already draws has to survive into the
    native UI, and has to be written into every exported file.

  **Begun 2026-12-25: a test APK** (the author: "After that I want to test
  it in an Android app"). The browser build wrapped as it is in a Capacitor
  shell (the business plan's *Connectivity* names Capacitor), `android/`,
  package `app.tactical.wargame`, Android 8 and up. `npm run android:apk`
  builds a debug APK (`android/app/build/outputs/apk/debug/app-debug.apk`);
  it needs the Android SDK (platform 37, build-tools 37) at `ANDROID_HOME`
  or in `android/local.properties`, and JDK 21. Nothing is native yet: no
  Bluetooth, no store build, no signing key. It runs wholly offline, as
  the browser build does (the app makes no network call and its maps are
  bundled; Jev is the harness's commander, in neither). In the WebView a
  recording saved by the button is not yet written anywhere a player can
  find (`<a download>` does nothing there); a battle saved in the app's own
  storage should resume, which is still to be seen on a phone. The script is for a Unix shell: on Windows, run
  `npx vite build`, `npx cap sync android`, then, in `android`,
  `gradlew.bat assembleDebug`. The package id is a debug build's: one
  for a store is the author's to choose, since Play never lets it change.
  ✅ **Pinch zoom** (the author, 2026-12-26: "lets do pinch zoom"): two
  fingers zoom and move the battle map, the debrief's and the chart's tab
  about the point between them (`pinchedView`, `usePinch.ts`); one finger
  does what it did. A pinch ends in no order, selection, mark or drawn
  point: an order's place mark is chosen as the press lifts, and what the
  first finger began is undone when the second lands. Over the whole map
  one finger still scrolls the page, and two never zoom it. Driven on an
  emulated phone; ⚠️ not yet tried on a real one.

- **Stage 5 — the Hebrew: every word a player reads** (the author,
  2026-12-26: "Add a stage where we work on the Hebrew"). Not started.
  Every string a player reads is Hebrew, written as each feature was built,
  across 66 files of `src/app` (the components, `debriefText.ts`,
  `orderText.ts`, `chartText.ts`, the log lines in `App.tsx`) and the
  scenario specs' titles, briefs and briefings (decision 136). Nobody has
  read it through as a whole, and the author has ruled on little of it.
  The stage, worked through with the author, a screen at a time:
  - **An inventory first:** every player-facing string, listed by the
    screen that shows it (the picker, planning, the briefing, the order
    forms, the battle chart, the log, the fight inside, the debrief), so
    it can be read in place and none is missed.
  - **A glossary** (`docs/glossary.he.md`, to be written): one Hebrew term
    for each thing, IDF usage where there is one (חפ"ק, פו"ש, שעת ש׳,
    שטח השמדה…), with the term each file uses today where it differs, so
    one force, measure or rule is not called three names.
  - **The wording itself:** terminology, agreement of gender and number,
    one register throughout (an order's, not a manual's), punctuation and
    numbers in right-to-left text, and the briefings' content (what each
    side's intelligence knows: handoff.md, *The briefing*).
  - **What a program can hold afterwards:** a test or lint that the
    glossary's retired terms do not come back.
  - **Before the English version** (backlog 24): that one is translated
    from settled Hebrew, and gathering the strings by screen is the first
    half of moving them into one catalogue for both languages.

- **Urban warfare — a design of its own, before any more code** (the
  author, 2026-10-12: "We will deal with urban warfare separately. We need
  to design a whole thing around it. It's a big chunk."). Backlog 23 is its
  seed; this is what it has grown into, and it is designed as a whole, not
  fixed piece by piece — the one piecemeal fix tried (seeing out of a house
  at any depth, 2026-10-06) ended the stalemate and broke the raid 89 times
  in 100, and was not kept.

  **What is known going in:**
  - **The stalemate**: a force sees out through its own walls only within
    `OWN_OBJECT_SIGHT_M` (6 m), and the scenarios stand their forces 6–7.5 m
    inside their houses, so a force in a house neither sees nor is seen
    (balance.md, *The raid, diagnosed*).
  - **The raid** (decision 87) is at **3%**, 93% out of time, since decision
    93: its old 26% came from the defender shelling the raid among its own
    houses. It waits on this design.
  - **`yokneamUrban`** went 16% → **56%** on decision 93's fire plans alone;
    decisions 75–78 (structures, criticals through windows and roofs, the
    urban test bed) were measured on the old plans and are to be re-read
    inside this design, not before it.
  - **What the engine already has**: buildings as objects with cover
    (decision 76's damage states and rubble), rounds through windows and
    roofs (77), roofs damping a shell's suppression (63 S3), directional
    cover (85), the 60 mm's "cannot penetrate most rooftops" (93).

  **What it has to settle** (backlog 23's list, and what the work since has
  added): windows and floors; where in a house a force stands, and what it
  sees and is seen from there; moving house to house — through walls,
  across streets — and clearing a house (the battle drill "enter and clear
  a room", TC 3-21.76, 2025, ch. 8); what the scripted drill and company do
  in a town (today the drill walks to the enemy's centre and stops); fire
  plans in a town (mortars and danger close among houses, direct HE on
  walls); and the scenarios' measures of success there.

  **Sources to start from**: ATP 3-06 (2022) *Urban Operations*, ATP 3-06.11
  (2024) *BCT Urban Operations*, the room-clearing drill in TC 3-21.76, and
  FM 3-06.11's weapon effects already in validation.md.

  **Ruled and designed (2026-10-15), rules decision 96**: closed terrain
  is fought soldier by soldier in a Door Kickers–style interior, planned
  by commanders and carried out by doctrine's drill, played on its own
  screen at squad and platoon level and headless at company and up.
  [docs/urban-design.md](docs/urban-design.md) has the design and the
  order of work; [docs/urban-doctrine.md](docs/urban-doctrine.md) has the
  evidence. Built since, in that order of work (decisions 98–104, 106, 117
  and 124–125): the floor-plan generator, the interior resolver, its
  coupling with the map (fire through windows, joining a fight, plans
  inside), morale and the counterattack inside the house, the fight
  cleared as doctrine has it, and the breach
  (`src/engine/interior/`, `npm run interior-sim`). The list below is what
  it set out to settle.

### Later development iterations (unordered backlog)

Each is intended to be an independent, toggleable module:

1. ✅ **Troop morale** — built 2026-09-22 as rules decision 19: traits, the
   pool of will, the live leader bonus, suppression, tests, rallies, routs,
   surrender and the side's breaking point. Every number is ours and awaits
   the balance pass. Campaign carry-over (the pool refilled only by rest)
   waits for backlog 16.
2. **Individual soldier generator** — named soldiers with attributes/roles.
3. **Echelon scaling** — platoons, companies, battalions, brigade (ties into the
   level-of-control selector and the C2 model). **Carries the artillery battery
   with it**: indirect fire is an off-map asset only because a platoon commander
   calls for fire rather than owning it. At battalion and above the battery is a
   unit on the map, with the rates of fire the data already holds and a position
   that can be counter-batteried (rules decision 8). **Mortars come on the map
   one echelon lower, at company and above** (decision 35).

   **It also carries the simulated subordinates** (backlog 15). Above company
   the levels below the player's pieces stop being a strength number and start
   having to decide how to execute what they were told; the model supplies the
   decisions and the engine resolves them, on both sides, including under the
   human. There is nothing to simulate until this item exists, and this item is
   not finished without it.

   **The artillery is balanced here** (author, 2026-09-23). Artillery is
   battalion's (decision 37), and the harness stops at company, so its
   numbers — 6 rounds for effect, 270 m to 50 m, the missions — have never
   been measured. When battalion arrives: balance the artillery, test the
   mission-planning numbers the author accepted (decision 38), and settle
   the open questions — how far an alternate position may be, whether one
   mission in hand a weapon is a rule, and why displacing to an alternate
   still hurts the defender (balance.md, *Twelfth round*).
4. **UAVs, quadcopters and binoculars: seeing further** — expand the current
   fixed-wing/drone assets into a fuller aerial-asset system, and give an
   observer optics. The author, 2026-09-23: observation posts come first, set
   in mission planning; **binoculars and UAVs at a later stage**. Both answer
   the same gap: nobody sees anybody before about 300 m (decision 12's
   detection), so fire decides a battle before small arms get a say
   (balance.md, *Tenth* and *Eleventh round*).
5. **Underground infrastructure** — tunnels, bunkers, subterranean movement & detection.
   **Designed and ruled 2026-12-31 (decision 137); built, steps 2-9 of 9 (the last, trenches, on 2026-12-31)**:
   [docs/underground-design.md](docs/underground-design.md).
6. ✅ **Map generation** — *real ground*: elevation from a public DTM and
   object footprints from OpenStreetMap, with line of sight and cover derived
   from them (rules decision 15), Naismith's climb cost in movement, the true
   reach drawn on the map, and roads drawn from OpenStreetMap.

   A battle is laid out on a window by describing it, not by editing
   TypeScript: `tools/make-scenario.py` takes a JSON spec — the window, the
   forces, the charges and the prose — and writes the scenario module. What it
   refuses is everything that would otherwise compile and play differently from
   what the spec says: a force off the map, a duplicate id, a misspelt key, a
   key given to the wrong kind of force, a fractional soldier count, a seed
   that would not survive being written out, and a window that is not the one
   the relief was cut to. Positions may be given in map metres or as latitude
   and longitude — converted by the same projection `fetch-osm.py` used to
   place the ground, borrowed from it rather than rewritten. The demo itself is its
   output ([`scenarios/yokneamIllit.ts`](src/app/scenarios/yokneamIllit.ts)
   from [`yokneam-illit.json`](tools/scenarios/yokneam-illit.json)), which is
   what keeps the tool honest: the suite plays the generated battle.

   The app opens on a **scenario picker**: every spec under `tools/scenarios/`
   is a card with its title, its `brief` and the size of its ground, and
   `?scenario=<slug>` opens one directly; `טען לתחקיר` is on the picker too,
   so a saved battle is reviewed without opening one first. The brief is generated from the spec
   like everything else, and it is read by both players before either has taken
   a side — so it is a tasking, never an order of battle. A spec that is not
   offered fails `scenarioCatalogue.test.ts`.
7. ✅ **Battle recording & debrief tool** — `game.toRecording()` captures the
   seed and action log, `replayGame()` reconstructs the game exactly (whole or
   to any prefix), `replayWithOutcomes()` also hands back what each action
   rolled, and the hotseat UI saves a recording to a file and loads one back
   into a step-through debrief.

   Because outcomes are derived rather than stored, the recording holds the
   **decisions** — so the same battle can be re-fought under other dice without
   anyone playing it again. **תוכנית או מזל?** in the debrief does exactly that:
   20 alternate histories from the same orders, shots and timing, reported as a
   spread ("BLUE נפגעים 0–1, חציון 0, בפועל 0 · נשבר ב-0 מתוך 20"). That is the
   question a debrief exists to answer.

   The alternate battles drift, so a decision one of them has made impossible —
   a bound now out of budget because the force was slowed, a shot at a force
   already gone — is **skipped rather than fatal**, and the count of skipped
   decisions is reported with the spread: a run that dropped half the plan is
   not the same plan, and the reader has to be able to see that
   ([`whatIf.ts`](src/app/whatIf.ts), `replayWithOutcomes({ seed, skipRejected })`).
   Seeds follow the recording's own, so the same battle always re-rolls the same
   way.

   The debrief reads through the umpire's eyes or either side's, and a side's
   view is banded rather than counted, so it can be read as a lesson before the
   truth is revealed (decisions 12 and 13).

   `sealRecording()` stamps a state fingerprint per action and
   `verifyRecording()` checks a replay against them, so a recording made under
   older rules is flagged rather than silently reinterpreted.
8. **Leaderboards.**
9. **Leagues.**
10. **Air support** — fixed/rotary CAS missions. The figures to start from
    (Mk 82: 89 kg of explosive, most buildings collapse within 31 m,
    100% lethality across about 32 m; CEP 94.5 m unguided, 5 m GPS, 1.1 m
    laser) are in [docs/sources.md](docs/sources.md), *Air-delivered
    munitions*, from GICHD's *Explosive Weapon Effects* (2017).
11. **Electronic warfare** — jamming, comms degradation (interacts with C2 & UAV).
12. **Logistics** — ammunition, fuel, resupply, sustainment. For indirect fire,
    ammunition is the battalion's and above, set by the mission's parameters;
    below that, fire is assigned as missions (decision 34). ✅ **Ammunition
    built 2026-11-19 as rules decision 127**: per man, conserved below half,
    shared out, caches and a bearer squad, grenades inside from the stock and
    up the open lane, mines and IEDs a stock. **Still to come**: fuel and wider
    sustainment; logistics elements as units when echelons go above company
    (the author: "when we develop above company — logistics elements",
    backlog 3); a vehicle's rounds; smoke grenades and pots counted; the
    computer seeking resupply (its squads refill only where they stand).
13. **OPORD mode — write the order, watch it executed.** A game mode where the
    player does not manoeuvre pieces at all: they write a **פקודת מבצע** and/or
    draw a plan on the map (axes, objectives, control measures, fire plan), and
    the engine plays it out. Execution is driven by an **LLM with RAG over
    doctrine publications**, so subordinates behave the way the doctrine says a
    force at that echelon behaves, rather than following a hand-written script.

    This is the natural end of the C2 line of work: rules decision 6 gates
    *when* a force may receive orders, and this mode supplies *what* the order
    says and lets the engine interpret it — the persistent standing-orders model
    considered and set aside when C2 was implemented, at OPORD scale.

    **Started 2026-11-23: rules decision 128** — the order as data, compiled
    to the typed questions; the eight reference plans written as orders play
    as their hand-built form (`jev-sim --opord`); what each control measure
    does, and the order of work. **In the app the same day: decision 129** —
    the order form, and the battle watched turn by turn or auto-played
    (`?vs=opord`). (Resuming an OPORD battle and the order in the
    debrief: built 2026-11-30.)

    **The drawn battle chart (decision 134), in four steps:** (1) ✅ the
    tabs and the drawing tools, 2026-11-30; (2) ✅ the battle reads the
    drawn form of the measures it already carried out, and of the final
    coordination line, 2026-12-08; (3) ✅ a granted boundary request
    redrawn by the player, and the boundary redrawn unasked between turns,
    2026-12-09; (4) the measures not carried out yet, one at a time — the
    line and point of departure ✅ 2026-12-09, and the rest by 2026-12-25
    (phase line, probable line of deployment, trigger line, axis and
    direction, target reference point, attack by fire, the FSCMs, and the
    defence's order with its battle position, engagement area, trigger
    line, points and sectors), and the defence's order kept as a draft and
    shown in the debrief, whose map draws the form's measures and the
    boundary where it ran, 2026-12-25; then the UX/UI pass, two rounds the
    same day (its list under decision 134). Next: the author's choice
    (docs/handoff.md).

    **✅ The temporary drawn-only rule is gone (the author, 2026-12-25:
    "Build TRP + sector first … Carry out target reference points
    (registered for the defender's mortars) and sectors of fire in the
    defence, then remove the rule. Boundaries, phase lines and FSCMs in a
    defence are refused.").** From 2026-11-30 an order with drawn measures
    the battle did not carry out was given, each marked "משורטט בלבד" and
    ignored. Now decision 128 holds again without exception: nothing in an
    order is ignored. A drawn measure the battle would not carry out as
    drawn — a kind its task does not carry out, a form not built, a
    second of one the company or a platoon has one of, a fourth point, a
    subordinate's way of advance outside its superior's, a point of
    departure off the line — refuses the order (`measureRefusals`,
    `refusedMeasures` in `order.ts`), and the chart marks it "נדחה" with
    the reason where it is drawn (`chartRefusals`, `REFUSED_HE`); the
    order is not given until it is moved, changed or deleted. Each tab
    offers only the tools its order's task carries out (`carriesOut`). A
    draft may still hold a refused measure: it is work in progress. A
    saved battle whose order held one (made under the old rule) is
    refused on resume, the attack's by `orderDecider`, now the defence's
    too (`defencePlanningProblems` in `resumeBattle`), as one that does
    not replay. Every valid order's battle is the one it was (the
    harness's parity, 8 orders of 8), so nothing is measured. Two more
    are refused that the old rule let through, neither written by the
    form: a hand-written order with two support-by-fire positions for one
    platoon (the battle kept the last: "the two never both act"). A recording made under the old rule still
    replays, its debrief marking each measure its battle ignored "לא
    בוצע: ניתן כשהיה משורטט בלבד" on the map and in the order's text
    (`ignoredOnTheChart`). A surplus is refused once in the list, though
    the chart marks each copy.

    **Decided 2026-11-19: rules decision 126** — build order, who executes by
    echelon, first scenario, FRAGORD, control measures, recording. The list
    below is what stood open before it; backlog 15 answers adjudication and
    parsing below company, and the model's size and where it runs stay open
    for the above-company LLM.

    **To settle before building** (deliberately not decided here):

    - **Model size and where it runs.** Local small model vs hosted frontier
      model; latency budget per turn; whether every subordinate reasons or only
      the commander does, with the rest resolved mechanically.
    - **Where it attaches to the turn loop.** The engine's action API is already
      the seam — an LLM planner would emit the same `moveUnit` / `fire` /
      `queueIndirectFire` calls a player makes. Likely once per side per
      activation, reading the fog-of-war view that side is entitled to.
    - **Determinism.** An LLM is not reproducible, which collides head-on with
      the seeded core. The action log is the way out: record what the model
      *decided*, not how it decided it, so a recording still replays exactly
      (see `recording.ts`). A recording would then also need the model and
      prompt version stamped on it to be reproducible from the order itself.
    - **The doctrine corpus.** Which publications, how chunked and cited — and
      it has to be material the project may lawfully hold and ship.
    - **Adjudication.** Whether the model may only choose among actions the
      rules already permit (safest — the engine stays the referee), or may also
      argue for outcomes the tables do not cover.

    **A serious UX/UI pass goes with it** (the author, 2026-10-20: "we need to
    do a serious UX/UI work. Schedule it when we get to designing the control
    via opord and battle chart"). Not before: how a player commands — an
    order and a battle chart (מפת קרב) rather than pieces moved one by one —
    decides what the screens are. What a played battle showed the current
    hotseat lacks (the Yokneam demo to turn 10, 2026-10-20):
    - **The same order accepted seven times running** in one movement phase.
      Nothing on screen said it was already in force, or that the squad had
      already moved this turn.
    - **Fire ordered at a mark with no line of sight, six times in one
      phase.** Each was refused the same way, but the UI offered it again
      every time.
    - **Two forces of the same name on both sides** ("חולית מקלע 2 → חולית
      מקלע 2") make the log and the debrief ambiguous.
    - **Smoke dropped where nobody could throw it** (fixed in the engine the
      same day: a grenade's smoke now needs a thrower within reach).

    **Begun 2026-12-25** (the author: "Let's touch the ui/ux"), after step 4.
    ⚠️ Ours, each driven in the browser:
    - ✅ **The same order again** is answered "הפקודה כבר בתוקף" (with how
      far the force has moved this turn) and not given again or logged as
      new (`sameStandingOrder`); the force's card says how far it moved
      this turn.
    - ✅ **A shot refused** (out of sight, out of range) is remembered for
      that firer, weapon and target until anything else happens (the next
      recorded action: another shot, which may draw an answering one onto
      the map, a move, an order, the phase's end): the map no longer offers
      the target (its tooltip says why) and a second click is answered from
      memory (`RefusedShots`, `untargetableFor`). A tank's main gun is not
      refused because its coaxial gun was. The map is not asked ahead
      whether a mark can be seen: that would read the enemy's true place
      (rules decision 13).
    - ✅ **No two forces of the two sides share a name** (a test holds every
      scenario to it): RED's machine-gun teams and platoon headquarters
      carry its platoon's letter, as its larger scenarios already did
      ("חולית מקלע 1/א'", "חפ\"ק מ\"מ א'"); RED's company headquarters,
      where both sides have one, is "חפ\"ק מ\"פ (אדום)" (ours: RED's
      company has no designation in its scenarios). Set in the scenario specs
      (`tools/scenarios/*.json`) and regenerated. A battle saved before
      replays its own recording, old names and all.
      **Renamed 2026-12-26** (the author: "platoons are numbered and
      companies are using letters — מחלקה 3, פלוגה כ"; and on a card the
      same day, the recommended: each side's company its letter, carried
      by its forces). RED's platoons are numbered (א' → 1, ב' → 2) and its
      company is פלוגה ב'; BLUE's, where it has one, is פלוגה א'. One
      convention for every force, the lower echelon first as the
      machine-gun teams already were: "כיתה 2/1/ב'" (squad 2, platoon 1,
      company B), "חולית מקלע 1/3/א'", "חפ\"ק מ\"מ 1/ב'", "חפ\"ק מ\"פ א'".
      RED's squads had been named "מחלקה א'/1", a squad called a platoon,
      and BLUE's "כיתה P/S", platoon first, against its own machine-gun
      teams; both now follow the convention. A force with no company keeps
      its plain name ("כיתה 1"); the raid's militia cells, no army's
      company, are "חוליה 1/2". Every screen that named a platoon by its
      id ("מחלקה BLUE-1", "מחלקה RED-A") now says "מחלקה 1" (`platoonHe`).
      Which letter each side's company carries is ours (⚠️).
    - ✅ **Names drawn over names on the map**: where forces stand too close
      for their symbols' text (a start line, a squad stacked in a house),
      a force's name and strength are drawn only where they cross no other
      text or frame — the selected force first and always, then the
      headquarters, then from the right (`labelledForces`); the rest are
      drawn bare, every token giving its name and strength on hover.
    - ✅ **The form's controls** follow the dark theme (they were white
      boxes on the panels).
    - ✅ **Registered targets on one point** (Tel Azeka's 60s and 81s on
      the objective) are one mark, each weapon's target named on its own
      line with its number (`registeredByPoint`); their labels were drawn
      over each other.
    - ✅ **An ammunition cache's word** sits centred under its diamond: a
      cache lies at a headquarters, and the word ran over its name.
    - ✅ **The picker's ways to play** are cards, each with what the player
      does in it ("אתה מפקד התוקף, תור אחר תור"); they were five bare
      buttons wrapped into boxes. Native radios: one tab stop, the arrow
      keys moving the choice.
    - ✅ **The battle map and the debrief's map zoom**: by the wheel about
      the pointer or by the buttons (+, −, the whole map), up to twelve
      times, and move by a drag (a finger's too) once zoomed in
      (`mapZoom.ts`). A force's symbol and rings, the marks and the chart's
      symbols keep their size on screen while the ground grows under them,
      so a squad stacked in a house comes apart and gets its names back;
      lines drawn on the ground keep their width; roads and buildings grow.
      A drag gives no order and selects nothing. Zooming draws nothing a
      side was not already shown (rules decision 13).
    - ✅ **A phone's narrow screen** puts the map across the width and the
      panel under it, the page scrolling; the order's tabs and the chart's
      palette go to one column. They had left the map a sliver and pushed
      the form past the screen's edge.
    - ✅ **A place is the map's grid reference** ("התקדם לריבוע 0395",
      "הוצב בעמדתו בריבוע 0298"), in the log, the order's card and the
      debrief's timeline, read as TC 21-305-20 (2016) paras 7-8 to 7-12 reads
      one: right to the easting, then up to the northing, the square named by
      the grid lines at its west and south, a point on a line in the square
      east or north of it (`gridSquare.ts`). The battle map and the debrief's
      map number the 100 m grid they drew along the top and right of the part
      in view. They said "(829, 846)", which no map the player was shown
      could find, its parentheses breaking the line's direction. Ours: four
      figures name a 100 m square (doctrine's four name a kilometre's), the
      northings count from a false origin 100 km north of the map's top so
      that they rise northward, and a point on the map's top edge is in its
      top row. What a side is told is unchanged: a line that left the enemy's
      place out still does (rules decision 51).
    - ✅ **A shot is said in words**: "חולית מקלע 2/1 יורה על חולית מקלע
      1/א'", in the log and the debrief's timeline. An arrow is not mirrored
      in a right-to-left line, so "X → Y" pointed from the target back at the
      firer. The debrief's "previous" and "next" buttons point their own way
      in right-to-left order ("→ הקודם", "הבא ←"); they pointed backwards.
      The initiative's "BLUE → RED" keeps its arrow: both names are Latin, so
      the line sets it left to right and it reads as meant.
    - ✅ **The order's tab at a desktop's width**: the chart's list and the
      log take a column 20rem wide and the form the rest, enough at 1280 px for
      the form's two columns (a share of the width had left it one long column
      beside a mostly empty panel); what still stops the order and the button
      that gives it stay in view at the form's foot, the attack's and the
      defence's alike, on a phone at the screen's foot.

14. ✅ **Per-side debrief** — the debrief reads through the umpire's eyes or
    either side's. A side sees its own forces, the enemy only where it held a
    contact (drawn where it was last seen), and a timeline with the enemy's
    decisions and its own unobserved results taken out — rules decision 13
    draws that line, and [`debriefView.ts`](src/app/debriefView.ts) enforces it.

    The knowledge is **replayed, not stored**, exactly like every other outcome:
    one pass over the recording rebuilds the contact ledger per step (rules
    decision 12), so what a side is shown cannot disagree with what the engine
    gave it during the battle. What is still missing is a side's *own* estimate
    of what it achieved — it is told the casualties it caused to a force it can
    see, which is ground truth rather than a report from the field.

    Rules decision 12 is the start of this: the engine now keeps a contact
    ledger per side, so "what BLUE knew at action 40" is already replayable.
    What is missing is the rest of the picture — what a side learned from a
    shot it fired (how many casualties it actually caused), and a debrief view
    that reads the ledger instead of the truth.

15. **An AI commander — the opponent in single-player, and the simulated
    subordinates under every player.** Decisions come from a model at the
    action seam; outcomes stay deterministic mechanics throughout. Decided
    2026-09-21.

    Single-player has been a Stage 3 line since the beginning; what was missing
    was a way to have something other than a human emit actions without putting
    a coin-flip inside the rules. The intended vehicle is **Jev** from TypeSafe
    AI — a *System One* model, in early access since 2026-09-15: typed questions
    in (`noul` yes/no, `choice` among named options, `score` on a rubric), typed
    decisions with calibrated confidence out, and **no string generation at all**.

    **Two jobs, not one — and the second is the larger.** In single-player the
    model is the opponent. But the **level of control** principle above says a
    player commands one echelon and directly moves the one below it, with
    everything further down *abstracted* — and today "abstracted" means
    "absent": a squad is an atom with a strength number and no judgement inside
    it. That holds only while the playable slice is the platoon. **Above
    company, the subordinate levels have to be simulated** (author,
    2026-09-21): a company commander moves platoons, and each platoon commander
    still has to decide how to carry out the order it was given — which squad
    leads, where the base of fire goes, whether to break contact. Those
    decisions are the model's too, on **both sides, including underneath the
    human player**.

    That is what this is actually for, and it reframes the rest of the item:

    - **It settles the latency question above rather than merely surviving
      it.** A brigade's worth of subordinates each reasoning every turn is
      affordable at 70–500 ms and a fraction of a cent a call; the same thing
      through a frontier chat model is not.
    - **The deterministic line does not move, because it is the same line.** A
      subordinate *decides*; the engine *resolves*. Its decision enters the
      recording exactly as a player's order does, and every outcome still comes
      from `Rng` and the document's tables. This is also what turns the
      never-during-a-replay rule below from a nicety into the thing protecting
      **every** recording rather than only single-player ones: two humans
      fighting a company action would each have simulated subordinates under
      them.
    - **The fog-of-war rule tightens rather than loosens.** A subordinate gets
      neither `game.units` nor, arguably, the whole of `sideView(game, side)`:
      it should reason from what *it* can see, which is stricter than the
      opponent case and has nothing behind it yet (⚠️).
    - **C2 is where the judgement earns its keep.** Rules decision 6 already
      says a force out of contact goes on with the order it holds — precisely
      the gap a simulated commander fills, and the existing rule gives it the
      room without anything new being invented.

    **It arrives with echelon scaling (backlog 3), not before** — the same
    dependency the artillery battery carries (rules decision 8), and for the
    same reason: there are no subordinate levels to simulate until there are
    echelons to command.

    **Why this shape rather than a chat model.** Three of backlog 13's five open
    questions answer themselves:

    - **Adjudication** is forced to the option that item already calls safest.
      Jev can only pick among alternatives it is handed, so it cannot argue for
      an outcome the tables do not cover — the engine stays the referee because
      nothing else is on offer.
    - **Latency** is 70–500 ms a call rather than seconds, which is what makes
      "every subordinate reasons" affordable instead of a budget question.
    - **Parsing** disappears. The answer is already typed, so a `choice` over
      objectives *is* a `setStandingOrder`; nothing is read out of prose, and
      there is no layer that can misread it.

    The mapping onto what a force can be told is close enough to be suspicious
    of: a standing order is an objective, a gait, a task (advance, advance and
    engage, hold and engage, hold fire) and an optional engagement range —
    three `choice`s and a `score`. "Spring the ambush now?" is a `noul`.

    **Where it lives, and where it must never.** The app layer. Not
    `src/engine/`, which is already closed to it three ways: eslint refuses node
    globals and app imports inside the engine,
    [`tsconfig.engine.json`](tsconfig.engine.json) sets `"types": []` so the
    standalone build cannot acquire them, and the engine has to replay
    bit-for-bit from a seed. The AI emits the same actions a player clicks.

    **What "the mechanics stay deterministic" means precisely.** No rule ever
    consults the model. Every roll still comes from `Rng`; hit resolution,
    detection, casualty bands and dispersion are the document's numbers and are
    not on offer to it. The model chooses decisions exactly where a human
    chooses them, and the recording holds decisions rather than outcomes
    (backlog 7), so an AI-fought battle replays like any other — and
    **תוכנית או מזל?** still works on one, because it re-rolls the dice over
    fixed decisions.

    That last point is also a hard rule: **the model is never called during a
    replay, a `verifyRecording`, or a what-if run.** Jev exports no seed and no
    temperature — checked against the SDK's own types, 2026-09-21 — so re-asking
    it the same question may decide differently. Harmless in play, fatal in a
    replay. This wants a test rather than this paragraph, the moment there is
    code to point one at. A recording of an AI game carries the **model id and
    the question-set version**, which is what backlog 13 already asks for.

    **The trap, written down before it is sprung.** The AI is fed
    `sideView(game, side)` — the contact ledger that side is entitled to — and
    **never `game.units`**. An opponent reading the umpire's map is an
    omniscient cheat that would quietly undo rules decisions 12 and 13, and not
    one existing test would fail. It is this repo's worst bug shape (one rule
    read off two different states) at the largest scale it could occur at, so it
    gets its own test and not a comment.

    **Toggleable, like everything else** — a flag on `GameOptions` in the
    `enforceC2` mould. With it off the hotseat plays exactly as it does today,
    and the game stays fully playable with no network and no API key.

    **Open, deliberately** (⚠️):

    - **It returns no explanation, and this is a teaching instrument.** The
      debrief exists to tell a plan apart from its luck; an opponent that cannot
      say why it chose the eastern axis teaches less than a scripted one that
      can. Simulated subordinates sharpen this considerably: a debrief that
      cannot say why *your own* platoon did what it did is a harder gap to
      accept than one about the enemy. What a subordinate **decided** is
      narratable through the existing Hebrew layer
      ([`debriefText.ts`](src/app/debriefText.ts)) with no rationale at all —
      whether that is enough is unsettled, as is what would produce a rationale,
      since Jev structurally cannot.
    - **Which decisions it gets.** The first slice is standing orders, once per
      side per turn. Whether it also marks indirect fire, sites smoke, sets
      observation sectors and lays charges is open.
    - **How it is held to C2.** A human is gated by rules decision 6 on how
      often a force may receive new orders. The AI has to be gated identically,
      or it is not playing the same game as the player.
    - **Dependency risk.** Hosted API only, no published weights, no
      self-hosting, and a fortnight old. The toggle is also the fallback.

    **First slice to build**: one call per side per turn, fed only that side's
    contact ledger, emitting `setStandingOrder` per force — measurable against
    the demo scenario's scripted RED, which is the comparison that says whether
    any of this is worth keeping.

    **What carries an order out is built** (2026-09-23): the **squad drill**
    ([`app/drill.ts`](src/app/drill.ts)). A subordinate's order from the model
    — or from a player — is executed by a `SquadDrill`, data read by one small
    executor that sees only its side's view. The balance harness plays it, and
    the Western drill meets 11 of the 12 balance targets (docs/balance.md).
    The measured scaling that settles where the model sits: **Jev decides for
    commanders, platoon and up; squads execute the drill; a squad leader asks
    the model only at a moment of decision** — spring the ambush, fall back —
    rather than every turn. At brigade size that is about 74 calls a turn
    against about 216 if every squad reasoned (docs/balance.md, *How the
    engine scales*).

    **A simulated echelon's calls for fire are Jev's to decide** (author,
    2026-09-23): whether to adjust or fire for effect at once (decision 39),
    and so the rest of a call. The player decides for their own echelon.

    **The first Jev decider is built** (2026-09-30, `src/sim/jev.ts`): Jev
    answers the attacking company commander's typed questions in the
    headless runner (`npm run jev-sim -- --jev`), through
    `@typesafe-ai/sdk`. Each question becomes one `systemOne` call — the
    commander's picture (drawn from `sideView` only) as the state, the
    question as a `noul` or a `choice` over its options. A battle is replayed
    to each question and driven on by the answer, so the answers are all Jev
    contributes and a replay never calls it (tested). Every call is logged
    with its answer, confidence, model and `QUESTION_SET_VERSION`. The live
    game does not call it.

    **First run against Jev** (2026-09-30, docs/balance.md, thirty-fourth
    round): Jev is steady (the same question gets the same answer), judges
    rather than plans, and leans to an option whose words the state
    repeats, so how a question is framed decides much of what it answers.
    Each question now goes with the commander's role and mission (naming no
    option), each option says what it does to the attack, and the picture
    says what the company has been ordered. `npm run jev-probe` measures a
    framing on Jev's own recorded questions before it is adopted; `jev-sim
    --rule` puts the scripted commander's choices through the same questions
    (it wins what the scripted commander wins). Jev wins 10% at 3:1 and 15%
    at 2:1: it bounds by platoon and holds short under its fires, as
    doctrine teaches, and both cost the attack heavily in this game — a
    question for the author.

16. **Campaigns — battles that remember the last one.** A pre-built series
    rather than a single engagement: the same force fights again on the next
    piece of ground, and what happened to it carries over.

    **The engine has no concept of state between battles.** Every `Game` is
    built from nothing by a scenario, which is why a campaign is a genuinely
    new idea here rather than a menu over existing ones. The carrier is
    already built, though: a recording reconstructs a battle exactly from its
    seed and decisions (backlog 7), so a campaign is a chain of recordings
    plus a statement of what the next scenario inherits from the last.

    **What carries is the whole design, and it is mostly a balance question**
    (⚠️): casualties and which forces still exist; ammunition, once backlog 12
    exists to track it; ground gained, if the next battle is on the same
    window; and whether a force that broke is the same force next time, which
    is backlog 1's business — and the author has answered part of that
    (2026-09-22): a man's pool of will carries into the next battle and
    **only rest refills it** (rules decision 19). Attrition carried between battles is the single
    most balance-sensitive decision in this whole direction — a campaign that
    carries losses forward can be lost by turn three of battle one.

    It also needs an **outcome worth carrying**, which is backlog 18.

17. **The mission builder — pick real ground, set the mission, get a battle.**
    The other half of the pre-built library: rather than playing what someone
    laid out, the player chooses a piece of the real world and the terms of the
    fight, and the scenario is generated on it.

    **The tooling half is nearly built.** `tools/fetch-dtm.py` and
    `tools/fetch-osm.py` already cut any window from public elevation and
    OpenStreetMap data; `tools/make-scenario.py` already refuses everything a
    builder would have to enforce — a force off the map, a duplicate id, a key
    given to the wrong kind of force, a window that is not the one the relief
    was cut to; and the battle picker already opens whatever comes out. Three
    things stand between that and a feature: they are Python dev tools rather
    than a runtime service (see Stage 4), the **spec** is the truth so a
    builder must write one rather than a module, and refetching a window moves
    the data under any layout already placed on it.

    **The interesting half is constraint satisfaction, and the engine can
    already answer it.** `hasLineOfSight` takes two forces over real relief,
    `boundCost` prices a climb, `coverAgainst` reads what a force is behind —
    so "put the defender where it holds the ridge, give the attacker one
    covered approach, and make that approach the slow one" is a search over
    placements *scored by the rules themselves* rather than a set of invented
    heuristics. Draw the search from `Rng` and a generated battle is a seed
    plus a template: reproducible, and replayable like every other game.

    **What it cannot invent** (⚠️): force ratios, and what counts as a fair or
    an instructive start. Those are balance decisions the document does not
    make, and they are the part to put to the author rather than to tune.

    Two of the mission parameters this is meant to take — the **objective** and
    the **mission type** — do not exist in the engine yet (backlog 18), and a
    third, **the conditions**, does not exist either (backlog 19). Starting
    positions are the only one of the four that is already scenario layout.

18. **Mission and victory conditions — something to win other than a
    massacre.** Today a side is beaten when **every one of its forces is
    neutralised or gone** (`sideDefeated`) or, played with morale, when it
    **breaks** (rules decision 19) — and nothing else ends a battle: no
    objective, no time limit, no ground to take or hold. Morale also has a
    gain waiting for this item: taking an objective is the one positive event
    the author named that has nothing to read yet.

    **The document is silent on all of it** (⚠️ — checked, not assumed: it
    names no משימה, no victory condition and no objective; its only use of
    מטרה is "target"). So seize / hold / delay / screen / raid, an objective
    on the ground, a turn limit, a withdrawal condition and what a draw is are
    all ours, and they want the author's shape before they are built — the way
    decision 15 was got, and for the same reason.

    This is the blocker under both items above: a campaign needs a result to
    carry forward, and a mission builder that takes "objectives" as a
    parameter needs objectives to mean something. It is also what the debrief
    would measure a plan against instead of a body count.

19. **Weather, light and visibility.** Night, rain, fog, low cloud, wind —
    conditions as a parameter of the battle rather than a permanent noon.

    **The document has no weather and no light at all** (⚠️ — its only
    visibility rule is smoke: `אין ירי לתוך\דרך עשן`). Every number would be
    ours, which puts this beside morale (backlog 1) rather than beside a rule
    waiting to be implemented: get the shape from the author first.

    The smoke rule is the **precedent worth copying** when it is built: the
    engine derives sight from the screens on the map rather than the app
    asserting a modifier, so conditions should reach the rules through
    `hasLineOfSight` and the detection bands, not as a flat penalty bolted on
    at a call site. Everything they would touch is already in one place — the
    300 m visible band and the 20 m hidden one, the eye heights of rules
    decision 15, camouflage and cover, and smoke's own duration, which wind
    would presumably move.

20. **A TTP editor — squad tactics a player or instructor can rewrite.**
    (Author, 2026-09-23.) The simulated subordinates of backlog 15 carry out
    their orders with a **squad drill**: how far a bound goes and at what
    gait, whether squads bound in overwatch pairs, which sector each squad
    shoots into, when to open fire, when to assault, when to break contact.
    That drill is tactics, techniques and procedures (TTP), and **it is
    doctrine, not rules**: two armies, or two instructors, run a platoon
    attack differently, and the game should be able to show both. The editor
    lets a player or an instructor adapt the squad-level tactics to actual
    doctrine and save them as a named drill, to be played or measured.

    **What makes it cheap later is how the drill is built now.** It is **data**
    (a `SquadDrill`, [`src/app/drill.ts`](src/app/drill.ts)) interpreted by one
    small executor, not logic spread through the code. The editor is therefore
    a form over that data, not a programming tool. Three rules keep it that way:
    - **A drill decides; the engine resolves.** Drills emit the same actions a
      player clicks — standing orders, fire, assaults, postures — so no drill,
      however written, can change a rule or an outcome's odds.
    - **A drill sees what its side sees.** It reads the side's contact ledger,
      never the umpire's map (backlog 15's trap).
    - **A drill is measurable.** The balance harness plays any drill (backlog
      item on balance, docs/balance.md), so "does our doctrine work under these
      rules?" is a question with a number for an answer. That is the
      instructor's use as much as the player's.

    Open (⚠️): which parameters are exposed (the first drill's are the
    obvious start); whether a drill can branch on events ("if pinned, call
    smoke") or only set numbers; where drills are stored and shared; and
    whether a scenario can require a drill, as an exercise would.
21. **A doctrine engine — the drills taken from the manuals, not tuned by us.**
    (Author, 2026-10-01.) The rules are tuned against real outcomes; the drills
    that carry out orders should not be tuned at all, or a quirk in one hides a
    fault in the other (docs/balance.md, forty-fourth round: the third scout
    "won" by keeping a squad off a killing ground). So the layers divide:
    **rules** are set from research and tuned to real outcomes; **drills** are
    transcribed from doctrine and fixed; **plans** are the players' (or the
    AI's). If doctrinal drills do not give real outcomes, the rules are wrong.
    - **Civilian edition: US doctrine from open sources** (Distribution A):
      ATP 3-21.8 *Infantry Platoon and Squad* (the battle drills), ATP 3-21.10
      *Infantry Rifle Company*, FM 3-90 *Tactics* (forms of manoeuvre, hasty
      and deliberate attack, the defence). Each drill parameter records *the
      manual says X, our value Y* — manuals give procedures, not distances.
    - **Institutional edition: the doctrine engine adapted to the customer's
      doctrine and material**, as part of tailoring (docs/business-plan.md,
      *Editions*).
    - **Where the work is done:** on a local computer, not a cloud session —
      the manuals are long, the military sites were refused by the cloud
      proxy, and the author has doctrinal material to embed.
    - **First step:** an inventory of every drill the game plays (scouting,
      waiting, the approach, bounding overwatch, base of fire, holding short
      and lifting fires, the assault, consolidation; the defender's fire
      discipline, displacement, counterattack, fire plan), each mapped to its
      manual paragraph as *matches*, *ours and differs*, or *ours, doctrine
      silent*. Then the drills rewritten to doctrine, and the reference plans
      (balance.md, thirty-seventh to forty-fifth rounds) measured again.
    - **The base of fire, after the doctrine** (author, 2026-10-03). A
      platoon or company commander can pull some of his machine guns out to
      form a base of fire; today a base-of-fire platoon fires its riflemen
      only, which costs the deliberate plan about ten points (docs/balance.md,
      fifty-sixth round). Who forms it, with which weapons, from where and
      for how long is to be taken from the manuals, with the soldiers'
      weapons (decision 73), not tuned here.
    Relation to backlog 20: the TTP editor is how an instructor changes a
    drill; this is where the default drills come from.
    The brief for that session: [docs/doctrine-handoff.md](docs/doctrine-handoff.md).
22. **An AI commander in three parts: plan once, compute, execute cheaply.**
    (Discussed 2026-10-01.) An expensive model writes several candidate plans
    once a battle, as structured parameters (the `--rule` vocabulary: scouts,
    posts, axis, tasks, when to go, bound, hold short, fire policy); the engine
    estimates each one's chance of success by playing it many times; a cheap
    executor (Jev, or a small model) chooses among options with those numbers
    and the plan's bounds, and explains its choices in the debrief. Measured
    reasons (balance.md, thirty-fifth, thirty-sixth and forty-sixth rounds):
    the models' plans failed where the questions could not express them, and
    they judge odds badly; numbers judge them well.
    - **The trap: the engine knows the truth.** Played from the real state,
      the estimates know where the enemy is. They must start from the side's
      belief — worlds sampled to fit what the side knows (the plan's estimate,
      marks with their error, the order's intelligence).
    - **The estimates inherit the drill's quirks**, so they want backlog 21's
      doctrinal drills first; meanwhile the same machinery finds dominant
      plans, which is a balance tool.
    - **Stages:** (1) plan once and evaluate once at turn 0, the best plan
      executed by rule; (2) estimates for the two or three decisions that
      matter (going in, lifting the fires); (3) the full loop, the executor
      narrating.
23. **Urban combat, as a whole** (the author, 2026-10-06: "we will have to
    solve urban combat as a whole, at a later session"). **Promoted
    2026-10-12** to the roadmap's *Urban warfare* entry, to be designed as
    a whole. Found in the raid
    (docs/balance.md, *The raid, diagnosed*): a force sees out through its
    own walls only within 6 m of them (`OWN_OBJECT_SIGHT_M`), and the
    scenarios stand their forces 6–7.5 m inside their houses, so a force in
    a house can neither see out nor be seen — half the raids end with no
    shot fired. Seeing out at any depth was tried and not kept. To settle
    with it: windows and floors, where in a house a force stands, moving
    from house to house (through walls, across streets), clearing a house,
    and what the scripted drill does in a town (it walks to the enemy's
    centre and stops).
24. **An English version of the whole game** (the author, 2026-11-23,
    decision 129). Today every string a player reads is Hebrew, worded in
    `debriefText.ts` and across the components; the order's structure is
    already language-neutral. The stage: every player-facing string given
    an English wording beside its Hebrew, a language setting, and the
    layout mirrored for left-to-right.
