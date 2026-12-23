import { checkContrast, wcagAAPairs } from "../contrast-matrix.js";
import { set } from "../dsl/builders.js";
import { resolve } from "../dsl/resolver.js";
import type { Palette, SlotMap, ThemeDef, TokenDef } from "../dsl/types.js";

/** The status label inks a tag sets on its own tint (D173). */
const ON_TINT_NAMES = ["fgSuccessOnTint", "fgWarningOnTint", "fgDangerOnTint"] as const;

/** Where solving starts, the lightness Psi's own themes use, and where it gives
 * up. Whole hundredths, so no step picks up a float tail. */
const START = { light: 45, dark: 75 } as const;
const LIMIT = { darker: 20, lighter: 97 } as const;

/** The status label inks of a custom theme (D173), each made to clear 4.5 over
 * that theme's page, Panel and table rows: darker on a light base, lighter on a
 * dark one, by hundredths, and not at all when it already passes.
 *
 * Solved per theme, as the chart series are (D162), because a theme may set its
 * Panel anywhere the older pairs allow: at the base's fixed 0.45, a white page
 * with a #e5e7eb Panel read 4.22 and stopped building.
 *
 * A theme that sets `fg{Status}` and not the ink gets its own colour on its
 * tags: exactly that colour when it passes, else its hue at the lightness that
 * does. An ink in `own` is the theme's choice and is left for the gate, as is
 * one no step can bring to 4.5. */
export function withOnTintInks(
  theme: ThemeDef,
  own: ThemeDef,
  palette: Palette,
  slots: SlotMap,
  scheme: "light" | "dark",
): ThemeDef {
  const out: ThemeDef = { ...theme };
  const pairsFor = (name: string) => wcagAAPairs.filter((p) => p.fg === name);
  const names = ON_TINT_NAMES.filter((name) => !(name in own));
  for (const name of names) {
    const status = name.replace("OnTint", "");
    if (status in own) out[name] = { ...theme[status]!, scopes: theme[name]!.scopes };
  }
  // One pass over all three: most themes pass, and a sweep resolves thousands.
  const resolved = resolve(out, palette, slots);
  for (const name of names) {
    if (checkContrast(resolved, pairsFor(name)).every((r) => r.pass)) continue;
    out[name] = solveInk(out[name]!, START[scheme], scheme, {
      chroma: (def) => resolve({ ...theme, ink: def }, palette, slots).ink!.oklch.c,
      passes: (def) =>
        checkContrast(resolve({ ...theme, [name]: def }, palette, slots), pairsFor(name)).every((r) => r.pass),
    }) ?? out[name]!;
  }
  return out;
}

/** The lightest step from `start` (whole hundredths) at which a colour passes:
 * darker on a light theme, lighter on a dark one. Undefined when none does.
 * What is measured is the colour as it would ship, its chroma rounded down to
 * what sRGB holds there: rounding after the check once took a passing 4.53 to
 * 4.49. */
export function solveInk(
  from: TokenDef,
  start: number,
  scheme: "light" | "dark",
  measure: { chroma: (def: TokenDef) => number; passes: (def: TokenDef) => boolean },
): TokenDef | undefined {
  const step = scheme === "dark" ? 1 : -1;
  const limit = scheme === "dark" ? LIMIT.lighter : LIMIT.darker;
  for (let l = start; l * step <= limit * step; l += step) {
    const at = { ...from, l: set(l / 100) };
    // The chroma sRGB holds at this lightness, so the build warns of no clamping (D39).
    const def = { ...at, c: set(Math.floor(measure.chroma(at) * 10_000) / 10_000) };
    if (measure.passes(def)) return def;
  }
  return undefined;
}
