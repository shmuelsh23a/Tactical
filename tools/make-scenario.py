"""Lay a battle out on a window of real ground, without editing TypeScript.

The ground is already a tool's output — `tools/fetch-dtm.py` writes the relief
and `tools/fetch-osm.py` what stands on it. This writes the third module: the
**scenario**, the forces and charges placed on that window, from a small JSON
spec. It is the last of backlog 6: a battle laid out by describing it rather
than by hand-editing a TypeScript module.

Usage (from the repo root):

    python tools/make-scenario.py tools/scenarios/yokneam-illit.json
    python tools/make-scenario.py <spec> --fetch-map     # ...and refetch the ground

By default the ground is left alone and only the scenario module is written:
refetching a window moves the data under a battle already placed on it, and the
demo's own test pins sight lines that live within a metre or two of a house.
Pass `--fetch-map` deliberately, and re-verify the layout afterwards.

The spec, in full — everything not marked optional is required:

    {
      "slug": "yokneamIllit",              module name: src/app/scenarios/<slug>.ts
      "title": "...",                       shown in the app
      "brief": "...",                       the picker's line on it (see below)
      "briefing": {                         each side's briefing (see below)
        "terrain": "...",
        "BLUE": {"enemy": "...", "higher": "...", "intent": "...", "mission": "..."},
        "RED": {...}
      },
      "seed": 2026,                         default seed for the battle
      "trackIntel": true,                   optional (default true)
      "enforceC2": true,                    optional (default true)
      "morale": true,                       optional (default false; decision 19)
      "locationError": true,                optional (default true): a sighting
                                            reports where its observer judged
                                            the force to be (decision 51)
      "stillDetection": true,               optional (default true): a force in
                                            position finds a still enemy beyond
                                            20 m (decision 53)
      "binoculars": true,                   optional (default true): scouts carry
                                            binoculars (decision 54)
      "keepEyesOn": true,                   optional (default true): a force in
                                            position keeps its eyes on what it
                                            found, and a longer look sharpens
                                            the report (decision 54)
      "commandSuccession": true,            optional (default true): losing a
                                            command group has effect (decision 55)
      "breachingCharges": 3,                optional (default 2): the breaching
                                            charges a breach squad named in
                                            planning carries, sized to the
                                            objective (decision 125)
      "chargesCarried": 4,                  optional (default 2): the mines and
                                            IEDs a force that may lay them
                                            carries (decision 127)
      "timeLimit": 45,                      optional: the turn the attackers must
                                            win by, or the attack fails (decision
                                            58); needs "attackers", and the brief
                                            gains a sentence stating it
      "approach": "south",                  optional: the map edge the attackers
                                            come from, as the defender's brief
                                            gives it (the avenue of approach,
                                            not where they stand); needs
                                            "attackers"
      "commandEchelon": {"BLUE": "company"}, optional: what each side's player
                                            commands (decision 37); undeclared,
                                            the engine reads it off the forces
      "fireSupport": {"BLUE": [{"weapon": "mortar", "missions": 4}]},
                                            optional: each side's fire missions
                                            (decision 34), with "roundsForEffect"
                                            if not the weapon's default
      "about": ["prose..."],                optional: the module's doc comment
      "window": {
        "lat": 32.645, "lon": 35.085,       centre of the ground
        "width": 900, "height": 800,        metres; the map extent the app draws
        "spacing": 10,                      optional (default 10), DTM sample step
        "place": "one line for the header", optional
        "heightfield": "ramatMenashe",      modules under src/app/maps/ holding the
        "objects": "ramatMenasheObjects",   relief and the objects; written by the
        "constant": "RAMAT_MENASHE"         fetch tools, named by their --name
      },
      "forces": [
        { "id": "BLUE-1", "name": "...", "side": "BLUE", "kind": "infantry",
          "echelon": "squad", "soldiers": 8, "at": [250, 80] },
        { "id": "BLUE-1-MG", "side": "BLUE", "kind": "infantry",
          "mediumMg": true, "soldiers": 3, "at": [250, 80] },
        { "id": "RED-TANK", "side": "RED", "kind": "vehicle", "at": [520, 500],
          "facing": 270 },
        { "id": "RED-HQ", "side": "RED", "kind": "command", "echelon": "platoon",
          "personnel": 3, "at": [436, 599] }
      ],
      "charges": [
        { "side": "RED", "type": "antiPersonnel", "at": [330, 240] }
      ]
    }

A force may also carry, all optional:

    "facing": 0                   degrees, 0 along +x: a vehicle's hull; for any
                                  other force the way its prepared position
                                  faces, so only with a baseCover (decision 85:
                                  its cover counts in full only toward it)
    "camouflaged": true | turns   true means fully camouflaged from the first
                                  turn - a position prepared before the battle
    "baseCover": "partial"|"full" protection it holds without digging
    "scouting": true              out scouting from the start
    "canLayCharges": true         an insurgent or special force (decision 16)
    "breachingCharges": 4         breaching charges it carries from the start:
                                  an attached engineer force (decision 125)
    "chargesCarried": 6           mines and IEDs it carries, beside
                                  "canLayCharges" (decision 127); else the spec's
    "below": "t1"                 in its side's tunnel of that id from the start
                                  (decision 137): off the map, out of its sight
                                  and fire, until the enemy clears the tunnel
    "reserve": true               held back as its platoon's reserve: it holds
                                  its position until one of the platoon's
                                  forward positions is lost, then retakes it
                                  by the drill (decision 60); a defending
                                  squad only, with a forward squad of its
                                  platoon (read off the id: RED-A-1 is RED-A's)
    "readiness": 2                1 unaware, 2 alert, 3 stood to (decision 86):
                                  who can be caught unready; a side's default
                                  can be given at the top of the spec as
                                  "readiness": {"RED": 1}. Alert when not given.
    "motivation": "normal"        poor|low|normal|high|fanatic - the floor of its
                                  men's starting morale (decision 19)
    "experience": "regular"       green|regular|veteran|elite (decision 19)
    "quality": {"type": "regular", "experience": "experienced"}
                                  a cell of the force-quality matrix (decision
                                  83): type irregular|regular|elite, experience
                                  inexperienced|experienced|veryExperienced. It
                                  sets motivation and experience, and the gap
                                  between two forces' cells acts on small arms
                                  and the assault (decision 84); a motivation
                                  given beside it overrides the cell's (a
                                  fanatical irregular), an experience is refused

`motivation`, `experience` and `quality` are refused on a vehicle (a crew carries no
morale yet) and in a battle played without `morale`, where they would do
nothing at all.

`brief` is the Hebrew the scenario picker shows under the title, and it is read
by **both players before either has taken a side** — so it is a tasking, not an
intelligence summary: who attacks, who holds, and where. No order of battle, no
charges, nothing a side would have to find out. `about` is the place for the
lesson the ground teaches; it is for whoever maintains the battle, not a player.

`briefing` is what each side's higher headquarters tells it before it plans, as
the five-paragraph order gives it (`src/app/briefing.ts`, which generates the
rest from the battle: its own forces, fire support, deadline, reinforcement,
loads and command). Each side reads only its own. `terrain` is the ground both
hold maps of; per side, `enemy` is higher's intelligence estimate — size, kind,
where it is thought to be and what it is likely to do, as an estimate, never
the battle's exact forces — `higher` the higher unit's mission and the forces
beside this one, `intent` the higher commander's purpose and end state, and
`mission` the side's own task and purpose (the deadline is added from the
battle).

`tunnels` (optional) draws the networks under the ground (README decision 137;
docs/underground-design.md), each

    { "id": "t1", "side": "RED",                    whose network it is
      "legs": [ { "points": [[100, 50], [140, 50]], passages, by their turns;
                  "mobility": "semiRestricted",       a junction is a point that
                  "widthM": 1, "wander": true } ],    ends three legs or more
      "chambers": [ { "at": [140, 50], "widthM": 4, "depthM": 4 } ],
      "portals": [ { "id": "w", "at": [100, 50], "knownToEnemy": true,
                     "bunker": { "exit": "east" } } ] }

mobility is ATP 3-21.51's restricted | semiRestricted | unrestricted; a leg
without widthM has its width drawn from the mobility's, and a wandering leg its
turns, on the tunnel's own stream. A portal is at a leg's end. Nothing on the
map shows a tunnel; the engine refuses one with a space no portal reaches. A
portal with `bunker` is a buried bunker (decision 137, question 13 (b)): its
side's men below within 3 m of it fire onto the map through loopholes all round
but `exit`, the way its passage leads in, and are fired at, in full cover.

`bunkers` (optional) puts fighting works above the ground (decision 137,
question 13 (a)), each

    { "id": "b1", "at": [300, 200], "widthM": 4, "depthM": 3, "exit": "south" }

a building of one room, `widthM` east-west by `depthM` north-south about `at`,
its exit door in the face named and loopholes round the others; fought by
Knock Out a Bunker. A map carries no bunkers, so the spec draws them.

`trenches` (optional) digs trenches in the open (decision 137, question 14),
each

    { "id": "tr1", "side": "RED",                   whose position it is
      "legs": [ { "points": [[100, 50], [140, 60]], runs, by their corners;
                  "widthM": 1 } ] }                   legs meet at their ends

drawn on both sides' maps. A force within 3 m of a leg (and its half-width) is
in it, with full cover; an assault on a force in it goes in over its side, by
Enter a Trench to Secure a Foothold, fought on the trench's own grid. The
engine refuses a trench whose legs do not join, at the first assault into it;
`scenarioCatalogue.test.ts` digs every scenario's trenches and fails first.

With `"covered": true` a trench has a roof over it and is a tunnel (the author,
2027-01-01): written into the map's tunnels, not its trenches, nothing of it on
the map, its legs the passages (walked single file, semiRestricted, at the
trench's width), a portal at each end no other leg shares, known to its own
side only. An open trench is on both sides' maps.

`at` is **metres east and south of the window's north-west corner**, the same
frame as the heightfield and the map the app draws. It may instead be given as
`{"lat": ..., "lon": ...}` and is converted with the window's own projection, so
a position read off a real map does not have to be measured by hand.

What it refuses (the spec is wrong, not the ground):

  * a force or a charge outside the window
  * two forces sharing an id
  * a side with no force at all
  * a vehicle given `soldiers`, or infantry given `facing`
  * an unknown key anywhere - a misspelt `camouflaged` would otherwise be
    silently dropped and the force would fight undressed

What it does **not** check: anything that is a rule. Whether a force can see
another, what cover the ground gives it, whether the battle is any good - all of
that belongs to the engine, and the way to pin it is a test beside the generated
module (`src/app/scenario.test.ts` is the worked example). With `--fetch-map`
the tool has the relief in hand and prints each force's ground height and its
distance to the nearest object, which is placement information rather than a
rule.

Standard library only, like the other tools.
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import math
import re
import sys
from datetime import date
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
MAPS_DIR = ROOT / "src" / "app" / "maps"
SCENARIOS_DIR = ROOT / "src" / "app" / "scenarios"


def load_tool(filename: str):
    """Import a sibling tool. Their names have hyphens, so `import` will not."""
    path = Path(__file__).resolve().parent / filename
    spec = importlib.util.spec_from_file_location(path.stem.replace("-", "_"), path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"cannot load {path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


# ---- the spec ----

WINDOW_KEYS = {"lat", "lon", "width", "height", "spacing", "place", "heightfield", "objects", "constant"}
FORCE_KEYS = {
    "id", "name", "side", "kind", "echelon", "soldiers", "personnel", "at", "facing", "vehicleClass",
    "camouflaged", "baseCover", "scouting", "canLayCharges", "breachingCharges", "chargesCarried", "reserve", "note",
    "mediumMg", "below",
    "motivation", "experience", "quality", "readiness",
}
MOTIVATIONS = {"poor", "low", "normal", "high", "fanatic"}
EXPERIENCES = {"green", "regular", "veteran", "elite"}
FORCE_TYPES = {"irregular", "regular", "elite"}
COMBAT_EXPERIENCE = {"inexperienced", "experienced", "veryExperienced"}
CHARGE_KEYS = {"side", "type", "at", "armed", "detected"}
SPEC_KEYS = {
    "slug", "title", "brief", "seed", "trackIntel", "enforceC2", "morale", "locationError", "stillDetection", "binoculars", "keepEyesOn", "commandSuccession", "breachingCharges", "chargesCarried", "timeLimit", "delayUntil", "about", "window", "forces", "charges",
    "commandEchelon", "fireSupport", "attackers", "readiness", "reinforcement", "approach", "briefing", "tunnels",
    "bunkers", "trenches",
}
TRENCH_KEYS = {"id", "side", "legs", "covered"}
TRENCH_LEG_KEYS = {"points", "widthM"}
BUNKER_KEYS = {"id", "at", "widthM", "depthM", "exit"}
FACINGS = {"north", "east", "south", "west"}
TUNNEL_KEYS = {"id", "side", "legs", "chambers", "portals"}
LEG_KEYS = {"points", "mobility", "widthM", "wander"}
CHAMBER_KEYS = {"at", "widthM", "depthM"}
PORTAL_KEYS = {"id", "at", "knownToEnemy", "bunker"}
MOBILITIES = {"restricted", "semiRestricted", "unrestricted"}
BRIEFING_KEYS = {"terrain", "BLUE", "RED"}
SIDE_BRIEFING_KEYS = {"enemy", "higher", "intent", "mission"}
EDGES = {"north", "south", "east", "west"}
ALLOTMENT_KEYS = {"weapon", "missions", "roundsForEffect", "tubes"}
# The indirect-fire weapons a side can be allotted. Whether its echelon may
# call them is a rule (decision 37), and the engine refuses that when the
# battle is built: `scenarioCatalogue.test.ts` builds every battle.
FIRE_WEAPONS = {"mortar", "artillery", "lightMortar", "heavyMortar"}
KINDS = {"infantry", "vehicle", "command"}
# What each kind may carry beyond the common keys. A key spelt correctly but
# given to the wrong kind is refused rather than dropped: `soldiers` on a
# command group would otherwise leave a 3-man HQ where 9 men were asked for,
# which is the same silent failure the unknown-key check exists to stop.
KIND_KEYS = {
    # `facing` is a vehicle's hull, or the way any other force's position faces (decision 85).
    # `mediumMg` makes it a machine gun team: a crew-served medium machine
    # gun, firing to the published 800 m (rules decision 90).
    "infantry": {"echelon", "soldiers", "reserve", "facing", "mediumMg", "breachingCharges"},
    "command": {"echelon", "personnel", "facing"},
    "vehicle": {"facing", "vehicleClass"},
}
DEFAULT_ECHELON = {"infantry": "squad", "command": "platoon", "vehicle": "squad"}
SLUG = re.compile(r"[A-Za-z][A-Za-z0-9]*$")
SIDES = {"RED", "BLUE"}
ECHELONS = {"team", "squad", "platoon", "company", "battalion", "brigade"}
COVER = {"none", "partial", "full"}
CHARGE_TYPES = {"antiPersonnel", "antiTank"}
# What kind of vehicle (rules decision 78); absent, a main battle tank.
VEHICLE_CLASSES = {"mbt", "heavyApc", "lightApc", "soft"}


# The defender's reinforcement (rules decision 122, the author, 2026-10-25):
# about a quarter of its men, rounded to a fire team or to squads; arriving
# between two-thirds of the deadline less and more REINFORCEMENT_SPREAD
# turns; at the map edge behind the defenders, on the line from the
# attackers' start through them; with REINFORCEMENT_MISSIONS more missions
# of the defender's lightest tube, if it has one. ⚠️ Ours: the 4 missions,
# the 10 m inset and the 15 m between its forces.
REINFORCEMENT_SPREAD = 5
REINFORCEMENT_MISSIONS = 4
TUBE_ORDER = ["lightMortar", "mortar", "heavyMortar", "artillery"]


def reinforcement(spec: dict[str, Any]) -> dict[str, Any] | None:
    """The defender's reinforcement, from the spec (decision 122); None where there is none."""
    if spec.get("reinforcement") is False or not spec.get("attackers"):
        return None
    attackers = set(spec["attackers"])
    defender = next((side for side in sorted(SIDES) if side not in attackers), None)
    deadline = spec.get("timeLimit") or spec.get("delayUntil")
    if not defender or not deadline:
        return None
    infantry = lambda side: [f for f in spec["forces"] if f["side"] == side and f.get("kind") == "infantry"]
    men = sum(int(f.get("soldiers", 0)) for f in infantry(defender))
    if men == 0:
        return None
    quarter = men / 4
    # Like the defenders' own squads (the review of decision 122): their most common size, quality,
    # motivation, experience and readiness, so a raid's irregulars are reinforced by irregulars.
    squads = [f for f in infantry(defender) if not f.get("mediumMg")] or infantry(defender)
    def modal(key: str) -> Any:
        values = [json.dumps(f.get(key), sort_keys=True) for f in squads]
        best = max(sorted(set(values)), key=values.count)
        return json.loads(best)
    squad_size = int(modal("soldiers") or 8)
    dress = {k: modal(k) for k in ("quality", "motivation", "experience") if modal(k) is not None}
    level = modal("readiness") if modal("readiness") is not None else spec.get("readiness", {}).get(defender)
    if level is not None:
        dress["readiness"] = level
    sizes = [4] if quarter < 6 else [squad_size] * max(1, round(quarter / squad_size))
    centre = round(2 * deadline / 3)
    # Never in the last REINFORCEMENT_SPREAD turns, when it could no longer matter (the author, 2026-10-25).
    window = [max(1, centre - REINFORCEMENT_SPREAD), min(centre + REINFORCEMENT_SPREAD, deadline - REINFORCEMENT_SPREAD)]
    # The line from the attackers' start through the defenders, to the map edge behind them.
    mean = lambda fs: (sum(f["at"][0] for f in fs) / len(fs), sum(f["at"][1] for f in fs) / len(fs))
    ax, ay = mean(infantry(next(iter(sorted(attackers)))) or spec["forces"])
    dx_, dy_ = mean(infantry(defender))
    w, h = float(spec["window"]["width"]), float(spec["window"]["height"])
    ux, uy = dx_ - ax, dy_ - ay
    norm = (ux * ux + uy * uy) ** 0.5 or 1.0
    ux, uy = ux / norm, uy / norm
    inset = 10.0
    reach = []
    if ux > 1e-9: reach.append((w - inset - dx_) / ux)
    if ux < -1e-9: reach.append((inset - dx_) / ux)
    if uy > 1e-9: reach.append((h - inset - dy_) / uy)
    if uy < -1e-9: reach.append((inset - dy_) / uy)
    t = max(0.0, min(reach)) if reach else 0.0
    ex, ey = dx_ + ux * t, dy_ + uy * t
    px, py = -uy, ux
    units = []
    for k, n in enumerate(sizes):
        off = (k - (len(sizes) - 1) / 2) * 15.0
        x = min(max(ex + px * off, inset), w - inset)
        y = min(max(ey + py * off, inset), h - inset)
        units.append({"id": f"{defender}-REINF-{k + 1}", "soldiers": n, "at": [round(x), round(y)], "name": f"תגבורת {k + 1}", "dress": dress})
    fire = []
    allotted = {a["weapon"]: a for a in spec.get("fireSupport", {}).get(defender, [])}
    lightest = next((w_ for w_ in TUBE_ORDER if w_ in allotted), None)
    if lightest:
        a = allotted[lightest]
        fire.append({"weapon": lightest, "missions": REINFORCEMENT_MISSIONS, **({"roundsForEffect": a["roundsForEffect"]} if "roundsForEffect" in a else {}), **({"tubes": a["tubes"]} if "tubes" in a else {})})
    return {"side": defender, "window": window, "units": units, "fire": fire}


