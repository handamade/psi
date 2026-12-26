import { alertTextPairs, checkContrast, solidNeutralPairs, wcagAAPairs, type ContrastPair } from "../contrast-matrix.js";
import { set } from "../dsl/builders.js";
import { applyOp, resolve, type ResolvedTheme } from "../dsl/resolver.js";
import type { Palette, SlotMap, ThemeDef, TokenDef } from "../dsl/types.js";

/** The label inks a tag sets on its own tint: the statuses (D173) and the
 * accent (D197). */
const ON_TINT_NAMES = ["fgSuccessOnTint", "fgWarningOnTint", "fgDangerOnTint", "fgAccentOnTint"] as const;

/** Where solving starts, the lightness Psi's own themes use, and where it gives
 * up. Whole hundredths, so no step picks up a float tail. */
const START = { light: 45, dark: 75 } as const;
const ACCENT_START = { light: 47, dark: 75 } as const;
const LIMIT = { darker: 20, lighter: 97 } as const;

/** The danger ink is a `Menu` item's text too (D197). A tint lies over its
 * surface and is the harder of the two, unless the theme's tint is solid. */
const MENU_DANGER: ContrastPair[] = ["bgSecondary", "fillNeutral3"].map((bg) => ({ fg: "fgDangerOnTint", bg, minRatio: 4.5 }));

/** What a custom theme draws on a tint, made to clear 4.5 over that theme's
 * page, Panel and table rows, and not touched when it already passes.
 *
 * The label inks (D173, D197) go darker on a light base and lighter on a dark
 * one, by hundredths. Solved per theme, as the chart series are (D162), because
 * a theme may set its Panel anywhere the older pairs allow: at the base's fixed
 * 0.45, a white page with a #e5e7eb Panel read 4.22 and stopped building.
 *
 * A theme that sets `fg{Status}` or `fgAccent` and not the ink gets its own
 * colour on its tags: exactly that colour when it passes, else its hue at the
 * lightness that does. An ink in `own` is the theme's choice and is left for
 * the gate, as is one no step can bring to 4.5. Secondary text: `withSecondary`. */
export function withOnTintInks(
  theme: ThemeDef,
  own: ThemeDef,
  palette: Palette,
  slots: SlotMap,
  scheme: "light" | "dark",
): ThemeDef {
  const out: ThemeDef = { ...theme };
  const names = ON_TINT_NAMES.filter((name) => !(name in own));
  for (const name of names) {
    const source = name.replace("OnTint", "");
    if (source in own) out[name] = { ...theme[source]!, scopes: theme[name]!.scopes };
  }
  // One pass over all of them: most themes pass, and a sweep resolves thousands.
  const resolved = resolve(out, palette, slots);
  for (const name of names) {
    const pairs = wcagAAPairs.filter((p) => p.fg === name);
    // A brand's accent is any hue, and the base's chroma may be more than sRGB
    // holds there, which would warn in every such theme: fit it.
    const clamped = name === "fgAccentOnTint" && !("fgAccent" in own)
      && applyOp(palette[slots.accent]!.c, out[name]!.c) - resolved[name]!.oklch.c > 0.0005;
    const all = name === "fgDangerOnTint" ? [...pairs, ...MENU_DANGER] : pairs;
    if (clears(resolved, all) && !clamped) continue;
    const start = name === "fgAccentOnTint" ? ACCENT_START[scheme] : START[scheme];
    const solve = (held: ContrastPair[]) => solveInk(out[name]!, start, scheme, {
      chroma: (def) => resolve({ ...theme, ink: def }, palette, slots).ink!.oklch.c,
      passes: (def) => clears(resolve({ ...theme, [name]: def }, palette, slots), held),
    });
    // No step for the menu as well: the tag keeps its own answer.
    const solved = solve(all) ?? (all !== pairs && !clears(resolved, pairs) ? solve(pairs) : undefined);
    if (solved) out[name] = solved;
  }
  const read = clears(resolved, SECONDARY_ON_TINT) ? out : withSecondary(out, own, palette, slots);
  return "fillTintNeutralStrong" in own || clears(resolved, SOLID_LABEL) ? read : withSolidLabel(read, palette, slots);
}

const ACCENT_TEXT = [...wcagAAPairs, ...alertTextPairs].filter((p) => p.fg === "fgAccent");
const ACCENT_TEXT_START = { light: 48, dark: 75 } as const;

