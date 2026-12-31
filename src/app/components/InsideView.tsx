import { useEffect, useMemo, useRef, useState } from "react";
import { CELL_KIND, type FloorPlan, type FrameMan, type InteriorFrame, type InteriorOutcome, type InteriorPlan, type InteriorWound, type Side } from "../../engine/index.js";
import { cellKnown, firstShownStorey, heldPlanView, knownBox, knownRooms, ownMenCentre, planViewH, planViewOn, shownGrenades, shownMen, shownShots, storeyHe, zoomedPlanView, type InsideTab, type PlanBox, type PlanView } from "../insideView.js";
import { BUTTON_STEP, PAN_PX, WHEEL_STEP } from "../mapZoom.js";

/**
 * The fight inside a building, played by hand (urban design, step 5): a
 * planning and playback screen, not a control screen. It opens as a tab
 * beside the battle map (the author, 2026-10-20: "the same as in mobile
 * version of chrome"); the commander changes his plan here, and watches the
 * last minute play out second by second. Nobody moves a soldier.
 *
 * It only draws: what the reader may see is `insideView.ts`'s to say.
 */

/** One of the reader's forces in the fight, and its plan as last given. */
export interface InsideForce {
  id: string;
  name: string;
  attacking: boolean;
  plan: InteriorPlan;
}

/** A second of the fight on screen, in milliseconds: a minute in 15 seconds. */
const SECOND_MS = 250;
/** Between two storeys drawn side by side, in cells. */
const GAP = 2;

const entryHe: Record<NonNullable<InteriorPlan["entry"]>, string> = { door: "בדלת", top: "מהגג למטה", stair: "בדלת, ובמדרגות לקומה העליונה" };
const stateHe: Record<FrameMan["state"], string> = { in: "בקרב", waiting: "על הגג, ממתין", out: "נפגע", withdrew: "יצא מהמבנה", yielded: "נכנע" };
const woundHe: Record<InteriorWound, string> = { light: "פצוע קל", serious: "פצוע קשה", killed: "הרוג" };
const outcomeHe: Record<InteriorOutcome, string> = { cleared: "המבנה טוהר", repulsed: "ההסתערות נהדפה", standoff: "הקרב נתקע — אין מי שימשיך" };
/** In a trench (decision 137, question 14 (c)), in its words: segments, not rooms. */
const trenchOutcomeHe: Record<InteriorOutcome, string> = { cleared: "התעלה טוהרה", repulsed: "התקיפה בתעלה נהדפה", standoff: "הקרב בתעלה נעצר — אין מי שימשיך" };
/** Below ground (decision 137), in a tunnel's words: passages, not rooms. */
const tunnelOutcomeHe: Record<InteriorOutcome, string> = { cleared: "המנהרה טוהרה", repulsed: "התקיפה במנהרה נהדפה", standoff: "הקרב במנהרה נעצר — אין מי שימשיך" };

