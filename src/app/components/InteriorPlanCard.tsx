import type { InteriorPlan } from "../../engine/index.js";
import { storeyHe } from "../interiorView.js";

const entryHe = { door: "בדלת", top: "מהגג ומטה", stair: "בדלת, ובמדרגות לקומה העליונה" } as const;

/**
 * A force's plan for a fight inside a building (rules decision 101), given
 * from the panel: how it goes in, or how it holds — an order, never where
 * each man stands. What is left as it is stays the author's default
 * ("unless otherwise planned", 2026-10-20). Once a fight begins its way in,
 * and the defence's storeys, windows and expected direction, are fixed;
 * grenades and falling back are read again each turn (`InteriorBattles`).
 */
export function InteriorPlanCard({
  role,
  plan,
  storeys,
  fixedEntry,
  inFight,
  onChange,
}: {
  role: "attack" | "defend";
  plan: InteriorPlan;
  /** The storeys of the house the force holds (defending), from 0. */
  storeys: number;
  /** Attacking, in a fight: the way it went in. */
  fixedEntry?: "door" | "top" | "stair";
  inFight: boolean;
  onChange: (plan: InteriorPlan) => void;
}) {
  const set = (patch: Partial<InteriorPlan>) => onChange({ ...plan, ...patch });
  const seg = <T extends string | boolean>(value: T, options: readonly { v: T; he: string; title?: string }[], on: (v: T) => void) => (
    <div className="seg">
      {options.map((o) => (
        <button key={String(o.v)} className={value === o.v ? "on" : ""} onClick={() => on(o.v)} {...(o.title ? { title: o.title } : {})}>
          {o.he}
        </button>
      ))}
    </div>
  );
  const held = plan.holdStoreys ?? Array.from({ length: storeys }, (_, k) => k);

  return (
    <div className="interior-plan">
      <label>{role === "attack" ? "תוכנית לקרב בתוך מבנה — תקיפה:" : "תוכנית לקרב בתוך מבנה — הגנה:"}</label>
      {role === "attack" ? (
        <>
          {inFight ? (
            <p className="hint">נכנסו {entryHe[fixedEntry ?? "door"]} — הדרך פנימה נקבעה עם תחילת הקרב.</p>
          ) : (
            seg(plan.entry ?? "door", [
              { v: "door", he: "דלת", title: "בדלת הקדמית, או בפרצה שנפרצה, וקומה אחר קומה כלפי מעלה" },
              { v: "top", he: "מהגג", title: "עלייה לגג וטיהור מלמעלה למטה — צריך מדרגות בבית" },
              { v: "stair", he: "מדרגות לראש", title: "בדלת, תפיסת חדר המדרגות, עלייה לקומה העליונה וטיהור כלפי מטה; קומת הקרקע אחרונה" },
            ] as const, (v) => set({ entry: v }))
          )}
          {seg(plan.grenades ?? true, [
            { v: true, he: "רימון לכל חדר" },
            { v: false, he: "בלי רימונים" },
          ] as const, (v) => set({ grenades: v }))}
        </>
      ) : (
        <>
          {inFight ? (
            <p className="hint">העמדות בבית נקבעו עם תחילת הקרב; אפשר לשנות רק אם לסגת מחדר לחדר.</p>
          ) : (
            <>
              {storeys > 1 && (
                <div className="seg">
                  {Array.from({ length: storeys }, (_, k) => (
                    <button
                      key={k}
                      className={held.includes(k) ? "on" : ""}
                      onClick={() => {
                        const next = held.includes(k) ? held.filter((x) => x !== k) : [...held, k].sort((a, b) => a - b);
                        if (next.length) set({ holdStoreys: next });
                      }}
                      title="הקומות שאנשי הכוח מחזיקים בהן"
                    >
                      {storeyHe(k)}
                    </button>
                  ))}
                </div>
              )}
              {seg(plan.atWindows ?? true, [
                { v: true, he: "בחלונות", title: "בחלונות הפונים לאויב: יורים החוצה ונראים מבחוץ" },
                { v: false, he: "בעומק החדרים" },
              ] as const, (v) => set({ atWindows: v }))}
              {storeys > 1 &&
                seg(plan.expects ?? "below", [
                  { v: "below", he: "מצפה מלמטה" },
                  { v: "above", he: "מצפה מלמעלה", title: "כשהאויב צפוי לבוא מהגג" },
                ] as const, (v) => set({ expects: v }))}
            </>
          )}
          {seg(plan.fallBack ?? true, [
            { v: true, he: "נסוג מחדר לחדר" },
            { v: false, he: "מחזיק עד הסוף" },
          ] as const, (v) => set({ fallBack: v }))}
        </>
      )}
    </div>
  );
}
