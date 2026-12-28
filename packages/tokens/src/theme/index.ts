// D81 — @handamade/psi-tokens/theme: build a gated theme outside the Psi repo.
// A consumer keeps its brand's definition in its own repository; nothing
// client-named has to ship in this package.
import { customerColorScheme, mergeCustomerTheme, type CustomerTheme } from "../themes/customers/index.js";
import { ChartSeriesError, withChartSeries } from "../generate/chart-series.js";
import { emitThemeCSS } from "../emit/css.js";
import { gateError, inspectTheme } from "./gate.js";
import { cureFinder, curesTogether, type Built } from "./cure.js";
import { describeCure } from "./cure-text.js";
import type { ThemeWarning } from "./warnings.js";
import type { ThemeDef } from "../dsl/types.js";

export { ThemeGateError } from "./gate.js";
export { THEME_WARNING_CODES } from "./warnings.js";
export type { ThemeCure, ThemeWarning, ThemeWarningCode } from "./warnings.js";
export { checkThemeCss } from "./check.js";
export type { OutdatedValue, ThemeCheck } from "./check.js";
export type { CustomerTheme, BrandFonts } from "../themes/customers/index.js";
export type { ColorScheme, Palette, PaletteEntry, SlotMap, ThemeDef, TokenDef } from "../dsl/types.js";
export { token, set, scale, delta, cap, slot, ref } from "../dsl/builders.js";

export interface ThemeBuild {
  /** The theme's CSS, scoped to `[data-psi-theme="<name>"]`. Load it after
   * `base.css`; apply it with the attribute on any element. */
  css: string;
  /** Non-fatal warnings: gamut, chart series whose closest pair is under ΔE 7
   * (D162), naming the pair, the view and the value, a market colour that no
   * step could bring to 4.5:1 (D194), and on a tint, secondary text or an
   * accent label under 4.5:1, a danger label under it on a menu row, or a
   * neutral tag that cannot be told from its surface (D197), a link or an
   * error under 4.5:1 in an alert (D207), and `fgSuccess`, `fgWarning` or
   * `fgDanger` under it on `app-shell-frame-main-bg` (D239). A contrast warning ends with the
   * override that cures it and a value that passes. */
  warnings: string[];
  /** D219: the same warnings for a tool, in the same order: a `code` from
   * `THEME_WARNING_CODES`, the parts (such as `fg`, `bg`, `ratio` and
   * `minRatio`), a `cure` to merge into the definition, and the text as
   * `message`. A release that adds a code names it in its notes. */
  details: ThemeWarning[];
}

/** Build one theme through the same gates as Psi's shipped themes: the
 * definition is validated, then refused with a ThemeGateError if any WCAG AA
 * contrast pair or D46 token scope fails, or if a chart series cannot reach
 * 3:1 on the page and on a Panel or Card. Changed in 0.46.0: component text is
 * checked too (D175), so a `componentOverrides` that takes a component's text
 * under 4.5:1 on its surface now throws; give it a stronger colour.
 * Changed in 0.47.0: a danger menu item is checked on the hovered row as well,
 * so a `menu-item-bg-hover` or `menu-item-fg-danger` that takes it under 4.5:1
 * there now throws; set the two so that they read together.
 * Changed in 0.50.0: `fgAccent` is made darker, or lighter on a dark base, where
 * a link would not read in an `InlineAlert`, unless the theme sets it; set
 * `overrides.fgAccent` to keep a colour. Chart series whose closest pair is
 * under ΔE 7 still build, with a warning, where Psi's own themes would fail. */
export function buildThemeCss(name: string, theme: CustomerTheme): ThemeBuild {
  if (name === "light" || name === "dark") {
    throw new Error(`"${name}" is a built-in theme name; choose another`);
  }
  const build = (definition: CustomerTheme) => inspect(name, definition);
  const built = build(theme);
  if (gateError(name, built.found)) {
    const { cures, partial } = curesTogether(theme, built, build);
    throw gateError(name, built.found, cures, partial);
  }
  const cureOf = cureFinder(theme, built, build);
  const details = built.found.details.map((d): ThemeWarning => {
    if (d.code !== "contrast" && d.code !== "tint-separation") return d;
    const cure = cureOf(d);
    return cure ? { ...d, cure, message: `${d.message}; to cure it, ${describeCure(cure)}` } : d;
  });
  const css = emitThemeCSS(name, built.def, theme.palette, theme.slots, customerColorScheme(theme), {
    fonts: theme.fonts,
    componentOverrides: theme.componentOverrides,
  });
  return { css, warnings: details.map((d) => d.message), details };
}

/** The definition a theme ships with and what its gates find. The same assembly
 * as assembleCustomerTheme, split so a canvas no series can be solved for is
 * reported by the gate alongside its AA failures. */
function inspect(name: string, theme: CustomerTheme): Built {
  const merged = mergeCustomerTheme(theme);
  let def: ThemeDef = merged;
  const chartFailures: string[] = [];
  try {
    def = withChartSeries(merged, theme.palette, theme.slots, customerColorScheme(theme));
  } catch (e) {
    if (!(e instanceof ChartSeriesError)) throw e;
    chartFailures.push(e.message);
  }
  const found = inspectTheme(name, def, theme.palette, theme.slots, theme.componentOverrides, {
    chartDeltaE: "warn",
    direction: "warn",
    tints: "warn",
    chartFailures,
  });
  return { def, found };
}
