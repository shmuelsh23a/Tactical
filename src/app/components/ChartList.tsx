import { drawnOnlyIds, needsPlatoon, withMeasure, type ChartMeasure } from "../chart.js";
import type { OrderTaskKind } from "../order.js";
import { DRAWN_ONLY_HE, DRAWN_ONLY_SHORT_HE, drawnOnlyWhyHe, kindHe } from "../chartText.js";
import { MAX_NAME_LENGTH } from "../order.js";

/**
 * The battle chart's measures as the order tab lists them (decision 134; the
 * author, 2026-11-30: "name of objects in opord is available in the drawing
 * tab and the other way around"): each drawn measure by its name, which can
 * be changed here as on the chart, the platoon it is given to, and a way
 * back to it on the map.
 */
export function ChartList({
  chart,
  onChart,
  onShow,
  platoons,
  task = "attack",
}: {
  chart: readonly ChartMeasure[];
  /** The chart changed; `renamingId` when the change is a letter of that measure's name. */
  onChart: (chart: ChartMeasure[], renamingId?: string) => void;
  /** Open the chart tab on this measure. */
  onShow: (id: string | null) => void;
  platoons: readonly string[];
  /** The order's task: what the battle carries out, and so what is marked drawn only, is the attack's or the defence's. */
  task?: OrderTaskKind;
}) {
  const ignored = drawnOnlyIds(chart, undefined, task);
  const anyDrawnOnly = ignored.size > 0;
  return (
    <div className="chart-in-order">
      <h3>מפת קרב — אמצעי בקרה משורטטים ({chart.length})</h3>
      {chart.length === 0 ? (
        <p className="hint">עדיין לא שורטט דבר. אמצעי בקרה משרטטים בלשונית מפת הקרב; שמותיהם יופיעו כאן.</p>
      ) : (
        <ul>
          {chart.map((m) => (
            <li key={m.id}>
              <input value={m.name} maxLength={MAX_NAME_LENGTH} title="שם האמצעי" onChange={(e) => onChart(withMeasure(chart, m.id, (x) => ({ ...x, name: e.target.value })), m.id)} />
              <span className="muted">{kindHe(m.kind, m.fscm)}</span>
              {needsPlatoon(m.kind) && (
                <select value={m.platoon ?? ""} title="המחלקה" onChange={(e) => onChart(withMeasure(chart, m.id, (x) => ({ ...x, platoon: e.target.value })))}>
                  {platoons.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              )}
              {ignored.has(m.id) && (
                <span className="tag tag-drawn-only" title={drawnOnlyWhyHe(m.kind, task)}>
                  {DRAWN_ONLY_SHORT_HE}
                </span>
              )}
              {ignored.has(m.id) && drawnOnlyWhyHe(m.kind, task) && <span className="muted">{drawnOnlyWhyHe(m.kind, task)}</span>}
              <button className="btn-ghost" onClick={() => onShow(m.id)}>
                הצג במפה
              </button>
              <button className="btn-ghost" onClick={() => onChart(chart.filter((x) => x.id !== m.id))}>
                מחק
              </button>
            </li>
          ))}
        </ul>
      )}
      {anyDrawnOnly && <p className="hint warn">{DRAWN_ONLY_HE}</p>}
      <button className="btn-ghost" onClick={() => onShow(null)}>
        פתח את מפת הקרב
      </button>
    </div>
  );
}
