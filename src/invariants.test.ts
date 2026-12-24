import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Invariants that neither the compiler nor the linter can state.
 *
 * The three enforcement surfaces divide the work, one owner per rule:
 *
 *  - **The compiler** refuses a new `RecordedAction` that any of the four
 *    switches over it does not handle (`recording.ts`, both in `debriefView.ts`,
 *    and `describeAction`), so the disclosure rules cannot be skipped by
 *    omission.
 *  - **ESLint** (`eslint.config.js`) owns everything expressible as "this node
 *    may not appear": no `Math.random` or `Date.now` anywhere, no React, DOM,
 *    node globals or app imports inside the engine, no app import that bypasses
 *    the engine barrel. Those started life here as regexes over source text and
 *    were moved after a review found they only matched double quotes and could
 *    be blinded by a `//` inside a URL. A parser does not have those bugs.
 *  - **This file** takes what is left: a rule awkward to write as a selector,
 *    and a structural check that the compiler's own guards are still in place.
 */

const SRC = fileURLToPath(new URL("../src", import.meta.url));

/** Every TypeScript source file under `dir`, recursively. */
function sources(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...sources(full));
    else if (/\.tsx?$/.test(entry)) out.push(full);
  }
  return out;
}

const files = sources(SRC).map((path) => ({
  rel: path.slice(SRC.length + 1).split(sep).join("/"),
  text: readFileSync(path, "utf8"),
}));

/**
 * Source with comments stripped. A `//` preceded by `:` is left alone, so a URL
 * inside a string cannot swallow the rest of its line: over-stripping would
 * *hide* an offender, and that is the one direction this must not fail in.
 */
function code(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/gm, "$1");
}

/**
 * Every import specifier in a file: `from`, bare side-effect `import "…"` and
 * dynamic `import("…")`, in quotes of any kind. Nothing here enforces a quote
 * style, so a check that only saw double quotes could be stepped around.
 */