def brief_with_deadline(spec: dict[str, Any]) -> str:
    """The brief, the mission's deadline when it has one (decision 58), and when the enemy may be reinforced (decision 122)."""
    brief = spec["brief"].rstrip()
    if "delayUntil" in spec:
        brief += " על המגן להשהות את התקיפה עד תור " + str(spec["delayUntil"]) + "."
    if "timeLimit" in spec:
        brief += " יש להשלים את המשימה עד תור " + str(spec["timeLimit"]) + "."
    r = reinforcement(spec)
    if r:
        brief += " תגבורת של המגן עשויה להגיע בין תור " + str(r["window"][0]) + " לתור " + str(r["window"][1]) + "."
    return brief


class SpecError(Exception):
    """The spec says something the tool will not write."""


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SpecError(message)


def require_int(given: dict[str, Any], key: str, where: str, low: int, high: int) -> None:
    """A count is a whole number in range. JSON will happily carry 8.7."""
    if key not in given:
        return
    value = given[key]
    require(
        isinstance(value, int) and not isinstance(value, bool) and low <= value <= high,
        f"{where}: {key} must be a whole number between {low} and {high}",
    )


def is_level(v: Any) -> bool:
    """A readiness level: 1, 2 or 3, as a whole number (True and 1.0 are not)."""
    return isinstance(v, int) and not isinstance(v, bool) and v in (1, 2, 3)


