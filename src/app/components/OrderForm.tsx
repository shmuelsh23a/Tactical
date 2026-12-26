import type { OrderTask } from "../order.js";
import type { ReferenceOrder } from "../referenceOrders.js";
import { GO_ASKED_EVERY } from "../order.js";
import { choicesOf, formInForce, replacedByChart, scoutCount, effectivePosts, postAsTaken, type HHour, type OrderChoices } from "../orderForm.js";
import { MOVE_UP_DRAWN_HE, ON_CHART_HE } from "../chartText.js";
import type { OrderGround } from "../orderedAttacker.js";
import { AXIS_HE, HHOUR_KIND_HE, LANE_HE, MOVE_UP_HE, POLICY_HE, PRIORITY_HE, SECTOR_HE, TASK_HE, WAIT_HE } from "../orderText.js";
import { platoonHe } from "../platoonName.js";

/**
 * OPORD mode's order form (decision 128): the company order in its five
 * paragraphs, in the sidebar where the planning tools are, the places it
 * names clicked on the map (`formMarks`). Functional, not yet the UX pass
 * (the author, 2026-11-23); Hebrew only for now.
 */
interface OrderFormProps {
  ground: OrderGround;
  choices: OrderChoices;
  onChange: (c: OrderChoices) => void;
  /** The scout whose post a click on an observation point sets (1-based). */
  placing: number;
  onPlacing: (scout: number) => void;
  templates: readonly ReferenceOrder[];
  /** What is wrong with the order as written, worded for the player. */
  problems: readonly string[];
  timeLimit?: number;
  onSubmit: () => void;
}

/** The tasks the form offers: flank and rear security is not offered on the go yet (`securityNotOffered`). */
const FORM_TASKS: readonly Exclude<OrderTask, "security">[] = ["assault", "support", "attackByFire", "reserve"];
const TEMPLATE_HE: Record<string, string> = {
  A: "א — מכויל: סיור, קיבוע, הסתערות",
  "A+flank": "א + אגף",
  B: "ב — מתוכנן: בסיס אש, דילוג, המתנה לאש",
  E: "ה — אש תחילה",
  D: "ד — אגף עם בסיס אש",
  "A+moveup": "א + עמדת הסתערות",
  "B+moveup": "ב + עמדת הסתערות",
  C: "ג — חפוז: פנימה כשהאויב נמצא",
};

