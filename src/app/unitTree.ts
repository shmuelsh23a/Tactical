/**
 * Who a force answers to, read from its id as the scenarios name them:
 * `BLUE-2-1/t1` is a team of `BLUE-2-1`, a squad of `BLUE-2`, a platoon of the
 * unit the order is given to. Written for any depth of name, so an order
 * given one or several echelons higher (the author, 2026-12-23: "this game
 * will later be scoped up to division level") reads by the same rule.
 */

/** The unit an order is given to: a company today. */
export const ORDERED_UNIT = "";

/** The next unit up from `id`; undefined for the one the order is given to. */
export function superiorOf(id: string): string | undefined {
  if (id === ORDERED_UNIT) return undefined;
  const slash = id.lastIndexOf("/");
  if (slash > 0) return id.slice(0, slash);
  const parts = id.split("-");
  return parts.length > 2 ? parts.slice(0, -1).join("-") : ORDERED_UNIT;
}

/** `id` and every unit above it, itself first and the ordered unit last. */
export function chainOf(id: string): string[] {
  const out: string[] = [];
  for (let k: string | undefined = id; k !== undefined; k = superiorOf(k)) out.push(k);
  return out;
}