def require_bool(given: dict[str, Any], key: str, where: str) -> None:
    """`"false"` is a string, and a string is true in TypeScript."""
    if key in given:
        require(isinstance(given[key], bool), f"{where}: {key} must be true or false")


def check_keys(where: str, given: dict[str, Any], allowed: set[str]) -> None:
    unknown = sorted(set(given) - allowed)
    require(not unknown, where + ": unknown key(s) " + ", ".join(unknown))


def to_metres(at: Any, window: dict[str, Any], where: str) -> tuple[float, float]:
    """A position, in metres east and south of the window's north-west corner."""
    if isinstance(at, dict):
        check_keys(where + ".at", at, {"lat", "lon"})
        require("lat" in at and "lon" in at, where + ".at: needs both lat and lon")
        # Borrowed from fetch-osm.py rather than rewritten, because a position
        # given in degrees has to land where that tool put the ground: two
        # equirectangular projections with different constants disagree by a
        # metre at this window's edge and grow with the window.
        local = load_tool("fetch-osm.py").to_local(
            float(window["lat"]), float(window["lon"]), float(window["width"]), float(window["height"])
        )
        return local({"lat": float(at["lat"]), "lon": float(at["lon"])})
    require(
        isinstance(at, (list, tuple)) and len(at) == 2,
        where + ".at: expected [x, y] in metres or {lat, lon}",
    )
    return float(at[0]), float(at[1])


def check_briefing(briefing: Any) -> None:
    """Each side's briefing text: the ground, then per side its enemy, higher, intent and mission, all Hebrew lines."""
    require(isinstance(briefing, dict), "spec: briefing must be an object")
    check_keys("briefing", briefing, BRIEFING_KEYS)
    for key in sorted(BRIEFING_KEYS):
        require(key in briefing, f"briefing: missing {key}")
    require(isinstance(briefing["terrain"], str) and briefing["terrain"].strip() != "", "briefing.terrain must be a line of text")
    for side in sorted(SIDES):
        text = briefing[side]
        require(isinstance(text, dict), f"briefing.{side} must be an object")
        check_keys(f"briefing.{side}", text, SIDE_BRIEFING_KEYS)
        for key in sorted(SIDE_BRIEFING_KEYS):
            require(
                isinstance(text.get(key), str) and text[key].strip() != "",
                f"briefing.{side}.{key} must be a line of text (the side's briefing shows it)",
            )
        # Paragraph 2 is one sentence, the deadline before the purpose (the author, 2026-12-26):
        # the purpose is found by its ", כדי ", so the mission must have one.
        require(", כדי " in text["mission"], f"briefing.{side}.mission must give its purpose after \", כדי \" (the deadline goes before it)")


