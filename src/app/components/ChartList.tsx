import { chartRefusals, needsPlatoon, withMeasure, type ChartMeasure } from "../chart.js";
import type { OrderTaskKind } from "../order.js";
import { REFUSED_HE, REFUSED_SHORT_HE, kindHe } from "../chartText.js";
import { orderProblemHe } from "../debriefText.js";
import { MAX_NAME_LENGTH } from "../order.js";
import { platoonHe } from "../platoonName.js";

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
  nameOf,
}: {
  chart: readonly ChartMeasure[];
  /** The chart changed; `renamingId` when the change is a letter of that measure's name. */
  onChart: (chart: ChartMeasure[], renamingId?: string) => void;
  /** Open the chart tab on this measure. */
  onShow: (id: string | null) => void;
  platoons: readonly string[];
  /** The order's task: what the battle carries out, and so what is marked refused, is the attack's or the defence's. */
  task?: OrderTaskKind;
  /** A force's name, for a refusal that names the force a measure belongs to. */
  nameOf?: (id: string) => string | undefined;
}) {
  const refused = chartRefusals(chart, undefined, task);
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
                      {platoonHe(p)}
                    </option>
                  ))}
                </select>
              )}
              {refused.has(m.id) && <span className="tag tag-refused">{REFUSED_SHORT_HE}</span>}
              {refused.has(m.id) && <span className="warn">{orderProblemHe(refused.get(m.id)!, nameOf)}</span>}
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
      {refused.size > 0 && <p className="hint warn">{REFUSED_HE}</p>}
      <button className="btn-ghost" onClick={() => onShow(null)}>
        פתח את מפת הקרב
      </button>
    </div>
  );
}
