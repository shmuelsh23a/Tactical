/**
 * The shot the engine just refused, by firer, weapon and target, with its
 * reason (the UX pass, 2026-12-25: in a played battle fire was ordered at a
 * mark out of sight six times in one phase, each refused the same way, and
 * the map offered it again every time). A refused shot costs the force
 * nothing, so the map would go on offering it; once tried, the target is
 * marked with the reason for that firer and weapon **until anything else
 * happens**: the next recorded action (`Game.recordedActions`) — another
 * force's shot, which may bring an answering one onto the map, a move, an
 * order, the phase's end — forgets every refusal, since any of them may have
 * changed what can be seen or reached. A refused shot is recorded too, so
 * refusals in a row are kept together only while the one between drew no
 * covering fire: the engine lets the enemy answer even a shot it then refuses.
 * Another weapon is another shot: a
 * tank's main gun is not refused because its coaxial gun was. Only what the
 * firer was told is kept: the map is not asked ahead whether a mark can be
 * seen, which would read the enemy's true place (rules decision 13).
 */
export class RefusedShots {
  private readonly refused = new Map<string, string>();
  /** The game's recorded actions just after the refusals kept were made. */
  private at = -1;

  /**
   * The engine refused `firer`'s shot with `weapon` at `target`, for `reason`
   * (its English key). `before` and `after` are `Game.recordedActions` either
   * side of it; `quiet`, that it drew no covering fire. The refusals already
   * kept stand only if this shot was all that happened since and changed
   * nothing. A refusal with no reason is not kept: the map would have nothing
   * to say for it.
   */
  record(before: number, after: number, quiet: boolean, firer: string, weapon: string, target: string, reason: string | undefined): void {
    if (!quiet || before !== this.at) this.refused.clear();
    this.at = after;
    if (reason) this.refused.set(key(firer, weapon, target), reason);
  }

  /** Why that shot was refused, if nothing has happened since; undefined if it was not tried, or may now go. */
  why(at: number, firer: string, weapon: string, target: string): string | undefined {
    return at === this.at ? this.refused.get(key(firer, weapon, target)) : undefined;
  }

  /** The targets `firer` was refused with `weapon`, each with its reason, if nothing has happened since. */
  of(at: number, firer: string, weapon: string): Map<string, string> {
    const out = new Map<string, string>();
    if (at !== this.at) return out;
    for (const [k, reason] of this.refused) {
      const [f, w, t] = k.split("\u0000");
      if (f === firer && w === weapon) out.set(t!, reason);
    }
    return out;
  }
}

function key(firer: string, weapon: string, target: string): string {
  return `${firer}\u0000${weapon}\u0000${target}`;
}