def parse(spec: dict[str, Any]) -> dict[str, Any]:
    """Validate the spec and resolve every position to window metres."""
    check_keys("spec", spec, SPEC_KEYS)
    for key in ("slug", "title", "brief", "briefing", "seed", "window", "forces"):
        require(key in spec, f"spec: missing {key}")
    check_briefing(spec["briefing"])
    for key in ("title", "brief"):
        require(
            isinstance(spec[key], str) and spec[key].strip() != "",
            f"spec: {key} must be a line of text (the picker shows it)",
        )
    # The slug becomes a file name and a function name.
    require(
        isinstance(spec["slug"], str) and SLUG.match(spec["slug"]) is not None,
        "spec: slug must be a letter followed by letters or digits (it names a module and a function)",
    )
    # The seed is the whole of a battle's determinism: a float here would be
    # written back through a float formatter and quietly rounded.
    require(
        isinstance(spec["seed"], int) and not isinstance(spec["seed"], bool),
        "spec: seed must be a whole number",
    )
    require_bool(spec, "trackIntel", "spec")
    require_bool(spec, "enforceC2", "spec")
    require_bool(spec, "morale", "spec")
    if "readiness" in spec:
        require(
            isinstance(spec["readiness"], dict)
            and set(spec["readiness"]) <= SIDES
            and all(is_level(v) for v in spec["readiness"].values()),
            'spec: readiness is {"RED": 1|2|3, "BLUE": 1|2|3}',
        )
    require_bool(spec, "locationError", "spec")
    require_bool(spec, "commandSuccession", "spec")
    require_int(spec, "timeLimit", "spec", 1, 1000)
    require_int(spec, "breachingCharges", "spec", 0, 50)
    require_int(spec, "chargesCarried", "spec", 0, 50)
    require(
        spec.get("reinforcement", False) is False,
        "spec: reinforcement is written by the tool (decision 122); the only value a spec may give is false, for none",
    )
    require(
        "timeLimit" not in spec or bool(spec.get("attackers")),
        "spec: timeLimit needs attackers (the deadline is the attack's)",
    )
    require_int(spec, "delayUntil", "spec", 1, 1000)
    require(
        "approach" not in spec or (spec["approach"] in EDGES and bool(spec.get("attackers"))),
        "spec: approach is the edge the attackers come from: north, south, east or west, and needs attackers",
    )
    require(
        "delayUntil" not in spec or bool(spec.get("attackers")),
        "spec: delayUntil needs attackers (the delay is the defence's against them)",
    )
    require(
        "delayUntil" not in spec or "timeLimit" not in spec,
        "spec: a delay's turn is the attack's deadline: give delayUntil or timeLimit, not both",
    )
    for key in ("stillDetection", "binoculars", "keepEyesOn"):
        require_bool(spec, key, "spec")
        require(
            not (spec.get(key) and spec.get("trackIntel") is False),
            f"spec: {key} needs trackIntel (nothing is reported without it)",
        )
    require(
        not (spec.get("locationError") and spec.get("trackIntel") is False),
        "spec: locationError needs trackIntel (nothing is reported without it)",
    )
    for key in ("commandEchelon", "fireSupport"):
        require(isinstance(spec.get(key, {}), dict), f"spec: {key} must be an object keyed by side")
    attackers = spec.get("attackers", [])
    require(isinstance(attackers, list), "spec: attackers must be a list of sides")
    for side in attackers:
        require(side in SIDES, f"attackers: {side} is not RED or BLUE")
    require(len(set(attackers)) == len(attackers), "attackers: a side named twice")
    for side, echelon in spec.get("commandEchelon", {}).items():
        require(side in SIDES, f"commandEchelon: {side} is not RED or BLUE")
        require(echelon in ECHELONS, f"commandEchelon.{side}: unknown echelon {echelon!r}")
    for side, allotments in spec.get("fireSupport", {}).items():
        require(side in SIDES, f"fireSupport: {side} is not RED or BLUE")
        require(isinstance(allotments, list), f"fireSupport.{side}: expected a list of allotments")
        weapons: set[str] = set()
        for a in allotments:
            where = f"fireSupport.{side}"
            check_keys(where, a, ALLOTMENT_KEYS)
            require(a.get("weapon") in FIRE_WEAPONS, f"{where}: weapon must be one of {sorted(FIRE_WEAPONS)}")
            require(a["weapon"] not in weapons, f"{where}: one allotment a weapon")
            weapons.add(a["weapon"])
            require("missions" in a, f"{where}: missing missions")
            require_int(a, "missions", where, 0, 100)
            require_int(a, "roundsForEffect", where, 1, 100)
            require_int(a, "tubes", where, 1, 6)
    window = spec["window"]
    check_keys("window", window, WINDOW_KEYS)
    for key in ("lat", "lon", "width", "height", "heightfield", "objects", "constant"):
        require(key in window, f"window: missing {key}")
    width, height = float(window["width"]), float(window["height"])

    forces: list[dict[str, Any]] = []
    seen: set[str] = set()
    for force in spec["forces"]:
        where = "force " + str(force.get("id", "?"))
        check_keys(where, force, FORCE_KEYS)
        for key in ("id", "side", "kind", "at"):
            require(key in force, f"{where}: missing {key}")
        require(force["id"] not in seen, f"{where}: duplicate id")
        # A platoon is shown by its key's number, or one capital letter counted from 1 (platoonName.ts):
        # in "BLUE-1-2" or "RED-A-MG1" the second part is the platoon's.
        parts = str(force["id"]).split("-")
        require(len(parts) < 3 or parts[1].isdigit() or re.fullmatch(r"[A-Z]", parts[1]) is not None,
                f"{where}: the platoon's part of the id must be its number or one capital letter (it is shown as \"מחלקה N\")")
        seen.add(force["id"])
        require(force["side"] in SIDES, f"{where}: side must be RED or BLUE")
        require(force["kind"] in KINDS, f"{where}: kind must be one of {sorted(KINDS)}")
        kind = force["kind"]
        misplaced = sorted((set(force) & (set().union(*KIND_KEYS.values()))) - KIND_KEYS[kind])
        require(
            not misplaced,
            f'{where}: a force of kind "{kind}" has no ' + ", ".join(misplaced),
        )
        require(force.get("echelon", DEFAULT_ECHELON[kind]) in ECHELONS, f"{where}: unknown echelon")
        require_int(force, "soldiers", where, 1, 60)
        require_int(force, "personnel", where, 1, 60)
        require_int(force, "facing", where, 0, 359)
        require("vehicleClass" not in force or force["vehicleClass"] in VEHICLE_CLASSES, f"{where}: unknown vehicleClass")
        require_bool(force, "scouting", where)
        require_bool(force, "canLayCharges", where)
        require_int(force, "breachingCharges", where, 1, 50)
        require_int(force, "chargesCarried", where, 0, 50)
        require("chargesCarried" not in force or force.get("canLayCharges") is True, f"{where}: chargesCarried is for a force that may lay charges (canLayCharges)")
        require_bool(force, "reserve", where)
        require("below" not in force or (isinstance(force["below"], str) and kind in ("infantry", "command")), f"{where}: below names a tunnel, for infantry or a command group")
        if force.get("camouflaged") is not True:
            require_int(force, "camouflaged", where, 0, 100)
        if "baseCover" in force:
            require(force["baseCover"] in COVER, f"{where}: baseCover must be one of {sorted(COVER)}")
        require(
            "facing" not in force or kind == "vehicle" or "baseCover" in force,
            f"{where}: facing is the way a prepared position faces (decision 85); give it a baseCover",
        )
        if "note" in force:
            require(isinstance(force["note"], str), f"{where}: note must be a line of text")
        if "readiness" in force:
            require(is_level(force["readiness"]), f"{where}: readiness must be 1 (unaware), 2 (alert) or 3 (stood to)")
            require(kind != "vehicle", f"{where}: a vehicle's crew carries no readiness yet")
        if "quality" in force:
            quality = force["quality"]
            require(
                isinstance(quality, dict) and set(quality) == {"type", "experience"},
                f'{where}: quality must be {{"type": ..., "experience": ...}}',
            )
            require(isinstance(quality["type"], str) and quality["type"] in FORCE_TYPES, f"{where}: quality type must be one of {sorted(FORCE_TYPES)}")
            require(
                isinstance(quality["experience"], str) and quality["experience"] in COMBAT_EXPERIENCE,
                f"{where}: quality experience must be one of {sorted(COMBAT_EXPERIENCE)}",
            )
            require("experience" not in force, f"{where}: quality sets experience; give one or the other")
            require(kind != "vehicle", f"{where}: a vehicle's crew carries no quality")
            require(spec.get("morale") is True, f"{where}: quality does nothing in a battle played without morale")
        for key, allowed in (("motivation", MOTIVATIONS), ("experience", EXPERIENCES)):
            if key not in force:
                continue
            require(force[key] in allowed, f"{where}: {key} must be one of {sorted(allowed)}")
            require(kind != "vehicle", f"{where}: a vehicle's crew carries no {key}")
            require(spec.get("morale") is True, f"{where}: {key} does nothing in a battle played without morale")
        x, y = to_metres(force["at"], window, where)
        require(
            0 <= x <= width and 0 <= y <= height,
            f"{where}: ({x:.0f}, {y:.0f}) is outside the {width:.0f}x{height:.0f} m window",
        )
        forces.append({**force, "x": x, "y": y})

    for side in sorted(SIDES):
        require(any(f["side"] == side for f in forces), f"spec: {side} has no forces")

    # A reserve that could never counterattack (decision 60) compiles and does
    # nothing, so it is refused like any other silent mistake. Its platoon is
    # read off the id as the drill reads it (`platoonKey` in company.ts):
    # RED-A-1 belongs to RED-A.
    def platoon_key(force_id: str) -> str:
        parts = force_id.split("-")
        return "-".join(parts[:-1]) if len(parts) >= 3 else force_id

    for f in forces:
        if not f.get("reserve"):
            continue
        where = f"force {f['id']}"
        require(f["side"] not in spec.get("attackers", []), f"{where}: an attacking side has no reserve to hold back")
        require(f.get("echelon", DEFAULT_ECHELON["infantry"]) == "squad", f"{where}: a reserve is a squad of its platoon")
        require(
            any(
                g is not f and g["side"] == f["side"] and g["kind"] == "infantry" and not g.get("reserve")
                and platoon_key(g["id"]) == platoon_key(f["id"])
                for g in forces
            ),
            f"{where}: no forward squad of its platoon ({platoon_key(f['id'])}-…) for it to counterattack for",
        )

    charges: list[dict[str, Any]] = []
    for i, charge in enumerate(spec.get("charges", [])):
        where = f"charge {i + 1}"
        check_keys(where, charge, CHARGE_KEYS)
        for key in ("side", "type", "at"):
            require(key in charge, f"{where}: missing {key}")
        require(charge["side"] in SIDES, f"{where}: side must be RED or BLUE")
        require(charge["type"] in CHARGE_TYPES, f"{where}: type must be one of {sorted(CHARGE_TYPES)}")
        x, y = to_metres(charge["at"], window, where)
        require(0 <= x <= width and 0 <= y <= height, f"{where}: ({x:.0f}, {y:.0f}) is outside the window")
        charges.append({**charge, "x": x, "y": y})

    tunnels: list[dict[str, Any]] = []
    tunnel_ids: set[str] = set()
    for i, t in enumerate(spec.get("tunnels", [])):
        where = f"tunnel {i + 1}"
        check_keys(where, t, TUNNEL_KEYS)
        for key in ("id", "side", "legs", "portals"):
            require(key in t, f"{where}: missing {key}")
        require(isinstance(t["id"], str) and t["id"] not in tunnel_ids, f"{where}: id must be a name no other tunnel has")
        tunnel_ids.add(t["id"])
        require(t["side"] in SIDES, f"{where}: side must be RED or BLUE (whose network it is)")

        def point(at: Any, w: str) -> dict[str, float]:
            x, y = to_metres(at, window, w)
            require(0 <= x <= width and 0 <= y <= height, f"{w}: ({x:.0f}, {y:.0f}) is outside the window")
            return {"x": round(x, 1), "y": round(y, 1)}

        legs = []
        for k, leg in enumerate(t["legs"]):
            w = f"{where}.legs[{k}]"
            check_keys(w, leg, LEG_KEYS)
            require(leg.get("mobility") in MOBILITIES, f"{w}: mobility must be one of {sorted(MOBILITIES)}")
            require(isinstance(leg.get("points"), list) and len(leg["points"]) >= 2, f"{w}: points needs two or more")
            require("widthM" not in leg or (isinstance(leg["widthM"], (int, float)) and 0.5 <= leg["widthM"] <= 6), f"{w}: widthM is 0.5 to 6 metres")
            require_bool(leg, "wander", w)
            legs.append({**leg, "points": [point(p, w) for p in leg["points"]]})
        chambers = []
        for k, ch in enumerate(t.get("chambers", [])):
            w = f"{where}.chambers[{k}]"
            check_keys(w, ch, CHAMBER_KEYS)
            for key in ("at", "widthM", "depthM"):
                require(key in ch, f"{w}: missing {key}")
            chambers.append({**ch, "at": point(ch["at"], w)})
        portals = []
        for k, po in enumerate(t["portals"]):
            w = f"{where}.portals[{k}]"
            check_keys(w, po, PORTAL_KEYS)
            require(isinstance(po.get("id"), str), f"{w}: missing id")
            require_bool(po, "knownToEnemy", w)
            if "bunker" in po:
                require(isinstance(po["bunker"], dict) and set(po["bunker"]) == {"exit"} and po["bunker"]["exit"] in FACINGS,
                        f"{w}: bunker must be {{\"exit\": one of {sorted(FACINGS)}}}")
            portals.append({**po, "at": point(po["at"], w)})
        require(portals, f"{where}: a tunnel needs a portal")
        tunnels.append({"id": t["id"], "side": t["side"], "legs": legs, "chambers": chambers, "portals": portals})

    bunkers: list[dict[str, Any]] = []
    for i, b in enumerate(spec.get("bunkers", [])):
        where = f"bunker {i + 1}"
        check_keys(where, b, BUNKER_KEYS)
        for key in ("id", "at", "widthM", "depthM", "exit"):
            require(key in b, f"{where}: missing {key}")
        require(isinstance(b["id"], str) and b["id"] not in {o["id"] for o in bunkers}, f"{where}: id must be a name no other bunker has")
        require(b["exit"] in FACINGS, f"{where}: exit must be one of {sorted(FACINGS)}")
        for key in ("widthM", "depthM"):
            require(isinstance(b[key], (int, float)) and 2 <= b[key] <= 12, f"{where}: {key} is 2 to 12 metres")
        x, y = to_metres(b["at"], window, where)
        hw, hd = b["widthM"] / 2, b["depthM"] / 2
        require(hw <= x <= width - hw and hd <= y <= height - hd, f"{where}: ({x:.0f}, {y:.0f}) is not wholly inside the window")
        corners = [(x - hw, y - hd), (x + hw, y - hd), (x + hw, y + hd), (x - hw, y + hd)]
        bunkers.append({
            "id": b["id"], "kind": "building", "height": 2.5,
            "footprint": {"shape": "polygon", "points": [{"x": round(cx, 1), "y": round(cy, 1)} for cx, cy in corners]},
            "bunker": {"exit": b["exit"]},
        })

    trenches: list[dict[str, Any]] = []
    for i, t in enumerate(spec.get("trenches", [])):
        where = f"trench {i + 1}"
        check_keys(where, t, TRENCH_KEYS)
        for key in ("id", "side", "legs"):
            require(key in t, f"{where}: missing {key}")
        require(isinstance(t["id"], str) and t["id"] not in {o["id"] for o in trenches}, f"{where}: id must be a name no other trench has")
        require(t["side"] in SIDES, f"{where}: side must be RED or BLUE (whose position it is)")
        require(isinstance(t["legs"], list) and t["legs"], f"{where}: a trench needs a leg")
        legs = []
        for k, leg in enumerate(t["legs"]):
            w = f"{where}.legs[{k}]"
            check_keys(w, leg, TRENCH_LEG_KEYS)
            require(isinstance(leg.get("points"), list) and len(leg["points"]) >= 2, f"{w}: points needs two or more")
            require("widthM" not in leg or (isinstance(leg["widthM"], (int, float)) and 0.5 <= leg["widthM"] <= 3), f"{w}: widthM is 0.5 to 3 metres")
            pts = []
            for p in leg["points"]:
                x, y = to_metres(p, window, w)
                require(0 <= x <= width and 0 <= y <= height, f"{w}: ({x:.0f}, {y:.0f}) is outside the window")
                pts.append({"x": round(x, 1), "y": round(y, 1)})
            legs.append({**leg, "points": pts})
        require_bool(t, "covered", where)
        if t.get("covered"):
            # A covered trench is a tunnel (the author, 2027-01-01): hidden, gone into by its ends.
            require(t["id"] not in tunnel_ids, f"{where}: id must be a name no tunnel has")
            tunnel_ids.add(t["id"])
            tunnels.append(covered_as_tunnel(t["id"], t["side"], legs, where))
        else:
            trenches.append({"id": t["id"], "side": t["side"], "legs": legs})

    # A force that starts below is in a tunnel of its own side (a covered trench is one), named in the spec (decision 137).
    sides_of = {t["id"]: t["side"] for t in tunnels}
    for f in forces:
        if "below" in f:
            require(sides_of.get(f["below"]) == f["side"], f'force {f["id"]}: below names no tunnel of its side ({f["below"]})')

    return {**spec, "forces": forces, "charges": charges, "tunnels": tunnels, "bunkers": bunkers, "trenches": trenches}


