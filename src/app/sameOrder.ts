import type { StandingOrder } from "../engine/index.js";

/**
 * Whether `next` is the order the force already has, whenever either was
 * given (the UX pass, 2026-12-25: in a played battle the same order was
 * accepted seven times in one phase, each logged as new, with nothing on
 * screen saying it was already in force). A destination within a metre is
 * the same place.
 */
export function sameStandingOrder(current: StandingOrder | undefined, next: Omit<StandingOrder, "issuedTurn">): boolean {
  if (!current) return false;
  const { issuedTurn: _turn, destination: a, ...restA } = current;
  const { destination: b, ...restB } = next as StandingOrder;
  const sameAt = a === undefined || b === undefined ? a === b : Math.hypot(a.x - b.x, a.y - b.y) <= 1;
  return sameAt && JSON.stringify(sorted(restA)) === JSON.stringify(sorted(restB));
}

/** The order's own fields in one order, absent ones left out, so two written differently compare as one. */
function sorted(o: object): [string, unknown][] {
  return Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== false)
    .sort(([x], [y]) => x.localeCompare(y));
}