export function OrderForm({ ground, choices: c, onChange, placing, onPlacing, templates, problems, timeLimit, onSubmit }: OrderFormProps) {
  const set = (patch: Partial<OrderChoices>) => onChange({ ...c, ...patch });
  // What the battle chart draws in the form's place (decision 134, step 2): the form's own of that kind is off while it is drawn.
  const over = replacedByChart(c.chart);
  // A control whose measure is drawn shows what is in force — nothing of the form's — not the choice left standing under it.
  const shown = formInForce(c);
  const onChart = <span className="on-chart">{ON_CHART_HE}</span>;
  const scouts = scoutCount(c, ground.platoons.length);
  // As the battle will take them: a point the ground does not offer is its best one.
  const posts = effectivePosts(c, ground.platoons.length).map((r) => postAsTaken(r, ground.observationPoints.length));
  const setH = (h: HHour) => set({ hHour: h });
  const turns = Array.from({ length: Math.floor((timeLimit ?? 60) / GO_ASKED_EVERY) }, (_, i) => (i + 1) * GO_ASKED_EVERY);
  return (
    <div className="order-form">
      <label>
        התחל מתבנית:{" "}
        <select
          value=""
          onChange={(e) => {
            const t = templates.find((r) => r.key === e.target.value);
            const loaded = t && choicesOf(t.order);
            // The plan, not the words: the player's own situation, intent and paragraphs 4 and 5 stay as written.
            // …and the chart the player drew: a template is a plan, not a map.
            if (loaded)
              onChange({
                ...loaded,
                situation: c.situation,
                intent: c.intent,
                ...(c.chart ? { chart: c.chart } : {}),
                ...(c.sustainment !== undefined ? { sustainment: c.sustainment } : {}),
                ...(c.command !== undefined ? { command: c.command } : {}),
              });
          }}
        >
          <option value="">— בחר —</option>
          {templates.map((t) => (
            <option key={t.key} value={t.key}>
              {TEMPLATE_HE[t.key] ?? t.name}
            </option>
          ))}
        </select>
      </label>

      <fieldset>
        <legend>1. מצב</legend>
        <p className="hint">נפתח כפי שבתדריך; נסח אותו מחדש לפלוגה שלך.</p>
        <label>
          אויב
          <textarea rows={5} value={c.situation.enemy} onChange={(e) => set({ situation: { ...c.situation, enemy: e.target.value } })} />
        </label>
        <label>
          כוחותינו
          <textarea rows={5} value={c.situation.friendly} onChange={(e) => set({ situation: { ...c.situation, friendly: e.target.value } })} />
        </label>
      </fieldset>

      <fieldset>
        <legend>2. משימה</legend>
        <p>הפלוגה תתקוף ותכבוש את היעד{timeLimit ? ` עד סוף תור ${timeLimit}` : ""}.</p>
      </fieldset>

      <fieldset>
        <legend>3. ביצוע</legend>
        <label>
          כוונת המפקד — מטרה
          <textarea value={c.intent.purpose} onChange={(e) => set({ intent: { ...c.intent, purpose: e.target.value } })} />
        </label>
        <label>
          מצב סיום
          <textarea value={c.intent.endState} onChange={(e) => set({ intent: { ...c.intent, endState: e.target.value } })} />
        </label>

        <h4>סיור</h4>
        <label>
          סיירים:{" "}
          <select
            value={String(c.scouts)}
            onChange={(e) => set({ scouts: e.target.value === "onePerPlatoon" ? "onePerPlatoon" : Number(e.target.value) })}
          >
            <option value="onePerPlatoon">אחד לכל מחלקה</option>
            <option value="0">ללא — כל הפלוגה יוצאת</option>
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
          </select>
        </label>
        {posts.map((rank, i) => (
          <div className="row" key={i}>
            <label>
              <input type="radio" checked={placing === i + 1} onChange={() => onPlacing(i + 1)} /> סייר {i + 1}:
            </label>
            <select
              value={rank}
              onChange={(e) => {
                const next = [...posts];
                next[i] = Number(e.target.value);
                set({ posts: next });
              }}
            >
              {ground.observationPoints.map((_, k) => (
                <option key={k} value={k + 1}>
                  נקודת תצפית {k + 1}
                </option>
              ))}
              <option value={0}>ישר לעבר היעד</option>
            </select>
          </div>
        ))}
        {scouts > 0 && <p className="hint">נקודות התצפית מסומנות בלשונית מפת הקרב: בחר כאן סייר, ולחץ שם על נקודת תצפית.</p>}
        <label>
          שאר הפלוגה ממתינה:{" "}
          <select value={c.waitIn} onChange={(e) => set({ waitIn: e.target.value as OrderChoices["waitIn"] })}>
            {Object.entries(WAIT_HE).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={c.scoutsFireOnGo} onChange={(e) => set({ scoutsFireOnGo: e.target.checked })} /> ביציאה הסיירים פותחים באש
          כבסיס אש
        </label>

        <h4>שעת ש׳ — מתי הפלוגה יוצאת</h4>
        <select
          value={c.hHour.kind}
          onChange={(e) => {
            const k = e.target.value as HHour["kind"];
            setH(
              k === "fixed"
                ? { kind: "fixed", turns: 4 }
                : k === "prep"
                  ? { kind: "prep", turns: 4, missions: 4, byTurn: 30 }
                  : k === "turn"
                    ? { kind: "turn", turn: turns[3] ?? GO_ASKED_EVERY }
                    : { kind: k },
            );
          }}
        >
          {Object.entries(HHOUR_KIND_HE).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        {c.hHour.kind === "fixed" && (
          <label>
            תורות בקשר עין:{" "}
            <input type="number" min={1} max={20} value={c.hHour.turns} onChange={(e) => setH({ kind: "fixed", turns: Math.max(1, Number(e.target.value)) })} />
          </label>
        )}
        {c.hHour.kind === "prep" && (
          <div className="row">
            <label>
              מקובע{" "}
              <input type="number" min={1} max={20} value={c.hHour.turns} onChange={(e) => setH({ ...(c.hHour as Extract<HHour, { kind: "prep" }>), turns: Math.max(1, Number(e.target.value)) })} /> תורות
            </label>
            <label>
              ונותרו לכל היותר{" "}
              <input type="number" min={0} max={30} value={c.hHour.missions} onChange={(e) => setH({ ...(c.hHour as Extract<HHour, { kind: "prep" }>), missions: Math.max(0, Number(e.target.value)) })} /> משימות
            </label>
            <label>
              ולא אחרי תור{" "}
              <select value={c.hHour.byTurn} onChange={(e) => setH({ ...(c.hHour as Extract<HHour, { kind: "prep" }>), byTurn: Number(e.target.value) })}>
                {turns.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        {c.hHour.kind === "turn" && (
          <label>
            תור:{" "}
            <select value={c.hHour.turn} onChange={(e) => setH({ kind: "turn", turn: Number(e.target.value) })}>
              {turns.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        )}
        {c.hHour.kind !== "atOnce" && <p className="hint">ובכל מקרה — אם כל הסיירים נפגעו.</p>}

        <h4>תנועה והסתערות</h4>
        <label>
          עמדת הסתערות:{" "}
          <select value={shown.moveUp} onChange={(e) => set({ moveUp: e.target.value as OrderChoices["moveUp"] })}>
            {Object.entries(MOVE_UP_HE).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          {/* A drawn assault position does not switch this off (the author, 2026-12-08): the form says when, the drawing where. */}
          {over.assaultPosition && <span className="on-chart">{shown.moveUp === "no" ? MOVE_UP_DRAWN_HE.by : MOVE_UP_DRAWN_HE.up}</span>}
        </label>
        <label>
          ציר:{" "}
          <select value={shown.axis} disabled={over.checkpoint} onChange={(e) => set({ axis: e.target.value as OrderChoices["axis"] })}>
            {Object.entries(AXIS_HE).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          {over.checkpoint && onChart}
        </label>
        {ground.platoons.map((p) => (
          <label key={p}>
            {platoonHe(p)}:{" "}
            <select
              value={c.tasks[p] ?? "assault"}
              onChange={(e) => {
                const tasks = { ...c.tasks };
                if (e.target.value === "assault") delete tasks[p];
                else tasks[p] = e.target.value as OrderTask;
                set({ tasks });
              }}
            >
              {FORM_TASKS.map((k) => (
                <option key={k} value={k}>
                  {TASK_HE[k]}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label>
          <input type="checkbox" checked={c.bound} onChange={(e) => set({ bound: e.target.checked })} /> המחלקות המסתערות מדלגות בתורן
        </label>
        <h5>גבול גזרה {over.boundary && onChart}</h5>
        {ground.platoons.map((p) => (
          <label key={`lane-${p}`}>
            {platoonHe(p)}:{" "}
            <select
              value={shown.lanes[p] ?? "none"}
              disabled={over.boundary}
              onChange={(e) => {
                const lanes = { ...c.lanes };
                if (e.target.value === "none") delete lanes[p];
                else lanes[p] = e.target.value as "west" | "east";
                set({ lanes });
              }}
            >
              <option value="none">ללא — תנועה חופשית</option>
              <option value="west">{LANE_HE.west}</option>
              <option value="east">{LANE_HE.east}</option>
            </select>
          </label>
        ))}
        {Object.keys(c.lanes).length > 0 && !over.boundary && (
          <p className="hint">
            מקו היציאה ועד 100 מ' לפני מרכז היעד. מחלקה נעה רק בנתיבה, ויורה מעבר לגבול רק כשאין כוח שלנו בסכנה. כשהגבול עוצר אותה, היא מבקשת ממך לשנות אותו.
          </p>
        )}
        <label>
          קו גבול התקדמות:{" "}
          <select value={shown.loa} disabled={over.limitOfAdvance} onChange={(e) => set({ loa: Number(e.target.value) })}>
            <option value={0}>ללא</option>
            {[100, 200, 300, 400].map((m) => (
              <option key={m} value={m}>
                {m} מ' מעבר ליעד
              </option>
            ))}
          </select>
          {over.limitOfAdvance && onChart}
        </label>
        {c.loa > 0 && !over.limitOfAdvance && <p className="hint">אף כוח לא עובר את הקו; כשהיעד נכבש, כיתה רעננה נדחפת אליו לאבטחה.</p>}
        <label>
          <input type="checkbox" checked={c.holdShort || over.finalCoordinationLine} disabled={over.finalCoordinationLine} onChange={(e) => set({ holdShort: e.target.checked })} /> קו תיאום אחרון:
          ההסתערות ממתינה עד הרמת האש {over.finalCoordinationLine && onChart}
        </label>

        <h4>אש</h4>
        <label>
          מטרת עדיפות:{" "}
          <select value={c.priority} onChange={(e) => set({ priority: e.target.value as OrderChoices["priority"] })}>
            {Object.entries(PRIORITY_HE).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          מדיניות אש:{" "}
          <select value={c.policy} onChange={(e) => set({ policy: e.target.value as OrderChoices["policy"] })}>
            {Object.entries(POLICY_HE).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={c.holdFireUntilHHour} onChange={(e) => set({ holdFireUntilHHour: e.target.checked })} /> לא יורים עד שעת ש׳
        </label>
        <h5>גזרות אש</h5>
        {ground.platoons.map((p) => (
          <label key={`sector-${p}`}>
            {platoonHe(p)}:{" "}
            <select
              value={shown.sectors[p] ?? "whole"}
              disabled={over.sectors.includes(p)}
              onChange={(e) => {
                const sectors = { ...c.sectors };
                if (e.target.value === "whole") delete sectors[p];
                else sectors[p] = e.target.value as "west" | "east";
                set({ sectors });
              }}
            >
              <option value="whole">כל היעד</option>
              <option value="west">{SECTOR_HE.west}</option>
              <option value="east">{SECTOR_HE.east}</option>
            </select>
            {over.sectors.includes(p) && onChart}
          </label>
        ))}
        {Object.keys(c.sectors).length > 0 && <p className="hint">מחלקה יורה קודם בגזרתה, ועוברת לחצי השני רק כשאין בה מטרה בטווח. מי שיורה עליה — היא משיבה אש לכל כיוון.</p>}
      </fieldset>
      <fieldset>
        <legend>4. מנהלה</legend>
        <p className="hint">התחמושת, המטמונים וכיתת התחמושת — כפי שבתדריך; כאן במילים שלך: מה ומתי.</p>
        <textarea value={c.sustainment ?? ""} onChange={(e) => set({ sustainment: e.target.value })} />
      </fieldset>

      <fieldset>
        <legend>5. פיקוד וקשר</legend>
        <p className="hint">היכן החפ"ק ומי מחליף מפקד שנפגע — במילים שלך.</p>
        <textarea value={c.command ?? ""} onChange={(e) => set({ command: e.target.value })} />
      </fieldset>

      {/* What still stops the order, and the button that gives it: kept in view under a long form (the UX pass). */}
      <div className="order-submit">
        {problems.length > 0 && (
          <ul className="order-problems">
            {problems.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        )}
        <button className="btn-primary" disabled={problems.length > 0} onClick={onSubmit}>
          הוצא פקודה — התחל קרב
        </button>
      </div>
    </div>
  );
}
