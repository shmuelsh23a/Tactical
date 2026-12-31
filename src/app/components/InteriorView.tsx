import { useEffect, useMemo, useState, type ReactElement } from "react";
import { CELL_KIND, type FightTape, type Side } from "../../engine/index.js";
import { northOnGrid, shownSeconds, storeyHe, type ShownFighter } from "../interiorView.js";

/** Seconds of the fight played back each real second. */
const PLAY_MS = 200;

const CELL_CLASS: Record<number, string | undefined> = {
  [CELL_KIND.wall]: "in-wall",
  [CELL_KIND.window]: "in-window",
  [CELL_KIND.door]: "in-door",
  [CELL_KIND.stair]: "in-stair",
  [CELL_KIND.floor]: "in-floor",
};

const stateHe: Record<ShownFighter["state"], string> = { fit: "כשיר", wounded: "פצוע", down: "מחוץ לקרב", gone: "יצא מהמבנה" };
const outcomeHe = { cleared: "המבנה טוהר", repulsed: "התוקף נהדף", standoff: "הקרב נתקע — אין מי שימשיך" } as const;

/**
 * The fight inside a building, on a tab of its own (decision 96: "Squad and
 * platoon played by hand open a separate planning and playback screen"; the
 * author, 2026-10-20: "it opens as a tab"). Every storey of the house drawn
 * side by side, and the turn just closed played back a second at a time, as
 * the reader may see it (`shownSeconds`).
 */
export function InteriorView(props: {
  tape: Pick<FightTape, "plan" | "frames" | "attackerSide" | "turn" | "outcome">;
  /**
   * The side at the screen. None while nobody has claimed it (a handoff):
   * then nothing private is drawn, as the log panel shows none (rules
   * decision 17).
   */
  reader: Side | null;
  label: string;
  /** A man's force, by his id. */
  nameOf: (soldierId: string) => string;
}) {
  if (props.reader === null) {
    return (
      <div className="interior">
        <p className="hint">{props.label} — מוצג רק לצד שליד המסך.</p>
      </div>
    );
  }
  return <SideInterior {...props} reader={props.reader} />;
}