COVERED_TRENCH_MOBILITY = "semiRestricted"


def covered_as_tunnel(trench_id: str, side: str, legs: list[dict[str, Any]], where: str) -> dict[str, Any]:
    """
    A covered trench as the tunnel it is treated as (the author, 2027-01-01:
    "covered trenches should be treated like tunnels. Open trenches should be
    visable"): its legs the passages, at the trench's width (TRENCH.widthM,
    1 m, where a leg gives none), walked single file (semiRestricted, ⚠️ ours:
    a trench dug "armpit deep", TC 3-90.10 (2026) para 4-19, with a roof over
    it); a portal at each free end, an end no other leg shares, which only
    its own side knows. Refused with no free end: there is no way into it.
    """
    ends = [(leg["points"][0], leg["points"][-1]) for leg in legs]
    shared = lambda p, k: any(p in other["points"] for j, other in enumerate(legs) if j != k)
    portals = []
    for k, (first, last) in enumerate(ends):
        for p in (first, last):
            if not shared(p, k) and p not in [po["at"] for po in portals]:
                portals.append({"id": f"{trench_id}-{len(portals) + 1}", "at": p})
    require(portals, f"{where}: a covered trench needs a free end to be a way into it")
    return {
        "id": trench_id,
        "side": side,
        "legs": [{"points": leg["points"], "mobility": COVERED_TRENCH_MOBILITY, "widthM": leg.get("widthM", 1)} for leg in legs],
        "chambers": [],
        "portals": portals,
    }


