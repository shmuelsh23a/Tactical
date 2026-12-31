import { useMemo, useState } from "react";
import {
  fitSoldiers,
  fullStrength,
  replayGame,
  verifyRecording,
  type GameRecording,
  type Side,
  FLAT_GROUND,
} from "../engine/index.js";
import { MapView, orderOverlay } from "./components/MapView.js";
import {
  describeAction,
  describeOutcome,
  recordingExtent,
  unitNames,
  type Lens,
} from "./debriefText.js";
import {
  actionVisibleTo,
  lensFor,
  lessonsFor,
  outcomeVisibleTo,
  replayForReview,
  unitSides,
  UMPIRE_LENS,
  type Viewpoint,
} from "./debriefView.js";
import { isGone, sideView } from "./hotseat.js";
import { spread, whatIf, type WhatIf } from "./whatIf.js";
import { eventsAgainstOrder, ignoredOnTheChart, orderMapOnTurn, orderParagraphsHe, orderShownTo, phaseLineReports, recordedOrder, type OrderEvent, type RecordedOrder } from "./orderText.js";
import { battleScore } from "./score.js";

/** How many alternate battles a re-roll fights. Cheap: a battle replays in ms. */
const RUNS = 20;

/** "אף פעם" / "פעם אחת" / "3 פעמים" — a count of occasions, in readable Hebrew. */
function times(n: number): string {
  if (n === 0) return "אף פעם";
  return n === 1 ? "פעם אחת" : `${n} פעמים`;
}

/**
 * After-action review (תחקיר). Replays a saved battle and steps through it.
 *
 * The board can be shown as the umpire saw it — both sides, no fog-of-war —
 * or **as one side saw it**: its own forces, the enemy only where it had been
 * detected, and a timeline with the enemy's decisions taken out of it
 * (backlog item 14; see [`debriefView.ts`](./debriefView.ts)). The point of a
 * per-side review is to see what that side could *not*, so it must not teach
 * the reader anything they never observed.
 *
 * State at step N is produced by replaying the first N actions from the seed
 * rather than by storing snapshots. That is cheap for the sizes a hotseat game
 * produces, and it keeps the debrief honest: what is on screen is what the
 * engine actually does with that recording — the contact ledger included.
 */
