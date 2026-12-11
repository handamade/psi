import { sizeScale } from "../scales/sizes.js";
import { spacingScale } from "../scales/spacing.js";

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

/** The spacing scale's steps. */
export const SPACE_SCALE = spacingScale;
/** Compact is the 24 row of a 32 default: every non-ramp value scales by this. */
export const COMPACT_RATIO = 24 / 32;

/** The nearest step of `scale`, ties rounding down. */
export function snap(n: number, scale: readonly number[]): number {
  let best = scale[0];
  for (const step of scale) {
    if (Math.abs(step - n) < Math.abs(best - n)) best = step;
  }
  return best;
}

const RAMP = /^var\(--psi-([a-z0-9-]+?)-(32|40|48)-([a-z0-9-]+)\)$/;
const SCALE = /^var\(--psi-(space|size)-(\d+)\)$/;

/** Rule 1, else rule 2 (spec D174 §4). Throws on any other value. */
export function deriveCompact(value: string): string {
  const ramp = RAMP.exec(value);
  if (ramp) return `var(--psi-${ramp[1]}-24-${ramp[3]})`;
  const scaled = SCALE.exec(value);
  if (scaled) {
    const scale = scaled[1] === "space" ? SPACE_SCALE : sizeScale;
    return `var(--psi-${scaled[1]}-${snap(Number(scaled[2]) * COMPACT_RATIO, scale)})`;
  }
  throw new Error(`D174: no compact rule for ${value}`);
}

/** Container tokens compact reaches: rule 2, or rule 1 for field-label-font. */
export const COMPACT_TOKENS = [
  "field-label-font",
  "field-gap",
  "field-column-gap",
  "nav-tree-item-height",
  "nav-tree-icon-gap",
  "app-shell-main-padding-inline",
  "app-shell-main-padding-block",
  "app-shell-sidebar-padding",
  "card-gap",
  "surface-padding",
] as const;

/** Literals with no var() to derive from: the value is the line height of the
 * compact label font (text-12-16), so it is stated and the test pins it. */
export const COMPACT_FIXED: Record<string, string> = {
  "field-label-height": "16px",
};

/** Every token compact changes, by full name, with its compact and default
 * value. Every `default-*` alias is included by rule 1. Every token that
 * references one of those, directly or through another such token, is
 * included too, with its own value both ways: a custom property resolves
 * where it is declared, so it must be declared again on the element that
 * carries the attribute to follow the changed token. */
export function compactVars(
  registry: Record<string, Record<string, string>>,
): Record<string, { compact: string; default: string }> {
  const flat = new Map<string, string>();
  for (const [component, vars] of Object.entries(registry)) {
    for (const [key, value] of Object.entries(vars)) flat.set(`${component}-${key}`, value);
  }
  const out: Record<string, { compact: string; default: string }> = {};
  const add = (short: string, compact: (v: string) => string) => {
    const value = flat.get(short);
    if (value === undefined) throw new Error(`D174: --psi-${short} is not a component token`);
    out[`--psi-${short}`] = { compact: compact(value), default: value };
  };
  for (const short of flat.keys()) if (/^[a-z-]+?-default-/.test(short)) add(short, deriveCompact);
  for (const short of COMPACT_TOKENS) add(short, deriveCompact);
  for (const [short, value] of Object.entries(COMPACT_FIXED)) add(short, () => value);
  const refs = (value: string) => [...value.matchAll(/var\((--psi-[a-z0-9-]+)\)/g)].map((m) => m[1]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const [short, value] of flat) {
      if (`--psi-${short}` in out || !refs(value).some((ref) => ref in out)) continue;
      out[`--psi-${short}`] = { compact: value, default: value };
      grew = true;
    }
  }
  return out;
}