def check_window_against_ground(window: dict[str, Any]) -> str | None:
    """
    The window in the spec must be the window the relief was actually cut to.

    Leaving the ground alone is the default, which makes this the easy mistake:
    a spec claiming 1500 × 1400 m over a 900 × 800 m heightfield compiles and
    plays, with the app drawing ground that is not there and `groundHeight`
    clamping the overhang into a flat smear of the edge row. The heightfield is
    a generated module of fixed shape, so its own numbers are read back here.

    Returns a complaint, or None when the two agree — or when the module is not
    the shape this tool wrote, in which case it says nothing rather than guess.
    """
    path = MAPS_DIR / (window["heightfield"] + ".ts")
    if not path.exists():
        return f"{path.name} does not exist — run tools/fetch-dtm.py, or pass --fetch-map"
    text = path.read_text(encoding="utf-8")
    found: dict[str, float] = {}
    for key in ("spacing", "columns", "rows"):
        m = re.search(r"^\s*" + key + r":\s*([0-9.]+),", text, re.MULTILINE)
        if not m:
            return None
        found[key] = float(m.group(1))
    ground_w = (found["columns"] - 1) * found["spacing"]
    ground_h = (found["rows"] - 1) * found["spacing"]
    spacing = float(window.get("spacing", 10))
    if (
        ground_w != float(window["width"])
        or ground_h != float(window["height"])
        or spacing != found["spacing"]
    ):
        return (
            f"window is {float(window['width']):.0f}x{float(window['height']):.0f} m at "
            f"{spacing:g} m spacing, but {path.name} holds {ground_w:.0f}x{ground_h:.0f} m at "
            f"{found['spacing']:g} m — fix the window, or refetch the ground with --fetch-map"
        )
    return None


# ---- the module ----


def ts(text: str) -> str:
    """A TypeScript string literal. Titles and force names are Hebrew."""
    return json.dumps(text, ensure_ascii=False)


def num(value: float) -> str:
    return f"{float(value):g}"


def pascal(slug: str) -> str:
    return slug[:1].upper() + slug[1:]