function SideInterior({
  tape,
  reader,
  label,
  nameOf,
}: {
  tape: Pick<FightTape, "plan" | "frames" | "attackerSide" | "turn" | "outcome">;
  reader: Side;
  label: string;
  nameOf: (soldierId: string) => string;
}) {
  const seconds = useMemo(() => shownSeconds(tape, reader), [tape, reader]);
  const last = seconds.length - 1;
  const [at, setAt] = useState(last);
  const [playing, setPlaying] = useState(false);
  // A new turn's tape opens on where the fight stands.
  useEffect(() => {
    setAt(last);
    setPlaying(false);
  }, [tape, last]);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setAt((i) => {
        if (i >= last) { setPlaying(false); return i; }
        return i + 1;
      });
    }, PLAY_MS);
    return () => clearInterval(t);
  }, [playing, last]);

  const now = seconds[Math.min(at, last)]!;
  const plan = tape.plan;
  const north = northOnGrid(plan);
  const attacking = reader === tape.attackerSide;
  const ended = at === last && tape.outcome;

  return (
    <div className="interior">
      <div className="interior-head">
        <h3>{label}</h3>
        <p className="hint">
          תור {tape.turn} · {attacking ? "אנחנו התוקפים · " : "אנחנו המגינים · "}
          {seconds.length > 1 ? `שנייה ${now.second} מתוך ${seconds[last]!.second}` : "המצב עכשיו — התור הבא יוצג כאן שנייה אחר שנייה"}
          {ended ? ` · ${outcomeHe[tape.outcome!]}` : ""}
        </p>
        {seconds.length > 1 && (
          <div className="interior-controls">
            <button className="btn-ghost" onClick={() => setAt((i) => Math.max(0, i - 1))} disabled={at === 0}>→ הקודמת</button>
            <button
              className="btn-primary"
              onClick={() => {
                if (playing) { setPlaying(false); return; }
                if (at >= last) setAt(0);
                setPlaying(true);
              }}
            >
              {playing ? "עצור" : at >= last ? "נגן את התור" : "המשך"}
            </button>
            <button className="btn-ghost" onClick={() => setAt((i) => Math.min(last, i + 1))} disabled={at >= last}>הבאה ←</button>
            <input type="range" min={0} max={last} value={at} onChange={(e) => { setPlaying(false); setAt(Number(e.target.value)); }} aria-label="שנייה בקרב" />
          </div>
        )}
      </div>
      <div className="interior-storeys">
        {plan.storeys.map((storey, k) => {
          const cleared = new Set(now.cleared[k] ?? []);
          const burst = new Set(now.bursts.filter((b) => b.storey === k).map((b) => b.room));
          const cells: ReactElement[] = [];
          for (let i = 0; i < storey.cells.length; i++) {
            const cls = CELL_CLASS[storey.cells[i]!];
            if (!cls) continue;
            const room = storey.roomOf[i]!;
            const extra = room >= 0 ? (burst.has(room) ? " in-burst" : cleared.has(room) ? " in-cleared" : "") : "";
            cells.push(<rect key={i} className={cls + extra} x={i % plan.width} y={Math.floor(i / plan.width)} width={1} height={1} />);
          }
          return (
            <figure key={k} className="interior-storey">
              <figcaption>
                {storeyHe(k)}
                <span className="in-north" title="כיוון הצפון במפה">
                  <svg viewBox="-1 -1 2 2" aria-hidden="true">
                    <line x1={-north.col * 0.8} y1={-north.row * 0.8} x2={north.col * 0.8} y2={north.row * 0.8} />
                    <circle cx={north.col * 0.8} cy={north.row * 0.8} r={0.22} />
                  </svg>
                  צפון
                </span>
              </figcaption>
              <svg viewBox={`-1 -1 ${plan.width + 2} ${plan.height + 2}`} style={{ aspectRatio: `${plan.width + 2} / ${plan.height + 2}` }} role="img" aria-label={`${label} — ${storeyHe(k)}`}>
                {cells}
                {now.shots.filter((s) => s.storey === k).map((s, j) => (
                  <line key={j} className={`in-shot ${s.side === "BLUE" ? "blue" : "red"}${s.hit ? " hit" : ""}`} x1={s.from.col + 0.5} y1={s.from.row + 0.5} x2={s.to.col + 0.5} y2={s.to.row + 0.5} />
                ))}
                {now.men.filter((m) => m.storey === k).map((m) => (
                  <g key={m.id} className={`in-man ${m.side === "BLUE" ? "blue" : "red"} ${m.state}${m.own ? "" : " enemy"}${m.waiting ? " waiting" : ""}${m.broken ? " broken" : ""}`} transform={`translate(${m.col + 0.5} ${m.row + 0.5})`}>
                    <title>{`${m.own ? nameOf(m.id) : "אויב"} — ${stateHe[m.state]}${m.atWindow ? " · בחלון" : ""}${m.broken ? " · שבור" : ""}`}</title>
                    {m.state === "down" ? (
                      <path d="M -0.35 -0.35 L 0.35 0.35 M -0.35 0.35 L 0.35 -0.35" />
                    ) : (
                      <circle r={0.42} />
                    )}
                  </g>
                ))}
              </svg>
            </figure>
          );
        })}
      </div>
      <p className="hint interior-legend">
        <span className="key blue" /> כחול <span className="key red" /> אדום · <span className="key cleared" /> חדר מטוהר · <span className="key door" /> דלת · <span className="key window" /> חלון ·{" "}
        <span className="key stair" /> מדרגות · ✕ מחוץ לקרב ·
        {" האויב מצויר רק כשאחד מאנשינו רואה אותו, ואם נפל — במקום שבו נפל"}
      </p>
    </div>
  );
}