/** The accent's text made to clear 4.5 on the page, a Panel, its own tint and
 * the backgrounds of an alert (D219), when the theme leaves it to its base. At
 * the base's fixed 0.48 a green link in an alert read 4.37 on a page a little
 * darker than Psi's. A theme that passes keeps its formula. */
export function withAccentInk(theme: ThemeDef, own: ThemeDef, palette: Palette, slots: SlotMap, scheme: "light" | "dark"): ThemeDef {
  if ("fgAccent" in own || clears(resolve(theme, palette, slots), ACCENT_TEXT)) return theme;
  const fgAccent = solveInk(theme.fgAccent!, ACCENT_TEXT_START[scheme], scheme, {
    chroma: (def) => resolve({ ...theme, ink: def }, palette, slots).ink!.oklch.c,
    passes: (def) => clears(resolve({ ...theme, fgAccent: def }, palette, slots), ACCENT_TEXT),
  });
  return fgAccent ? { ...theme, fgAccent } : theme;
}

/** The label of a solid neutral tag (D207). */
const SOLID_LABEL = solidNeutralPairs.filter((p) => p.fg === "fgPrimary");

const SECONDARY_ON_TINT = wcagAAPairs.filter((p) => p.fg === "fgSecondary" && p.bg.startsWith("fillTint"));

const clears = (resolved: ResolvedTheme, pairs: ContrastPair[]) => checkContrast(resolved, pairs).every((r) => r.pass);

/** The theme with the first alpha, in hundredths, at which `name` passes, or undefined. */
function withAlpha(theme: ThemeDef, name: string, step: 1 | -1, limit: number, pairs: ContrastPair[], palette: Palette, slots: SlotMap): ThemeDef | undefined {
  for (let a = Math.round((theme[name]!.alpha ?? 1) * 100) + step; a * step <= limit * step; a += step) {
    const next = { ...theme, [name]: { ...theme[name]!, alpha: a / 100 } };
    if (clears(resolve(next, palette, slots), pairs)) return next;
  }
  return undefined;
}

/** A solid neutral tag's tint, thinned under a pale ink until its label reads:
 * on every surface, or where a row is out of reach on the page and a Panel. The
 * label was on `fillNeutral3`, so a theme that built before this still does. */
function withSolidLabel(theme: ThemeDef, palette: Palette, slots: SlotMap): ThemeDef {
  const atRest = SOLID_LABEL.filter((p) => ["bgPrimary", "bgSecondary"].includes((p.over ?? []).join()));
  const thinned = (pairs: ContrastPair[]) => withAlpha(theme, "fillTintNeutralStrong", -1, 0, pairs, palette, slots);
  return thinned(SOLID_LABEL) ?? thinned(atRest) ?? theme;
}

/** Secondary text on a custom theme's tints (D197): more of the ink, by
 * hundredths, when the theme leaves `fgSecondary` to its base. One it sets is
 * its choice and never moves; the neutral tint under a tag's label is thinned
 * instead, unless the theme sets that too: for every surface, or where a row
 * is out of reach for the page and a Panel. What is left is a warning. */
function withSecondary(theme: ThemeDef, own: ThemeDef, palette: Palette, slots: SlotMap): ThemeDef {
  const solveAlpha = (name: string, step: 1 | -1, limit: number, pairs: ContrastPair[]) =>
    withAlpha(theme, name, step, limit, pairs, palette, slots);
  const raised = "fgSecondary" in own ? undefined : solveAlpha("fgSecondary", 1, 100, SECONDARY_ON_TINT);
  if (raised) return raised;
  const onNeutral = SECONDARY_ON_TINT.filter((p) => p.bg === "fillTintNeutral");
  if ("fillTintNeutral" in own || clears(resolve(theme, palette, slots), onNeutral)) return theme;
  const everywhere = solveAlpha("fillTintNeutral", -1, 0, onNeutral);
  if (everywhere) return everywhere;
  const atRest = onNeutral.filter((p) => ["bgPrimary", "bgSecondary"].includes([p.over ?? []].flat().join()));
  return clears(resolve(theme, palette, slots), atRest) ? theme : solveAlpha("fillTintNeutral", -1, 0, atRest) ?? theme;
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
