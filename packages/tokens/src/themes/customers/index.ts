import type { ColorScheme, Palette, SlotMap, ThemeDef, TokenDef } from "../../dsl/types.js";
import { withChartSeries } from "../../generate/chart-series.js";
import { withDirectionInks } from "../../direction.js";
import { withGradients } from "../../gradients.js";
import { withAccentInk, withOnTintInks } from "../../generate/on-tint.js";
import { lightTheme } from "../light.js";
import { darkTheme } from "../dark.js";
import { acmePalette, acmeSlots, acmeOverrides } from "./acme.js";
import { emberPalette, emberSlots, emberOverrides, emberFonts, emberComponentOverrides } from "./ember.js";

/** Brand-level font role assignment (D29). Emitted inside the brand's theme
 * block; the DS never ships font files — consumers load the webfonts.
 * `display` is the page title's face and `heading` that of every title below
 * it (D195); each is the sans face when it is not set. */
export interface BrandFonts { sans?: string; serif?: string; mono?: string; display?: string; heading?: string; }

export interface CustomerTheme {
  palette: Palette;
  slots: SlotMap;
  /** Which default theme the brand's formulas build on (D27), and so the
   * `color-scheme` its CSS declares (D116). Default: "light". */
  base?: ColorScheme;
  /** Optional semantic-token formula overrides, merged over the base theme.
   * `dataSeries1`–`6` are the exception: they are replaced by the series solved
   * for this theme's own surfaces (D162), so an override of them has no effect. */
  overrides?: ThemeDef;
  /** Optional brand-level font role assignment (D29). */
  fonts?: BrandFonts;
  /** Component-token overrides (D34) — part of the themeable surface. Keys
   * omit the --psi- prefix, e.g. "card-radius": "var(--psi-radius-0)". Must not break a11y,
   * sizing contracts, or interaction states. */
  componentOverrides?: Record<string, string>;
}

/** D116 — a customer theme's color scheme is its base, light when it names
 * none. The one place that default lives, so Psi's build and buildThemeCss
 * cannot disagree. */
export function customerColorScheme(c: CustomerTheme): ColorScheme {
  return c.base === "dark" ? "dark" : "light";
}

/** Assemble the full semantic ThemeDef for a customer brand (D27): its
 * overrides merged over its base, then its chart series solved (D162). Throws
 * ChartSeriesError when a series cannot reach 3:1 on the theme's surfaces. */
export function assembleCustomerTheme(c: CustomerTheme): ThemeDef {
  // D162: chart series are solved against this theme's own surfaces.
  return withChartSeries(mergeCustomerTheme(c), c.palette, c.slots, customerColorScheme(c));
}

/** The overrides merged over the base theme, before the chart series are
 * solved. D46: an override inherits the base token's scopes unless it declares
 * its own — a brand retuning fgOnAccent's formula must not silently unscope it.
 * D173: the status inks on a tint are then moved as far as this theme's own
 * surfaces ask, unless it sets them itself. D194: so are its market colours.
 * D219: and its accent text. D234: its gradients are worked out from the result. */
export function mergeCustomerTheme(c: CustomerTheme): ThemeDef {
  const [own, scheme] = [c.overrides ?? {}, customerColorScheme(c)];
  return withGradients(withDirectionInks(mergeStatusInks(c), own, c.palette, c.slots, scheme), own, c.palette, c.slots, scheme);
}

/** `assembleCustomerTheme` with the market colours and the gradients not yet
 * fitted: what the theme generator tries many times over, for pairs that name
 * none of them. */
export function assembleTrialTheme(c: CustomerTheme): ThemeDef {
  return withChartSeries(mergeStatusInks(c), c.palette, c.slots, customerColorScheme(c));
}

function mergeStatusInks(c: CustomerTheme): ThemeDef {
  const scheme = customerColorScheme(c);
  const base = scheme === "dark" ? darkTheme : lightTheme;
  const merged: Record<string, TokenDef> = { ...base };
  for (const [name, def] of Object.entries(c.overrides ?? {})) {
    const baseScopes = base[name]?.scopes;
    merged[name] = def.scopes === undefined && baseScopes !== undefined
      ? { ...def, scopes: baseScopes }
      : def;
  }
  const own = c.overrides ?? {};
  return withOnTintInks(withAccentInk(merged, own, c.palette, c.slots, scheme), own, c.palette, c.slots, scheme);
}

export const customerThemes: Record<string, CustomerTheme> = {
  acme: { palette: acmePalette, slots: acmeSlots, overrides: acmeOverrides },
  ember: { palette: emberPalette, slots: emberSlots, base: "dark", overrides: emberOverrides, fonts: emberFonts, componentOverrides: emberComponentOverrides },
  // <ds:register — new-theme inserts here, do not remove>
};
