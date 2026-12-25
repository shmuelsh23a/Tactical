import { useState } from "react";
import { offersOrder, type ScenarioListing } from "../scenario.js";
import type { ComputerRole } from "../App.js";

interface ScenarioPickerProps {
  scenarios: readonly ScenarioListing[];
  /** The battle, and which side the computer takes; absent for two at one screen. */
  onPick: (scenario: ScenarioListing, vsComputer?: ComputerRole) => void;
  /** The battle in progress saved in this browser, to pick up again; null when there is none. */
  saved: { title: string; turn: number; vsComputer?: ComputerRole } | null;
  onResume: () => void;
  /** Why the battle saved here could not be picked up, in Hebrew; null when nothing went wrong. */
  savedProblem: string | null;
  /** A saved battle to review instead of fighting one. */
  onLoadRecording: (file: File) => void;
  /** Why the last file could not be reviewed, if it could not. */
  loadError: string | null;
}

/** "900 × 800 מ'", or in kilometres once a side reaches one. */
function extent(width: number, height: number): string {
  if (Math.max(width, height) < 1000) return `${width} × ${height} מ'`;
  const km = (m: number) => (m / 1000).toLocaleString("he-IL", { maximumFractionDigits: 1 });
  return `${km(width)} × ${km(height)} ק"מ`;
}

/** The ways to play, each with what the player does in it. */
const MODES: readonly { mode: ComputerRole | undefined; title: string; what: string }[] = [
  { mode: undefined, title: "שני שחקנים", what: "במחשב אחד, כל צד בתורו" },
  { mode: "defend", title: "תקיפה מול המחשב", what: "אתה מפקד התוקף, תור אחר תור" },
  { mode: "attack", title: "הגנה מול המחשב", what: "אתה מפקד המגן, תור אחר תור" },
  { mode: "opord", title: "פקודת מבצע: תקיפה", what: "כתוב את פקודת הפלוגה התוקפת, וצפה בה מבוצעת מול הגנת המחשב" },
  { mode: "opordDefend", title: "פקודת מבצע: הגנה", what: "כתוב את פקודת הפלוגה המגינה, וצפה בה מבוצעת מול התקפת המחשב" },
];

/**
 * The screen the app opens on: which battle to fight, or a saved one to
 * review. Nothing on it belongs to a side — both players read it before either
 * has taken one — so a card shows the spec's title, its brief and the size of
 * the ground, and no more.
 *
 * Who plays is chosen here too: two players passing one screen, or one
 * against the computer — which takes either side, so the player may attack
 * a position the computer holds or hold one the computer comes on against.
 *
 * A recording needs no battle picked first: it carries its own ground, and
 * the debrief chooses whose eyes to read it through.
 */
export function ScenarioPicker({ scenarios, onPick, saved, onResume, savedProblem, onLoadRecording, loadError }: ScenarioPickerProps) {
  const [vsComputer, setVsComputer] = useState<ComputerRole | undefined>(undefined);
  return (
    <div className="picker">
      <h1>בחירת תרחיש</h1>
      {saved && (
        <button className="picker-card picker-resume" onClick={onResume}>
          <h2>המשך קרב שמור</h2>
          <p>
            {saved.title} — {saved.turn > 0 ? `תור ${saved.turn}` : "תכנון משימה"}
            {saved.vsComputer === "defend"
              ? " · מול המחשב, אתה התוקף"
              : saved.vsComputer === "attack"
                ? " · מול המחשב, אתה המגן"
                : saved.vsComputer === "opord"
                  ? " · פקודת מבצע"
                  : saved.vsComputer === "opordDefend"
                    ? " · פקודת מבצע להגנה"
                    : " · שני שחקנים"}
          </p>
        </button>
      )}
      {saved && <p className="picker-note">נשמר קרב אחד: קרב חדש יחליף אותו ברגע שיתחיל.</p>}
      {savedProblem && <p className="picker-error">{savedProblem}</p>}
      {/* Each way of playing with what the player does in it (the UX pass, 2026-12-25: five bare buttons wrapped into boxes). */}
      {/* Native radios: one tab stop for the group, the arrow keys moving the choice. */}
      <div className="picker-modes" role="radiogroup" aria-label="אופן המשחק">
        {MODES.map((m) => (
          <label key={m.title} className={`picker-mode-card${vsComputer === m.mode ? " on" : ""}`}>
            <input
              type="radio"
              name="picker-mode"
              className="picker-mode-input"
              checked={vsComputer === m.mode}
              onChange={() => setVsComputer(m.mode)}
            />
            <span className="picker-mode-title">{m.title}</span>
            <span className="picker-mode-what">{m.what}</span>
          </label>
        ))}
      </div>
      {(vsComputer === "opord" || vsComputer === "opordDefend") && <p className="picker-note">בינתיים בתרחישי תל עזקה בלבד.</p>}
      <ul className="picker-list">
        {scenarios.filter((s) => (vsComputer !== "opord" && vsComputer !== "opordDefend") || offersOrder(s, vsComputer)).map((s) => (
          <li key={s.id}>
            <button className="picker-card" onClick={() => onPick(s, vsComputer)}>
              <h2>{s.title}</h2>
              <p>{s.brief}</p>
              <span className="picker-extent">{extent(s.mapWidth, s.mapHeight)}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="picker-review">
        <label className="btn-ghost" title="טעינת הקלטה שמורה לתחקיר">
          טען לתחקיר
          <input
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // allow re-loading the same file
              if (file) onLoadRecording(file);
            }}
          />
        </label>
        {loadError && <p className="picker-error">{loadError}</p>}
      </div>
    </div>
  );
}
