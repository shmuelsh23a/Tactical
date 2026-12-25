/**
 * The shots the engine refused this turn, firer and target, with its reason
 * (the UX pass, 2026-12-25: in a played battle fire was ordered at a mark out
 * of sight six times in one phase, each refused the same way, and the map
 * offered it again every time). A refused shot costs the force nothing, so
 * the map would go on offering it; once tried, the target is marked with the
 * reason for that firer for the rest of the turn. Only what the firer was
 * told is kept: the map is not asked ahead whether a mark can be seen, which
 * would read the enemy's true place (rules decision 13).
 */
export class RefusedShots {
  private readonly refused = new Map<string, string>();
  private turn = -1;

  /** The engine refused `firer`'s shot at `target` on `turn`, for `reason` (its English key). */
  record(turn: number, firer: string, target: string, reason: string | undefined): void {
    this.forget(turn);
    this.refused.set(`${firer}\u0000${target}`, reason ?? "");
  }

  /** Why `firer`'s shot at `target` was refused this turn; undefined if it was not tried, or went. */
  why(turn: number, firer: string, target: string): string | undefined {
    this.forget(turn);
    return this.refused.get(`${firer}\u0000${target}`);
  }

  /** The targets `firer` was refused on `turn`, with each reason. */
  of(turn: number, firer: string): Map<string, string> {
    this.forget(turn);
    const out = new Map<string, string>();
    for (const [key, reason] of this.refused) {
      const [f, t] = key.split("\u0000");
      if (f === firer) out.set(t!, reason);
    }
    return out;
  }

  /** A new turn: the ground, the smoke and the forces have moved, and every shot may be tried again. */
  private forget(turn: number): void {
    if (turn === this.turn) return;
    this.turn = turn;
    this.refused.clear();
  }
}