export function Debrief({
  recording,
  onClose,
  closeLabel = "חזרה למשחק",
}: {
  recording: GameRecording;
  onClose: () => void;
  /** Where closing goes: the battle behind it, or the scenario picker. */
  closeLabel?: string;
}) {
  const total = recording.actions.length;
  const [index, setIndex] = useState(total);
  const [viewpoint, setViewpoint] = useState<Viewpoint>("umpire");
  /**
   * Lift the veil on a side's review. The debrief is meant to be read blind
   * first — as the side fought it — and only then compared with what was
   * actually there, which is where it teaches (rules decision 13).
   */
  const [showTruth, setShowTruth] = useState(false);
  /** The same decisions re-fought under other dice, once the reader asks. */
  const [rolls, setRolls] = useState<WhatIf | null>(null);

  const names = useMemo(() => unitNames(recording), [recording]);
  const sides = useMemo(() => unitSides(recording), [recording]);
  const extent = useMemo(() => recordingExtent(recording), [recording]);
  const game = useMemo(() => replayGame(recording, { upToAction: index }), [recording, index]);
  const terrain = useMemo(() => recording.terrain ?? FLAT_GROUND, [recording]);
  const shownTerrain = useMemo(
    () => (game.terrain === game.mapTerrain ? terrain : { ...terrain, objects: game.terrain.objects }),
    [game, terrain],
  );
  // Outcomes and the contact ledger are fixed by the recording, so the whole
  // battle is replayed once for both; only the board state is re-derived per
  // step.
  const { steps, contactsAfter } = useMemo(() => replayForReview(recording), [recording]);
  // A recording carries fingerprints of the state it produced when it was made.
  // If replay no longer matches them, the rules have moved under it — the
  // decisions still replay, but this is no longer the battle that was fought.
  const drift = useMemo(() => verifyRecording(recording), [recording]);
  /** OPORD mode: the order the battle was fought by, and what was done against it (decisions 126–132). */
  const opord = useMemo(() => recordedOrder(recording), [recording]);
  /**
   * The order on the map (decision 134), for whoever may read the order: its side's own plan (decision 13). Drawn as
   * the battle map drew it on the step's turn — the chart and the form's measures, the boundary where grants and
   * redraws had put it by then (`orderMapOnTurn`).
   */
  const orderChart = useMemo(
    () =>
      opord && opord !== "unreadable" && orderShownTo(opord.order.side, viewpoint === "umpire" ? null : viewpoint, showTruth)
        ? orderMapOnTurn(opord, game.turn)
        : [],
    [opord, viewpoint, showTruth, game.turn],
  );
  /** Of the chart, what an old recording's order held and its battle ignored (`ignoredOnTheChart`): drawn fainter. A file that keeps the map is newer than that rule. */
  const orderChartIgnored = useMemo(() => (opord && opord !== "unreadable" && !opord.map ? ignoredOnTheChart(opord.order) : new Set<string>()), [opord]);
  const orderToward = opord && opord !== "unreadable" ? opord.map?.toward : undefined;
  /** The battle's score at its end (decision 108), from the game as the recording left it. */
  const score = useMemo(() => (index === total ? battleScore(game) : undefined), [game, index, total]);

  /** A recording played without the knowledge model has no per-side picture. */
  const perSidePossible = game.trackIntel;
  const side: Side | null = viewpoint === "umpire" ? null : viewpoint;

  const lensAt = (i: number): Lens =>
    side ? lensFor(side, i, contactsAfter, sides) : UMPIRE_LENS;

  /**
   * One timeline row. `hidden` marks a step this side never saw: it is dropped
   * from the review unless the truth is showing, where it is what the reader is
   * meant to learn. `truth` is the umpire's version of an outcome the side was
   * told less of.
   */
  const rowAt = (i: number) => {
    const action = recording.actions[i];
    const step = steps[i];
    if (!action || !step) return null;
    const lens = lensAt(i);
    const full = describeOutcome(step.outcome, names, UMPIRE_LENS, action);
    const row = (hidden: boolean, outcome: string) => ({
      text: describeAction(action, names, lens),
      outcome,
      truth: full && full !== outcome ? full : "",
      hidden,
    });

    if (!side) return row(false, full);
    if (!actionVisibleTo(action, side, lens, sides, step.outcome)) return row(true, "");
    const outcome = outcomeVisibleTo(action, side, sides, lens, step.outcome)
      ? describeOutcome(step.outcome, names, lens, action)
      : "";
    // An enemy step whose every line was redacted is not a step this side saw.
    if (action.kind === "executeStandingOrders" && action.side !== side && !outcome) {
      return row(true, "");
    }
    return row(false, outcome);
  };

  const lessons = side ? lessonsFor(side, index, steps, contactsAfter, sides) : null;
  // The re-roll is the umpire's answer, so a side's review only gets it once
  // the truth is up — read the battle as you fought it first.
  const mayReroll = !side || showTruth;
  const nameOf = (id: string) => names.get(id) ?? id;

  // The board: ground truth for the umpire, the side's own picture otherwise.
  const view = side ? sideView(game, side) : null;
  const units = view ? view.units : game.units.filter((u) => !isGone(u));
  const staleIds = view ? view.staleIds : new Set<string>();
  const orderOwners = side ? game.units.filter((u) => u.side === side) : game.units;
  const last = index > 0 ? rowAt(index - 1) : null;
  const noop = () => {};

  return (
    <div className="app">
      <header className="topbar">
        <h1>תחקיר קרב</h1>
        <div className="turn-info">
          <span>תור {game.turn}</span>
          <span className="sep">·</span>
          <span>
            פעולה {index} מתוך {total}
          </span>
          <span className="sep">·</span>
          <span>זרע {recording.seed}</span>
        </div>
        <button className="btn-ghost" onClick={onClose}>
          {closeLabel}
        </button>
      </header>

      {drift.checked && !drift.ok && (
        <div className="drift-banner">
          ההקלטה נוצרה תחת חוקים שהשתנו מאז — התוצאות מתפצלות החל מפעולה{" "}
          {(drift.firstDivergence?.index ?? 0) + 1}
          {drift.firstDivergence ? ` (${describeAction(drift.firstDivergence.action, names)})` : ""}.
          ההחלטות משוחזרות כרגיל; מה שהשתנה הוא התוצאה.
        </div>
      )}

      <div className="main">
        <div className="map-wrap">
          <MapView
            width={extent.width}
            height={extent.height}
            // The recording's own terrain, not the per-step replay's fresh
            // clone, so the drawn map is memoised across steps — with the
            // step's own buildings once HE has damaged one (decision 76).
            terrain={shownTerrain}
            // A side's review draws the trenches it knew then (decision 137, question 14); the umpire's, all.
            {...(side ? { trenches: game.trenchesKnownTo(side) } : {})}
            units={units}
            viewingSide={side ?? "BLUE"}
            // The umpire is the one reader entitled to see both sides' arcs.
            allSectors={side == null}
            selectedId={null}
            phase="other"
            moveCap={null}
            staleContactIds={staleIds}
            reportSpreads={view?.spreads}
            awaitingOrderIds={new Set()}
            assaultReach={null}
            smoke={game.smoke}
            pendingFire={side ? game.pendingFire.filter((m) => m.side === side) : game.pendingFire}
            pendingSmoke={
              side ? game.pendingSmoke.filter((m) => m.side === side) : game.pendingSmoke
            }
            mines={side ? game.mines.filter((m) => m.side === side || m.detected) : game.mines}
            standingOrders={orderOwners.flatMap((u) =>
              orderOverlay(game.standingOrderFor(u.id), u, units),
            )}
            {...(orderChart.length ? { chart: orderChart, chartIgnored: orderChartIgnored, ...(orderToward ? { chartToward: orderToward } : {}) } : {})}
            onSelectUnit={noop}
            onFireAt={noop}
            onMoveTo={noop}
            onTargetAt={noop}
          />
        </div>

        <aside className="sidebar">
          <div className="panel">
            <h3>נקודת מבט</h3>
            <div className="seg">
              <button
                className={viewpoint === "umpire" ? "on" : ""}
                onClick={() => setViewpoint("umpire")}
              >
                מנחה
              </button>
              {(["BLUE", "RED"] as Side[]).map((s) => (
                <button
                  key={s}
                  className={viewpoint === s ? "on" : ""}
                  disabled={!perSidePossible}
                  title={
                    perSidePossible ? undefined : "ההקלטה נוצרה ללא מודל ידיעה — רק תצוגת מנחה"
                  }
                  onClick={() => setViewpoint(s)}
                >
                  {s}
                </button>
              ))}
            </div>
            <p className="hint">
              {side
                ? "הקרב כפי שצד זה ראה אותו: כוחותיו, אויב רק היכן שזוהה, ורק פעולות שנצפו."
                : "תמונת המנחה: שני הצדדים וכל התוצאות."}
            </p>

            {/* The score at the battle's end (decision 108): both sides to the umpire, a side its own —
                the men it kept are its own losses, which it knows; the enemy's are not its to read (decision 13). */}
            {index === total && score && (
              <div className="unit-card score">
                <div className="unit-name">ניקוד</div>
                {(side ? [side] : (["BLUE", "RED"] as const)).map((s) => (
                  <div key={s}>
                    {s}: <strong>{score.sides[s].total}</strong> — משימה {score.sides[s].mission}, כוח אדם שנשמר {score.sides[s].men}, זמן {score.sides[s].time}
                  </div>
                ))}
              </div>
            )}

            {side && (
              <>
                <button
                  className={`btn-ghost${showTruth ? " on" : ""}`}
                  onClick={() => setShowTruth((t) => !t)}
                  title="קרא קודם את הקרב כפי שהצד ראה אותו, ורק אז השווה למה שהיה שם באמת"
                >
                  {showTruth ? "הסתר את תמונת המנחה" : "חשוף את תמונת המנחה"}
                </button>

                {lessons && (
                  <div className="unit-card lessons">
                    <div className="unit-name">לקחים עד כאן</div>
                    {/* How many enemy forces were never found is the umpire's
                        knowledge, not the side's: a bare count still gives away
                        the enemy's order of battle, and it answers the question
                        the blind read is there to pose (rules decision 13). It
                        waits for the reveal, like the casualties inflicted. */}
                    <div className={showTruth && lessons.neverDetected.length ? "warn" : "ok"}>
                      כוחות אויב שלא זוהו:{" "}
                      {showTruth ? (
                        lessons.neverDetected.length +
                        (lessons.neverDetected.length
                          ? ` — ${lessons.neverDetected.map(nameOf).join(", ")}`
                          : "")
                      ) : (
                        <span className="muted">גלוי בתמונת המנחה</span>
                      )}
                    </div>
                    <div className={lessons.hitByUnseen ? "warn" : "ok"}>
                      ספג אש מכוח שלא זוהה: {times(lessons.hitByUnseen)}
                    </div>
                    <div className={lessons.firedUnseen ? "warn" : "ok"}>
                      ירה על מטרה שלא היתה בקשר עין: {times(lessons.firedUnseen)}
                    </div>
                    <div className="c2-line">נפגעים שספג: {lessons.suffered}</div>
                    <div className="c2-line">
                      נפגעים שגרם:{" "}
                      {showTruth ? lessons.inflicted : <span className="muted">גלוי בתמונת המנחה</span>}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* The order is its side's own: the umpire reads it, and the enemy only once the truth is up (decision 13). */}
          {opord === "unreadable"
            ? // Whose order it was cannot be read, so a side's blind read is not told there was one.
              (!side || showTruth) && (
                <div className="panel">
                  <h3>הפקודה</h3>
                  <p className="hint">ההקלטה נושאת פקודה שהמשחק אינו יכול לקרוא, ולכן היא אינה מוצגת.</p>
                </div>
              )
            : opord &&
              orderShownTo(opord.order.side, side, showTruth) && (
                <OrderPanel recorded={opord} nameOf={nameOf} turn={game.turn} events={eventsAgainstOrder(opord, game.turn, game.phase, nameOf)} lines={phaseLineReports(opord, game.turn, game.phase, index === total)} />
              )}

          <div className="panel">
            <h3>ניווט</h3>
            <div className="seg">
              <button onClick={() => setIndex(0)} disabled={index === 0}>
                התחלה
              </button>
              <button onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0}>
                → הקודם
              </button>
              <button
                onClick={() => setIndex((i) => Math.min(total, i + 1))}
                disabled={index === total}
              >
                הבא ←
              </button>
              <button onClick={() => setIndex(total)} disabled={index === total}>
                סוף
              </button>
            </div>
            <input
              className="scrubber"
              type="range"
              min={0}
              max={total}
              value={index}
              onChange={(e) => setIndex(Number(e.target.value))}
            />
            <div className="unit-card">
              <div className="unit-name">
                {!last
                  ? "לפני תחילת הקרב"
                  : last.hidden && !showTruth
                    ? "פעולה שצד זה לא ראה"
                    : last.text}
              </div>
              {last?.outcome && <div className="outcome">{last.outcome}</div>}
              {showTruth && last?.truth && <div className="truth">מנחה: {last.truth}</div>}
              <div className="c2-line">שלב: {game.phase}</div>
            </div>

            <div className="roster">
              <h4>{side ? "תמונת המצב של הצד" : "מצב הכוחות"}</h4>
              <ul>
                {units.map((u) => (
                  <li key={u.id} className={u.neutralized ? "dead" : ""}>
                    <span className={`chip chip-${u.side.toLowerCase()}`}>{u.side}</span> {u.name} —{" "}
                    {side && u.side !== side ? (
                      // A contact is a report: this side knows a force is there,
                      // not how many of them are still standing.
                      <span className="muted">{staleIds.has(u.id) ? "דיווח קודם" : "מזוהה"}</span>
                    ) : u.kind === "vehicle" ? (
                      u.vehicle?.destroyed
                        ? "הושמד"
                        : u.vehicle?.mobilityKilled
                          ? "נכשל ניוד"
                          : "כשיר"
                    ) : (
                      `${fitSoldiers(u)}/${fullStrength(u)}`
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {mayReroll && (
            <div className="panel">
              <h3>תוכנית או מזל?</h3>
              <p className="hint">
                אותן ההחלטות, קוביות אחרות. אף אחד לא משחק מחדש — ההקלטה שומרת מה
                הוחלט, והתוצאות נגזרות מחדש בכל הרצה.
              </p>
              <button className="btn-ghost" onClick={() => setRolls(whatIf(recording, RUNS))}>
                {rolls ? `הרץ שוב (${RUNS} הרצות)` : `הרץ ${RUNS} פעמים`}
              </button>
              {rolls && <WhatIfTable result={rolls} runs={RUNS} />}
            </div>
          )}

          <div className="log">
            <h3>יומן פעולות</h3>
            <ul>
              {recording.actions.map((_, i) => {
                const row = rowAt(i);
                if (!row || (row.hidden && !showTruth)) return null;
                return (
                  <li
                    key={i}
                    className={`timeline-item ${i < index ? "done" : ""} ${
                      i === index - 1 ? "current" : ""
                    } ${row.hidden ? "unseen" : ""}`}
                    onClick={() => setIndex(i + 1)}
                  >
                    <span className="log-turn">{i + 1}</span> {row.text}
                    {row.outcome && <div className="outcome">{row.outcome}</div>}
                    {showTruth && row.truth && <div className="truth">מנחה: {row.truth}</div>}
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

/**
 * The order a battle was fought by (OPORD mode), in its paragraphs, and what
 * was done against it up to the step on screen (`eventsAgainstOrder`): each
 * time a subordinate acted on the intent where the order said nothing, and
 * each boundary request and its answer. Revealed with the steps, so stepping
 * through the battle reads the order meeting it.
 */
function OrderPanel({ recorded, turn, events, lines, nameOf }: { recorded: RecordedOrder; turn: number; events: readonly OrderEvent[]; lines: readonly OrderEvent[]; nameOf: (id: string) => string }) {
  return (
    <div className="panel order-review">
      <h3>
        <span className={`chip chip-${recorded.order.side.toLowerCase()}`}>{recorded.order.side}</span> הפקודה
      </h3>
      {orderParagraphsHe(recorded.order, nameOf).map((p) => (
        <div key={p.title} className="unit-card">
          <div className="unit-name">{p.title}</div>
          {p.lines.map((l, i) => (
            <div key={i} className="c2-line">
              {l}
            </div>
          ))}
        </div>
      ))}
      <div className="unit-card">
        <div className="unit-name">מול הפקודה — {turn > 0 ? `עד תור ${turn}` : "בתכנון"}</div>
        {events.length ? (
          events.map((e, i) => (
            <div key={i} className="c2-line">
              {/* Turn 0 is mission planning: the order's places taken before the first turn. */}
              <span className="log-turn">{e.turn > 0 ? `T${e.turn}` : "תכנון"}</span> {e.text}
            </div>
          ))
        ) : (
          <div className="muted">עד כאן הקרב התנהל לפי הפקודה.</div>
        )}
      </div>
      {/* What happened at the order's phase lines: reports, not departures from the order, so a list of their own (decision 134, step 4). */}
      {lines.length > 0 && (
        <div className="unit-card phase-line-reports">
          <div className="unit-name">קווי בקרה — עד תור {turn}</div>
          {lines.map((e, i) => (
            <div key={i} className="c2-line">
              <span className="log-turn">T{e.turn}</span> {e.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * The spread of a plan across its re-rolls. Losses are the umpire's tally by
 * definition — this is a question about the battle, not about what a side
 * observed — and skipped decisions are reported because a run that could not
 * carry the plan out is not a fair comparison (see [`whatIf.ts`](./whatIf.ts)).
 */
function WhatIfTable({ result, runs }: { result: WhatIf; runs: number }) {
  const sides: Side[] = ["BLUE", "RED"];
  const skipped = result.runs.reduce((n, r) => n + r.skipped, 0);
  return (
    <div className="unit-card lessons">
      <div className="unit-name">{runs} הרצות של אותה תוכנית</div>
      {sides.map((side) => {
        const losses = spread(result.runs.map((r) => r.losses[side]));
        const broken = result.runs.filter((r) => r.broken.includes(side)).length;
        return (
          <div key={side} className="c2-line">
            <span className={`chip chip-${side.toLowerCase()}`}>{side}</span> נפגעים{" "}
            {losses.min}–{losses.max} (חציון {losses.median}) · בפועל{" "}
            {result.actual.losses[side]} · נשבר ב-{broken} מתוך {runs}
          </div>
        );
      })}
      <div className={skipped ? "warn" : "ok"}>
        {skipped
          ? `${skipped} החלטות לא ניתנות לביצוע בהיסטוריות החלופיות — ההשוואה חלקית`
          : "כל ההחלטות בוצעו בכל ההרצות"}
      </div>
    </div>
  );
}
