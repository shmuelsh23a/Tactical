# Balance sheet — every number that was chosen

The document's own figures are transcribed verbatim in
[`src/engine/data/`](../src/engine/data) and are **not** on this list: they are
not ours to tune. This is everything the game needs that the document does not
give, gathered in one place because the author has twice said *tentatively —
until we work on balance*.

Each row says who chose it and where it lives. "Author" means he gave the
figure; "ours" means the code needed one and the README records the reasoning.

**Since rules decisions 41–43 (2026-09-28) a new game plays the research
figures**: blast bands from each weapon's published lethal area, the tank gun
to 2 km, rates of fire drawn each turn, small arms at a third of the table and
24 bombs for effect from a mortar — calibrated so explosives cause 75% of the
losses with `--fires calibrated --defender-fires calibrated` — and a side
gives up at 30% (attacking) or 60% (defending) of its men down, broken or
fled (decision 44). The drills fire their squads' grenadiers. Every round on this page before that date was
measured on the document's tables. `npm run balance -- --lethality document`
reproduces them; without the flag the harness plays the research figures. What
the change moved, and why explosives now fall short of the 75% principle, is on
[validation.md](validation.md).

## Why the 2:1 plans fail, and two fixes, 2026-10-12

The author: "look into why the move-up and deliberate plans fail", then
"do both". Two failure modes at two to one, found in the reference plans'
own logs and by replaying their battles from the saved answers:

1. **The stall** (B deliberate 70% of battles out of time, D 58%, B + move
   up 47%). At 2:1 the company has two platoons; the rule commander sent
   the most scouts offered, three, all out of the second platoon, and
   `basefire` made the first the base of fire — so the assault was **one
   squad and a machine gun team**. Holding short, the assault stops 200 m
   short until the fires lift, and the lift is asked only when an
   assaulting squad is at that line; the lone squad went in and was lost,
   nobody else ever reached the line, the fires never lifted, and the base
   of fire never went in. Traced on seed 1000: the scouts sat at their posts
   440 m out from turn 26 to 45, the mortars firing on one mark all along.
2. **Shot up** (move-up and hasty plans break at the attacker's 30%). The
   defence is suppressed or pinned in 85–97% of cases when the first two
   squads come within 250 m, in every plan alike; what differs is that only
   11–14 men arrive. With one scout instead of three the stall mostly goes
   (out of time 70% → 23% for B) but those battles then end in the same way.

**Fixed** (both ruled): a company whose assault element is spent — some
platoon was given the assault, none of its squads is still fighting, its
scouts aside — commits its base of fire (the platoons on "support"; rear
security, a reserve, a halt or a withdrawal keep their tasks) and lifts
fires it was holding short for (`ScriptedCompany.assaultSpent`,
`recommit`; asked once as `recommit.N` of a commander who is asked, and
not again after a no; question set 2026-10-12.3); and the rule commander
sends **as many scouts as it has platoons** — two at 2:1, where it sent
the most offered, three (`--rule maxscouts` keeps the old). The scouts are
still the squads nearest the objective, so at 2:1 both may come from the
second platoon; the count, not the choice, is what changed. Measured, 100
seeds a cell (twice: before and after a review's fixes to the recommit —
it lifted fires that were not held, re-tasked rear security, and could be
asked again every turn — identical cell for cell); the standard
measurement, whose company has no other tasks, is unchanged (3:1 50%, 2:1
31%):

| Plan | 3:1 before → now | 2:1 before → now | 2:1 out of time before → now |
|---|---|---|---|
| A calibrated | 50 → 48 | 19 → **32** | 0 → 2 |
| A + flank | 53 → 53 | 21 → 18 | — → 10 |
| B deliberate | 44 → 44 | 12 → 13 | 70 → **15** |
| E fire-heavy | 65 → 65 | 40 → 43 | — → 3 |
| D flank | 30 → 30 | 16 → 13 | 58 → **22** |
| A + move up | 40 → 40 | 15 → 19 | 0 → 0 |
| B + move up | 28 → 28 | 3 → 8 | 47 → **3** |
| C hasty | 51 → 51 | 9 → **23** | 0 → 0 |
| **Median** | **47 → 46** | **15.5 → 18.5** | |
| Hasty, one scout | 50 → 50 | 27 → 27 | |

The stall is gone; the plans that split the company at two to one — a
base of fire and an assault — still fail, now by being shot up rather than
by the clock: half a company assaulting a dug-in platoon is about one to
one at the point of assault, where doctrine asks three. That is decision
68's "a 2:1 attack usually fails", and it is left as it is.

## Artillery for the 2:1, 2026-10-12

Rules decision 95: a company calls what its superior echelon allots it; the
2:1 attacker is given a 155 mm battery (priority target first, lifted at
300 m). Two allotments measured, the 3:1 untouched as the control (50%,
exactly as before):

| 2:1 | No artillery | 4 missions of 6 | **12 missions of 6** |
|---|---|---|---|
| Standard measurement, 200 battles | 25% | 21% | **31%** |
| Reference plans, median, 100 a cell | 8% | 13.5% | **15.5%** |
| A calibrated | 13% | 14% | 19% |
| A + flank | 12% | 15% | 21% |
| B deliberate | 7% | 7% | 12% |
| E fire-heavy | 29% | 28% | 40% |
| D flank | 8% | 3% | 16% |
| A + move up | 8% | 10% | 15% |
| B + move up | 6% | 14% | 3% |
| C hasty | 7% | 13% | 9% |
| Hasty, one scout | 17% | 24% | 27% |

The twelve-mission column is after a review's fixes: the guns lift at 300 m
*at landing* (400 m at the call for the squads that close; 300 m for a
scout standing at its post), on every path, and the fire question tells
the commander what the guns are. A first run with them lifted at 300 m at
the call read 29% and 15.5%; the 4-mission column was taken before the
fixes. The 3:1, given no guns, read 50% before and after.

The author took twelve. The returns diminish: the plans that are built on
fire or go round a flank reach the band; those that move up to an assault
position or go in deliberately stay at 6–13% whatever fire they are given,
so the reference median is now held by their structure at two to one, not
by fire.

## The fire question by doctrine: the 2:1 reference plans stay low, 2026-10-12

The author: "extend the fire question to doctrine". The typed questions
(`QUESTION_SET_VERSION` 2026-10-12.1) now ask a **priority target** in
planning (`plan.priority`: one of the plan's three registered points, or
none), hold its four missions back on the heaviest tube, and offer it in
every fire question (`priority`, with the nearest squad's distance); each
mark says whether it is on a planned target and whether it is firing on
the squads. The rule commander answers by doctrine as ruled for decision
93: the priority target once its squads are within 400 m and the company
has gone, else a sure mark on a planned target, else a firer in sight;
nothing else. `--rule oldfire` keeps the old answers and reproduces the
morning's table exactly (65% / 12%, A calibrated); `--rule opportunity`
keeps the reserve and fires on any sure mark otherwise — ATP 3-21.8 (2024)
para B-23 speaks of "planned targets and targets of opportunity".

| Plan | 3:1 old / doctrine / + opportunity | 2:1 old / doctrine / + opportunity |
|---|---|---|
| A calibrated | 65 / 50 / 56 | 12 / 13 / 14 |
| A + flank | 51 / 53 / 59 | 16 / 12 / 16 |
| B deliberate | 45 / 44 / 46 | 6 / 7 / 8 |
| E fire-heavy | 72 / 65 / 70 | 32 / 29 / 34 |
| D flank | 31 / 30 / 32 | 8 / 8 / 12 |
| A + move up | 45 / 40 / 44 | 14 / 8 / 9 |
| B + move up | 34 / 28 / 25 | 11 / 6 / 8 |
| C hasty | 41 / 51 / 54 | 14 / 7 / 9 |
| **Median** | **45 / 47 / 50** | **13 / 8 / 10.5** |
| Hasty, one scout (`onescout,rush`) | 50 / 50 / — | 25 / 17 / — |

(A first run, before a review fix, let the rule commander call the
priority target after the fires lifted and onto squads within 100 m; it
read 45.5 / 7.5 and 49 / 10. Now the priority target is offered only
before the lift with every squad beyond `LIFT_AT_M`, and the doctrine
answers leave marks within 100 m of the squads alone, as the scripted
commander does. The `oldfire` control reproduced the morning both times.)

100 seeds a cell (±9). **The fire policy is not what holds the 2:1 down**:
all three are at 8–13%, where the old policy on the old allotment gave 29%.
It is the doctrinal allotment — a third of the rounds — at two to one, when
the attack is played through the questions. The scripted company's
standard measurement on the same allotment gives 25%; its plan (three
scouts, the company in dead ground, the doctrinal fire policy in code)
differs from the reference plans', not its fire rules. The 3:1 median is
in band under every policy.

## The stale tables on the new baseline, 2026-10-12

After decisions 91–94: the reference plans, the hasty attack and the raid,
each with the command its own entry records.

### The reference plans

`npm run jev-sim -- --scenario <id> --rule <variant> --seed 1000 --n 100`,
both tel assaults (A at 3:1 with `--n 200`), four jobs at a time.

| Plan | `--rule` | 3:1 now (2026-10-11) | 2:1 now (2026-10-11) |
|---|---|---|---|
| A calibrated | *(none)* | **65%** (57; 61 at 200) | **12%** (43) |
| A + flank | `flank` | 51% (40) | 16% (45) |
| B deliberate | `basefire,bound,holdshort` | 45% (45) | 6% (23) |
| E fire-heavy | `holdshort,prep` | **72%** (46) | 32% (38) |
| D flank | `basefire,holdshort,flank` | 31% (29) | 8% (19) |
| A + move up | `moveup` | 45% (29) | 14% (23) |
| B + move up | `basefire,bound,holdshort,moveup` | 34% (26) | 11% (21) |
| C hasty | `rush` | 41% (43) | 14% (35) |
| **Median** | | **45%** (41.5) | **13%** (29) |
| **Target (decision 68)** | | 40–55% | 20–35% |

The 3:1 median is in its band; **the 2:1 median is under it** (13%),
though the standard measurement's 2:1 is 25%. The difference is the
attacker's fire. **These plans' attacker is the rule commander answering
the typed fire question** (`askAttackerFire`): a mission on the best mark
offered whenever its mortars are free — the old policy, now with a third
of the rounds. The question set has no priority target and no reserve, so
decision 93's attacker plan cannot be expressed through it; the defender
here does fire by doctrine. So this table is "new allotment, old attacker
fire" — the cell that gave 9% at 2:1 in the standard measurement too —
and the 2:1's fall is that, not the rules. Bringing the fire question to
doctrine (a priority target, rounds held back) is a change to what Jev is
asked: a question for the author. (Done the same day: *The fire question
by doctrine*, above.)

E fire-heavy at 72% is over the 3:1 band: holding short under fire and
firing most missions first is the plan the new rules reward most.

### The hasty attack

| | 3:1 now (2026-10-11) | 2:1 now (2026-10-11) | History |
|---|---|---|---|
| Hasty, one scout (`onescout,rush`) | **50%** (22) | **25%** (32) | 15–35% |

At 3:1 the hasty attack is **over** history's 15–35%, and the gap to the
deliberate attack (A calibrated, 65%) is **15 points** against history's
20–35 — where it was about forty over. The same caveat: these are rule
commanders through the questions.

### The raid

`npm run scenario-sim -- --n 100 --scenario yokneamRaid`: **3%** (26% on
2026-10-11), **93% out of time**. Bisected: with decisions 91–93 all off
(`--flat-suppression --shell-amounts --legacy-fire-plan`) it is 26%,
exactly; the old fire plan alone gives 15%. Instrumented, 20 raids a
side: the raiders fire no rifle shot in either case (they fight by
grenade and assault inside the houses); on the old plan the militia
company — unrationed — fired **82** mortar missions at the nearest raider,
among its own houses, and the battles ended; on the doctrinal plan it
fires **19**, and 18 of 20 run out the clock. **The raid's 26% came
largely from the defender shelling the raid where it stood.** Without
that, what is left is backlog 23 — men in houses do not see each other —
which already left half the raids out of time before. Decision 87's 26%
is not reproducible on the new baseline; the raid waits on backlog 23.

## The explosives' share is a battalion figure, 2026-10-12

Rules decision 94 (the author): the 75% — decision 81's 60–80% band — is a
whole-war figure, relevant at battalion and above, where artillery and air
support will be added. **A company battle is no longer tuned to it**; its
explosives' share is reported only. The company targets are the two
attack bands, now both met (3:1 50%, 2:1 25%; below). Every "Target"
column of 60–80% on this page before this entry is that older reading.

## Mortars by doctrine: both attacks in band, explosives far below, 2026-10-12

Rules decision 93 ([mortar-allotment.md](mortar-allotment.md)): the 60 and
120 mm, two-tube sections, the tel battles re-based (attacker 2 × 60 mm,
eight missions of 10, and the battalion's 4 × 81 mm, twenty of 8;
defender 2 × 60 mm, eight of 10 — 80 / 160 / 80 rounds), and doctrinal
fire plans for both scripted sides. Standard measurement, 200 battles,
the same flags; the middle column isolates the allotment by playing the
old fire policy on it (`--legacy-fire-plan`):

| | Before (decision 92) | New allotment, old plans | **New allotment, doctrinal plans** | Target |
|---|---|---|---|---|
| telAzekaAssault (3:1) | 45% | 30% | **50%** | 40–55% |
| telAzekaAssault2 (2:1) | 36% | 9% | **25%** | 20–35% |
| yokneamUrban | 16% | 16% | **56%** | — |
| Explosives' share, 3:1 / 2:1 | 49% / 52% | 37% / 40% | **23% / 25%** | 60–80% |
| Attacker / defender down, 3:1 | 11% / 22% | 14% / 20% | **13% / 25%** | — |
| Turns (median), 3:1 / urban | 28 / 11 | 29 / 11 | **32 / 30** | — |

A cell is worth ±7. (A first run with the 60 mm at eight missions of 8
gave 45% / 9% on the doctrinal plans; FM 7-90's "seldom … any less than
five rounds for each mortar" set it at ten, which also leaves the
defender only three missions beyond its five held back — the 2:1's rise
to 25% is mostly that.) Read across:

1. **The allotment alone cuts the attack** — a third of the rounds, a
   lighter bomb: 3:1 30%, 2:1 9% on the old plans.
2. **Doctrinal plans give it back, and put both in band**: fire held for
   the assault and put on planned targets beats fire spent on every
   sighting, and a defender that keeps its FPF and priority rounds for
   them fires less at the approach.
3. **The explosives' share falls to 23–25%.** The company battles have no
   artillery; the author has since ruled the 75% a battalion-and-above
   figure (decision 94, above), so this is reported, not a miss.
4. **The urban test bed changed with the plans, not the allotment** (16%
   on the old policy either way; 56% on the new). The defender no longer
   fires a mission on every attacker it sees, which in the houses broke
   the attack in eleven turns; now the battle runs thirty. Decisions 75–78
   were measured on the old policy; this table is theirs to re-read.

## A shell's suppression as a chance: the 3:1 comes into band, 2026-10-12

Rules decision 92 ([indirect-suppression.md](indirect-suppression.md)):
FM 7-90's radii read as chances (0.9 / 0.5 / 0.1), a turn's rounds of a
mission combined as 1 − Π(1 − p), adding 0.5 × P × (100 − S). Standard
measurement, 200 battles, the same flags as below; the control is
`--shell-amounts`, which reproduces decision 91's figures exactly:

| | Amounts (control) | **Chances** | Target |
|---|---|---|---|
| telAzekaAssault (3:1) | 54% | **45%** | 40–55% |
| telAzekaAssault2 (2:1) | 36% | **36%** | 20–35% |
| yokneamUrban | 13% | **16%** | — |
| Explosives' share, 3:1 / 2:1 | 46% / 49% | **49% / 52%** | 60–80% |
| Attacker / defender down, 3:1 | 8% / 22% | **11% / 22%** | — |

A cell is worth ±7. **The 3:1 moved by 9 and is in its band**; the 2:1
did not move; urban and explosives moved within the noise.

Instrumented as before (40 battles, a scratch script, deleted): the 3:1
defence is pinned in **53%** of its contact turns (60% before), suppressed
in 12% (7%); of its pins, 805 by shells alone, 475 by shells and small
arms, 21 by small arms alone. **Shells still do the pinning, because
they keep coming**: twelve missions of a turn or two each land on most
turns of a 28-turn battle, and fire without end settles near 67 —
pinned — under the new rule as it should ("they only last as long as the
fires continue", ATP 3-21.90 1-12). What is left is the attacker's
*volume* of fire — the twelve missions and how the scripted company spends
them — not how a round counts. That is a scenario and fire-plan question,
not a rules one.

## Suppression by volume: right on the evidence, and not the lever, 2026-10-12

Rules decision 91 (the review: [small-arms-suppression.md](small-arms-suppression.md)).
A burst now suppresses 1.7 a man firing — a machine gun nine men's worth —
× the target's cover factor (full: 0.5 against rifles, 0.75 against a
machine gun), + 5 a hit, in place of a flat 10.

**In isolation it does exactly what it was calibrated to** (`npm run
suppression-pays`, 60 seeds, one dug-in squad):

| Base of fire, 200 m | Before | **Now** | CDEC |
|---|---|---|---|
| 1 rifle squad | 21 suppressed | **15** suppressed | ≈ 50% |
| 2 rifle squads | 44 pinned | **32** suppressed | |
| 3 rifle squads | 65 pinned | **48 pinned** | ≈ 90% |
| 2 machine gun teams | 45 pinned | **49 pinned** | |
| Equal squads, open against dug in | ×1.03–1.11 | **×2.2** the attacker worse off | |
| 2:1 on dug in, defender | 42 pinned | **29** suppressed | |
| 3:1 on dug in, defender | 65 pinned | **47** pinned | |

**In the battles it moves almost nothing.** Standard measurement, 200
battles, `--recon 3 --watch 1 --look 4 --wait-for-contact --aim 40
--scout-from vantage --wait-in dead-ground --target-first squads`; the
control is the same run with `--flat-suppression`, and it reproduces
2026-10-11's figures exactly, so nothing else drifted:

| | Flat (control) | **By volume** | Target |
|---|---|---|---|
| telAzekaAssault (3:1) | 56% | **54%** | 40–55% |
| telAzekaAssault2 (2:1) | 40% | **36%** | 20–35% |
| yokneamUrban | 14% | **13%** | — |
| Explosives' share, 3:1 / 2:1 | 46% / 48% | **46% / 49%** | 60–80% |
| Attacker / defender down, 3:1 | 8% / 22% | 8% / 22% | — |

All within ±7. **Why** — instrumented over 40 battles of the 3:1, every
turn either side was under direct fire (a scratch script, deleted):

| The defence (RED), in contact | Flat | By volume |
|---|---|---|
| Pinned | 58% of force-turns | 60% |
| Suppression notes received, indirect / direct | 46,488 / 1,346 | 47,866 / 1,386 |
| Pinned forces under shells alone (last two turns) | 900 | 948 |
| …under shells and small arms | 435 | 491 |
| …under small arms alone | 41 | **18** |

**The defence is pinned by the attacker's shells**, and the small-arms
rule only decides the 1–3% of pins that come from rifles alone — which it
does cut by half. The attacker is in the open in 99% of its turns in
contact and pinned in about 10%, mostly by the defender's shells too.

So the attack's edge does not come through small-arms suppression. The
picture it leaves: the guns keep the defence's heads down most of the
time, kill few of its men (it is dug in), and the attacker's rifles do
the killing on a pinned defence — which is the explosives share falling
and the attack succeeding together. **The next lever is indirect fire's
suppression**, which doctrine already says something about (ATP 3-21.9
B-36: "most effective when mortar fires first fall; as they continue,
their suppressive effects lessen"; FM 6-30: it "usually lasts only as long
as the fires are continued"). That is a ruling for the author.

## The stale tables re-run: the attack is now too strong, 2026-10-11

Everything measured before the line-of-sight targeting fix (`74a2dbc`) was
taken through a drill that aimed at marks it could not see. Re-run on the
corrected baseline, with the commands the entries themselves record.

### The standard measurement (200 battles, `--recon 3 … --target-first squads`)

| | Before | **Now** | Target |
|---|---|---|---|
| telAzekaAssault (3:1) | 41% | **56%** | 40–55% |
| telAzekaAssault2 (2:1) | 33% | **40%** | 20–35% |
| yokneamUrban | 18% | **14%** | — |
| Attacker down, 3:1 | 11% | **8%** | — |
| Defender down, 3:1 | 18% | **22%** | — |
| **Explosives' share of losses** | 66% / 65% | **46% / 48%** | **60–80%** |

At 200 battles a cell is worth ±7 points at 95%.

**Two bands are now broken the other way, and they are the finding:**

1. **The attack succeeds too often.** 3:1 is at 56% against a 40–55% band
   — on the edge at ±7 — and 2:1 at **40%** against 20–35%, which is over
   it. Independently, the reference plan *A calibrated* re-run at **200**
   seeds gives **61%** (it was 57% at 100, so that was not noise). Three
   months of work have been spent on an attack that could not reach its
   target; it now overshoots.
2. **Explosives have fallen out of their band**, 66% → **46%** against
   60–80%. This is the author's own guiding principle — explosives cause
   about **75%** of casualties in modern war (balance.md, *Fifth round*) —
   and it is the clearest signal of what the targeting fix changed: with
   direct fire actually working, rifles and machine guns do far more of
   the killing, and the shells' share falls.

The two are the same fact seen twice. The attacker's losses fell (11% →
8%) while the defender's rose (18% → 22%): the firefight now goes the
attacker's way, because a 3:1 attacker that can shoot wins a firefight at
3:1 — which parts 1–4 of *Does suppression pay?* predicted exactly.

### The urban test bed fell instead of rising

`yokneamUrban` went **18% → 14%**, the only measurement to move against
the attacker, and its explosives share is **97%** — almost untouched. A
fight among houses is decided by what comes through a window, and the
targeting fix buys an attacker little there: the lines of sight are short
and already known. Decisions 75–78 rest on this scenario and are **not**
invalidated by the fix; they are the one set that reads much as it did.
Its "down while waiting" is now **9 men**, against 2 and 3 on the tel —
worth a look on its own.

### The raid is unmoved, and the hasty attack is still where history puts it

| | Before | Now |
|---|---|---|
| `yokneamRaid` (decision 87) | 26% | **26%**, out of time 49% |
| Hasty, one scout (`onescout,rush`), 3:1 | 29% | **22%** |
| Hasty, one scout, 2:1 | 17% | **32%** |

The raid is **unchanged to the point**, which makes sense for the same
reason the urban test bed barely moved: it is fought inside houses at
close range. Decision 87's 26% stands.

History's hasty attack is **22% at 3:1 against history's 15–35%** — still
inside, and now further under the calibrated plan (61%) than the ten
points the fifty-seventh round recorded. The gap between a hasty attack
and a prepared one has widened to about forty points where history has it
at 20–35. **That is the third band now out**, and it points the same way
as the first two: reconnaissance and preparation are worth more than they
should be, because the firefight they set up is now decisive.

### What this asks of the author

The rules need tuning **down** for the attacker, not up — the opposite of
what every entry above this one was reaching for. The three bands out are
the 2:1 win rate, the explosives' share, and the hasty-to-deliberate gap,
and the most likely single cause is that **direct fire is now too
effective at the ranges a 3:1 attack can bring to bear**. The one lever
that would move all three together is the small-arms table's application
(never its figures — decision 7's rule), or the suppression a burst
delivers regardless of cover, which parts 3 and 4 of *Does suppression
pay?* already flagged as nearly cover-blind.

**Not re-run, and still stale**: the AI commanders (Jev 15%/5%, Haiku
5%/5%). The keys are in `.env` but no Node tool loads it, and running
them costs real API spend — the author's call, not a thing to start
unasked.

## The reference plans, re-run: the balance meets its targets, 2026-10-11

The eight reference plans on the corrected baseline — the first full set
since the line-of-sight targeting fix, the re-base, and the doctrine work.
`--rule` variants of `npm run jev-sim`, **100 seeds a cell from 1000**,
both tel assaults, four jobs at a time, about twelve minutes.

| Plan | `--rule` | 3:1 | 2:1 |
|---|---|---|---|
| A calibrated | *(none)* | **57%** | 43% |
| A + flank | `flank` | 40% | 45% |
| B deliberate | `basefire,bound,holdshort` | 45% | 23% |
| E fire-heavy | `holdshort,prep` | 46% | 38% |
| D flank | `basefire,holdshort,flank` | 29% | 19% |
| A + move up | `moveup` | 29% | 23% |
| B + move up | `basefire,bound,holdshort,moveup` | 26% | 21% |
| C hasty | `rush` | 43% | 35% |
| **Median** | | **41.5%** | **29%** |
| **Target (decision 68)** | | **40–55%** | **20–35%** |

**Both medians are inside their targets, for the first time.** The
project's own definition of balance is that *reasonable plans* land in the
targets (the author's guideline, 2026-10-01), and on that definition the
small-unit balance now holds. The previous full set had a 3:1 median of
about **30%**, under its band; the handoff has carried "under its 40–55%"
since 2026-10-03.

This is the clearest evidence yet that the recent run of pessimistic
conclusions was measuring the targeting bug and not the rules. Everything
built since then — the suppression gate, the firing position, fire teams,
the machine gun — was measured against a drill that could not shoot, and
the rules it was blaming were not at fault.

**What is worth reading, and what is not:**

- **The medians, not the cells.** At p ≈ 0.45 and 100 seeds a cell is
  worth **±10 points** at 95%. So 29% and 26% are not distinguishable,
  and neither are 43%, 45% and 46%. The median across eight plans is the
  robust number; a single row is a hint.
- **A calibrated at 57% is just over the top of the 3:1 band** (40–55).
  One cell, ±10, so it may be nothing — but it is the row to re-run at 200
  seeds before anyone tunes on it.
- **The plan ordering has changed.** The plain calibrated attack (A, 57%)
  now beats the deliberate one (B, 45%), and **both flanking plans are the
  weakest at 3:1** (A + flank 40%, D flank 29%). Before the fix, the plan
  that "beat the deliberate one" was fire and movement with full
  reconnaissance. Flanking costs turns, and a force that can now actually
  shoot gains less from going round than it loses in time.
- **Moving up is now the worst thing in the set** (A + move up 29%, B +
  move up 26%). Worth a look: `moveup` takes the company to an assault
  position before the firefight, which with working direct fire means
  closing into a defence that can shoot back before anything has suppressed
  it.
- ⚠️ `C hasty` here is `rush` with the rule's three scouts, **not** the
  one-scout hasty attack whose 29% was checked against history's 15–35%
  (the fifty-seventh round). The two are not comparable; the historical
  check needs its own re-run.

Not re-run yet, and now stale: the urban test bed, the force-quality
matrix, the AI commanders, and the raid. All of them predate the targeting
fix.

## The drill was aiming at a hillside, 2026-10-11

The two fixes the suppression work called for, made and measured — and a
third found while testing them, which turned out to be the one that
mattered.

**The bug: `pickTarget` never checked line of sight.** It took the nearest
enemy its *side* knew of, whether or not *this* force could see it. On
broken ground against a dug-in defence the nearest mark is usually the one
behind a fold, so `game.fire` refused the shot — `fired: false`, returned
and discarded — and the force stood there aiming at a hillside. Every
turn. The diagnosis came from printing, for one force at one turn:

```
BLUE-2-MG1  mg=y nearestKnown=312m reach=800 inReach=y los=y fired=n supp=23
```

In reach, line of sight, barely suppressed, and not firing. A force now
prefers a target it can actually see, and only falls back to the nearest
mark when it can see none.

### What each fix is worth

`telAzekaAssault`, 60 battles from seed 1000, the competent attacker's fire
and reconnaissance throughout:

| Configuration | Wins | Attacker down |
|---|---|---|
| **Plain script** — the new baseline, with the targeting fix | **17%** (was 10%) | 14% |
| Doctrinal, no gate | 13% | 9% |
| Doctrinal + gate, **with** the base-of-fire firing position | **15%** | 9% |
| Doctrinal + gate, without it | 10% | 10% |
| Rung A entire (the above plus rear security) | 7% | 9% |

- **Aiming at what you can see is worth 7 points to every drill** (10% →
  17% on the plain script). It is not a doctrine change at all; it is a
  bug that doctrine's instrumentation found.
- **A base of fire placed for fields of fire is worth 5 points** (15% vs
  10%), and only bites once a platoon is actually tasked `support` — which
  the scripted company does only under the suppression gate. ATP 3-21.8
  para 3-102 earns its place.
- **`scoutsSupport` measured as no change at all.** The scouts hold their
  fire while the company holds, and by the time it is released they are
  not what is binding. The field is implemented and off; it is not wrong,
  it is just not the lever.
- **Rear security still costs 8 points** (15% → 7%), for the reason
  already recorded: it withholds a platoon against a threat the game does
  not model.

**Where this leaves the doctrinal attack**: 15% against the plain script's
17%, where before these fixes it was 5% against 10%. Doctrine is now within
noise of our own tuned drill instead of half its worth — which is the first
time that has been true. Decision 68's target is still 40–55%, so the
distance left is a rules question; but it is no longer being measured
through a drill that could not shoot.

## Does suppression pay? Yes — and the attacker never fires, 2026-10-11

The open question from the doctrine work, measured in isolation rather than
through a battle: `npm run suppression-pays` (tools/suppression-pays.ts).
Four parts, and the answer turns over between the third and the fourth.

**1. Suppression pays.** A dug-in squad firing at eight men in the open,
300 rounds a cell, research figures — what its fire costs the attacker:

| Range | Unsuppressed | Suppressed | Pinned |
|---|---|---|---|
| 100 m | 0.493 men a turn | 0.350 (×0.71) | 0.257 (**×0.52**) |
| 200 m | 0.313 | 0.257 (×0.82) | 0.077 (**×0.24**) |
| 300 m | 0.140 | 0.113 (×0.81) | 0.057 (**×0.40**) |

Pinning a defender cuts its fire to a quarter or a half. The bet every
doctrinal drill makes is a good one.

**2. The attacker can impose it.** Suppression halves every turn
(`resolveMorale`, step 8), so a sustained input of X settles at about 2X,
and pinned is 40. Suppression held on one dug-in squad, 60 seeds:

| Base of fire | 200 m | 400 m | 600 m |
|---|---|---|---|
| 1 rifle squad | 21 suppressed | 20 suppressed | 0 |
| 2 rifle squads | **44 pinned** | **41 pinned** | 0 |
| 3 rifle squads | **65 pinned** | **62 pinned** | 0 |
| 2 machine gun teams | **45 pinned** | **43 pinned** | **41 pinned** |

Two squads pin. Machine guns pin from 600 m, where rifles cannot reach at
all — decision 90 earning its place.

**3. At equal numbers the firefight is symmetric**, which is as it should
be: one side dug in, one in the open, both firing, and the attacker comes
out only ×1.03–1.11 worse. (Worth knowing why it is so close:
`SUPPRESSION.directFire` is a flat 10 for a burst "hit or not", and only
the 5-a-hit part is reduced by cover, so **cover barely protects against
suppression**.)

**4. And the odds buy it decisively.** The same exchange at real odds:

| Odds | Range | Attacker's suppression | Defender's |
|---|---|---|---|
| 1:1 | 200 m | 22 | 21 |
| 2:1 | 200 m | 10 | **42 pinned** |
| **3:1** | 200 m | **6 none** | **65 pinned** |
| 3:1 | 400 m | 7 none | **62 pinned** |
| 9:3 | 200 m | 6 none | **65 pinned** |

At 3:1 the attacker pins the defence while staying unsuppressed itself.
**Every part of the mechanism works.**

### So why does the doctrinal attack lose?

Because it never fires. Instrumented through a real `telAzekaAssault`
battle, the doctrinal drill, counting BLUE's 14–15 live forces each turn:

```
t 8 lead 334m | BLUE firing  0/15 canSee 4 inRange 6 suppressed 0 | RED pinned 0
t15 lead 349m | BLUE firing  0/14 canSee 3 inRange 5 suppressed 6 | RED pinned 4
t19 lead 365m | BLUE firing  0/14 canSee 2 inRange 5 suppressed 5 | RED pinned 0
```

**Zero of fourteen forces fire, turn after turn**, and the lead force never
closes — it sits at 350 m and drifts *back* to 365. The suppression RED
does take is from mortars, and it decays. Meanwhile four to six BLUE forces
are suppressed, by a defence whose machine guns now reach 800 m.

The two halves of the cause, and neither is a rules defect:

1. **The base of fire is sitting where it cannot see.** `waitIn:
   "deadGround"` sends the waiting platoons to `nearestDeadGround`, which
   optimises for concealment — and dead ground is *by definition* ground
   with no line of sight to the objective. Three to six forces are in
   range and cannot see; the drill never gives them a target. ATP 3-21.8
   para **3-102** is explicit about what a base of fire needs: "positions
   that afford the best possible cover and concealment, **a clear view, and
   clear fields of fire**". We are choosing on the first half and ignoring
   the second.
2. **The only forces that can see are the scouts, and scouts hold their
   fire** (decision 52). `CompanyOrders.scoutsFire` exists for exactly this
   — the scouts give a base of fire once the company goes in — and the
   scripted company never sets it.

So the attacker is blind where it is armed and disarmed where it can see,
and a defender with an 800 m gun shoots it to a standstill at 350 m, which
is outside the attacker's own 300 m `attackFireRange`.

**This is a drill fault, not a rules fault**, and it is the best news the
doctrine work has produced: the three rules candidates recorded below are
not needed to explain the result. The two fixes to try, in order:

- Place a supporting platoon for **fields of fire** rather than
  concealment. `bestVantages` in `deadGround.ts` already finds positions
  that see a target — it is what the scouts' observation points use.
- Set **`scoutsFire`** once the company is released, as the field it was
  written for intends.

Neither has been measured yet. Both are small.

## ⚠️ RE-BASED 2026-10-11: every table below this is on the old order of battle

Rules decision 90 gave each platoon its **weapons squad** — two machine gun
teams of three men, firing to the published 800 m (ATP 3-21.8, App. C).
The scenario specs were changed and regenerated, so **every measurement
recorded before this line was taken on an order of battle that no longer
exists** and must not be compared with one taken after it.

Both sides gained them at the doctrinal rate, which is why the ratios the
scenarios are named for survive exactly:

| Scenario | Fighting men before | After | Ratio |
|---|---|---|---|
| `telAzekaAssault` | 72 v 24 | **90 v 30** | 3.00, unchanged |
| `telAzekaAssault2` (2:1) | 48 v 24 | **60 v 30** | 2.00, unchanged |
| `telAzekaCompany` | 72 v 46 | 90 v 58 | 1.57 → 1.55 |
| `telAzeka` | 24 v 22 | 30 v 28 | 1.09 → 1.07 |
| `yokneamIllit` | 24 v 14 | 30 v 20 | 1.71 → 1.50 |
| `yokneamUrban` | 72 v 24 | **90 v 30** | 3.00, unchanged |

**`yokneamRaid` was deliberately left alone.** Its brief is a special force
raiding *בלי סיוע אש*, without fire support, against a militia; neither a
special-operations element nor an irregular militia carries a doctrinal
weapons squad, so giving it one would have contradicted the scenario.

Two things the re-base forced, and both were caught by the suite rather
than noticed:

- **Every prepared defender's facing had to be recomputed.** `facing` is
  the bearing from a position to the attacker's start line, and the start
  line is the mean of the attacker's forces — which moved when BLUE gained
  machine gun teams. `scenarioFacing.test.ts` failed on four scenarios
  until the specs were recomputed.
- **A machine gun team placed at a platoon's centre broke the Tel Azeka
  layout.** The saddle is deliberately dead to every RED position, and a
  team at the centroid could see it. They are placed 20 m from a squad of
  their own platoon instead, so they share that squad's sight lines.

### The re-based standard measurement

60 battles a scenario from seed 1000:

| Attacker | telAzekaAssault | telAzekaAssault2 | Out by HE | Down while waiting |
|---|---|---|---|---|
| Bare defaults | 0% | 2% | 56 / 53% | 0 |
| **Plain script** (the new baseline) | **10%** | **12%** | 60 / 61% | 0 |
| Doctrinal: fire teams + machine guns | 7% | 2% | 84 / 83% | **3 / 2** |
| Rung A entire (+ gate, + rear security) | 5% | 0% | 86 / 88% | 3 / 2 |

**The machine gun helps the defence more than the attack, which is the
machine gun's whole history.** Three readings, all pointing the same way:

- The attacker now loses a median **3 and 2 men before it even goes in**,
  where it lost none before. A prepared defender with an 800 m gun reaches
  the whole approach.
- The defender's own losses rose under the plain script (11% → 14%) and its
  share of losses to explosives *fell* (74% → 60%): both sides are killing
  more with bullets, and the defence does it better from a hole.
- Battles are shorter — median 33 → 29 turns under the doctrinal drill.
  They are decided sooner, and against the attacker.

So the 3:1 attack sits at **5–10%** against decision 68's target of
**40–55%**, and the gap has widened rather than closed. The three rules
candidates recorded below are unchanged and now matter more; a fourth
joins them: **a prepared defence with machine guns may simply be too
strong at range**, which is testable by measuring the approach's cost
against `machineGuns.range`.

## Detection and concealment (rules decision 12)

[`src/engine/data/concealment.ts`](../src/engine/data/concealment.ts)

| Figure | Value | Whose | What it does |
|---|---|---|---|
| `OBSERVATION.stationaryBonus` | **+10%** | author | A force in position observes continuously and is not distracted by its own movement. Makes a defender see an attack coming. |
| `OBSERVATION.runningExposure` | **+10%** | ours | How much easier a running force is to find. The author gave the direction only. |
| `OBSERVATION.contactExpiryTurns` | **3 turns** | author | A contact nobody refreshes falls off the map. |
| `COVER_CONCEALMENT.partial` / `.full` | **-10% / -20%** | ours | How much harder cover makes a force to find. The author gave the direction only. |
| `DIG_IN.startsAfterTurns` | **3 turns** | author | Stationary turns before a force in the open starts digging. |
| `DIG_IN.turnsPerLevel` | **2 turns** | author | Work per level of protection, capped at "behind cover". |
| `CAMOUFLAGE.perStep` / `.turnsPerStep` / `.max` | **-10% / 2 turns / -50%** | author | Camouflage accrues while the force stays put, and is lost the moment it moves. |
| `CAMOUFLAGE.floorIsConcealedChargeChance` | **on** | author | A camouflaged force is never harder to find than a buried charge (30% walking, 5% running, inside 20 m). Without it, full camouflage made a force literally unfindable. |
| Scout beats the floor | **by its own bonus** | author | So looking properly stays the answer to a camouflaged position. |
| `SCOUTING.detectionBonus` | **+10%** | ours | What scouting is worth. The author gave the direction only. |
| `SCOUTING.maxGait` | **normal** | author | A scouting force walks. |

**Interactions worth knowing before tuning any of these.**

- The hidden band's base is **30%**, and the camouflage floor is that same
  figure — so at full camouflage, cover and camouflage cancel an observer's
  bonuses and no more. Lower the floor and a camouflaged position becomes very
  hard to find again; raise the scouting bonus and scouts become the only way to
  find one.
- Hidden means *stationary*, so a defender that never moves is only findable
  inside **20 m**, by fire, or by a UAV. That is the single biggest lever on how
  an attack plays: it is why the demo's BLUE advances blind.
- Digging in reaches full cover at **7 stationary turns**. A demo battle runs
  4–6 turns, so in practice only a force that started in cover ever has it.

## Sectors of observation (rules decision 14) — settled, not open

[`src/engine/data/concealment.ts`](../src/engine/data/concealment.ts)

Listed for completeness rather than for tuning: the document has no sector rule
at all, so every figure here was invented — but the author settled the shape
*and* the sizes on 2026-08-16, so none of it is awaiting a verdict the way
decision 12's `tentative` figures are.

| Figure | Value | Whose | What it does |
|---|---|---|---|
| `OBSERVATION_SECTOR.attentionBudget` | **13.5 %·°** | author | Divided by the arc's width: **+23% at 60°, +15% at 90°, +8% at 180°**. |
| `OBSERVATION_SECTOR.outsidePenalty` | **-20%** | author | Flat, whatever the width — the cost of looking elsewhere. |
| `OBSERVATION_SECTOR.maxBonus` | **+30%** | author | However thin the arc is drawn, watching it is never a certainty. |
| `OBSERVATION_SECTOR.defaultWidth` | **90°** | author | The frontage a sector covers unless narrowed or widened. |

**The one interaction to preserve if any of these ever moves.** The bonus is
divided by the width and the penalty is not, which is the only thing making the
width a decision. An earlier cut paid a **flat** bonus at every width, and the
widest arc then dominated every narrower one outright — widening only converted
a penalised direction into a bonused one, so the control existed solely to
punish a player for using it. Any change that decouples the bonus from the width
brings that back. Two guards are already in the data: a **360° arc is worth
zero** (otherwise it collects the bonus everywhere with no ground outside to pay
the penalty) and the sector **raises the camouflage floor but never lowers it**
(otherwise a running observer facing away has a floor of exactly zero, and
decision 12 says a camouflaged force can never be impossible to find).

## What a player is told (rules decision 13)

[`src/app/debriefText.ts`](../src/app/debriefText.ts) — `casualtyReport`

| Figure | Value | Whose |
|---|---|---|
| Casualty bands | **0 / 1–2 / 3–5 / 6+** → `ללא נפגעים שנצפו` / `נפגעים בודדים` / `מספר נפגעים` / `אבידות כבדות` | ours (that reports are banded is ✅; where the bands fall is not) |
| "No observation" line | `N יורים ב-X% — ללא תצפית על המטרה` | ✅ author, decision 13 | Fire at a force the side held no contact on: its own shooters and chance, no effect. The wording, not a number — but it is the one place the disclosure line is visible to a player, so keep it saying nothing about the target. |

Two properties to keep in mind if these move: the bands are **honest** (a player
is told less, never told something false), and they apply to the live combat log
during play as well as to a per-side debrief. The umpire's view is exact and is
where the tally belongs.

## Elevation and objects (rules decision 15)

[`src/engine/data/terrain.ts`](../src/engine/data/terrain.ts)

The author settled the shape on 2026-09-06 and said of every figure "we will
tweak later when we get to balancing — write it down". So: written down.

| Figure | Value | Whose | What it does |
|---|---|---|---|
| `EYE_HEIGHT.infantry` | **1.5 m** | author (tentative) | Where a standing force sees from, and how tall it stands to be seen. |
| `EYE_HEIGHT.vehicle` | **2.5 m** | author (tentative) | A tank looks out of its hatches, and is that much easier to see over a rise. |
| `EYE_HEIGHT.fullCover` | **0.5 m** | author (tentative) | A force in full cover keeps its head down: harder to see over a crest, sees less over it. The cost digging in never had. |
| Sight is binary and symmetric | **on** | author (tentative) | No hull-down or partial-defilade state; whoever can see can be seen. |
| `OBJECT_COVER` | **building full / wall partial / tree partial** | author (tentative) | The cover a force takes from what it stands in or against. |
| `OBJECT_COVER_REACH_M` | **3 m** | ours | How near counts as "against" — the reach that gives a force an object's cover, and that marks the object as its own on a sight line. |
| `OWN_OBJECT_SIGHT_M` | **6 m** (twice the reach) | ours | How far along its line a force ignores its own object's faces: both faces of the wall it lies behind, never the far wall of the building it stands against. A force deep inside a large building therefore cannot see out past a wall more than 6 m off — a windowless reading, his to change. |
| `OBJECT_HEIGHT_M` | **building 6 / wall 1.5 / tree 4 m** | ours | What an object blocks when the map gives it no height of its own. |
| `LOS_SAMPLE_STEP_M` | **5 m** | ours | How finely the ground is sampled along a line; objects are tested exactly. |

**Settled 2026-09-06 (he picked from our suggestions; figures tentative):**

| Figure | Value | Whose | What it does |
|---|---|---|---|
| `SLOPE.climbCostPerMetre` | **5 m** of the bound per metre climbed (decision 61, 2026-09-30; **8**, Naismith, before — an older recording replays at 8); descent free | author | Makes the high ground cost what it is worth. A 10% slope costs 1.5 m of budget per metre, so a walking bound uphill is ~33 m, not 50 (28 m at 8). Tobler gives 4–6 for a bound (validation.md). |
| `SLOPE.vehicleMaxGradeDeg` | **30°**, up or down | author (tentative) | A vehicle refuses a steeper bound, descending as well as climbing; a standing order across such a patch reports `grade too steep` every turn until replaced, since an order stands until it is. Infantry takes anything. On the demo map about one 50 m bound in 500 exceeds it. |
| Height and hit chance | **none, for now** | author | The sight lines already reward height; the alternative kept on file is +10% additive for a shooter ≥ 10 m above its target. Revisit at balance. |

**Interactions to keep in mind.**

- Eye height and cover are one rule read twice: full cover *lowers* the eye.
  Change `EYE_HEIGHT.fullCover` and both the protection and the blindness of a
  dug-in force move together — which is the point.
- The demo's dead ground is measured: BLUE-2 running straight at RED-1's
  position from the northern low ground was seen by nobody on turn 1 at 176 m
  (**0/200 seeds**, inside the 300 m band) and by someone on turn 2 at 76 m
  (**200/200**, RED-1 itself in 185). Change the eye heights and re-measure.
- Object cover is taken at placement and at upkeep, and **outlives the object
  until upkeep**: a force that leaves a building and runs keeps the building's
  full cover — and its 0.5 m eye — for that turn's fire phase. That is the
  dig-in shape (decision 12 clears at upkeep) applied to a thing more
  conspicuous than a scrape; worth revisiting with the eye heights.
- A recording carries its ground. Replaying an older, groundless recording on a
  map with ground is not a thing the code does — it replays flat, as played.

## Rules the document is silent on

| Figure | Value | Whose | Where |
|---|---|---|---|
| Smoke screen radii | **25 / 50 / 100 m** (grenade / mortar / artillery); rifle-grenade smoke **10 m, 1 turn**, smaller than a pot (since 2026-10-20) | ours, decision 9; smaller ✅ author, the 10 m ours, decision 97 | [`data/smoke.ts`](../src/engine/data/smoke.ts) |
| A smoke grenade's throw | **35 m** from a man of the side (rifle-grenade smoke: the rifle grenade's 100 m from infantry with a rifle grenadier, a launcher per four men still fighting) | TC 3-23.30 (2021) app. B, the M18 standing; ✅ author, decision 97 | [`data/smoke.ts`](../src/engine/data/smoke.ts), `Game.requireThrower` |
| Charge trigger radius | **10 m** of the path walked | ✅ author, decision 10 | [`combat/mines.ts`](../src/engine/combat/mines.ts). Keep it **below** the 20 m search band: the gap between the two is the ground where a walking force finds a charge without treading on it, which is the only thing its 30% roll buys. Raise it to 20 m and the search stops being a hedge and becomes the sole guard. |
| Assault reach | **25 m** | ✅ author, decision 11 | [`combat/assault.ts`](../src/engine/combat/assault.ts) |
| Grenades per assault | **0–3 a man asked, no more than he carries** (since decision 127) | ours, decision 11; the stock ✅ author, decision 127 | UI; `Soldier.grenades` |
| Indirect fire | **one mission + one screen per side per turn** | ✅ author, decision 8 | UI limit over an engine that models `roundsPerTurn`. Correct *for the platoon-leader slice* — a platoon commander calls for fire, he does not own a battery. Replaced by a real battery unit at battalion and above (backlog 3), so retune this only within the current echelon. |
| Laying a charge in play | **2 turns** of work | ✅ author, decision 16 | [`data/engineering.ts`](../src/engine/data/engineering.ts). "Tentatively 2 turns" — his word, 2026-09-16. What the turns *cost* was ours and is now his (confirmed 2026-09-16): a turn in which it moves, fires, **is hit** or is neutralised loses the work outright rather than banking it, and starting the work replaces the force's standing order. Shorten the work and a charge becomes a routine move; let the work be banked across interruptions and the cost stops being two quiet turns at all. Since decision 127 a stock: **2 a force, the scenario's if it says** (`chargesCarried`), as breaching charges — no longer unbounded. |
| Breaching charges a breach squad carries (`BREACHING_CHARGES_EACH`) | **2** | ⚠️ ours, decision 125 | Doctrine gives no number (ATP 3-06.11 (2024), para 6-107: sized "to breach many doors based on the size of the objective"); a scenario sets its own (`GameOptions.breachingCharges`). A charge lost with the work is spent; one called off while the work still stands, or never set because the house fell or was breached meanwhile, goes back. |
| Breach squads a side may name (`SQUADS_A_PLATOON`) | **one for every 3 squads** | ⚠️ ours, decision 125 | "One a platoon", with no platoons in the engine: the US rifle platoon's three squads. |
| A man's load (`BASIC_LOAD`) | **210 rounds, 2 grenades**; an M240 team's **825** split over its crew; a squad's **21 × 40 mm a launcher** and **2 rockets** | doctrine's example load (ATP 3-21.9 (2025) fig 6-8, TC 3-21.76 (2025) table 2-9), ✅ author per man, decision 127; ⚠️ ours: every man of a rifle squad a rifleman, the belts split by crew | [`data/ammunition.ts`](../src/engine/data/ammunition.ts) |
| Rounds a turn of fire (`ROUNDS_A_TURN`) | **15** a rifleman, **100** an M240 shared by its crew | sustained rates, TC 3-22.9 (2016) 8-18, ATP 3-21.8 (2024) table C-8; ⚠️ ours: a turn of fire as a minute of it | the one figure that decides how soon a force runs low |
| Conserving (`CONSERVE`) | below **half** its load a force fires **half** its men, those holding most; all within **100 m** and in an assault | ✅ author, decision 127; ⚠️ ours: 100 m, which half | 33–61% of the tel's forces conserve at some turn (below) |
| Caches and bearers (`RESUPPLY`) | defender: a squad's load at each squad's position and alternate, **automatic**; attacker: **1 a platoon, 3 loads, within 100 m**; bearers **1 a platoon, 3 loads, walk while loaded**; drawn within **25 m**, holding still, neither firing nor fired on; a squad's load is **9 men's** | ✅ author, decision 127; ⚠️ ours: the sizes, 100 m, 25 m, 9 men | doctrine gives no number (ATP 3-21.8 (2024) 5-74, ATP 3-06.11 (2024) 4-38) |
| Who may lay one in play | **an insurgent or special force** | ✅ author, decision 16 | A `canLayCharges` flag the scenario sets, until force *types* arrive with echelon scaling (backlog 3). The demo gives it to RED-1 so the rule can be played — ⚠️ ours, and one line to delete when types land. |
| Covering-fire sampling step | **5 m** along the bound | ours, decision 18 | [`combat/covering.ts`](../src/engine/combat/covering.ts). How finely a bound is walked looking for the first place a covering force could shoot. It is an occlusion question, not a cover one: a gap between two objects narrower than 5 m can be stepped over by the sampler, so a mover can cross a narrow slot unshot. Smaller is more faithful and costs a sight test per step. |
| Fog-of-war fallback radius | **300 m** (`SPOT_RANGE_M`) | ours | [`app/hotseat.ts`](../src/app/hotseat.ts) — only used when `trackIntel` is off |
| What-if runs | **20** | ours | [`app/whatIf.ts`](../src/app/whatIf.ts) — a UI choice, not a rule |

## Morale and suppression (rules decision 19)

**The whole section is ours.** The document has no morale; the author gave the
shape on 2026-09-22 — six traits of 1–10, leadership as INT + WIS + CHA, a
starting pool between the scenario's minimum and 100, a live leader bonus up
to battalion, the 50 / 30 / 10 thresholds, a separate suppression layer, states
on screen, hard and capped recovery, charisma ÷ 2 as the fallback — and every
magnitude below filled it in. All of it lives in
[`data/morale.ts`](../src/engine/data/morale.ts).

| Figure | Value | Whose | What it does |
|---|---|---|---|
| Thresholds | **50 / 30 / 10** | author | Wavering (tested every few turns) / shaken (every turn) / broken. |
| Fallback bonus | **charisma ÷ 2** | author | Out of every leader's reach. |
| Leadership | **INT + WIS + CHA** | author | Leaders only. |
| `TRAIT_DICE` | **⌈(d10 + d10) ÷ 2⌉** | ours | Traits 1–10, mostly average. |
| `MOTIVATION_FLOOR` | **40 / 50 / 60 / 70 / 85** | ours | The scenario's minimum, by motivation (poor → fanatic); the pool is the mean of two draws from there to 100. |
| `EXPERIENCE` | **−10 / 0 / +10 / +15** to tests; suppression **×1.25 / 1 / 0.8 / 0.7** | ours | Green → elite. |
| `WAVERING_TEST_INTERVAL` | **3 turns** | ours | The author's "every few turns". |
| `TEST` | pass on d100 ≤ **E + 30 + 2 × WIS** + experience | ours | ~90% at 50, ~70% at 30 for an average man. |
| `EVENT_TEST_LOSS` | **12** | ours | A turn that costs a man this much tests him at once. |
| `HEROIC` | d100 ≤ **2 × luck**; **3 turns**; +10 pool; squad +5; aim ×1.25 | ours | A failed test turned to heroism. |
| `LEADER_BONUS` | leadership **÷ 3**, halved per link, **±15** cap | ours | The live chain-of-command bonus. |
| `LEADER_REACH_M` | **300 / 500 / 1000 m** | platoon and company from the פו"ש table; battalion ours | How far a commander's bonus carries. |
| `FALLBACK_RADIUS_M` | **50 m** | ours | Who counts as "closest" for the fallback. |
| `LOSS` | fired on **1**, shelled **5**, hit **6**, comrade hit **1**, comrade down **6**, friend nearby down **2**, squad leader down **15**, commander down **10**, flanked **8**, outnumbered **3**, enemy armour **4**, friends broke **8**, comrade broke **4**, rout **10**; cap **30**/turn | ours | What a turn takes from a man. |
| `GAIN` | drew blood **3**, put a force out **6**, quiet **2**, rest **4**, own armour beside **1** | ours | Never past the ceiling. |
| `PERMANENT_LOSS_SHARE` | **½** | ours | Share of every loss that lowers the ceiling for good. At ceiling ≤ 10 a man is dry. |
| `RALLY` | **2 × leadership** + experience − **15** per earlier rally − **20** under fire; commander within **50 m**; back to **20 + leadership ÷ 2** | ours | "Hard", the author's word. ~33% for an average leader, once. |
| `CORNERED_M` | **50 m** | ours | Twice the assault range: break here and surrender. |
| `ROUT_DISTANCE_M` | **200 m** | ours | How far a force with no commander runs. |
| `FORCE_BREAK_SHARE` | **½** | ours | Broken + down; the document's own attrition fraction. |
| `SIDE_BREAK_SHARE` | **⅔** | ours | The side's breaking point. |
| `SUPPRESSION` | burst **10 + 5/hit**, MG **×1.5**, RPG **15 (+15 hit)**, shells **25**, charge **20**, assault **30**; max **100**; suppressed **15**, pinned **40**; halved every turn | ours | The fast layer. |
| `SUPPRESSION_EFFECT` | suppressed aim **×0.75**, nerve **−5**; pinned **×0.5**, **−10** | ours | |
| `STATE_ACCURACY` | wavering **×0.9**, shaken **×0.75** | ours | Morale changes performance. |

**Measured, 2026-09-22** (300 seeds, two squads trading rifle fire at 150 m,
command groups 200 m back): without morale the loser is neutralised at a median
turn 12 (p10 9, p90 16), 4.1 men down; with it, median turn 11 (p10 7, p90 14),
**273/300 routs**, 2.3 down and 2.5 broken. A sustained MG at 150 m: turn 4
either way, 124/300 routs. **The first cut priced every 1d4 hit as a serious
wound and routed squads at turn 7 with 0.9 men down** — morale out-killing the
dice. That ratio is the thing to re-measure after any change to `LOSS`.

## The balance harness: 2,400 battles, 2026-09-22

`npm run balance` plays headless battles between **Western (NATO-organised)
forces** and prints the table below. The harness is
[`src/sim/balance.ts`](../src/sim/balance.ts) (checked by the suite), and the
runner is [`tools/balance-sim.ts`](../tools/balance-sim.ts). Its options are
listed at the top of the runner. **Rerun it after any change to a number on this
page.**

**The forces.**
- Squad: 9 men.
- Platoon: 3 squads, a 6-man weapons squad and a 3-man HQ, 36 men.
- Company: 3 platoons, a 5-man HQ and one 60 mm mortar mission a turn, 113 men.

The weapons squad fires small arms, because the document's table is
נק"ל\מקלעים.

**The doctrine** is a script, not a player:
- Out of contact, everyone advances.
- In contact, half the force bounds while the other half is the base of fire.
- Every force fires at the nearest enemy its side knows of, and assaults inside
  25 m.
- Command groups follow 80 m behind their forces.
- A defender holds a prepared position (partial cover, digging in from there)
  and covers its front (חיפוי) when nothing is in reach.

Fog of war and C2 are both on. The ground is **flat and open**, so what is being
measured is the rules alone, played plainly: no smoke, no flanking, no use of
ground.

**The fights.**
- `meeting`: mirror forces advance on each other.
- `attack3`: about 3–4:1 on a prepared position — a squad on a fire team (9 v 4),
  a platoon on a squad (36 v 9), a company on a platoon (113 v 36).
- `attack2`: about 2:1 — 9 v 5, 36 v 18, 113 v 72.
- `attack1`: 1:1.

Each cell is 100 battles, seeds 1000–1099.

**How a battle ends.**
- `broke`: the loser's side broke.
- `wiped`: every one of its units is out, the game's own rule.
- `fightersGone`: every fighting force is out but a command group lives — see
  finding 4.
- `both`: both sides went in the same step, a draw.

| Kind | Echelon | Morale | Men (B v R) | BLUE / RED / draw | Endings | Turns, median (p10–p90) | Loser down | Winner down | Routs | Surrenders | Heroes | Rallied | Pinned share |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| meeting | squad | on | 9 v 9 | 49% / 43% / 8% | broke 92, both 8 | 11 (8–13) | 35% | 11% | 0.51 | 0.44 | 0.64 | 0.21 | 27% |
| meeting | squad | off | 9 v 9 | 56% / 43% / 1% | wiped 99, both 1 | 12 (9–15) | 61% | 25% | 0.00 | 0.00 | 0.00 | 0.00 | 0% |
| meeting | platoon | on | 36 v 36 | 30% / 67% / 3% | broke 97, both 3 | 10 (9–11) | 36% | 20% | 0.11 | 1.59 | 1.20 | 0.09 | 62% |
| meeting | platoon | off | 36 v 36 | 40% / 59% / 1% | fightersGone 98, wiped 1, both 1 | 11 (10–14) | 59% | 35% | 0.00 | 0.00 | 0.00 | 0.00 | 0% |
| meeting | company | on | 113 v 113 | 53% / 35% / 12% | both 12, broke 88 | 10 (10–11) | 32% | 24% | 4.83 | 2.55 | 3.29 | 1.93 | 71% |
| meeting | company | off | 113 v 113 | 55% / 42% / 3% | both 3, fightersGone 97 | 17 (15–20) | 73% | 64% | 0.00 | 0.00 | 0.00 | 0.00 | 0% |
| attack3 | squad | on | 9 v 4 | 96% / 4% / 0% | broke 100 | 15 (13–18) | 35% | 2% | 0.46 | 0.15 | 0.23 | 0.09 | 5% |
| attack3 | squad | off | 9 v 4 | 100% / 0% / 0% | wiped 100 | 15 (12–19) | 65% | 4% | 0.00 | 0.00 | 0.00 | 0.00 | 0% |
| attack3 | platoon | on | 36 v 9 | 100% / 0% / 0% | broke 100 | 12 (11–13) | 36% | 0% | 0.53 | 0.23 | 0.31 | 0.20 | 55% |
| attack3 | platoon | off | 36 v 9 | 100% / 0% / 0% | wiped 100 | 13 (12–14) | 65% | 1% | 0.00 | 0.00 | 0.00 | 0.00 | 0% |
| attack3 | company | on | 113 v 36 | 100% / 0% / 0% | broke 100 | 11 (11–12) | 34% | 8% | 2.59 | 0.01 | 1.30 | 0.88 | 64% |
| attack3 | company | off | 113 v 36 | 100% / 0% / 0% | fightersGone 62, wiped 38 | 13 (12–14) | 60% | 13% | 0.00 | 0.00 | 0.00 | 0.00 | 0% |
| attack2 | squad | on | 9 v 5 | 86% / 11% / 3% | broke 97, both 3 | 17 (14–21) | 44% | 6% | 0.59 | 0.12 | 0.23 | 0.17 | 6% |
| attack2 | squad | off | 9 v 5 | 97% / 3% / 0% | wiped 100 | 17 (15–21) | 69% | 10% | 0.00 | 0.00 | 0.00 | 0.00 | 0% |
| attack2 | platoon | on | 36 v 18 | 100% / 0% / 0% | broke 100 | 15 (14–16) | 41% | 4% | 0.75 | 0.21 | 0.74 | 0.47 | 37% |
| attack2 | platoon | off | 36 v 18 | 100% / 0% / 0% | wiped 100 | 16 (15–17) | 66% | 10% | 0.00 | 0.00 | 0.00 | 0.00 | 0% |
| attack2 | company | on | 113 v 72 | 21% / 74% / 5% | broke 95, both 5 | 15 (14–16) | 27% | 22% | 8.80 | 0.03 | 3.96 | 3.83 | 55% |
| attack2 | company | off | 113 v 72 | 53% / 43% / 4% | fightersGone 75, both 4, wiped 21 | 21 (19–23) | 71% | 57% | 0.00 | 0.00 | 0.00 | 0.00 | 0% |
| attack1 | squad | on | 9 v 9 | 15% / 81% / 4% | broke 96, both 4 | 18 (15–22) | 27% | 8% | 0.93 | 0.09 | 0.38 | 0.49 | 8% |
| attack1 | squad | off | 9 v 9 | 19% / 80% / 1% | wiped 99, both 1 | 22 (18–25) | 58% | 21% | 0.00 | 0.00 | 0.00 | 0.00 | 0% |
| attack1 | platoon | on | 36 v 36 | 1% / 99% / 0% | broke 100 | 17 (15–18) | 26% | 15% | 1.85 | 1.20 | 1.45 | 1.26 | 60% |
| attack1 | platoon | off | 36 v 36 | 7% / 93% / 0% | fightersGone 98, wiped 2 | 20 (19–23) | 59% | 29% | 0.00 | 0.00 | 0.00 | 0.00 | 0% |
| attack1 | company | on | 113 v 113 | 0% / 99% / 1% | broke 99, both 1 | 14 (13–15) | 26% | 16% | 9.83 | 0.04 | 4.19 | 3.75 | 65% |
| attack1 | company | off | 113 v 113 | 0% / 100% / 0% | fightersGone 100 | 19 (17–21) | 63% | 34% | 0.00 | 0.00 | 0.00 | 0.00 | 0% |

**What it says.**

1. **Morale does what it was built for.** Without it:
   - The loser of an even fight is destroyed to 59–73% of his men, and at
     company scale the winner loses 64% as well, over 17 turns.
   - With it, the loser breaks at **32–36%** at every echelon. The winner loses
     11–24%, and battles last about 10 turns.

   Breaking at about a third is the right order of magnitude for real units.
2. **No side is favoured.** The mirror fights split within chance at 300
   battles a cell (`--n 300 --kinds meeting --morale on`):

   | | squad | platoon | company |
   |---|---|---|---|
   | as played | 43 / 49 / 8 | 41 / 53 / 5 | 46 / 42 / 12 |
   | `--swap` | 43 / 49 / 8 | 43 / 52 / 5 | 44 / 41 / 15 |
   | `--fair-ties` | 41 / 53 / 6 | 48 / 47 / 5 | 51 / 41 / 8 |
   | `--fair-ties --swap` | 41 / 53 / 6 | 47 / 46 / 8 | 50 / 36 / 13 |

   BLUE / RED / draw, in percent. The standard error on a share is about 3
   points, and no lean survives both the swap and the fair ties. **The
   initiative tie-break does favour RED**: `rollInitiative` gives a tie to the
   side listed first, so RED moves and fires first on **55%** of turns. But
   what that is worth in wins is below what 300 battles can detect (under ~5
   points). It is still a bias with no reason behind it, and is ⚠️ open: the
   document says 1d10 a side and nothing about ties.
3. **An attack is close to a switch, and the attacker who wins barely
   bleeds.**
   - A dug-in defender holds 81–99% of the time at 1:1.
   - At 2:1 the attack succeeds 86–100% at squad and platoon.
   - At company level, 1.6:1 fails (21%) and 3:1 succeeds (100%). That is the
     textbook 3:1 rule, but the platoon and squad fights tip at about 2:1.
   - Worse, a successful attacker at 3–4:1 loses **0–8%** of his men against a
     defender's 34–36%. Three rules combine to do it:
     - **An assault is one-sided** (`resolveAssault`): only the attacker fires.
       The defender does not reply unless it happened to be covering.
     - **Ordinary fire never applies the document's movement modifier** (+30%
       against a walker, −20% against a runner). Only covering fire does
       (rules decision 18), so a bounding attacker is no easier to hit than a
       stationary one.
     - **Cover is lost the moment a defender fires**: the document's own rule
       drops full cover to partial, −10%. A defender that shoots back is barely
       protected.

   All three are rules questions — ask the author, do not tune around them.
4. **A battle without morale cannot end while a command group lives.**
   `sideDefeated` ([`app/hotseat.ts`](../src/app/hotseat.ts)) wants **every**
   unit neutralised, command groups included, and a hidden HQ with nobody left
   to command is never found. **62–100%** of the platoon and company battles
   without morale ended that way (`fightersGone`); the game itself would have
   played on for ever. With morale on, `sideBroken` leaves command groups out
   and catches it — and both scenarios play with morale — so this bites only a
   game built without it. The fix is the same exclusion. ⚠️ Not made: it
   changes a victory condition, which is backlog 18's and the author's.
5. **Suppression piles up with numbers.** Every force shoots at the nearest
   enemy, so several bursts land on the same one. In platoon and company
   fights **55–71%** of the force-turns spent under suppression were pinned,
   against 5–27% in squad fights. If that feels wrong in play, the lever is
   `SUPPRESSION` (a cap per turn, or diminishing returns per extra firer), not
   the thresholds.
6. **Surrender is common where forces break at close range**: 1.6 squads in
   an average platoon meeting engagement, against 0.1 routs, because the
   bounding closes inside the 50 m `CORNERED_M` before the break comes. In
   attacks the defender routs instead. Whether that is the feel wanted is the
   author's call.
7. **The rare events are rare**, as asked:
   - Heroes: 0.2–4 per battle, rising with the number of men.
   - Rallies: 0.1–3.8 men per battle, and mostly at company scale, where a
     command group is near enough to get to them.

## Rulings 1–3 on trial: the sweep, 2026-09-23

The author asked for three of the harness's questions to be settled by
measurement. Each candidate answer is a switch in
[`engine/data/variants.ts`](../src/engine/data/variants.ts), off by default:

- **Ruling 1, the assault.** Does the defender fire back?
  - 1a: yes, at the assault's 70%.
  - 1b: yes, at its ordinary 30% inside 100 m.
  - Both are simultaneous: the defender replies with the men it had before the
    assault landed.
- **Ruling 2, the movement table's +30% / −20% in ordinary fire.**
  - 2b: added, with a 5% floor so a runner cannot become unhittable.
  - 2c: multiplied instead, ×1.3 walking and ×0.8 running.
- **Ruling 3, firing from full cover.**
  - 3b: it keeps −30% instead of dropping to −10%.
  - 3a: the document's "previous turn", read literally.

`npm run balance -- --sweep` plays every combination against the rules as they
stand. It uses morale on, the three attack sizes, 100 battles a cell, and the
ruling-4 tie rerolls. The **targets were written down before the run** (`TARGETS`
in [`sim/balance.ts`](../src/sim/balance.ts), ⚠️ ours, standard planning
figures):
- at 1:1 the attacker wins **≤ 30%**;
- at ~2:1, **30–70%**;
- at 3–4:1, **≥ 70%**, losing **10–30%** of his men.

| Configuration | Echelon | 1:1 win | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Targets met |
|---|---|---|---|---|---|---|
| as it stands | squad | 11% | 89% | 96% | 3% | 2/4 |
| as it stands | platoon | 1% | 100% | 100% | 0% | 2/4 |
| as it stands | company | 0% | 21% | 100% | 8% | 2/4 |
| **as it stands** | **all** | | | | | **6/12** |
| 1a 2b 3b | squad | 4% | 78% | 98% | 4% | 2/4 |
| 1a 2b 3b | platoon | 16% | 100% | 100% | 1% | 2/4 |
| 1a 2b 3b | company | 1% | 4% | 100% | 10% | 2/4 |
| **1a 2b 3b** | **all** | | | | | **6/12** |
| 1a 2b 3a | squad | 17% | 91% | 98% | 3% | 2/4 |
| 1a 2b 3a | platoon | 52% | 100% | 100% | 0% | 1/4 |
| 1a 2b 3a | company | 0% | 12% | 100% | 9% | 2/4 |
| **1a 2b 3a** | **all** | | | | | **5/12** |
| 1a 2c 3b | squad | 15% | 85% | 94% | 4% | 2/4 |
| 1a 2c 3b | platoon | 3% | 100% | 100% | 0% | 2/4 |
| 1a 2c 3b | company | 0% | 17% | 99% | 8% | 2/4 |
| **1a 2c 3b** | **all** | | | | | **6/12** |
| 1a 2c 3a | squad | 28% | 90% | 98% | 2% | 2/4 |
| 1a 2c 3a | platoon | 22% | 100% | 100% | 0% | 2/4 |
| 1a 2c 3a | company | 0% | 30% | 100% | 7% | 3/4 |
| **1a 2c 3a** | **all** | | | | | **7/12** |
| 1b 2b 3b | squad | 4% | 79% | 98% | 4% | 2/4 |
| 1b 2b 3b | platoon | 27% | 100% | 100% | 1% | 2/4 |
| 1b 2b 3b | company | 0% | 5% | 100% | 10% | 2/4 |
| **1b 2b 3b** | **all** | | | | | **6/12** |
| 1b 2b 3a | squad | 18% | 91% | 98% | 2% | 2/4 |
| 1b 2b 3a | platoon | 48% | 100% | 100% | 0% | 1/4 |
| 1b 2b 3a | company | 0% | 11% | 100% | 9% | 2/4 |
| **1b 2b 3a** | **all** | | | | | **5/12** |
| 1b 2c 3b | squad | 15% | 85% | 94% | 4% | 2/4 |
| 1b 2c 3b | platoon | 2% | 100% | 100% | 0% | 2/4 |
| 1b 2c 3b | company | 0% | 18% | 99% | 8% | 2/4 |
| **1b 2c 3b** | **all** | | | | | **6/12** |
| 1b 2c 3a | squad | 27% | 90% | 98% | 2% | 2/4 |
| 1b 2c 3a | platoon | 17% | 100% | 100% | 0% | 2/4 |
| 1b 2c 3a | company | 0% | 30% | 100% | 7% | 3/4 |
| **1b 2c 3a** | **all** | | | | | **7/12** |

**None of them works.** Every configuration scores 5–7 of 12 against 6 for the
rules as they stand, and in every one a winning attacker at 3–4:1 still loses
0–10%. Instrumenting the platoon attack (36 v 9, per battle) shows why the three
rulings barely touch the problem:

- **The assault almost never happens: 0.2–0.3 per battle.** The defender breaks
  before the attacker is within 25 m, so ruling 1 has almost nothing to act on.
- **The defender fires at a running target 70–79% of the time.** The doctrine
  rushes in contact, so ruling 2 — which punishes walking and rewards running —
  makes the defender's fire *worse*.
- **56–59% of the defender's shots are fired pinned**, at half accuracy: four
  times the shooters pile four times the suppression on it.
- **Damage spreads thin over the bigger force.** The attacker lands 18.5 hits on
  9 men and puts 3.2 of them down. The defender lands 4.8 hits across 36 men,
  and at 1d4 a hit against the 8 points a man takes to go down, that is 0.1–0.2
  men. This is the document's own casualty model working as written: it rewards
  concentration, like Lanchester's square law.

A lever of ours was tried the same way and did not fix it either. Making
dug-in troops harder to suppress (×½ in full cover, ×¾ in partial) still left
the attacker at 0–10% (**6–8 of 12**). It was measured and reverted, not kept.

**What is left is the author's.**
- **The casualty model (1d4 a hit, 8 points to go down)** is transcribed, not
  chosen.
- **What `ירי מקביל` is.** The engine reads it as a sustained machine gun (the
  70 / 50 / 20% table) and the hotseat offers it as "מקלע". The harness fires
  every weapon on the small-arms table, so a Western defence's machine guns
  have not been measured at all. If a defender's gun teams fire on that table,
  the picture may change entirely.
- **Whether a prepared defender should be steadier under morale**, which is
  ours to propose.
- **What the ground adds.** All of this is flat and open. Dead ground, and
  buildings that give full cover, are what the real maps have.

## Second round: the defender's reply, and steadiness, 2026-09-23

The author ruled 2c (the movement modifier as a factor, decision 22) and 3b
(firing from full cover keeps −30%, decision 23). He also ruled that a
prepared defender is steadier (decision 24) and that a defender facing an
assault returns fire (ruling 1), with the rate to be measured. This sweep plays
the new rules with every reply rate (none, 30%, 50%, 70%) against three sizes
of steadiness:
- off;
- the default, +15 to tests and ×0.75 on losses;
- strong, +25 and ×0.5.

It uses the same targets as before.

| Configuration | Echelon | 1:1 win | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Targets met |
|---|---|---|---|---|---|---|
| reply none · steady off | squad | 15% | 83% | 94% | 4% | 2/4 |
| reply none · steady off | platoon | 4% | 100% | 100% | 0% | 2/4 |
| reply none · steady off | company | 0% | 17% | 99% | 8% | 2/4 |
| **reply none · steady off** | **all** | | | | | **6/12** |
| reply none · steady +15 ×0.75 | squad | 8% | 84% | 95% | 5% | 2/4 |
| reply none · steady +15 ×0.75 | platoon | 5% | 100% | 100% | 0% | 2/4 |
| reply none · steady +15 ×0.75 | company | 0% | 5% | 100% | 11% | 3/4 |
| **reply none · steady +15 ×0.75** | **all** | | | | | **7/12** |
| reply none · steady +25 ×0.5 | squad | 2% | 80% | 93% | 5% | 2/4 |
| reply none · steady +25 ×0.5 | platoon | 2% | 100% | 100% | 1% | 2/4 |
| reply none · steady +25 ×0.5 | company | 0% | 4% | 96% | 12% | 3/4 |
| **reply none · steady +25 ×0.5** | **all** | | | | | **7/12** |
| reply 30% · steady off | squad | 15% | 85% | 94% | 4% | 2/4 |
| reply 30% · steady off | platoon | 2% | 100% | 100% | 0% | 2/4 |
| reply 30% · steady off | company | 0% | 18% | 99% | 8% | 2/4 |
| **reply 30% · steady off** | **all** | | | | | **6/12** |
| reply 30% · steady +15 ×0.75 | squad | 6% | 86% | 95% | 5% | 2/4 |
| reply 30% · steady +15 ×0.75 | platoon | 2% | 100% | 100% | 1% | 2/4 |
| reply 30% · steady +15 ×0.75 | company | 0% | 5% | 100% | 10% | 3/4 |
| **reply 30% · steady +15 ×0.75** | **all** | | | | | **7/12** |
| reply 30% · steady +25 ×0.5 | squad | 3% | 83% | 93% | 5% | 2/4 |
| reply 30% · steady +25 ×0.5 | platoon | 1% | 100% | 100% | 1% | 2/4 |
| reply 30% · steady +25 ×0.5 | company | 0% | 4% | 95% | 12% | 3/4 |
| **reply 30% · steady +25 ×0.5** | **all** | | | | | **7/12** |
| reply 50% · steady off | squad | 14% | 84% | 94% | 4% | 2/4 |
| reply 50% · steady off | platoon | 6% | 100% | 100% | 0% | 2/4 |
| reply 50% · steady off | company | 0% | 17% | 99% | 8% | 2/4 |
| **reply 50% · steady off** | **all** | | | | | **6/12** |
| reply 50% · steady +15 ×0.75 | squad | 6% | 86% | 95% | 5% | 2/4 |
| reply 50% · steady +15 ×0.75 | platoon | 2% | 100% | 100% | 1% | 2/4 |
| reply 50% · steady +15 ×0.75 | company | 0% | 5% | 100% | 10% | 3/4 |
| **reply 50% · steady +15 ×0.75** | **all** | | | | | **7/12** |
| reply 50% · steady +25 ×0.5 | squad | 2% | 85% | 94% | 5% | 2/4 |
| reply 50% · steady +25 ×0.5 | platoon | 1% | 100% | 100% | 1% | 2/4 |
| reply 50% · steady +25 ×0.5 | company | 0% | 4% | 95% | 12% | 3/4 |
| **reply 50% · steady +25 ×0.5** | **all** | | | | | **7/12** |
| reply 70% · steady off | squad | 15% | 85% | 94% | 4% | 2/4 |
| reply 70% · steady off | platoon | 3% | 100% | 100% | 0% | 2/4 |
| reply 70% · steady off | company | 0% | 17% | 99% | 8% | 2/4 |
| **reply 70% · steady off** | **all** | | | | | **6/12** |
| reply 70% · steady +15 ×0.75 | squad | 6% | 86% | 96% | 5% | 2/4 |
| reply 70% · steady +15 ×0.75 | platoon | 2% | 100% | 100% | 1% | 2/4 |
| reply 70% · steady +15 ×0.75 | company | 0% | 5% | 100% | 10% | 3/4 |
| **reply 70% · steady +15 ×0.75** | **all** | | | | | **7/12** |
| reply 70% · steady +25 ×0.5 | squad | 2% | 85% | 94% | 5% | 2/4 |
| reply 70% · steady +25 ×0.5 | platoon | 2% | 100% | 100% | 1% | 2/4 |
| reply 70% · steady +25 ×0.5 | company | 0% | 4% | 95% | 12% | 3/4 |
| **reply 70% · steady +25 ×0.5** | **all** | | | | | **7/12** |

**What it says.**
- **The reply rate makes no difference at all.** The assault still almost
  never happens: the defender breaks first. The rate stays on trial, off by
  default, until something changes that.
- **Steadiness helps a little.** It moves the company fights to 3 of 4
  targets: a winning attacker at 3:1 loses 10–12%. It does not move the squad
  and platoon fights.
- **A prepared position starting in full cover changes nothing**
  (`--prepared-cover full`). The results are identical to the digit, because
  the defenders dig in to full cover by turn 7, before the attack arrives. The
  prepared defender already fights from the best cover the rules have.
  *Later (rules decision 48, 2026-09-28): full is now the default, and with
  a fire plan it does change things — full cover is under a roof against
  shells from turn 1. The calibrated 2:1 company attack went from 56% to 7%
  on it alone; see validation.md.*

**Why: the square law.** When every man can fire at every enemy, a force's
fighting power goes as the **square** of its numbers, so 2:1 in men is 4:1 in
power and 3–4:1 is 9–16:1. For a 2:1 attack to be a real fight and a 3:1 attack
to succeed — the planning figures — a prepared defender has to be roughly
**4–9 times as effective per man** as an attacker in the open. Under these
rules he is about 1.5–2 times: cover halves the chance of hitting him, less
when he shoots. That is why the outcome flips between 1:1 and 2:1, and why no
modifier of a few tens of percent moves it.

**The casualty model, measured** (the rules as they stand after decisions
22–24, 100 battles a cell, the threshold changed temporarily and reverted):

| A man is out of the fight at | Targets met | Squad: attacker down at 3:1 | Mirror, loser / winner down |
|---|---|---|---|
| 8 points (the document) | 7/12 | 5% | 32–39% / 15–24% |
| 5 points (the document's serious wound) | 7/12 | 7% | 36–50% / 13–26% |
| 4 points (one heavy hit) | 8/12 | 11% | 39–53% / 16–26% |

A deadlier hit makes the small force's fire count for more, but on its own it
does not close a factor of 2–4. See the handoff note for the options put to
the author.

## Third round: the wound-severity roll, 2026-09-23

**ירי מקביל is the coaxial gun** (decision 25), so a prepared infantry
defender's missing edge was never going to come from that table. The author put
the **wound-severity roll** on trial (`woundSeverity` in
[`data/variants.ts`](../src/engine/data/variants.ts)). Each small-arms hit rolls
a d10 instead of the document's 1d4 of damage:
- **light**: fights on, 2 points towards the document's 8;
- **serious**: out of the fight, bleeding;
- **killed**.

It is one die either way. The sweep tries three splits of the d10 — light /
serious / killed as 4/4/2, 5/4/1 and 3/5/2 — each with and without a 50%
reply in the assault, against the same targets.

| Configuration | Echelon | 1:1 win | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Targets met |
|---|---|---|---|---|---|---|
| 1d4 (document) · reply none | squad | 8% | 84% | 95% | 5% | 2/4 |
| 1d4 (document) · reply none | platoon | 5% | 100% | 100% | 0% | 2/4 |
| 1d4 (document) · reply none | company | 0% | 5% | 100% | 11% | 3/4 |
| **1d4 (document) · reply none** | **all** | | | | | **7/12** |
| 1d4 (document) · reply 50% | squad | 6% | 86% | 95% | 5% | 2/4 |
| 1d4 (document) · reply 50% | platoon | 2% | 100% | 100% | 1% | 2/4 |
| 1d4 (document) · reply 50% | company | 0% | 5% | 100% | 10% | 3/4 |
| **1d4 (document) · reply 50%** | **all** | | | | | **7/12** |
| severity 4/4/2 · reply none | squad | 6% | 65% | 94% | 17% | 4/4 |
| severity 4/4/2 · reply none | platoon | 2% | 88% | 100% | 5% | 2/4 |
| severity 4/4/2 · reply none | company | 0% | 10% | 99% | 10% | 3/4 |
| **severity 4/4/2 · reply none** | **all** | | | | | **9/12** |
| severity 4/4/2 · reply 50% | squad | 6% | 65% | 95% | 17% | 4/4 |
| severity 4/4/2 · reply 50% | platoon | 2% | 87% | 100% | 5% | 2/4 |
| severity 4/4/2 · reply 50% | company | 0% | 10% | 99% | 10% | 3/4 |
| **severity 4/4/2 · reply 50%** | **all** | | | | | **9/12** |
| severity 5/4/1 · reply none | squad | 9% | 71% | 92% | 17% | 3/4 |
| severity 5/4/1 · reply none | platoon | 1% | 87% | 100% | 5% | 2/4 |
| severity 5/4/1 · reply none | company | 0% | 10% | 96% | 10% | 2/4 |
| **severity 5/4/1 · reply none** | **all** | | | | | **7/12** |
| severity 5/4/1 · reply 50% | squad | 9% | 70% | 92% | 17% | 4/4 |
| severity 5/4/1 · reply 50% | platoon | 2% | 84% | 100% | 5% | 2/4 |
| severity 5/4/1 · reply 50% | company | 0% | 10% | 96% | 10% | 2/4 |
| **severity 5/4/1 · reply 50%** | **all** | | | | | **8/12** |
| severity 3/5/2 · reply none | squad | 6% | 69% | 90% | 15% | 4/4 |
| severity 3/5/2 · reply none | platoon | 2% | 79% | 100% | 6% | 2/4 |
| severity 3/5/2 · reply none | company | 0% | 14% | 99% | 10% | 2/4 |
| **severity 3/5/2 · reply none** | **all** | | | | | **8/12** |
| severity 3/5/2 · reply 50% | squad | 6% | 68% | 90% | 15% | 4/4 |
| severity 3/5/2 · reply 50% | platoon | 2% | 79% | 100% | 6% | 2/4 |
| severity 3/5/2 · reply 50% | company | 0% | 14% | 99% | 10% | 2/4 |
| **severity 3/5/2 · reply 50%** | **all** | | | | | **8/12** |

**What it says.**
- **4/4/2 is the first change that moves the balance: 9 of 12**, the best of
  any configuration so far.
  - The squad fights meet all four targets. A 2:1 attack wins 65%, a real
    fight, and a winning attacker at 3:1 loses **17%**, where the 1d4 cost him
    5%.
  - Each hit is now worth about the same whether it lands on 9 men or on 36,
    so a small force's fire stops being wasted.
- **The other splits do a little less**: 7–8 of 12.
- **The reply rate still makes no difference.**
- **What it still does not fix is the platoon fight.** A 2:1 attack wins 87%,
  and a winning platoon attacker loses about 5%. The square law is still two
  thirds of the problem there: four rifle squads' fire on one or two.

**What it does to an even fight** (the mirror, 100 battles a cell,
`--kinds meeting --morale on`):

| | 1d4: BLUE / RED / draw | turns | loser / winner down | 4/4/2: BLUE / RED / draw | turns | loser / winner down |
|---|---|---|---|---|---|---|
| squad | 43 / 49 / 8 | 12 | 39% / 15% | 47 / 53 / 0 | 6 | 58% / 18% |
| platoon | 39 / 53 / 8 | 10 | 35% / 19% | 47 / 49 / 4 | 8 | 44% / 22% |
| company | 41 / 47 / 12 | 10 | 32% / 24% | 40 / 50 / 10 | 9 | 37% / 24% |

- **Battles are shorter and splits no less even.**
- **Surrenders almost vanish** — 0.2 a platoon battle against 1.5 — because men
  now go down before the forces close to 50 m.
- **A losing squad goes further before it breaks: 58%.** Casualties come
  faster than the morale step, which judges once a turn.

**Adopted 2026-09-23:** 4/4/2 is the rule (decision 26), and the coaxial gun's
one roll a turn is confirmed (decision 25). The sweep now covers only the
assault reply rate, which is all that is left on trial.

## Fourth round: the squad drill, 2026-09-23

The rules were not the whole problem; **the decisions were**. The harness's
squads used to fight by a plain script. Every force shot at the nearest enemy
it knew of — and, it turned out, at where that enemy truly was rather than
where it was last seen. Half bounded while half fired, and nobody broke
contact.

Squads now fight by a **drill** ([`app/drill.ts`](../src/app/drill.ts)): a
`SquadDrill` of named numbers, carried out by one small executor that reads
only its side's view. That executor is also the one the simulated
subordinates will use (backlog 15), and its data is what the TTP editor will
edit (backlog 20). Two drills are defined:
- **The plain script**: the old doctrine, kept as the baseline.
- **The Western drill** (⚠️ ours, a first draft):
  - sectors of fire, 60° on each force's axis;
  - bounding overwatch with 50 m rushes;
  - the attacker opens fire at 300 m;
  - the defender holds its fire to 200 m, as a hold-fire order, so its
    covering fire keeps the discipline too;
  - a force breaks contact once, at half strength, falling back 150 m.

The same targets, the rules as they now stand (decisions 22–26), 100 battles a
cell, no reply in the assault:

| Drill | Echelon | 1:1 win | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Targets met |
|---|---|---|---|---|---|---|
| plain script | squad | 6% | 67% | 94% | 17% | 4/4 |
| plain script | platoon | 2% | 87% | 100% | 5% | 2/4 |
| plain script | company | 0% | 10% | 99% | 10% | 3/4 |
| **plain script** | **all** | | | | | **9/12** |
| western drill | squad | 4% | 48% | 76% | 16% | 4/4 |
| western drill | platoon | 0% | 63% | 100% | 8% | 3/4 |
| western drill | company | 0% | 31% | 92% | 16% | 4/4 |
| **western drill** | **all** | | | | | **11/12** |

**The Western drill meets 11 of 12**, against the plain script's 9.
- **The platoon fight is fixed**: a 2:1 attack now wins 63%, where it was 87%.
- **The one miss**: a winning platoon attacker at 3–4:1 loses 8%, against a
  target of 10–30%. That is 36 men against 9, where the square law still has
  the most to say.
- **The reply rate in the assault still changes nothing** under either drill.

The mirror stays even (`--kinds meeting --drill western`, 200 battles a cell):

| | BLUE / RED / draw | turns | loser / winner down |
|---|---|---|---|
| squad | 46 / 53 / 1 | 7 | 53% / 18% |
| platoon | 46 / 51 / 4 | 9 | 41% / 21% |
| company | 47 / 45 / 9 | 9 | 37% / 24% |

## Fifth round: one wound rule for bullets and explosives, 2026-09-23

The author wants **the same wound rule for a bullet and a fragment**. His
guiding principle: **explosives cause most of the casualties in a modern war,
about 75%**. Today the two are resolved differently. A bullet rolls the
severity d10 (decision 26), so 60% of bullet hits put a man out. A fragment
rolls its document die against 8 points, so a grenade's 1d6 never puts a man
out in one hit, a mortar's 1d8 does 12.5% of the time, and artillery's 1d10
30%.

### The principle, checked

He is right. Across the wars with good records, explosives caused about
two-thirds to three-quarters of the wounds:

| War | Explosive | Bullet | Source |
|---|---|---|---|
| WWII (US Army) | 73% | about 20–30% | Owens et al. 2008, citing the historical series; Beebe & DeBakey: shell fragments 53% of the wounded, 62% of those who died of wounds, small arms 32% and 20% |
| Korea | 69% | about 27% | Owens et al. 2008; Reister |
| Vietnam | 65% | about 30% | Owens et al. 2008 |
| Iraq and Afghanistan, 2001–2005 | 78% | 18% | Owens et al. 2008, *J Trauma* 64(2) |
| Iraq and Afghanistan, 2005–2009 | 74% | 20% | Belmont et al. 2012 |
| Ukraine, 2022–2025 | 70–80% by artillery, then by drones | small | press and intelligence estimates, not medical series |

Sources:
- [Owens et al. 2008](https://pubmed.ncbi.nlm.nih.gov/18301189/)
- [Belmont et al. 2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3862555/)
- [the Army Medical Department's WWII and Korea wound-ballistics histories](https://achh.army.mil/history/book-korea-reister-ch3/)
- [JMVH, *Understanding weapons effects*](https://jmvh.org/article/understanding-weapons-effects-a-fundamental-precept-in-the-professional-preparation-of-military-physicians/)
- [Army Technology on drones in Ukraine](https://www.army-technology.com/news/drones-now-account-for-80-of-casualties-in-ukraine-russia-war/)

One more finding bears directly on the rule. **A fragment wound is less
likely to kill than a bullet wound**: about 10–20% against about 33%, from
the wound-ballistics literature. Explosives cause most of the casualties
because they hit many men from far away, not because each hit is worse.

### The models on trial

All four were put on trial as `woundModel` in `data/variants.ts`. That switch
was deleted once A0 became the rule (decision 27).
- **As it stands**: the severity roll for a bullet, the document's die
  against 8 for a fragment.
- **A (`severity`)**: every hit rolls the d10 severity. An explosive adds a
  shift for the size of its die: 1d6 +1, 1d8 +2, 1d10 +3, 2d10 +5.
- **A0 (`flat`)**: A without the shift. Every hit, bullet or fragment, rolls
  the same d10. This follows from the lethality finding above.
- **B (`dice`)**: every hit rolls its document die, a bullet 1d4, and a man
  is out at 5 points, where he starts bleeding.

The harness now records **what put each man out** (`Soldier.outBy`). A
company can also be given a **fire plan** (`--fires shells,bombs,lift`):
rounds a turn on the objective, spread across the defender's frontage, until
the attacker comes within the lift distance. Western drill, 100 battles a
cell, the balance targets as before. *Out by HE* is the share of men put out
by a hit that explosives put out, over the three attacks.

**No fire plan.** The company still gets its one mortar bomb a turn on the
nearest enemy it has seen.

| Model | Squad | Platoon | Company: 1:1 / ~2:1 / 3–4:1 win, attacker down | Out by HE, company | Targets met |
|---|---|---|---|---|---|
| as it stands | 4/4 | 3/4 | 0% / 31% / 92%, 16% — 4/4 | 36% | **11/12** |
| A: severity + shift | 4/4 | 3/4 | 0% / 19% / 66%, 28% — 2/4 | 62% | 9/12 |
| A0: flat severity | 4/4 | 3/4 | 0% / 20% / 81%, 24% — 3/4 | 55% | **10/12** |
| B: dice, out at 5 | 3/4 | 2/4 | 0% / 3% / 52%, 23% — 2/4 | 78% | 7/12 |

**A fire plan of one mortar bomb a turn** on the objective, lifting at
400 m (company only):

| Model | 1:1 win | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Out by HE | Targets met |
|---|---|---|---|---|---|---|
| as it stands | 1% | 59% | 100% | 3% | 59% | 3/4 |
| A: severity + shift | 1% | 49% | 100% | 2% | 81% | 3/4 |
| A0: flat severity | 1% | 50% | 99% | 4% | **76%** | 3/4 |
| B: dice, out at 5 | 0% | 36% | 98% | 4% | 86% | 3/4 |

**One artillery shell a turn** (`--fires 1,0`): the 2:1 attack wins 93–100%
under every model, and explosives put out 86–95%. One shell and two bombs
(`--fires 1,2`): 100%, and 96–98%. The first run, a battery's four shells and
a mortar section's six bombs a turn, destroyed the defender before contact
at every echelon, even at 1:1.

### What it says

- **B is out.** A bullet's 1d4 can never put a man out in one hit, so small
  arms lose their effect and small-unit fights go wrong: platoon 2:1 wins
  91%. It meets 7 of 12 targets.
- **A and A0 leave squad and platoon fights unchanged.** Those fights have
  no explosives except the assault's grenades. The whole difference is at
  company level, where the mortar is.
- **A0 is the rule the evidence supports.** It meets 10 of 12 targets
  without a fire plan, and it is truly uniform: one die for every hit. With
  one mortar bomb a turn on the objective, **explosives put out 76% of the
  men**, which matches the author's figure. A's shift makes each fragment
  deadlier than a bullet, which the wound data contradicts. It also costs
  balance: 9 of 12, and a 3–4:1 company attack wins only 66%.
- **How much weight explosives carry is decided by the blast, not the wound
  rule.** One artillery shell a turn decides a 2:1 attack under every model.
  The document's blast table catches 70% of the men within 50 m of a single
  shell, and nothing reduces it:
  - Cover does not protect against blast. A quick experiment (reverted, not
    in the engine) cut the blast chance by half in partial cover and by
    three-quarters in full cover. The 2:1 attack under one shell a turn
    still won 67–89%.
  - Nothing says whether a "round" is one shell or a battery's volley.

  That is the next ruling, not a harness setting.

**Recommendation (ours), and what the author decided:**
1. Adopt A0: one d10 severity for every hit, bullet or fragment. Explosives
   dominate by how many men they hit, as they do in the data. **Adopted
   2026-09-23 as rules decision 27.** The switch is gone. The rules now play
   exactly as the A0 rows above. Rerun: company, no fire plan, 0% / 20% /
   81% / 24%, with 55% out by HE.
2. Then rule on the blast: what cover does against it, and what one round
   is. **One round is one shell (decision 28), and cover counts against it,
   option a (decision 29). See the sixth round.**

**A side bias seemed to surface once A0 was the rule, and it was the seeds.**
The company mirror (200 battles, Western drill) gave BLUE / RED / draw
52 / 39 / 10, and 50 / 37 / 13 with `--swap`, and it was 47 / 45 before. It
looked like something in the explosive path favouring BLUE. It is not
(2026-09-23, company meeting, Western drill, morale on):

| Seeds | BLUE | RED | draw |
|---|---|---|---|
| 1–400 | 186 | 186 | 28 |
| 1000–2999 | 969 | 855 | 176 |
| 5000–5999 | 458 | 449 | 93 |
| 10000–13999 | 1773 | 1880 | 347 |
| **all 7,400** | **3386** | **3370** | 644 |
| 10000–13999, RED's units added first | 1817 | 1816 | 367 |
| 20000–20199 (`--seed 20000`) | 44% | 49% | 8% |

- Pooled, the mirror is level: 3386 to 3370.
- The lean moves with the **seed window**: BLUE ahead on 1000–2999, RED
  ahead on 10000–13999.
- Adding RED's units to the game first, the prime suspect, changes nothing.
- `--swap` could not tell the two apart. It replays the **same seeds**, so
  its noise is correlated with the unswapped run. It separates side from
  position; it does not give you a second sample.

Every run on this page before this one used seeds 1000 onwards, because the
CLI had no way to choose. It has one now: `--seed <first>`. **Before
calling a lean real, rerun it on a disjoint window.** At 200 battles a
share's standard error is about 3.5 points, and the gap between two shares
about 5.

## Sixth round: cover against a shell, 2026-09-23

The author's answers to the blast question:
- **One round is one shell** (rules decision 28). A battery's mission is
  several rounds, each with its own scatter and blast.
- **Cover against blast: "test a and b".** He chose **a** after this round
  (rules decision 29; `BLAST_COVER_FACTOR` in `data/explosives.ts`; the
  trial switch and the `--blast-cover` flag are gone). Both were on trial as
  `blastCoverFactor` in `data/variants.ts`, harness flag `--blast-cover
  partial,full`. Both apply to indirect fire only, and multiply each man's
  blast chance by the cover his force is in:
  - **a** — partial ×½, full ×¼ (`--blast-cover 0.5,0.25`);
  - **b** — full cover only, ×¼ (`--blast-cover 1,0.25`). The factor is ours;
    it is a's, so the two differ only on partial cover.

Western drill, 100 battles a cell, seeds from 1000, the same targets as
before. A prepared position starts in partial cover unless the row says
full. Company only: a company is what calls fire.

| Fire | Prepared in | Cover vs blast | 1:1 win | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Out by HE | Company targets |
|---|---|---|---|---|---|---|---|---|
| none (a mortar bomb a turn on the nearest enemy seen) | either | none | 0% | 20% | 81% | 24% | 55% | 3/4 |
| | either | a or b | 0% | 15% | 62% | 25% | 50% | 2/4 |
| a bomb a turn on the objective (`--fires plan`) | partial | none | 1% | 50% | 99% | 4% | 76% | 3/4 |
| | partial | a | 0% | 21% | 95% | 12% | 67% | 3/4 |
| | partial | b | 0% | 31% | 97% | 4% | 75% | 3/4 |
| | full | none | 1% | 50% | 99% | 4% | 76% | 3/4 |
| | full | a or b | 0% | 16% | 88% | 19% | 60% | 3/4 |
| one shell a turn (`--fires 1,0`) | partial | none | 5% | 99% | 100% | 0% | 91% | 2/4 |
| | partial | a | 1% | 78% | 100% | 1% | 83% | 2/4 |
| | partial | b | 2% | 95% | 100% | 0% | 90% | 2/4 |
| | full | a or b | 0% | 51% | 99% | 5% | 74% | 3/4 |
| a battery and a mortar section: 4 shells, 6 bombs a turn (`--fires 4,6`) | partial | none | 20% | 100% | 100% | 0% | 99% | 2/4 |
| | partial | a | 2% | 100% | 100% | 0% | 98% | 2/4 |
| | partial | b | 16% | 100% | 100% | 0% | 99% | 2/4 |
| | full | a or b | 1% | 100% | 100% | 0% | 97% | 2/4 |

Squad and platoon rows do not change without a fire plan. They have no
explosives but the assault's grenades, and those are not indirect fire.

### What it says

- **Cover is only half the answer.** It takes one shell a turn from
  deciding a 2:1 attack (99%) to an even one (51%), but only against a
  defender in **full** cover, and there a and b are the same thing. Against
  a battery's whole mission, 4 shells and 6 bombs a turn, the 2:1 attack
  still wins 100% under either. Cover then only stops that fire from winning
  a 1:1 attack (20% down to 1–2%).
- **a and b differ only where the defender is in partial cover**, that is
  a hasty position or men against a wall. Under a it is worth something
  (one shell a turn: 99% down to 78%); under b nothing.
- **Both cost the attack without a fire plan.** The defender digs in to full
  cover while the attacker walks up in the open, so the company's own mortar
  bomb does less to it: the 3–4:1 attack falls from 81% to 62% and misses
  its target. The fire plan is what brings it back (88–97%).
- **The 75% principle holds under either** with a fire plan on a dug-in
  defender: 60–75% out by HE, against 76% without cover.
- **What would decide it is how much fire a company gets**, not what cover
  does to it. How many shells one company can call in a turn is the
  question after this one. It is decision 8's one mission per side per turn,
  now that a mission is one shell, and later the ammunition item
  (backlog 12).

## Seventh round: how accurate the guns are, 2026-09-23

The author asked what changing artillery accuracy would do. First, what it is
today. This is the document's dispersion table, `data/artillery.ts`:
- Each axis is rolled on its own. There is a **70% chance** of landing on
  target on each axis, so **49%** of rounds land exactly on the aim point.
- A miss in range (short or long) is **50–200 m**, rolled as 1d4 × 50. A miss
  in line (left or right) is **25–100 m**, rolled as 1d4 × 25.
- That puts **65%** of rounds within 50 m of the aim, **82%** within 100 m
  and **98%** within 200 m. The mean miss is 52 m.
- The blast is as wide as the miss. For a man standing at the aim point, an
  artillery round catches him **58%** of the time, against 70% on a direct
  hit. A mortar bomb catches him **37%** of the time, against 50%. So a miss
  costs a shell only about a sixth of its effect.

Then a probe, a **temporary edit, not committed**: the table's miss distance
and its on-target chance were changed together, under decision 29, with the
company only. "Off" is the percentile that deviates on each side, so 15 is
today's 70% on target and 25 is 50%.

| Accuracy | Fire | 1:1 win | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Out by HE | Company targets |
|---|---|---|---|---|---|---|---|
| today (miss ×1, off 15) | none | 0% | 15% | 62% | 25% | 50% | 2/4 |
| | a bomb a turn on the objective | 0% | 21% | 95% | 12% | 67% | 3/4 |
| | one shell a turn | 1% | 78% | 100% | 1% | 83% | 2/4 |
| | 4 shells + 6 bombs a turn | 2% | 100% | 100% | 0% | 98% | 2/4 |
| 50% on target (miss ×1, off 25) | none | 0% | 19% | 67% | 24% | 46% | 2/4 |
| | a bomb a turn | 0% | 37% | 93% | 15% | 58% | **4/4** |
| | one shell a turn | 4% | 86% | 100% | 2% | 78% | 2/4 |
| | 4 + 6 | 8% | 100% | 100% | 0% | 98% | 2/4 |
| misses twice as far (miss ×2, off 15) | none | 0% | 22% | 66% | 24% | 47% | 2/4 |
| | a bomb a turn | 2% | 30% | 95% | 15% | 62% | **4/4** |
| | one shell a turn | 8% | 67% | 96% | 6% | 80% | 3/4 |
| | 4 + 6 | 44% | 100% | 100% | 0% | 100% | 1/4 |
| both (miss ×2, off 25) | none | 0% | 27% | 74% | 22% | 40% | 3/4 |
| | a bomb a turn | 6% | 40% | 90% | 15% | 51% | **4/4** |
| | one shell a turn | 9% | 56% | 93% | 10% | 70% | **4/4** |
| | 4 + 6 | 64% | 100% | 100% | 1% | 100% | 1/4 |
| miss ×4, off 25 | none | 4% | 50% | 92% | 17% | 29% | **4/4** |
| | a bomb a turn | 5% | 70% | 92% | 14% | 40% | **4/4** |
| | one shell a turn | 12% | 62% | 92% | 14% | 57% | **4/4** |
| | 4 + 6 | 94% | 98% | 99% | 9% | 100% | 1/4 |

### What it says

- **Less accuracy helps a single round's balance.** With miss ×2 and 50% on
  target, one shell a turn stops deciding a 2:1 attack (56%) and meets all
  four company targets. So does a bomb a turn.
- **Against a battery's whole mission it does the opposite.** With 4 shells
  and 6 bombs a turn, a 1:1 attack wins 2% today, 44–64% at miss ×2, and 94%
  at miss ×4. The defending company is spread over some 400 m, and the blast
  is wide. A concentrated mission hits the same men twice. A scattered one
  covers the whole company. Inaccuracy turns a mission into area fire, and
  area fire suits a dispersed target.
- **Without a fire plan, less accuracy helps the attacker too.** The
  defender's own mortar bomb, aimed at the advancing attacker, misses more.
  At miss ×4 the 3–4:1 attack is back to 92%, and explosives put out only
  29% of the men, far off the 75% principle.
- **So accuracy is not the lever for massed fire.** How much fire a company
  may call is. Accuracy is a fair lever for how decisive **one** round is.

## What the sources say cover does against a shell, 2026-09-23

The author asked what is published on this. Every figure below is
secondhand. The primary tables, the JMEM and FM 6-141-2, are classified.
The pages were read through search results, because the sandbox could not
open them.

**Lethal areas by posture**, as quoted from open compilations:

| Round | Standing | Prone | Foxhole | Prone ÷ standing | Foxhole ÷ standing |
|---|---|---|---|---|---|
| 105 mm M1, impact, 60° | 390 m² | 140 m² | — | 0.36 | — |
| 155 mm M107, impact, 60° | 971 m² | 346 m² | 130 m² | 0.36 | 0.13 |
| 155 mm, air burst, 60° | 1,240 m² | 939 m² | 130 m² | 0.76 | 0.10 |

- **FM 7-90** (mortars, Appendix B): fire at standing men is almost twice as
  effective as at prone men. A proximity fuze is about 40% more effective
  than a surface burst against prone men. Against men in open fighting
  positions without overhead cover, it is about five times as effective as
  an impact fuze.
- **FM 21-75** and its successors: a foxhole protects against every shell
  except a direct hit. Overhead cover is what protects against an air burst.
- **Troop Reaction and Posture Sequencing** (US Army, 1970s): at the first
  impact, 58% of men in a hasty defence were standing. Two seconds later 29%
  were, and after eight seconds none were. Going to ground cuts casualties
  by as much as two thirds. That is why time-on-target fire, every round
  landing at once, is the deadliest.

**How that compares with decision 29.** If "none" is a man on his feet:
- Partial cover, ×½, sits between prone (×0.36) and FM 7-90's "twice".
  That is fair.
- Full cover, ×¼, is **about twice as generous to the shell** as the
  sources. A foxhole is ×0.10–0.13 against standing men.

A probe of full cover at ×⅛ and ×1/10 (temporary edit, not committed;
company, prepared positions in full cover):

| Full cover | Fire | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Out by HE | Company targets |
|---|---|---|---|---|---|---|
| ×¼ (the rule) | none | 15% | 62% | 25% | 50% | 2/4 |
| | a bomb a turn | 16% | 88% | 19% | 60% | 3/4 |
| | one shell a turn | 51% | 99% | 5% | 74% | 3/4 |
| | 4 shells + 6 bombs | 100% | 100% | 0% | 97% | 2/4 |
| ×⅛ | none | 13% | 51% | 26% | 50% | 2/4 |
| | a bomb a turn | 18% | 68% | 24% | 56% | 2/4 |
| | one shell a turn | 24% | 96% | 12% | 66% | 3/4 |
| | 4 + 6 | 100% | 100% | 0% | 96% | 2/4 |
| ×1/10 | none | 13% | 49% | 26% | 50% | 2/4 |
| | a bomb a turn | 15% | 68% | 25% | 56% | 2/4 |
| | one shell a turn | 22% | 92% | 16% | 63% | 3/4 |
| | 4 + 6 | 100% | 100% | 0% | 96% | 2/4 |

At the sources' figure, a dug-in company can take a shell a turn: a 2:1
attack wins about a quarter of the time. A battery's whole mission still
decides the fight. Two things the sources raise that the game does not
model:
- **The first rounds catch men on their feet.** Our cover is a state of the
  force, and a force in the open that has just been shelled is as exposed
  on the next turn. The sources say it would be lying down.
- **The fuze.** An air burst largely defeats going prone and open holes,
  but not overhead cover. The document has one kind of shell.

## Eighth round: a company's fire support, and accuracy by CEP, 2026-09-23

The author's next steps after the sources:
- Full cover against a shell goes to ×⅛ (decision 29).
- The first volley (decision 30) and air-burst fuzes (decision 31) are rules.
- Test a company with **2 artillery missions of 4 shells and 3 mortars**,
  with artillery at **15 m CEP** and a mortar's accuracy from the sources.
  "Usually it's adjustable — with increasing accuracy up to a cap."

### Accuracy, on trial

This is `cepDispersion` in `data/variants.ts`, harness flag `--cep
weapon:first:cap`. Each round scatters as a circular normal with CEP
`max(cap, first ÷ 2^adjustments)`. An adjustment is the same side's same
weapon firing again the next turn within 100 m of its last aim; the
observer's bracket halves the error each time.

| Weapon | First round | Cap | Source |
|---|---|---|---|
| Artillery | 15 m | 15 m | The author. For scale: an unguided 155 mm round is 50–267 m CEP at long range (M777 spec 50–200 m at 25 km; M549A1 267 m at maximum range). A PGK fuze is ≤30 m, Excalibur about 4 m. So 15 m is precision-fuze accuracy. |
| Mortar | 100 m | 25 m | An unadjusted 120 mm bomb is 136 m CEP at maximum range, 76 m with modern fire control. Doctrine fires for effect once the bracket is within 50 m. 25 m, the tube's own spread at working ranges, is ours. |

Things this leaves out:
- An observer. Adjustment only needs the same aim point on consecutive turns.
- A battery's shared error. Every round scatters on its own.

### The allocation

Read as follows:
- **2 × 4 shells for the battle**, fired on the first two turns as
  preparation. They land on turns 3 and 4, 80 m apart on the objective.
- **3 tubes at the document's 3 bombs a tube a turn**: three missions of 3
  bombs a turn, 80 m apart, until the attacker is within 400 m.
- For comparison: 3 tubes at 1 bomb each, and the missions a turn rather
  than a battle.
- The defender keeps only its company's one bomb a turn on the nearest enemy
  it has seen.

Company, Western drill, 100 battles a cell, seeds from 1000. "Table" is the
document's dispersion; "CEP" is the trial above. The defender's prepared
position is in partial cover (a hasty position) or full (dug in, no roof).

**Each part alone** (impact fuze). Rerun after the review fixes: everything
landing in one turn now finds the men as they were, and each tube adjusts
onto its own point.

| Fire | Accuracy | Prepared in | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Out by HE | Company targets |
|---|---|---|---|---|---|---|---|
| none (the company's one bomb a turn) | table | either | 16% | 62% | 25% | 45% | 2/4 |
| | CEP | either | 14% | 58% | 24% | 45% | 2/4 |
| 2 × 4 shells for the battle | table | partial | 81% | 100% | 0% | 81% | 2/4 |
| | table | full | **29%** | 93% | 16% | 59% | 3/4 |
| | CEP | partial | 95% | 100% | 0% | 82% | 2/4 |
| | CEP | full | **36%** | 93% | 13% | 60% | **4/4** |
| 3 tubes × 1 bomb a turn | table | partial | 73% | 100% | 0% | 85% | 2/4 |
| | table | full | **27%** | 99% | 6% | 67% | 2/4 |
| | CEP | partial | 90% | 100% | 0% | 85% | 2/4 |
| | CEP | full | **36%** | 99% | 3% | 70% | 3/4 |
| 3 tubes × 3 bombs a turn | table | partial / full | 100% / 91% | 100% | 0% | 88–95% | 2/4 |
| | CEP | partial / full | 100% / 99% | 100% | 0% | 90–95% | 2/4 |

**Together** (the 1:1 attack never wins more than 11%, except as noted):

| Fire | Accuracy | Fuze | Prepared in | ~2:1 win | Out by HE |
|---|---|---|---|---|---|
| 2 × 4 shells a battle + 3 × 3 bombs a turn | any | any | any | 100% | 93–97% |
| 2 × 4 shells a battle + 3 × 1 bomb a turn | table | impact | full | **61%** | 82% |
| | CEP | impact | full | 80% | 84% |
| | any | impact | partial | 100% | 94% |
| | any | air burst | any | 100% | 95–96% |
| 2 × 4 shells **a turn** + 3 × 3 bombs a turn | any | any | any | 100% (1:1: 21–40% with air burst on the table's accuracy) | 96–99% |

### What it says

- **The allocation as given decides the 2:1 attack every time**, under
  every accuracy, fuze and position. Most of that is the mortar section. At
  the document's rate, 3 tubes fire 9 bombs a turn, about 36 over the
  approach. Alone, that wins a 2:1 attack 90–100% of the time.
- **The two artillery missions are about right on their own.** Against a
  dug-in company they give 29–36% at 2:1 and 93% at 3–4:1. At 15 m CEP that
  meets all four company targets. Explosives put out 60% of the men.
- **So does a section at 1 bomb a tube a turn.** Both together give 61% at
  2:1 on the table's accuracy and 80% at 15 m CEP, against a dug-in defender.
- **Digging in is what the numbers turn on.** Against a hasty position,
  every allocation above wins a 2:1 attack 73–100% of the time.
- **An air burst wins against any defender without a roof.** It finds open
  holes at ×⅝, so every air-burst row is 100%. That is decision 31 working
  as the sources say. It also means the question is whether a prepared
  position has overhead cover. Today only a building does.
- **What accuracy is worth depends on how much fire there is.** Against a
  dug-in company, the trial's accuracy adds 7–9 points to a 2:1 attack
  with each part alone. With both parts together it adds 19 points (61% to
  80%). Against the full allocation it makes no difference, because the
  attack already wins.
- **Without a fire plan, decisions 29–31 barely move the attack.** With
  the table's accuracy, the 3–4:1 attack still wins 62% and misses its
  target, as it did before them. With the trial's it wins 58%. A company is
  expected to attack with fire support; these rows are its absence.
- **The fire is one-sided.** The defender has no section of its own, no
  counter-battery fire and no way to move off a shelled position.

## Ninth round: fire missions, and the defender's own mortars, 2026-09-23

The author's answers to the eighth round:
1. **Mortars fire as missions.** One bomb a turn until one lands close to
   the mark, then fire for effect.
2. **A prepared position has overhead cover**: a roof against an air burst
   (decision 31).
3. He asked what we suggest on the accuracy trial. See the handoff.
4. **Yes to fire support for the defender.**
5. **Artillery accuracy of 50–270 m CEP**, improving with each round.

### What was built

**Adjustment** (the accuracy trial, `cepDispersion`):
- Each earlier round from the same side's same weapon within 100 m of the
  aim halves the CEP, down to the cap.
- Once a round lands within 50 m of its aim, the guns are **on the mark**
  (`Game.isOnTheMark`) and fire at the cap. Missions within 100 m of that
  point are on the mark too, so a section's sheaf is.
- Artillery is **270 m to 50 m**; a mortar is **100 m to 25 m**. The 50 m
  for "on the mark" is ours, from the doctrinal "within 50 m of the
  adjusting point".
- **Registered targets** (`registeredTargets`): a side's guns are already on
  the mark at points it planned before the battle.

**The fire plan** (`--fires ...,adjust=on`):
- One round a turn on the centre of the objective until it is on the mark,
  then the full missions, 80 m apart, until the attacker is within 400 m.
- Artillery's 2 × 4 shells count fire for effect only.

**The defender's section** (`--defender-fires mortar=3x3,registered=200/400`):
- 3 tubes on the nearest attacker it has seen, adjusting the same way.
- Targets registered 200 m and 400 m in front of its line.
- The company's one bomb a turn goes on as before, for both sides.

**Two things the traces showed first:**
- **Nobody sees anybody until about 250–300 m.** Across 700 m of open ground
  the Western drill advances about 50 m a turn. No side detects the other
  before turn 10.
- **With the eighth round's fire, the defender broke on turn 7** without
  having seen the attacker, 400 m away. It never fired a shot, so the attack
  cost nothing. That is where the 100% came from.

### Results

Company, Western drill, 100 battles a cell, seeds from 1000, the accuracy
trial on throughout. A prepared position in **full** cover now has a roof,
so impact and air burst give the same results there, within noise.

| Attacker's fire | Prepared in | Defender's section | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Out by HE | Company targets |
|---|---|---|---|---|---|---|---|
| none | either | off | 16% | 61% | 24% | 45% | 2/4 |
| | either | **on** | **0%** | **0%** | 4% | 96% | 1/4 |
| 2 × 4 shells for the battle | full | off | 50–51% | 95–96% | 11% | 62% | **4/4** |
| | full | on | 1–2% | 31% | 13% | 97% | 2/4 |
| | partial | off | 78% (impact), 99% (air) | 100% | 0–1% | 80–94% | 2/4 |
| | partial | on | 27% (impact), 85% (air) | 89–100% | 0–3% | 97–98% | 2/4 |
| 3 tubes × 3 bombs a turn | full | off | 45–46% | 100% | 1% | 76% | 3/4 |
| | full | on | 2% | 91% | 2% | 97% | 2/4 |
| | partial | off | 92% (impact), 100% (air) | 100% | 0% | 87–93% | 2/4 |
| | partial | on | 43% (impact), 95% (air) | 100% | 0% | 97–98% | 3/4 (impact) |
| 2 × 4 shells + 3 × 1 bomb | full | off | 77–78% | 100% | 1% | 79% | 2/4 |
| | full | on | 17–18% | 92–93% | 2% | 97% | 2/4 |
| 2 × 4 shells + 3 × 3 bombs (the author's) | full | off | 89% | 100% | 0% | 86% | 2/4 |
| | full | on | **39–40%** | **100%** | 0% | 97% | **3/4** |
| | partial | off | 100% | 100% | 0% | 95–96% | 2/4 |
| | partial | on | 96% (impact), 100% (air) | 100% | 0% | 98–99% | 2/4 |

Where impact and air burst differ, the row gives both. The 1:1 attack never
wins more than 10%.

These are the figures after a review of the first cut (2026-09-23). Being on
the mark used to follow the aim from mission to mission, so the defender
stayed on the mark all the way in from one registered point. Now it holds
only within 100 m of where a round landed on the mark, or of a registered
point. The fix moved no cell by more than 2 points. The registered points at
200 m and 400 m already cover the ground from 100 m to 500 m, and that is
where the defender first sees the attacker. **Registration is what makes the
defender's section decisive.**

### What it says

- **Fire missions make artillery about right on its own.** Adjusting from
  270 m takes several turns: the first shell lands within 50 m only 2% of
  the time, the fourth half the time. So two missions of four shells, fired
  for effect once on the mark, give a 2:1 attack on a dug-in company 50%, and
  a 3–4:1 attack 96%. That meets all four company targets.
- **The defender's own section decides almost everything.** With targets
  registered on the approach, it fires for effect at 25 m CEP the turn it
  sees the attacker. Without fire support of its own, a company never takes
  a prepared position, even at 3–4:1.
- **With both sides firing, the author's allocation lands in the band.** A
  2:1 attack wins 39–40% and a 3–4:1 attack 100% against a dug-in, roofed
  defender.
- **But it is a fire duel, and it is won before contact.** Under the
  author's allocation, the attacker who wins at 3–4:1 loses nobody (0%,
  against a target of 10–30%): the defender broke under fire before it saw
  him. The attacker who loses is broken by
  registered fire as he comes into view. Explosives put out 96–99% of the
  men. That is well past the author's 75%, because small arms rarely get
  the chance.
- **The fire never runs out.** Nine bombs a turn for as long as there is a
  target is the document's rate of fire with no ammunition behind it
  (backlog 12). How much a section can fire in a battle is the lever that
  would turn this duel into a fight.
- **An air burst still matters against a hasty position**, which has no
  roof. Against partial cover, the defender's section on, it takes a 2:1
  attack from 27–43% to 85–95%.

## Tenth round: fire missions with a set number of rounds, 2026-09-23

The author's rulings after the ninth round:
- Accuracy by CEP, adjusting, observers and registered targets are rules
  (decisions 32–33).
- Counter-battery fire only for guns on the map (decision 35), so none today.
- **Moving off a shelled position**: yes. It is a drill option,
  `SquadDrill.displace`, harness flag `--displace`.
- **At company and below, fire support is assigned missions**, each with a
  set number of rounds for effect. "I think the default should be 6 but
  let's check it out both doctrinally and balance-wise" (decision 34).

### What doctrine says about 6

The open sources are thin; the planning tables (FM 6-20-30 Appendix B, the
JMEM) are not published. What they give:
- **A mortar section's fire for effect "should seldom consist of any less
  than five rounds for each mortar"** (FM 7-90, the 60 mm section). For a
  3-tube section, that is 15 or more.
- **An artillery battalion's example fire for effect is four rounds per
  tube** (a Marine Corps call-for-fire handout).
- A battery of 6 guns firing one round each is 6. A battery's fire for
  effect is usually one to three rounds a gun, so 6–18.
- The defence has a **final protective fire** with its own ammunition set
  aside, one per battery and one per mortar platoon.

So **6 is a battery's single volley, or a mortar section's two bombs a
tube**. That is the low end for artillery and under what doctrine asks of
mortars.

### How the harness fights with it

- A side with missions assigned calls them **one at a time per weapon**: a
  section or battery fires one mission at a time.
- The attacker calls on what it has seen of the defender nearest the
  objective. Until then it calls on its **planned targets**: the centre of
  each defending platoon, one after another. When it comes within 400 m the
  fires lift: a check fire (`Game.checkFire`) stops whatever is still to come.
- **Planned** (`--fires ...,registered=on`) means the attacker's guns are
  registered on those points before the battle (decision 32). They fire for
  effect at once, at the weapon's best accuracy.
- The defender calls on the nearest attacker it has seen, with mortar
  targets registered 200 m and 400 m in front of its line.
- A side with missions assigned gets nothing else. The free bomb a turn
  from the company is only for a side without an allotment.
- Every row: company, Western drill, 100 battles a cell, seeds from 1000.
  The defender is prepared in full cover, which has a roof. The defender has
  4 mortar missions of the same size as the attacker's, unless a row says
  otherwise.

**A review of the first cut changed these figures** (2026-09-23). Two
defects had inflated the attacker's fire:
- A mission sent its next adjusting round before seeing where the last one
  landed.
- A mission called before the lift still landed its rounds after it.
The rows also aimed at the objective's centre, which in the 2:1 layout lies
between the two defending platoons. The figures below are the rerun with all
three fixed.

**Adjusting is slow.** A mission sees its adjusting round only once it
lands: a turn after it is sent for a mortar, two for artillery. So a mortar
adjusts once every 2 turns and artillery once every 3. Artillery from 270 m
needs three or four observed rounds, about 10 turns, and the attacker
reaches the lift in about 7. **Unplanned, the artillery never fires for
effect.**

| Attacker's missions | Planned? | Rounds for effect | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Out by HE | Company targets |
|---|---|---|---|---|---|---|---|
| none (defender: none either; the free bomb for both) | — | — | 16% | 61% | 24% | 45% | 2/4 |
| 2 artillery | no | 6 | 0% | 0% | 10% | 90% | 1/4 |
| 2 artillery + 2 mortar | no | 3 / 6 / 9 / 12 | 1% / 0% / 0% / 0% | 9% / 10% / 29% / 43% | 25% / 24% / 20% / 15% | 82–95% | 2/4 |
| 2 artillery + 4 mortar | no | 6 | 0% | 28% | 20% | 91% | 2/4 |
| 2 artillery | **yes** | 6 | 0% | 55% | 18% | 94% | 2/4 |
| 4 mortar | yes | 6 | 1% | 95% | 2% | 94% | 2/4 |
| 1 artillery + 2 mortar | yes | 3 / 6 / 9 / 12 | 0% / 0% / 0% / 9% | 23% / 67% / 93% / 99% | 28% / 17% / 4% / 0% | 84–98% | 2/4 |
| 2 artillery + 2 mortar | yes | 3 | 1% | 72% | 18% | 85% | 3/4 |
| | yes | 6 | 20% | 97% | 2% | 95% | 2/4 |
| | yes | **9** | **65%** | 100% | 0% | 98% | **3/4** |
| | yes | 12 | 93% | 100% | 0% | 99% | 2/4 |
| 2 artillery + 4 mortar | yes | **6** | **64%** | 100% | 0% | 97% | **3/4** |
| 2 artillery × 6 + 2 mortar × **9** | yes | 6 / 9 | **35–36%** | 98–100% | 1% | 96–97% | **3/4** |
| 2 artillery × 6 + 2 mortar × **12** | yes | 6 / 9 | **48–49%** | 98–99% | 1% | 97% | **3/4** |
| 2 artillery × 6 + 4 mortar × 9 | yes | 6 / 9 | 88% (1:1: 11–16%) | 100% | 0% | 98% | 2/4 |

In the last three rows the defender's missions fire 6 or 9 rounds; the two
give the same result within noise.

**Without the defender's missions** (1 artillery + 2 mortar, 6 rounds; the
defender has none and no free bomb): a 1:1 attack wins 74% unplanned and 91%
planned. The defending company's indirect fire, even the one free bomb a
turn, is what holds a prepared position against an equal attacker.

**Moving off a shelled position** (1 artillery + 2 mortar, 6 rounds; the
defender's squads run 100 m to the rear once, when shelled with no enemy
within 300 m):

| Planned? | 3–4:1 win, staying | 3–4:1 win, moving off |
|---|---|---|
| no | 10% | 40% |
| yes | 67% | 100% |

### What it says

- **6 rounds for effect is doctrine's floor for artillery and right for it
  in balance.** A 6-gun battery's single volley, on a planned target.
- **For mortars, 9–12 is what balances.** With two artillery missions of 6
  and two mortar missions, all planned:
  - mortars at 9 give a 2:1 attack 35–36%;
  - mortars at 12 give it 48–49%;
  - both meet 3 of 4 company targets.
  Doctrine asks 15 or more of a 3-tube section. Mortars at 6 give 20%.
- **Planned targets are what make fire support work in the attack.** Without
  them the adjustment is too slow: the artillery never fires for effect
  before the lift, and no allotment gives a 2:1 attack more than 1%.
- **The defender's own mortars, on registered targets, hold the line.**
  Without its missions, even a 1:1 attack takes a prepared position 74–91%
  of the time.
- **Moving off a shelled position, as built, still hurts the defender.** A
  3–4:1 attack wins 40% against 10% unplanned, and 100% against 67% planned.
  It leaves a roofed position for open ground inside the fire. In doctrine,
  displacement goes to *prepared* alternate positions, out of the registered
  area. The engine gives a force one prepared position, so it cannot be done
  well yet. The option stays off by default.
- **The attacker who wins still barely bleeds when its fire is planned**:
  0–4% at 3–4:1, against a target of 10–30%. Unplanned, it loses 10–25%,
  but rarely wins. The fight is decided by fire, because nobody detects
  anybody before about 300 m (decision 12's detection). The defender's
  missions start only once the attacker is inside that, and the attacker's
  planned fire lands before.

## Eleventh round: who may call fire, 2026-09-23

The author's agenda for this session, item 2: "I'm thinking mortars for
company and above, artillery for battalion and above, but we should test it."
This is **who may call** a weapon at all, not when its guns are on the map
(decision 35). Battalion is not in the harness yet (echelon scaling, backlog
3), so the artillery half is tested only down to company.

Every row: Western drill, a defender prepared in full cover (with a roof),
200 battles a cell, seeds from 1000, `--sweep`'s "reply none" row. The
attacker's targets are planned (`registered=on`). "+ def" means the defender
has 4 mortar missions of 6 on targets registered 200 m and 400 m out. These
were run **before the rule existed**, so any echelon could call anything:

| Attacker's fires | Echelon | 1:1 win | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Out by HE | Targets |
|---|---|---|---|---|---|---|---|
| none | squad | 4% | 49% | 77% | 17% | 0% | **4/4** |
| defender's mortars only | squad | 4% | 49% | 77% | 17% | 0% | 4/4 |
| 2 mortar × 9 + def | squad | 82% | 93% | 97% | 5% | 63% | 1/4 |
| 4 mortar × 9 + def | squad | 100% | 99% | 99% | 1% | 95% | 1/4 |
| 2 artillery × 6 + 2 mortar × 9 + def | squad | 100% | 99% | 99% | 1% | 93% | 1/4 |
| none | platoon | 2% | 67% | 100% | 8% | 0% | **3/4** |
| defender's mortars only | platoon | 0% | 67% | 100% | 8% | 32% | 3/4 |
| 2 mortar × 9 + def | platoon | 27% | 100% | 100% | 2% | 79% | 2/4 |
| 4 mortar × 9 + def | platoon | 99% | 100% | 100% | 0% | 100% | 1/4 |
| 2 artillery × 6 + 2 mortar × 9 + def | platoon | 98% | 100% | 100% | 0% | 99% | 1/4 |
| none (the free bomb for both) | company | 0% | 15% | 55% | 24% | 46% | 2/4 |
| defender's mortars only | company | 0% | 0% | 0% | 7% | 91% | 1/4 |
| 2 mortar × 9 + def | company | 0% | 0% | 43% | 25% | 92% | 2/4 |
| 4 mortar × 9 + def | company | 0% | 14% | 99% | 1% | 96% | 2/4 |
| 2 artillery × 6 + 2 mortar × 9 + def | company | 0% | 35% | 100% | 1% | 96% | **3/4** |
| 4 mortar × 12 + def | company | 2% | 56% | 100% | 0% | 97% | **3/4** |
| 6 mortar × 9 + def | company | 1% | 46% | 100% | 0% | 96% | **3/4** |
| 6 mortar × 12 + def | company | 11% | 83% | 100% | 0% | 97% | 2/4 |
| 8 mortar × 9 + def | company | 1% | 46% | 100% | 0% | 96% | **3/4** |

The company row with artillery reproduces the tenth round's 35%, so the two
rounds measure the same thing.

- **Any indirect fire swamps a squad or a platoon fight.** Two mortar
  missions let a squad take a prepared position at 1:1 82% of the time.
  Without fire, small fights meet their targets: 4 of 4 at squad and 3 of 4
  at platoon.
- **Mortars alone balance a company attack.** Four missions of 12, or six of
  9, meet 3 of 4 company targets. The company doesn't need artillery, which
  supports "artillery for battalion and above".
- At squad the defender's registered mortars never fire (0% by HE): the
  points 200 m and 400 m out lie outside where a squad fight happens.

**The author's rulings** (2026-09-23): mortars at company and above,
artillery at battalion and above (decision 37). Rounds for effect default to
6 for artillery and 12 for mortars (decision 36).

**The same under the rule as built**, where both sides command the battle's
echelon and the harness strikes what they may not call
(`npm run balance -- --sweep --n 200 --drill western
--fires artillery=2,mortar=4,registered=on --defender-fires
mortar=4,registered=200/400`; `--any-echelon` switches the rule off). The
missions fire the new defaults, 12 for a mortar, on both sides:

| Fires | Echelon | Struck | 1:1 win | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Out by HE | Targets |
|---|---|---|---|---|---|---|---|---|
| attacker 2 artillery + 4 mortar planned, defender 4 mortar | squad | all | 4% | 49% | 77% | 17% | 0% | 4/4 |
| the same | platoon | all | 2% | 67% | 100% | 8% | 0% | 3/4 |
| the same | company | artillery | 1% | 47% | 100% | 0% | 98% | **3/4** |
| attacker 2 mortar planned, defender 4 mortar | company | — | 0% | 0% | 55% | 18% | 96% | 2/4 |
| attacker 4 mortar unplanned, defender 4 mortar | company | — | 0% | 0% | 41% | 12% | 96% | 2/4 |
| none either side (the free bomb) | company | — | 0% | 15% | 55% | 24% | 46% | 2/4 |

What is still missing is the tenth round's last finding: **a winning
attacker barely bleeds** (0% at 3–4:1 with planned fire, against a target of
10–30%), because nobody sees anybody before about 300 m. The author's answer
is observation posts, set in mission planning (decision 38), and binoculars
and UAVs later.

## Twelfth round: the defender's mission plan, 2026-09-23

Rules decision 38: registered targets, observation posts and alternate
positions are the player's to set before the battle. The harness gives the
defender a plan (`--defender-ops`, `--alternate <m>`):
- its command groups are observation posts (at squad, the squad), and the
  drill leaves an OP where it stands;
- each prepared squad has an alternate position so many metres behind it,
  and the drill's displacement (`--displace`) goes there.

Western drill, full cover, 200 battles a cell, rules decision 37 on, the new
defaults (12 rounds a mortar mission). Attacker: 4 mortar missions, planned.
Defender: 4 mortar missions, registered 200 m and 400 m out.

| Defender's plan | Echelon | 1:1 win | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Out by HE | Targets |
|---|---|---|---|---|---|---|---|
| none | company | 1% | 47% | 100% | 0% | 98% | 3/4 |
| OPs | company | 5% | 75% | 100% | 3% | 96% | 2/4 |
| displace, no alternate | company | 8% | 100% | 100% | 0% | 99% | 2/4 |
| displace to an alternate 150 m back | company | 4% | 100% | 100% | 0% | 99% | 2/4 |
| OPs + displace to an alternate | company | 15% | 100% | 100% | 3% | 98% | 2/4 |
| none | platoon | 2% | 67% | 100% | 8% | 0% | 3/4 |
| OPs | platoon | 12% | 69% | 100% | 8% | 0% | 3/4 |
| displace to an alternate 150 m back | platoon | 2% | 67% | 100% | 8% | 0% | 3/4 |
| attacker unplanned; defender none | company | 0% | 0% | 41% | 12% | 96% | 2/4 |
| attacker unplanned; defender OPs | company | 0% | 3% | 58% | 16% | 88% | 2/4 |
| no missions either side (the free bomb); defender OPs | company | 0% | 0% | 0% | 3% | 95% | 1/4 |

(Row "no missions either side" without OPs: 0% / 15% / 55%, from the
eleventh round.)

What it says:
- **The OPs work as a rule.** In a company attack the defender first sees
  the attacker at about 650 m instead of 300 m, from turn 1.
- **Where the defender has only the free bomb, OPs win the defence
  outright.** The attacker's 3–4:1 attack goes from 55% to 0%: a bomb a
  turn on an attacker seen from 650 m.
- **Everywhere else OPs *help the attacker*, and we do not yet know why.**
  At company 2:1 the attacker's win goes from 47% to 75%. At platoon 1:1,
  with no fire at all, it goes from 2% to 12%, and the attacker also first
  sees the defender a little further out (300 m against 250 m). Ruled out so
  far:
  - the defender spending its missions early (holding them until the
    attacker is inside 500 m changes nothing: 48% and 72%);
  - the OP command groups standing inside the attacker's planned targets
    (weapons squads as OPs give 66% at company, 12% at platoon);
  - the defending squads firing early (none fire beyond 300 m either way).
  The defending platoon's command group moves more with OPs (42 moves in 20
  battles against 29). That is the lead to follow: something in the drill
  reacts to an early contact.
- **Displacing, even to a prepared alternate, still hurts the defender**
  at company (2:1 goes from 47% to 100%). The alternate position gives it
  cover when it gets there, but it runs through the attacker's fire to reach
  it, and the attacker, now seeing it move, walks its missions onto it.
  Displacement stays off by default.
- None of this touches the attacker who wins without bleeding (0–3% at
  3–4:1). Seeing further only helps if the defender's fire can use it.

**Rerun with the drill fixed** (same settings). The lead above was half of
it: the drill gave the defender's squads a hold-fire order and its command
groups none, so their covering fire answered anything the side had seen at
300–400 m and gave them away. Counted over 100 platoon 1:1 battles, the
defender's covering shots beyond 300 m came from command groups only, 125
without OPs and 345 with them. `drill.ts` now gives a defending command group
the squads' fire discipline.

| Row | Echelon | 1:1 win | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Out by HE | Targets |
|---|---|---|---|---|---|---|---|
| eleventh: rule on, the default plan | squad | 4% | 49% | 77% | 17% | 0% | 4/4 |
| eleventh: rule on, the default plan | platoon | 1% | 67% | 100% | 8% | 0% | 3/4 |
| eleventh: rule on, the default plan | company | 1% | 46% | 100% | 0% | 99% | 3/4 |
| eleventh: attacker 2 mortar planned | company | 0% | 0% | 54% | 17% | 99% | 2/4 |
| eleventh: attacker 4 mortar unplanned | company | 0% | 0% | 41% | 11% | 98% | 2/4 |
| eleventh: none either side (the free bomb) | company | 0% | 0% | 42% | 26% | 50% | 2/4 |
| plan: OPs | company | 10% | **83%** | 100% | 3% | 94% | 2/4 |
| plan: displace, no alternate | company | 10% | 100% | 100% | 0% | 99% | 2/4 |
| plan: displace to an alternate 150 m back | company | 4% | 100% | 100% | 0% | 99% | 2/4 |
| plan: OPs + displace to an alternate | company | 21% | 100% | 100% | 3% | 97% | 2/4 |
| plan: OPs | platoon | 1% | 59% | 100% | 8% | 0% | 3/4 |
| plan: displace, no alternate | platoon | 1% | 67% | 100% | 8% | 0% | 3/4 |
| plan: displace to an alternate 150 m back | platoon | 1% | 67% | 100% | 8% | 0% | 3/4 |
| plan: OPs + displace to an alternate | platoon | 1% | 59% | 100% | 8% | 0% | 3/4 |
| attacker unplanned; defender OPs | company | 0% | 3% | 64% | 17% | 83% | 2/4 |
| the free bomb; defender OPs | company | 0% | 0% | 0% | 4% | 90% | 1/4 |

- **At platoon the puzzle is gone**: OPs now help the defender a little (2:1
  67% → 59%), as they should.
- **At company OPs still help the attacker, more than before** (2:1 46% →
  83%, and unplanned 3–4:1 41% → 64%). The cause is found, below: it is a
  rule, not the harness.
- With only the free bomb, OPs still win the defence outright (3–4:1: 42% →
  0%).

**Why OPs help the attacker at company: seeing the target makes a mission
slower.** Company 2:1, 60 battles a row, the defender's 4 mortar missions
counted as they are called:

| Defender | Attacker wins | Defender's calls | Median turn | Median gap to the attacker | Straight to effect |
|---|---|---|---|---|---|
| no missions, OPs or not | 60/60 | 0 | — | — | — |
| missions, no OPs | 29/60 | 65 | 11 | 209 m | 65 of 65 |
| missions, OPs | 49/60 | 142 | 6 | 452 m | 41 of 142 |
| missions, OPs, but its fire counted as unobserved | **23/60** | 238 | 3 | 601 m | 238 of 238 |
| missions held until the attacker is inside 300 m of the command group, no OPs / OPs | 53 / 56 of 60 | 36 / 25 | 11 | 209 m | all |

- Decisions 33–34: a mission its side **sees** adjusts, one round at a time
  (a mortar every second turn, up to 4), before its 12 rounds for effect. A
  mission **nobody sees** fires for effect at once, at first-round accuracy.
- Without OPs the defender sees the attacker only at about 200 m, where its
  calls cannot be observed from the line, so every one goes straight to
  effect. With OPs it sees the attacker at 450 m, its calls are observed, and
  they adjust onto a force that keeps walking out from under them. The
  missions are spent before the assault.
- The same OPs with the fire counted as unobserved **help the defender**
  (29 → 23 of 60). Holding the calls until the attacker is close makes it
  worse, so the timing is not the lever; the method is.
- **This is a rules question for the author.** In doctrine the observer
  chooses the method in the call itself: *adjust fire*, or *fire for effect*
  straight away when the target's location is good enough or surprise
  matters. Today the engine chooses, and against a moving target it chooses
  the slower one exactly when the side can see.
- The eleventh round's figures barely move with the fix (company 2:1 47% →
  46%).

## Thirteenth round: the caller chooses the method, 2026-09-23

The author's ruling on the twelfth round: **the caller chooses adjust fire or
fire for effect at once** (decision 39); for a simulated lower echelon, Jev
will. The harness takes `method=effect` in `--fires` and `--defender-fires`.

Company, Western drill, full cover, 200 battles a cell, decision 37 on, the
new defaults. Attacker 4 mortar missions, planned unless the row says so.
Defender 4 mortar missions registered 200 m and 400 m out.

| Defender | Attacker | 1:1 win | ~2:1 win | 3–4:1 win | 3–4:1 attacker down | Out by HE | Targets |
|---|---|---|---|---|---|---|---|
| adjusts, no OPs | planned | 1% | 46% | 100% | 0% | 99% | 3/4 |
| fire for effect, no OPs | planned | 1% | 46% | 100% | 0% | 99% | 3/4 |
| adjusts, OPs | planned | 10% | 83% | 100% | 3% | 94% | 2/4 |
| **fire for effect, OPs** | planned | **2%** | **49%** | **99%** | **25%** | 98% | **4/4** |
| fire for effect, OPs | unplanned, adjusts | 0% | 4% | 33% | 22% | 96% | 2/4 |
| fire for effect, OPs | unplanned, fire for effect | 1% | 21% | 96% | 29% | 97% | 3/4 |

- **Without OPs the method changes nothing**: the defender sees the
  attacker only when its calls cannot be observed anyway, and those went
  straight to effect already.
- **With OPs and fire for effect the company meets all four targets** — the
  first configuration in any round to do so. And the winning attacker
  **bleeds**: 25% of its men at 3–4:1, inside the 10–30% target, where every
  earlier row with fire support gave 0–4%. The defender seeing the attack
  coming, and bringing its fire down at once, is what the tenth round was
  missing.
- An attacker without planned targets does better firing for effect too
  (3–4:1: 33% → 96%). Adjusting onto a hidden defender that nobody of its
  side can see was never possible; what it lost was the time.
- So **the harness's best company configuration** is now: attacker 4 mortar
  missions planned; defender 4 mortar missions registered, observation posts,
  fire for effect. The harness's own default stays `adjust`, so every earlier
  row reproduces.

## Fourteenth round: nobody knows exactly where the enemy is, 2026-09-28

The author's question: in an attack neither side knows exactly where the
other is, so a pre-planned fire cannot be accurate. Was that accounted for?
Only in the engine. The harness's attacker planned its fires on the **exact
centre** of each defending position, taken from the layout. The smart
attacker built its fire plan around the same exact centre. Rules decision 51
adds the two halves, both off by default in the harness so every earlier row
reproduces:

- `--planning-error [share]`: the attacker's planned targets are where its
  start line would judge each position to be. They are off along the sight
  line by `share` of the range (0.2 unless given) and across it by 10 mils.
  The defender's registered approach points are off the attacker's real
  line by the same share of their distance.
- `--location-error`: every sighting in the game carries the error
  (`GameOptions.locationError`).

The tables below were measured before a review tightened how repeated
sightings combine (at most once an observer a turn). They were rerun on the
final code; see *Rerun* at the end of the round.

Company, plain drill, full cover, morale on, 300 battles a cell, seeds from
1000. Both sides have the calibrated mortar section (decision 43: 12
missions, fire for effect).

| Planning error | Location error | 3:1 win | 3:1 out by HE | 2:1 win | 2:1 out by HE |
|---|---|---|---|---|---|
| none | off | **95%** | 75% | 7% | 69% |
| none | on | 93% | 76% | 5% | 69% |
| 0.2 | off | 21% | 67% | 0% | 57% |
| **0.2** | **on** | **20%** | 69% | **0%** | 57% |

How big the planning error has to be (location error on):

| Planning error (share of range) | Off by at ~700 m (1 SD) | 3:1 win | 2:1 win |
|---|---|---|---|
| 0 | 0 | 93% | 5% |
| 0.05 | 35 m | 66% | 1% |
| 0.1 | 70 m | 41% | 0% |
| 0.15 | 105 m | 29% | 1% |
| 0.2 | 140 m | 20% | 0% |
| 0.3 | 210 m | 13% | 0% |

The attacker's method, planning error 0.2 and location error on (none, off
in brackets):

| Attacker's fires | 3:1 win | 2:1 win |
|---|---|---|
| fire for effect on the plan (calibrated) | 20% (95%) | 0% (7%) |
| adjust, not registered | 5% (25%) | 0% (0%) |
| fire for effect, registered on the plan | 22% (95%) | 0% (17%) |
| adjust, registered on the plan | 22% (95%) | 0% (17%) |

The last two rows are identical by construction, not a harness bug: a
registered target goes straight to effect whatever the method (decision 39).

The thirteenth round's best configuration (Western drill; attacker 4
missions registered, fire for effect; defender 4 missions registered at 200
and 400 m, observation posts, fire for effect), 200 a cell:

| Planning error | Location error | 3:1 win | 2:1 win |
|---|---|---|---|
| none | off | 51% | 36% |
| 0.2 | off | 15% | 5% |
| 0.2 | on | 21% | 3% |

### What it says

- **The attack's success was the fire plan's perfect intelligence.** With
  the plan off by an eye's error the calibrated 3:1 attack wins 20%, not
  95%, and explosives fall from 75% of losses to 69%. The attacker's bombs
  fall around where it thought the platoon was, and the platoon, dug in with
  overhead cover and a lethal area of a few tens of metres, is not there.
- **Even a small error costs most of it.** At 5% of the range, 35 m, the
  3:1 attack already falls to 66%. A mortar bomb's lethal area on the
  research figures is a disc of about 12 m radius, and a squad in overhead
  cover is hurt only by a near-direct hit. That is why the answer is so
  sensitive.
- **Location error alone changes little** in the calibrated battles (2
  points either way; 6 in the Western-drill 3:1 row, 200 battles a cell, which
  is inside its noise). By the
  time a side sees an enemy, it is inside 300–400 m. At that range the
  error is 60–80 m along the line, and repeated sightings of a force
  holding still bring it down. The defender's calls on a moving attacker
  were never precise anyway (first-round CEP 100 m).
- **Adjusting fire cannot rescue a wrong plan.** An adjusted mission walks
  its rounds onto the point it was given, not onto the enemy. The attacker
  sees the dug-in defender too late to give it a better point. Adjusting
  also spends minutes, which is why it does worse than firing for effect.
- **So under realistic intelligence, 3:1 does not win against a prepared
  platoon in the harness.** That breaks the design principle, so it is an
  open question for the author (README, decision 51). What gives an attacker
  the defender's location in reality is reconnaissance: observers,
  patrols, a UAV, contact with the forward edge. The harness's attacker has
  none of these. The defender's side has observation posts (decision 38),
  and the attacker's side needs its equivalent before the fire plan can be
  judged.

### Rerun on the final code

The first table, rerun after repeated sightings were limited to one
estimate an observer a turn (300 a cell, same seeds):

| Planning error | Location error | 3:1 win | 3:1 out by HE | 2:1 win | 2:1 out by HE |
|---|---|---|---|---|---|
| none | off | 95% | 75% | 7% | 69% |
| none | on | 95% | 75% | 6% | 69% |
| 0.2 | off | 21% | 67% | 0% | 57% |
| 0.2 | on | 20% | 67% | 0% | 57% |

Nothing that matters moved. Location error alone now costs the attacker
nothing at 3:1 (95%, was 93%).

## Fifteenth round: reconnaissance before the attack, 2026-09-29

The author: "let's see how sending recon affects this — the use of recon is
a lesson worth teaching." Rules decision 52 gives the drill a reconnaissance
(`--recon N`): the N squads nearest the objective go ahead scouting on
hold-fire, and the rest wait until the side has found something. The fire
plan can wait for the scouts too (`wait=on`, or `--fires calibrated-wait`).

Company, morale on, 300 battles a cell. Fires planned on an estimate (0.2),
location error on, and the defender has the calibrated mortar section.

**Plain drill** (the defender opens fire at 400 m):

| Attacker | 3:1 win | 3:1 turns | 3:1 attacker down | 2:1 win |
|---|---|---|---|---|
| no recon, fires on the estimate | 20% | 12 | 25% | 0% |
| 1 scout, fires on the estimate | 37% | 23 | 30% | 6% |
| **1 scout, fires wait for it** | **59%** | 22 | 32% | 0% |
| 2 scouts, fires wait | 33% | 22 | 29% | 0% |
| 3 scouts, fires wait | 12% | 21 | 26% | 0% |
| 1 scout, fires wait, adjusting | 15% | 23 | 28% | 0% |
| *1 scout, fires wait, on the truth (no planning error)* | *71%* | 20 | 33% | 0% |
| *no recon, on the truth (the old harness)* | *95%* | 10 | 38% | 7% |

**Western drill** (the defender holds its fire to 200 m):

| Attacker | 3:1 win | 2:1 win |
|---|---|---|
| no recon, fires on the estimate | 7% | 0% |
| 1 scout, fires wait for it | 1% | 0% |

The 3:1 turns and losses are the loser's median for the row where the
attacker mostly loses, and the attacker's own where it mostly wins.

### What it says

- **One scout is worth most of what perfect intelligence was.** Against a
  defender that opens up at 400 m, one squad sent ahead finds the position by
  drawing its fire. The guns fire on its report, about 300 m out and 60 m
  off, and the attack triples its chance, 20% to 59%. In a traced battle the
  scout lost 8 of 9 men, and the main body went in untouched and won.
- **The guns have to wait for it.** Firing the plan anyway while the scout
  goes forward gives 37%, since half the missions are spent on the
  estimate.
- **Send one.** Two scouts give 33% and three give 12%. More squads out in
  front means more men under the defender's small arms and mortars, and
  those men count toward the attacker's breakpoint.
- **Adjusting is still worse than firing for effect** (15%): the scout sees
  the rounds land, but adjusting takes minutes the scout does not have.
- **It takes twice as long**: 20–25 turns instead of 10–12. That is the
  price of reconnaissance, and the game should show it.
- **Against fire discipline the scout finds nothing.** Under the Western
  drill the scout reaches 250 m and never sees the dug-in position. A force
  holding still is found only inside 20 m (the document's hidden-enemy band),
  and this defender does not fire at a single squad. Its mortars see the
  scout (a mover, in the 300 m band) and destroy it, and indirect fire gives
  nothing away. With the scout gone the main body is released blind. So
  **reconnaissance here works only by drawing fire**. Finding a still
  position by watching it, which is what a real patrol does with optics from
  hundreds of metres, cannot happen under the 20 m band. That is a question
  for the author (README, decision 52).

## Sixteenth round: watching finds a still enemy, 2026-09-29

The author: "let observers find a still enemy further than 20 m." Rules
decision 53 (`--still-detection`): a force in position finds a still enemy
out to 300 m (600 m from an observation post), at its chance inside 20 m
falling off in a straight line to the edge. The scouts can bound and
observe (`--watch N`: halt N turns after each 50 m bound).

Company, morale on, fires planned on an estimate (0.2), location error on,
the defender's calibrated mortars, the attacker's fires waiting for contact
(`--fires calibrated-wait`), one scout (`--recon 1`). 300 battles a cell
(200 for the experiment).

| Scout | Still detection | Plain 3:1 | Plain 2:1 | Western 3:1 | Western 2:1 |
|---|---|---|---|---|---|
| walks on | off | 59% | 0% | 1% | 0% |
| walks on | on | 60% | 0% | 1% | 0% |
| halts 1 turn a bound | off | 66% | 0% | 1% | 0% |
| halts 1 turn a bound | on | 64% | 0% | 1% | — |
| halts 2 turns a bound | off | 60% | 0% | — | — |
| halts 2 turns a bound | on | 57% | 0% | — | — |
| halts 4 turns a bound | either | draw (60 turns) | draw | — | — |
| *experiment: halted scout sees 600 m* | on, halts 1 | *35%* | *1%* | *42%* | *5%* |
| *experiment: halted scout sees 600 m* | on, halts 2 | *32%* | *0%* | *38%* | *1%* |

Without the scout, still detection moves nothing either (plain 20% → 20%,
Western 7% → 6%).

### What it says

- **The rule is symmetric, and the defender wins the exchange.** A traced
  battle (Western drill, halting 2 turns): the scout halted 400 m, 350 m,
  then 300 m out, found nothing (still detection reaches 300 m, and its
  chance is nil at the edge), and at 300 m was shelled by the defender's
  mortars. Five defending forces had been watching it at the same 300 m.
  (The halts come every 6 turns rather than every 3 because out ahead the
  scout is outside its command group's every-turn order band.)
- **Watching longer only costs time.** Halting 4 turns a bound, the attack
  never arrives within the harness's 60 turns.
- **Optics would make the lesson.** The experiment, a halted scout that
  sees a still force as far as an observation post (600 m), is not in the
  code. Against fire discipline it takes the 3:1 attack from 1% to 42%.
  Against the plain drill it lowers it, 64% to 35%: the scout finds the
  position sooner but from twice as far, and a report from 600 m is off
  by twice as much (120 m along the line, rules decision 51). So what the
  scout needs is to see further than it is seen, and then to get close
  enough, or look long enough, to fix the position. That is a question for
  the author (README, decision 53).

## Seventeenth round: binoculars, and a longer look, 2026-09-29

The author: "give scouts binoculars and let a longer look sharpen it."
Rules decision 54: a halted scout watches as an observation post does
(`--binoculars`), and a force in position keeps its eyes on a still enemy
it has found, each turn's look sharpening the report (`--keep-eyes-on`).
The drill finds, fixes, then assaults (`--look N`: the main body waits N
consecutive turns of the scouts holding the enemy at the objective), and the
guns can wait for a sharp report (`aim=N`).

Company, morale on, 200 battles a cell. Fires planned on an estimate (0.2),
location error on, still detection on, the defender's calibrated mortars,
one scout bounding and halting one turn a bound, and the attacker's mortars
firing for effect only on what the side has seen.

| Scout | Look | Guns wait for | Western 3:1 | Western 2:1 | Plain 3:1 | Plain 2:1 |
|---|---|---|---|---|---|---|
| eyes | — | any report | 1% | 0% | 66% | 0% |
| eyes | 4 turns | ≤40 m | 1% | 0% | 70% | 0% |
| binoculars | — | any report | 21% | 1% | 26% | 0% |
| **binoculars** | **4 turns** | any report | **86%** | 1% | **95%** | 1% |
| binoculars | 4 turns | ≤40 m | 82% | 3% | 90% | 2% |
| binoculars | 8 turns | ≤40 m | 85% | **21%** | 92% | **21%** |

The Western drill's defender holds its fire to 200 m; the plain drill's
opens up at 400 m.

### What it says

- **Find, fix, then assault.** With binoculars and a 4-turn look the 3:1
  attack wins 86–95%, where it won 1–66%. That is what perfect intelligence
  gave before decision 51 (95%), now earned by a scout.
- **Binoculars alone make it worse** (21–26%): the scout finds the position
  at 600 m, the company goes at once, and the guns fire on a report 60 m
  off. The look is the half that pays.
- **The look is what sharpens it.** In a traced battle (Western drill, seed
  1002) the scout bounded and halted forward and found a squad at 550 m on
  turn 8, 39 m off. Held in sight, the report narrowed to 28, 23, 20, 18 and
  14 m. The guns landed 0–12 m from the squads, the defence broke on turn 18
  with 13 men down, and the attacker lost nobody.
- **Waiting for a 40 m report adds nothing** once there is a look: by the
  time the company goes, the report is sharper than that anyway.
- **A longer look buys 2:1** (21% at 8 turns) at the cost of time: battles
  run 38–47 turns.
- **Without binoculars the look buys nothing**: the scout sees nothing it
  can hold at 300 m before the defender's mortars find it.
- The scouts no longer stop for a command group glimpsed away from the
  objective: in an earlier version the scout's binoculars picked up the
  defender's moving command group from the start line, the scout stopped
  there, and the company went in blind.

### With a floor on the look, 2026-09-29

The author: 85% is the upper bound for 3:1. The look had no limit: a report
watched long enough became as good as a laser fix. Now it sharpens only to
CAT IV's best (31 m circular error, `BEST_VISUAL_FIX_CE_M`). The same
configuration, binoculars, the guns waiting for any report, 300 a cell:

| Drill | Look | 3:1 before | 3:1 with the floor | 2:1 before | 2:1 with the floor |
|---|---|---|---|---|---|
| Western | 4 turns | 86% | **82%** | 1% | 0% |
| Western | 8 turns | 85% | **83%** | 21% | 2% |
| plain | 4 turns | 95% | 92% | 1% | 2% |
| plain | 8 turns | 92% | 91% | 21% | 1% |

(The "before" 8-turn rows also waited for a report within 40 m.) Against the
Western drill, whose defender keeps its fire discipline, the 3:1 attack sits
inside the author's 85%. The plain script's defender opens fire at 400 m and
gives its position away, and there it is still above. The 2:1 attack's 21%
at an 8-turn look came from the unlimited sharpening.

## Eighteenth round: the scenarios on their own ground, headless, 2026-09-29

The harness is flat and empty; the scenarios are on the tel. The browser tool
plays them at two minutes a battle and disagreed with the harness (the scout
did not pay there). `npm run scenario-sim` (`src/sim/scenarioBattle.ts`)
plays a generated scenario headless, about 150 battles a minute:
- the **squads on both sides fight by the drill**, the executor the real
  game uses (only squad and platoon are scripted in the game);
- the **attacking company commander is scripted**, a stand-in for Jev
  (backlog 15). `CompanyPlan` holds its choices: where it thinks the enemy
  is (the tasking, spoilt by an eye's error, drawn as the browser tool draws
  it), whether it registers its plan, whether its guns wait for the scouts,
  where the company waits (`--wait-in dead-ground`), and where the scouts
  watch from (`--scout-from vantage`);
- the **defender** holds by the drill and calls its mortars, for effect, on
  the nearest attacker it knows of, as the browser tool's defender does.

Two tools for the commander, in `src/app/deadGround.ts`, both reading the
ground with the engine's own sight test: **dead ground** (the nearest spot
out of sight of where the enemy is or is thought to be) and a **vantage
point** (the spot 350–550 m from where the plan puts the enemy that sees
most of it, on the attacker's side: beyond a still force's 300 m, inside
binoculars' 600 m). The drill waits where the order says (`DrillTask.waitAt`)
and sends its scouts to the observation point (`DrillTask.scoutTo`).

Company, morale on, 200 battles a row, seeds from 1000, the scenarios' own
fire (12 mortar missions a side), decisions 51–54 on as the scenarios have
them. The plan is on an estimate unless the row says so. Recon: one scout
bounding and halting a turn a bound, a 4-turn look, the guns waiting for it.

| Company | Drill | 3:1 (`telAzekaAssault`) | 2:1 (`telAzekaAssault2`) |
|---|---|---|---|
| plan on the truth | plain | 68% | 32% |
| plan on the truth | Western | 76% | 40% |
| plan on an estimate | plain | 20% | 9% |
| plan on an estimate | Western | 23% | 11% |
| + a scout, straight at the objective | plain | 21% | 7% |
| + a scout, straight at the objective | Western | 18% | 7% |
| + the company in dead ground | plain | 24% | 7% |
| + the company in dead ground | Western | 16% | 7% |
| + the scout to an observation point | plain | **28%** | **16%** |
| + the scout to an observation point | Western | **18%** | **15%** |

### What it says

- **The runner agrees with the browser, not the harness.** Seeds 11–18
  without recon: 1 of 8 and 0 of 8 (the browser 2 of 8 each). With a scout
  the attack does not come near the harness's 82–92%.
- **On the tel, the plan on the truth wins 68–76% at 3:1**, inside the
  author's 85%. The loss to an estimated plan (to 20–23%) is as on flat
  ground.
- **Dead ground changes nothing here**: the start line is already out of
  sight of where the plan puts the enemy, and the company lost nothing while
  it waited (a median 0–5 men, the scout's).
- **A scout straight at the objective finds the position at about 260 m**,
  the slope hiding it until then. That is inside the defenders' own 300 m,
  and they see it back and shell it.
- **A scout sent to an observation point** sees from outside that reach and
  lives (the company's losses while waiting fall to 0). The 3:1 attack gains
  a little (plain 20% → 28%), the 2:1 more (9% → 16%). In a traced battle
  the scout found one squad on its way, the guns neutralised it in four
  missions landing 16–19 m off, and the rest of the platoon stayed out of
  its sight.
- **Found on the way: a lockstep** between bound-and-observe and command.
  Out of the every-turn order band a scout that was refused its bound still
  counted it as made, so each turn it could be ordered it wanted to halt,
  and it never moved again. Fixed in the drill: a bound counts only if the
  order got through.
- **Open.** Why the tel stays near 20–30% where flat ground gives 82%: the
  observation point is chosen by what it sees of the plan's points, which
  may be the wrong ones (the plan is off by up to 150 m); one scout sees one
  squad at a time; and the company's assault up the slope. The next traces
  should compare where the scout watches from with where the squads are.

### Why the tel stays low, traced, 2026-09-29

**Where the scout watches from, against where the squads are.** On seed
1000–1005 the observation point the commander chose saw two of RED's three
squads at most, and so did the best spot chosen on the true positions:
squad A-2, on the east of the shoulder, is hidden from every spot 350–550 m
out on the attacker's side. It can be seen only from the east, from the
valley below the tel's east face, and **no spot in reach sees all three**.
One scout can never fix the whole position. Two smaller faults went with
it: the ring was measured from the plan's centre, so on two seeds the point
was 250–320 m from a squad, inside its reach; and the walk to it was
130–400 m.

So the commander now chooses **several observation points**
(`bestVantages`), each for what the others cannot see, each at least 350 m
from every point the plan suspects, and gives one to each scout. On
Tel Azeka with the true positions it sends one scout south-west and one
east.

**The company level moved out of the drill** (the author's item from the
architecture proposal). `SquadDrill.recon` is gone. `app/company.ts` holds
the company's decisions: `CompanyOrders` (which forces scout and from
where, whether the rest hold and where, whether the scouts lie up) and
`ScriptedCompany`, the rule-based commander that issues them. Jev will
issue the same orders. The drill keeps what a squad does:
`SquadDrill.scouting.watchTurns` (bound and observe), holding its fire,
lying up at its point, waiting where told. The harness and the headless
runner both use the same commander (`--recon N`, `--look N`, `--watch N`
as before, `--scout-from vantage`). The flat harness reproduces the
seventeenth round (Western drill, binoculars, 4-turn look: 83% at 3:1, 1%
at 2:1).

On the tel, 200 battles a row, a 4-turn look, the guns waiting for the
scouts, the company in dead ground:

| Scouts | Guns wait for | Drill | 3:1 | 2:1 |
|---|---|---|---|---|
| one, one observation point | any report | plain | 31% | 17% |
| one, one observation point | any report | Western | 24% | 14% |
| two, two points | any report | plain | 32% | 23% |
| two, two points | any report | Western | 25% | 24% |
| two, two points | ≤40 m | plain | **37%** | **23%** |
| two, two points | ≤40 m | Western | **28%** | **25%** |

**Where the guns aim.** Over 40 battles (two scouts, ≤40 m, plain), 416
missions: median 22 m from the nearest live defender, 10% within 5 m, 37%
within 15 m. The aim is good. But **half the missions went at forces in the
open, the command groups**, and the other half at squads under overhead
cover, where a mortar mission does little (decision 48). The defence loses
16–20% of its men. The commander fires on the enemy nearest the objective,
and a platoon's command group near its squads is that as often as a squad
is. Killing it does not break a defence, whose breakpoint counts men.

**Open for the author:** which target the company's guns should take when
the scouts have found several. The squads (what holds the position) or the
command group (what directs it)? In the game that is the company
commander's call, so Jev's.

## Nineteenth round: an agent as Jev, and what it found, 2026-09-29

**An agent in Jev's place.** `npm run jev-sim` puts the attacking company
commander's decisions to whoever answers them as typed questions
(`src/sim/companyQuestions.ts`): how many scouts and from which observation
point, where the company waits, send it in now, which way, whether the
scouts give a base of fire, which mark the mortars fire on (or smoke), and
what a scout in trouble does. A battle is its seed and the answers so far,
replayed each run to the next question, so an agent never touches the
game's state, and the picture it is given is drawn only from its side's
view. Two Claude agents played seeds 11–14 of each assault.

| Seeds 11–14 | Agent | Scripted, best then | Scripted, no recon |
|---|---|---|---|
| 3:1 | 3 wins, 1 loss | 2 wins, 2 losses | 1 win, 1 draw, 2 losses |
| 2:1 | 1 draw, 3 losses | 4 losses | 1 draw, 3 losses |

Both agents found on their own that three or four missions on one squad
before the company moved took it out, where missions spread about did
little, and that firing on the command group did almost nothing.

**What they found wrong, and what changed:**
- **A bug: scouts froze short of their points.** The commander told every
  scout to lie up as soon as the side had any enemy near the objective in
  sight; the first glimpse of a command group froze them wherever they
  were, in five of the eight battles. Now a scout on its way goes on, and
  lies up at its point; at its point it does not give up while the enemy
  is in sight.
- **Losing a command group did nothing to orders or fire.** Rules decision
  55.
- **The questions lacked what a commander has** (item 2): when the attack
  is called off, a damage report after a mission (in words, as the side
  saw it), firing on last-seen marks, what each observation point sees,
  and the danger-close lift. Added.
- **No control after "go"** (item 3): now the axis (straight, or by a
  scout's observation point), a base of fire from the scouts, mortar smoke
  once the company is moving, and a scout under fire or slow can be told to
  go on, lie up or pull back. Smoke costs no mission in the engine: nothing
  rations it.

**The scripted commander again**, with the scout fix and decision 55 in,
200 battles a row on the tel (two scouts at two points, a 4-turn look, the
company in dead ground, the guns waiting for a mark within 40 m):

| Guns take first | Drill | 3:1 | 2:1 |
|---|---|---|---|
| nearest the objective | plain | 46% | 32% |
| **squads** | plain | **59%** | **39%** |
| command groups | plain | 25% | 23% |
| squads | Western | 39% | 35% |
| command groups | Western | 25% | 25% |

(Before the scout fix: 28–37% and 23–25%.) Squads first is the best rule
the scripted commander has. Command groups first is the worst even with
decision 55: a defender holds on standing orders, and the one that calls
its mortars is behind the summit.

## Twentieth round: the mission's deadline, 2026-09-29

Rules decision 58 gives each attack a deadline; the Tel Azeka battles have 45
turns. Without one, a company that scouts first (two scouts, each from an
observation point, a four-turn look, the rest in dead ground, fires held for
contact, aim 40 m) won its attacks in a median 32 turns at 3:1 and 34 at 2:1,
p90 37 and 45, longest 44 and 57 (60 seeds each). With the deadline, 200 battles
each from seed 1000:

    npm run scenario-sim -- --n 200 --recon 2 --watch 1 --look 4 --wait-for-contact --aim 40 --scout-from vantage --wait-in dead-ground

| Scenario | Attacker wins | Defender wins (out of time) | Draws | Turns (median) |
|---|---|---|---|---|
| telAzekaAssault (3:1) | 41% (46% before) | 58% (6%) | 2% | 32 |
| telAzekaAssault2 (2:1) | 30% (32% before) | 67% (3%) | 4% | 30 |

The clock takes the slowest attacks: a scripted company that keeps looking
while its scouts lose and regain the enemy. That is the lesson it is there to
teach: recon has a price in time as well as men.

## Twenty-first round: platoon control of the assault, 2026-09-29

Rules decision 59 lets the company commander task its platoons once it goes.
Two fixed answer policies through the question tool, 30 seeds each from 1000
(two scouts to the first observation point, the company in dead ground, go
after four turns holding the enemy in sight or at turn 25, mortars on marks in
sight, the scouts firing in support):

| Policy | 3:1 wins | 3:1 attacker down | 2:1 wins | 2:1 attacker down |
|---|---|---|---|---|
| Every platoon assaults at once | 12/30 | 17% | 3/30 | 22% |
| First platoon a base of fire, the rest bound by platoon and hold short until the fires lift | 16/30 (7 lost out of time) | 15% | 8/30 (5 lost out of time) | 18% |

Control wins more and loses fewer men, and costs time: half its 14 losses at
3:1, and 5 of its 22 at 2:1, were to the deadline (decision 58); the attack
that goes in all at once never ran out of time. The
policy lifts the fires the first turn it is asked; a commander who times the
lift to the last rounds is not measured here.

## Twenty-second round: a reserve and the counterattack, 2026-09-30

Every battle before this one was an attack on a defender that never left
its holes: all three of the platoon's squads forward, no reserve, and no
drill that moved a defender forward. The author ruled (decision 60): a squad
in reserve, and the platoon counterattacks by drill. On the tel, RED-A-1
goes back to (570, 460), dug in beside the platoon command group, 100–112 m
from each forward position. It is the squad whose post saw none of the
approach that the other two did not (from full cover, over a grid of the
southern approach: A-2 sees 192 points, 138 of them only it; A-3 156, 86
only it; A-1 91, none only it). No spot within 170 m of both forward
positions is out of sight of the whole approach; the tel's south face is a
forward slope.

200 battles a row from seed 1000, the nineteenth round's company (two
scouts to two observation points, a four-turn look, the company in dead
ground, the guns waiting for a mark within 40 m), with the plain drill:

| Guns take first | 3:1 before | 3:1 with a reserve | 2:1 before | 2:1 with a reserve |
|---|---|---|---|---|
| squads | 56% | 62% | 36% | 32% |
| nearest the objective | 41% | 52% | 30% | 28% |
| command groups | 23% | 32% | 23% | 21% |

**Almost no counterattack went in**: none in the squads-first and nearest
rows, 1% of battles in the 3:1 command-groups row, and none of those held
the position. Switching it off (`--no-counterattack`) gives the same
squads-first row to the battle. Tracing 40
battles, the nearest any attacker came to a forward position was 148 m, and
usually 210–250 m: every battle ended at a breakpoint after fire,
before an assault. So the change in the table is the layout alone: two
squads forward instead of three helps the attacker at 3:1 by 6–11 points
and does little at 2:1 (−2 to −4, inside the noise of about ±3 points at
this count).

**With the mortars taken off both sides**, so the infantry has to close
(a scratch variant, 60 battles from seed 1000, squads first):

| | 3:1 wins | defender down | counterattacked (held at end) | 2:1 wins | counterattacked (held at end) |
|---|---|---|---|---|---|
| counterattack | 72% (7 lost out of time) | 35% | 30 (3) | 40% (8) | 25 (5) |
| reserve holds | 57% (11) | 34% | — | 35% (12) | — |

The reserve goes in half the battles, and it **helps the attacker**. A trace
shows why: it goes when both forward squads are out, and by then the
platoon is at its breakpoint (16 of 32 men down, on turn 31, in the one
traced). It leaves its hole, takes losses and breaks in the open, and the
side gives up sooner; defenders that would have held to the deadline lose
instead. The rule does not ask whether a counterattack can succeed. Asked
whether it should go at once, only above some strength or against no more
than a squad, or only behind fire, the author ruled **at once, before the
attacker consolidates** (2026-09-30), which is what was built. Whether it
pays is left to attacks that reach the position; on the tel today none
does.

## Twenty-third round: a metre climbed costs five, 2026-09-30

Rules decision 61 (author, from the pace research, validation.md
*Infantry pace under fire*): a metre climbed costs 5 m of a bound, not 8.
Same company and seeds as the twenty-second round, 200 battles a row:

| Guns take first | 3:1 at 8 | 3:1 at 5 | 2:1 at 8 | 2:1 at 5 |
|---|---|---|---|---|
| squads | 62% | **77%** | 32% | **58%** |
| nearest the objective | 52% | 70% | 28% | 49% |
| command groups | 32% | 67% | 21% | 41% |

Still no attack closes: the nearest squad ends a median 211 m from a live
defender (255 m at 8). What moved (40 battles of the 3:1, squads first):
the scouts reach their observation points sooner and the main body goes
at a median turn 18 (20); once it goes a moving squad covers 64 m a turn
(52) and the company nets about 25 m a minute (20), still inside the
sources' 15–30; explosives' share falls from 82% to 78% as small arms come
into reach more. The battle ends at a median turn 23 (26).

The spread between a good target order and a poor one narrows (3:1: 67–77%,
was 32–62%): with the mortars on marks earlier, whichever they take first
matters less. **For the author:** at 2:1 the attack now wins 41–58% against
a prepared platoon, which sits badly with the design principle that a
prepared position needs 3:1. It is a consequence of fire, not of closing —
the mortar research under way (how long a dug-in platoon holds under a
mortar section) is the place to look before touching anything else.

## Twenty-fourth round: full cover by the sources, 2026-09-30

Rules decision 62 sets full cover against a shell from FM 7-90 and the WWII
figures (impact: hole 0.03, roof 0.02; air burst: hole 0.13, roof 0.005;
were 0.125, 0.125, 0.625, 0.125). Same company and seeds, 200 battles a row:

| Guns take first | 3:1 at 61 | 3:1 at 62 | 2:1 at 61 | 2:1 at 62 |
|---|---|---|---|---|
| squads | 77% | **47%** | 58% | **18%** |
| nearest the objective | 70% | 46% | 49% | 19% |
| command groups | 67% | 44% | 41% | 17% |

The prepared position has its superiority back, as the design principle
wants: 2:1 fails, 3:1 is an even fight (the author's ceiling for it is
85%). What the guns take first hardly matters now. Explosives' share falls
to 70–74%. When the defender loses (29 of 60 traced), it gives up with 28%
of its men down (64% of them by the mortars) and **35% broken but unhurt**:
morale, not the body count, now breaks it. Still no attack closes (the
nearest squad ends a median 183 m out). Suppression, sampled at each
movement phase over 40 battles: with the attacker 150–300 m off a defending
squad is neither suppressed nor pinned half the time; inside 150 m there
were 11 squad-turns in 40 battles; the attacker's own squads within 250 m
are pinned a fifth of the time. docs/suppression-design.md takes it from
there.

## Twenty-fifth round: suppression, step by step, 2026-09-30

Rules decision 63 (docs/suppression-design.md), built and measured one part
at a time: 200 battles a row, the twenty-fourth round's company, squads
first; suppression sampled at each movement phase over 40 battles.

| Step | 3:1 wins | 2:1 wins | Defender pinned, attacker 150–300 m off | Squad-turns inside 150 m (40 battles) | Nearest attacker at the end |
|---|---|---|---|---|---|
| Decision 62 (before) | 47% | 18% | 28% | 11 | 183 m |
| + S1 reach, S3 roofs | 62% | 34% | 58% | 3 | 258 m |
| + S2 heads down | 81% | 55% | 64% | 18 | 210 m |
| + S4 danger close a risk | 80% | 55% | 64% | 18 | 210 m |
| + S5 assaulted while pinned | 80% | 55% | 64% | 18 | 210 m |

- **S1–S3 made the fire decide sooner, not the assault arrive.** The
  defender is pinned two turns in three while the attacker closes, and,
  blinded (S2), its mortars fire less and worse: the attacker's losses
  fall from 18% to 10%. But it breaks **at range, by nerve**: in the 52 of
  60 traced battles it lost, 729 of its men were broken and 279 down.
- **Why:** as built, every force within a round's suppression reach also
  counts as *bombarded*, and decision 19 takes 5 of every man's nerve a
  turn for that (3.75 in position). S1 widened the reach of that loss with
  the reach of the suppression.
- **S4 and S5 moved nothing on the tel** because no assault arrives: the
  battle is over before the fires would lift. Without mortars (the scratch
  variant, 60 battles) S5 is at work: the 3:1 wins 63% with the
  counterattack and 55% without (72% and 57% before S5).
- **A trial, not built:** suppression from beyond the lethal blast without
  decision 19's bombarded loss gives 3:1 **70%**, 2:1 **49%**; battles last
  to a median turn 30 (26), the nearest attacker ends 166 m out (210 m),
  55 squad-turns inside 150 m (18), and the first counterattacks go in
  (3%). The defender still breaks more by nerve (522 broken, 368 down).

**For the author:** 2:1 winning about half against a prepared platoon sits
badly with the design principle. Whether the wider suppression should carry
decision 19's bombarded loss is the first lever (the trial above); the loss
itself (5 a turn, ours) the second.

## Twenty-sixth round: nerve by cover, 2026-09-30

Rules decision 64: the nerve fire costs is ×2 in the open, ×1 behind
partial cover, ×0.3 in a hole, ×0.15 under a roof. Same company and seeds,
200 battles a row, squads first:

| | 3:1 wins | 2:1 wins | Attacker down | Nearest attacker at the end | Squad-turns inside 150 m (40 battles) | Counterattacked |
|---|---|---|---|---|---|---|
| Decision 63 | 80% | 55% | 10–13% | 210 m | 18 | 0–1% |
| + decision 64 | 70% | **60%** | 7–9% | **125 m** | **94** | **8–13%** |

- **The dug-in defender stops breaking at range.** In the 36 of 60 traced
  battles it lost, 328 of its men were down (54% by small arms, the rest
  the mortars) and 435 broken — against 279 and 729 before. It now loses
  to the attack, not to the shelling.
- **The attack closes**, for the first time on the tel: the nearest squad
  ends a median 125 m out, five times as many squad-turns inside 150 m, and
  the reserve counterattacks in 8–13% of battles (decision 60), not yet
  holding the position at the end in any.
- **But 2:1 wins more (60%), and the odds matter little (3:1 70%).** The
  attacker in the open is rarely under fire: the defender's squads are
  pinned 62% of the time with the attacker 150–300 m off, and a pinned
  force fires at nothing beyond 100 m (decision 63, S2) and guides no
  mortars. So the doubled loss in the open seldom applies (the attacker
  loses 7–9% of its men). **For the author:** S2's reach — the question he
  did not answer — is the lever the numbers point at: a pinned force that
  still fires, at a penalty, within small-arms range would make crossing
  the open cost what decision 64 says it should.

## Twenty-seventh round: pinned fire at range, and the defender's mortars, 2026-09-30

Rules decision 65: a pinned force fires out to 400 m, at half its chance
beyond 100 m. 200 battles a row, squads first:

| | 3:1 wins | 2:1 wins | Attacker down |
|---|---|---|---|
| Decision 64 | 70% | 60% | 7–9% |
| + decision 65 | 66% | 62% | 8–10% |
| trial: no aim penalty beyond 100 m | 67% | 58% | 8–11% |
| trial: a pinned force sees to 300 m | 67% | 58% | 8–10% |
| trial: both | 66% | 55% | 9–11% |

The trials were run by changing `HEADS_DOWN` in a scratch script, not in the
game. None of them moves it: the pinned defender's rifles are not what keeps
the attacker safe. **The defender's mortars are.** Per battle of the 3:1
(60 traced at each commit):

| Code at | Defender's HE missions fired (of 12) | Attacker down (of 86) | …by the mortars and grenades |
|---|---|---|---|
| Decision 62 | 4.3 | 15.0 | 11.5 |
| + S1 reach, S3 roofs | 4.4 | 13.6 | 11.3 |
| + S2 heads down | 3.8 | 8.1 | 6.6 |
| + decisions 64, 65 | 2.5 | 7.7 | 5.0 |

The scripted defender fired a third of its missions even before
suppression, and since S2 each does half as much: its squads are pinned,
so no one observes the fall of shot to adjust it, and its marks go stale.
It also plans nothing — it registers no targets on the approach, which
the planning stage allows (decision 38), and fires only on an attacker in
sight. **So the imbalance is mostly in the scripted defender's fire, the
stand-in for Jev, not in a rule**: a defending company that registered the
approaches and fired on them as the attacker crossed would fire its
missions on the mark without needing an observer. That is the next thing
to build and measure (ours, a harness policy, like the scripted
attacker's).

## Twenty-eighth round: the defender's fire plan, and its command post, 2026-09-30

Two changes to the scripted defence, neither a rule:

- **A fire plan** (`planDefenderFires` in `src/sim/scenarioBattle.ts`, a
  harness policy, ours). In planning the defending company registers its six
  mortar targets (decision 38) on the dead ground 100–400 m in front of its
  positions, toward the attack, nearest first, 120 m apart; in the battle it
  fires on an attacker seen this turn or last within 100 m of one — on the
  mark, needing no observer — before anything else. `--no-defender-plan`
  turns it off.
- **A defending command post stays put** (`drill.ts`). The drill brought
  every command group to 80 m behind its side's squads, defenders' too, so
  RED's company command group walked from behind the summit (600, 200) to
  (549, 418), in the open, into the attacker's shelling. With decision 64
  doubling the nerve fire costs in the open, it broke — in every one of the
  141 turns in 20 traced battles where RED **could not call its mortars at
  all** (decision 55: no one in command). A defender's command group now
  holds where it was set up; an attacker's still follows its squads.

200 battles a row, squads first unless said:

| | 3:1 wins | 2:1 wins | Defender's HE missions | Attacker down | Defender down |
|---|---|---|---|---|---|
| Decision 65 | 66% | 62% | 2.5 | 8–10% | 20–22% |
| + the fire plan | 71% | 61% | 2.4 | 8–10% | 20–24% |
| + the command post holds (squads first) | **23%** | **16%** | **4.5** | 14–17% | 12–16% |
| … nearest the objective first | 21% | 13% | | | |
| … command groups first | 22% | 13% | | | |
| … without the fire plan | 19% | 15% | | | |

The command post was the fault; the fire plan adds about four points at 3:1.
The defender never loses fire control now (0 of 532 turns traced), and its
mortars account for most of the attacker's losses (10.6 of 12.6 men down a
battle). The attacker's own company command group never broke in the traces,
and its fire control held. **The attacker now gives up** at its breakpoint
(30% down, broken or fled) with about a quarter of its men down or broken,
crossing the open under decision 64's doubled nerve loss.

**Against the design principle:** 2:1 fails (13–16%), as it should; 3:1
wins only about one battle in five, where the author's ceiling is 85% and a
3:1 attack on a prepared platoon is meant to succeed. The levers, none
touched: decision 64's ×2 in the open (ours), the attacker's 30% breakpoint
(decision 44, from the sources), and the scripted attacker itself — it
lays no smoke from its mortars and no fire plan of its own beyond firing on
marks.

## Twenty-ninth round: a smarter scripted attacker, and what does not move 3:1, 2026-09-30

The scripted company gained two options (harness policies, ours;
`FirePlanChoices` in `src/sim/scenarioBattle.ts`, `--smoke N`,
`--prep-fires`): **smoke** — once it goes and its lead squads are 450 m to
100 m from the objective, it keeps a mortar screen on the enemy marks
nearest its squads (else its plan's points), up to N smoke missions, each
one of its twelve (decision 56); and **fires on the plan** — once it goes,
with no mark it is sure of, it fires on its registered points in turn, on
the mark. 200 battles a row, squads first:

| Attacker | 3:1 wins | 2:1 wins |
|---|---|---|
| As in the twenty-eighth round | 23% | 16% |
| + fires on the plan | 23% | 16% |
| + 4 smoke missions | 7% | 2% |
| + 4 smoke, fires on the plan | 6% | 3% |
| + 6 smoke, fires on the plan | 3% | 2% |

**Neither helps; smoke hurts.** The attacker already fires about 11 of its 12
missions on marks it has found, so the plan has nothing left to fire, and
every smoke mission is a mission of HE lost; smoke blocks sight both ways, so
a screen on the defence blinds the attacker's own observers and squads as
much as the defender's. Both options stay off by default.

Trials, not built (a scratch script changing the figure at run time), each
with fires on the plan:

| Trial | 3:1 wins | 2:1 wins |
|---|---|---|
| The attacker with 24 missions, not 12 | 18% | 10% |
| … and 4 smoke | 6% | 3% |
| The attacker lifts its fires at 200 m, not 100 m (12 missions) | 25% | 15% |
| … with 24 missions | 26% | 17% |
| Nerve lost in the open ×1, not ×2 (decision 64) | 28% | 19% |
| The attacker gives up at 40%, not 30% (decision 44) | 34% | 17% |

**No single lever brings 3:1 near the author's 85%.** 2:1 stays under 20%
under all of them, as the principle wants. More fire does not help the
attacker; its own fire lifted later helps a little (its bombs, reaching 100 m
since decision 63, suppress its own closing squads); the rule levers — the
doubled nerve in the open and the 30% breakpoint — each give 5–11 points.
The attack loses because it crosses the open under working defensive mortars
and gives up before it arrives; what would let a 3:1 attack arrive is the
question for the author.

## Thirtieth round: combined levers, how the attacker closes, and the target, 2026-09-30

Three strands, asked together by the author. All trials, not built: a
scratch script changing the figures at run time (`LIFT_AT_M` by a
temporary edit, restored). 200 battles a row, squads first; "rules" is
nerve in the open ×1 (decision 64 has ×2) and the attacker's breakpoint at
40% (decision 44 has 30%).

| Trial | 3:1 wins | 2:1 wins |
|---|---|---|
| As in the twenty-eighth round (2 scouts, a 4-turn look) | 23% | 16% |
| Rules | 38% | 23% |
| Lift at 200 m | 27% | 17% |
| Lift at 200 m + rules | 39% | 20% |
| Lift at 200 m + rules + an 8-turn look | 41% | 25% |
| **How it closes** — no overwatch (every squad bounds) | 20% | 11% |
| … a 2-turn look | 19% | 11% |
| … go on the first sighting | 10% | 7% |
| … no overwatch and go on the first sighting | 1% | 1% |
| … one scout | 17% | 18% |
| … an 8-turn look | 27% | 20% |
| … three scouts | **43%** | 18% |
| … four scouts | 37% | 14% |
| … an 8-turn look and three scouts | 35% | 21% |
| Three scouts + nerve ×1 in the open | 49% | 27% |
| Three scouts + a 40% breakpoint | 50% | 23% |
| **Three scouts + rules** | **58%** | **38%** |
| Three scouts + lift at 200 m | 38% | 23% |
| Three scouts + lift at 200 m + rules | 60% | 35% |

- **Hurrying loses.** Going as soon as the scouts find anything, or with
  every squad moving at once, throws the attack away (1–10%). Patience and
  eyes win it: three scouts, each finding its part of the defence for the
  guns, is the best single change (43%); a fourth scout is one squad too
  many out of the assault.
- **The lift distance hardly matters** once the scouts are there.
- **With three scouts and both rule levers the attack lands inside the
  research's range** (validation.md, *What an attack at 3:1 should win*):
  3:1 58% (55–70%), 2:1 38% (30–45%). Either lever alone leaves both a few
  points short.

## Thirty-first round: decision 66 adopted, the standard measurement, 2026-09-30

Rules decision 66 (the author): the targets 55–70% at 3:1 and 30–45% at 2:1
against a prepared position, nerve in the open ×1, an attacker giving up at
40%. The scripted company now sends three scouts. **The standard
measurement** from here:

```bash
npm run scenario-sim -- --recon 3 --watch 1 --look 4 --wait-for-contact --aim 40 \
  --scout-from vantage --wait-in dead-ground --n 200 --target-first squads
```

200 battles a row:

| Guns take first | 3:1 wins | 2:1 wins | Attacker down | Defender down | Counterattacked (held at end) |
|---|---|---|---|---|---|
| **squads** | **58%** | **38%** | 16–21% | 19–25% | 13–17% (0–1%) |
| nearest the objective | 52% | 35% | 17–22% | 18–23% | 14–17% (1–2%) |
| command groups | 45% | 29% | 19–23% | 17–21% | 11–14% (1–3%) |

With a competent commander (squads first) both land inside the targets;
poorer target choices fall a few points under them, which is what a
commander's decision should cost. The reserve counterattacks in about one
battle in seven and now and then holds the position at the end.
Explosives cause 73–77% of losses, the 75% the author set (decision 43).
The balance harness's flat-ground tables above predate decisions 62–66 and
the command-post fix, and have not been rerun.

## Thirty-second round: the flat-ground harness rerun on today's rules, 2026-09-30

The balance harness (`npm run balance`, flat open ground) rerun after
decisions 61–66 and the command-post fix, beside the same runs at the code
before decision 62. Its targets (`TARGETS` in `src/sim/balance.ts`) now carry
decision 66's bands: 1:1 at most 30%, 2:1 30–45%, 3–4:1 55–70% with the
winner losing 10–30%. 200 battles a cell, morale on; the attacker's wins,
before → now (share of losses to explosives in brackets):

**A — the default run** (no fire support below company, which decision 37
gives none; decisions 51–55 off, as the harness has them unless named):

| Battle | Target | Squad | Platoon | Company |
|---|---|---|---|---|
| 1:1 | ≤30% | 19% → 23% | 5% → 10% | 0% → 0% |
| 2:1 | 30–45% | 57% → 67% | 69% → **87%** | 7% → 2% |
| 3–4:1 | 55–70% | 76% → 81% | 99% → 99% | 97% → 96% |

**B — calibrated fire** (decision 43's mortar section on both sides; only
company may call it):

| Battle | Target | Company |
|---|---|---|
| 1:1 | ≤30% | 0% → 0% (HE 64% → 56%) |
| 2:1 | 30–45% | 6% → 0% (HE 69% → 59%) |
| 3–4:1 | 55–70% | 95% → **7%** (HE 75% → 73%) |

**C — the full rules** (decisions 51–55 on, three scouts, a four-turn look,
the guns waiting for what the scouts find, calibrated fire):

| Battle | Target | Company |
|---|---|---|
| 1:1 | ≤30% | 0% → 0% |
| 2:1 | 30–45% | 1% → **1%** |
| 3–4:1 | 55–70% | 65% → **58%** (HE 84% → 70%) |

Meeting engagements are about even at every echelon, before and now. C's
squad and platoon cells read 0% and are not recorded: three scouts from a
single squad or a platoon of three leaves no one to attack with.

**The sweep** (`--sweep`, the harness's defaults, assault reply 0–70%)
meets **3 of 12** targets under every configuration — the 1:1 ones.

- **The company 3:1 with the full rules lands inside the target (58%)**, as
  on the tel. Without the scouts and the rest (B) it collapses to 7%: the
  defender's mortars now work, and an attacker that does not find the
  defence first loses — the same thing the tel showed.
- **2:1 at company is far under target (1%, where 30–45%)** on flat ground,
  where the tel's 2:1 wins 38%: the tel's dead ground lets the attacker wait
  and close unseen; the flat harness has none.
- **Platoon and squad attacks are too easy (2:1 67–87%, 3:1 81–99%)**: no
  indirect fire below company, perfect intelligence by default, and nothing
  on open ground for a defender but its hole.
- **The harness has fallen behind the game.** Its defaults leave decisions
  51–55 off, its recon does not scale with the echelon, and its sweep still
  tries the assault-reply rates of 2026-09-23, which measure as irrelevant.
  The tel's headless runner (`scenario-sim`) is now the measure the balance
  is judged by; the flat harness would need its defaults brought up to the
  game and its recon scaled (a scout a platoon) to judge squads and platoons
  again.

## Thirty-third round: the harness on the game's rules, 2026-09-30

The harness now plays the game's rules by default (`runBattle`): decisions
51–55 on, fires planned on an eye's estimate, and in an attack a scout from
each attacking platoon (none for a lone squad, one for a platoon, three for
a company), each bounding and watching a turn, the rest waiting four turns
of what they find — the scenario runner's standard, scaled by echelon.
`--classic` plays it as before (the thirty-second round's figures). 200
battles a cell, morale on, the attacker's wins, classic → the game's rules:

**The default run:**

| Battle | Target | Squad | Platoon | Company |
|---|---|---|---|---|
| 1:1 | ≤30% | 23% → 15% | 10% → 1% | 0% → 0% |
| 2:1 | 30–45% | 67% → 48% | 87% → 47% | 2% → 1% |
| 3–4:1 | 55–70% | 81% → **69%** | 99% → 94% | 96% → **59%** |

Meeting engagements stay about even (squad 54/41, platoon 41/45, company
43/41).

**Calibrated fire at company** (decision 43's mortar section on both sides):
1:1 1%, 2:1 10%, 3:1 **69%** (was 0%, 0%, 7%); explosives 48–51% of losses.
With the guns waiting for the scouts' reports as well: 0%, 1%, 95%.

**The sweep** now meets **7–8 of 12** targets (was 3 of 12): every 1:1
target and most attacker-loss targets; the assault reply rate still makes no
difference.

- **Squad and company land on or near the targets**: the squad's 3:1 69%
  and 2:1 48%, the company's 3:1 59% (69% with calibrated fire).
- **Platoon 3:1 is still too easy (94%)** on flat open ground: a platoon
  attacking three squads to one with no indirect fire on either side
  (decision 37 gives none below company), where only the defender's hole
  and its rifles stand against it.
- **Company 2:1 is still far under (1–10%)**: on flat ground there is no
  dead ground to wait and close in, where the tel's 2:1 wins 38%.
- The harness is again a measure of the game, not of the rules as they
  stood before 51–55. `npm run validate` still plays the classic harness
  (`validation.ts`), so validation.md's figures stay comparable until it is
  rerun.

## Thirty-fourth round: Jev commands the company, 2026-09-30

The first battles with Jev itself (`jev-1.13.0`, TypeSafe) in the attacking
company commander's chair (`npm run jev-sim -- --jev`), on the tel, seeds
from 1000. What was learned about working with Jev comes first, because
the wins depend on it more than on anything in the rules.

### How Jev answers

`npm run jev-probe` re-asks the questions of battles already played
(recovered by replay, so Jev sees exactly the picture it saw) in other
framings and prints how the answers move.

- **It is steady.** The same question asked again gets the same answer
  almost every time (a few in thirty move on a choice near even odds).
  `jev-preview` answers like `jev-latest`. Calls take about 150 ms.
- **It judges; it does not plan.** It weighs the state against the options'
  words. It never weighs a scarce resource (it fired all twelve mortar
  missions as fast as it was allowed) or a clock it is not told about.
- **It leans to an option whose words the state repeats.** Principles in
  the state saying "a reserve exists to be committed" made it pick
  "reserve" more often, not less; "keep the company out of sight while it
  waits" made it answer "no" to going in 178 times out of 197 once the enemy
  was found. The mission text it is given (`MISSION`, `src/sim/jev.ts`)
  therefore names no option, and a test holds it to that.
- **Option labels move it most.** "reserve: stay back where it waited,
  ready to be committed" read as the safe choice: it held two platoons of
  three back and never committed them (105 of 118 "carry on"). Labels that
  say what each option does to the attack ("assault the position: close
  with the enemy and take the objective"; "reserve: … out of the fight until
  you commit it later") turned that round (assault 27 of 30).
- **It needs to be told what a commander would know**: the picture now
  says whether the company has gone in and each platoon's task. And it does
  what a label says: offered "hold fire: save the mission for when your
  assault is closing on the enemy" before the company went, it held every
  mission until then (24 of 25) — which costs the attack 30 points (below),
  so the hold option is bare again.
- **A "no" must not say something false.** With its scouts all lost, "no:
  keep holding while the scouts look" kept the company on the start line
  (124 of 126); the label now says there are no scouts left to look.

### What the questions can reach without Jev

`npm run jev-sim -- --rule` answers the questions by rule, as the scripted
commander of the standard measurement (thirty-first round) decides: three
scouts, wait in dead ground, go after four turns with the enemy in sight,
every platoon assaulting, mortars on what the scouts hold in sight, sure
to 40 m, squads first. `--rule a,b` changes one choice at a time to Jev's.
The attack's wins, 3:1 (`telAzekaAssault`), same 20 seeds (±11 points):

| Commander | 3:1 wins |
|---|---|
| Scripted (the standard measurement, no questions) | 65% |
| Rule through the questions | **70%** |
| … mortars held until the company goes | 40% |
| … fire on the first mark offered, sure or not | 65% |
| … bound by platoon (`go.bound`) | 20% |
| … hold short under the fires (`go.lift`) | ~~10%~~ **65%** (corrected in the thirty-seventh round: rerun at this round's own commit; the 10% does not reproduce) |
| … one scout, not three | 40% |
| … in as soon as the enemy is found (no four turns of shelling first) | 55% |
| … Jev's choices together: one scout, in at once, bound, hold short | 30–40% |

And over 100 seeds a scenario from 1000 (±5 points):

| Commander | 3:1 wins | 2:1 wins |
|---|---|---|
| Rule through the questions | **63%** | **34%** |
| Rule with Jev's four choices (one scout, in at once, bound, hold short) | **23%** | **14%** |
| Jev itself (20 seeds, below) | 10% | 15% |

The rule lands inside the targets (55–70%, 30–45%) as the scripted
commander does; with Jev's four plan choices it falls to where Jev is.

So the questions are not the gap: answered as the scripted commander
decides, they win what it wins. What costs are **choices** — four of them
account for most of the distance to Jev, and the
largest are ones a trained commander makes on purpose: bounding by platoon
and holding the assault short under its own fires are textbook, and in
this game they cost the attack as much as leaving two platoons in reserve
did. That is a question for the rules and the drill, not for Jev's wording
(see below).

### Jev's battles

Twenty seeds a scenario from 1000, the attack's wins (the scripted
commander on the same seeds: 3:1 **65%**, 2:1 **25%**; on the standard 200,
58% and 38%):

| Question set | What changed | 3:1 | 2:1 |
|---|---|---|---|
| 2026-09-30 (10 seeds) | as built | 20% | — |
| .2 | mission framing, platoon options by what they do, three scouts offered | 10% | 20% |
| .2 + stage | the picture carries the company's stage; hold "saves the mission"; the mission text does not say "wait" | 5% | 15% |
| **.3** | hold fire bare again | **10%** | **15%** |

Each fix did what it was for — the reserve is committed (every platoon
assaults), the company goes in when the enemy is found (turn 16–18, median),
the company waits in dead ground — and the wins did not come, because the
choices left are the costly ones: Jev bounds by platoon in 40 battles of 40
and holds short under its fires in 29 of 40; it sends one scout, not three
(it is offered three); and it goes in as soon as the enemy is found rather
than shelling it first. Losses stay in hand (attacker 22–23% down, the
defence 12–16%), and explosives cause 77–81% of them.

**Jev sits far under the targets** (3:1 55–70%, 2:1 30–45%) where the
scripted commander sits inside them. Read as a measure of the game, that
says **the game rewards the scripted commander's plan, not a textbook
one**: a commander who bounds and holds short, as doctrine teaches, loses
most attacks it should win.

**For the author** (⚠️ nothing here changes a rule):

1. Should bounding by platoon and holding the assault short under the
   fires cost that much? Both are drill mechanics (`boundByPlatoon`,
   `holdShort` in `src/app/drill.ts`), ours, not the document's; if a
   trained commander's choices are to win, they are where to look.
2. The balance targets were met with the scripted commander. Is that the
   commander they are meant for, or should they hold for Jev (the opponent
   in single-player) too?
3. The framing is ours to tune, and every change is measured on Jev's own
   recorded questions first (`jev-probe`). Steering Jev off bounding or
   holding short by rewording would hide the question above, so it has not
   been done.

> **Correction (thirty-seventh round).** Holding short costs the rule about
> 6 points at 3:1 (57% over 100 seeds), not the 50 the table above says; the
> 10% does not reproduce at this round's own commit. Bounding by platoon is
> the costly choice, and it was a drill artefact (thirty-seventh round). The
> text above and the thirty-fifth and thirty-sixth rounds' readings of
> "holding short" are wrong where they lean on the 10%.

## Thirty-fifth round: Claude models in Jev's place, 2026-09-30

Three Claude models answered the attacking company commander's questions
(`npm run jev-sim -- --claude <model>`, `src/sim/claude.ts`, question set
`2026-09-30.3`, default effort), on the tel, 20 seeds a scenario from 1000,
four battles at once. Each model gets the same picture and mission Jev does,
answers with an option id held by a JSON schema, and logs a one-sentence
reason. Every call stands alone: a model does not see its own earlier
answers or reasons, and it gets no order beyond the one-line tasking and the
principles (`MISSION`) — as Jev.

| Commander | 3:1 | 2:1 | Attacker down | Defence down | s a call |
|---|---|---|---|---|---|
| Rule through the questions (100 seeds) | **63%** | **34%** | | | |
| Jev (`jev-1.13.0`) | 10% | 15% | 22–23% | 12–16% | 0.15 |
| `claude-haiku-4-5` | **20%** | 0% | 17% / 24% | 14% / 11% | 1.8 |
| `claude-sonnet-5-5` | 5% | 0% | 26% / 29% | 8% / 4% | 4.5–5.1 |
| `claude-opus-5-5` | 5% | 5% | 27% / 28% | 10% / 5% | 5.2–6.1 |

(±9–11 points at 20 seeds. Explosives cause 80–83% of losses throughout.
Tokens over the six runs: about 4.5 M in, 1.3 M more read from the cache, and 0.76 M
out. Haiku's calls are not cached: the system prompt is shorter than its
cache minimum.)

**A model that reasons does not beat one that judges, and a small one does
best.** None comes near the rule; Sonnet and Opus sit under Jev. Most of
their battles end on turns 10–22 with the attack at its breakpoint (40%) and
the defence barely touched (0–6 men down).

### The choices, beside Jev's

| Choice | Rule | Jev | Haiku | Sonnet | Opus |
|---|---|---|---|---|---|
| Scouts | 3 | 1 | 1 (39 of 40) | 1 (40/40) | 1 (40/40) |
| When it goes in | 4 turns with the enemy in sight | as soon as found (turn 16–18) | when found, or a few turns after (median turn 20–22) | **turn 5, enemy not found** (40/40) | **turn 5, enemy not found** (40/40) |
| Platoon tasks | all assault | all assault | 68 assault, 28 base of fire | all assault | all assault |
| Bound by platoon | no | yes (40/40) | yes (26 of 26 asked) | yes (37 of 40) | yes (40/40) |
| Hold short under the fires | no | 29 of 40 | yes (36 of 36 asked) | **no** (38 of 40) | yes (40/40), then won't lift (34 of 37) |
| Mortars | sure marks in sight, before going | all twelve, as fast as allowed | about 10 missions, first on turn 17–18 | median 4–7 of 12; held 233 times | median 3–8 of 12; held 206 times; 87 smoke |

What the logged reasons say, choice by choice:

- **Scouts.** All three send one, for the reason Jev's choice suggests: "one
  scouting squad finds the enemy without splitting the mass" (Sonnet);
  "keeping the other eight squads massed" (Opus). The principle *mass at the
  decisive point* is read against scouting.
- **When it goes in: the largest difference.** Sonnet and Opus go at the
  first chance (turn 5) in every battle, the enemy not yet found, and on the
  deadline: "with 41 turns left and the objective about 400 m away, waiting
  wastes time" (Sonnet); "the briefing already places the enemy on the
  shoulder, so more scouting adds little, while starting now keeps the full 41
  turns" (Opus). Haiku waits: "committing to attack before locating the enemy
  risks walking into prepared defenses", and goes once the enemy is found
  ("enemy is pinned and visible with 29 turns remaining"). Its four 3:1 wins
  all went in on turns 22–29. Waiting is the one thing Haiku does as the rule
  does, and it is the one model above Jev.
- **Platoon tasks.** Sonnet and Opus assault with every platoon, as Jev now
  does. Haiku gives one platoon a base of fire in a third of its battles:
  "commit platoons 1 and 2 to the assault while platoon 3 provides covering
  fire from the flank".
- **Bounding.** All three bound, as Jev does, and give the textbook reason:
  "one platoon's fire keeps the defenders' heads down while the other
  closes" (Sonnet).
- **Holding short.** Opus and Haiku hold short, as Jev does ("holding at
  200 m lets the squads gather under the mortars and go in together").
  Opus then declines to lift the fires 34 times in 37: "BLUE-1-2 would go in
  alone against a prepared platoon while the rest of the company is still
  130–300 m back" — it waits to mass, and the squads at the line wait under
  the defender's fire. Sonnet alone goes straight in: "holding at 200 m under
  mortars gives the enemy time to recover and burns turns".
- **Mortar fire.** Where Jev fires everything at once, Sonnet and Opus hoard:
  "my squads are still 400+ m from the enemy, so bombs now would lift before
  the assault closes; I'll save the missions for the final approach"
  (Sonnet). That is the principle *fire … is wasted unless the attack moves
  while it lasts*, read literally. Because they went in blind, the fire
  questions come with stale or unsure marks, and much of the ammunition is
  never fired. Opus also fires smoke (87 missions), which the scripted
  attacker found hurts (twenty-ninth round).

### What it says

- **Going in blind is the costliest choice, and it is the reasoners' own.**
  It comes from the deadline line (the first principle, and the picture's
  "or the attack has failed") with no word on how long an approach takes:
  a model that reasons about time decides it has none to spare. The
  scripted commander goes on about turn 20 and wins.
- **Every commander so far chooses bounding and holding short** (Jev and
  three of three Claude models; Sonnet alone does not hold short). The
  thirty-fourth round's question to the author (should they cost this much?)
  now has four commanders behind it, not one.
- **The comparison is of stateless answerers.** No model sees its earlier
  answers, so none can hold to a plan: Opus holds short, then refuses the
  lift that the hold-short plan needs; it saves missions for an approach no
  later call knows about. An order (OPORD) from higher headquarters, a
  plan written at turn 0, and each call carrying the plan and the decisions so
  far, is the next thing to measure. It would change the comparison with Jev,
  which cannot carry a plan the same way.

## Thirty-sixth round: an order, a plan and a memory, 2026-09-30

The thirty-fifth round's commanders answered every question afresh, from a
one-line tasking. This round gives them what a company commander has: an
**order from battalion** (`src/sim/opord.ts`, `--order`; for Jev `--framing
order`) in five paragraphs — the enemy (a platoon dug in with overhead cover,
a squad held back to retake a position, mines, registered mortars), the
ground, the company and its 12 missions, the mission and intent, and time
and movement (50 m a turn walking, half under fire, 5 m per metre climbed:
about 11 turns to the shoulder unopposed, about twice that under fire). It
names no option (tested). With a Claude model, `--plan` has it write its own
plan before the first question and carry it in every call, and `--memory`
carries the battle's decisions so far with their reasons. And, without the
API, `--rule blind` measures the choice that cost the reasoners most: the
rule's commander, but sent in at the first chance (turn 5), the enemy found or
not.

⚠️ The order is ours (the intelligence picture and the intent are written for
the test beds); it is the author's to check.

### What going in blind costs

| Commander (100 seeds a scenario from 1000) | 3:1 | 2:1 |
|---|---|---|
| Rule through the questions | 63% | 34% |
| … sent in at turn 5, found or not (`--rule blind`) | **18%** | **4%** |

That one choice costs 45 and 30 points: most of the distance from the rule to
Sonnet and Opus (thirty-fifth round). Nothing else the rule does changes.

### The battles

20 seeds a scenario from 1000, the attack's wins (±9–11 points):

| Commander | Given | 3:1 | 2:1 | Went in blind | Bound | Held short |
|---|---|---|---|---|---|---|
| Jev | mission (35th round) | 10% | 15% | — | 40/40 | 29/40 |
| Jev | + order | 10% | 5% | 31/40 | 40/40 | **0/40** |
| Haiku | mission (35th round) | 20% | 0% | 0/40 | 26/26 | 36/36 |
| Haiku | + order, plan, memory | 5% | 15% | 15/40 | 21/27 | 36/40 |
| Sonnet | mission (35th round) | 5% | 0% | 40/40 | 37/40 | 2/40 |
| Sonnet | + order, plan, memory | 0% | 0% | 28/40 | **8/39** | 10/40 |
| Opus | mission (35th round) | 5% | 5% | 40/40 | 40/40 | 40/40 |
| Opus | + order | 0% | 0% | 40/40 | **3/40** | 21/40 |
| Opus | + order, plan, memory | 5% | 0% | 36/40 | **1/40** | **7/40** |

(Tokens for the round's Claude runs: about 11.3 M in, 5.0 M more read from
the cache, 1.04 M out. Haiku's calls are still not cached.)

**None wins more.** Every commander stays at 0–15%, within the noise of
where it was. But the choices moved, and the reasons say why.

### What the order and the plan changed

- **Bounding and holding short went, on the time line alone.** Nothing in the
  order names either; Opus, told how long closing under fire takes, stopped
  bounding: "bounding by platoon would roughly double the ~22 turns needed
  under fire and split the mass we must put on the objective together by turn
  45". Jev stopped holding short (0 of 40, from 29). So the thirty-fourth
  round's two textbook costs are not fixed choices: a commander told the time
  drops them. They were not what kept the wins down.
- **Going in blind got worse, and the order is why.** The same time line —
  "about twice that under fire" — reads as 22 turns of 41, and every
  commander counts back from it: "with 41 turns left and roughly 22 needed to
  close under fire, waiting on the scouts wastes the time the attack needs"
  (Opus, order only, 40 of 40 blind). Jev, which went in when the enemy was
  found, now goes blind in 31 of 40. The only one that waits more is Haiku,
  which had waited already.
- **The plans are sound, and cannot be played.** Opus's plan (seed 1000,
  3:1): "the company moves by bounds into the dead ground about 250-300 m
  short of the shoulder … once the positions are fixed and 2 and 3 Platoons
  are at the assault position, I call 'AZEKA'. Mortars fire, 1 Platoon opens
  fire, and all platoons assault … No later than T30 we go in regardless."
  Sonnet's: "Turns 0-12: advance to the last cover, about 150-200 m from the
  shoulder, and locate the positions". With the memory, they follow their
  plans: "the plan had the company closing into the dead ground by T12 …
  advancing now" (Opus, go.10). But **the questions have no step for it**.
  The company waits where it is (`plan.wait`) or goes in: "yes" to "send the
  company in" commits it to the attack, with no halt at an assault position
  to find and shell the enemy first. The plan every reasoner writes — move
  up under cover, fix, fire, then go — is played as going in blind, which
  costs 45 points.
- **Mortars are still hoarded.** The plans budget them ("2 missions to pin
  identified positions while we close, 6 for the assault, keep 4 for the
  counterattack"), and the fire question's own words — "the assault has to
  arrive before you lift" — keep them for a close that a blind attack rarely
  reaches: Sonnet and Opus fire a median 3–6 missions of 12.

### What it says

1. **The gap to the rule is a missing move, not missing judgement.** The rule
   wins by waiting where it is while the scouts find the enemy and the mortars
   shell it, then going. A reasoner's plan does the same from nearer, and the
   game offers it only "wait at the start line" or "attack now". Next: a go
   option that moves the company up to an assault position (dead ground or a
   named point short of the enemy) and holds it there until a second
   question sends it in — then measure the rule, Jev and the models again.
   That is a question-set change (`QUESTION_SET_VERSION`), and a drill one.
2. **Our order pushes time too hard.** "About twice that under fire" and "will
   not extend the deadline" are both true and both read as "go now". A
   version that also says when an attack typically has to leave its assault
   position is advice, not fact, and is not written; the question in 1 is the
   better fix.
3. **For the author**: the thirty-fourth round's question (should bounding and
   holding short cost this much?) matters less than it seemed — commanders
   drop both once told the time, and still lose. The costly choice is when the
   company goes, and the game gives no way to go part of the way.

## Thirty-seventh round: reasonable plans, not one plan, 2026-10-01

Back to the balance itself. The targets (3:1 on a prepared platoon 55–70%,
2:1 30–45%; validation.md, *What an attack at 3:1 should win*) were met in
the thirty-first round with **one** commander, and every other commander
since — Jev, three Claude models, the rule with one choice changed — lands far
under them. The author's guideline for judging results: **close to real life
in the outcomes**. So the measure here is a set of reasonable plans, not the
calibrated one, and a check that tactics move the result about as much as
they do in real attacks: Rowland's small-unit data has 3:1 winning 54%
without surprise and 76% with it — tactics worth some 20 points, not 50.

Everything here is the rule (`npm run jev-sim -- --rule <choices>`): no
model, no tokens, 100 seeds a scenario from 1000.

### The plans (author, 2026-10-01)

| Plan | `--rule` | Scouts | Goes | Platoons | Bound | Hold short |
|---|---|---|---|---|---|---|
| A. Calibrated | — | 3 | 4 turns with the enemy in sight | all assault | no | no |
| A + move up | `moveup` | 3 | moves up to an assault position first | all assault | no | no |
| B. Deliberate | `basefire,bound,holdshort` | 3 | as A | 1 base of fire, 2 assault | yes | yes |
| B + move up | `…,moveup` | 3 | as A + move up | as B | yes | yes |
| C. Hasty | `onescout,rush` | 1 | as soon as the enemy is found | all assault | no | no |
| D. Flank | `basefire,holdshort,flank` | 3 | as A, by a scout's observation point | 1 base of fire, 2 assault | no | yes |
| E. Fire-heavy | `holdshort,prep` | 3 | once most missions are fired (by turn 30) | all assault | no | yes |
| Control: blind | `blind` | 3 | turn 5, found or not | all assault | no | no |
| Control: no scouts | `noscout` | 0 | at once | all assault | no | no |

New for this round: a go answer that moves the company up to an assault
position (the last dead ground about 250 m short of where the plan puts the
enemy, `company.ts`, `moveUp`; question set `2026-09-30.4`); `basefire`,
`flank`, `prep`, `noscout`; `--defender-plan` (where the defender registers
its mortars); `--fire-on-the-move`.

### The defender's mortar plan is not the cause

The scripted defender registers its mortars on the dead ground in front of
it (a harness policy, ours). Moving them to the open ground first, or
registering none, moves the plans by under 10 points (3:1, the calibrated
plan 63% / 63% / 71%; every other plan alike; 2:1 within 4 points). It
stays as it is: real defenders plot fires on dead ground and likely assault
positions.

### Bounding was a drill artefact

Bounding by platoon took 3:1 from 63% to 16% (2:1 unchanged). Three things
in the drill and the engine made it so:

1. **Two layers of bounding.** Inside a moving platoon the squads already
   alternate (`overwatch`); bounding by platoon stopped two platoons of
   three on top of that. A squad moved one turn in six in contact — about
   **8 m a minute**, against the sources' **15–30 m a minute** for an
   advance under fire (validation.md, *Infantry pace under fire*), which
   already include fire and movement. Squad alternation alone gives about 25.
2. **From the first sighting anywhere.** The drill counted the company in
   contact as soon as the side knew of any enemy — a scout's mark 500 m off —
   so platoons halted to "cover" beyond their own 400 m reach.
3. **A halted platoon covered no better than a moving one.** The engine gave
   a force that moved no penalty to its own fire.

**Changed (the drill, ours):** a platoon bounds only within the drill's fire
range (400 m) of a known enemy, and the bounding platoon's squads go
together. **Offered (a rule, off):** `GameOptions.fireOnTheMove`, a factor
on a moving force's small-arms hit chance (the sources give no direct figure:
kneeling hits about 0.68 as often as prone at 300 m, and marching fire is
unaimed; the factor is ours).

| Plan | 3:1 before → after the drill change | 2:1 before → after |
|---|---|---|
| Bound | 16% → **48%** | 38% → 35% |
| Bound, hold short | 16% → 44% | 35% → 23% |
| B. Deliberate | 29% → **50%** (out of time 56 → 6) | 44% → 44% |
| B + move up | 11% → 16% | 21% → 21% |

Fire on the move at ×0.5 moves little (calibrated 63% → 57%, bound 48% →
51%, deliberate 50% → 46%, the rest within a few points): against men dug
in with overhead cover, rifle fire works by suppression, and a burst
suppresses whether it hits or not. **It is not recommended**: it changes
nothing the plans need.

### Moving up is where the attack is lost

Moving up to an assault position takes the calibrated plan from 63% to
**10%** (2:1 34% → 15%), and the company loses **10.4 men** before it goes
in (0.8 without). Traced over 20 battles at 3:1: 132 men lost while moving
up and holding there, to rifle fire (42), mortars (31), both (21) and
unattributed (38); the defender saw the company in 18 of 20 battles, a
median 5 turns after the move began, and the median range from the nearest
defending squad when a man fell was **254 m** — inside rifle range. The
"dead ground" is chosen against where the plan puts the enemy, which is off
by an observer's error, and the move is made at the first chance, before the
scouts have found anything. A real assault position is chosen after the enemy
is found, against what was found.

### Where the plans stand

After the drill change, fire on the move off:

| Plan | 3:1 | 2:1 | Attacker down (3:1) | Defence down (3:1) |
|---|---|---|---|---|
| A. Calibrated | 63% | 34% | 14% | 25% |
| B. Deliberate | 50% | 44% | 16% | 23% |
| E. Fire-heavy | 47% | 33% | 18% | 23% |
| C. Hasty | 19% | 5% | 22% | 19% |
| D. Flank | 11% | 6% | 21% | 14% |
| A + move up | 10% | 15% | 22% | 15% |
| B + move up | 16% | 21% | 22% | 14% |
| Control: blind | 18% | 4% | 23% | 15% |
| Control: no scouts | 1% | 0% | 23% | 13% |

Against the criteria (author, 2026-10-01):

- **The median reasonable plan** (A–E): 3:1 **47%**, 2:1 **33%** — just under
  the 3:1 band, inside the 2:1 one.
- **The floor is not met.** Three plans sit far under it, and each for a
  reason in the harness, not the rules:
  - *Moving up* — the assault position above.
  - *Flank* — "by a scout's observation point" sends the company to the
    observation point, which is back near the start line (the
    observation points are 350–550 m out by construction), so the "flank"
    is a long detour, not an approach on the enemy's side.
  - *Hasty* — one scout and no shelling before going in. Real hasty attacks
    on a prepared position do worse than deliberate ones; whether by 44
    points (63% → 19%) is the open question.
- **The controls lose clearly** (1–18% at 3:1, 0–5% at 2:1), as they
  should.
- **Losses**: attackers lose 14–23% of their men on average and defenders
  13–25%. Whether a failed attack's exchange (the attacker down 22–23%, the
  defence 13–15%) is what real failed attacks cost is not yet checked
  against a source (next, 4).

### Next

1. **The assault position chosen against what the scouts found**, and only
   once they have found it: then rerun A + move up and B + move up.
2. **A flank that approaches the enemy's side**: an axis point beside the
   objective (off the line of attack, in dead ground), not the scouts'
   observation point.
3. Then the hasty attack's gap, with the mechanism traced as above.
4. A research pass on loss exchange in failed attacks (the one outcome the
   sources here do not cover).


## Thirty-eighth round: the assault position and the flank, 2026-10-01

The thirty-seventh round left three reasonable plans far under the floor, two
of them for reasons in the harness. Both are changed (question set
`2026-10-01.1`):

- **The assault position is chosen against what was found.** `moveUp` takes
  the enemy where the side has found it near the objective (its marks), else
  where the plan puts it, and seeks dead ground out of sight of both; the
  rule moves up only once the enemy is found, not at the first chance.
- **A flank that goes in on the enemy's side.** The axis question offers
  `flank:west` / `flank:east`: the dead ground nearest a point 200 m to one
  side of the enemy and 100 m back toward the company (ours), named by the
  compass. The scouts' observation points stay as options; they sit 350–550 m
  out, back near the start line, and going by one was a detour. The `flank`
  rule takes a flank where the ground has one.

100 seeds a scenario from 1000:

| Plan | 3:1 before → after | 2:1 before → after | Men lost before going in (3:1) | Out of time (3:1 / 2:1) |
|---|---|---|---|---|
| A + move up | 10% → **37%** | 15% → **31%** | 10.4 → 4.3 | 2 / 1 |
| B + move up | 16% → 32% | 21% → 22% | 10.4 → 4.3 | 4 / 28 |
| D. Flank | 11% → **42%** | 6% → 18% | 0.8 | 5 / 41 |
| A + flank (new) | 52% | 30% | 0.8 | 3 / 8 |

Moving up still costs about 4 men before the attack (0.8 from the start line)
and 26 points against the calibrated plan; going round a flank costs 11.

### Where the reasonable plans stand

| Plan | 3:1 | 2:1 |
|---|---|---|
| A. Calibrated | 63% | 34% |
| A + flank | 52% | 30% |
| B. Deliberate | 50% | 44% |
| E. Fire-heavy | 47% | 33% |
| D. Flank | 42% | 18% |
| A + move up | 37% | 31% |
| B + move up | 32% | 22% |
| C. Hasty | 19% | 5% |
| **Median** | **45%** | **30%** |

- **The median** is 45% at 3:1 (target 55–70%) and 30% at 2:1 (target
  30–45%): the 2:1 at the bottom of its band, the 3:1 ten points under.
- **The spread** (3:1, hasty aside) is 32–63%: about 30 points, against the
  sources' 20 or so for tactics. The hasty attack is still 44 under the
  calibrated plan, and untraced.
- **At 2:1, a base of fire leaves one platoon to close**: plans B and D run
  out of time in a third to two-fifths of their battles. One platoon
  assaulting a prepared platoon is 1:1 at the point of contact; that it
  fails is plausible.

### Next

1. **Trace the hasty attack** (one scout, in as soon as the enemy is found):
   where its 44 points go.
2. **The 3:1 median is ten points short.** Once the hasty attack is
   understood, whether the gap is the plans or the game is the author's
   question: tuning toward 55% for the median plan would lift the
   calibrated plan above 70%.
3. A research pass on loss exchange in failed attacks.


## Thirty-ninth round: the hasty attack, and what attacks cost, 2026-10-01

### The hasty attack is two ordinary costs

Plan C (one scout, in as soon as the enemy is found) wins 19% at 3:1 against
the calibrated plan's 63%. Taken apart, 100 seeds each:

| 3:1 | Wins | Enemy found (turn, mean) | Company goes (turn) | Own missions before going |
|---|---|---|---|---|
| A. Calibrated (3 scouts, 4 turns' fire first) | 63% | 11 | 16 | 3.0 |
| One scout | 30% | **18** | 23 | 2.5 |
| In as soon as found | 43% | 11 | 11 | **0** |
| C. Hasty (both) | 19% | 18 | 18 | 0 |

(2:1: 34%, 7%, 21%, 5%.) One scout finds the enemy seven turns later than
three (33 points); going in at once fires nothing on it first (20 points);
together, 44. Neither is a fault in the harness: finding the enemy and
shelling it before the assault are what a deliberate attack is for. Whether
they are worth this much in real life the sources do not say directly
(Rowland's surprise, 22 points at 3:1, is the nearest).

### What attacks cost: the sources against the game

A research pass (validation.md, *Loss exchange in attacks*; second-hand
extracts) and a new count: `ScenarioBattleResult.lost` adds to the killed
and wounded the men of forces that surrendered or are routing, and men
broken — real figures for a lost position are mostly prisoners.

| 100 battles a plan, the tel | Attacker lost | Defender lost | The sources |
|---|---|---|---|
| Won (A, B, E) | 8–14% | 50–52% | attacker 5–20%, defender 40–90% |
| Won (C, hasty) | 24% | 50% | |
| Failed (A, B, E, C) | **35–41%** (B at 2:1: 25%) | 16–29% | attacker 10–25%, defender 5–20% |

- **A won attack costs what the sources say.** The attacker loses about a
  tenth; the defence about half, most of it prisoners and the fled.
- **A failed attack goes on too long** (overstated: see the correction in
  the fortieth round). The attacker loses 35–41% before it
  stops; the sources put a company's stall at 10–25%, battalion doctrine its
  breakpoint at about 20%. The game's is 40% (decision 66), raised from
  decision 44's 30% in the thirtieth and thirty-first rounds to bring the
  calibrated plan's wins into the target.
- **The two pull against each other.** The 3:1 median plan is already ten
  points under its target (thirty-eighth round); a breakpoint nearer the
  sources' would lower every plan's wins further.

### For the author

1. **The attacker's breakpoint** (decision 66, 40%): failed attacks cost
   about twice what the sources say. Lowering it toward 25–30% is closer to
   real life in losses, and costs wins.
2. **The 3:1 wins**: the median reasonable plan wins 45% (target 55–70%). If
   the breakpoint comes down, what else should carry 3:1 back up — or is
   the target the one to move, since it was set from division and
   all-postures data and small-unit attacks without surprise win 54%
   (Rowland)?
3. **The hasty attack** (19%): finding the enemy late and not shelling it
   first cost 33 and 20 points. Real, or too much?


## Fortieth round: the attacker's breakpoint at 30%, 2026-10-01

The author asked what taking the attacker's breakpoint back to 30%
(decision 44's figure; decision 66 has 40%) does. All eight reference plans,
100 seeds a scenario from 1000 (`--attacker-breakpoint 0.3`).

> **Correction to the thirty-ninth round.** It said a failed attack costs
> the attacker "about twice" what the sources say. That compared the game's
> *lost* (killed, wounded, prisoners, the fled and the broken) with the
> sources' *casualties* (killed, wounded, captured); a failed attacker's
> broken and fled men mostly rally and are not casualties. Counted as the
> sources count, a failed attack costs the attacker **19–28%** at 40% —
> at or a little over the top of the sources' 10–25%, not twice it. A won
> attack's defender is rightly counted with its prisoners and fled.

| Plan | 3:1 at 40% → 30% | 2:1 at 40% → 30% |
|---|---|---|
| A. Calibrated | 63% → 59% | 34% → 24% |
| A + flank | 52% → 47% | 30% → 26% |
| B. Deliberate | 50% → 42% | 44% → 41% |
| E. Fire-heavy | 47% → 45% | 33% → 28% |
| D. Flank | 42% → 38% | 18% → 18% |
| A + move up | 37% → 33% | 31% → 19% |
| B + move up | 32% → 25% | 22% → 16% |
| C. Hasty | 19% → 7% | 5% → 5% |
| **Median** | **44.5% → 40%** | **30.5% → 21.5%** |

What a failed attack costs the attacker in killed and wounded (A, B, E, C;
the sources 10–25%, centred near 15%): at 40%, 23–27% (3:1) and 19–28%
(2:1); at 30%, **18–22%** and **16–22%**. A won attack is unchanged: the
attacker loses 6–14%, the defender about 50%, mostly prisoners and fled.

**Read together:** 30% puts losses where the sources put them, and costs
about 5 points at 3:1 and 9 at 2:1. **Adopted as rules decision 67** (author,
2026-10-01). The standard measurement (thirty-first round's command, 200
battles) at 30%: 3:1 **49%** (58% at 40%), 2:1 **27%** (38%), explosives
72–75%. The win targets (55–70%, 30–45%) were
read from division-level, all-postures data; small-unit attacks without
surprise win 54% at 3:1 (Rowland). With the author: the breakpoint, and
whether the targets should be set for small-unit attacks on prepared
positions.

### Win targets for small-unit attacks: a proposal (for the author)

The author asked (2026-10-01) for the targets to be set for small-unit
attacks separately. The current ones (decision 66: 3:1 on a prepared
position 55–70%, 2:1 30–45%) were read from division-level tables that mix
postures (validation.md, *What an attack at 3:1 should win*). The
small-unit evidence there is Rowland's (WWII, via a review): 3:1 wins **54%**
without surprise and **76%** with it; 1:1 wins 40% and 70%; a prepared
position is worth about **×1.65** to the defender. Rowland does not split
by preparation.

- **3:1 on a prepared position: 40–55%.** Rowland's 54% is for all
  positions, so it is the top of the band for a prepared one; with ×1.65 the
  effective ratio is about 1.8:1, which on Rowland's 1:1–3:1 line is about
  46%. **Up to 70–75% with surprise or strong suppression** (Rowland's 76%).
- **2:1 on a prepared position: 20–35%.** No small-unit source gives 2:1.
  Rowland's line read the same way (effective 1.2:1) would say about 41%,
  which contradicts "an attack below 3:1 on a prepared position usually
  fails" (doctrine, and the division-level band's own 25-point step from
  3:1). The proposal keeps that step under the new 3:1 band. This is the
  weaker of the two.

**Caution:** the game today (decision 67) lands at 3:1 49% and 2:1 27% in
the standard measurement, and its reasonable plans' medians at 42% and 24%
(the hasty attack aside) — inside both proposed bands. The 3:1 band stands
on Rowland, not on the game; the 2:1 band is a judgement, and it should be
judged as one, not because the game meets it.

## Forty-first round: the hasty attack against history, 2026-10-01

Under decision 67 (100 seeds a scenario from 1000), the hasty attack and its
two parts:

| 3:1 (2:1) | Wins | Cost against the calibrated plan |
|---|---|---|
| A. Calibrated | 59% (24%) | — |
| One scout instead of three | 24% (6%) | 35 points |
| In as soon as found, no fire first | 30% (8%) | 29 points |
| C. Hasty (both) | 7% (5%) | 52 points |

A research pass (validation.md, *Hasty and deliberate attacks*; every
figure second-hand, the proxy refused the pages) found no source that counts
hasty against deliberate attacks on prepared positions at small-unit level.
The nearest: a US planning table puts even odds for a **hasty attack on a
prepared defence at 3.75:1** (about 35–45% at 3:1); the MoD's 1978 desert
war game rates hasty operations at **70% of deliberate**; Rowland's surprise
split at 3:1 is 22 points; RAND's NTC studies tie good reconnaissance to
success without a size.

**Read against it** (±10 points, judgement): a hasty company attack on a
dug-in platoon at 3:1 should win about **15–35%** (centre about 25%), and the
gap to a deliberate one should be about **20–35 points**, not 52.
- **No fire before going in** (29 points) is near the 15–25 the sources
  suggest — a little high.
- **One scout** (35 points, the enemy found seven minutes later) is **too
  much**: about 10–15 would fit. RAND says reconnaissance matters; nothing
  says seven minutes is worth a third of the attack's chance.
- **The two compound** (each costs about 30, together 52); the sources
  suggest less than additive.

### What one scout costs: traced

Replaying the 100 battles of each (`onTurn` hook), at the moment the company
goes in and after:

| 3:1 | Three scouts | One scout |
|---|---|---|
| Enemy squads known on going in (of 3) | 1.5 | 1.3 |
| Enemy men down by then | 0.6 | 0.4 |
| Scouts still alive on going in | **2.8** | **0.8** |
| Missions fired after going in | 8.3 | 7.5 |
| Enemy men down at the end | 7.8 | 5.6 |
| Wins | 59% | 24% |

- **The finding is not the cost**: on going in the company knows about as
  much either way, and its fire has done as little.
- **The scouts are the fire's only eyes during the assault**, when most of it
  is fired. Moving squads cannot find a still, dug-in enemy (decision 53),
  and the company command group walks 80 m behind its squads and never
  stops to look. With one scout gone before the company went in (22 of
  100), the attack won none; with it alive, one viewpoint wins 31% against
  three's 62%.
- **Time is mostly a confound**: battles where the enemy is found late are
  ones where the plan's estimate was far off, which are harder anyway.

A real company's fire is directed by its commander's observer from
overwatch, not by its scouts alone. Proposed (for the author): the drill
halts the company command group in overwatch once the company goes in
(ours), and command groups carry binoculars (a rule; decision 53 gives them
to scouting squads only) — or an observation post may be set up during the
battle (a rule; decision 38 allows it only in planning).

## Forty-second round: an overwatch and binoculars for command groups, tried and withdrawn, 2026-10-01

The forty-first round traced one scout's cost to the company's fire having
no eyes but the scouts' during the assault. The author asked for both fixes
proposed there: the drill halts the company command group in overwatch (an
observation point onto the plan's enemy, from the scouts' vantage finder,
350–550 m out), and command groups carry binoculars (a rule). Built and
measured, the calibrated plan at 3:1, 100 seeds:

| | Wins | Men lost before going in | Defender down |
|---|---|---|---|
| Neither (as the game is) | 59% | 0.8 | 24% |
| Overwatch only | 25% | 2.2 | 18% |
| Command groups' binoculars only (both sides) | **2%** | 13.7 | 2% |
| Both | 3% | 13.9 | 1% |

- **Binoculars for command groups help the defender far more than the
  attacker.** The defending company's command post and the platoon's sit high
  on the tel watching their approaches; with binoculars they see the waiting
  company and its scouts and shell them before the attack starts (battles
  end on turn 12–14, the attack broken, the defence untouched).
- **The overwatch puts the company command group on an exposed vantage
  point**, where it is seen and shelled; losing it loses the company's fire
  control (decision 55), which costs more than its eyes give.

**Both withdrawn**; nothing of them is in the game. What it says: the scouts'
weight is not simply "eyes the company lacks" — any observer close enough to
see a dug-in enemy is close enough to be seen and shelled, and the defender
on the high ground is the better placed watcher. The one-scout gap
(forty-first round) stays open; ways that do not hand the defender the same
gift — a second observer for the company that stays hidden (an observation
post put out in planning, decision 38), or scouts that survive better — are
for the author.

## Forty-third round: the hasty attack redefined, and where the plans stand, 2026-10-01

**No one sends a lone scout** (author, 2026-10-01). The hasty plan keeps the
company's normal reconnaissance (three scouts) and gives up only the
preparation: in as soon as the enemy is found, no fire first (`--rule
rush`). The one-scout cost (forty-first and forty-second rounds) is no longer
a reference plan's; the question still offers one scout, and it stays
costly.

| Hasty attack, decision 67 | 3:1 | 2:1 |
|---|---|---|
| One scout, no fire first (the old C) | 7% | 5% |
| **Three scouts, no fire first (C)** | **30%** | 8% |
| History (validation.md, *Hasty and deliberate attacks*) | 15–35% | — |

The gap to the deliberate plan at 3:1 is 29 points (history: 20–35).

The reference plans under decisions 67 and 68, 100 seeds a scenario from
1000:

| Plan | 3:1 | 2:1 |
|---|---|---|
| A. Calibrated | 59% | 24% |
| A + flank | 47% | 26% |
| E. Fire-heavy | 45% | 28% |
| B. Deliberate | 42% | 41% |
| D. Flank | 38% | 18% |
| A + move up | 33% | 19% |
| C. Hasty (three scouts) | 30% | 8% |
| B + move up | 25% | 16% |
| **Median** | **40%** | **21.5%** |
| **Target (decision 68)** | **40–55%** | **20–35%** |

**Both medians are inside the targets**, at the bottom of each band; losses
are in the sources' range (fortieth round); the controls lose clearly. The
balance the thirty-seventh round set out to check holds for reasonable plans,
not one.

**For the AI comparison:** Jev and all three Claude models chose one scout in
nearly every battle (thirty-fifth and thirty-sixth rounds). If no commander
would, the scout question (`plan.scouts`) is steering them; look at its
wording with `jev-probe` before the next comparison.

## Forty-fourth round: the scout question, and what two scouts win, 2026-10-01

Jev and every Claude model chose **one scout** in nearly every battle
(thirty-fifth and thirty-sixth rounds), which no commander does (author).
The question's options were bare ("one squad", "two squads") beside a
mission that says *mass at the decisive point*, and the models' reasons said
so: "one squad finds the enemy without splitting the mass". `npm run
scout-probe` puts the question to Jev and Haiku in four wordings, 20 seeds:

| Wording | Jev | Haiku |
|---|---|---|
| Bare (as it was) | 1 scout, 20 of 20 | 1 scout, 19 of 20 |
| + what scouts do, in the question | 3, 20 of 20 | 2, 20 of 20 |
| + what each option means, in its label | 2, 20 of 20 | 1 (8), 2 (11), 0 (1) |
| **Both** | **3, 20 of 20** | **2, 20 of 20** |

What is added is the game's own fact, no advice: each scout watches from its
own observation point; the scouts stay at their posts when the company goes
in, and are the eyes for its mortar fire, since moving squads cannot find men
dug in (forty-first round). **Adopted**, question set `2026-10-01.3`.

### Two scouts win less than one

Haiku now chooses two scouts, a plan not measured before (`--rule
twoscouts`, 100 seeds): **3:1 18%, 2:1 16%** — under one scout (24%, 6%) and
far under three (59%, 24%). Traced (as the forty-first round): with both
scouts alive on going in (89 of 100) it fires about as many missions after
(8.3 against three's 8.8) and wins 20% against 62%. **Observation is not the
difference.** The plans show why it is odd: only two observation points are
offered, so the third of three scouts goes to the first's point (`p1`
twice) — three scouts are two viewpoints and one more squad out of the
assault. That three win 59% where two win 18% says the calibrated plan wins
by something fragile, not by more eyes. **Next:** find it, since the
calibrated plan anchors the balance.

### What the third scout does: traced

**Not its viewpoint.** Where the third of three scouts watches does not
matter (`--rule posts-…`, 100 seeds, 3:1): at `p1` 59%, at `p2` 54%,
straight ahead 62%; two scouts at `p1`,`p2` 18%, both at `p1` 21%, at
`p2`,`p1` 18%. **What matters is that the squad is out of the assault.** The
scouts are the squads nearest where the plan puts the enemy, so the third is
usually the western platoon's (BLUE-1).

**The western platoon's approach is where the attack is lost.** Per squad
over 100 battles, with two scouts the western platoon's three squads lose
about 9.8 men a battle and are the first to lose a man in 75 of 100; the
attack's breakpoint is about 26 men. The western platoon closes first (43
of 55 battles where two platoons close), and the attack is piecemeal: when
two platoons do close to 150 m of the enemy, the calibrated plan wins 79%
and two scouts 38% — but with two scouts only 23 attacks of 100 get two
platoons there at all (55 with three); the rest break on the approach.

**So the calibrated plan wins by sending fewer men up the western
approach**, not by its scouts. The drill sends each squad straight at the
nearest enemy once the company goes in, at full pace, by no covered route,
and the side gives up at 30% of all its men: one more squad on the exposed
approach tips the attack. A real company moves its platoons by covered
routes and brings them in together. For the author: whether the drill should
do the same (a drill change, ours) before the balance is called met.

## Forty-fifth round: covered routes, and platoons that close together, 2026-10-01

The forty-fourth round found the attack lost piecemeal on the western
approach: once released, every squad went straight at the nearest enemy at
full pace, and the western platoon arrived first, alone. Two drill changes
(ours, author asked for both, 2026-10-01):

- **Covered routes.** An attacking squad steps through ground out of sight
  of the enemy its side knows of, where a step that still closes on it (by at
  least 40% of the step, up to 60° off the line) is; straight within 150 m.
- **Closing together.** An assaulting platoon within 300 m of the enemy waits
  at the last cover while another assaulting platoon's lead is 100 m or more
  further back — five turns at most.

`--no-covered` and `--no-together` turn each off. 100 seeds a scenario from
1000, decision 67:

| 3:1 | Neither | Covered only | Together only | Both |
|---|---|---|---|---|
| Two scouts | 18% | 30% | 30% | **35%** |
| Calibrated (three scouts) | 59% | 61% | 53% | 57% |

**Scouts now count as they should**: one 28%, two 35%, three 57% (2:1: 15%,
29%, 31%) — rising with the number, where two had won less than one.

| Reference plan | 3:1 before → after | 2:1 before → after |
|---|---|---|
| A. Calibrated | 59% → 57% | 24% → 31% |
| A + flank | 47% → 41% | 26% → 21% |
| B. Deliberate | 42% → 49% | 41% → 25% (out of time 38) |
| E. Fire-heavy | 45% → 43% | 28% → 25% |
| D. Flank | 38% → 25% | 18% → 15% (out of time 44) |
| A + move up | 33% → 28% | 19% → 25% |
| B + move up | 25% → 27% | 16% → 21% |
| C. Hasty (three scouts) | 30% → **45%** | 8% → 23% |
| **Median** | **40% → 42%** | **21.5% → 24%** |
| **Target (decision 68)** | 40–55% | 20–35% |

- **The medians stay inside the targets**, a little higher; the attacker
  loses less on the way in (calibrated 11% down, was 13%).
- **The hasty attack gains most** (30% → 45%): going in by covered ground
  and together makes up much of what preparation gave. That is now above
  history's 15–35% and 12 points under the calibrated plan (history: 20–35).
- **The flank plan loses** (38% → 25%): the detour to the flank point and the
  covered steps lengthen an approach that was already long.
- **At 2:1 a base of fire leaves one platoon to close**, and with covered
  steps it runs out of time more often (B, D).

**For the author:** the hasty attack is now a little better than history
suggests; the flank, worse.

## Forty-sixth round: Jev and Haiku on today's rules, 2026-10-01

Decisions 67–68, the drill of the forty-fifth round, question set
`2026-10-01.3`; the mission framing, no order, plan or memory (as the
thirty-fifth round); 20 seeds a scenario from 1000.

| | 3:1 | 2:1 |
|---|---|---|
| Jev | 15% | 5% |
| Rule with Jev's main choices (`rush,bound,holdshort`, 100 seeds) | 27% | 14% |
| Haiku (`claude-haiku-4-5`) | 5% | 5% |
| Rule with Haiku's main choices (`twoscouts,flank,basefire,holdshort,moveup`) | 20% | 18% |
| Reference plans' median | 42% | 24% |

**Their choices** (40 battles each):
- **Jev:** three scouts at 3:1, two at 2:1 (one before the scout question was
  reworded); in as soon as the enemy is found (40 of 40); bounds (37 of 37)
  and holds short (39 of 40); all platoons assault; often tells a scout to
  stop where it is (49 times) and halts platoons under fire (16).
- **Haiku:** two scouts (40 of 40); **moves up at turn 5, before the enemy is
  found** (40 of 40: "move to covered ground 250 m short to mass forces while
  scouts complete reconnaissance"); round a flank (33 of 33); a base of fire
  for a platoon in 29 of 70 tasks; holds short (32 of 32).

**Read:** most of the distance to the reference plans is their plans — the
hasty attack with bounding and holding short (Jev), the flank and moving up
with a base of fire (Haiku), the weakest pieces measured. A further 10–15
points are in-battle answers: Haiku moves up before the enemy is found, so
the assault position is chosen against the plan's estimate (the thirty-
seventh round's mistake); Jev stops its scouts short and halts under fire.
Tokens: Haiku about 1.3 M in, 66 k out; Jev about 2,000 calls.

## Forty-seventh round: moving up before the enemy is found, 2026-10-01

Haiku moved up to an assault position at turn 5, before the enemy was found,
in all 40 of its battles (forty-sixth round). Tried: re-siting the assault
position against the enemy once found. Measured with `--rule earlyup` (the
calibrated plan, moving up at the first chance), 3:1, 100 seeds:

| | Wins | Men lost before going in |
|---|---|---|
| Calibrated, moving up once the enemy is found (A + move up) | 28% | 4.0 |
| Moving up at the first chance, no re-siting | 11% | — |
| Moving up at the first chance, re-sited once found | 9% | 9.9 |

**Re-siting does not help, and is withdrawn.** The cost is not where the
assault position is but moving the company forward before the enemy is
located: it is seen on the way and shelled. That is a real mistake —
doctrine has reconnaissance before the move to an assault position — and
the game punishes it as it should. `earlyup` stays as a rule variant.

## Forty-eighth round: direct-fire HE as a shell, 2026-10-03

Rules decision 75 puts tank rounds, RPGs and rifle grenades on the shell's
rules: cover, posture, roofs, a blast that catches whoever is in it, men
going to ground, suppression out to its reach. The standard measurement,
200 battles a scenario from seed 1000, the same seeds with the switch
(`directHeAsShell`) off and on:

| | 3:1 wins | 2:1 wins | Attacker down (3:1 / 2:1) | Defender down | Out by HE |
|---|---|---|---|---|---|
| Off (as before) | 48% | 32% | 14% / 17% | 21% / 18% | 75% / 76% |
| On (decision 75) | **42%** | **29%** | 15% / 18% | 20% / 17% | 74% / 75% |

- **The attacker loses 6 and 3 points.** Its rifle grenades now meet a
  defender that is dug in and under a roof: ×0.02 where they were ×1.
  The defender's fire hardly changes, because the attacker is mostly in
  the open, where a shell's factor is ×1 too.
- **Both are still inside decision 68's targets** (40–55%, 20–35%), the
  3:1 near the bottom. The reference plans' median was 42% and 24% before
  this change. If it falls by as much, the 3:1 median drops below 40%:
  the reference plans should be measured again before any ruling on it.
- **A side effect in the drill:** a defending squad displaces to its
  alternate position once it has been shelled (`drill.displace` reads
  `downUnderShelling`). A direct HE round that hits now sets that too, so
  a rifle grenade can move a defender out. Not separated from the rest in
  these figures.
- 200 battles put about ±3.5 points of noise on each figure. The 3:1
  drop is beyond that; the 2:1 drop is within it.
- **The baseline has drifted.** With the switch off, the standard
  measurement now gives 48% / 32%; the handoff records 49% / 27%. The
  difference was already there before this change.

## Forty-ninth round: buildings, critical hits and armour, 2026-10-03

Rules decisions 76–78, the standard measurement, 200 battles a scenario
from seed 1000, all three off and all three on:

| | 3:1 wins | 2:1 wins | Attacker down | Defender down |
|---|---|---|---|---|
| Off (decision 75 alone) | 42% | 29% | 15% / 18% | 20% / 17% |
| On | 43% | 29% | 15% / 18% | 20% / 17% |
| Critical hits alone | 43% | 29% | 15% / 18% | 20% / 17% |

- **These battles cannot measure most of today's work.** Tel Azeka has
  no buildings, and the assault scenarios have no vehicles. The only
  part they exercise is the firing slit: the attacker's rifle grenades
  on the defender's prepared positions, within 150 m. That moves
  nothing beyond the noise.
- **Building damage and armour need a battle with both.** Yokneam has
  249 buildings and one tank, but it is not in the harness. A scenario
  with an attack into a village, with APCs, is the test bed these
  rules need.

## Fiftieth round: the urban test bed, 2026-10-03

`yokneamUrban` (tools/scenarios/yokneam-urban.json): BLUE has a company,
two tanks and two Namer APCs in the low ground north of Yokneam. RED has a
platoon in prepared houses on the north-west edge of the town on the hill,
about 450 m off and 80 m up. The drill now fires a tank's main gun out to
1,500 m and a squad's RPG at armour out to 300 m (`SquadDrill.heavyWeapons`,
⚠️ ours). The runner reports buildings and vehicles in a second table.
Standard measurement, 100 battles from seed 1000:

| | Attacker wins | Defender wins (out of time) | Turns | Attacker down | Defender down | Out by HE |
|---|---|---|---|---|---|---|
| yokneamUrban | 32% | 66% (14%) | 15 | 11% | 29% | 98% |
| telAzekaAssault, same day | 44% | 55% (4%) | 26 | 14% | 22% | 73% |

| | Buildings damaged | Rubble | Window / slit criticals | Roof criticals | Men buried | Vehicles out (BLUE) |
|---|---|---|---|---|---|---|
| yokneamUrban | 1.1 | 0 | 3.0 | 0 | 0 | 57% |

- **The tanks fire about 5 main-gun rounds a battle, and the RPGs about
  2.** The town's houses average 208 m², twice the reference house, so
  one needs about 20 tank rounds to come down. No house was brought down.
- **57% of BLUE's vehicles end the battle immobilised, every one by its
  tracks**, with track damage of up to 90 points. The cause is the
  document's HE-against-tracks roll (decision 3): 20% for 2 points on
  any vehicle within the blast, read off the document's bands (100 m for
  a mortar bomb). RED's mortars, fired at BLUE's infantry, keep catching
  the vehicles beside them. That makes the 81 mm the best anti-tank weapon
  on the field. Open, for the author.
- **Out by HE is 98%**: the defender's losses come from the tanks' main
  guns, three window criticals a battle among them.

## Fifty-first round: the figures checked against the sources, 2026-10-03

Rules decision 79 is on and off, on the same seeds: 200 battles a
scenario from seed 1000, standard measurement.

| | Off: attacker wins | On: attacker wins | Off / on: attacker down | Off / on: defender down |
|---|---|---|---|---|
| telAzekaAssault (3:1) | 43% | **49%** | 15% / 12% | 20% / 21% |
| telAzekaAssault2 (2:1) | 29% | **39%** | 18% / 15% | 17% / 18% |
| yokneamUrban | 38% | **17%** | 10% / 11% | 30% / 23% |

| | Off | On |
|---|---|---|
| Urban: BLUE's vehicles out | 53% | 25% |
| Urban: window / slit criticals a battle | 3.2 | 3.2 |
| Urban: buildings damaged a battle | 1.1 | 1.1 |

- **On the tel the attacker gains.** Weaker charges (a 60° fan at
  30%) and suppression out to 125 m both work for it, and it loses
  fewer men.
- **2:1 is now 39%, above decision 68's 20–35%.** For the author: the
  checked figures and the targets disagree, and nothing is retuned here.
- **In the town the attacker loses ground.** Its tanks' HE is smaller
  (280 m² against 390 m²), so the defender loses 23% where it lost 30%.
  The mortars no longer immobilise its vehicles by near misses.

## Fifty-second round: ARES's indirect-fire figures, 2026-10-03

Rules decision 80 on and off, with decision 79 on; same seeds, 200
battles a scenario.

| | Off: attacker wins | On: attacker wins | Off / on: out by HE | Off / on: defender down |
|---|---|---|---|---|
| telAzekaAssault (3:1) | 49% | **41%** | 70% / 64% | 21% / 19% |
| telAzekaAssault2 (2:1) | 39% | **36%** | 71% / 64% | 18% / 16% |
| yokneamUrban | 17% | **36%** | 98% / 98% | 23% / 29% |

- **The mortars kill fewer on the tel.** The 81 mm's area is now 250 m²
  (was 476), so the defender is worn down less before the assault, and
  explosives' share falls to 64%, below decision 43's 75%.
- **The 2:1 attack is 36%,** just above decision 68's 20–35%. The 3:1
  attack is 41%, inside its 40–55%.
- **In the town the tanks matter more.** HE at 495 m² rather than 280 m²
  puts the defender's losses up from 23% to 29%, and the attacker's wins
  from 17% to 36%. BLUE's vehicles out: 19%.
- **Tank HE back at 280 m²** (author, after GICHD's *Explosive Weapon
  Effects*: "tank munitions … a more limited lethal area than others").
  The urban attack is **18%** (defender down 23%, BLUE vehicles out 21%,
  200 battles). The tel battles have no tanks and do not move.
- For the author: ARES calls its areas "fragmentation" areas and never
  defines them. If they are smaller than lethal areas in the JMEM sense,
  this round understates the shells.

## Fifty-third round: the traits, 2026-10-03

Rules decision 82 (decisions 69, 71, 72 built): `traitEffects`, `fatigue`
and `agilityFireOrder`, each on and off, standard measurement, 200 battles
a scenario from seed 1000.

**As first built**, the force at its slowest man's pace at every gait:

| | All three off (PR #16) | All on | `traitEffects` off | Pace left out of 69 | Wisdom left out |
|---|---|---|---|---|---|
| telAzekaAssault (3:1) | 41% | **27%** | 43% | 45% | 21% |
| telAzekaAssault2 (2:1) | 36% | **22%** | 27% | 30% | 17% |
| yokneamUrban | 18% | 21% | 18% | — | — |

- **The slowest man is all of it.** With pace left out the rest of
  decision 69 is worth +4 at 3:1; fatigue alone and the fire order alone
  move the tel by ±3 (within the noise of 200 battles). The slowest of
  eight men is usually well below average (decision 69's warning), so
  every bound shrinks, the attack takes three turns longer (median 30
  against 27) and 6% of battles run out of time.

The author's ruling (2026-10-03), from three measured choices:

| Pace | 3:1 | 2:1 | Urban |
|---|---|---|---|
| Slowest man at every gait (as ruled on 2026-10-02) | 27% | 22% | 21% |
| The men's mean pace | 39% | 28% | 19% |
| **Slowest man on a rush only (adopted)** | **41%** | **34%** | **17%** |

**As built** (the rush only; a lucky miss is no hit; a vehicle fires as an
average force), standard measurement, 200 battles:

| | Attacker wins | Attacker down | Defender down | Out by HE |
|---|---|---|---|---|
| telAzekaAssault (3:1) | **41%** | 11% | 18% | 66% |
| telAzekaAssault2 (2:1) | **33%** | 14% | 15% | 65% |
| yokneamUrban | **18%** | 8% | 24% | 98% |

All three inside their targets (3:1 40–55%, 2:1 20–35%, explosives
60–80%). Urban: BLUE's vehicles out 21%, criticals 3.2 a battle.

**The reference plans** (thirty-seventh round's eight, `npm run jev-sim --
--rule <choices>`), 100 seeds a scenario from 1000, on today's rules
(75–81) with the traits off and on:

| Plan | 3:1 off | 3:1 on | 2:1 off | 2:1 on |
|---|---|---|---|---|
| A. Calibrated | 40% | 42% | 28% | 25% |
| A + flank | 37% | 34% | 21% | 17% |
| E. Fire-heavy | 34% | 26% | 23% | 23% |
| B. Deliberate | 27% | 28% | 27% | 19% |
| D. Flank | 35% | 21% | 17% | 7% |
| A + move up | 21% | 27% | 18% | 33% |
| C. Hasty (three scouts) | 35% | 44% | 21% | 25% |
| B + move up | 17% | 19% | 14% | 16% |
| **Median** | **34.5%** | **27.5%** | **21%** | **21%** |
| Forty-third round (decisions 67–68) | 40% | | 21.5% | |
| **Target (decision 68)** | 40–55% | | 20–35% | |

- **The 3:1 median was already under its band before the traits**:
  decisions 75–81 took it from 40% to 34.5%. The traits take it to 27.5%.
  The 2:1 median holds at 21%, inside its band.
- **The plans that wait lose most**: the flank (35 → 21) and the
  fire-heavy plan (34 → 26), which hold the company a long time before it
  goes. The hasty plan gains (35 → 44); untraced (a guess: it goes in
  before the waiting tells). At 100 seeds a plan's figure moves ±5
  by chance; the median's move is more than that.
- **For the author:** the scripted company's plan (the standard
  measurement) is at 41% and inside the band, but the reasonable plans'
  median is not. Nothing here is retuned. Whether the gap is the plans
  (written before the traits, decision 69's warning) or the game is the
  author's question, with the force-quality matrix (decision 81) still to
  come.
- Out of `npm run check`: the grenadiers' test now takes 80 seeds a side.
  The grenadiers' explosives fell from about 1.8× the riflemen-only
  platoon's to 1.5× once the traits acted; not traced.

## Fifty-fourth round: the balance re-validated, 2026-10-03

The author asked for the balance to be re-validated after decision 82.
Three parts: the numbers against the sources and the targets against
history (docs/validation.md, *Re-validation after decisions 75–82*), and
why the plans that wait lost most in the fifty-third round.

**The fifty-third round's plan figures were mostly noise.** At 100 seeds a
plan's figure moves ±5 by chance, and the median of eight such figures
moves several points. The tel's 3:1 plans again on seeds 2000–2099, and
the two runs pooled (200 battles a plan):

| Plan | Off, 1000 / 2000 | On, 1000 / 2000 | **Off, pooled** | **On, pooled** |
|---|---|---|---|---|
| A. Calibrated | 40% / 43% | 42% / 35% | 41.5% | 38.5% |
| A + flank | 37% / 30% | 34% / 31% | 33.5% | 32.5% |
| E. Fire-heavy | 34% / 34% | 26% / 36% | 34% | 31% |
| B. Deliberate | 27% / 32% | 28% / 24% | 29.5% | 26% |
| D. Flank | 35% / 18% | 21% / 6% | 26.5% | **13.5%** |
| A + move up | 21% / 24% | 27% / 29% | 22.5% | 28% |
| C. Hasty (three scouts) | 35% / 31% | 44% / 42% | 33% | **43%** |
| B + move up | 17% / 20% | 19% / 17% | 18.5% | 18% |
| **Median** | | | **31%** | **29.5%** |

- **The traits move the 3:1 median by about two points**, not seven: 31%
  → 29.5%. Both are under decision 68's 40–55%. The fall from the
  forty-third round's 40% came with decisions 75–81 (direct HE as a
  shell, buildings, armour, the checked and ARES figures), not with the
  traits.
- **Two plans move for real.** The flank (D) loses 13 points; the hasty
  attack (C) gains 10. The fire-heavy plan's fall in the fifty-third round
  (34 → 26) was chance: on fresh seeds it is 36% against 34%.
- **The flank has no single cause.** Each trait effect switched off alone
  (seeds 1000, 100 battles): wisdom 11%, intelligence 16%, fatigue 18%,
  fire order 19%, luck 21%, pace at a rush 25%, against 21% with all on
  and 35% with all off. Its long approach gives every small effect time
  to add up.
- **⚠️ The hasty attack now beats the deliberate one**: 43% against 26%
  with the traits, 33% against 29.5% without. History has the hasty
  attack 20–35 points *below* the deliberate (validation.md, *Hasty and
  deliberate attacks*); in the forty-third round it was 30% against 42%.
  The inversion came with decisions 75–81 and the traits widen it. Of
  everything in this round, this is the finding that most needs the
  author's eye: a plan that waits and fires first should not lose to one
  that goes in at once.
- The scripted company's plan (the standard measurement, 200 battles)
  stays at 41% and 33%: inside both bands.

## Fifty-fifth round: why the hasty attack beats the deliberate one, 2026-10-03

The fifty-fourth round found the hasty plan (C, `rush`) ahead of the
deliberate one (B, `basefire,bound,holdshort`) at 3:1, against history
(20–35 points behind). Traced on the tel's 3:1, seeds 1000–1099, 100
battles a cell, the traits off throughout.

**Where it happened:**

| Code | B. Deliberate | C. Hasty | B − C |
|---|---|---|---|
| Forty-third round (decisions 67–68) | 42% | 30% | +12 |
| Main before decision 75 (after the forty-fourth to forty-seventh rounds' drill) | 49% | 45% | +4 |
| Decisions 75–81, traits off | 27% | 35% | −8 |

Two steps: the drill rounds after the forty-third (covered routes, platoons
that close together, moving up) lifted the hasty plan 15 points and the
deliberate one 7, closing the gap to 4; decisions 75–81 then took 22 from
the deliberate plan and 10 from the hasty one.

**Which of decisions 75–81** (each switched off alone, on top of the rest):

| Off | B | C |
|---|---|---|
| None (as played) | 27% | 35% |
| `aresFigures` (80) | **40%** | 39% |
| `checkedFigures` (79, which carries 80 with it) | **45%** | 41% |
| `directHeAsShell` (75) | 31% | 43% |
| `directHeBombards` (81) | 28% | 34% |
| `criticalHits` (77) | 29% | 34% |

- **The mortars are the cause.** The tel's only fire support is two
  sides' 81 mm (12 missions each). ARES's 250 m² for the 81 mm (decision
  80; it was 476 m², **ours**, scaled from the 155 mm) and the checked
  figures (men down at ×0.5, FM 7-90's suppression reach) roughly halve
  what a mortar does. The deliberate plan is the one that leans on them:
  it waits for its fires and keeps a base of fire; the hasty plan does
  not wait for anything. With the old mortar the deliberate plan was 13
  points better (40% against 27%); the hasty plan only 4.
- The fire-heavy plan (E) does not move with them (34%, 35%, 37%): it
  fires its missions before going either way.
- **Read:** the old 476 m² flattered the mortars, and the deliberate plan's
  lead rested on it. With the published figure the deliberate plan's
  edge has to come from what history credits it with: the fires'
  suppression when the assault goes in close behind them (validation.md,
  *Hasty and deliberate attacks*: Veritable, 1,115 prisoners for 349
  losses), not their kills. Nothing is retuned here; the author's call.

## Fifty-sixth round: the assault behind the fires, 2026-10-03

The author's choice after the fifty-fifth round: find whether the
deliberate plan's assault goes in behind its fires, as history credits
preparatory fire with. Traits on, the tel's 3:1.

**When the mortars stop, and when the assault arrives** (40 battles a
plan, seeds 1000–1039; "arrives" is the first turn an attacking squad is
within 50 m of a defending one; the defenders' mean suppression then):

| Plan | Last mortar round (turn, median) | Within 50 m (turn) | Gap | Defenders' suppression on arrival |
|---|---|---|---|---|
| C. Hasty | 20 | 22 | **1 turn** | **92** (pinned) |
| B. Deliberate | 23 | 27 | **5 turns** | 52 |
| E. Fire-heavy | 23 | 31 | **9 turns** | 57 |

- **The hasty plan wins because its assault arrives under its own
  fires.** It goes in as soon as the enemy is found; its missions are
  called on what the scouts see while it closes, so the last rounds fall
  as it arrives, and the defenders are pinned. The deliberate plans fire
  first and go after, and arrive when suppression (halved every turn) has
  worn off. **This is Swann's finding** (No. 2 ORS on Operation
  Veritable, 1945, as re-read by Rooney 2020): "an enormous effect from
  troops assaulting as soon as fire lifted"; where attacks failed, "the
  main difference was the delay between fire and assault"; above a low
  volume, more fire made next to no difference. The game reproduces the
  mechanism; the plans use it backwards.
- **Not the hold-short line.** At 100, 120, 150 and 200 m the deliberate,
  fire-heavy and flank plans win the same (28%, 26%, 20%; 100 battles,
  identical to the battle). Nor bounding: without it, or without holding
  short, the deliberate plan wins 28–32%.
- **The base of fire costs about ten points.** The plan with only a base
  of fire (`basefire`) wins 32%, the calibrated plan without one about
  40% (fifty-fourth round, pooled). A platoon of riflemen at range against
  dug-in men (a third of the document's hits, halved by cover) suppresses
  less than keeping a third of the company out of the assault costs.
  Doctrine's base of fire is machine guns; the game's squads carry
  rifles and grenade launchers only.

### Timing the assault with the fires: tried and withdrawn

The author chose to fix it in the drill (2026-10-03): keep missions back
and fire them as the squads close. Tried as a rule variant (`reserve-N`):
the last N of the 12 missions fall only on a mark a squad is within 300 m
of, and stay on until the squads are 100 m from it (decision 63, S4).
Tel 3:1, 100 battles, traits on:

| Plan | Without | N 6 | N 8 | N 10 |
|---|---|---|---|---|
| B. Deliberate (base of fire, bounding, no hold short) | 28–32% | 13% | 2% | 0% |
| A. Calibrated | 42% | — | 10% | — |
| D. Flank | 20% | — | 5% | — |

(Kept back only until the company goes, the reserve changed nothing: the
plans had fired four or five missions by then. Calibrated with 8 kept to
the go: 48%, against 42%.)

**Holding fire for the assault is worse, by far.** The section fires one
mission a turn, so 12 missions are 12 minutes of fire. Held back, nothing
keeps the defence's heads down while the squads cross the open 300–400 m
in front of it, and close in the scouts are seldom sure enough of a mark to
fire on. The thirty-fourth round found the same of Jev holding every
mission until the company went (about 30 points).

**Read:** in the game the fires work as cover for the crossing, and the
crossing is long (about 10 turns from 300 m, at half pace under fire). The
plan that goes the moment the enemy is found, under the fires as they
begin, crosses while they fall. That is what the forty-third round's
"hasty" plan does: three scouts on their posts, the enemy found and
reported, the company going as the first missions land. It is fire and
movement together, not a hasty attack in history's sense (no
reconnaissance, no coordination). The deliberate plan's four turns of
fire before moving buy nothing that lasts: suppression halves every turn.
The variant is withdrawn; nothing in the drill changed.

## Fifty-seventh round: the hasty plan renamed, 2026-10-03

The author's ruling (2026-10-03, after the fifty-sixth round): **rename,
don't retune.** The forty-third round's plan C (three scouts, in as soon as
the enemy is found, `--rule rush`) is fire and movement, not a hasty attack
in history's sense: it has the company's full reconnaissance, and it goes
as its first missions land. From here:

- **C. Fire and movement** (`rush`): three scouts, in as soon as the enemy
  is found. What the tables since the forty-third round call "C. Hasty".
- **H. Hasty** (`onescout,rush`): one scout, in as soon as it finds the
  enemy — history's hasty attack, short of reconnaissance (validation.md,
  *Hasty and deliberate attacks*: 15–35% at 3:1).

Measured, traits on, 100 battles from seed 1000:

| Plan | 3:1 | 2:1 |
|---|---|---|
| **H. Hasty** (one scout) | **29%** | **17%** |
| Two scouts, in as soon as found (`twoscouts,rush`) | 45% | 36% |
| C. Fire and movement (three scouts; pooled, fifty-fourth round) | 43% | 25% |
| A. Calibrated (pooled) | 38.5% | — |
| B. Deliberate (pooled) | 26% | — |
| **History, hasty** | **15–35%** | — |

- **The hasty attack is where history puts it** (29% against 15–35%), and
  about ten points under the calibrated plan; history has the gap at
  20–35. Reconnaissance is what it lacks: a second scout is worth 16
  points.
- **Plan B (base of fire, bounding, holding short) is still the weakest
  of the deliberate plans** (26%), for the fifty-sixth round's reasons: its
  base of fire is riflemen, and its waiting outlasts its suppression. The
  plan, not the game, is what the doctrine manuals are to settle.
- The reference set keeps its eight plans with C renamed; H is measured
  beside them as history's check, not counted in the median.

## Fifty-eighth round: the force-quality matrix, 2026-10-04

Rules decision 83 builds decision 81's matrix: force type (irregular,
regular, elite) × combat experience (inexperienced, experienced, very
experienced), mapped onto the `motivation` and `experience` morale already
had (`FORCE_QUALITY`, `data/morale.ts`). The author asked for the mapping
rather than a new field. ⚠️ The mapping is ours:

| | Inexperienced | Experienced | Very experienced |
|---|---|---|---|
| **Irregular** | low / green | low / regular | low / veteran |
| **Regular** | normal / green | **normal / regular** (today) | normal / veteran |
| **Elite** | high / regular | high / veteran | high / elite |

Each cell measured on one side with the other side left at the regular,
experienced cell. Tel Azeka 3:1 (`telAzekaAssault`), the standard
measurement with `--quality SIDE=type/experience`, 200 battles from seed
1000 and 200 from seed 2000. Figures are the attacker's wins, pooled (400
battles a cell: one standard error is about 2.5 points, so a gap under 5
is within chance):

```bash
npm run scenario-sim -- --recon 3 --watch 1 --look 4 --wait-for-contact --aim 40 \
  --scout-from vantage --wait-in dead-ground --n 200 --target-first squads \
  --scenario telAzekaAssault --quality BLUE=elite/veryExperienced
```

**The attacker's quality** (the defender regular, experienced):

| | Inexperienced | Experienced | Very experienced |
|---|---|---|---|
| **Irregular** | 32% | 36% | 41% |
| **Regular** | 33% | **40%** | 45% |
| **Elite** | 38.5% | 48.5% | 53% |

**The defender's quality** (the attacker regular, experienced):

| | Inexperienced | Experienced | Very experienced |
|---|---|---|---|
| **Irregular** | 65.5% | 51.5% | 34.5% |
| **Regular** | 54% | **40%** | 28% |
| **Elite** | 26.5% | 20% | 14.5% |

- **Every row and every column is ordered** on both sides, pooled. Of
  the steps under 5 points, which chance could reverse, only one was
  level in a single window: the irregular attacker's first two cells, at
  36% and 36% from seed 1000. The baseline cell gives 41% and 39%, so a
  game that names no quality plays exactly as it did (the standard
  measurement's 41%).
- **The defender's quality counts for about twice the attacker's.** The
  defender's cells move the attack from 14.5% to 65.5%, and the attacker's
  cells only from 32% to 53%. A defender holds by its nerve. Most of the
  attacker's losses come from being shot at before the assault, which no
  quality changes.
- **For the attacker, the step from irregular to regular is small**: 1–4
  points, within chance, because the motivation floor 50 against 60 is a
  small dial. Elite (whose training also moves `experience` up a step)
  and combat experience are the larger dials: about 9–14.5 points across
  a row, 12–12.5 down the experienced and very experienced columns. For a
  defender the type counts for more: the irregular row is 6.5–11.5 points
  over the regular.
- **The losses hardly move.** The defender loses 16–20% in every cell, and
  the attacker 7–15%, depending mostly on the defender's quality. Quality
  changes *when* a side gives up, not how many it loses before then. That
  fits the sides' breakpoints counting broken and fled men together with
  the fallen. The breakpoints themselves (decisions 44, 49, 67) are
  unchanged: they stay the regular, experienced cell's, as the author
  ruled.
- **Checked against Dupuy and Rowland** (validation.md, *Force
  quality*): quality moves nerve and not fighting. An elite attacker
  exchanges casualties almost as a green one does, where Dupuy's CEV of
  1.2–2 would move the exchange by that much or more.
- **For the author:** is the spread right? From the worst cell
  (irregular, inexperienced) to the best (elite, very experienced) is 21
  points for an attacker and 51 for a defender. Nothing in the reference
  library sizes it yet. Dupuy's combat-effectiveness values are where to
  look, and they have not been read (sources.md). Either way, the dial is
  the cell → motivation / experience mapping, not the breakpoints.

## Fifty-ninth round: the quality gap, 2026-10-04

Rules decision 84: quality's gap between two forces acts on small arms and
the assault, ×1 between equals and ×3 at the widest, on the normal curve
turned over. Tel Azeka 3:1, the standard measurement, 200 battles from
seed 1000 and 200 from seed 2000, pooled. "Without mortars" is
`--no-fire-support`: neither side calls a mission, and explosives
(the squads' rifle and hand grenades) cause 11–20% of losses instead of
58–67%. The exchange is attacker men lost for each defender man lost.

**The extremes and the equals:**

| Attacker / defender | Wins, with mortars | Exchange | Wins, without | Exchange |
|---|---|---|---|---|
| Regular, experienced / the same (baseline) | 40% | 1.72 | 40% | 1.19 |
| **Elite, very experienced / irregular, inexperienced** | **85%** | 0.66 | **100%** | **0.22** |
| **Irregular, inexperienced / elite, very experienced** | **4%** | 3.97 | **0%** | **10.75** |
| Elite, very experienced / the same | 24.5% | 2.03 | 45% | 1.12 |
| Irregular, inexperienced / the same | 60% | 1.21 | 33.5% | 1.31 |

**One side's cell, the other regular and experienced** (attacker's wins;
gaps of up to two steps):

| Cell | Attacker's, with mortars | Attacker's, without | Defender's, with mortars | Defender's, without |
|---|---|---|---|---|
| Irregular, inexperienced (−2) | 21% | 3% | 73.5% | 91% |
| Irregular, experienced (−1) | 34% | 21.5% | 53.5% | 59% |
| Regular, inexperienced (−1) | 31% | 19.5% | 55.5% | 60.5% |
| Irregular, very experienced (0) | 41% | 46% | 34.5% | 36% |
| Elite, inexperienced (0) | 38.5% | 48% | 26.5% | 36% |
| Regular, very experienced (+1) | 45.5% | 63.5% | 24% | 23% |
| Elite, experienced (+1) | 50.5% | 63.5% | 20% | 19.5% |
| Elite, very experienced (+2) | 62.5% | 92% | 10.5% | 7% |

- **The extreme is very large, and larger without support weapons**, as
  the author ruled. Elite against irregular, the exchange is 0.22 against
  10.75 without mortars (about 50× between the two directions) and 0.66
  against 3.97 with them (6×). The Arab–Israeli data's 0.43 against 4.91
  (11×) sits between. Mogadishu's 10–19 Somali casualties for each
  American (validation.md, *Force quality*) is near the 10.75 of
  irregulars attacking an elite position.
- **Score 0 cells play like the baseline when the enemy is regular** (41%,
  38.5% and 46%, 48% for an attacker): the gap is zero and only nerve
  differs.
- **A one-step gap moves the win rate more than its ×1.16 suggests**,
  most without mortars (19.5–21.5% and 63.5% against 40%). The factor is
  flat about the middle, but a battle balanced at 40% is on a knife-edge,
  so a small edge in every exchange decides it.
- **Between equals nerve still counts.** Two elite forces give the attack
  24.5% with mortars; two irregular ones 60%. Decision 83 is absolute: a
  steady defender sits out the shelling, a shaky one does not. Without
  mortars the equals are within 7 points of the baseline.
- **The author accepted the round as it stands** (2026-10-04: "looks
  good"): the curve's size, and nerve between equals.

## Sixtieth round: a raid without support weapons, 2026-10-05

The designed scenario for force quality (`yokneamRaid`, spec
`tools/scenarios/yokneam-raid.json`): an elite, very experienced BLUE
platoon (three teams of 8 and a command group) against an irregular,
experienced militia in the houses at the town's edge, no mortars, no
vehicles. `npm run scenario-sim -- --n 100 --scenario yokneamRaid`, the
plain scripted attack, 100 battles a row from seed 1000; the "regular" rows
put both sides in the regular, experienced cell.

| Raid starts | Militia | Cells | Attacker wins | Out of time | Attacker down | Defender down | Out by HE |
|---|---|---|---|---|---|---|---|
| Low ground, 450 m below the edge | 6 × 7 | as designed | 0% | 10% | 33% | 7% | 75% |
| Low ground | 6 × 7 | regular | 0% | 10% | 29% | 4% | 74% |
| 250 m below the edge | 3 × 6 | as designed | 4% | 3% | 38% | 16% | 79% |
| 250 m below the edge | 3 × 6 | regular | 0% | 3% | 33% | 10% | 84% |
| **Inserted into houses 100–150 m east** | 6 × 7 | **as designed** | **9%** | 36% | 19% | 12% | 50% |
| Inserted | 6 × 7 | regular | 1% | 37% | 18% | 10% | 42% |
| Inserted | 4 × 6 | as designed | 2% | 96% | 1% | 1% | 34% |

- **Across open ground into houses no infantry attack wins**, elite or
  not, even at 24 against 18: the militia's rifle grenades bursting among
  men in the open cause three quarters of the raid's losses, and the raid
  breaks at its 30%. Letting the quality gap act on aimed explosives too
  (rifle grenades, RPG, tank round; tried and withdrawn, not committed)
  moved nothing: 0%, 0% and 3% on the first three shapes. What decides it
  is the ground, not the firer's aim.
- **Inserted among the houses**, as a raid of that kind is, quality shows:
  9% against 1%, and explosives fall to half the losses. But the scripted
  attack stalls in the town — a third of the battles run out of time, and
  with four militia squads nearly all — because it is built to cross open
  ground from a start line (company.ts), not to clear houses. The harness
  cannot judge this battle; a player has to.
- The scenario ships as the inserted raid (six militia squads), to be
  judged in play. ⚠️ Every number in it is ours.
- **With directional cover** (decision 85, after the sixty-first round):
  the militia barricaded in haste, facing the low ground in the north; the
  raid comes from the east. 9% and 9% (seeds 1000, 2000) as designed, 1%
  and 2% both regular: unchanged. The sides are 100–150 m apart among the
  houses and see each other at once, so nobody is caught by an enemy they
  had not seen, and a house covers all round. The flank pays only an
  approach the militia does not see coming — a player's, behind the houses.
- **With readiness** (decision 86), the militia unaware (1): 9% and 9%
  as designed, 1% and 2% regular — unchanged again. The militia sees the
  raid at the first turn's look, before any shot, and the sight of the
  enemy stands it to (3). An unaware force stays unaware only until it
  sees the enemy, and readiness did not yet change how well it looks.
  With the spotting effect (sixty-second round) it does, and the scripted
  raid does worse: 7% and 2%, against 9% and 8% with the militia alert —
  the militia, not seeing the raid, does not fire and stays hidden, and
  the script does not search for it.
## Sixty-third round: quality beyond small arms, 2026-10-06

Rules decision 87: the quality gap on rifle grenades (each man's chance in
the burst) and the breakpoint by force type (irregular −10 points, elite
+20). The standard measurement does not move — **44%, 32%, 19%**,
identical, as no force in it has a quality.

**The raid** (`yokneamRaid`, 100 battles a row): **26%** and **23%** (seeds
1000, 2000; 10% after the NaN fix). Of 100 from seed 1000: 26 won, 24
broke (42 before) at a median 12 men down (8 before), 48 out of time with
no shot fired — the sight inside houses (backlog 23), untouched here. The
raid's losses are still mostly to explosives (394 of 481 men), but fewer
of them: the militia's grenades now burst among an elite force at the
quality gap's factor.

**The matrix's extremes**, tel 3:1, 200 battles from seed 1000 and 200 from
2000, pooled, as the fifty-ninth round:

| Attacker / defender | With mortars (round 59) | Without (round 59) |
|---|---|---|
| Elite, very experienced / irregular, inexperienced | **98%** (85%) | **100%** (100%) |
| Irregular, inexperienced / elite, very experienced | **0.5%** (4%) | **0%** (0%) |
| Elite, very experienced / the same | **15%** (24.5%) | **43%** (45%) |
| Irregular, inexperienced / the same | **58.5%** (60%) | **27.5%** (33.5%) |

- The extremes go further to the extremes, as the author's inverted bell
  asks.
- **Elite against elite with mortars falls to 15%**: both sides hold on
  longer, and the defender (70%) gains more from that than the attacker
  (50%), under the attacker's shells. ⚠️ The shifts are ours; this is
  the row to watch if they are tuned.

## The raid, diagnosed, 2026-10-06

Why the scripted raid wins about one battle in ten (`yokneamRaid`, 100
battles from seed 1000, traced turn by turn):

- **A bug, fixed.** The drill steps a command group back from its squads'
  centre toward the objective; when the squads stood on the objective
  itself there was no direction, and the raid's command group went to NaN
  in 39 battles of 100 — seen by the militia through every wall, which is
  what stood it to. The drill's step now stays put there, and the engine
  refuses a move to a point that is not one. The standard measurement is
  untouched (44%, 32%, 19%, identical); the raid reads 10%, 48% out of time.
- **Three ways a raid ends.** 10 won; 42 broke, at a median 8 men down —
  the attacker's 30% breakpoint, a company's, on an elite raid; **48 ran out
  of time without a shot fired by anyone**.
- **The stalemate is sight inside houses.** Every force in the raid stands
  6–7.5 m inside its house, and a force sees out through its own walls only
  within `OWN_OBJECT_SIGHT_M` (6 m) of them — so it can neither see out nor
  be seen. The raid walks to the militia's centre, a house of its own, and
  sits 25 m from three squads that cannot see it either. yokneamUrban's
  defenders in houses stand as deep.
- **Tried, not kept:** a force inside a house sees out of it, and is seen
  in it, through its own walls at any depth. The stalemate goes (every
  battle fights, from turn 2), yokneamUrban does not move (18%), and the
  raid breaks 89 times in 100 (wins 7%; 19% at a 50% breakpoint, 31% at
  70%). Of the men down, the raid's are 85% to explosives — the militia's
  rifle grenades among men crossing between houses — which the quality gap
  (decision 84, small arms and the assault) does not touch; the militia's
  are 72% to small arms.

## Sixty-first round: directional cover, 2026-10-06

Rules decision 85. The specs' prepared defenders face the attack's start
line (the bearing to it, worked out once and checked by
`scenarioFacing.test.ts`). Standard measurement, 200 battles from seed 1000:

| | Before (round 54) | **Directional cover** |
|---|---|---|
| telAzekaAssault (3:1) | 41% | **41%** |
| telAzekaAssault2 (2:1) | 33% | **34%** |
| yokneamUrban | 18% | **18%** |

(A first build without the facings read 42%, 33%, 17%; it recomputed cover
from scratch instead of from the force's own, which a review found moved
the modifier in four cases even with no front. Withdrawn; the rule now
starts from exactly the cover a force has, and `directional.test.ts` pins
that it changes nothing with no front and no wall in play.)

The flanking reference plans, `jev-sim --rule`, 100 battles from seed 1000
(round 54's figure on the same seeds in brackets): A + flank **36%** (34%),
D flank **20%** (21%). Neither moves.

**Why: the scripted flank is not a flank.** Replaying the faced runs'
decisions, BLUE's rifle shots at RED's squads by angle off their front:
A + flank 2,128 within ±60°, 197 from the flank, 3 from the rear; D flank
2,266, 43 and none. The scripted company swings wide but closes on the
face of the position, as its drill tells it to (company.ts). The rule
changes nothing a frontal attack does and waits for an attack that gets
round — a player's, or the doctrine engine's.

## Sixty-second round: readiness, 2026-10-06

Rules decision 86. Every force in the standard battles starts alert (2), as
before the rule, and stands to (3) at its first sight of the enemy or the
first fire on it, so the rule can only act through how long a surprise
lasts. Standard measurement, 200 battles from seed 1000: telAzekaAssault
**41%**, telAzekaAssault2 **34%**, yokneamUrban **18%** (round 61: 41%,
34%, 18%). Flank plans, `jev-sim --rule`, 100 from seed 1000: A + flank
**37%** (36%), D flank **21%** (20%). It is a rule for scenarios that set
a force unaware.

**With the spotting effect** (the author's go-ahead, same day): an unaware
force spots at ×0.5, an alert one ×1, one stood to ×1.15 (⚠️ ours).
Standard measurement: **44%**, **32%**, **19%**; flank plans A + flank
**33%**, D flank **17%** — inside the noise of 200 and 100 battles (about
±3.5 and ±4.5 points), the shift from the stood-to defender's sharper eye.
The raid (`yokneamRaid`, its branch with readiness merged, 100 battles a
row), militia unaware against the control with it alert:

| Militia | Seed 1000 | Seed 2000 | Out of time | Turns (median) |
|---|---|---|---|---|
| Alert (2) | 9% | 8% | 36%, 34% | 15, 14 |
| **Unaware (1)** | **7%** | **2%** | 52%, 56% | 30, 30 |

The unaware militia now does what it was set to: it does not see the raid
coming. And the scripted raid does worse for it. A militia that has not
seen the raid does not fire, so it stays hidden among the houses (found in
the 20 m band), and the plain scripted attack does not search for it — the
battles run to time. The surprise is there to be used; the script does not
use it, as it does not use a flank. A player's raid is the test.

## Fire teams pay, and they were the missing piece, 2026-10-11

Rules decision 89 let a commander make a fire team out of his own men, so
**Battle Drill 2A (Conduct a Squad Assault) could be played at all** for
the first time: a squad in contact divides, the part being shot at holds as
the support-by-fire team, the part that is not goes on as the assault team.
Until then our atom was the squad, and there was no such thing as half of
it firing while the other half moved.

Same 60 battles a scenario from seed 1000, same attacker's fire and
reconnaissance, varying only what the squads can do:

| Drill | telAzekaAssault | telAzekaAssault2 | Attacker down |
|---|---|---|---|
| Plain script (every table before the doctrine work) | 10% | **15%** | 15 / 15% |
| Doctrinal, **no** fire teams | 5% | 5% | 14 / 17% |
| **Doctrinal with fire teams** | **12%** | 5% | **13 / 16%** |
| With the gate and rear security too | 8% | 2% | 12 / 15% |

**This is the first doctrinal element that helps**, and it helps twice
over: `telAzekaAssault` goes 5% → 12%, back above the plain script's 10%,
and the attacker loses fewer men doing it. It is also the element the
drills care most about — fire and movement inside the squad is the whole
of 2A, and most of 2 — so the earlier conclusion needs correcting rather
than repeating:

> **Doctrine measured badly partly because the most important doctrinal
> mechanism was not expressible.** Seven gaps that reorganise *around* the
> squad cost the attacker; the one that reaches *inside* it pays for
> itself. The rules may be less wrong than the eight-gap table suggested;
> what was wrong was asking them to carry a drill the unit model could not
> hold.

What has not changed: the suppression gate and rear security still cost
(12% → 8%, 5% → 2%), and the three rules candidates below still stand. Out
of time rises with fire teams (17%, and 27% with the gate) — more and
smaller forces advance more slowly, which is worth watching if the clock
starts deciding battles.

⚠️ `fireTeams: { splitAt: 300, minMen: 6 }` is ours: the drill says a squad
divides on contact, not at what range, and does not forbid a weak squad
dividing. 2A's own split is even, two fire teams of four, which is the
shape used here.

## Rung A measured: every step toward doctrine costs the attacker, 2026-10-11

All eight gaps of docs/doctrine-gap.md built (rung A), then measured as one
thing. 60 battles a scenario from seed 1000, the competent attacker's fire
and reconnaissance throughout (`--recon 2 --watch 1 --look 4
--wait-for-contact --aim 40 --scout-from vantage --wait-in dead-ground
--smoke 4 --prep-fires`), varying only the drill:

| Drill | telAzekaAssault | telAzekaAssault2 | Out by HE | Turns (median) |
|---|---|---|---|---|
| Plain script (every table above) | **10%** | **15%** | 74 / 69% | 33 / 33 |
| Western drill | 8% | 3% | 78 / 84% | 36 / 34 |
| **Doctrinal**, no gate | 5% | 5% | 81 / 83% | 36 / 34 |
| **Rung A entire** (+ gate, + rear security) | **3%** | **0%** | 85 / 88% | 37 / 33 |
| Rung A without rear security | 5% | 7% | 81 / 85% | 36 / 34 |

```bash
npm run scenario-sim -- --n 60 --recon 2 --watch 1 --look 4   --wait-for-contact --aim 40 --scout-from vantage --wait-in dead-ground   --smoke 4 --prep-fires --drill doctrinal --gate --gate-contact 250   --gate-giveup 4 --rear-security
```

**The result is monotonic: the more doctrinal the drill, the worse the
attack does.** Not one gap, and not one threshold — eight independent
steps, each taken from a numbered line of a battle drill, each costing
something. The gate's own isolated measurement (below) said the same, and
this generalises it.

Two readings worth separating:

- **Rear security costs 2–7 points on its own** (compare the last two
  rows). That one is honest arithmetic rather than a puzzle: step 12b
  withholds a platoon from the attack, and a platoon withheld is rifles
  not firing. Doctrine pays it to avoid being flanked, and nothing in the
  game yet threatens an attacker's flank or rear — no counterattack comes
  from behind, and the defender's reserve retakes the position in front
  (decision 60). So we are paying the premium and insuring nothing. **It
  is not evidence against the drill; it is evidence that the threat the
  drill exists for is not modelled.**
- **Explosives' share of the attacker's losses climbs, 74% → 85–88%.**
  The doctrinal attacker defers the small-arms fight — holds short, waits
  on suppression, shifts fire off the assault's front — and so spends
  longer under shellfire with its own rifles quieter. That is the
  mechanism of the cost, and it points where to look.

**This is a rules finding, and it is now the project's largest open
question.** The layer table in doctrine-handoff.md is explicit: drills come
from the manuals and stay fixed, and if doctrinal drills do not give real
outcomes, the **rules** are wrong. Eight drills from the current US Army
battle drills, measured against a defender in prepared positions, give an
attacker 0–3% at better than 3:1 where decision 68's target is **40–55%**.
Either our rules make a prepared defence far too strong, or they fail to
reward the things doctrine does — suppression, screening, flank security —
with any advantage worth their cost.

Three candidates, in the order I would test them:

1. **`HOLD_SHORT_M` is 200 m and ours** — the gate's own finding below. A
   company that stops there parks in the defender's best band, where
   doctrine's assault position is the last *covered* ground before the
   objective, chosen off the terrain (`deadGround.ts` already finds it).
2. **Suppression may not pay.** If assaulting a suppressed defender is
   little cheaper than assaulting an alert one, every drill built on
   winning the firefight first is a drill built on nothing. This is
   measurable directly: the cost of an assault against `suppressionLevel`
   "none" / "suppressed" / "pinned".
3. **Nothing threatens an attacker's flank or rear**, so step 12b's
   insurance has no risk to cover. Until a counterattack can come from
   somewhere other than the front, rear security will always measure as
   dead weight.

## The doctrinal gate on an assault, 2026-10-11 — and what it says about the rules

The first of the doctrine gaps built (docs/doctrine-gap.md, gap 1): the
platoon leader's question at Battle Drill 2 steps 11–13, "can the element
in contact gain suppressive fire against the enemy, **based on the volume
and accuracy of the enemy's return fire**", asked each turn, with the
assault stopped short of the objective until the answer is yes.

Implemented as `CompanyPlan.suppressionGate`, **off unless asked for**, so
every table above still reproduces (checked: both standard measurements
byte-identical with it off). Judged from the company's own side — its
forces in contact not themselves suppressed, and the enemy it can *watch*
(`hasEyesOn`) suppressed or pinned. ⚠️ The five numbers are ours; the drill
gives the question and the order of the steps, not a threshold.

`telAzekaAssault`, 40 battles from seed 1000, the competent attacker's
options (`--recon 2 --watch 1 --look 4 --wait-for-contact --aim 40
--scout-from vantage --wait-in dead-ground --smoke 4 --prep-fires`), plus
`--gate --gate-contact 250`:

| Attacker | Wins | Out of time | Turns (median) | Attacker down |
|---|---|---|---|---|
| **No gate** | **13%** | 3% | 33 | 14% |
| Gate, criterion made trivial (`--gate-held 0.9 --gate-enemy 0.1`) | 8% | 8% | 33 | 15% |
| Gate, strict, patience 4 (`--gate-giveup 4`) | 10% | 8% | 33 | 14% |
| Gate, strict, patience 8 | 8% | 8% | 33 | 15% |
| Gate, strict, patience never (`--gate-giveup 999`) | **5%** | 8% | 33 | 15% |

**The gate costs win rate monotonically: the longer it holds, the worse the
attack does.** And the trivial criterion still loses five points, which is
the telling row — that version barely waits at all, so what it measures is
the cost of *having* a hold-short line rather than the cost of waiting at
it.

**This is a rules finding, not a drill one**, which is what the layer table
in doctrine-handoff.md says to do with it: if a doctrinal drill does not
give real outcomes, the rules are what is wrong, and that is the author's
decision on the numbers. Every real army fights the firefight before
assaulting; our rules presently reward walking straight in.

The likeliest cause, and the next thing to measure: **`HOLD_SHORT_M` is 200
m and ours.** A company that stops there parks in the defender's best band
— `openFireRange` is 200 m in the western drill — whereas doctrine's
assault position is "the last covered position before the objective",
chosen off the ground, not a fixed radius. The hold may be costing what the
ground should be paying for. Testing that means picking the hold-short
position by cover (`deadGround.ts` already finds it) instead of by
distance.

Two dead ends recorded so they are not re-walked:

- **The gate cannot sit on the company's release.** Written there first, it
  asked "have we won the firefight" while the company was still in its
  holding area with nothing in contact, so it never opened and merely timed
  out: 0–3% wins, and **30–57% of battles out of time** against 2%. The
  drill puts it at step 13, after contact, on the assault — not at the
  start of the advance.
- **It cannot reuse the fire plan's hold-short.** The harness lifts that
  one as soon as the mortars are spent (scenarioBattle.ts), which silently
  opened the gate too: every threshold from strict to trivial then measured
  the same 8%, the giveaway that nothing was binding. The two holds are
  held for different reasons and are now separate fields.

## What the browser's attacking computer is given, 2026-10-07

Rules decision 88. Not a balance round — no rule moved, and the standard
measurement is unchanged. What is recorded here is the measurement that
chose the options the browser hands its attacker (`BROWSER_ATTACK_PLAN` /
`BROWSER_ATTACK_FIRE` in `app/computerSide.ts`), so the choice can be
re-derived rather than taken on trust.

60 battles a scenario from seed 1000, plain script:

| Attacker's options | telAzekaAssault | telAzekaAssault2 |
|---|---|---|
| The harness's bare defaults | **0%** | **0%** |
| Waiting for contact, no scouts | **0%** (17% of its men down, median 9 turns) | — |
| Two scouts on vantage points, guns held for a mark sure to 40 m, smoke, prep fires | **10%** | **15%** |

```bash
npm run scenario-sim -- --n 60                      # the bare defaults
npm run scenario-sim -- --scenario telAzekaAssault --n 40 --wait-for-contact --aim 40
npm run scenario-sim -- --n 60 --recon 2 --watch 1 --look 4 --wait-for-contact   --aim 40 --scout-from vantage --wait-in dead-ground --smoke 4 --prep-fires
```

- **The bare defaults are not an opponent.** They fire on the plan's
  registered points from turn 1 with nobody looking, and the company walks
  into its own danger-close rounds (decision 63, S4). Driven in the browser
  on `telAzekaAssault`, the attack broke on **turn 16** against a player who
  gave no order at all — RED never fired a shot.
- **Waiting for contact alone is worse, not better.** With no scouts the
  company walks blind onto the position: still 0%, but 17% of its men down
  against 5%, and the median battle 9 turns instead of 15. The scouts are
  what make the fire policy worth having; the two go together.
- **Driven in the browser** with the chosen options: the computer took the
  position on **turn 29** against a passive defender, laying three smoke
  screens on the way in. A battle saved mid-attack at turn 10 and reloaded
  released its company on turn 14 and ended on the same turn 29.
- ⚠️ Ours. The author has not seen these options; they are the harness's
  own competent attacker carried over, not a tuned opponent. The obvious
  next question is whether the browser should offer a difficulty at all,
  and what a weaker setting would take away.

## How the engine scales, 2026-09-23

The same scripted mirror as the harness, grown by the company, timed per turn
over 18 turns — through the approach and into the fight — in the dev
container.

| Forces | Units | Men | Flat, ms/turn | Tel Azeka, ms/turn | Where it goes |
|---|---|---|---|---|---|
| 1 company a side | 34 | 238 | 6 | 4 | morale step 3–5 |
| 3 companies a side | 98 | 690 | 14 | 14 | morale step 12 |
| 9 companies a side | 290 | 2046 | 81 | 102 | morale step 69–85 |
| 1 company, **a token a man** | 208 | 238 | — | 26 | morale 15, move 8 |
| 3 companies, **a token a man** | 620 | 690 | — | 206 | morale 120, move 56 |

- **Squads as tokens, with every man inside rolled on his own** — which is
  what the engine already does — **stays under a tenth of a second a turn at
  2,000 men**.
- **A token per man costs about 15 times as much for the same men, and grows
  with the square of the tokens.** Tripling the men multiplied the time by 8.
- **The morale step is most of every row.** `leaderBonus` walks every unit
  for every man, several times a step. Indexing the leaders by side once per
  step would take most of it away. Not done, since nothing is slow yet.

## Why a base of fire loses to massing, 2026-10-21

The Claude commander lost by keeping a base of fire and flanking, the
plans that measure worst at 3:1. Investigated with the rule commander
(`jev-sim --rule`, free), Tel Azeka 3:1, 100 battles from seed 1000,
instrumented each turn (a scratch probe, not kept):

| Plan | Attacker wins | BLUE-1's fire (force-turns a battle) | Company's fire | Defence pinned as the assault reaches 100 m |
|---|---|---|---|---|
| Mass assault (A) | 63% | 304 | 607 | 54% |
| Base of fire | 57% | **48** | 465 | 37% |
| Flank | 52% | 270 | 559 | 33% |
| Base of fire + flank | 43% | **42** | 417 | 22% |

**The base of fire hardly fires.** A platoon on "support" in the plain
drill (`PLAIN_SCRIPT`, which the reference plans and the AI commanders
play by) stays where it waited whenever the enemy is in reach, seeing him
or not (`drill.ts`, `job === "support"`), and it waited in dead ground,
which by definition cannot see the objective. So the company that keeps a
base of fire puts less fire on the enemy, not more, and its assault meets
a less-pinned defence. The doctrinal drill already moves a blind base of
fire to a position with a field of fire (`baseOfFirePosition`, ATP 3-21.8
(2024), para 3-102; the fifty-somethingth round's +5) and gives machine
guns their 800 m (decision 90); the plain drill has neither.

The same four plans with the plain drill given those two parts:

| Plan | Plain drill | **+ firing positions, MG reach** |
|---|---|---|
| Mass assault (A) | 63% | 68% |
| Base of fire | 57% | **80%** |
| Flank | 52% | 69% |
| Base of fire + flank | 43% | **80%** |

- **The order flips to doctrine's**: with a base of fire that can see,
  keeping one beats massing by 12 points, and the attacker loses fewer
  men (6.9 down against 10.4 a battle). BLUE-1's fire as the base of fire
  goes from 48 to 403 force-turns a battle.
- So the engine does not underrate a base of fire; the plain drill blinds
  it. The Claude commander's plan was right.
- **Every reference table would move**, upward: each of these is past
  decision 68's 3:1 band (40–55%) already, and the band is judged on the
  eight plans' median. Put to the author.

**Ruled and built** (decision 112): the plain drill has both parts. The
reference plans re-measured (`jev-sim --rule <variant> --seed 1000 --n
100`, A at 3:1 200), before → now:

| Plan | 3:1 | 2:1 |
|---|---|---|
| A calibrated | 67% → **73%** | 33% → **44%** |
| A + flank | 52% → **69%** | 26% → **32%** |
| B deliberate | 29% → **73%** | 13% → **40%** |
| E fire-heavy | 62% → **71%** | 29% → **41%** |
| D flank | 27% → **69%** | 20% → **44%** |
| A + move up | 48% → **55%** | 14% → **16%** |
| B + move up | 27% → **68%** | 11% → **18%** |
| C fire and movement | 44% → **55%** | 19% → **24%** |
| **Median** | 46% → **69%** | 19.5% → **36%** |
| Band (decision 68) | 40–55% | 20–35% |

- The doctrinal plans go from worst to best (B 29% → 73%, D 27% → 69%);
  moving up early is now the costly choice.
- Both medians are over their bands: 3:1 by 14 points, 2:1 by one.
- `scenario-sim`, 100 battles (the house 200): `telAzekaCompany` 30% →
  35%, `yokneamUrban` 58% → 53%, `yokneamRaid` 5% → 6%, `yokneamHouse`
  88% (no change).

## A Claude commander, the first paid pilot, 2026-10-21

`npm run jev-sim -- --claude claude-opus-5-5 --order --plan --memory
--scenario telAzekaAssault --seed 1000 --n 10 --parallel 5`: Claude Opus 5.5
($4 / $20 per million tokens in / out, cache reads $0.20) commanding the
attacking company on Tel Azeka 3:1, given the battalion's order, writing its
own plan first and carrying the battle's decisions so far.

- **It won 2 of 10** (20%); one draw; two held out of time at turn 45. The
  rule commander on the same reference plan wins 67% (decision 110's
  table). Ten battles is ±25 points, so this is a first look, not a
  measurement.
- **453 questions**, 45 a battle, 4.7 s a call; mean confidence 0.71. Most
  were fire calls (263), then the go/hold questions (92) and its plan (52).
- **Tokens:** 1,902,186 in uncached, 768,902 in from cache, 90,328 out.
  **Cost about $9.60, about $0.96 a battle** ($7.61 uncached input, $0.15
  cache reads, $1.81 output; cache writes, if billed within the uncached
  count at 1.25×, would add up to $1.90).
- **Uncached input is 71% of the input and 80% of the cost**: the memory
  grows each call after the cached prefix. Putting the battle's decisions in
  appended messages instead of the prompt would let them cache, worth most
  of that $7.61.
- **Why it lost** (the logs, against the rule commander on the same ten
  seeds, which won 7): on every seed Claude chose the same textbook plan —
  **flank east** (rule: straight), **one platoon as a base of fire** and
  two assaulting (rule: all three assault), **move up** at turn 5 (rule:
  wait in dead ground), two scouts (rule: three). Those are the reference
  variants that measure worst at 3:1: A + flank 52%, A + move up 48%, base
  of fire + flank (D) 27%, against the mass assault's 67%. Its losses were
  light (3–17 of 104 men); the attack broke or stalled first, and two ran
  out of time. It held fire on about a third of its fire questions.
- So it lost by playing doctrine's fire-and-movement plan in an engine
  that rewards massing all three platoons on the assault. Whether the
  engine underrates a base of fire is a question for the author, not the
  commander's fault.
- **Why it is expensive**: each call is a fresh one-message request; the
  system prompt and the plan are cached, but the memory (every decision so
  far, with its reason) is written into the user message, so it is never
  cached and grows each call.
- **The battle as one cached conversation** (`--conversation`, the same
  two seeds, Claude Opus 5.5, order and plan): caching works — about 4
  uncached input tokens a call, everything earlier read from the cache —
  but it **saves nothing**:

  | Seed | Memory mode (pilot) | Conversation |
  |---|---|---|
  | 1000 | won, 50 calls, **$1.12** | won, 53 calls, **$1.02** (2.10M read, 88k written, 7.6k out) |
  | 1001 | lost, 37 calls, **$0.63** | won, 46 calls, **$0.81** (1.57M read, 74k written, 6.2k out) |
  | Pair | $1.75 | $1.83 |

  The conversation carries every earlier picture in full, about 1.6k
  tokens a turn, so by the end each call reads 70–85k tokens; cheap at the
  cache rate, but there are three times as many of them as the memory
  lines, and each new turn is written at 1.25×. About $0.02 a call either
  way. The cost lies in the size of the picture, not in the caching.
- It won both (the pilot one): it still flanked east and moved up early,
  but on seed 1000 sent all three platoons in. Two battles cannot tell
  that from chance.
- **Picture updates** (`--updates`): in the conversation, the whole
  picture only the first time and when more than half its lines changed
  (`FULL_PICTURE_CHANGED`, ⚠️ ours), otherwise only the lines that changed
  under their headings and what is no longer listed — or "as in your last
  message" for a second question in the same turn. On the rule
  commander's questions the pictures sent fall to 29% of the full text.
  The same two seeds, paid:

  | Seeds 1000 + 1001 | Pilot (memory) | Conversation | **Conversation + updates** |
  |---|---|---|---|
  | Cost for the pair | $1.75 | $1.83 | **$1.02** |
  | A battle | $0.88 | $0.92 | **$0.51** |
  | Won | 1 of 2 | 2 of 2 | 1 of 2 |

  1.72M tokens read from cache ($0.34), 82k written ($0.41), 12.6k out
  ($0.25), 2.5k uncached in. About 42% under the pilot. Its plan stayed
  the same (flank east, move up early); on seed 1000 it kept a base of
  fire and lost, on 1001 sent all three platoons and won.

## The force-quality matrix re-run, 2026-10-21 (decisions 83, 84, 87)

The fifty-eighth round's matrix again, on today's rules: Tel Azeka 3:1, the
same standard-measurement command with `--quality SIDE=type/experience`,
200 battles from seed 1000 and 200 from seed 2000, pooled (one standard
error about 2.5 points). Attacker's wins, then (2026-10-04) → now.

**The attacker's quality** (the defender regular, experienced):

| | Inexperienced | Experienced | Very experienced |
|---|---|---|---|
| **Irregular** | 32% → **4.5%** | 36% → **21.5%** | 41% → **34.5%** |
| **Regular** | 33% → **30%** | 40% → **58.5%** | 45% → **70.5%** |
| **Elite** | 38.5% → **79%** | 48.5% → **87.5%** | 53% → **96.5%** |

**The defender's quality** (the attacker regular, experienced):

| | Inexperienced | Experienced | Very experienced |
|---|---|---|---|
| **Irregular** | 65.5% → **97%** | 51.5% → **80%** | 34.5% → **60%** |
| **Regular** | 54% → **85%** | 40% → **58.5%** | 28% → **31%** |
| **Elite** | 26.5% → **21%** | 20% → **8.5%** | 14.5% → **0.5%** |

Every row and column is still ordered. The baseline is 58.5% (from 40%).

**What widened it** — the corners with each later rule switched off
(`--quality-off gap|grenades|breakpoint`, a measurement switch), 400 a cell:

| Corner | All on | Gap off (84) | Grenades off (87) | Breakpoint off (87) | All three off |
|---|---|---|---|---|---|
| Attacker elite, very experienced | 96.5% | 86.5% | 96% | 91.5% | 74% |
| Attacker irregular, inexperienced | 4.5% | 16.5% | 5% | 11.5% | 36% |
| Defender elite, very experienced | 0.5% | 10.5% | 0.5% | 4% | 25% |
| Defender irregular, inexperienced | 97% | 90.5% | 97% | 93.5% | 84.5% |

- The quality gap (decision 84) is the largest single lever, 6–12 points
  a corner; the breakpoint by force type next, 4–7; rifle grenades nothing
  measurable. Together they compound — hit harder, and give up sooner —
  to about 20 points a corner beyond either.
- With all three off the spread is October's around the new baseline
  (attacker −22.5 to +15.5 points, then −8 to +13; defender −33.5 to +26,
  then −25.5 to +25.5): the morale dials did not widen it.

**The breakpoint shift halved** (decision 111: irregular −5, elite +10),
the whole matrix again, 400 a cell, after (before):

| Attacker's quality | Inexperienced | Experienced | Very experienced |
|---|---|---|---|
| **Irregular** | 7% (4.5) | 30.5% (21.5) | 46% (34.5) |
| **Regular** | 30% | 58.5% | 70.5% |
| **Elite** | 71.5% (79) | 84% (87.5) | 95.5% (96.5) |

| Defender's quality | Inexperienced | Experienced | Very experienced |
|---|---|---|---|
| **Irregular** | 95.5% (97) | 76.5% (80) | 50% (60) |
| **Regular** | 85% | 58.5% | 31% |
| **Elite** | 31% (21) | 13% (8.5) | 1% (0.5) |

- The middle cells come 5–10 points toward the centre; the corners stay
  near-certain (7–95.5% and 1–95.5%). There the quality gap and the
  morale dials carry it, not the breakpoint.

## Where breaking contact might pay, 2026-10-21 (decision 109)

**The options on Tel Azeka 3:1**, 100 battles from seed 1000. Defender's
mean score, and the same battles read as a delay to turn 20
(`--delay-until 20`: held if the defender won, or the battle went past
turn 20 without a draw). First measured with smoke first as a switch, then
again with it as the drill's rule:

| Breaking contact | Attacker wins | Defender score | As a delay to turn 20 |
|---|---|---|---|
| Never (hold) | 21% | **128.5** | 128.5 (held 75 of 100) |
| At a quarter's losses, bounding at once (before 109) | 49% | 92.4 | — |
| At a quarter's losses, smoke first | 37% | 107.1 | 107.1 (58) |
| An enemy 50 m in front (going early), bounding at once | 24% | 126.0 | — |
| Going early, smoke first | 21% | 128.4 | 128.4 (75) |

**A delay where holding loses**, `telAzekaDelay` (one squad on the tel, one
platoon against it; the delay's turn 15 is the attack's deadline and the
score's clock), 100 battles, smoke first:

| Breaking contact | Attacker wins | Median turns | Defender down | Defender score |
|---|---|---|---|---|
| Never (hold) | 95% | 8 | 52% | **38.5** |
| At a quarter's losses | 98% | 8 | 51% | 37.5 |
| An enemy 50 m in front | 97% | 8 | 52% | 37.1 |
| An enemy 150 m in front | 100% | 8 | 55% | 34.9 |

- **Smoke first is worth 15 points on a loss trigger** (92.4 → 107.1) and
  nothing on going early: adopted as the drill's rule.
- **Going early costs nothing** on Tel Azeka (128.4 against 128.5), and
  gains nothing either.
- **On the delay nothing pays**: the squad is overrun by turn 8 whether it
  holds or goes, and the teams caught in the open lose as many men as
  staying would. Doctrine says as much: units stay and fight "because of
  the risk when units try to displace from prepared positions while still
  under enemy pressure" (ATP 3-06.11 (2024), para 4-137).
- ⚠️ Ours, the harness's: the disengagement line is 400 m wide, centred
  in front of each squad, across its way to the attack's start line;
  `telAzekaDelay`'s turn 15.
- Not measured: covered routes (bounds through dead ground), which needs
  route-finding built first.
- **Ruled a deliberate cost, not a trap** (the author, 2026-10-21):
  breaking contact under pressure costs, as doctrine warns. The criteria
  stay as built; covered routes are not pursued for now.

## The score, and breaking contact by it, 2026-10-21 (decision 108)

Mean score a battle (mission 100, men up to 40, time up to 30), 100 battles
from seed 1000, `--defender-disengage loss=0.25,back=150` against none:

| Scenario | Attacker wins | Attacker score | Defender score |
|---|---|---|---|
| `telAzekaAssault`, holding | 21% | 60.4 | **128.5** |
| `telAzekaAssault`, breaking contact | 49% | 94.9 | 92.4 |
| `telAzekaAssault2`, holding | 12% | 48.0 | **145.4** |
| `telAzekaAssault2`, breaking contact | 20% | 58.1 | 134.1 |

- **Breaking contact still does not pay the defender.** The squads that go
  do not keep their men — the defender's losses are 28% holding and 31%
  breaking contact, the teams caught on the move — and the mission is lost
  more often. The men part barely moves; the mission part dominates.
- So by this score the criteria never beat holding on Tel Azeka. Put to
  the author, who ruled it a deliberate cost (decision 109).

## Disengagement criteria, 2026-10-21 (decision 107)

`scenario-sim` with `--defender-disengage loss=<share>,back=150`: every
defending squad but the reserves breaks contact by Break Contact when its
losses reach the share, to a position 150 m straight back from the attack's
start line. 100 battles from seed 1000 (the house 200):

| Scenario | No criteria | Losses at half | **Losses at a quarter** | Squads breaking contact (quarter) |
|---|---|---|---|---|
| `telAzekaAssault` (3:1) | 21% | 21% | **49%** | 137 |
| `telAzekaAssault2` (2:1) | 12% | 12% | **20%** | 120 |
| `yokneamRaid` | 11% | 11% | 9% | 3 |
| `yokneamHouse` | 88% | 88% | 88% | 8 |

- **At half it never fires**: the same battles to the last digit. The
  defending side breaks (half its men down or broken, decision 44) before
  any one squad has lost half.
- **At a quarter, breaking contact only helps the attacker**: it gives up
  the ground, and the game scores the battle by the break and the
  objective, not by the combat power a squad kept. The defender's losses
  hardly move (28% → 30%). **A dominated option as the game stands**: no
  setting of it is better for the defender here. Put to the author.
- In the house it barely fires: once a fight inside begins it may not
  (decision 107), and that is turn 1.
- Re-measured after the review's fixes (no charging while breaking, a smoke
  budget): 49% and 20%, the same story.
- **Our figures** (⚠️, decision 107): a bound at most **100 m**
  (`BREAK_CONTACT_BOUND_M`, "should not exceed small arms range"); a squad
  of fewer than **4** fit men goes back whole; **2** rifle-grenade screens
  a break (`BREAK_CONTACT_SCREENS`), each laid as a bound ends, so it covers
  the changeover and the next bound.

## The house held from inside, with and without a reserve, 2026-10-21 (decision 106)

The drill's defender in a house fights from it; leaving it is the
commander's decision. Built in three steps the same evening, as the author
ruled; the first and the second measured, the third is the first's code. `scenario-sim --n 200`, seed 1000 (±7 points at 95%):

| Scenario | Before 106 | Never out | **At the walls only** | Median turns | Attacker down | Defender down | Reserve committed / inside |
|---|---|---|---|---|---|---|---|
| `yokneamHouse` | 83% | 88% | **87%** | 19 | 17% | 38% | — |
| `yokneamHouseReserve` | 43% | 38% | **39%** | 8 | 44% | 54% | 91% / 82 of 200 (mean turn 3.4) |

- **Final form (the author's third step): never out by the drill**, the
  commander's to order: the code of the "never out" column, so its numbers
  stand: **88%** and **38%**.
- **The at-the-walls form changed nothing here**, within noise: in both scenarios
  the platoon starts at the house's walls, so every enemy the defender
  could assault is about to come in. It matters where an enemy stands
  farther off.

- **No more turn-1 brawl at the door**: the attacker's losses in the house
  fall 21% → 17%, and it carries the house a little more often.
- **The reserve is worth fifty points.** It is committed in nine battles in
  ten and gets into the fight inside in two in five, by turn 3 or 4. It costs the
  attacker more than twice the men (44% against 17%) and its own side more
  too (54%). Draws, 10%, are battles where both sides break. Separated
  2026-11-19 (*The reserve's worth, separated*): nearly all of it is the
  reserve being there; the counterattack inside changes how, not who.
- ⚠️ The reserve's spot (88 m south of the door, in full cover) is ours.

## The reserve held back, and the brief without it, 2026-10-21 (decision 105)

A reserve holds fire until committed; the attacker's brief (the harness's
tasking and the browser's computer attacker) leaves reserves out. Every
scenario with a reserve moves. (2026-11-19: not `telAzekaAssault` — its plain
script's drop was seed noise; *Tel Azeka and the brief, closed*.)

**The reference plans** (`jev-sim --rule <variant> --seed 1000 --n 100`,
A at 3:1 `--n 200`), the same command as *The stale tables on the new
baseline*:

| Plan | 3:1 | 2:1 |
|---|---|---|
| A calibrated | 67% | 33% |
| A + flank | 52% | 26% |
| B deliberate | 29% | 13% |
| E fire-heavy | 62% | 29% |
| D flank | 27% | 20% |
| A + move up | 48% | 14% |
| B + move up | 27% | 11% |
| C hasty | 44% | 19% |
| **Median** | **46%** | **19.5%** |
| Target (decision 68) | 40–55% | 20–35% |

The medians hardly move: the 3:1 is in its band, and the 2:1 is 19.5%
against 18.5% (*Waiting on the author*), still just under. Why they move
so much less than the plain script's Tel Azeka (below) was not looked
into; closed 2026-11-19 (*Tel Azeka and the brief, closed*): the plain
script's drop was seed noise (30% → 39% on seeds from 2000), and today
neither it nor plan A at 3:1 moves with the brief.

**`scenario-sim`**, 100 battles from seed 1000 unless marked:

| Scenario | Before (`2ab4d75`) | After |
|---|---|---|
| `telAzekaAssault`, the plain script | 36% | **21%** (hold fire alone: 33%; seed noise, 2026-11-19: 30% → 39% from seed 2000) |
| `yokneamRaid` | 10% | **5%** (counterattacked 6% → 36%) |
| `yokneamUrban` | — | 58% |
| `telAzekaCompany` | — | 30% |
| `yokneamHouse` (200) | 83% | 83% (no reserve) |
| `yokneamHouseReserve` (200) | — | **43%**, median 3 turns |

- (Corrected 2026-11-19, *Tel Azeka and the brief, closed*: the drop does
  not replicate on another seed window — noise, not the brief.) **The drop
  in the plain script's Tel Azeka is the brief**, not the
  reserve's held fire (33% with that alone). Its tasking was aimed at the
  mean of the defence with its reserve 100–112 m back; on the position
  held it plans differently. The reference plans' medians are not moved.
- **`yokneamHouseReserve`**: the reserve 88 m south of the door, in full
  cover. Committed in 72% of battles, inside the house in 31 of 200 (mean
  turn 7). Most battles are still decided in turn 1: the house's squad
  assaults the platoon in the open at the door (a squad down five men),
  and the attacker breaks before the fight inside gets going.
- Do not re-derive: the reserve 30 m from the house (two places tried)
  decided the battle in turn 1 by its own assault; 88 m back without the
  brief fix, the platoon marched to the mean of house and reserve and
  waited out the clock (53% out of time).

## Morale inside and the counterattack, 2026-10-21 (decisions 103, 104)

`scenario-sim`, 200 battles from seed 1000 (±7 points at 95%); the raid
100 (±9). Before is `e4f1d29`; after 103 is `376cf87`; after 104 is
`1d881e9`.

| Scenario | Before | After 103 | After 104 | Turns (median), before → after |
|---|---|---|---|---|
| `yokneamHouse`, defaults | 58% | 82% | **83%** | 9 → 16 |
| `yokneamHouse`, no grenades | 49% | 71% | **72%** | — → 20 |
| `yokneamRaid` | 16% | 13% | **10%** | 30 → 30 (76% out of time) |

- **The house now goes to the attacker four times in five.** Before, the
  platoon broke at 30% down a few minutes into the fight inside and lost;
  now the break waits, and the hour of clearing is fought out. The
  attacker's losses are unchanged (21%); the defender's go 39% → 44%,
  prisoners included. A defended house against three to one at the
  point of assault: doctrine says the attack should carry it (decision 68).
- **Grenades are still the only lever that counts** (eleven points);
  roof, upper storey, back from the windows, holding and expecting from
  above all read 81–84% after 103 — within noise of the defaults. Morale
  inside did not make the defender's levers matter; the clearing is now
  fought out, and the plan's levers still trade time for men.
- **Retaking rooms barely moves the house** (82% → 83%): with one squad
  inside, a defender rarely has a free room beside him that the attacker
  has left. It shows in the fight inside alone (`counterattack.test.ts`).
- **The raid falls back towards the out-of-time draw**: a fight there
  ends with its defenders gone or given up, and the attacker searching an
  empty house for twenty minutes. Before the battle waited only for a
  contested house (defenders still in it), it waited for that too and the
  raid read 2%; with the fix, 13% and then 10%, at the edge of the noise.
- **A reserve's counterattack is not measured yet.** `yokneamHouse` with
  a second RED squad as the platoon's reserve was tried in two places: 30 m
  south-west behind the next house, and directly behind the defended house.
  In both the battle was decided before any counterattack. In turn 1 the
  house's squad and the reserve assault the platoon in the open at the
  door, and the platoon works round the house onto the reserve. Attacker
  27–29% then 0% (40 battles), median 1–2 turns. The mechanics are tested;
  the scenario's reserve placement is put to the author.
- Do not re-derive: the reserve first committed only when its squad left
  the house, because the two sides fighting inside learnt of each other
  only as the fight began, and then steered by marks that location error
  drew about 15 m from it, short of the door. Both fixed in 104: contact
  refreshed each minute, and the reserve goes for the door.

## The house at the edge: the levers where fights inside are common, 2026-10-20

`yokneamHouse` (the author's layout, 2026-10-20): a RED squad in the
town's westernmost house, a BLUE platoon of three squads, no indirect fire.

**How it was got to work** (do not re-derive):
- **The platoon 300 m out in the open:** 5 fights inside in 100 battles.
  With the squad at the house's middle, neither side saw the other for
  30 turns (6 m to every wall, the limit of seeing out through one's own
  house); moved 3 m inside the west wall, the squad's fire or the
  platoon's rifle grenades (73% of men out by explosives) decided it
  before anyone reached the door.
- **The platoon already against the house** (the author's ruling), 19-23 m
  east in the cover of the next houses: 64 fights in 100.
- **No fight inside ends.** A side breaks a few minutes into it (median
  battle 9 turns); clearing a defended house takes about an hour
  (decision 96). So the levers act through the men they cost in the first
  minutes, not through clearing.

200 battles from seed 1000 (±7 points at 95%), and the fights inside the
same battles (`scenario-sim --attack-plan / --defence-plan`):

| Plan | Attacker wins | Fights inside | Attackers out a fight | Defenders out a fight |
|---|---|---|---|---|
| Defaults | 58% | 132 | 2.27 | 2.67 |
| Attack from the roof | 61% | 137 | 2.18 | 2.58 |
| **Attack without grenades** | **49%** | 122 | **2.78** | **2.17** |
| Defence holds the upper storey | 57% | 136 | 2.54 | 2.77 |
| Defence back from the windows | 55% | 129 | 2.31 | 2.82 |
| Defence holds to the last | 61% | 132 | 2.27 | 2.79 |
| Defence expects the attack from above | 60% | 134 | 2.20 | 2.84 |

- **Grenades are the lever that counts**: without them the attacker loses
  a fifth more men and the defender a fifth fewer, and wins nine points
  less. Doctrine's "FRAG OUT" earns its place.
- Every other lever is within noise on the win and within a quarter of a
  man a fight. From the roof costs the climb but loses nothing here: the
  fight is decided before the time matters.
- ⚠️ Ours: the positions, the 90-turn limit, the force quality, the squad
  facing west (the platoon comes from the town, as the raid's does).
- **A side's break reaches inside** (decision 102, ruled the same evening):
  the same 200 battles come out 58%, the raid 16% — the battle was already
  judged at the break; what changes is the ending. A broken defender's men
  inside now surrender (the house's defender down 39% → 40%) and the house
  is the attacker's, instead of fighting on for a side that had lost.

## What each lever of a plan inside is worth, 2026-10-20 (decision 101)

The plan's levers, one at a time against the defaults. **The fight inside
alone**, `interior-sim` (249 houses, 8 attackers against 3 defenders,
falling back, seed 1000), with `--team-size`, `--hold-storeys`, `--hold`,
`--expect-above`. Median minutes of those cleared / attackers out a fight:

| Lever | Door, no grenades | Door, grenades | Roof, no grenades | Roof, grenades |
|---|---|---|---|---|
| Defaults (teams of 4, every storey, falling back) | 57.2 / 3.67 | 51.9 / 3.06 | 63.4 / 3.42 | 56.5 / 2.86 |
| **Teams of 2** | 42.9 / 3.90 | **38.8 / 3.08** | 49.6 / 3.78 | **44.2 / 2.47** |
| Defender holds the upper storey only | 50.3 / 3.33 | 49.8 / 3.41 | 61.6 / 3.18 | 58.4 / 2.68 |
| Defender holds the ground floor only | 56.3 / 4.02 | 48.6 / 2.81 | 51.2 / 3.22 | 49.9 / 2.96 |
| Defender holds to the last | 54.4 / 3.16 | 48.2 / 2.89 | 64.1 / 3.16 | 57.3 / 2.82 |
| Defender expects the attack from above | 53.2 / 3.45 | 50.7 / 2.90 | 63.5 / 3.39 | 57.0 / 2.90 |

Cleared 87–98% in every cell.

**The raid**, `scenario-sim --n 100 --scenario yokneamRaid` with
`--attack-plan` / `--defence-plan` (the defaults: 16%):

| Plan | Attacker wins |
|---|---|
| Attack from the roof | 12% |
| Attack without grenades | 15% |
| Attack in teams of 2 | **7%** |
| Defence holds the upper storey | 18% |
| Defence back from the windows | 13% |
| Defence holds to the last | 14% |
| Defence expects the attack from above | 16% |

- **Teams of 2 are a dominated option inside** — about a quarter quicker
  for the same or fewer men out — because the resolver runs more teams at
  once and charges a pair nothing for the corners it cannot dominate
  (ATP 3-06.11 (2024), paras C-66, C-67: four points, four men). Put to
  the author. In the raid the same lever reads 7%, nine points under the
  defaults: at the edge of the noise, and not the same story. **Ruled:
  dropped** — teams are doctrine's four, and no plan sets their size.
  The computer keeps the defaults (the author, the same day).
- Every other lever moves the raid within noise: it has few fights inside.
  Inside, the defender's levers trade losses for time rather than winning
  either; holding to the last costs the attacker fewer men (it does not
  fall back firing, as measured on 2026-10-16).
- From the roof stays slower by the door than in, as decision 96 measured;
  it saves men only with grenades.

## Through the windows, 2026-10-20 (decision 98)

The second slice of the coupling: a defender at a window facing the
assault fires out and is seen through it; fire into a fight finds only such
men and attackers still in the street; a window or roof critical bursts in
one room. 100 battles from seed 1000, `scenario-sim --n 100`:

| Scenario | Before (`401ae1e`) | After | |
|---|---|---|---|
| `yokneamRaid` | 13% | **14%** | out of time 79% |
| `yokneamUrban` | 58% | **59%** | explosives 83% |

**Within noise (±9), and that is what the mechanism predicts on this
ground.** Counted on 10 raid battles before the drill fix: 1,031 attempts
to fire into a fight, **1** with a sight line; the old force-to-force line
was blocked in every case looked at too. The raid's houses stand close
enough that hardly anything outside sees a building with a fight going on.
`yokneamUrban` started no fight inside in 10 battles. The window rule will
show on ground with open approaches to a defended house.

- **The drill could not fire out at all** until it stopped picking the
  enemy it fights room by room (the nearest, always refused). It now aims
  by `Game.canEngage`, the engine's own test.
- Criticals through a window, checked on one battle in Node: 34 in 92
  hits, against the table's 35%, every one into the window man's room.
- **Spotting through the windows** (ruled the same evening): the raid
  16% at 100 battles, within noise of 14%. **Morale's seeing** through
  them too: still 16%.
- **The next squad** (decision 100): a squad is spent once half the men it
  took in are out (`SPENT_SHARE`, ⚠️ the author's choice, doctrine names no
  number). The raid 18% at 100 battles, 16% after review's fixes (within
  noise of 15%); 6 joins in 12 fights over 20.
  "Cover near the door" is mostly the enemy house's own wall: a building
  gives full cover within 3 m.
- **Joining a fight** (decision 99): the raid 15%, urban 59% at 100
  battles, unchanged — the drill never joins one (12 fights in 20 raids,
  no joins), because it picks only targets it can fire at.
- ⚠️ Ours, listed on decision 98: the assault's position as "the enemy" a
  window faces; the clearing attackers man no windows.

## The fight inside, in the game, 2026-10-20

Rules decision 96's coupling, first slice (`GameOptions.closedTerrain`). A
force at the walls of a building the enemy holds, or assaulting a force in
one, fights it out room by room as the turn closes. `scenario-sim`, seed
1000, before (`50711d4`) and after:

| Scenario | Attacker wins before → after | Out of time | Attacker / defender down |
|---|---|---|---|
| `yokneamRaid` (`--n 100 --scenario yokneamRaid`) | **3% → 13%** (22% while reaching the walls went in too) | 93% → 76% | 8% / 9% → 7% / 5% |
| `yokneamUrban` (standard flags, `--n 100`) | 60% → 58% | 25% → 27% | 8% / 36% → 8% / 36% |
| Tel Azeka, both (standard flags, `--n 60`) | 50% / 35% → identical | — | identical |

- **The raid's stalemate is broken where the raid assaults.** Its forces
  stood inside houses, unable to see out or be seen. Since the author's
  ruling the same day, only an assault order goes in; a force that merely
  reaches the walls fights from outside. 13% of raids take the block now,
  against 3% before and 22% while the walls also went in. Defenders down falls (9% → 5%) because a fight inside
  ends with the house taken rather than with the militia shot from the
  windows, and many militia withdraw out of the door.
- **`yokneamUrban` does not move.** Its defenders hold the edge houses and
  are worn down from outside by tanks and mortars (93% of losses to HE)
  before anyone reaches a wall.
- Its defaults, unless otherwise planned (✅ the author, 2026-10-20): the
  front door and a grenade a room, teams of four, one defender a room
  (`defaultDefence`).

## Top-down, built and measured, 2026-10-16

The author approved all seven mechanisms of urban-design.md's *Top-down:
what it gains and what it costs*. The figures are all ours (⚠️,
`CLOSE_QUARTERS`):

| Mechanism | Figure |
|---|---|
| 1. The defender watches only the way in he expects (from below by default); an enemy at another way into his room catches him unready | decision 85's ×1.5 to be hit, ×0.4 to his fire, for 2 s, once a man |
| 2. A defender falls back from a room whose neighbour is taken: to the room farthest from those taken, else down and out (attack from above) or up and cornered (from below); he leaves his post's preparation behind | the default; the plan may say "hold" |
| 3. Stairs by direction; a grenade thrown up | 6 s up, 3 s down (4 s before); its thrower hit ×2 |
| 4. Getting onto the roof | 3 minutes |
| 5. One team at a time through the hatch | the next 2 minutes after the one before, and not while the stair room is being taken |
| 6. A man put out above floors not yet cleared | his team halted ×1.5 |
| 7. Coming down the stairs is heard | every storey at and below turns to watch the stairs |

Every demo house, 8 attackers in two teams, median minutes of those
cleared, attackers out per fight:

| Defenders | Way in | Grenades | Cleared | Minutes | Attackers out | Defenders withdrew |
|---|---|---|---|---|---|---|
| none | door / top | no | 100% / 100% | 20.4 / 23.2 | 0 / 0 | — |
| 1 | door / top | no | 99% / 99% | 32.2 / 35.8 | 1.06 / 1.00 | 0 / 0.02 |
| 3 prepared, fall back, expect below | door | no | 85% | 54.4 | 3.72 | 0 |
| | top | no | 88% | 63.7 | 3.86 | 0.10 |
| | door | yes | 89% | 52.0 | 3.56 | 0 |
| | top | yes | **92%** | 57.1 | **3.14** | 0.07 |
| 3 prepared, **hold to the last** | door | yes | 85% | 53.3 | 3.75 | — |
| | top | yes | 85% | 60.3 | 3.81 | — |
| 3 prepared, fall back, **expect above** | door | yes | 90% | 49.4 | 3.35 | 0 |
| | top | yes | 92% | 57.9 | 3.18 | 0.07 |

- **Top-down is now a choice with a price.** Against defenders who expect
  the attack below and fall back, with grenades, it clears more (92%
  against 89%) and costs fewer men (3.14 against 3.56, −12%). It is 5–9
  minutes slower, for the roof and the hatch. Against defenders who hold
  to the last it saves nothing and costs 7 minutes. That is doctrine's
  "a determined enemy better able to halt and isolate an understrength
  attacking force" (C-30). Neither way in dominates.
- **The gain is smaller than doctrine's "much easier to clear".** Few
  defenders are driven out: 0.07–0.10 a fight. Most are engaged when their
  neighbour falls, and only a man with nobody in his sights falls back.
  **Ruled the same day: men under fire fall back too.** Re-measured below.

**Falling back under fire** (the author, 2026-10-16), every demo house, 3
prepared defenders who fall back and expect the attack from below:

| Way in | Grenades | Cleared | Minutes | Attackers out | Withdrew |
|---|---|---|---|---|---|
| door | no | 81% (was 85%) | 58.4 | 4.26 (3.72) | 0 |
| top | no | 84% (88%) | 65.3 | 4.13 (3.86) | 0.16 (0.10) |
| door | yes | 88% (89%) | 52.7 | 3.59 (3.56) | 0 |
| top | yes | 91% (92%) | 57.6 | **3.33** (3.14) | 0.12 (0.07) |

- **Still few driven out: 0.12–0.16 a fight.** The reason is the plan, not
  the rule. A generated house has **one stairwell**, and a top-down team
  takes the stair room first. Every defender on that floor has his way
  down cut, and he is cornered there. Doctrine's "an enemy who is forced
  down to ground level may elect to withdraw" assumes another way down.
  **Ruled the same day: leave it.** "With one stairwell held, defenders
  are cornered, which is realistic for a house" (the author).
- **Falling back under fire makes defenders harder to clear by the door.**
  Men keep shooting as they go and fight again from the next room: 4.26
  out against 3.72, and 81% cleared against 85%. Top-down's edge with
  grenades is now 7% fewer men (3.33 against 3.59). Holding to the last is
  unchanged (it does not fall back).
- One defender: 33.7 minutes by the door (was 32.2). The empty house is
  unchanged at 20.4.
- **The door-entry baseline moved a little**, because the defender now
  watches one way in and falls back by default. Three prepared defenders
  by the door: 85% cleared, 3.72 out, 54.4 minutes (was 81%, 4.14, 56.5).
  The empty house is unchanged at 20.4. One defender is 32.2 minutes
  (was 31.6).
- Four bugs found in review and fixed before these figures:
  - a first team put out on the roof left the next waiting for three
    hours;
  - a defender was caught "unready" by an enemy coming up to the very
    doorway he watched;
  - the stairs' noise turned only the stair room;
  - a stalled retreat never looked again.

## What a firefight inside costs in time, 2026-10-16

The author's ruling: "make a firefight inside cost time — reorganising after
contact and moving casualties out — so defended houses take longer, toward
the 60 minutes the data shows". Doctrine names both steps and times
neither. Both figures are ours (⚠️), set by sweeping `npm run interior-sim`:

| Reorganise after contact | A casualty halts his team | 1 defender | 3 defenders | 3 prepared |
|---|---|---|---|---|
| 3 min | 5 min | 26.1 | 36.7 | 38.1 |
| **5 min** | **10 min** | **31.6** | **51.9** | **56.5** |
| 5 min | 15 min | 36.3 | 63.1 | 68.8 |

**Set at 5 and 10 minutes.** All rows (8 attackers, median minutes of
those cleared; losses per fight):

| Defenders | Entry | Grenades | Cleared | Minutes | Attackers out | Defenders out |
|---|---|---|---|---|---|---|
| none | door | no | 100% | 20.4 | 0 | — |
| none | door | yes | 100% | 23.2 | 0.42 | — |
| 1 | door | no | 100% | 31.6 | 0.93 | 1.00 |
| 3 | door | no | 95% | 51.9 | 2.83 | 2.95 |
| 3 | door | yes | 96% | 47.4 | 2.55 | 2.96 |
| 3 prepared | door | no | 81% | 56.5 | 4.14 | 2.75 |
| 3 prepared | door | yes | 88% | 50.3 | 3.44 | 2.85 |
| 3 prepared | top | yes | 88% | 51.2 | 3.61 | 2.87 |
| 3, one storey | door | no | 94% | 42.0 | 2.97 | 2.90 |
| 3, one storey | door | yes | 100% | 30.8 | 1.95 | 3.00 |

- **The range now matches the data.** A house nobody holds takes 20
  minutes and a prepared one toward an hour: the real data's 20–60.
- **"About 20 minutes" now means a house nobody holds.** The search was
  calibrated against one defender before the fight cost time. One
  defender puts about one attacker out, and a casualty halts a team for
  10 minutes, so one defender now means 32 minutes. **Accepted by the
  author, 2026-10-16**: "about 20 minutes means a house nobody holds; one
  defender taking about 32 minutes is right".
- **Grenades are now a choice, not a free win.** Grenading every room of
  an empty house puts 0.42 men out on the document's 5% self-hit, and costs
  3 minutes. Against defenders they still pay: fewer men out and a quicker
  clear. This is the trade-off a plan should face.
- **About 1% of defended fights still end in a standoff.** This is a
  resolver fault to find, not a result. **Gone by 2026-10-20** (the stall
  fixes of 2026-10-16 to 20): over all sixteen configurations of
  `interior-sim` (entry, grenades, prepared, hold; 3,984 fights) **no
  fight stalls**. Six (0.15%) end on the three-hour clock, all on the
  map's two building blocks, `osm-w633110594` (1,449 m² a storey, 184
  rooms) and `osm-w634370214` (117 rooms), with one squad still taking
  rooms when time runs out. That is an outcome mislabelled, not a fault:
  the clock reports "standoff" for a fight still moving. **The three
  hours accepted by the author, 2026-10-20**: "long enough".
- **Top-down still level with the door**, as before.
- Two bugs found while calibrating, both fixed: the stall check counted a
  long reorganisation as a stall, and a room taken reset the progress
  clock behind a halt already booked.

## The methodical search, calibrated, 2026-10-16

The author's ruling on clearing time: "a methodical search per room, sized
so a lightly held two-storey house takes about 20 minutes, with the
fighting adding to it". It became `CLOSE_QUARTERS.searchSecondsPerM2`,
seconds a square metre of each room taken, after the 20 s consolidation.

Swept with `npm run interior-sim -- --defenders 1 --only door-no` (8
attackers against 1 defender, every demo house, median minutes): 0 → 7.0,
3 → 18.5, **3.5 → 20.4**, 4 → 22.2, 5 → 26.1. **Set at 3.5 s/m²** (⚠️ ours,
by the ruling). That is about 2 minutes for a 30 m² room.
`src/app/floorPlans.test.ts` pins the ruling at 15–25 minutes on a sample
of the map.

All rows again (median minutes of those cleared; losses per fight):

| Defenders | Entry | Grenades | Cleared | Minutes | Attackers out | Defenders out |
|---|---|---|---|---|---|---|
| 1 | door | no | 100% | 20.4 | 0.89 | 1.00 |
| 1 | top | no | 100% | 20.3 | 0.92 | 1.00 |
| 3 | door | no | 98% | 20.6 | 2.73 | 2.98 |
| 3 | door | yes | 98% | 20.4 | 2.26 | 2.98 |
| 3 prepared | door | no | 87% | 21.0 | 3.97 | 2.84 |
| 3 prepared | door | yes | 92% | 20.6 | 3.10 | 2.90 |
| 3 prepared | top | yes | 91% | 20.1 | 3.15 | 2.89 |
| 3, one storey | door | no | 98% | 10.2 | 2.68 | 2.98 |

**The fighting does not yet add much time.** Three prepared defenders cost
21.0 minutes against 20.4 for one: each fight lasts seconds, and the search
is nearly all of the clock. The real data puts defended houses toward 60
minutes. What a fight costs in time beyond its shots — reorganising after
contact, moving the wounded out, resupply — is not modelled. **For the
author**, before the coupling.

## The fight inside, first measured, 2026-10-16

Decision 96's headless resolver (`interior/resolver.ts`), not yet coupled to
the outside map. A squad clears a generated house by the battle drill Enter
and Clear a Room. Defenders are placed by `defaultDefence`, a man to a room
at its back, and hold where they stand. Run with `npm run interior-sim`
(flags in the tool), on all 249 Yokneam houses at seed 1000. Each house is
fought the same way under all four entries, so the rows compare like for
like.

**The figures, all ours** (⚠️, `CLOSE_QUARTERS` in `data/interior.ts`):

| Figure | Value |
|---|---|
| Tick | 1 s |
| Hit chance a second, by distance | 50% to 5 m, 35% to 10 m, 20% to 20 m, 10% beyond |
| Against a prepared position | ×0.5 |
| Reaction (first sight to first shot), unless watching that doorway | 1 s |
| Walking pace | 1.5 m/s |
| A flight of stairs | 4 s (since top-down: 6 s up, 3 s down) |
| Grenade into a room | the document's 30% × decision 77's enclosed 2.5 = 75% a man; stun 2 s for those not hit; thrower 5% |
| Grenade up a stairwell | ×0.5 (ATTP 3-06.11, para 7-148: "easier to throw down a stairwell than up") |
| Grenades a man | 2 |
| Consolidating a room taken ("CLEAR", security, check, mark) | 20 s |
| Wounds | the author's d10 (decision 26), floored as outside |

**Two storeys, 19 rooms (median), 8 attackers against 3 defenders:**

| Defenders | Entry | Grenades | Cleared | Minutes | Attackers out / killed | Defenders out | Share of hits by grenade |
|---|---|---|---|---|---|---|---|
| Unprepared | door | no | 98% | 7.0 | 2.70 / 0.96 | 2.99 | — |
| Unprepared | door | yes | 98% | 7.1 | 2.33 / 0.81 | 2.97 | 22% |
| Unprepared | top | no | 99% | 6.9 | 2.54 / 0.92 | 2.99 | — |
| Unprepared | top | yes | 98% | 6.8 | 2.35 / 0.79 | 2.96 | 23% |
| Prepared | door | no | 86% | 7.2 | 3.82 / 1.24 | 2.84 | — |
| Prepared | door | yes | 90% | 7.1 | 3.19 / 1.05 | 2.90 | 19% |
| Prepared | top | no | 89% | 7.1 | 3.83 / 1.23 | 2.87 | — |
| Prepared | top | yes | 94% | 6.9 | 3.09 / 1.09 | 2.90 | 22% |

One storey (10 rooms), unprepared, by the door: **3.6 minutes**, without
grenades or with them. With grenades the attackers lose 1.77 men a fight
instead of 2.63. Four attackers against four prepared defenders: cleared
**20–33%**, repulsed the rest.

**Against doctrine:**

- **Clearing time: faster than doctrine's one example, which is too weak
  to measure against.** The resolver clears a one-storey house in 3.6
  minutes with a squad. ATP 3-06.11 (2024), para 3-8, says "For example, it
  may take a supported platoon 40-60-minutes to clear a one-floor building
  with a basement", 90 unsupported and "days" for a multi-storey building.
  *Corrected 2026-10-16, on the author's question:* this was first written
  up as doctrine's planning figure and the resolver as "11 to 17 times too
  fast". It is not a planning figure:
  - It is an illustration in a paragraph about tempo, with no building
    size, no enemy and no source.
  - No other manual in the corpus gives a clearing time, the 2011 ATTP
    included.
  - Its building has a basement, which the game's houses lack.
  - Its "days" for any multi-storey building cannot be squared with a
    house of two storeys.

  It says clearing is slow and methodical, not how slow. A target needs
  real data (after-action or training figures), not this sentence.

  **The real data, gathered the same day** (urban-doctrine.md, *Research on
  clearing time*). No controlled study times building clearing against
  known opposition, so everything above the single room is throughput or
  anecdote. All of it lands in the tens of minutes a house:
  - **Fallujah 2004, read on the page.** A mechanised company's first
    sergeant: "we were clearing 80 to 100 houses a day with a platoon or a
    company-sized element", in houses of "two or three story", with "eight
    people" to a house (1SG Peter Smith, *Eyewitness to War* Vol. II, CSI
    2006, pp. 199–200). Most houses were empty or lightly held after the
    Bradleys and tanks had fired. That comes to about **20–80
    squad-minutes a house** (the conversion is ours).
  - **A Ranger squad against 2–5 scripted defenders** in a 3–4 room
    section at the McKenna MOUT site: about **30 minutes** an iteration,
    including the approach (ARL-TR-2583, 2001).
  - **The room entry itself** is about **8 s** in a 2024 lab study
    (Kaya et al., *Military Medicine*, n = 110). That supports the
    resolver's pace through a room, not its total.

  Together they suggest **about 20–60 minutes** for a squad clearing a
  defended two-storey house. The resolver's 7 minutes is 3–8× faster.
  What it leaves out is the fights' own length, casualty handling, the
  search for caches and back-clearing, and the approach. **For the
  author**: the target, and where the missing time goes (urban-design.md,
  *Still open*).
- **Top-down: barely better.** With grenades against prepared defenders,
  coming in from the top clears 94% against 90% through the door. Elsewhere
  the two are level. The only top-down effect modelled is the grenade up the
  stairs at half chance. Doctrine says top-down is best (TC 3-21.75, para
  8-12), and the model does not yet earn that. **For the author.**
- **Grenades pay, and are the explosive used.** They cut the attacker's
  losses by 14–33% and win more fights, and they are the only explosive used
  inside (ATP 3-06.11, para B-35: the most used).
- **Clearing is costly and manpower-hungry, as doctrine says.**
  - A squad loses 2.3–3.8 men of 8 to put out 3 defenders. On open ground
    the standard measurement's attacker loses about 8% of his men (para
    C-8: "Casualties are normally higher for building clearances").
  - A single team of four against four prepared men fails two times in
    three (para C-3: "at least one Infantry squad per floor").

## Floor plans: the generator's figures, 2026-10-16

Decision 96's floor-plan generator (`data/interior.ts`). Doctrine gives
none of these; **every one is ours** (⚠️), set from typical construction,
and is to be checked against local building types when the resolver
measures.

| Figure | Value | Why |
|---|---|---|
| Grid cell | 0.5 m | A man's width; 0.25 m costs 3× for nothing doctrine asks (below) |
| Storey | 3 m | As `tools/fetch-osm.py` turns `building:levels` into a height |
| Storeys when the map gives no height | 2 | The building default's 6 m (decision 15) |
| Most storeys | 30 | A tower block, not a skyscraper |
| Room side | 3 to 6 m, on the floor | A dwelling's bedroom to its living room |
| Stairwell | 2 × 3 m, else 2 × 2 m | A house's flight of stairs |
| Window spacing | one every 3 m of outside wall | No source gives a spacing |
| Doors to the street | 1 a house, and 1 for any wing the front door cannot reach | A front door |

On the 249 Yokneam houses at seed 1000: about 9 rooms a storey, rooms of
9 / 15 / 25 m² (10th, 50th and 90th percentiles), 14 of 5,614 rooms under
2 m² (scraps of irregular outlines), no room cut off.

## What a fight inside a house costs, 2026-10-16

The first step of the urban order of work (urban-design.md, decision 96):
a throwaway prototype, timed and then deleted. On the real Yokneam
footprints it builds a random floor plan on a 0.5 m grid, two storeys,
with rooms split recursively, a door in each internal wall and a window
every 3 m of outside wall. It then fights 60 ticks of 1 s, one outside
turn: every live soldier ray-casts to every enemy until he sees one,
the attackers walk a breadth-first distance field toward the defenders,
and the defenders hold. **It measures cost, not combat**: the kill
chance is a placeholder and there is no drill. Node 24, AMD Ryzen 7
8845HS, one thread, three runs agreeing within 4%.

| Case (8 a side unless stated) | ms per house-turn | 50 houses at once, ms |
|---|---|---|
| Rooms, men dying (15% a sighting) | **1.2** | 62 |
| Rooms, **nobody dies** (the worst case: every pair cast, all 60 ticks) | **1.7** | 87 |
| Open plan, nobody dies (long sight lines, 13 cells a ray) | 1.7 | 85 |
| A platoon a side (30), rooms, nobody dies | 3.3 | 163 |
| 0.25 m grid, nobody dies | 5.3 | 267 |
| **All 249 houses** fighting in one turn, nobody dies | 1.5 | **373** |
| Floor plans alone, two storeys, all 249 houses | 0.45 | 113 |

- **The estimate held, with room to spare**: 3 ms a house was guessed and
  1.2–1.7 ms was measured. The whole town fighting at once, every house,
  costs about **0.4 s a turn** on this PC. A phone 3–5× slower would take
  1–2 s for that extreme, and well under a second for the tens of houses a
  company or battalion fight actually enters. **Not measured on a phone.**
- **The grid, not the men, is the expensive choice**: 0.5 m to 0.25 m
  costs 3×, where 8 to 30 men a side costs 2×. A 0.5 m cell is a man's
  width; finer buys nothing doctrine asks for.
- **Plans are cheap enough to generate on demand**, 0.2 ms a storey, so
  a house needs no plan until a force enters it.
- **What the real resolver will add**: the drill's decisions, several
  floors in play at once, and the coupling to the outside. None of it is
  in this prototype, so these are floors on the cost, not ceilings.
  `scaling.test.ts` is to get an interior budget measured the same way.

## Observations from play, for when the balance pass happens

- **Casualties are rare in a short battle.** Hits accumulate damage points and a
  soldier needs 8 to go down, so a 5-turn skirmish often ends 0–1 casualties.
  The what-if spread reads `0–1 (חציון 0)` for that reason, not because the
  re-roll is broken. If the balance pass wants visible outcomes sooner, the
  lever is the casualty thresholds, not the hit chances.
- **The defender's advantage is large.** Continuous observation, hidden while
  stationary, and an ambush that springs itself compound: in the demo RED sees
  everything and BLUE sees nothing until it is fired on. That may be correct for
  a prepared defence; it is worth playing an attack that uses smoke and scouts
  before deciding.
- **Covering fire has not been measured against a real attack.** The posture
  holds until something sets it off, which on the demo map meant a squad
  watched for six turns while the attacker climbed. It is not free — holding it
  spends that force's action every one of those turns (decision 18) — but
  whether "watch indefinitely" is too strong against an attack that has to
  cross open ground is exactly the sort of thing only play will say. The lever
  if it is: an expiry, or a cost to re-declare.
- **A charge laid in play has not been measured yet.** Nobody has played the
  two turns out against a moving attack, so whether 2 turns is cheap or
  expensive is an open question rather than a recorded figure. The thing to
  measure when the balance pass comes: how often a layer survives two
  uninterrupted turns within reach of the enemy's axis at all.
- **Morale has not been played against a real attack.** It has been
  measured in a symmetric firefight (above) and driven through the demo, where
  RED's forward squad lost men to breaks after the attrition rule had already
  taken it. Nobody has yet played an attack that uses the withdrawal order, a
  commander walking up to rally, or the side breaking before it is wiped out.
- **Full camouflage at setup is strong.** The demo's forward RED squad starts at
  the -50% cap, which is the author's prepared-position reading. Against it, a
  walking searcher has 30% inside 20 m and a scout 40%.

## The drill audit's own figures, 2026-10-21

Decisions 113–117 brought every drill in line with doctrine
([drill-audit.md](drill-audit.md)). Doctrine gave the steps; these numbers
are ours (⚠️), none yet questioned, each the row to revisit if its
behaviour turns out to decide battles:

| Figure | Value | Where | What it does |
|---|---|---|---|
| `coverInPlace.within` | 25 m | `drill.ts`, doctrinal drill | how far a halting squad or a bound's end looks for cover (A5) |
| `SUPPORT_SET_MAX_TURNS` | 6 turns | `company.ts` | how long the assault waits at the line for a support that cannot get set (A1) |
| `COVER_MOVE_M` | 400 m | `computerSide.ts` | how near an enemy must be to a force breaking contact or counterattacking for the defender's mortars to cover it (D3) |
| massed opening's lag | 1 turn | `drill.ts` | the rest of a platoon fires to the attack range from the turn after one of it fired (D4) |
| a clearing team keeps | 2 men | `resolver.ts`, `postGuard` | a team gives up a man as security only while two are left to clear (I1) |
| the overwatch share | half | `resolver.ts`, `pick` | of a squad's teams on a storey, half at most go in at once (I4) |
| a remainder that clears | 3 men | `coupling.ts`, `stackOf` | three left over clear as a team; one or two follow as the trail (I5) |
| a defender displaces with no enemy within | 300 m | `drill.ts`, doctrinal `displace` | a shelled force goes to its alternate position only with nobody that close (decision 119; replaced by decision 121's rule, the author's) |
| untenable: an enemy within | 50 m | `drill.ts`, doctrinal `displace.untenable` | the author's (decision 121): with the force pinned under shellfire, an enemy this close makes its post untenable |
| the long-range target | 500–800 m | `computerSide.ts`, `DEFENDER_DEPTH_M` | the band its far planned target is chosen in, on watched ground (decision 119) |
| the target behind | 50 m | `computerSide.ts`, `DEFENDER_DEPTH_M` | how far behind its positions the last planned target lies (decision 119) |
| the counterattack's flank | 100 m | `drill.ts`, doctrinal `counterattack.flank` | how far to the side of the lost post the reserve goes in from (decision 119) |
| an alternate position's ring | 50–100 m | `computerSide.ts`, `ALTERNATE_POSITION_M` | how far from its post the computer defender prepares a force's alternate position, flank or rear (decision 120) |
| the ground it must still cover | 200 m | `computerSide.ts`, `ALTERNATE_POSITION_M` | the point in front of the post the alternate position must see (decision 120) |
| the search step | 5 m | `computerSide.ts`, `ALTERNATE_POSITION_M` | the ring spacing and arc between points tried for an alternate position (decision 120) |
| deadlines | 60 turns where shorter | the specs, `timeLimit` | decision 122 (the house 90, the raid 30 kept) |
| a reinforcement's missions | 4 | `make-scenario.py`, `REINFORCEMENT_MISSIONS` | the defender's lightest tube's missions that come with it (decision 122) |
| a reinforcement's window | ⅔ of the deadline ±5 | `make-scenario.py`, `REINFORCEMENT_SPREAD` | the author's; the ±5 drawn from the seed (decision 122) |
| where a reinforcement waits | 100 m | `drill.ts`, `REINFORCEMENT_BEHIND_M` | behind the posts, when the side has no reserve of its own to wait with (decision 122) |

Gone with I7: `grenadeUpstairsFactor` and `grenadeUpstairsSelfHitFactor`
— a grenade is no longer thrown up the stairs.

## The re-measure after the drill audit, 2026-10-21, late

Step 3 of the author's plan (handoff, 2026-10-21): the reference plans with
the drills fixed (decisions 113–117), on the new reference drill (the
doctrinal one) and on the plain one, which the shared fixes moved too
(targets, the defender's trigger lines, the reserve, the mortars).
`jev-sim --rule <variant> --drill <reference|plain> --seed 1000 --n 100`,
A at 3:1 200, four jobs at a time.

| Plan | Plain after 112 (3:1 / 2:1) | **Plain now** | **Doctrinal (reference)** |
|---|---|---|---|
| A calibrated | 73% / 44% | 68% / 30% | **86%** / **53%** |
| A + flank | 69% / 32% | 54% / 27% | 62% / **60%** |
| B deliberate | 73% / 40% | 57% / 26% | 72% / 42% |
| E fire-heavy | 71% / 41% | 68% / 40% | 68% / 44% |
| D flank | 69% / 44% | 54% / 28% | 66% / 37% |
| A + move up | 55% / 16% | 51% / 17% | 72% / 43% |
| B + move up | 68% / 18% | 53% / 17% | 70% / 35% |
| C hasty | 55% / 24% | 49% / 17% | 75% / 32% |
| **Median** | 69% / 36% | **54% / 26.5%** | **71% / 42.5%** |
| Band (decision 68) | 40–55% / 20–35% | in / in | over by 16 / by 7.5 |

- **The plain drill is back inside both bands** (54% / 26.5%). The fixes it
  shares — chiefly the defender's machine guns firing to 800 m (D1), its
  reserve firing back (D5) and its mortars covering the counterattack
  (D3) — cost the attacker 15 points at 3:1 and 10 at 2:1.
- **The doctrinal drill is over both** (71% / 42.5%): a company that
  fights by doctrine wins more, as it should, but by more than the bands
  allow. Its plans are close together (62–86% at 3:1): no reasonable plan
  is a trap, and the mass assault (A) is the best by a margin.
- The doctrinal column is measured after the fix to seizing (a position
  never found is not seized, `d2a99b0`); the first run, before it, was
  within two points on every cell. The plain column does not consolidate
  and was unaffected.
- **`scenario-sim` on the reference drill** (100 battles, the house 200),
  this morning's plain-drill figure (decision 112) → now:
  `telAzekaCompany` 35% → **61%**, `yokneamUrban` 53% → **65%**,
  `yokneamRaid` 6% → **4%**, `yokneamHouse` 88% → **88%**. Before the
  seizing fix the house was **0%**, every battle out of time: the company
  consolidated outside a house whose defender it had never seen.
- **The Claude commander** (`--claude claude-opus-5-5 --order --plan
  --updates`, 10 battles a cell from 1000, about $10.15 for the twenty):
  **6 of 10 at 3:1** (2 of 10 in the pilot, on the plain drill before
  decision 112) and **3 of 10 at 2:1**. Ten battles is ±25 points: the
  direction, not a measurement. Mean confidence 0.66; 928 questions. Run
  before the seizing fix, which moved the rule commander's cells by two
  points at most. Its logs are in `jev-runs/claude-opus-5-5-audit-*`.
- **Ruled** (decision 118, the author, 2026-10-21, night): the doctrinal
  drill is the bands' strong-suppression case — 70–75% at 3:1 (71%, in)
  and, by decision 68's own 25-point step, 45–50% at 2:1 (42.5%, 2.5
  under, accepted as noise); the plain drill stays on 40–55% / 20–35%
  (54% / 26.5%, in). Nothing tuned.

## The re-measure after decision 119, 2026-10-23

The audit's leftovers built (decision 119: the hold short in cover, #1
and #2 searching dead space, the defender's fire plan in depth and its
lift clearance, the counterattack by a flank, the alternate position —
inert in computer play). Same cells as the 21st's: `jev-sim --rule
<variant> --drill <reference|plain> --seed 1000 --n 100`, A at 3:1 200.

| Plan | Plain (21st → now) | Doctrinal (21st → now) |
|---|---|---|
| A calibrated | 68 / 30 → **68 / 35** | 86 / 53 → **86 / 55** |
| A + flank | 54 / 27 → **59 / 34** | 62 / 60 → **70 / 63** |
| B deliberate | 57 / 26 → **59 / 33** | 72 / 42 → **80 / 51** |
| E fire-heavy | 68 / 40 → **62 / 47** | 68 / 44 → **68 / 48** |
| D flank | 54 / 28 → **53 / 31** | 66 / 37 → **65 / 45** |
| A + move up | 51 / 17 → **58 / 22** | 72 / 43 → **76 / 45** |
| B + move up | 53 / 17 → **60 / 22** | 70 / 35 → **63 / 37** |
| C hasty | 49 / 17 → **59 / 23** | 75 / 32 → **73 / 56** |
| **Median** | 54% / 26.5% → **59% / 32%** | 71% / 42.5% → **71.5% / 49.5%** |
| Band (decision 118) | 40–55% / 20–35%: **3:1 over by 4** | 70–75% / 45–50%: **both in** |

- **The doctrinal drill is now inside both of its bands** (decision 118's
  2:1 shortfall, 2.5 points, closed: 49.5%).
- **The plain drill moved up**, 3:1 by 5 points to 59%, 4 over its band.
  It shares the defender's new fire plan — two of its five targets moved
  from the close band to the far one and behind, and planned fire held off
  while the defender's own men are within the lift — but not the doctrinal
  defender's flank counterattack. Most likely the fire plan (not probed).
  **Not ruled**: put to the author.
- `scenario-sim` on the reference drill (100 battles, the house 200),
  21st → now: `telAzekaCompany` 61% → **49%**, `yokneamUrban` 65% →
  **78%**, `yokneamRaid` 4% → **3%**, `yokneamHouse` 88% → **88%**.

### Why the plain drill rose: the fire plan in depth, all of it (probe, 2026-10-23)

The plain drill, Tel Azeka 3:1, the eight plans, with each of decision
119's two shared defender changes switched off in turn (temporary
switches, not kept):

| Variant | Median | Against the cells |
|---|---|---|
| As built | 59% | — |
| Depth plan off | **54%** | every cell identical to before decision 119 |
| Lift clearance off | **59%** | every cell identical to as built |
| Both off | 54% | identical to depth off |

- **The fire plan in depth is the whole of it**: moving two of the five
  planned targets out of the close band (one far out, one behind) costs
  the plain defender 5 points at 3:1.
- **The lift clearance never decides a battle here**: on Tel Azeka no
  planned mission was held for the defender's own men being near.
- The mass assault (A) is unmoved in every variant (68%).
- **Ruled** (the author, 2026-10-23): fires in depth are the doctrinal
  drill's only (`fireInDepth`). The plain drill plans its five targets
  close, as before, so its medians are the depth-off row: **54% at 3:1**
  (in 40–55%) and, as before decision 119, about 26.5% at 2:1 — the plain
  "A + flank" cell re-run: 54%, as the probe. The doctrinal reference is
  unchanged (71.5% / 49.5%).

## The re-measure after decision 120, 2026-10-24

The computer defender prepares alternate positions (doctrinal drill
only), so a shelled squad now goes to one — and, having left its post on
purpose, the reserve does not counterattack that post (decision 60).
`jev-sim --rule <variant> --drill reference --seed 1000 --n 100`, A at 3:1
200; the plain drill prepares none and is unchanged (54% / 26.5%).

| Plan | Doctrinal, after 119 → **after 120** (3:1 / 2:1) |
|---|---|
| A calibrated | 86 / 55 → **88 / 60** |
| A + flank | 70 / 63 → **74 / 61** |
| B deliberate | 80 / 51 → **72 / 56** |
| E fire-heavy | 68 / 48 → **76 / 55** |
| D flank | 65 / 45 → **76 / 52** |
| A + move up | 76 / 45 → **82 / 45** |
| B + move up | 63 / 37 → **71 / 37** |
| C hasty | 73 / 56 → **79 / 57** |
| **Median** | 71.5% / 49.5% → **76% / 55.5%** |
| Band (decision 118) | 70–75% / 45–50%: **over by 1 / by 5.5** |

- **The alternate positions cost the defender** 4.5 points at 3:1 and 6
  at 2:1, taking the doctrinal drill over both its bands. Not yet
  separated: the squad leaving its post under shellfire, against the
  reserve no longer counterattacking a post left on purpose. **Not
  ruled**: put to the author.
- `scenario-sim` (100 battles, the house 200), after 119 → after 120:
  `telAzekaCompany` 49% → **51%**, `yokneamUrban` 78% → **78%**,
  `yokneamRaid` 3% → **3%**, `yokneamHouse` 88% → **88%**.

### Why the defender lost ground: leaving its post, all of it (probe, 2026-10-24)

The doctrinal drill with temporary switches (not kept): the reserve
counterattacking a post left on purpose, both tel assaults; and no squad
displacing at all (alternates prepared, never used), 2:1 only.

| Variant | 3:1 | 2:1 |
|---|---|---|
| After decision 119 | 71.5% | 49.5% |
| After decision 120 (as built) | 76% | 55.5% |
| The reserve counterattacks displaced posts | **76%** (every cell identical) | **55.5%** (each cell within a point) |
| No squad displaces | — | **49.5%** (each cell within a point of after 119) |

- **The squad leaving its post under shellfire is the whole cost**: a
  defender gone to ground under the attacker's mortars runs for its
  alternate position, and the attack takes the post it left.
- **The reserve rule (decision 60) costs nothing measurable**.
- The trigger is `downUnderShelling` — men gone to ground under shellfire,
  any shelling — which doctrine's "when the primary position becomes
  untenable" (ATP 3-21.8 (2024), para 5-22) does not obviously mean.

## The re-measure after decision 121, 2026-10-24

A defender goes to its alternate position only when its post is
untenable (decision 121: shelled this turn or last, pinned, an enemy seen
within 50 m on any bearing). The doctrinal reference, `jev-sim --rule
<variant> --drill reference --seed 1000 --n 100`, A at 3:1 200:

| Plan | After 120 → **after 121** (3:1 / 2:1) |
|---|---|
| A calibrated | 88 / 60 → **86 / 55** |
| A + flank | 74 / 61 → **71 / 63** |
| B deliberate | 72 / 56 → **79 / 51** |
| E fire-heavy | 76 / 55 → **68 / 48** |
| D flank | 76 / 52 → **64 / 46** |
| A + move up | 82 / 45 → **77 / 45** |
| B + move up | 71 / 37 → **63 / 36** |
| C hasty | 79 / 57 → **72 / 55** |
| **Median** | 76% / 55.5% → **71.5% / 49.5%** |
| Band (decision 118) | 70–75% / 45–50%: **both in** |

- **Back where it was after decision 119**, cell by cell within a point
  or two: the untenable trigger is met rarely, so a squad leaves its post
  only in the narrow case the author named. The plain drill (no `displace`)
  is unchanged at 54% / 26.5%.
- `scenario-sim` (100 battles, the house 200): `telAzekaCompany` **49%**,
  `yokneamUrban` **78%**, `yokneamRaid` **3%**, `yokneamHouse` **88%** — as
  after decision 119.

## Why the mass assault leads, and what a longer deadline does (probe, 2026-10-25)

**A's choices one at a time** (doctrinal drill, Tel Azeka 3:1, 200 battles
each; `jev-sim --rule <choice> --drill reference`):

| Change from A | Wins | Out of time | Attacker lost |
|---|---|---|---|
| none (A) | 86% | 8% | 13.2 |
| bound by platoon | 86% | 10% | 12.1 |
| base of fire | 82% | 6% | 15.3 |
| hold short | 78% | 11% | 14.3 |
| fires first (`prep`) | **72%** | **30%** | 10.3 |

- **Two ways to lose to A.** The patient plans (fires first, a flank, E,
  D) lose to the **clock**: a quarter to a third of their battles run out
  of the 45 turns, with the lowest losses of any plan. The quick plans
  (move up, hasty) lose to **casualties**: they go in at turn 12–19, not
  21, and lose 17–19.5 men, not 13. A sits between the two.

**The deadline at 60 and 90 turns** (`--time-limit`, the eight plans, 100
battles a cell, A at 3:1 200):

| Plan | Doctrinal 45 → **60** → 90 (3:1 / 2:1) | Plain 45 → **90** (3:1 / 2:1) |
|---|---|---|
| A calibrated | 86 / 55 → **87 / 62** → 88 / 62 | 68 / 35 → **70 / 32** |
| A + flank | 71 / 63 → **85 / 73** → 85 / 73 | 59 / 34 → **62 / 30** |
| B deliberate | 79 / 51 → **85 / 56** → 86 / 57 | 59 / 33 → **68 / 30** |
| E fire-heavy | 68 / 48 → **83 / 69** → 83 / 69 | 62 / 47 → **70 / 41** |
| D flank | 64 / 46 → **70 / 52** → 70 / 52 | 53 / 31 → **65 / 33** |
| A + move up | 77 / 45 → **77 / 46** → 77 / 46 | 58 / 22 → **51 / 17** |
| B + move up | 63 / 36 → **64 / 39** → 64 / 39 | 60 / 22 → **55 / 17** |
| C hasty | 72 / 55 → **73 / 55** → 73 / 55 | 59 / 23 → **49 / 17** |
| **Median** | 71.5 / 49.5 → **80 / 55.5** → 80 / 55.5 | 54 / 26.5 (decision 119's plain) → **63.5 / 30** |

- **Every battle is decided by turn 60**: 60 and 90 are identical, cell
  for cell.
- **The order flips to doctrine's**: given time, the patient plans catch A
  (flank 85%, deliberate 85%, fire-heavy 83% against A's 87%) and the
  hasty ones fall to the bottom (move up 77%, hasty 73%).
- **Every median rises past its band**: doctrinal 80% / 55.5% against
  70–75% / 45–50%; plain 63.5% at 3:1 against 40–55%.
- (The plain column at 45 here is the depth-off plain drill of decision
  119's ruling, measured with the plain rule cells of 2026-10-23.)

**What doctrine says about time** (the corpus, checked by text search):
"the more time a commander takes to prepare for an operation, the more
opportunity the enemy has to prepare" (ADP 3-90 (2019), para 1-39);
"waiting for perfect intelligence and synchronization may increase risk
or close a window of opportunity" (ADP 6-0 (2026), para 1-86); a deadline
is stated in the order — "seizes OBJ … NLT H+15" (FM 5-0) — but **doctrine
gives no figure for how long a company attack takes**, and a missed NLT
leads to a decision (bypass, deliberate attack, defend; FM 3-90, para
4-47), not an automatic loss. The defender improves with time, but over
hours (ATP 3-21.8 (2024), paras 5-222, 5-246).

## The inside stair, built and measured, 2026-10-28

Decision 124's first part: in by the door, the way to the stairs, the
climb to the top, then down; the ground floor last. `npm run interior-sim
-- --storied` (new: every row over the same houses, those with stairs),
seed 1000, 8 attackers in two teams, 3 defenders unless said. Cleared /
attackers out a fight / median minutes of those cleared:

| Defenders | Grenades | Door | Inside stair | Roof |
|---|---|---|---|---|
| none | yes | 100% / 0.25 / 22.0 | 100% / 0.24 / 23.2 | 100% / 0.26 / 24.7 |
| 1 | yes | 100% / 1.23 / 29.0 | 100% / 1.25 / 30.2 | 100% / 1.34 / 34.6 |
| 3 prepared, fall back, expect below | no | 77% / 4.60 / 46.6 | 80% / 4.55 / 48.0 | 81% / 4.35 / 51.7 |
| | yes | 87% / 3.90 / 43.3 | 89% / 3.85 / 45.9 | **92% / 3.62** / 46.7 |
| 3 prepared, **hold to the last** | no | 73% / 4.98 / 49.0 | 72% / 5.09 / 54.5 | 73% / 4.88 / 53.1 |
| | yes | 85% / 4.28 / 45.1 | 85% / 4.10 / 47.6 | 87% / 4.14 / 48.6 |
| 3 prepared, fall back, **expect above** | no | 78% / 4.39 / 44.7 | 83% / 4.32 / 47.4 | 81% / 4.43 / 52.3 |
| | yes | 88% / 3.69 / 43.3 | 91% / 3.73 / 44.2 | 92% / 3.63 / 47.2 |

- **The stair sits between the door and the roof.** With grenades it
  clears 1–3 points more than the door at 1–3 minutes more; the roof
  clears 1–3 more again at 1–3 minutes more still. Against defenders who
  expect the attack from above it is the best buy: 91% at 44 minutes
  against the roof's 92% at 47.
- **Not dominated, but close to the roof.** The roof is never worse on
  men lost and clearing with grenades; the stair is always quicker (1–3
  minutes; 4 against one defender) and is joinable, which the roof is not
  (decision 101: the hatch is not modelled). Without grenades against
  defenders who hold, the stair is the worst of the three (72%, 54.5
  minutes): the climb gains nothing against men who do not fall back,
  and the way to the stairs costs guards.
- **It drives nobody out** (withdrew 0, the roof 0.15–0.17): the ground
  floor's way out is behind the attackers, held.

**The open lane** (the author's "give it doctrine's gain", C-110's "open
lane to resupply and reinforce"), the stair rows again:

| Defenders | Grenades | As first built | Casualties down the lane (built) | And grenades up it (taken out) |
|---|---|---|---|---|
| 1 | no | 100% / 1.21 / 30.2 | 100% / 1.21 / 29.5 | — |
| 3 prepared, fall back, expect below | no | 80% / 4.55 / 48.0 | 80% / 4.57 / 46.2 | — |
| | yes | 89% / 3.85 / 45.9 | 89% / 3.83 / 43.0 | 93% / 3.42 / 42.9 |
| 3 prepared, hold | no | 72% / 5.09 / 54.5 | 72% / 5.10 / 52.6 | — |
| | yes | 85% / 4.10 / 47.6 | 85% / 4.10 / 45.5 | 91% / 3.62 / 42.9 |
| 3 prepared, expect above | no | 83% / 4.32 / 47.4 | 83% / 4.35 / 46.1 | — |
| | yes | 91% / 3.73 / 44.2 | 91% / 3.71 / 41.8 | 96% / 3.26 / 41.0 |

- **Casualties down the lane buy time, not men**: 1.5–2.9 minutes, the
  halts no longer ×1.5. Against the door the stair is now level or a hair
  better (89% / 3.83 / 43.0 against 87% / 3.90 / 43.3, within noise);
  the roof keeps its lead on men lost and clearing, at 3–4 minutes more.
  Nothing dominated.
- **Grenades up the lane dominated everything** (a full load at each
  "CLEAR", ⚠️ ours): grenade share of hits 15% → 25%, better than the
  door and the roof on every count, so the roof became a trap. Ruled out
  for now (the author: "we will deal with ammo later"); resupply returns
  with a finite stock.

## Ammunition, built and measured, 2026-11-19 (decision 127)

The author's rulings (backlog 12, two rounds of cards, every option the
recommended one but "check doctrine" on caches): per man; a dry man does not
fire, and below half its load a force fires half its men except in an
assault or within 100 m; shared out on a quiet turn; caches and a bearer
squad; grenades inside from the stock and up the open lane; mines and IEDs a
stock. After the review, on the tradeoffs: bearers walk while loaded, a
defender's caches are automatic, and drawing needs holding still.

**Before** is `HEAD` (88bb46b), run from a clean checkout; **after** is the
same windows with ammunition on, run on a frozen copy of the tree committed
(after the review's fixes and the author's last three rulings). `--no-ammo` on the new code reproduces
`HEAD` digit for digit on both windows, so off is off. 200 battles a window,
the reference drill.

| Scenario | Window | Attacker wins | Defender wins | Attacker down | Defender down | Out by HE | Turns |
|---|---|---|---|---|---|---|---|
| telAzekaAssault | 1000 | 73% → 72% | 26% → 27% | 9% → 9% | 33% → 32% | 18% → 20% | 14 → 15 |
| | 2000 | 77% → 71% | 23% → 26% | 9% → 9% | 33% → 32% | 16% → 17% | 14 → 15 |
| telAzekaAssault2 | 1000 | 33% → 26% | 66% → 74% | 14% → 13% | 23% → 21% | 23% → 24% | 13 → 13 |
| | 2000 | 30% → 29% | 69% → 69% | 14% → 13% | 22% → 21% | 23% → 24% | 12 → 13 |
| yokneamHouse | 1000 / 2000 | 78% / 77%, unchanged | | | | | 3 |
| yokneamHouseReserve | 1000 / 2000 | 50% / 49% → 50% / 48% | | | | | 6 |
| yokneamIllit | 1000 / 2000 | 10% / 7% → 9% / 10% | | | | | 13 |

- **The tel attacks lose 1–7 points, every cell the same way** (mean −3.8):
  small in each window, but four of four. The battle runs a turn longer and
  kills a little less on both sides; explosives' share rises 1–2 points as
  small arms hold back.
- **What does it is conserving, not running dry** (100 battles, seed 1000):
  33% of the attacker's forces on telAzekaAssault and 42% on the 2:1 go below
  half their load at some turn, and 56–61% of the defender's — the defender
  fires more turns (median 7, p90 12, measured before the change). At the
  battle's end only 2–5% of fit men are dry. A base of fire at range that
  holds back half its men suppresses less, and the assault it covers goes in
  against more.
- **Grenades and the 40 mm hardly move on the tel**: the harness's squads
  rarely assault or come inside rifle-grenade reach there; the houses are
  over in 3–6 turns, before anyone runs low.
- ⚠️ **The computer does not seek resupply**: its attacker puts out its
  caches where it starts and names no bearers, so its squads refill only
  where they stand. A player who plans resupply can do better than these
  tables; the computer seeking it is a follow-up.

**Inside, up the open lane** (`interior-sim --storied --prepared --lane N`,
249 houses with stairs, 8 attackers against 3 prepared defenders falling
back, grenades on; cleared / attackers out a fight / minutes):

| Way in | Before (`HEAD`) | Lane 0 | Lane 9 | Lane 18 |
|---|---|---|---|---|
| stair | 89% / 3.83 / 43.0 | 89% / 3.83 / 43.0 | 93% / 3.46 / 42.9 | 94% / 3.45 / 43.4 |
| door (no lane) | 87% / 3.90 / 43.3 | | | |
| top (no lane) | 92% / 3.62 / 46.7 | | | |

- **Nothing passed up, nothing changes**: a man going in with his own two is
  the old fight, digit for digit.
- ⚠️ **Nine grenades up the lane buy about what the full load from nowhere
  did** (93% / 3.42 / 42.9, *The inside stair*), the grenades' share of hits
  15% → 21–24%. On seed 1000 that put the stair ahead of the door and the
  roof on every count; **on a second window it does not dominate** (seed
  2000, lane 9: stair 94% / 3.57 / 43.8, door 92% / 3.77 / 42.3, roof 93% /
  3.53 / 48.6 — the roof loses fewer men, the door is quicker). Its price is
  having the stock outside (the squad's own men outside the fight, or a
  cache or bearer within 25 m of the house), which the harness gives free.
  For the author, if it comes up again: whether passing grenades up should
  take time.


## A bound missed for the order cycle, fixed and measured, 2026-12-25 (decision 135)

Found in a battle trace: on Tel Azeka, seed 1053, plan A, platoon 1 never
left its start line though it was unhurt and in command. Its squads were
400 m from their platoon headquarters, so each took a new order every
second turn (the פו"ש interval). The drill has squads in contact take turns,
half bounding while half overwatch, and told a holding squad to hold again
each turn; that order spent its cycle, and each squad's chances fell on its
holding turns: told to hold every time, refused every bound. (Not, as
first guessed, a bound snapped back into the cover it stood in: the
bound's end was 50 m ahead each time.) **Fixed** (⚠️ ours, decision 135):
a hold the squad already has is not given again, so its chance is left for
its next bound. The same cures the lock between platoons bounding by
platoon. A first fix — bound at the next chance whatever the turn — was
reviewed out: two squads on one cycle then bounded together, nobody in
overwatch, which none of the figures below can see; a test now holds them
to taking turns.

`jev-sim --scenario telAzekaAssault --opord ref:<plan> --tally --seed 1000
--n 200`, before and after; a difference's ±8.6 at 200.

| Plan | Won before | Won after | Men down after |
|---|---|---|---|
| A | 75.0% | 77.0% | 11.4–10.7 |
| B | 48.5% | 49.5% | 12.8–9.6 |
| D | 50.0% | 53.0% | 12.0–9.1 |

- **Inside the noise everywhere**, one to three points up.
- **Plan A, battle by battle**: 43 of the 200 play differently and 12
  change hands, 7 to the attacker and 5 to the defender. Seed 1053 is one
  of the 7 (held on turn 51 → won on turn 36).
- **A platoon whose every squad ends within 5 m of where it began**: 1
  battle of the 200 before (seed 1053), none after.

**The rest of the drill's holds, the same way** (2026-12-25, the review's
follow-up): three more places told a holding force to hold again every
turn — the main body waiting for H-hour, a squad holding close enough to
assault, the next squad waiting by a house being cleared. All now hold
through the same check. Re-measured as above: A 77.0% → 76.0%, B 49.5% →
50.0%, D 53.0% → 51.5%, inside the noise; on A 15 battles play
differently and 8 change hands (3 to the attacker); still no platoon
stuck. **What it was for barely shows here**: the turns from H-hour to
each squad's first move, over plan A's 1,800 squads, are the same within
one squad (765 → 766 moving on the first turn) — at H-hour the waiting
squads mostly stand within 300 m of their headquarters, where they may
be told every turn. It is for consistency, and for a company that waits
further back.

**The breach squad's holds, the same way** (2026-12-25): it was told to
hold again every turn while its charge was laid and set, and told to hold
in place of a charge refused under fire; one order in two turns, either
left its next order refused — its release to fight when the wait was
out, or its charge once the fire lifted. Now through the same check.
Measured: `scenario-sim --scenario yokneamHouse,yokneamHouseReserve,yokneamUrban
--n 100`, where the breach matters (with `--no-breach` yokneamHouse's
attack wins 84%, not 59%), is the same battle for battle before and
after, as are `interior-sim --houses 20` (the fight inside alone, no
drill) and Tel Azeka's plan A (76.0%, no house breached). Those breach
squads stand within 300 m of their headquarters, where they may be told
every turn; the fix is for one further back, which the tests hold.

## The trigger line, built and measured, 2026-12-24 (decision 134, step 4)

FM 3-90 (2023) para A-85, ATP 3-21.10 (2026) para D-76: crossed by the
assault, it shifts the fires it names to depth (README decision 134, *Step
4, the trigger line*). `jev-sim --scenario telAzekaAssault --opord
ref:<plan> --tl <m short of the objective>[:<weapon>][,…] --tally --n
200`, seeds 1000–1199 and 2000–2199: 400 battles a cell, a difference's
±6.9. Out of time is of 400; men down a battle, attacker–defender.

| Plan, trigger lines | Won | Out of time | Men down |
|---|---|---|---|
| A, none | 72.5% | 1 | 11.6–10.5 |
| A, every weapon, 100 m short | 66.0% | 2 | 12.2–10.5 |
| A, every weapon, 250 m short | 55.0% | 1 | 12.9–10.2 |
| A, the 81s 400 m short and the 60s 200 m short (D-76's echelon) | 56.3% | 1 | 13.2–10.1 |
| B, none | 48.8% | 2 | 13.1–9.6 |
| B, every weapon, 250 m short | 45.3% | 2 | 13.4–9.8 |
| D, none | 47.0% | 3 | 12.2–8.9 |
| D, every weapon, 250 m short | 39.8% | 1 | 12.9–9.1 |
| D, the 81s 400 m short | 44.8% | 1 | 12.8–9.3 |

A third window, seeds 3000–3199 (200 a cell), for the rows near the
noise: A none 70.5%, 100 m short 64.5%, 250 m short 47.0%; D none 45.0%,
250 m short 42.0%. Over the 600 battles: **A −6.3 at 100 m** (71.8% →
65.5%) and **−19.5 at 250 m** (→ 52.3%); **D −5.8 at 250 m** (46.3% →
40.5%); a difference's ±5.6 at 600.

- **The far lines cost, plainly**: on plan A at 250 m, and D-76's
  echelon, which takes the 81s away 400 m out. The near line (A at 100 m)
  and plan D at 250 m are at the edge of the noise over 600; plan B at
  250 m and the 81s alone at 400 m on D are inside it.
- **Men down**: the attacker loses more with every line, by up to 2.0 a
  battle on the third window (A at 250 m); the defender's losses move
  inside a few tenths either way.
- **What it takes away, and what it spares** (`npx vite-node
  tools/tl-trace.ts -- A <m short> 1000 200`: plan A, every weapon, seeds
  1000–1199, the same battles as the tally's first block): BLUE fires
  20.6 missions a battle with no line, 18.3 with one 100 m short and 14.5
  with one 250 m short. Its indirect fire hits 1.42 of RED's men a battle,
  1.35 and 0.94. **It hits 0.01 of its own a battle, with a line or
  without**: the call's own rules (danger close, the guns' lift,
  decisions 63 and 95) already keep the fires off the company's squads.
- Read as: in this battle the line takes the fire off the objective while
  the assault closes, and buys no safety the call does not already give.
  It is a tool for a drawing that wants the fires gone, not a gain; where
  the engine prices near fire to one's own (decision 133's strays are
  small arms), it could be worth more.

## The defence's order, built and measured, 2026-12-24 (decision 128; decision 134, step 4)

The author's ruling: a drawn battle position starts its platoon in it, dug
in; an engagement area takes the defender's registered mortar targets and
holds its fire until the enemy is in it, or across a trigger line (README
decision 134, *Step 4, the defence's order*). `scenario-sim --scenario
telAzekaAssault --browser-attack --defend <order.json> --n 200`, seeds
1000–1199 and 2000–2199: 400 battles a cell, a difference's ±6.9, against
the attacker the browser plays (`ComputerAttacker`). RED's platoon holds
the shoulder at about y 460–520; BLUE starts about y 930. Out of time is of
400, rounded; men down as a share of each side's.

| Defence order | Defender won | Out of time | Attacker won | Men down, attacker / defender |
|---|---|---|---|---|
| none | 42.5% | 4 | 53.5% | 13.0% / 27.5% |
| battle position round its own posts (x 430–680, y 440–540) | 48.5% | 0 | 48.5% | 13.5% / 28.0% |
| engagement area on the slope below (x 400–750, y 580–760) | 34.0% | 2 | 64.5% | 12.0% / 30.0% |
| both | 37.5% | 0 | 60.5% | 12.0% / 30.5% |
| trigger line across the slope (y 650) | 36.0% | 0 | 62.0% | 11.0% / 29.5% |
| battle position on the reverse slope (x 450–680, y 340–430) | 42.0% | 10 | 56.5% | 11.0% / 24.5% |
| reverse slope, with the engagement area | **55.5%** | 8 | 42.0% | 11.0% / 24.5% |

With no order the battles are the same as before the change: `scenario-sim
--n 60 --seed 3000` with the browser attacker's flags gives the same lines
to the digit on both Tel Azeka attacks, and `--browser-attack` the same as
those flags.

- **Where the squads go inside the outline matters as much as the
  outline.** First built, each force took the spot that saw the most of
  the ground watched: the battle position round the posts fell to 26.0%
  and the reverse slope to 24.0%, the forces set on the most exposed
  ground. Spread 100 m apart, the posts' cell fell further, to 15.5% (200
  from 1000, 200 from 2000). Taking, among the spots that see four fifths
  of the best or more, the one nearest the force's own post brought them
  to 34% and 42%; and keeping a force whose post is already inside its
  outline where it is brought the posts' cell to 48.5%, the scenario's own
  layout with the platoon's command group (at y 430, outside the drawn
  outline) moved in behind the squads: +6 over none, inside the noise, so
  the same battle as far as this measures.
- **The hold costs on the forward slope.** Holding every weapon to 200 m
  until the enemy is in the area, the machine guns too, gives up their
  800 m reach at the attacker's scouts on the vantage points: an
  engagement area on the slope below the positions costs 8.5. A trigger
  line there, 6.5 down, is inside the noise (±6.9): it points the same way
  and is not shown. Behind the crest the same area pays 13.5 over the
  reverse slope without it: the positions there see the area and little
  beyond it, and the fire opens all at once on an enemy already in it.
- Read as: the order's choices move the battle both ways, which is what
  they are for; the drawing that pays here is the doctrinal one, a
  position back from the crest and the killing ground in front of it.

### Planned on the brief's direction, 2026-12-25

The author's ruling: the defender's brief gives the direction only, the
likely avenue of approach, never where the enemy stands (README decision
134, *What the defender's brief gives*). Under an order the defence now
plans and fights toward the middle of the edge the brief names (Tel Azeka:
the south edge, x 600, y 1000) where it took the attacker's start line (its
centre about x 640, y 945): about 5° off from the shoulder, and further
away: its battle positions, its mortar targets and alternate positions,
and its drill. The same cells, the same seeds; the columns after the first
are the runs on the brief:

| Defence order | Defender won (start line → brief) | Out of time | Attacker won | Men down, attacker / defender |
|---|---|---|---|---|
| none | 42.5% (unchanged: no order, no brief read) | 4 | 53.5% | 13.0% / 27.5% |
| battle position round its own posts | 48.5% → 48.0% | 0 | 48.0% | 14.0% / 28.5% |
| engagement area on the slope below | 34.0% → 33.5% | 2 | 65.0% | 12.0% / 30.0% |
| both | 37.5% → 35.5% | 0 | 62.5% | 12.0% / 31.0% |
| trigger line across the slope | 36.0% → 36.5% | 0 | 62.5% | 11.5% / 29.5% |
| battle position on the reverse slope | 42.0% → 37.0% | 12 | 61.0% | 10.0% / 24.0% |
| reverse slope, with the engagement area | 55.5% → **47.0%** | 10 | 52.0% | 10.0% / 24.0% |

- The forward-slope cells do not move past the noise. The reverse slope
  loses 5 alone (inside the noise) and 8.5 with its engagement area
  (outside it): level now with the battle position round the posts
  (47% and 48%), +4.5 over none, inside the noise.
- First measured (d9b35a4) with the harness still planning the
  defender's mortars and alternate positions on the true start line, while
  the browser's defender planned them on the brief: the rows with an
  engagement area did not move, since every target is inside the area; the
  three without one moved by half a point to a point and a half (47.5, 35.5, 35.5). The table
  is the run with the two planned alike (0d78314).
- The direction is read through the whole of the defender's drill, not
  one rule: where its squads face (`axisOf`), which way a force
  displaces, the reserve's flank, where reinforcements stand, and in
  planning the rear of the position and the ground watched. A position
  behind the crest sees little beyond its area, so it is the one that
  pays for being faced a little wrong.
- Read as: the cost of planning on what the defender is told rather than
  on the truth, which is what the ruling asks for. A drawn avenue of
  approach in the brief, in place of an edge's middle (⚠️ ours), would
  give some of it back; not built.

## The fire support coordination measures, built and measured, 2026-12-24 (decision 128; decision 134, step 4)

FM 3-09 (2024) appendix B: the restrictive ones refuse a call into or
across them, the permissive ones free the order's fire to take any mark
beyond or inside them (README decision 134, *Step 4, the fire support
coordination measures*). `jev-sim --scenario telAzekaAssault --opord
ref:<plan> --fscm <type>:<m short of the objective>[:<half side>] --tally
--n 200`, seeds 1000–1199 and 2000–2199: 400 battles a cell, a
difference's ±6.9. An area is a square centred that far short, its half
side given. Out of time is of 400; men down a battle, attacker–defender.

| Plan, measure | Won | Out of time | Men down |
|---|---|---|---|
| A, none | 72.5% | 1 | 11.6–10.5 |
| A, coordinated fire line 300 m short | 75.8% | 2 | 11.0–10.0 |
| A, coordinated fire line 150 m short | 75.5% | 2 | 11.1–10.0 |
| A, free-fire area on the objective, half side 150 m | 73.8% | 3 | 11.3–9.9 |
| A, no-fire area on the objective, half side 100 m | 49.8% | 1 | 13.7–10.8 |
| A, restrictive fire line 100 m short | 22.0% | 3 | 16.5–10.0 |
| D, none | 47.0% | 3 | 12.2–8.9 |
| D, coordinated fire line 300 m short | 61.0% | 1 | 11.3–9.2 |

With no measure drawn the battles are the same as before the change: A
from seed 3000, 200 battles, gives the same line to the digit as the
trigger line's run (70.5%, 12.0–10.4, out of time 3). A third window,
seeds 3000–3199, for the coordinated fire line: A 81.5% (none 70.5%), D
58.0% (none 45.0%). Over the 600 battles: **D +13.7** (46.3% → 60.0%)
and **A +5.8** (71.8% → 77.7%, at the edge of ±5.6); men down, the
attacker 12.2 → 11.2 under D and 11.7 → 10.9 under A, the defender within
a few tenths.

- **The coordinated fire line pays**, under D plainly. What it frees
  (`npx vite-node tools/tl-trace.ts -- <plan> 300 1000 200
  coordinatedFireLine`, seeds 1000–1199, the tally's first block): under
  D, BLUE fires 17.2 missions a battle with none and 22.4 with the line,
  hitting 1.01 and 1.26 of RED's men; under A, 20.6 and 23.2, hitting 1.42
  and 1.48. Neither hits its own (0.00–0.01). The doctrine policy fires
  only on sure marks on its plan; past the line it takes marks seen once
  or not sure too, and those missions pin more than they kill.
- **Nearer, or an area on the objective**, A's gain shrinks into the
  noise: the line at 300 m frees the approach's depth as well as the
  objective.
- **The restrictive ones take the fire away**: on the objective, a
  no-fire area costs A 22.7 and a restrictive fire line 100 m short 50.5,
  the attacker losing 2 to 5 men a battle more. They are for protecting
  one's own forces where they are drawn; nothing of BLUE's stands there,
  so the battle pays the price and gets nothing for it. A no-fire area
  still lets the company answer a mark there that fires on its squads,
  which is why it costs less than the line.

## The target reference point, built and measured, 2026-12-24 (decision 134, step 4)

FM 3-90 (2023) para A-84: registered for every tube before the battle,
beside the plan's own points (README decision 134, *Step 4, the target
reference point*). `jev-sim --scenario telAzekaAssault --opord ref:<plan>
--trp <m past the objective>:<m left>[,…] --tally --n 200`, seeds
1000–1199 and 2000–2199: 400 battles a cell, a difference's ±6.9.

| TRPs | Plan A | Plan D | Out of time, A / D (of 400) | Men down a battle, attacker–defender: A / D |
|---|---|---|---|---|
| none, as written | 72.5% | 47.0% | 1 / 3 | 11.6–10.5 / 12.2–8.9 |
| one, 200 m past the objective | 72.3% | 47.5% | 1 / 2 | 11.6–10.4 / 12.1–8.9 |
| that, and 150 m to either side of the objective | 72.0% | 47.5% | 1 / 2 | 11.7–10.4 / 12.1–8.8 |

- **No difference**, in men down and out of time as in wins. A trace
  (`npx vite-node tools/trp-trace.ts -- D 1000 40`: plan D, the three
  TRPs, seeds 1000–1039) says why: of 688 BLUE calls for fire, 636 fall within 100 m
  of the plan's own registered points (the objective, and 90 m to either
  side), and so do the flank TRPs, 60 m from those. Only 9 fall within
  100 m of the one in depth, where an enemy came within 100 m in 19 of the
  40 battles (the reinforcement's way). The plan already registers where
  the company calls fire on this hill.
- Plan D with one TRP and with three win the same number in each block
  (97 and 93 of 200): the flank ones add no ground the plan does not cover.

## The attack-by-fire position, built and measured, 2026-12-24 (decision 134, step 4)

FM 3-90 (2023) paras A-46, B-3: fire from it, never closing, not the
assault's support (README decision 134, *Step 4, the attack-by-fire
position*). `jev-sim --scenario telAzekaAssault --opord ref:<plan> --abf
BLUE-1:<m short>:<m left> --tally --n 200`, seeds 1000–1199 and
2000–2199: 400 battles a cell, a difference's ±6.9. Plans B and D, whose
BLUE-1 is on support: given the attack-by-fire task instead, its position
120 by 80 m centred there, and its support-by-fire position dropped.

| BLUE-1 | Plan B | Plan D | Out of time, B / D (of 400) |
|---|---|---|---|
| on support, as written | 48.8% | 47.0% | 2 / 3 |
| attacking by fire, 300 m short, on the line of attack | 43.2% | 43.8% | 7 / 26 |
| 300 m short, 250 m to the left | 35.0% | 32.2% | 7 / 8 |
| 400 m short | 36.0% | 35.8% | 16 / 19 |

- **It costs where the assault counts on it**: on the line of attack, −5.6
  and −3.3, inside the noise; out on the flank or further back, −11 to −15.
  The assault goes in without waiting for its fire, and the platoon never
  moves up when the objective falls. That is the measure's doctrine (B-3:
  "not done in conjunction with a maneuvering force"), not a fault: a
  platoon that is to support the assault is given support.
- **More battles run out of time**, most on plan D near (26 of 400, against
  3 as written): a spent assault has no one to commit, since this platoon is
  never sent in. Not traced further.
- **Why the flank and the far position cost more than the near one: the
  rifles' reach.** This drill's squads open fire at 300 m
  (`attackFireRange`; 400 m is the plain script's), and only the machine
  guns reach 800 m. Both positions stand about 390 m from the objective. A
  trace in review (plan D, 20 battles from seed 1000) counted BLUE-1's rifle
  squads' shots: 672 on support as written, 529 at 300 m short on the line,
  215 at 250 m left (6 battles with none), 233 at 400 m short. The card now
  says how far each fires.
- Measured before the fix that keeps its breach squad in the position
  (README, *Step 4, the attack-by-fire position*): `telAzekaAssault` has no
  buildings, so the figures are the same.

## The probable line of deployment, built and measured, 2026-12-24 (decision 134, step 4)

ATP 3-21.10 (2026) para 2-170: the support set before the assault crosses it
(README decision 134, *Step 4, the probable line of deployment*). `jev-sim
--scenario telAzekaAssault --opord ref:<plan> --pld <m short of the objective>
--tally --n 200`, seeds 1000–1199 and 2000–2199: 400 battles a cell, a cell's
±5, a difference's ±7. Plans B and D: the two with a support platoon whose
assault waits for it.

| Drawn | Plan B | Plan D |
|---|---|---|
| nothing | 48.8% | 47.0% |
| a line 250 m short | 50.2% | 47.5% |
| 300 m short | 50.2% | 49.2% |
| 400 m short | 50.5% | 45.0% |

- **No measured difference**: from −2.0 to +2.3 points against none. The
  two seed blocks disagree on plan D at 400 m (52.0% and 38.0%), so the
  review played two more, seeds 3000–3199 and 4000–4199, and they were run
  again here with the same result: none 45.0% and 50.5%, the line 53.0% and
  49.0%. **All 800: none 47.4%, the line 400 m short 48.0%** (+0.6 ±4.9).
- 300 m short, seeds 1000–1199 only: plan A 75.0%, plan C 68.0% (each ±6).
  Their assault does not wait for a support set, so the line holds nobody;
  what moves is noise.
- **The first build cost 9 points** (plan D, 400 m: 37.8% against 47.0%):
  the line was also where the order holds the assault for the fires, so the
  commander was asked to lift them with the assault 300 m out, and did.
  Traced on plan D, seeds 1000–1039, 300 m short: 16 wins of 40 against 22
  with none; with the line out of the fires' hold, 21. The hold 200 m short
  for a squad past the line, kept or not, changed no battle there.

## The direction of attack, built and measured, 2026-12-24 (decision 134, step 4)

FM 3-90 (2023) para A-51: a route not deviated from, nobody bypassed (README
decision 134, *Step 4, the direction of attack*). `jev-sim --scenario
telAzekaAssault --opord ref:<plan> --axis <m bent left> --direction [--axis-of
platoon [--axis-spread 1]] --tally --n 200`, seeds 1000–1199 and 2000–2199:
400 battles a cell, a cell's ±5. Measured again after the review's fixes (a
force that leaves its way for an enemy goes at him; a direction bypasses nobody
on the way to an assault position, and binds the axes under it): the axis rows
too, with the same seeds. No cell moved by more than 2 points from the first
measurement, inside the ±7 of a difference.

| Drawn | Plan A | Plan C |
|---|---|---|
| nothing | 72.5% | 71.3% |
| the company's direction, straight | **47.3%** | **54.3%** |
| the company's direction, bent 250 m left | 67.3% | |
| each platoon's direction, meeting at the objective | 65.8% | 61.0% |
| each platoon's direction, side by side | 74.8% | 62.8% |
| *for comparison:* the company's axis, 400 m | 72.3% | 81.0% |
| each platoon's axis, 200 m, meeting | 76.8% | 80.3% |
| each platoon's axis, 200 m, side by side | 84.8% | 81.8% |

- **It is the more restrictive measure, and it costs**: on one straight route
  a company wins 25.3 points less than with nothing drawn on plan A (±6.6)
  and 17.0 less on plan C. Platoons' directions win 10 to 19 points less than
  the same platoons' 200 m axes (each ±6).
- **Side by side on plan A it costs nothing measurable** (+2.3 ±6.1 against
  none); on plan C it does (−8.5 ±6.5).
- **Bending the company's route off the straight line wins 20 points back**
  (plan A, ±6.7). Not traced.
- What doctrine keeps it for — counterattacks, night, infiltration,
  obscuration (A-51) — the scenario has none of. Not measured there.

## The axis of advance, built and measured, 2026-12-23 (decision 134, step 4)

The author's rulings (cards, 2026-12-23; README decision 134, *Step 4, the
axis of advance*): a unit goes to its axis's tail, moves inside its width by
covered ground, leaves it to close on the enemy it assaults, and goes by the
enemies outside it up to the size set.

`jev-sim --scenario telAzekaAssault --opord ref:A [--axis <m bent left>
[--axis-width <m>] [--bypass team|squad]] --tally --seed 1000 --n 200`: the
company's axis, from its front to the objective, its middle bent so far to
the left (negative: right). *Down*: men down a battle, attacker / defender.
A cell's ±7.

| Axis | Width | Gone by | Won | End turn | Down | Out of time |
|---|---|---|---|---|---|---|
| none | — | — | 75.0% | 36 | 11.6 / 10.6 | 0 |
| straight | 400 m | everyone outside | 73.5% | 36 | 9.4 / 10.8 | 2 |
| straight | 400 m | up to a team | 74.0% | 36 | 9.3 / 10.9 | 2 |
| straight | 200 m | everyone outside | 57.0% | 36 | 10.3 / 9.5 | 0 |
| straight | 200 m | up to a squad | 59.5% | 36 | 10.4 / 9.6 | 0 |
| straight | 200 m | up to a team | 58.5% | 37 | 10.6 / 9.6 | 0 |
| straight | 60 m | everyone outside | **40.0%** | 37 | 12.2 / 8.2 | 0 |
| 250 m left | 200 m | everyone outside | 71.0% | 39 | 9.6 / 10.6 | 1 |
| 250 m left | 60 m | everyone outside | 52.5% | 41 | 9.7 / 9.3 | 5 |
| 250 m right | 200 m | everyone outside | 53.5% | 45 | 10.1 / 9.0 | 1 |
| *seeds 2000–2199:* none | — | — | 70.0% | 37 | 11.5 / 10.3 | 1 |
| straight | 400 m | everyone outside | 71.0% | 36 | 10.0 / 10.5 | 1 |
| straight | 200 m | everyone outside | 53.5% | 37 | 10.4 / 9.4 | 1 |
| straight | 60 m | everyone outside | **43.0%** | 39 | 11.2 / 8.1 | 1 |

- **Width decides it.** At 400 m an axis costs nothing measurable. At 60 m,
  the chart's default when this was measured, the whole company (some 540 m wide where it
  starts) goes up one lane and loses two wins in five to nearly half. The
  same on both blocks of seeds.
- **Part of it is seen: at 60 m the men are in each other's line of fire.**
  Of the assaulting forces' turns within 350 m of an enemy (25 battles, an
  ad hoc script not in the repo), a clear shot at one: none drawn 60%, 60 m
  49%, 200 m 65%, 400 m 67%; every shot masked by friends: 8%, 16%, 7%, 3%.
  It does not explain the 200 m row, which is not traced.
- **The bypass size makes no measured difference**: at one width the cells
  are within 3 points of each other. It does change who may be bypassed. Of
  the 700 defending forces of seeds 1000–1099, by where they start, a
  straight 200 m axis goes by 333 with no size set, 178 up to a squad and
  100 up to a team; at 400 m, 117, 95 and 93.
- **So the chart's default is 400 m for a company axis** (the author, the same
  day), and `--axis-width` with it: the 60 m rows now need `--axis-width 60`.
- **Forces stay on it.** Measured before the review's fixes, over 25 battles at each of four axes, by an ad hoc
  script (not in the repo): 19,318 force-turns on the axis, 107 off it with
  an enemy within 260 m, 170 off it fallen back or broken, 36 otherwise. Of
  the last kind, the one traced was a squad's base of fire that had routed,
  rallied and stood where it was, as that drill does with no axis.
- **Nothing drawn is as before**: `jev-sim --opord parity --seed 1000
  --n 20`, 8 of 8 the same.
- Only plan A was measured here, and only the company's axis; the platoons'
  and the squads' are below.

### Target reference points and a sector of fire in the defence, 2026-12-25

The defence's order now carries out up to three drawn target reference
points (registered for every tube after the plan's final protective fire
and priority target; the plan keeps five) and a drawn sector of fire a
platoon (README decision 134, step 4). Measured with
`scenario-sim --browser-attack --defend`, Tel Azeka, 400 battles a cell
(seeds 1000 and 2000, 200 each), the battle position on the reverse slope
as the base. The three points at (600, 820), (480, 860), (720, 860), down
the approach below the engagement area; the sector is RED-A's, over the
engagement area:

| Defence order | Defender won | Out of time | Attacker won | Men down, attacker / defender |
|---|---|---|---|---|
| battle position on the reverse slope | 37.0% | 12 | 61.0% | 10.0% / 24.0% |
| … with three target reference points | 37.5% | 6 | 61.0% | 10.5% / 24.0% |
| … and an engagement area below it | 47.0% | 10 | 52.0% | 10.0% / 24.0% |
| … and the area, with three target reference points | 44.0% | 14 | 53.5% | 10.5% / 24.5% |
| … and the area, with RED-A's sector over it | 45.0% | 10 | 53.5% | 10.0% / 24.0% |

- None of them moves the defender past the noise (±6.9 points at 400).
  Three points in place of the plan's own targets 3–5 (dead ground in
  the area, by `planDefenderFires`) cost 3 points, inside the noise: the
  plan's targets are at least as good as these hand-placed ones. A
  player's points pay where they know the ground better than the plan,
  which this cell does not test.
- A sector over the area changes little. Not probed why; a likely
  reason is that RED-A's squads on the reverse slope see little outside
  it, so the primary is mostly what they would have fired on anyway.

### A platoon's and a squad's axis, measured 2026-12-23

`--axis 0 --axis-of <platoon|squad|a unit> [--axis-width <m>] [--axis-spread
<0 to 1>] --tally --n 200`: each such unit's own straight axis from its own
front, none for the company. *Meet*: they all end at the objective (spread
0). *Side by side*: they end as far apart as they start (spread 1), so the
outer platoons' end some 210 m to the side of the objective and the outermost
squads' some 280 m, and from there each force is free. A squad here is any
force of a platoon but its headquarters, the machine gun teams included.
Seeds 1000–1199 and 2000–2199, 400 battles a cell (±4); the cells marked *
have 3000–3199 and 4000–4199 too, 800 battles (±3).

| Whose axis | Width | Plan A: meet | Plan A: side by side | Plan C: meet | Plan C: side by side |
|---|---|---|---|---|---|
| none | — | 72.1%* | — | 71.3% | — |
| each platoon's | 60 m | 72.1%* | 69.3% | 62.5% | 62.0% |
| each platoon's | 120 m | 77.5%* | 74.8% | | |
| each platoon's | 200 m | 78.5%* | 84.3% | 79.8% | 80.5% |
| each platoon's | 300 m | 76.8% | 83.0% | | |
| each squad's | 60 m | 75.0% | 85.3% | 76.3% | 79.0% |
| each squad's | 120 m | 76.8% | 82.8% | | |
| BLUE-2's alone | 60 m | 73.8% | — | | |
| BLUE-2's alone | 200 m | 70.8% | — | | |
| the company's | 400 m | 72.3% | — | 81.3% | — |

The margin of a difference between two cells is wider than a cell's: ±6, and
±4 between two marked *. The marked cells were given their second 400
battles because on the first 400 the gain of 200 m over 60 m where plan A's
arrows meet, 5.5, was inside its ±6.

- **A platoon's axis does better at 200 m than at 60 m**: by 6.4 (±4.2) and
  15.0 points on plan A, meeting and side by side, and by 17.3 and 18.5 on
  plan C. A platoon starts about 140 m wide. 300 m, on plan A, is no better
  than 200 m.
- **At 60 m platoons' axes gain nothing over none on plan A, and lose some 9
  points on plan C.** At 200 m they gain 6 to 12 on both.
- **120 m does as well as 200 m where the arrows meet** (1.0 ±4.1 between
  them); side by side 200 m is better by 9.5. Plan A only.
- **So a platoon's axis is 200 m wide unless set** (the author, the same day),
  in `--axis-of` too: the platoons' and BLUE-2's 60 m rows now need
  `--axis-width 60`.
- **A squad's 60 m is wide enough**: 120 m is within the noise of it, on
  plan A.
- **Arrows side by side beat arrows that meet on plan A only**: by 6 to 10
  points for platoons at 200 and 300 m and for squads. Not for platoons at 60
  or 120 m, and on plan C no difference is seen.
- **The company's 400 m axis gains 10 points over none on plan C**, where on
  plan A it makes no difference.
- **One platoon's axis alone makes no measured difference** at either width
  (plan A).
- Not traced: why width matters to a platoon, or side by side to plan A. Not
  measured: a unit's axis inside its company's, bent axes, other plans.

## The phase line, built and measured, 2026-12-23 (decision 134, step 4)

The author's rulings (cards, 2026-12-23; README decision 134, *Step 4, the
phase line*): crossing is reported and nobody stops, unless a halt is set
on the line; four things may release it.

`jev-sim --scenario telAzekaAssault --opord ref:A [--pl <m> [--hold
<release>]] --tally --seed 1000 --n 200`: `--pl m` draws the line square
to the line of attack, m metres ahead of the company's foremost force.
*Down*: men down a battle, attacker / defender. A cell's ±7.

| Line | Halt | Won | End turn | Down | Out of time |
|---|---|---|---|---|---|
| none | — | 75.0% | 36 | 11.6 / 10.6 | 0 |
| 300 m | none, reported only | 75.0% | 36 | 11.6 / 10.6 | 0 |
| 300 m | every assaulting platoon is up | 74.0% | 36 | 11.6 / 10.7 | 1 |
| 300 m | the enemy in sight | 75.5% | 36 | 11.6 / 10.6 | 0 |
| 300 m | the commander's word, the turn after | 76.0% | 36 | 11.7 / 10.6 | 0 |
| 300 m | turn 30 | 77.0% | 36 | 11.6 / 10.7 | 0 |
| 150 m | every assaulting platoon is up | 72.5% | 37 | 11.2 / 10.8 | 1 |

- **A halt neither pays nor costs on this ground**: every cell is inside
  the ±7. Plan B and the other plans are not measured.
- **At 300 m the halt often never bites.** Traced with "every platoon is
  up": in 110 of the 200 battles there was no halt; in 35 the company
  halted and was released (median wait 2 turns, longest 8); in 55 it was
  still halted when the battle ended.
- **The one battle out of time is seed 1053**: BLUE-1's three squads,
  unhurt, never leave where they began, so the others wait for them from
  turn 42 to 60. They do not leave it with nothing drawn either (one
  battle of the 200): a fault of the drill from before, not looked into
  further here.
- **Nothing drawn is as before**: `jev-sim --opord parity --seed 1000
  --n 20`, 8 of 8 the same.

## The line of departure, built and measured, 2026-12-09 (decision 134, step 4)

The author's rulings (cards, 2026-12-09; README decision 134, *Step 4*):
before H-hour the main body waits behind a drawn LD, in the nearest dead
ground behind it where the form says dead ground; a platoon given a PD
waits there; moving up is crossing.

`jev-sim --scenario telAzekaAssault --opord ref:<plan> [--ld <m>] --tally
--seed 1000 --n 200`: `--ld m` draws a 900 m LD square to the line of
attack, m metres ahead of the company's foremost force. *Down*: men down
a battle, attacker / defender. A cell's ±7.

| Plan | LD drawn | Won | End turn | Down |
|---|---|---|---|---|
| A calibrated | none | 75.0% | 36 | 11.6 / 10.6 |
| A calibrated | at the company's front | 65.5% | 34 | 11.4 / 10.1 |
| A calibrated | 50 m ahead | 61.5% | 32 | 11.8 / 9.7 |
| A calibrated | 150 m ahead | **39.5%** | 25 | 11.8 / 8.1 |
| B deliberate | none | 48.5% | 35 | 12.8 / 9.6 |
| B deliberate | 150 m ahead | **32.0%** | 26 | 13.7 / 8.8 |

- **The further forward the line, the worse — and it is the ruling
  working, not a fault.** The main body moves up to the line before
  H-hour. At 150 m it waits some 250 m from the defence, in its sight:
  dead ground is judged from where the plan puts the enemy, not where he
  is. On seed 1003 it lost 13 men while held and the company broke on
  turn 12; with no LD nobody was hit before H-hour. At the front the
  east platoon only starts its attack 40–110 m nearer the enemy's flank,
  and still loses 10 points. Moving up costs the same way (A + move-up
  61.0%, step 2's table).
- **A first build stacked squads on the same waiting places** (three on
  one spot): 41.5% at 150 m. Spread 15 m apart, 39.5% — inside the ±7:
  stacking was not the cause.
- **Put to the author** with these figures (2026-12-09): **kept as
  ruled** — where the LD is drawn is the player's choice, as the
  assault position is. On this ground a drawn LD never pays; on ground
  with dead ground forward of the start it may.
- **The PD is not measured**: no reference plan gives one, and a PD's
  place is the player's.
- **Nothing drawn is as before**: `jev-sim --opord parity --seed 1000
  --n 20`, 8 of 8 the same.

## The drawn measures, built and measured, 2026-12-08 (decision 134, step 2)

The author's rulings (cards, 2026-12-08; README decision 134, *Step 2*):
the battle reads the drawn form of the measures it already carried out —
the boundary by its two sides, the limit of advance and the final
coordination line as lines, checkpoints as a route, the assault position
gone by on the way in, the support-by-fire position stayed inside, the
objective and a sector of fire as their outlines.

**Nothing drawn is as before**: `jev-sim --opord parity --seed 1000 --n
20`, the eight reference plans as orders against their `--rule` form,
question by question — 8 of 8 the same.

`jev-sim --scenario telAzekaAssault --opord ref:<plan> [--drawn] --tally
--seed 1000 --n 200`, the reference drill, the scenario's own three to
one. *Drawn*: on each seed's ground the order's form is drawn on the
chart as "התחל מהצעות המשחק" draws it (`drawSuggestions`), and the order
is made of that. `--tally` plays each battle once, about a quarter of a
second (the logged run replays the battle for every question). *Down*:
men down a battle, attacker / defender.

| Plan | As written | End turn | Down | Drawn beside the objective | Form drawn | End turn | Down | Change |
|---|---|---|---|---|---|---|---|---|
| A calibrated | 75.0% | 36 | 11.6 / 10.6 | — | 75.5% | 36 | 11.6 / 10.7 | +0.5 |
| C hasty | 68.0% | 31 | 12.6 / 10.1 | — | 68.0% | 31 | 12.6 / 10.0 | 0 |
| A + flank | 60.0% | 40 | 10.2 / 9.3 | checkpoint | 58.5% | 38 | 10.8 / 9.4 | −1.5 |
| B deliberate | 48.5% | 35 | 12.8 / 9.6 | final coordination line | 47.5% | 36 | 12.9 / 9.8 | −1.0 |
| D flank | 50.0% | 38 | 12.1 / 8.9 | final coordination line, checkpoint | 48.5% | 39 | 12.8 / 8.7 | −1.5 |
| E fire-heavy | 47.0% | 45 | 12.6 / 9.4 | final coordination line | 42.0% | 45 | 13.0 / 9.2 | −5.0 |
| A + move-up | 61.0% | 30 | 11.6 / 10.0 | assault position | 49.5% | 37 | 11.3 / 8.6 | **−11.5** |
| B + move-up | 42.5% | 31 | 13.7 / 9.8 | final coordination line, assault position | 46.5% | 37 | 12.8 / 9.3 | +4.0 |

- **Seven rows of eight are inside a cell's ±7.** The objective's ring
  (100 m, the drill's own `nothingWithin`) and a checkpoint at the
  flank's place are the form's by another name. The final coordination
  line leans worse (−1, −1.5, −5): it is a line on the ground 200 m short
  of the enemy's briefed place, where the form's tick holds each squad
  200 m from the nearest enemy it knows of — the author's ruling, not a
  place to tune.
- **The assault position is outside it, and it is the meaning that
  changed, not the place.** Under A nothing holds the assault, so the
  squads only go by the drawn ring (40 m round the last cover) on the way
  in, where the form moved the company up to it before H-hour; the attack
  ends seven turns later and a quarter fewer win. (A with no assault
  position at all: 75.0%.) Under B the hold makes the ring where the
  squads wait, and nothing is lost. Put to the author with these figures
  (2026-12-08): **the form's "move up" stays in force beside a drawn
  position** — the drawing says where, the form when. This table is the
  build before that ruling.
- **The ruling built (the same day), the two move-up plans again**: the
  company moves up into the drawn ring when the form says, and assaults
  from there.

  | Plan | As written | Form drawn, before the ruling | Form drawn, the ruling built |
  |---|---|---|---|
  | A + move-up | 61.0%, end 30, 11.6 / 10.0 | 49.5%, end 37, 11.3 / 8.6 | 48.5%, end 31, 11.6 / 9.0 |
  | B + move-up | 42.5%, end 31, 13.7 / 9.8 | 46.5%, end 37, 12.8 / 9.3 | 44.5%, end 31, 13.5 / 9.5 |

  (D 48.5%, A + flank 58.5% and A 75.5% with their forms drawn, and the
  parity of 8 of 8, are unmoved by it.) **The time is the form's again —
  the attack ends on turn 31, not 37 — but under A the wins are not**:
  48.5% against the form's 61.0%. What is left is the place: the form
  gives each squad its own dead ground short of the enemy, the button
  one ring of 40 m round the last cover for the whole company. The ring
  alone, wider (A + move-up, 200 battles each, a scratch harness not
  kept in the repo; its 40 m row and its as-written row give the table's
  48.5% and 61.0%):

  | The drawn assault position's radius | Wins | End turn | Down | The attacker's men down to its own fire, a battle |
  |---|---|---|---|---|
  | 40 m (the button's) | 48.5% | 31 | 11.6 / 9.0 | 3.85 |
  | 80 m | 48.0% | 32 | 11.1 / 9.3 | 3.33 |
  | 120 m | 54.0% | 33 | 11.0 / 9.7 | 3.09 |
  | 160 m | 57.0% | 34 | 11.1 / 9.9 | 2.70 |
  | the form's own (no drawing) | 61.0% | 30 | 11.6 / 10.0 | 2.49 |

  A ring wide enough to spread the company wins back most of it (160 m
  is inside the form's ±7) and the attacker's losses to its own fire
  fall with it: **the small ring crowds the company**. One plan, one
  window of seeds.
- **The author, shown that table, asked what doctrine says of the
  size.** Nothing: an assault position is "a covered and concealed
  position short of the objective" (FM 3-90 para A-44), "normally the
  last covered and concealed position before reaching the objective"
  (ATP 3-21.8 para 7-113), there may be several ("assault position(s)",
  ATP 3-21.10 para 2-172), and a force halted in one "deploys into
  covered positions" (the same; FM 3-90 para 5-71). Ruled (card,
  2026-12-08): **the button outlines the covered ground** — the place
  the form's own move-up would give each squad from where it starts, and
  the least outline without a dent 30 m clear of each. On Tel Azeka that
  is anything from about 80 × 110 m to 410 × 230 m, by the seed's ground
  (seeds 1001 and 1000).

  | Plan | As written | The 40 m ring | The covered ground outlined |
  |---|---|---|---|
  | A + move-up | 61.0%, end 30, 11.6 / 10.0 | 48.5%, end 31, 11.6 / 9.0 | **65.0%**, end 31, 11.5 / 10.4 |
  | B + move-up | 42.5%, end 31, 13.7 / 9.8 | 44.5%, end 31, 13.5 / 9.5 | 40.0%, end 33, 13.4 / 9.9 |

  Both are inside the form's ±7 (+4.0, −2.5): **the drawn assault
  position now plays as the form's own move-up does.** Parity with
  nothing drawn: 8 of 8 (the move-up's own rule was lifted out to be
  shared, unchanged). The other plans draw no assault position and were
  not run again. A wider outline also counts a squad as "at the line"
  sooner (anywhere inside it is short of the hold), which is in these
  figures.
- **A support-by-fire position is not shown to pay on this ground.** The
  suggestions drew one at first — a ring of 60 m on the line of attack,
  220 m from the objective — and it alone cost a supporting plan 11 to
  13 points (B 48.5 → 35.5, D 50.0 → 37.5, B + move-up 42.5 → 31.5).
  Plan B, one measure at a time (200 battles each):

  | Plan B, drawn | Wins |
  |---|---|
  | nothing (as written) | 48.5% |
  | the objective only | 48.0% |
  | the final coordination line only | 47.5% |
  | the support-by-fire ring only | 37.0% |
  | everything but the ring | 47.5% |
  | everything but the line | 37.0% |
  | the ring 340 m back on the line of attack | 42.5% |
  | the ring at the ground's best view of the objective, 150–300 m | 44.0% |
  | the ring 260 m back (40 m radius); 140 m to a side; 100 m radius | 42.0%; 40.5%; 41.0% |

  (The last row was run before the fix that keeps a supporting platoon
  on a taken objective; the two above it after, on a scratch harness not
  kept in the repo.) One battle traced (B, seed 1000): the ring pulled
  the machine-gun teams in from about 400 m to 260 m — one was wiped out
  — and the squads 30–40 m closer, and the platoon then broke contact to
  348 m. The drill's own base of fire stops each squad where it first has
  the enemy in reach and in sight, its machine guns far back; a single
  outline gathers them. So **the button draws none**, and every placement
  tried is below no position at all (the best two inside the noise): a
  player-facing choice with no way shown to pay. Open for the author.
- **Not measured**: a boundary, a limit of advance or a sector drawn (the
  reference plans have none: their geometry is tested to be the form's,
  and one battle with a drawn boundary to be the same battle, request for
  request); a second window of seeds; two to one; any ground but Tel
  Azeka.

Every number here is ours and tentative:

| What | Value | Where |
|---|---|---|
| The suggested objective, a ring | 100 m radius | `SUGGESTED.objectiveM` (`orderForm.ts`) |
| The suggested assault position: clear of each squad's covered place | 30 m | `SUGGESTED.assaultMarginM` |
| …and where the ground gives no squad a place, a ring | 40 m radius | `SUGGESTED.assaultPositionM` |
| A suggested line, each way from the line of attack | 400 m | `SUGGESTED.lineHalfM` |
| Places inside an outline: the grid, and in from the edge | 20 m, 12 m | `spotsInside`, `SPOT_MARGIN_M` (`polyline.ts`) |
| Squads apart in a drawn position | 15 m | `DRAWN_POST_GAP_M` (`drill.ts`) |
| A squad is at its place | within 10 m, inside the outline | `DRAWN_POST_REACHED_M` |
| A checkpoint is passed | within 60 m (the form's axis point's) | `VIA_PASSED_M` |
| Held at the drawn final coordination line | within 30 m short of it | `HELD_AT_LINE_M` (`orderTask.ts`) |
| Stopped short of a drawn line | 5 m (the form's limit's) | `LOA_SHORT_M` |
| A move toward a bent line is walked | 5 m a step, 16 to 1,024 steps | `SHORT_STEPS_LEAST`, `SHORT_STEPS_MOST` |
| The least line, the least outline | 1 m, 1 m² | `MIN_LINE_M`, `MIN_GROUND_M2` (`polyline.ts`) |
| The most spots searched in one outline | 4,000 | `MAX_SPOT_GRID` |
| The furthest a drawn point may be | 100 km | `MAX_DRAWN_COORD_M` (`order.ts`) |
| A thin outline's middle: the grid, the hair inside an edge | 10 m; 0.25 m, then 0.02 m | `middleOf` |

## Friendly fire and masked fire, built and measured, 2026-11-25 (decision 133)

The author's rulings (two rounds of cards): a small-arms miss can hit a
friend within 50 m of the target or 10 m of the line of fire; a friend
within 10 m of the line, short of the target, masks it (no shot), unless
the fire passes well over its head; the drill never fires through its own
men but takes the risk beside the line; the player is warned and decides;
friends fighting inside are at risk behind the walls; the assault gate
counts only the enemy's suppression of us.

**Off is off**: `--no-friendly-fire` matches the previous commit
(`af7e5c5`, run in a worktree) seed by seed in every cell (the HEAD runs
cover 95–147 of the 200 seeds each; all of them match), and its rows are
decision 132's *none* rows to the decimal.

`jev-sim --rule <variant> [--no-friendly-fire] [--boundary …] [--sectors …]
--seed 1000 --n 200`, the reference drill, about fifteen minutes at six
jobs, on the code as committed (after four review rounds). *Split*: as in
decisions 131–132 (A: BLUE-1 west, BLUE-2 east; B at 3:1: BLUE-2 west,
BLUE-3 east; B at 2:1: BLUE-1 west, BLUE-2 east). *Own men* is the
attacker's men put out of the fight by its own small arms, a battle (the
defender's is 0.00–0.01 in every cell: it stands still, nobody in front of
it). *Changed*: battles differing at all from the cell's control row.

| Ratio | Plan | Friendly fire | Measure | Attacker wins | Draws | Attacker lost | Defender lost | Own men | Changed |
|---|---|---|---|---|---|---|---|---|---|
| 3:1 | A | off | none | 76.0% | 0.5% | 14.9% | 51.6% | — | — |
| | | on | none | 75.0% | 1.5% | 18.4% | 50.3% | 2.52 | 200 of 200 |
| | | on | boundary split | 74.5% | 2.5% | 17.7% | 50.4% | 2.35 | 164 |
| | | on | sectors split | 75.0% | 4.0% | 18.3% | 50.6% | 2.58 | 121 |
| | B | off | none | 61.5% | 0.5% | 20.0% | 46.7% | — | — |
| | | on | none | 48.5% | 0.0% | 22.7% | 44.1% | 2.38 | 199 |
| | | on | boundary split | 56.0% | 0.5% | 21.8% | 45.6% | 1.69 | 199 |
| | | on | sectors split | 49.5% | 0.0% | 22.6% | 44.1% | 2.44 | 23 |
| 2:1 | A | off | none | 46.0% | 2.0% | 23.1% | 42.7% | — | — |
| | | on | none | 36.0% | 1.0% | 25.8% | 36.6% | 2.13 | 189 |
| | | on | boundary split | 32.5% | 2.5% | 26.0% | 37.9% | 1.85 | 184 |
| | | on | sectors split | 37.5% | 1.0% | 25.5% | 37.6% | 2.04 | 129 |
| | B | off | none | 39.5% | 1.5% | 25.1% | 39.6% | — | — |
| | | on | none | 29.0% | 1.0% | 27.4% | 34.9% | 1.36 | 193 |
| | | on | boundary split | 25.5% | 1.0% | 27.9% | 34.3% | 1.30 | 95 |
| | | on | sectors split | 35.5% | 0.5% | 25.9% | 36.1% | 1.27 | 128 |

(*Changed* for the *on / none* rows is against *off*; for the measures,
against *on / none*.)

- **The rule costs the attack, beyond the noise in three cells of four**:
  wins −1 (A 3:1, noise), −13 (B 3:1), −10 (A 2:1), −10.5 (B 2:1); the
  attacker loses 2.3–3.5 points more of its men, the defender 1.3–6
  points fewer. Its own small arms put 1.3–2.6 of the attacker's men out
  of a battle — roughly a fifth of what it loses — on our tentative stray
  chances (0.05 at the target, 0.10 on the line), which the author kept
  for now having seen this (2026-11-25). Masked shots and strays
  are not separated here.
- **Boundaries now save men in one cell, and lean better there**: under
  B at 3:1 split lanes cut own men 2.38 → 1.69 and win +7.5 (at the edge
  of a cell's ±7); elsewhere they cut own men by 0.06–0.28 and lean worse
  (−0.5, −3.5, −3.5), inside the noise. The tradeoff decision 132 left
  open now exists, but this table does not settle it.
- **Sectors change little**: own men within 0.1 of none; wins 0 to +6.5
  (B 2:1), inside the noise.
- Not re-run on a disjoint window.

## Boundaries, built and measured, 2026-11-25 (decision 132)

The author's rulings (two rounds of cards, FM 3-90 (2023) para A-16): a
line along the line of attack from the start line to 100 m short of the
objective; each platoon west, east or none; no move or assault across;
fire across only with no friend within 50 m of the target or 10 m of the
line of fire; a platoon the line holds back asks to have it redrawn, and
a grant moves it for the platoon and its neighbours.

**Off is off**: the no-boundary cells (A at 3:1 and 2:1) match the
previous commit (`6bd8d13`) seed by seed; B's are the sectors' table's.

`jev-sim --rule <variant> [--boundary …] [--boundary-requests grant]
--seed 1000 --n 200`, the reference drill, about twelve minutes at six
jobs, on the code of fd29a1a (after the review's fixes). *Split*: the
first two assaulting platoons west and east (under A at 3:1 the third
has none); *one lane*: every platoon west. *Changed*: battles whose
result differs at all from the same seed without a boundary.

| Ratio | Plan | Boundary | Requests | Attacker wins | Draws | Attacker lost | Defender lost | Changed | Asked | Granted (partly) / blocked |
|---|---|---|---|---|---|---|---|---|---|---|
| 3:1 | A | none | | 76.0% | 0.5% | 14.9% | 51.6% | — | | |
| | | split | refused | 81.0% | 0.5% | 14.0% | 51.6% | 145 | 244 | |
| | | split | granted | 79.0% | 1.0% | 14.3% | 51.3% | 146 | 254 | 151 (74) / 103 |
| | | one lane | refused | 74.5% | 2.0% | 17.0% | 50.0% | 200 | 887 | |
| | B | none | | 61.5% | 0.5% | 20.0% | 46.7% | — | | |
| | | split | refused | 64.0% | 0.5% | 19.1% | 48.0% | 197 | 267 | |
| | | split | granted | 63.5% | 1.0% | 19.5% | 47.5% | 198 | 316 | 223 (81) / 93 |
| 2:1 | A | none | | 46.0% | 2.0% | 23.1% | 42.7% | — | | |
| | | split | refused | 42.5% | 1.5% | 24.1% | 41.7% | 186 | 293 | |
| | | split | granted | 42.5% | 1.5% | 24.2% | 41.6% | 185 | 294 | 8 (6) / 286 |
| | | one lane | refused | 42.0% | 1.0% | 24.3% | 40.9% | 196 | 378 | |
| | B | none | | 39.5% | 1.5% | 25.1% | 39.6% | — | | |
| | | split | refused | 39.0% | 0.5% | 24.6% | 39.6% | 89 | 109 | |
| | | split | granted | 40.0% | 1.0% | 24.2% | 40.1% | 89 | 113 | 28 (27) / 85 |

- **Every row is inside a cell's ±7, so the table separates nothing.**
  Split lanes lean better at 3:1 (A +5, B +2.5, a point fewer of the
  attacker's men lost) and a little worse under A at 2:1 (−3.5, a point
  more lost); every platoon in one lane leans worse at both ratios (wins
  −1.5 and −4, men lost +2.1 and +1.2). Not re-run on a disjoint window.
- **Not shown to be dominated, and no way to pay shown either.** With no
  fire that hits friends (decision 128's "later"), the rule against firing
  across saves nobody and only costs targets; a lane's only possible
  benefit is the dispersion decision 128 named, and nothing here isolates
  it. The tradeoff is open for the author. (Since decision 133 small
  arms do hit friends: see *Friendly fire and masked fire*, above.)
- **Granting changes nothing measurable.** At 2:1 nearly every grant is
  blocked (286 in 294): with two platoons abreast the neighbours stand
  where the line would have to go.
- **How often a player is stopped**: 0.55–1.6 requests a battle with
  split lanes, 1.9 (2:1) to 4.4 (3:1) with every platoon in one lane (it
  keeps wanting across).

## Sectors of fire, built and measured, 2026-11-25 (decision 131)

The author's rulings (three cards, FM 3-90 (2023) paras A-83 and A-16): a
sector is a half of the objective, split by the line of attack; fire
shifts to the other half when nothing in the primary is in reach; a force
fired on shoots back wherever its firer is.

**Off is off**: the four cells without sectors (plans A and B at 3:1 and
2:1) were run on `HEAD` (f5012f8, a clean worktree) and on the new code
and came out identical seed by seed — every battle's line the same.

`jev-sim --rule <variant> [--sectors …] --seed 1000 --n 200`, the
reference drill, about ten minutes at six jobs, on the code of 7e17b72
(the sectored rows re-run after the review's last fix: a half with nothing
in reach leaves the other whole). A is the calibrated
plan (every platoon assaults), B the deliberate one (BLUE-1 a base of
fire, its sector left whole). *Split* gives the first two assaulting
platoons west and east (the third, at 3:1 under A, keeps the whole);
*mass* gives every platoon the west. *Changed* is the battles whose result
differs at all from the same seed without sectors.

| Ratio | Plan | Sectors | Attacker wins | Draws | Attacker lost | Defender lost | Turns | Changed |
|---|---|---|---|---|---|---|---|---|
| 3:1 | A | none | 76.0% | 0.5% | 14.9% | 51.6% | 36 | — |
| | | split | 76.5% | 2.0% | 15.4% | 52.0% | 37 | 116 |
| | | mass west | 76.5% | 2.5% | 15.5% | 52.5% | 36.5 | 93 |
| | B | none | 61.5% | 0.5% | 20.0% | 46.7% | 36 | — |
| | | split | 60.5% | 1.0% | 20.2% | 46.6% | 36 | 29 |
| 2:1 | A | none | 46.0% | 2.0% | 23.1% | 42.7% | 38 | — |
| | | split | 46.0% | 2.0% | 23.7% | 43.6% | 37 | 134 |
| | | mass west | 48.0% | 1.5% | 23.1% | 43.6% | 37 | 119 |
| | B | none | 39.5% | 1.5% | 25.1% | 39.6% | 39 | — |
| | | split | 41.0% | 1.0% | 24.8% | 39.9% | 39 | 138 |

- **The sector acts, and nothing it does reaches the outcome.** It changes
  15% to 69% of the battles, shot by shot (in the test's three battles a
  platoon ordered east put 50% of its fire there, against 34% with none),
  yet every row is within two points of its control in wins and a point in
  losses — inside a 200-battle cell's ±7. Draws at 3:1 under A go from 0.5%
  to 2–2.5% (one draw to four or five), also inside the noise. Split, mass and none are level:
  **no setting is dominated**, and none is worth anything measurable.
- **Why is not probed.** Two readings, neither tested: return fire comes
  first whatever the sector (half of the ordered platoon's fire still went
  into the other half in the test's battles); and the enemy on Tel Azeka
  is one platoon on one position, so fire spread or massed meets about the
  same men. If it is the second, a defence in depth, or a second position
  the sectors would cover, is where decision 128's tradeoff has something
  to act on — as with the limit of advance.

Ours (⚠️): an enemy within assault reach engaged whatever its half; the
drill's arc kept only as a tie-break for a sectored platoon; the line
drawn 400 m each way (`SECTOR_LINE_M`).

## The far side and the limit of advance, built and measured, 2026-11-23 (decision 130)

The author's rulings (three cards, after doctrine was read: ATP 3-21.10
(2026) paras 2-181 and 2-3, FM 3-90 (2023) para A-53): the trained drill
crosses to the far side of the objective and holds there, firing at what
withdraws, never following; the untrained drill keeps chasing, and an LOA
stops it; with an LOA one fresh squad goes out to it.

**Before** is `HEAD` (6c1b34c), run from a clean checkout; **after** is
the same windows on a frozen copy of the tree committed (after the
review's five rounds). 200 battles a window, the reference drill;
`--no-far-side` on the new code reproduces `HEAD` digit for digit on
telAzekaAssault and telAzekaAssault2, both windows, so off is off.

| Scenario | Window | Attacker wins | Defender wins | Draws | Turns |
|---|---|---|---|---|---|
| telAzekaAssault | 1000 | 72% → 72% | 27% → 27% | 1% → 1% | 15 → 15 |
| | 2000 | 71% → 70% | 26% → 28% | 3% → 3% | 15 → 15 |
| telAzekaAssault2 | 1000 | 26% → 26% | 74% → 74% | 1% → 1% | 13 → 13 |
| | 2000 | 29% → 28% | 69% → 70% | 3% → 3% | 13 → 13 |
| yokneamHouse | 1000 / 2000 | 78% / 77%, unchanged | | | 3 |
| yokneamHouseReserve | 1000 | 50% → 50% | 44% → 44% | 6% → 7% | 6 → 6 |
| | 2000 | 48% → 44% | 45% → 47% | 7% → 9% | 6 → 6 |
| yokneamIllit | 1000 / 2000 | 9% / 10% → 8% / 11% | | | 13 |

**The reference plans** (`jev-sim --rule`, 100 battles from seed 1000):
3:1 median 63.5% → 64%, 2:1 37% → 36.5%; no plan moves more than 3
points (D flank 50% → 53% at 3:1).

- **Little moves, and that is the finding.** A battle ends when a side
  breaks, and on these scenarios the defence nearly always breaks before
  the company has seized the objective: the far side only plays where it
  holds on (yokneamHouseReserve's reserve). A seed-by-seed probe there
  found the one battle in 60 that changed parting from `HEAD` on the turn
  the objective was seized (three squads consolidating in place before,
  crossing now).
- **The limit of advance changes nothing measurable today**: no LOA, 100 m
  and 300 m give the same row on telAzekaAssault, telAzekaAssault2 and
  yokneamHouse, and a point apart on yokneamHouseReserve (window 1000:
  50% / 50% / 49%). The untrained drill chases no further with an LOA at
  200 m than without one on either tel window (33% and 8%, identical
  rows): the battle is over before anyone reaches the line. So decision
  128's "an LOA left off must cost something" has nothing to act on yet;
  it waits for a scenario that goes on past the objective.
- **Found and undone on the way**: the command group's "behind" measured
  toward the start line from the first turn moved every battle from its
  approach (yokneamHouseReserve 48% → 36% on window 2000, with nobody
  consolidating); applied only once the company has crossed, it no
  longer does.

Ours (⚠️): the far side 50 m past the objective (`consolidate.farSide`),
within 95 m of it (`FAR_SIDE_MARGIN_M` 5 inside `nothingWithin`), squads
kept 12 m apart (`FAR_SIDE_GAP_M`), stepping 15 m along to find room
(`FAR_SIDE_STEP_M`), each in the nearest cover within `coverInPlace`'s
25 m; the security squad's cover within 40 m (`SECURITY_COVER_M`); a
force stopped 5 m short of the line (`LOA_SHORT_M`); the line drawn
1,500 m each way (`LOA_HALF_WIDTH_M`); the form's 100–400 m
(`LOA_RANGE_M`).

## The computer's breach, 2026-11-19

The author's rulings (README decision 125, *The computer breaches*): the
reference drill's breach squad charges the wall nearest it, never the
door's, whole and holding its fire; the rest hold until it is set and go in
by it; a second charge on another wall, then the door; a charge nobody goes
in by within the wait lets the squad go. `npm run scenario-sim --
--scenario <id> --n 200 --seed <s> [--no-breach]`; `--no-breach`
reproduces the tables before it to the point (88% and 51% on seed 1000).
Attacker wins / defender wins (out of time) / median turns / attacker down /
defender down / out by HE:

| Scenario | Seeds | No breach | Breach |
|---|---|---|---|
| `yokneamHouse` | 1000 | 88% / 13% (6%) / 12 / 16% / 42% / 41% | **78%** / 22% (5%) / **3** / 13% / 44% / **70%** |
| `yokneamHouse` | 2000 | 89% / 11% (9%) / 15 / 17% / 42% / 35% | **77%** / 22% (8%) / **3** / 12% / 43% / **70%** |
| `yokneamHouseReserve` | 1000 | 51% / 43% (6%) / 9 / 40% / 54% / 25% | 50% / 44% (5%) / 6 / **20%** / 36% / 62% |
| `yokneamHouseReserve` | 2000 | 45% / 44% (6%) / 10 / 42% / 53% / 23% | 49% / 45% (6%) / 6 / **21%** / 36% / 58% |
| `yokneamUrban` | 1000 | 78% / 21% (3%) / 13 / 5% / 32% / 82% | 74% / 26% (1%) / 13 / 5% / 32% / 83% |
| `yokneamUrban` | 2000 | 76% / 22% (3%) / 14 / 5% / 32% / 84% | 75% / 22% (3%) / 13 / 5% / 32% / 84% |
| `yokneamRaid` | 1000 | 5% / 93% (64%) / 30 / 19% / 11% / 50% | 4% / 95% (54%) / 30 / 21% / 9% / 74% |
| `yokneamRaid` | 2000 | 3% / 95% (72%) / 30 / 18% / 10% / 50% | 5% / 93% (58%) / 30 / 19% / 9% / 76% |
| `telAzekaAssault` | 1000 (100) | 67% / 31% (0%) / 14 / 9% / 32% / 18% | the same, to the point |
| `telAzekaAssault2` | 1000 (100) | 31% / 68% (0%) / 13 / 13% / 23% / 22% | the same, to the point |

How each charge ended (a probe, 200 battles from seed 1000, before the
last fix below): set 55 times and lost to the enemy's fire 3 in
`yokneamHouse`; set 87, lost 10, in `yokneamHouseReserve`. Open ground —
the tel — has no house to breach, and the breach squad fights there as any
squad (the review: a first cut kept it whole there too, and moved the tel
by 5–6 points with no breach ever made).

- **Against the lone house it costs about 11 points** on both windows
  (defender wins 13% → 22%): the platoon holds outside while the charge is
  laid, where the rush at the door won.
- **Against the house with a reserve it wins as often at half the losses**
  (40% → 21%; the defence's 54% → 36%).
- **Battles end sooner and by explosives**: the median by turn 3–6, the
  share out by HE to 58–76% — the platoon fires rifle grenades into the
  windows while it waits, and the defender breaks before anyone goes in.
- **The raid's wins do not move, its clock does**: out of time 64–72% →
  54–58%, and out by HE 50% → 74–76%. Urban moves 1–4 points down, inside the noise.
- **Accepted as built** (the author, 2026-11-19, the recommended option),
  first on figures a bug skewed — the breach squad fired while laying and
  lost its own charge (8 of 27 layings in 100 battles) — then again on the
  fixed figures (79/76% and 51/46%; these, after the last fix, are within
  3 points of them): not a dominated choice; it costs in one house and pays
  in losses in the other.
- ⚠️ Ours, as the README lists: the last non-scout squad, 6 turns' wait
  for the charge and 6 for going in by it, 15 m from a house, the step out
  to lay.

## Tel Azeka and the brief, closed, 2026-11-19

The question left by decision 105 (*The reserve held back*, above): why the
plain script's Tel Azeka fell 36% → 21% with it while the reference plans
hardly moved. **It was seed noise.** `--brief-reserves` (new, on
`scenario-sim` and `jev-sim`) briefs the attacker on the defence with its
reserves, as before decision 105; the reserves stay reserves.
`telAzekaAssault` (3:1). Attacker wins:

| Run | Seeds | Before 105 / brief with the reserves | After 105 / today's brief |
|---|---|---|---|
| October, `2ab4d75` → `0dbf84a`, the plain script | 1000, 100 | 36% | 21% |
| October, the same two commits | **2000, 200** | **30%** | **39%** |
| Today, the plain script (`scenario-sim --drill plain`) | 1000, 100 | 34% | 33% |
| Today, the plain script | 2000, 200 | 31% | 30% |
| Today, the doctrinal drill, no company plan | 1000, 100 | 75% | 67% |
| Today, the reference plan A (`jev-sim --rule --drill reference`) | 1000, 100 | 86% | 84% |
| Today, plan A on the plain drill (`jev-sim --rule --drill plain`) | 1000, 100 | 55% | 60% |

(±10 points at 95% on 100 battles, ±7 on 200; ±14 and ±10 on a difference.
The October rows are run in worktrees at those commits; the first
reproduces the published figures exactly.)

- **October's drop does not replicate**: the same two commits on a disjoint
  window go the other way, 30% → 39%. Its 12 points beyond hold fire
  (33%, *The reserve held back*) were inside the ±14 of a difference; the
  conclusion there that the drop "is the brief" was noise.
- **Today the brief moves nothing above the noise** in any of the five
  pairs; the plain script's two windows agree (34/33, 31/30). An effect
  under about 10 points is not ruled out. Only plan A at 3:1 was run of the
  reference plans; the other seven and the 2:1 were not.
- In the `scenario-sim` pairs the other columns (attacker and defender
  down, out of time) move by a point or two; `jev-sim` prints wins only.
- **Ruled (the author, 2026-11-19, the recommended option): closed**, on the
  seed-1000 rows; the second window says why. The switch is kept.

## The reserve's worth, separated, 2026-11-19

What `yokneamHouseReserve`'s reserve buys, split (decision 106's open
question). `npm run scenario-sim -- --scenario <id> --n 200` (seed 1000
unless marked; ±7 points at 95%, ±10 on a difference), with
`--no-counterattack` (the reserve holds where it is, decision 60 off) and
`--no-counterattack-inside` (new: `GameOptions.counterattackInside` off,
decision 104 — no room retaken inside; a defending force's assault on
attackers in its house refused, so the reserve fights outside only; the
reserve committed only once its squad's post is lost, not while the house
is being cleared round it; no turn-by-turn contact between the sides in a
fight inside). Attacker wins / defender wins (out of time) / median turns /
attacker down / defender down / counterattacked (still on the post at the
end):

| Scenario | Cell | Result |
|---|---|---|
| `yokneamHouse` | as built | **88%** / 13% (6%) / 12 / 16% / 42% / — |
| `yokneamHouse` | no counterattack inside | 87% / 13% (6%) / 12 / 16% / 42% / — |
| `yokneamHouseReserve` | as built | **51%** / 43% (6%) / 9 / 40% / 54% / 89% (3%) |
| `yokneamHouseReserve` | no counterattack inside | 44% / 49% (7%) / 28 / 24% / 33% / 82% (22%) |
| `yokneamHouseReserve` | as built, `--seed 2000` | **45%** / 44% (6%) / 10 / 42% / 53% / 93% (8%) |
| `yokneamHouseReserve` | no counterattack inside, `--seed 2000` | 47% / 46% (7%) / 30 / 25% / 35% / 82% (17%) |
| `yokneamHouseReserve` | the reserve holds | 50% / 48% (21%) / 47 / 20% / 26% / — |
| `yokneamHouseReserve` | both off | 43% / 53% (24%) / 46 / 20% / 26% / — |

("Still on the post at the end": a committed reserve in play within 25 m of
the post it was sent to when the battle ends, whoever won — `retaken`, a
share of all battles.)

- **The reserve is worth about 40 points now** (88% → 51% and 45% on two
  seed ranges; the house alone run on seed 1000 only), not the fifty of 2026-10-21 (38%): the decisions since
  moved the cell.
- **Nearly all of it is the reserve being there**, not what it does: held
  where it is, never committed, it still takes the attacker to 50%, and the
  battles run long — median 47 turns, a fifth ending on time. Why is not
  traced; a guess: the attacker is not briefed on it (decision 105) and
  meets it only after the house.
- **What the counterattack inside changes is how, not who**: wins move 7
  points one way on one seed range and 2 the other way on the second —
  noise. Both ranges agree on the rest: with it, the battle is decided by
  turn 9–10 instead of 28–30, with half again as many men down on both
  sides, and fewer reserves still on the post at the end (3–8% against
  17–22%). Off, the reserve is also committed later (only once the post
  is lost); how much of the slower battle is that is not separated.
- **The house's own men retaking rooms are worth nothing measurable**
  (`yokneamHouse`, 88% against 87%).
- **Ruled (the author, 2026-11-19, the recommended option, on the seed-1000
  rows): kept as built.** The win gap was noise and the second range
  confirms it; doctrine asks for local counterattacks (ATP 3-06.11 (2024),
  para 4-96).

## The breach, built and measured, 2026-10-29

Decision 124's second part. `npm run interior-sim -- --storied --breach`:
the door and the stair go in by a hole blown in the face opposite the
front door, the room behind stunned; with grenades. Cleared / attackers
out a fight / median minutes of those cleared, against the same houses
without it:

| Defenders | Door | Door, breach | Stair | Stair, breach | Roof |
|---|---|---|---|---|---|
| 1 | 100% / 1.23 / 29.0 | 100% / 1.21 / 26.3 | 100% / 1.25 / 30.2 | 100% / 1.17 / 27.4 | 100% / 1.34 / 34.6 |
| 3 prepared, fall back, expect below | 87% / 3.90 / 43.3 | 90% / 3.67 / **38.3** | 89% / 3.83 / 43.0 | **92% / 3.63** / 39.5 | 92% / 3.62 / 46.7 |
| 3 prepared, hold | 85% / 4.28 / 45.1 | 88% / 3.96 / 40.0 | 85% / 4.10 / 45.5 | 87% / 3.93 / 42.6 | 87% / 4.14 / 48.6 |
| 3 prepared, expect above | 88% / 3.69 / 43.3 | 91% / 3.61 / 38.4 | 91% / 3.71 / 41.8 | 92% / 3.63 / 39.7 | 92% / 3.63 / 47.2 |

(The hole: the middle of the longest unbroken stretch of the wall facing
that way, after the code review; a first cut, the middle of all that
wall's cells, gave within 2 points and 1.5 minutes of these.)

(The stair's rows without a breach are after the open lane, casualties
only; its 1-defender row is from before it.)

- **Inside, the breach beats the front door on every count**: 2–3 points
  more cleared, fewer men out, and **3–5 minutes quicker**. It is not
  dominated as a choice: its price is outside the house, which this
  harness does not see — a force trained for charges (none of the
  attacker's today), two turns of it standing within 25 m of the wall
  doing nothing, and the work lost if it is hit.
- **The minutes are where the hole is** (probe, 2026-10-29, below):
  not the stun, and not the surprise.

**Why the breach is quicker (probe, 2026-10-29).** `interior-sim --storied
--only door-yes`, 3 prepared defenders unless said, with grenades; each row
switches one thing off. Cleared / attackers out / median minutes:

| Cell | Result |
|---|---|
| Empty house, by the front door | 100% / 0.25 / 22.0 |
| Empty house, by the breach opposite | 100% / 0.25 / **19.6** |
| Front door | 87% / 3.90 / 43.3 |
| Breach opposite, as built | 90% / 3.67 / 38.3 |
| … no stun (`--no-blast`) | 90% / 3.65 / 38.3 |
| … no stun, the defence watching the breach (`--watched`) | 90% / 3.78 / 38.3 |
| Breach in the front door's own face (`--breach-face beside`) | 92% / 3.51 / 39.2 |
| … no stun, watched | 92% / 3.64 / 40.4 |

- **The stun buys nothing measurable**: 2 s on one room.
- **The surprise buys men, not minutes**: watched, 0.13 more men out a
  fight, the same 38.3 minutes.
- **The place buys the minutes.** An empty house is 2.4 minutes quicker by
  the breach; the breach in the door's own face, watched and unstunned, is
  still 2.9 minutes quicker than the door. The front door is drawn anywhere
  along the outside wall, often near a corner; the breach goes in the
  middle of the longest stretch of its wall, into the middle of the house,
  so the clearing fans out both ways from the start.
- **Ruled (the author, 2026-10-29, the recommended option): accepted.**
  Choosing where to go in is the planner's gain — the entry point is the
  leader's (drill audit) — and a central entry is what one chooses.
- **The stair with a breach matches the roof on men** (3.63 against
  3.62) at 7 minutes less. The roof keeps its place only where no breach
  can be laid.
- Not yet measured on the map: a breach in a scenario. No scenario gives
  the attacker a force trained for charges.

**A second hole (2026-11-17).** After the author ruled several holes a
house, one a wall: `npm run interior-sim -- --storied --breach
--second-breach [--one-hole] --prepared --defenders 3 --attackers N`.
Half the teams go in by the hole opposite the door, the rest at the same
moment by a second hole in a face beside it, both blown as they go in
(`InteriorFight.join`); `--one-hole` is the same houses, all by the first.
249 houses with stairs and a second wall to breach (the one-hole figures
are the table above's to the decimal, so the set is the same). Cleared /
attackers out a fight / median minutes of those cleared:

| Attackers | Cell | One hole | Two holes |
|---|---|---|---|
| 8 | Door, grenades | 90% / 3.67 / 38.3 | **94% / 3.51** / 38.9 |
| 8 | Door, none | 80% / 4.26 / 41.6 | 84% / 4.23 / 40.9 |
| 8 | Stair, grenades | 92% / 3.63 / 39.5 | 93% / 3.55 / 39.5 |
| 8 | Stair, none | 79% / 4.54 / 45.1 | 81% / 4.27 / **42.6** |
| 16 | Door, grenades | 100% / 3.53 / 37.2 | 100% / 3.42 / **35.0** |
| 16 | Door, none | 99% / 4.69 / 39.2 | 99% / 4.38 / 37.2 |
| 16 | Stair, grenades | 100% / 3.38 / 40.0 | 100% / 3.20 / 38.3 |
| 16 | Stair, none | 97% / 4.87 / 45.9 | 98% / 4.60 / **41.6** |

- **A second hole helps a little, on every count and every cell**: 1–4
  points more cleared where there is room for it (8 attackers), 0.1–0.3
  fewer men out a fight, and 0–4 minutes quicker — most without grenades
  and on the stair, where one way in is slowest.
- **It does not dominate the single hole**: its price is outside, as the
  first's is — a second charge (a breach squad carries two), a second
  force standing two turns at a second wall, and that work lost if it is
  hit. Inside, the gain is smaller than the first hole's over the door
  (2–3 points, 3–5 minutes).
- Not measured: the second hole on the map, or a joiner coming in later
  by its own hole rather than at once.

## The re-measure after decision 122, 2026-10-25

Time costs the attacker: 60-turn deadlines (where shorter) and the
defender's reinforcement (a quarter of its men at ⅔ of the deadline ±5,
with 4 missions). `jev-sim --rule <variant> --drill <reference|plain>
--seed 1000 --n 100`, A at 3:1 200.

| Plan | Doctrinal (after 121 → **after 122**) | Plain (after 119's ruling → **after 122**) |
|---|---|---|
| A calibrated | 86 / 55 → **80 / 50** | 68 / 35 → **65 / 28** |
| A + flank | 71 / 63 → **68 / 56** | 54 / 27 → **47 / 20** |
| B deliberate | 79 / 51 → **72 / 48** | 57 / 26 → **53 / 24** |
| E fire-heavy | 68 / 48 → **61 / 43** | 68 / 40 → **47 / 28** |
| D flank | 64 / 46 → **60 / 39** | 54 / 28 → **47 / 19** |
| A + move up | 77 / 45 → **70 / 42** | 51 / 17 → **50 / 16** |
| B + move up | 63 / 36 → **59 / 33** | 53 / 17 → **52 / 15** |
| C hasty | 72 / 55 → **72 / 50** | 49 / 17 → **48 / 16** |
| **Median** | 71.5 / 49.5 → **69 / 45.5** | 54 / 26.5 → **49 / 19.5** |
| Band | 70–75 / 45–50: **1 under / in** | 40–55 / 20–35: **in / 0.5 under** |

- **Every median is in its band or within a point of it** — inside the
  noise of 100 battles a plan (±5). **Accepted as in band** (the author,
  2026-10-25).
- **The mass assault still leads**, by about 10 points at 3:1 on both
  drills: the patient plans no longer lose to the clock but now meet the
  reinforcement.
- `scenario-sim` (100 battles, the house 200): `telAzekaCompany` 49%,
  `yokneamUrban` 78%, `yokneamRaid` 3%, `yokneamHouse` 88% — unchanged:
  these battles end by turn 12–14 (the raid at its 30), before or as a
  reinforcement comes.

### Why the mass assault still leads: the reinforcement, all of it (probe, 2026-10-28)

The eight plans at 3:1 (`telAzekaAssault`), both drills, with the
reinforcement and without it: `jev-sim --rule <variant> --drill
<reference|plain> --seed 1000 --n 100` (A 200), and the same with
`--no-reinforcement` (a measurement switch: none ever comes). The cells
with it reproduce *after decision 122* exactly. "Undecided" is a battle
still going on the turn the reinforcement came (or would have; drawn
35–45, the deadline 60), and how many of those the attack won.

| Plan | Doctrinal: with → **without** | Undecided at arrival | Of those, won: with / without | Plain: with → **without** |
|---|---|---|---|---|
| A calibrated | 80 → **87** | 30% | 53% / 75% | 64 → **70** |
| A + flank | 68 → **85** | 50% | 40% / 70% | 47 → **59** |
| B deliberate | 72 → **85** | 31% | 32% / 71% | 53 → **67** |
| E fire-heavy | 61 → **83** | 70% | 46% / 77% | 47 → **70** |
| D flank | 60 → **70** | 46% | 30% / 49% | 47 → **65** |
| A + move up | 70 → **77** | 12% | — | 50 → **51** |
| B + move up | 59 → **64** | 14% | — | 52 → **55** |
| C hasty | 72 → **73** | 10% | — | 48 → **49** |

- **Without the reinforcement A's lead is gone**: doctrinal A 87, B 85,
  flank 85, E 83 (within the ±5 of 100 battles); plain A 70, E 70, B 67.
  The whole lead after decision 122 is the reinforcement.
- **It is timing, not fighting**: A goes in at turn 21 and has most of its
  battles won before turn 35 (64%); a third are still going when the
  reinforcement comes. E fires first, goes in at turn 30, wins at a median
  42 — inside the window — and meets it in 70% of its battles. The
  flank and the deliberate attack meet it in a third to a half.
- **Wherever it is met it costs about the same**: a battle still going
  when it comes is won about half as often (roughly 70–77% → 30–53%
  doctrinal). A meets it least, so it loses least.
- **The hasty plans do not meet it** (decided by turn 30, 10–14% undecided)
  and gain nothing without it: they lose to casualties, as before.
- **Nobody runs out of time now** (0–5% in every cell): the reinforcement
  has replaced the clock as the price of a slow attack.
- **A turn-boundary effect, separate**: the harness and the App judge a
  battle's end after `advanceToPhase("initiative")`, which closes turn N
  (morale, where a defender breaks) *and* begins N+1 (where the
  reinforcement arrives). A defender beaten at the close of the turn
  before the arrival goes on fighting: 38 battles of 1,800, the result
  changed in 10 (about half a point). **Ruled: judged as the turn closed
  (decision 123).**
- **Ruled 2026-10-28**: A's lead accepted as the price of a slow attack.

**After decision 123** (the 3:1 cells with the reinforcement, the same
seeds; 2:1 not re-run, the effect being this size):

| Plan | Doctrinal 122 → **123** | Plain 122 → **123** |
|---|---|---|
| A calibrated | 80 → **81** | 65 → **65** |
| A + flank | 68 → **70** | 47 → **47** |
| B deliberate | 72 → **73** | 53 → **53** |
| E fire-heavy | 61 → **61** | 47 → **48** |
| D flank | 60 → **61** | 47 → **48** |
| A + move up | 70 → **71** | 50 → **51** |
| B + move up | 59 → **60** | 52 → **52** |
| C hasty | 72 → **72** | 48 → **48** |
| **Median** | 69 → **70.5** (band 70–75: in) | 49 → **49.5** (40–55: in) |
