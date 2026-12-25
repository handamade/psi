/** How many entries a slot takes: the least and the most, `*` for no most.
 * "0..1", "1..*", "2..2" (D216). In a file of its own, because Storybook loads
 * `patterns.ts` in the browser and `slots.ts` reads files. */
export type Cardinality = `${number}..${number}` | `${number}..*`;

/** A cardinality as its least and its most, or null when it is not one: two
 * whole numbers, the second at least 1 and no less than the first, or `*`. */
export function parseCardinality(cardinality: string): { min: number; max: number } | null {
  const m = /^(0|[1-9]\d*)\.\.([1-9]\d*|\*)$/.exec(cardinality);
  if (!m) return null;
  const min = Number(m[1]);
  const max = m[2] === "*" ? Infinity : Number(m[2]);
  return min <= max ? { min, max } : null;
}
