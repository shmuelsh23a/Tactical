/**
 * A platoon as a player reads it: by its number (the author, 2026-12-26:
 * "platoons are numbered and companies are using letters — מחלקה 3, פלוגה
 * כ"). A platoon's key is its forces' id less the last part ("BLUE-1",
 * "RED-A"; `platoonKey`); the key's last part is its number, or a letter
 * an older scenario gave it, counted from 1 (A → 1, B → 2).
 */
export function platoonNumber(key: string): string {
  const last = key.split("-").pop() ?? key;
  // A key the scenarios give is a number or one capital letter (tools/make-scenario.py refuses any other).
  return /^[A-Z]$/.test(last) ? String(last.charCodeAt(0) - 64) : last;
}

/** "מחלקה 1": the platoon named as every line and form shows it. */
export function platoonHe(key: string): string {
  return `מחלקה ${platoonNumber(key)}`;
}

/**
 * A platoon or a force a measure belongs to (an axis's owner, a boundary's
 * sides): a force by its name where the caller knows the names, a platoon's
 * key by its number. Never the id itself, unless no name is known for it.
 */
export function forceOrPlatoonHe(key: string, nameOf?: (id: string) => string | undefined): string {
  const name = nameOf?.(key);
  if (name && name !== key) return name;
  return key.split("-").length === 2 ? platoonHe(key) : key;
}