function imports(text: string): string[] {
  const spec = /\b(?:from|import)\s*\(?\s*["'`]([^"'`]+)["'`]/g;
  return [...code(text).matchAll(spec)].map((m) => m[1]!);
}

describe("the source tree is where these checks think it is", () => {
  it("finds the files, so a bad path cannot make the rest vacuous", () => {
    expect(files.length).toBeGreaterThan(40);
    expect(files.some((f) => f.rel === "app/debriefView.ts")).toBe(true);
  });
});

describe("module resolution: the extension has to be the one Node will look for", () => {
  it("gives every relative import a .js extension", () => {
    // TypeScript files import each other as ./thing.js — the path Node will
    // actually resolve after compilation. Omitting it compiles under some
    // settings and fails at runtime under others. Left here rather than in
    // ESLint because "a relative path that does not end in .js" is a clumsy
    // selector and a clear three lines of code.
    const offenders = files
      .flatMap((f) => imports(f.text).map((spec) => ({ rel: f.rel, spec })))
      .filter(({ spec }) => spec.startsWith("."))
      .filter(({ spec }) => !/\.(js|css|json)$/.test(spec))
      .map(({ rel, spec }) => `${rel} -> ${spec}`);
    expect(offenders).toEqual([]);
  });
});

describe("disclosure: the debrief cannot leak what a side never saw", () => {
  it("keeps every switch over a recorded action exhaustive", () => {
    // The compiler enforces this through `never` guards; this test is here so
    // the guards themselves cannot be quietly deleted — removing one turns a
    // compile error back into a silent default. If it fails, read rules
    // decision 13 before "fixing" it.
    const guardsIn = (rel: string) =>
      (files.find((f) => f.rel === rel)?.text.match(/const never: never = action/g) ?? []).length;

    expect(guardsIn("app/debriefView.ts")).toBe(2); // may it be seen / what it produced
    expect(guardsIn("app/debriefText.ts")).toBe(1); // how it is narrated
    expect(guardsIn("engine/recording.ts")).toBe(1); // how it replays
  });
});

describe("disclosure: the live log cannot leak what a side never saw", () => {
  const appText = files.find((f) => f.rel === "app/App.tsx")!.text;

  it("gives every log line an audience", () => {
    // `pushLog`'s third argument is required, so a line without one does not
    // compile — but a call passing a bare `Side` where an `Audience` belongs
    // used to be the whole bug, and it is the shape a reader reaches for from
    // memory. Catch it as text as well (rules decision 17).
    const calls = [...code(appText).matchAll(/pushLog\(/g)];
    expect(calls.length).toBeGreaterThan(20);
    const bareSide = code(appText).match(
      /pushLog\([^;]*?,\s*"[a-z]+",\s*(viewingSide|side|unit\.side|observer\.side)\s*,?\s*\)/g,
    );
    expect(bareSide).toBeNull();
  });

  it("keeps the panel filtering on the reader, not on the chip", () => {
    // The chip is decoration; `readers` is the rule. A panel that stopped
    // filtering would still render, look right, and show both sides everything
    // — which is exactly the state this replaced.
    const panel = files.find((f) => f.rel === "app/components/LogPanel.tsx")!.text;
    expect(code(panel)).toMatch(/readableBy\(\s*e\s*,\s*reader\s*\)/);
  });

  it("gives the panel no reader while nobody has claimed the screen", () => {
    // `viewingSide` is the *incoming* activation's side, and at a handoff the
    // device is still in the outgoing player's hands — so a panel filtered to
    // `viewingSide` there shows him the next side's private log. The gate is
    // the same `!showHandoff` every other sidebar block is already under.
    // Every log panel the app renders, not the first in the file: a second
    // panel added above the battle's would otherwise take its place here and
    // leave the battle's unguarded.
    const readers = [...code(appText).matchAll(/reader=\{[^}]*\}/gs)].map((m) => m[0]);
    expect(readers.length).toBeGreaterThan(0);
    for (const reader of readers) {
      expect(reader).toContain("!showHandoff");
      expect(reader).toContain("null");
    }
  });
});

/**
 * The ground is third-party data, and the licence has to keep saying so.
 *
 * Everything under `src/app/maps/` is fetched from OpenStreetMap (ODbL) or
 * from the AWS Terrain Tiles (SRTM, public domain). `LICENSE` used to carve it
 * out **by naming each file**, and the carve-out did not extend itself: Tel
 * Azeka shipped on 2026-09-16 and was not added to it until five days later.
 * Ground fetched at runtime and maps players export cannot be named at all, so
 * since 2026-09-24 the clause covers map data **by source, wherever it is
 * found**: the whole directory, the runtime cache, and every exported file.
 * What can still go missing is the attribution on a module itself, so that is
 * what is checked per file now.
 */
describe("the third-party data carve-out", () => {
  const licence = readFileSync(fileURLToPath(new URL("../LICENSE", import.meta.url)), "utf8");
  const mapsDir = join(SRC, "app", "maps");
  const maps = readdirSync(mapsDir).filter((f) => /\.tsx?$/.test(f));

  it("has a map to cover in the first place", () => {
    expect(maps.length).toBeGreaterThanOrEqual(2);
  });

  it("covers the whole maps directory, runtime data and exported files", () => {
    // The three places map data lives. Drop one and data found there is back
    // under the proprietary terms, which the ODbL does not allow.
    expect(licence).toContain("every file under src/app/maps/, whatever it is named");
    expect(licence).toContain("fetches or caches while it runs");
    expect(licence).toContain("generates or exports");
  });

  it("has every map module state where its data came from", () => {
    for (const file of maps) {
      const text = readFileSync(join(mapsDir, file), "utf8");
      const attributed =
        text.includes("OpenStreetMap contributors, ODbL") ||
        text.includes("Terrain Tiles courtesy of Mapzen");
      expect(attributed, file).toBe(true);
    }
  });

  it("still states both sets of terms the data came with", () => {
    // Losing either attribution is a licence breach rather than a typo, so the
    // words are pinned and not just the sources.
    expect(licence).toContain("OpenStreetMap");
    expect(licence).toContain("ODbL");
    expect(licence).toContain("Terrain Tiles courtesy of Mapzen");
    expect(licence).toContain("SRTM");
  });
});

/**
 * A doc comment belongs to the declaration under it. Code slipped in between
 * the two leaves the old comment on top of the new one's, describing whatever
 * the editor or the next reader takes it to describe: three reviews in a row
 * (2026-12-24) caught one by eye, in `drill.ts`, `tools/jev-sim.ts` and
 * `chartText.ts`, and the tree then held 31 more. Two doc comments in a row
 * are refused, in `src/` and in `tools/` (which ESLint does not read).
 * Deliberately that narrow: the TypeScript under `src/`, and the scripts at
 * the top of `tools/` (`.ts`, `.tsx`, `.mjs`), where every case so far was.
 * Two doc comments with a blank line between are not refused: that is a
 * file's own header above its first declaration's, 32 of them in the tree.
 */
describe("doc comments: one to a declaration", () => {
  const TOOLS = fileURLToPath(new URL("../tools", import.meta.url));
  const tools = readdirSync(TOOLS)
    .filter((entry) => /\.(tsx?|mjs)$/.test(entry))
    .map((entry) => ({ rel: `tools/${entry}`, text: readFileSync(join(TOOLS, entry), "utf8") }));

  it("reads the tools as well as the source", () => {
    expect(tools.map((f) => f.rel)).toContain("tools/jev-sim.ts");
  });

  it("never puts a doc comment straight after another", () => {
    const stacked = [...files.map((f) => ({ ...f, rel: `src/${f.rel}` })), ...tools].flatMap(({ rel, text }) =>
      [...text.matchAll(/\*\/[ \t]*\r?\n[ \t]*\/\*\*/g)].map((m) => `${rel}:${text.slice(0, m.index).split("\n").length}`),
    );
    expect(stacked, "a doc comment orphaned by code inserted under it: move it to its declaration, or merge the two").toEqual([]);
  });
});
