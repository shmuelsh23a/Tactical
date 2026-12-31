import type { InteriorPlan } from "../../engine/index.js";
import { storeyHe } from "../insideView.js";

/**
 * A force's plan for a fight inside a building (rules decision 101), given
 * before it goes in or while it holds a house: what a commander writes, never
 * where each man stands. Anything left as it is stays the author's default,
 * "unless otherwise planned" (2026-10-20): the front door, a grenade a room;
 * at the windows facing the enemy, expecting him from below, falling back.
 */
export function InsidePlanPanel(props: {
  plan: InteriorPlan;
  /** Holding a house: the defender's plan, with the house's storeys. Else the attacker's. */
  holding?: { storeys: number; hasStairs: boolean; basement?: boolean };
  /**
   * Offer the roof. The app always does: which house the force will go into, and whether it has stairs, is not
   * known when the plan is written. An assault from the roof on a house with no stairs is refused, saying so
   * ("no way in from the roof", decision 101), and the plan can be changed to the door.
   */
  roofPossible: boolean;
  onPlan: (plan: InteriorPlan) => void;
}) {
  const { plan, holding } = props;
  const set = (p: Partial<InteriorPlan>) => props.onPlan({ ...plan, ...p });
  if (holding) {
    // Counted from the ground floor; a basement, where a tunnel comes up in the house, is -1 (decision 137, question 16).
    const levels = [...(holding.basement ? [-1] : []), ...Array.from({ length: holding.storeys }, (_, k) => k)];
    const held = plan.holdStoreys ?? levels;
    return (
      <div className="inside-plan-panel">
        <label>תכנית להגנה על המבנה</label>
        <div className="seg">
          <button className={plan.atWindows ?? true ? "on" : ""} onClick={() => set({ atWindows: true })} title="בחלונות הפונים אל האויב: יורים החוצה, ונראים דרכם">
            בחלונות
          </button>
          <button className={plan.atWindows === false ? "on" : ""} onClick={() => set({ atWindows: false })} title="בעומק החדרים, הרחק מהחלונות">
            בעומק החדרים
          </button>
        </div>
        {holding.hasStairs && (
          <div className="seg">
            <button className={plan.expects !== "above" ? "on" : ""} onClick={() => set({ expects: "below" })} title="ההסתערות צפויה מהדלת ומהמדרגות העולות">
              צפוי מלמטה
            </button>
            <button className={plan.expects === "above" ? "on" : ""} onClick={() => set({ expects: "above" })} title="ההסתערות צפויה מהגג">
              צפוי מלמעלה
            </button>
          </div>
        )}
        <div className="seg">
          <button className={plan.fallBack ?? true ? "on" : ""} onClick={() => set({ fallBack: true })} title="נסוג מחדר שחדר שכן לו נכבש">
            נסיגה מחדר לחדר
          </button>
          <button className={plan.fallBack === false ? "on" : ""} onClick={() => set({ fallBack: false })} title="מחזיק במקומו עד הסוף">
            להחזיק עד הסוף
          </button>
        </div>
        {levels.length > 1 && (
          <p className="inside-storeys">
            {levels.map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={held.includes(k)}
                  // At least one storey is held: the engine refuses none.
                  disabled={held.length === 1 && held.includes(k)}
                  onChange={(e) => set({ holdStoreys: e.target.checked ? [...held, k].sort((a, b) => a - b) : held.filter((x) => x !== k) })}
                />{" "}
                {storeyHe(k)}
              </label>
            ))}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="inside-plan-panel">
      <label>תכנית להסתערות לתוך מבנה</label>
      <div className="seg">
        <button className={(plan.entry ?? "door") === "door" ? "on" : ""} onClick={() => set({ entry: "door" })} title="בדלת הקדמית, מלמטה למעלה">
          בדלת
        </button>
        {props.roofPossible && (
          <button className={plan.entry === "top" ? "on" : ""} onClick={() => set({ entry: "top" })} title="עולים לגג ומטהרים מלמעלה למטה (TC 3-21.75, 8-12)">
            מהגג
          </button>
        )}
        <button className={plan.entry === "stair" ? "on" : ""} onClick={() => set({ entry: "stair" })} title="בדלת, במדרגות הפנימיות לקומה העליונה, ומשם למטה (ATP 3-06.11, C-110)">
          במדרגות לראש
        </button>
      </div>
      <label>
        <input type="checkbox" checked={plan.grenades ?? true} onChange={(e) => set({ grenades: e.target.checked })} /> רימון לכל חדר לפני הכניסה אליו
      </label>
    </div>
  );
}
