/** D174 — compact density. A sized component's default size is a row of its
 * own, `default-*`, aliasing the size it defaults to today; compact density
 * points those aliases at the 24 row. Compact values are derived, not chosen:
 * see compactVars() below. */

/** For every `<size>-<rest>` key of a component, a `default-<rest>` key that
 * aliases it. */
export function withDefaultSize(
  component: string,
  vars: Record<string, string>,
  size: 32 | 40,
): Record<string, string> {
  const prefix = `${size}-`;
  const aliases = Object.fromEntries(
    Object.keys(vars)
      .filter((key) => key.startsWith(prefix))
      .map((key) => [`default-${key.slice(prefix.length)}`, `var(--psi-${component}-${key})`]),
  );
  return { ...vars, ...aliases };
}
