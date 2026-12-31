import { useEffect, useMemo, useState } from "react";
import { CELL_KIND, type FloorPlan, type FrameMan, type InteriorFrame, type InteriorOutcome, type InteriorPlan, type InteriorWound, type Side } from "../../engine/index.js";
import { cellKnown, knownRooms, shownGrenades, shownMen, shownShots, storeyHe, type InsideTab } from "../insideView.js";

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
}) {
  const { plan, tab, reader } = props;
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
  const w = plan.width, h = plan.height;
  // A narrow screen (a phone's) stacks the storeys, the top one uppermost, as a section through the house does;
  // side by side there, each would be a sliver of the screen's width.
  const stacked = useNarrow();
  /** A storey's label, under its plan, in cells. */
  const LABEL = 2.2;
  /** Stacked, from one storey's top to the next one's: its plan, its label, a gap. */
  const pitch = h + LABEL + 1;
  const totalW = stacked ? w : storeys * w + (storeys - 1) * GAP;
  const totalH = stacked ? storeys * pitch - 1 : h + LABEL;
  // Side by side, right to left as the page reads: the ground floor on the right.
  const offsetX = (level: number) => (stacked ? 0 : (storeys - 1 - level) * (w + GAP));
  const offsetY = (level: number) => (stacked ? (storeys - 1 - level) * pitch : 0);

  // The plan's cells, drawn again only when what is known or cleared changes, not every second of the playback.
  const knownKey = [...known].sort().join(",");
  const clearedKey = JSON.stringify(frame?.cleared ?? []);
  const cellLayer = useMemo(
    () =>
      plan.storeys.map((s) =>
        Array.from(s.cells, (kind, i) => {
          if (kind === CELL_KIND.outside) return null;
          const shown = cellKnown(plan, s.level, i, known, !attacking);
          const room = s.roomOf[i]!;
          const isCleared = room >= 0 && !!frame?.cleared[s.level]?.includes(room);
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
    [plan, knownKey, clearedKey, attacking],
  );

  const men = frame ? shownMen(frame, reader) : [];
  const grenades = frame ? shownGrenades(plan, frame, reader, known) : [];
  const shots = frame ? shownShots(frame, reader) : [];
  const manAt = new Map((frame?.men ?? []).map((m) => [m.id, m]));
  const cx = (cell: number) => (cell % w) + 0.5;
  const cy = (cell: number) => Math.floor(cell / w) + 0.5;
  const onRoof = men.filter((m) => m.state === "waiting");
  const cleared = frame ? frame.cleared.reduce((n, c) => n + c.length, 0) : 0;
  const rooms = plan.storeys.reduce((n, s) => n + s.rooms.length, 0);

  return (
    <div className="inside">
      <div className="inside-head">
        <strong>{attacking ? "הסתערות לתוך המבנה" : "הגנה על המבנה"}</strong>
        <span>
          {cleared}/{rooms} חדרים טוהרו
        </span>
        {tab.ended && tab.report?.outcome && <span className="inside-over">{outcomeHe[tab.report.outcome]}</span>}
        {tab.ended && (
          <button onClick={props.onClose} title="סגור את הכרטיסייה">
            סגור
          </button>
        )}
      </div>
      {props.summary && <p className="hint">{props.summary}</p>}

      <svg className="inside-plan" viewBox={`-1 -1 ${totalW + 2} ${totalH + 1}`} preserveAspectRatio="xMidYMin meet">
        {plan.storeys.map((s) => (
          <g key={s.level} transform={`translate(${offsetX(s.level)} ${offsetY(s.level)})`}>
            <text x={w / 2} y={h + 1.6} className="inside-storey" textAnchor="middle">
              {storeyHe(s.level)}
            </text>
            {cellLayer[s.level]}
            {grenades
              .filter((g) => g.storey === s.level)
              .map((g, k) => (
                <circle key={`g${k}`} cx={g.x} cy={g.y} r={1.6} className="inside-grenade" />
              ))}
            {shots
              .filter((sh) => manAt.get(sh.from)?.storey === s.level)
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
              .filter((m) => m.storey === s.level && m.state !== "waiting" && m.state !== "withdrew")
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
                <p className="hint">נכנס {entryHe[f.plan.entry ?? "door"]} — נקבע עם הכניסה.</p>
                <label>
                  <input
                    type="checkbox"
                    checked={f.plan.grenades ?? true}
                    disabled={tab.ended}
                    onChange={(e) => props.onPlan(f.id, { ...f.plan, grenades: e.target.checked })}
                  />{" "}
                  רימון לכל חדר לפני הכניסה אליו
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
                לסגת מחדר שחדר שכן לו נכבש (אחרת — להחזיק עד הסוף)
              </label>
            )}
          </fieldset>
        ))}
        {props.forces.length > 0 && !tab.ended && <p className="hint">התכנית חלה מהדקה הבאה. הלוחמים פועלים לפי התרגולת — איש אינו מוזז ביד.</p>}
      </div>
    </div>
  );
}
