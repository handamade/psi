import { checkContrast, wcagAAPairs } from "../contrast-matrix.js";
import { cap, set } from "../dsl/builders.js";
import { resolve } from "../dsl/resolver.js";
import type { Palette, SlotMap, ThemeDef, TokenDef } from "../dsl/types.js";

/** The status label inks a tag sets on its own tint (D173). */
const ON_TINT_NAMES = ["fgSuccessOnTint", "fgWarningOnTint", "fgDangerOnTint"] as const;

/** Whole hundredths of lightness, so no step picks up a float tail. */
const LIMIT = { darker: 20, lighter: 97 } as const;

/** Move each on-tint ink of a custom theme until it clears 4.5 over that
 * theme's page, Panel and table rows (D173): darker on a light base, lighter
 * on a dark one, by hundredths, and not at all when it already passes.
 *
 * Solved per theme, as the chart series are (D162), because a theme may set its
 * Panel anywhere the older pairs allow: at the base's fixed 0.45, a white page
 * with a #e5e7eb Panel read 4.22 and stopped building. An ink in `own` is the
 * theme's own choice and is left for the gate, as is one no step can bring to
 * 4.5. */
export function withOnTintInks(
  theme: ThemeDef,
  own: ThemeDef,
  palette: Palette,
  slots: SlotMap,
  scheme: "light" | "dark",
): ThemeDef {
  const pairs = wcagAAPairs.filter((p) => (ON_TINT_NAMES as readonly string[]).includes(p.fg));
  const resolved = resolve(theme, palette, slots);
  const failing = new Set(checkContrast(resolved, pairs).filter((r) => !r.pass).map((r) => r.fg));
  const out: ThemeDef = { ...theme };
  for (const name of ON_TINT_NAMES) {
    if (!failing.has(name) || name in own) continue;
    const solved = solveInk(name);
    if (solved) out[name] = solved;
  }
  return out;

  function solveInk(name: string): TokenDef | undefined {
    const step = scheme === "dark" ? 1 : -1;
    const limit = scheme === "dark" ? LIMIT.lighter : LIMIT.darker;
    for (let l = Math.round(resolved[name]!.oklch.l * 100) + step; l * step <= limit * step; l += step) {
      const trial = resolve({ ...theme, [name]: { ...theme[name]!, l: set(l / 100) } }, palette, slots);
      if (checkContrast(trial, pairs.filter((p) => p.fg === name)).every((r) => r.pass)) {
        // The chroma sRGB holds at this lightness, so the build warns of no clamping (D39).
        const c = Math.floor(trial[name]!.oklch.c * 10_000) / 10_000;
        return { ...theme[name]!, l: set(l / 100), c: cap(c) };
      }
    }
    return undefined;
  }
}
