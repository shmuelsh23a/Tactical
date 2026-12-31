import type { Side } from "../../engine/index.js";
import type { Briefing } from "../briefing.js";

interface BriefingViewProps {
  /** The side reading it; null while nobody has claimed the screen, when nothing is drawn. */
  reader: Side | null;
  /** Each side's briefing, of which only the reader's is shown. */
  briefings: Readonly<Record<Side, Briefing>>;
  /** What the button that closes it says: on to planning before the battle, back to the battle in it. */
  closeLabel: string;
  onClose: () => void;
}

/**
 * A side's briefing (`briefing.ts`): its higher headquarters' order to it, in
 * the five paragraphs, over the whole screen. Only the reader's own is drawn,
 * and nothing at all while the device is between players.
 */
export function BriefingView({ reader, briefings, closeLabel, onClose }: BriefingViewProps) {
  if (!reader) return null;
  const b = briefings[reader];
  return (
    <div className="briefing-overlay" role="dialog" aria-label={`תדריך — ${reader}`}>
      <article className={`briefing briefing-${reader.toLowerCase()}`}>
        <header>
          <div className={`chip chip-${reader.toLowerCase()}`}>{reader}</div>
          <h2>פקודת מבצע מהדרג הממונה</h2>
        </header>
        <section className="briefing-taskorg">
          <h3>כוח המשימה</h3>
          <div className="taskorg-groups">
            {b.taskOrganization.map((g) => (
              <div key={g.group}>
                <h4>{g.group}</h4>
                <ul>
                  {g.units.map((u, i) => (
                    <li key={i}>{u}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
        {b.paragraphs.map((p) => (
          <section key={p.number}>
            <h3>
              {p.number}. {p.heading}
            </h3>
            {p.parts.map((part, i) => (
              <div key={i} className="briefing-part">
                {part.heading && <h4>{part.heading}</h4>}
                {part.lines.map((line, j) => (
                  <p key={j}>{line}</p>
                ))}
              </div>
            ))}
          </section>
        ))}
        <button className="btn-primary" onClick={onClose}>
          {closeLabel}
        </button>
      </article>
    </div>
  );
}