/** Whether the screen is a phone's: the width the stylesheet's own narrow layout begins at. */
const NARROW = "(max-width: 760px)";
function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia(NARROW).matches);
  useEffect(() => {
    const q = window.matchMedia(NARROW);
    const on = () => setNarrow(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return narrow;
}

export function InsideView(props: Omit<Parameters<typeof InsideScreen>[0], "reader"> & { reader: Side | null }) {
  // Nobody has claimed the screen (a handoff): nothing of the fight is drawn.
  return props.reader ? <InsideScreen {...props} reader={props.reader} /> : null;
}

function InsideScreen(props: {
  plan: FloorPlan;
  tab: InsideTab;
  reader: Side;
  /** The fight as it stands now: drawn when no minute is kept to play (a battle just resumed). */
  now: InteriorFrame | undefined;
  /** The rooms the reader knew before the minute kept in the tab began. */
  knownBefore: ReadonlySet<string>;
  /** A soldier's name: his force and his number. */
  manName: (soldierId: string) => string;
  forces: InsideForce[];
  onPlan: (unitId: string, plan: InteriorPlan) => void;
  onClose: () => void;
  /** A line about the minute, as the log words it for the reader. */
  summary?: string;
  /** A tunnel's fight (decision 137, question 16 (b)): its words, and a window on the plan that zooms and pans. */
  tunnel?: boolean;
  /** A trench's fight (decision 137, question 14 (c)): its words, and the tunnel's window; open to the sky, so known whole to both sides. */
  trench?: boolean;
}) {
  const { plan, tab, reader } = props;
  const tunnel = !!props.tunnel;
  const trench = !!props.trench && !tunnel;
  /** A network dug in the ground, a tunnel or a trench: drawn in a window that zooms and pans. */
  const windowed = tunnel || trench;
  const kept = tab.report?.frames;
  const frames = kept ?? (props.now ? [props.now] : []);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState((kept?.length ?? 0) > 1);
  // A new minute plays from its start. Keyed on the kept minute itself: the fight as it stands now is a new object every render.
  useEffect(() => {
    setAt(0);
    setPlaying((kept?.length ?? 0) > 1);
  }, [kept]);
  useEffect(() => {
    if (!playing) return;
    if (at >= frames.length - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setAt((i) => Math.min(i + 1, frames.length - 1)), SECOND_MS);
    return () => clearTimeout(t);
  }, [playing, at, frames.length]);

  const frame = frames[Math.min(at, frames.length - 1)];
  const known = useMemo(
    () => knownRooms(plan, frames.slice(0, at + 1), reader, tab.attackerSide, props.knownBefore),
    // `frames` is `kept` whenever there is a minute to play; else the one frame of now, cheap to read again.
    [plan, kept, kept ? undefined : props.now, at, reader, tab.attackerSide, props.knownBefore],
  );
  const attacking = reader === tab.attackerSide;
  const storeys = plan.storeys.length;
  // A basement the attacker does not know of yet is not drawn, nor its rooms counted (decision 137).
  const first = firstShownStorey(plan, known, attacking);
  const drawn = storeys - first;
  const w = plan.width, h = plan.height;
  // A narrow screen (a phone's) stacks the storeys, the top one uppermost, as a section through the house does;
  // side by side there, each would be a sliver of the screen's width.
  const stacked = useNarrow();
  /** A storey's label, under its plan, in cells. */
  const LABEL = 2.2;
  /** Stacked, from one storey's top to the next one's: its plan, its label, a gap. */
  const pitch = h + LABEL + 1;
  const totalW = windowed ? w : stacked ? w : drawn * w + (drawn - 1) * GAP;
  const totalH = windowed ? h : stacked ? drawn * pitch - 1 : h + LABEL;

  // A tunnel's window on its plan (question 16 (b)): opens on the reader's own men, zooms and pans as the map does.
  // The defender knows his tunnel whole; the attacker's view is held to what he knows, and a margin round it.
  const wholeBox: PlanBox = { x: 0, y: 0, w, h };
  const boxRef = useRef<PlanBox>(wholeBox);
  const openOn = () => planViewOn(ownMenCentre(frames[0], reader, w) ?? { x: w / 2, y: h / 2 }, boxRef.current);
  const [view, setView] = useState<PlanView>(openOn);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; view: PlanView; moved: boolean } | null>(null);
  /** A point of the plan, in cells, under a point of the screen. */
  const planAt = (clientX: number, clientY: number) => {
    // Through the drawing's own matrix, so a letterboxed window (the panel's height capped) still maps true.
    const svg = svgRef.current!;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: view.x + view.w / 2, y: view.y + planViewH(view) / 2 };
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  };
  const zoomBy = (factor: number, at = { x: view.x + view.w / 2, y: view.y + planViewH(view) / 2 }) => setView((v) => zoomedPlanView(v, at, factor, boxRef.current));
  // Side by side, right to left as the page reads: the ground floor on the right.
  const offsetX = (k: number) => (stacked ? 0 : (storeys - 1 - k) * (w + GAP));
  const offsetY = (k: number) => (stacked ? (storeys - 1 - k) * pitch : 0);

  // The plan's cells, drawn again only when what is known or cleared changes, not every second of the playback.
  const knownKey = [...known].sort().join(",");
  const clearedKey = JSON.stringify(frame?.cleared ?? []);
  const cellLayer = useMemo(
    () =>
      // By the storey's place in the plan, not its level: a basement is the first, level -1 (decision 137, question 15).
      plan.storeys.map((s, k) =>
        Array.from(s.cells, (kind, i) => {
          if (kind === CELL_KIND.outside) return null;
          const shown = cellKnown(plan, k, i, known, !attacking || trench);
          // Below, nothing at all where the reader knows nothing: a fill would show the plan's extent.
          if (!shown && tunnel) return null;
          const room = s.roomOf[i]!;
          const isCleared = room >= 0 && !!frame?.cleared[k]?.includes(room);
          const cls = !shown
            ? "unknown"
            : kind === CELL_KIND.wall
              ? "wall"
              : kind === CELL_KIND.window
                ? "window"
                : kind === CELL_KIND.door
                  ? "door"
                  : kind === CELL_KIND.stair
                    ? "stair"
                    : isCleared
                      ? "floor cleared"
                      : "floor";
          return <rect key={i} x={i % w} y={Math.floor(i / w)} width={1} height={1} className={`cell ${cls}`} />;
        }),
      ),
    // Keyed on content: `known` and `frame` are new objects each second.
    [plan, knownKey, clearedKey, attacking, tunnel, trench],
  );
  // The attacker's box below: the cells he has drawn, and a margin. Kept current for the zoom and the drag.
  const shownBox = useMemo(() => {
    if (!tunnel || !attacking) return wholeBox;
    const s = plan.storeys[0]!;
    const shown: number[] = [];
    for (let i = 0; i < s.cells.length; i++) if (s.cells[i] !== CELL_KIND.outside && cellKnown(plan, 0, i, known, false)) shown.push(i);
    return knownBox(shown, w) ?? wholeBox;
  }, [plan, knownKey, attacking, tunnel]);
  boxRef.current = shownBox;
  // Another fight in the same tab's place opens afresh.
  useEffect(() => setView(openOn()), [tab.buildingId, plan]);

  const men = frame ? shownMen(frame, reader) : [];
  const grenades = frame ? shownGrenades(plan, frame, reader, known) : [];
  const shots = frame ? shownShots(frame, reader) : [];
  const manAt = new Map((frame?.men ?? []).map((m) => [m.id, m]));
  const cx = (cell: number) => (cell % w) + 0.5;
  const cy = (cell: number) => Math.floor(cell / w) + 0.5;
  const onRoof = men.filter((m) => m.state === "waiting");
  // Counted on the storeys drawn: a basement the attacker does not know of is neither drawn nor counted (decision 137, question 15).
  const cleared = frame ? frame.cleared.reduce((n, c, k) => n + (k < first ? 0 : c.length), 0) : 0;
  const rooms = plan.storeys.reduce((n, s, k) => n + (k < first ? 0 : s.rooms.length), 0);

  return (
    <div className="inside">
      <div className="inside-head">
        <strong>{tunnel ? (attacking ? "טיהור מנהרה" : "הגנה על המנהרה") : trench ? (attacking ? "הסתערות לתוך התעלה" : "הגנה על התעלה") : attacking ? "הסתערות לתוך המבנה" : "הגנה על המבנה"}</strong>
        <span>
          {cleared}/{rooms} {tunnel ? "מעברים טוהרו" : trench ? "קטעים טוהרו" : "חדרים טוהרו"}
        </span>
        {tab.ended && tab.report?.outcome && <span className="inside-over">{(tunnel ? tunnelOutcomeHe : trench ? trenchOutcomeHe : outcomeHe)[tab.report.outcome]}</span>}
        {tab.ended && (
          <button onClick={props.onClose} title="סגור את הכרטיסייה">
            סגור
          </button>
        )}
      </div>
      {props.summary && <p className="hint">{props.summary}</p>}

      {windowed && (
        <div className="inside-zoom">
          <button onClick={() => zoomBy(1 / BUTTON_STEP)} title="התקרב">+</button>
          <button onClick={() => zoomBy(BUTTON_STEP)} title="התרחק">−</button>
          <button onClick={() => setView(heldPlanView({ x: 0, y: 0, w: Infinity }, boxRef.current))} title={trench ? "כל התעלה" : attacking ? "כל מה שידוע" : "כל המנהרה"}>⤢</button>
          <button
            onClick={() => { const at = ownMenCentre(frame, reader, w); if (at) setView((v) => planViewOn(at, boxRef.current, v.w)); }}
            disabled={!ownMenCentre(frame, reader, w)}
            title="אל כוחותינו"
          >
            אל כוחותינו
          </button>
        </div>
      )}
      <svg
        ref={svgRef}
        className={`inside-plan${windowed ? " tunnel-plan" : ""}`}
        viewBox={windowed ? `${view.x} ${view.y} ${view.w} ${planViewH(view)}` : `-1 -1 ${totalW + 2} ${totalH + 1}`}
        preserveAspectRatio={windowed ? "xMidYMid meet" : "xMidYMin meet"}
        {...(windowed
          ? {
              onWheel: (e: React.WheelEvent<SVGSVGElement>) => zoomBy(e.deltaY < 0 ? 1 / WHEEL_STEP : WHEEL_STEP, planAt(e.clientX, e.clientY)),
              onPointerDown: (e: React.PointerEvent<SVGSVGElement>) => { drag.current = { x: e.clientX, y: e.clientY, view, moved: false }; },
              onPointerMove: (e: React.PointerEvent<SVGSVGElement>) => {
                const d = drag.current;
                if (!d) return;
                const dx = e.clientX - d.x, dy = e.clientY - d.y;
                if (!d.moved && Math.hypot(dx, dy) < PAN_PX) return;
                d.moved = true;
                const k = 1 / (svgRef.current!.getScreenCTM()?.a ?? 1); // plan cells a screen pixel
                setView(heldPlanView({ ...d.view, x: d.view.x - dx * k, y: d.view.y - dy * k }, boxRef.current));
              },
              onPointerUp: () => { drag.current = null; },
              onPointerLeave: () => { drag.current = null; },
            }
          : {})}
      >
        {plan.storeys.map((s, k) => k < first ? null : (
          <g key={k} transform={`translate(${offsetX(k)} ${offsetY(k)})`}>
            {!windowed && (
              <text x={w / 2} y={h + 1.6} className="inside-storey" textAnchor="middle">
                {storeyHe(s.level)}
              </text>
            )}
            {cellLayer[k]}
            {/* A basement's way down into the tunnel (decision 137, question 15): the defender's always, the attacker's once he knows its room. */}
            {plan.basement && k === 0 && cellKnown(plan, 0, plan.basement.portal, known, !attacking) && (
              <g className="inside-portal">
                <title>פתח המנהרה</title>
                <circle cx={cx(plan.basement.portal)} cy={cy(plan.basement.portal)} r={0.9} />
              </g>
            )}
            {grenades
              .filter((g) => g.storey === k)
              .map((g, k) => (
                <circle key={`g${k}`} cx={g.x} cy={g.y} r={1.6} className="inside-grenade" />
              ))}
            {shots
              .filter((sh) => manAt.get(sh.from)?.storey === k)
              .map((sh, k) => {
                const a = manAt.get(sh.from)!, b = manAt.get(sh.at)!;
                // Fire from a man the reader cannot see comes from the dark: drawn only at its end.
                const seen = men.some((m) => m.id === sh.from);
                return seen ? (
                  <line key={`s${k}`} x1={cx(a.cell)} y1={cy(a.cell)} x2={cx(b.cell)} y2={cy(b.cell)} className={`inside-shot${sh.hit ? " hit" : ""}`} />
                ) : (
                  <circle key={`s${k}`} cx={cx(b.cell)} cy={cy(b.cell)} r={0.7} className={`inside-shot-in${sh.hit ? " hit" : ""}`} />
                );
              })}
            {men
              .filter((m) => m.storey === k && m.state !== "waiting" && m.state !== "withdrew")
              .map((m) =>
                m.side === reader ? (
                  <g key={m.id} transform={`translate(${cx(m.cell)} ${cy(m.cell)})`} className={`inside-man ${m.side === "BLUE" ? "blue" : "red"}${m.state === "in" ? "" : " down"}${m.broken ? " broken" : ""}`}>
                    <title>
                      {props.manName(m.id)} — {m.wound ? woundHe[m.wound] : stateHe[m.state]}
                      {m.stunned ? " · בהלם" : ""}
                      {m.broken ? " · נשבר" : ""}
                      {m.window !== undefined ? " · בחלון" : ""}
                    </title>
                    {m.state === "in" ? <circle r={0.42} /> : <path d="M-0.4,-0.4 L0.4,0.4 M0.4,-0.4 L-0.4,0.4" />}
                    {m.stunned && <circle r={0.62} className="stun" />}
                  </g>
                ) : (
                  // An enemy man in sight: that he is there, and nothing of his state (decision 13).
                  <g key={m.id} transform={`translate(${cx(m.cell)} ${cy(m.cell)})`} className={`inside-man ${m.side === "BLUE" ? "blue" : "red"}`}>
                    <title>{props.manName(m.id)}</title>
                    <circle r={0.42} />
                  </g>
                ),
              )}
          </g>
        ))}
      </svg>

      {/* The step buttons say their way as the debrief's do (the UX pass, 2026-12-25): "→" is not mirrored in a
          right-to-left line, where "‹ ›" would be, and "⏮ ⏭" would not. */}
      <div className="inside-play">
        <button onClick={() => { setPlaying(false); setAt(0); }} disabled={frames.length < 2} title="לתחילת הדקה">התחלה</button>
        <button onClick={() => { setPlaying(false); setAt((i) => Math.max(0, i - 1)); }} disabled={at === 0} title="שנייה אחורה">→</button>
        <button
          onClick={() => {
            if (at >= frames.length - 1) setAt(0);
            setPlaying((p) => !p);
          }}
          disabled={frames.length < 2}
          title={playing ? "עצור" : "נגן את הדקה"}
        >
          {playing ? "⏸" : "▶"}
        </button>
        <button onClick={() => { setPlaying(false); setAt((i) => Math.min(frames.length - 1, i + 1)); }} disabled={at >= frames.length - 1} title="שנייה קדימה">←</button>
        <button onClick={() => { setPlaying(false); setAt(frames.length - 1); }} disabled={frames.length < 2} title="לסוף הדקה">סוף</button>
        <input
          type="range"
          min={0}
          max={Math.max(0, frames.length - 1)}
          value={at}
          onChange={(e) => { setPlaying(false); setAt(Number(e.target.value)); }}
          aria-label="השנייה בדקה"
        />
        <span className="inside-clock">
          {frames.length > 1 ? `שנייה ${at} מתוך ${frames.length - 1}` : "המצב כעת — הדקה הבאה תוצג כשתסתיים"}
        </span>
      </div>
      {onRoof.length > 0 && <p className="hint">על הגג, ממתינים לכניסה: {onRoof.map((m) => props.manName(m.id)).join(", ")}</p>}

      <div className="inside-plans">
        {props.forces.map((f) => (
          <fieldset key={f.id}>
            <legend>{f.name}</legend>
            {f.attacking ? (
              <>
                <p className="hint">{tunnel ? "ירד בפיר — מעבר אחר מעבר." : trench ? "נכנס מעל דופן התעלה — קטע אחר קטע." : `נכנס ${entryHe[f.plan.entry ?? "door"]} — נקבע עם הכניסה.`}</p>
                <label>
                  <input
                    type="checkbox"
                    // Below, no grenades unless the plan asks (question 9): the box says what the engine does.
                    checked={f.plan.grenades ?? !tunnel}
                    disabled={tab.ended}
                    onChange={(e) => props.onPlan(f.id, { ...f.plan, grenades: e.target.checked })}
                  />{" "}
                  {tunnel ? "רימון לכל מעבר לפני הכניסה אליו — ההדף לאורך המעבר פוגע גם בכוחותינו" : trench ? "רימונים לתעלה לפני הכניסה, ולכל קטע לפני הכניסה אליו" : "רימון לכל חדר לפני הכניסה אליו"}
                </label>
              </>
            ) : (
              <label>
                <input
                  type="checkbox"
                  checked={f.plan.fallBack ?? true}
                  disabled={tab.ended}
                  onChange={(e) => props.onPlan(f.id, { ...f.plan, fallBack: e.target.checked })}
                />{" "}
                {tunnel ? "לסגת ממעבר שמעבר שכן לו נכבש (אחרת — להחזיק עד הסוף)" : trench ? "לסגת מקטע שקטע שכן לו נכבש (אחרת — להחזיק עד הסוף)" : "לסגת מחדר שחדר שכן לו נכבש (אחרת — להחזיק עד הסוף)"}
              </label>
            )}
          </fieldset>
        ))}
        {props.forces.length > 0 && !tab.ended && <p className="hint">התכנית חלה מהדקה הבאה. הלוחמים פועלים לפי התרגולת — איש אינו מוזז ביד.</p>}
      </div>
    </div>
  );
}