def emit(spec: dict[str, Any], spec_path: Path) -> str:
    window = spec["window"]
    forces, charges = spec["forces"], spec["charges"]
    constant = window["constant"]
    objects_constant = constant + "_OBJECTS"
    roads_constant = constant + "_ROADS"
    name = pascal(spec["slug"])

    imports = ["Game", "makeCommandGroup", "makeInfantry", "makeVehicle"]
    if any(f.get("mediumMg") for f in spec.get("forces", [])):
        imports.append("makeMachineGunTeam")
    listing = spec["slug"] + "Listing"
    if any(f.get("camouflaged") is True for f in forces):
        imports.insert(0, "CAMOUFLAGE_TURNS_AT_MAX")
    if any("quality" in f for f in forces):
        imports.insert(imports.index("Game") + 1, "forceQuality")
    import_list = ", ".join(imports)

    lines = [
        "// Generated by tools/make-scenario.py from " + spec_path.as_posix() + " — do",
        "// not edit by hand; change the spec and rerun the tool. The ground it is laid",
        "// on is generated too, by tools/fetch-dtm.py and tools/fetch-osm.py.",
        "// Written " + date.today().isoformat() + ".",
        "",
        'import { ' + import_list + ', type Terrain } from "../../engine/index.js";',
        'import type { Scenario, ScenarioListing } from "./types.js";',
        "import { " + constant + ' } from "../maps/' + window["heightfield"] + '.js";',
        "import { " + objects_constant + ", " + roads_constant
        + ' } from "../maps/' + window["objects"] + '.js";',
        "",
    ]

    place = window.get("place", "")
    lines += [
        "/**",
        " * " + place if place else " * The ground this battle is laid on.",
        " * " + num(window["width"]) + " × " + num(window["height"]) + " m centred on "
        + f'{float(window["lat"]):.5f} N, {float(window["lon"]):.5f} E, north up.',
        " */",
        "export function build" + name + "Terrain(): Terrain {",
        "  return { heightfield: " + constant + ", objects: "
        + ("[..." + objects_constant + ", " + json.dumps(spec["bunkers"], ensure_ascii=False)[1:-1] + "]" if spec["bunkers"] else objects_constant)
        + ", roads: " + roads_constant + (", tunnels: " + json.dumps(spec["tunnels"], ensure_ascii=False) if spec["tunnels"] else "")
        + (", trenches: " + json.dumps(spec["trenches"], ensure_ascii=False) if spec["trenches"] else "") + " };",
        "}",
        "",
    ]

    about = spec.get("about", [])
    if about:
        lines += ["/**"] + [(" * " + line).rstrip() for line in about] + [" */"]
    lines += [
        "export function build" + name + "Scenario(seed = " + str(int(spec["seed"])) + "): Scenario {",
        "  const game = new Game({",
        "    seed,",
        "    trackIntel: " + str(spec.get("trackIntel", True)).lower() + ",",
        "    enforceC2: " + str(spec.get("enforceC2", True)).lower() + ",",
    ]
    if spec.get("morale"):
        lines.append("    morale: true,")
    if spec.get("locationError", spec.get("trackIntel", True)):
        lines.append("    locationError: true,")
    for key in ("stillDetection", "binoculars", "keepEyesOn"):
        if spec.get(key, spec.get("trackIntel", True)):
            lines.append(f"    {key}: true,")
    if spec.get("commandSuccession", True):
        lines.append("    commandSuccession: true,")
    if "breachingCharges" in spec:
        lines.append("    breachingCharges: " + str(spec["breachingCharges"]) + ",")
    if "chargesCarried" in spec:
        lines.append("    charges: " + str(spec["chargesCarried"]) + ",")
    if "timeLimit" in spec:
        lines.append("    timeLimit: " + str(spec["timeLimit"]) + ",")
    if "delayUntil" in spec:
        lines.append("    delayUntil: " + str(spec["delayUntil"]) + ",")
    if spec.get("attackers"):
        lines.append("    attackers: [" + ", ".join(f'"{side}"' for side in spec["attackers"]) + "],")
    if spec.get("commandEchelon"):
        pairs = ", ".join(f'{side}: "{e}"' for side, e in sorted(spec["commandEchelon"].items()))
        lines.append("    commandEchelon: { " + pairs + " },")
    r = reinforcement(spec)
    if r:
        def made(u: dict[str, Any]) -> str:
            base = (
                "makeInfantry(" + ts(u["id"]) + ", " + ts(r["side"]) + ", " + ts("team" if u["soldiers"] <= 4 else "squad")
                + ", { x: " + num(u["at"][0]) + ", y: " + num(u["at"][1]) + " }, " + str(u["soldiers"]) + ", " + ts(u["name"]) + ")"
            )
            d = u["dress"]
            parts = []
            if "quality" in d:
                parts.append("forceQuality({ type: " + ts(d["quality"]["type"]) + ", experience: " + ts(d["quality"]["experience"]) + " })")
            plain = {k: d[k] for k in ("motivation", "experience", "readiness") if k in d}
            if plain:
                parts.append("{ " + ", ".join(k + ": " + (str(v) if isinstance(v, int) else ts(v)) for k, v in plain.items()) + " }")
            return "Object.assign(" + base + ", " + ", ".join(parts) + ")" if parts else base
        units = ", ".join(made(u) for u in r["units"])
        fire = ", ".join(
            "{ weapon: \"" + a["weapon"] + "\", missions: " + str(a["missions"])
            + (", roundsForEffect: " + str(a["roundsForEffect"]) if "roundsForEffect" in a else "")
            + (", tubes: " + str(a["tubes"]) if "tubes" in a else "") + " }"
            for a in r["fire"]
        )
        lines.append("    // The defender's reinforcement (rules decision 122): written by the tool from the spec.")
        lines.append(
            "    reinforcements: [{ side: " + ts(r["side"]) + ", window: [" + str(r["window"][0]) + ", " + str(r["window"][1]) + "], units: ["
            + units + "]" + (", fire: [" + fire + "]" if fire else "") + " }],"
        )
    if spec.get("fireSupport"):
        lines.append("    fireSupport: {")
        for side, allotments in sorted(spec["fireSupport"].items()):
            items = ", ".join(
                "{ weapon: \"" + a["weapon"] + "\", missions: " + str(a["missions"])
                + (", roundsForEffect: " + str(a["roundsForEffect"]) if "roundsForEffect" in a else "")
                + (", tubes: " + str(a["tubes"]) if "tubes" in a else "") + " }"
                for a in allotments
            )
            lines.append(f"      {side}: [{items}],")
        lines.append("    },")
    lines += [
        "    terrain: build" + name + "Terrain(),",
        "  });",
        "",
    ]

    said_dressing = False
    for f in forces:
        at = "{ x: " + num(f["x"]) + ", y: " + num(f["y"]) + " }"
        given_name = [ts(f["name"])] if "name" in f else []
        if f["kind"] == "vehicle":
            args = [ts(f["id"]), ts(f["side"]), at, num(f.get("facing", 0))]
            if "vehicleClass" in f:
                given_name = given_name or [ts(f["id"])]
                given_name.append(ts(f["vehicleClass"]))
            call = "makeVehicle(" + ", ".join(args + given_name) + ")"
        elif f["kind"] == "command":
            args = [ts(f["id"]), ts(f["side"]), ts(f.get("echelon", DEFAULT_ECHELON["command"])), at, num(f.get("personnel", 3))]
            call = "makeCommandGroup(" + ", ".join(args + given_name) + ")"
        else:
            if f.get("mediumMg"):
                # A machine gun team carries its echelon in the maker.
                args = [ts(f["id"]), ts(f["side"]), at, num(f.get("soldiers", 3))]
                call = "makeMachineGunTeam(" + ", ".join(args + given_name) + ")"
            else:
                args = [ts(f["id"]), ts(f["side"]), ts(f.get("echelon", DEFAULT_ECHELON["infantry"])), at, num(f.get("soldiers", 8))]
                call = "makeInfantry(" + ", ".join(args + given_name) + ")"

        dressing: list[str] = []
        # Statements that name the force themselves, rather than set one field on it.
        statements: list[str] = []
        if f.get("camouflaged"):
            turns = "CAMOUFLAGE_TURNS_AT_MAX" if f["camouflaged"] is True else num(f["camouflaged"])
            dressing += ["camouflaging = true", "camouflageTurns = " + turns]
        if "baseCover" in f:
            dressing.append("baseCover = " + ts(f["baseCover"]))
        if f.get("scouting"):
            dressing.append("scouting = true")
        if f.get("canLayCharges"):
            dressing.append("canLayCharges = true")
        if "below" in f:
            # In its side's tunnel from the start (decision 137): off the map until it comes up.
            dressing.append("below = " + ts(f["below"]))
        if "breachingCharges" in f:
            dressing.append("breachingCharges = " + str(f["breachingCharges"]))
        if "chargesCarried" in f:
            dressing.append("charges = " + str(f["chargesCarried"]))
        if "facing" in f and f["kind"] != "vehicle":
            # The way its position faces (decision 85); a vehicle's is its hull's.
            dressing.append("front = " + num(f["facing"]))
        if "quality" in f:
            # The cell first: a motivation given beside it overrides the cell's.
            statements.append(
                "Object.assign({local}, forceQuality({ type: "
                + ts(f["quality"]["type"])
                + ", experience: "
                + ts(f["quality"]["experience"])
                + " }))"
            )
        if "motivation" in f:
            dressing.append("motivation = " + ts(f["motivation"]))
        # Its readiness (decision 86): its own, else its side's in the spec, else the engine's (alert).
        level = f.get("readiness", spec.get("readiness", {}).get(f["side"]))
        if level is not None and f["kind"] != "vehicle":
            dressing.append("readiness = " + str(level))
        if "experience" in f:
            dressing.append("experience = " + ts(f["experience"]))

        if "note" in f:
            lines.append("  // " + f["note"])
        if not dressing and not statements:
            lines.append("  game.addUnit(" + call + ");")
        else:
            if not said_dressing:
                # Said once, next to the first force it applies to.
                lines += [
                    "  // Dressed before it is added: addUnit records a force as it stands, so",
                    "  // a force camouflaged or covered after the fact would replay undressed.",
                ]
                said_dressing = True
            local = f["id"].replace("-", "").lower()
            lines.append("  const " + local + " = " + call + ";")
            lines += ["  " + d.replace("{local}", local) + ";" for d in statements]
            lines += ["  " + local + "." + d + ";" for d in dressing]
            lines.append("  game.addUnit(" + local + ");")
    lines.append("")

    if charges:
        lines += [
            "  // Emplaced in setup, which is the only time a charge is placed rather",
            "  // than laid by a force during the battle (rules decision 16).",
        ]
        for c in charges:
            lines.append(
                "  game.addMine({ side: " + ts(c["side"]) + ", type: " + ts(c["type"])
                + ", position: { x: " + num(c["x"]) + ", y: " + num(c["y"]) + " }"
                + ", armed: " + str(c.get("armed", True)).lower()
                + ", detected: " + str(c.get("detected", False)).lower() + " });"
            )
        lines.append("")

    reserves = [f["id"] for f in forces if f.get("reserve")]
    held_back = ", reserves: [" + ", ".join(ts(r) for r in reserves) + "]" if reserves else ""
    lines += [
        "  return { game, mapWidth: " + num(window["width"]) + ", mapHeight: "
        + num(window["height"]) + ", title: " + ts(spec["title"]) + held_back + " };",
        "}",
        "",
        "/** How the scenario picker offers this battle, before anything is built. */",
        "export const " + listing + ": ScenarioListing = {",
        "  id: " + ts(spec["slug"]) + ",",
        "  title: " + ts(spec["title"]) + ",",
        "  brief: " + ts(brief_with_deadline(spec)) + ",",
        *(["  approach: " + ts(spec["approach"]) + ","] if "approach" in spec else []),
        "  briefing: {",
        "    terrain: " + ts(spec["briefing"]["terrain"]) + ",",
        *[
            "    " + side + ": { " + ", ".join(k + ": " + ts(spec["briefing"][side][k]) for k in ("enemy", "higher", "intent", "mission")) + " },"
            for side in ("BLUE", "RED")
        ],
        "  },",
        "  mapWidth: " + num(window["width"]) + ",",
        "  mapHeight: " + num(window["height"]) + ",",
        "  build: build" + name + "Scenario,",
        "};",
        "",
    ]
    return "\n".join(lines)


