import type { DefenceChoices } from "../defenceForm.js";

interface DefenceFormProps {
  choices: DefenceChoices;
  onChange: (choices: DefenceChoices) => void;
  /** The order check's problems, in Hebrew: the order is not given while there are any. */
  problems: readonly string[];
  timeLimit?: number;
  onSubmit: () => void;
}

/**
 * The defending company's order (the author, 2026-12-24: "Tel Azeka, roles
 * swapped"): the intent in words, the rest drawn on the battle chart. What the
 * battle carries out of the chart is said here, so a measure refused is not
 * a surprise (decision 128).
 */
export function DefenceForm({ choices: c, onChange, problems, timeLimit, onSubmit }: DefenceFormProps) {
  const situation = c.situation ?? { enemy: "", friendly: "" };
  return (
    <div className="order-form">
      <fieldset>
        <legend>1. מצב</legend>
        <p className="hint">נפתח כפי שבתדריך; נסח אותו מחדש לפלוגה שלך.</p>
        <label>
          אויב
          <textarea rows={5} value={situation.enemy} onChange={(e) => onChange({ ...c, situation: { ...situation, enemy: e.target.value } })} />
        </label>
        <label>
          כוחותינו
          <textarea rows={5} value={situation.friendly} onChange={(e) => onChange({ ...c, situation: { ...situation, friendly: e.target.value } })} />
        </label>
      </fieldset>

      <fieldset>
        <legend>2. משימה</legend>
        <p>הפלוגה מגינה על המשלט{timeLimit ? ` עד סוף תור ${timeLimit}` : ""}.</p>
      </fieldset>

      <fieldset>
        <legend>3. ביצוע</legend>
        <label>
          כוונת המפקד — מטרה
          <textarea value={c.intent.purpose} onChange={(e) => onChange({ ...c, intent: { ...c.intent, purpose: e.target.value } })} />
        </label>
        <label>
          מצב סיום
          <textarea value={c.intent.endState} onChange={(e) => onChange({ ...c, intent: { ...c.intent, endState: e.target.value } })} />
        </label>
        <h4>על מפת הקרב</h4>
        <ul className="hint">
          <li>
            <b>עמדת קרב</b> לכל מחלקה: המחלקה מוצבת בה לפני הקרב, חפורה. כוח שעמדתו המוכנה כבר בתוכה נשאר בה; השאר מוצבים בה, המקלעים והכיתות על
            הקרקע הצופה אל שטח ההשמדה, העתודה ומפקדת המחלקה מאחור.
          </li>
          <li>
            <b>שטח השמדה</b>, אחד לפלוגה: המטרות הרשומות של המרגמות בתוכו, והפלוגה מחזיקה באש עד שהאויב בתוכו — ואז פותחת כולה יחד.
          </li>
          <li>
            <b>קו פתיחה באש</b>, אחד לפלוגה: האויב שחוצה אותו פותח את האש כמו כניסה לשטח ההשמדה.
          </li>
          <li>עד שהאש נפתחת, כוח יורה רק על אויב בטווח 200 מ' ממנו, להגנה עצמית.</li>
          <li>כל אמצעי אחר נדחה ומסומן כך במפת הקרב: הפקודה לא תצא עד שיימחק.</li>
        </ul>
      </fieldset>
      <fieldset>
        <legend>4. מנהלה</legend>
        <p className="hint">התחמושת, המטמונים וכיתת התחמושת — כפי שבתדריך; כאן במילים שלך: מה ומתי.</p>
        <textarea value={c.sustainment ?? ""} onChange={(e) => onChange({ ...c, sustainment: e.target.value })} />
      </fieldset>

      <fieldset>
        <legend>5. פיקוד וקשר</legend>
        <p className="hint">היכן החפ"ק ומי מחליף מפקד שנפגע — במילים שלך.</p>
        <textarea value={c.command ?? ""} onChange={(e) => onChange({ ...c, command: e.target.value })} />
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