# ---- placement report (only when the ground was fetched) ----


def report(spec: dict[str, Any], grid: list[list[float]], objects: list[dict[str, Any]]) -> list[str]:
    """
    Where each force stands, in the terms the ground gives.

    Not a rule — nothing here decides cover, sight, or anything else the engine
    decides. But the two numbers it prints are **mirrors of engine functions**,
    and have to agree with the originals or they are worse than useless: a
    distance measured to a polygon's nearest *vertex* would report a force
    leaning on a building as 10 m away from it.

        ground   ->  groundHeight         bilinear, src/engine/terrain.ts
        nearest  ->  distanceToFootprint  to the edge, zero inside — and
                     distanceToPolygon / distanceToSegment in geometry.ts

    If either engine function changes, these follow it.
    """
    spacing = float(spec["window"].get("spacing", 10))
    rows, columns = len(grid), len(grid[0])

    def height_at(x: float, y: float) -> float:
        gx = min(max(x / spacing, 0.0), columns - 1)
        gy = min(max(y / spacing, 0.0), rows - 1)
        c0, r0 = int(math.floor(gx)), int(math.floor(gy))
        c1, r1 = min(c0 + 1, columns - 1), min(r0 + 1, rows - 1)
        fx, fy = gx - c0, gy - r0
        top = grid[r0][c0] * (1 - fx) + grid[r0][c1] * fx
        bottom = grid[r1][c0] * (1 - fx) + grid[r1][c1] * fx
        return top * (1 - fy) + bottom * fy

    def to_segment(px: float, py: float, a: dict, b: dict) -> float:
        dx, dy = b["x"] - a["x"], b["y"] - a["y"]
        length = dx * dx + dy * dy
        t = 0.0 if length == 0 else max(0.0, min(1.0, ((px - a["x"]) * dx + (py - a["y"]) * dy) / length))
        return math.dist((px, py), (a["x"] + t * dx, a["y"] + t * dy))

    def inside(px: float, py: float, points: list[dict]) -> bool:
        within = False
        j = len(points) - 1
        for i in range(len(points)):
            pi, pj = points[i], points[j]
            if (pi["y"] > py) != (pj["y"] > py):
                if px < (pj["x"] - pi["x"]) * (py - pi["y"]) / (pj["y"] - pi["y"]) + pi["x"]:
                    within = not within
            j = i
        return within

    def nearest(x: float, y: float) -> tuple[float, str]:
        best, what = float("inf"), "nothing"
        for o in objects:
            fp = o["footprint"]
            if fp["shape"] == "circle":
                d = max(0.0, math.dist((x, y), (fp["center"]["x"], fp["center"]["y"])) - fp["radius"])
            elif inside(x, y, fp["points"]):
                d = 0.0
            else:
                pts = fp["points"]
                d = min(to_segment(x, y, pts[i - 1], pts[i]) for i in range(len(pts)))
            if d < best:
                best, what = d, o["kind"]
        return best, what

    out = ["  force         at              ground   nearest object"]
    for f in spec["forces"]:
        d, kind = nearest(f["x"], f["y"])
        at = f'({f["x"]:.0f}, {f["y"]:.0f})'
        out.append(
            "  " + f["id"].ljust(13) + at.ljust(16)
            + f'{height_at(f["x"], f["y"]):>5.0f} m   {d:.1f} m to a {kind}'
        )
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("spec", help="path to the scenario spec (JSON)")
    ap.add_argument(
        "--fetch-map",
        action="store_true",
        help="also refetch the relief and the objects (moves the ground under an existing layout)",
    )
    ap.add_argument("-o", "--output", help="write the module here (default: src/app/scenarios/<slug>.ts)")
    args = ap.parse_args()

    spec_path = Path(args.spec)
    try:
        spec = parse(json.loads(spec_path.read_text(encoding="utf-8")))
    except SpecError as e:
        print(f"{spec_path}: {e}", file=sys.stderr)
        return 2

    window = spec["window"]
    if not args.fetch_map:
        complaint = check_window_against_ground(window)
        if complaint:
            print(f"{spec_path}: {complaint}", file=sys.stderr)
            return 2
    grid: list[list[float]] | None = None
    objects: list[dict[str, Any]] | None = None
    if args.fetch_map:
        dtm, osm = load_tool("fetch-dtm.py"), load_tool("fetch-osm.py")
        spacing = float(window.get("spacing", 10))
        # Both are fetched before either is written: fresh relief under stale
        # objects is worse than neither, and Overpass is the likelier to fail.
        grid, cache = dtm.sample_window(window["lat"], window["lon"], window["width"], window["height"], spacing)
        elements = osm.query(window["lat"], window["lon"], window["width"], window["height"])
        objects, roads = osm.convert(
            elements,
            osm.to_local(window["lat"], window["lon"], window["width"], window["height"]),
            window["width"],
            window["height"],
        )

        heightfield_path = MAPS_DIR / (window["heightfield"] + ".ts")
        heightfield_path.write_text(
            dtm.emit_module(grid, window["constant"], spacing, window["lat"], window["lon"], window.get("place", "")),
            encoding="utf-8",
            newline="\n",
        )
        print(f"{heightfield_path}: {len(grid[0])}x{len(grid)} samples ({cache.bytes} bytes)", file=sys.stderr)

        objects_path = MAPS_DIR / (window["objects"] + ".ts")
        objects_path.write_text(
            osm.emit_module(
                objects, roads, window["constant"] + "_OBJECTS",
                window["lat"], window["lon"], window["width"], window["height"],
            ),
            encoding="utf-8",
            newline="\n",
        )
        print(f"{objects_path}: {len(objects)} objects, {len(roads)} roads", file=sys.stderr)

    out = Path(args.output) if args.output else SCENARIOS_DIR / (spec["slug"] + ".ts")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(emit(spec, spec_path), encoding="utf-8", newline="\n")
    print(
        f'{out}: {len(spec["forces"])} forces, {len(spec["charges"])} charges on '
        f'{num(window["width"])}x{num(window["height"])} m',
        file=sys.stderr,
    )
    if grid is not None and objects is not None:
        print("\n".join(report(spec, grid, objects)), file=sys.stderr)
    else:
        print(
            "  (ground left alone: rerun with --fetch-map for a placement report, and pin\n"
            "   what the layout depends on in a test beside the module)",
            file=sys.stderr,
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
