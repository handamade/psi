// D81 — the theme gates, shared by Psi's own build (scripts/build.ts) and a
// consumer's theme build (buildThemeCss). One implementation, so a theme a
// consumer builds is held to exactly the bar Psi's shipped themes are.
import type { Palette, SlotMap, ThemeDef } from "../dsl/types.js";
import { DANGER_LABEL } from "../emit/danger-label.js";
import { validate } from "../dsl/validator.js";
import { resolve, type ResolvedTheme } from "../dsl/resolver.js";
import { gamutDetails } from "../gamut.js";
import { checkContrast, describeBackground, wcagAAPairs, componentLabelPairs, nonTextPairs, tintSeparationPairs, solidNeutralPairs, alertTextPairs, dangerButtonPairs, type ContrastResult } from "../contrast-matrix.js";
import { checkComponentText, FRAME_STATUS_INKS } from "../component-text.js";
import { checkScopes, checkOverrideScopes, type ScopeViolation } from "../scope-gate.js";
import { chartFloorWarning, closestPair, describeClosestPair, shownDeltaE, CHART_DELTA_E_FLOOR, CHART_SERIES_NAMES } from "../generate/chart-series.js";
import { componentVars } from "../components/registry.js";
import { checkGradients, gradientOf, GRADIENTS } from "../gradients.js";
import { checkDirection, directionDetails, type DirectionReport } from "../direction.js";
import type { ThemeCure, ThemeWarning } from "./warnings.js";
import { describeCure } from "./cure-text.js";

/** D185 — what to bind in place of a palette colour, by the key's group. */
const PALETTE_ADVICE: Record<string, string> = {
  surface: "--psi-bg-primary",
  text: "--psi-fg-primary",
  border: "--psi-border-neutral",
};

function describeBinding(v: ScopeViolation): string {
  const what = `--psi-${v.component}-${v.key} (${v.group}) binds ${v.token}`;
  const instead = PALETTE_ADVICE[v.group];
  if (!v.token.startsWith("--psi-palette-") || !instead) return what;
  return `${what}, a palette colour, which no contrast check reads; bind a semantic token, such as var(${instead}), ` +
    `and to change its colour set that token's formula in the theme's overrides`;
}

/** Thrown when a theme fails the WCAG AA contrast gate or the D46 scope gate. */
export class ThemeGateError extends Error {
  constructor(
    readonly theme: string,
    readonly contrastFailures: readonly ContrastResult[],
    readonly scopeViolations: readonly ScopeViolation[],
    readonly chartFailures: readonly string[] = [],
    readonly directionFailures: readonly string[] = [],
    /** D219: what to set so that the colours that failed read. Set together
     * they pass every contrast check, unless `partial`. */
    readonly cures: readonly ThemeCure[] = [],
    /** Some colour has no cure: change what it sits on. */
    readonly partial: boolean = false,
  ) {
    const parts: string[] = [];
    if (directionFailures.length > 0) {
      parts.push(`${directionFailures.length} market colour failures: ${directionFailures.join("; ")}`);
    }
    if (chartFailures.length > 0) parts.push(`${chartFailures.length} chart failures: ${chartFailures.join("; ")}`);
    if (contrastFailures.length > 0) {
      parts.push(`${contrastFailures.length} contrast failures: ` +
        contrastFailures.map((f) => `${f.fg} on ${describeBackground(f)} ${f.ratio} (need ${f.minRatio})`).join("; "));
      // D234: Psi's own always read, so one that misses has an end the theme set.
      for (const name of new Set(contrastFailures.flatMap((f) => gradientOf(f.bg) ?? []))) {
        parts.push(`text on the ${name} gradient is measured at every point of it; leave ${GRADIENTS[name].from} and ` +
          `${GRADIENTS[name].to} out of the theme's overrides, and Psi works out two that read`);
      }
    }
    if (scopeViolations.length > 0) {
      parts.push(`${scopeViolations.length} scope violations: ` +
        scopeViolations.map((v) => v.group === "page"
          ? `--psi-${v.component}-${v.key} is page-scoped (D139) and binds ${v.token}, which a sub-theme would inherit unresolved`
          : v.group === "duration"
            ? `--psi-${v.component}-${v.key} is ${v.token}; a duration must be exactly ${v.scopes.join(" or ")}, so prefers-reduced-motion zeroes it (D141)`
            : v.group === "border-width"
              ? `--psi-${v.component}-${v.key} is ${v.token}; it must be ${v.scopes.join(" or ")}, so every field keeps its edge (D157)`
              : v.group === "disabled-opacity"
              ? `--psi-${v.component}-${v.key} is ${v.token}; it must be ${v.scopes.join(" or ")}, so a disabled control stays on the page (D215)`
              : v.group === "press-give"
              ? `--psi-${v.component}-${v.key} is ${v.token}; it must be ${v.scopes.join(" or ")} (D229)`
              : describeBinding(v)).join("; "));
    }
    if (cures.length > 0) parts.push(`to cure${partial ? " some of these" : ""}: ${cures.map(describeCure).join("; ")}`);
    super(`${theme} theme failed its gates — ${parts.join(" · ")}`);
    this.name = "ThemeGateError";
  }
}

/** D207: the background a solid neutral tag had until then. */
const FORMER_TAG_BG = { "tag-neutral-bg": "var(--psi-fill-neutral3)", "status-tag-neutral-bg": "var(--psi-fill-neutral3)" };
const NEUTRAL_TAG_INKS: readonly string[] = ["--psi-tag-neutral-fg", "--psi-status-tag-neutral-fg"];

/** The backgrounds held apart from what they sit on (D197, D207). */
const SEPARATION: readonly string[] = ["fillTintNeutral", "fillTintNeutralStrong"];

const MARKET_INKS: readonly string[] = [
  ...["up", "down", "buy", "sell"].map((tone) => `--psi-table-${tone}-fg`),
  "--psi-price-up-fg", "--psi-price-down-fg", "--psi-button-buy-fg", "--psi-button-sell-fg",
];

export interface GatedTheme {
  resolved: ResolvedTheme;
  /** Non-fatal warnings: gamut, and for a consumer theme the chart ΔE floor,
   * the market colours (D194) and text on a tint (D197). */
  warnings: string[];
  /** D219: the same warnings with their codes and parts. */
  details: ThemeWarning[];
  /** D194: the theme under each direction preset. */
  direction: DirectionReport[];
}

export interface GateOptions {
  /** D162 — what a chart closest pair under ΔE 7 does. "fail" (the default)
   * holds Psi's shipped themes to it; "warn" lets a consumer theme ship its
   * best solve with a warning. 3:1 on both surfaces is fatal either way. */
  chartDeltaE?: "fail" | "warn";
  /** D194 — what a market colour that misses 4.5:1, or a pair under ΔE 7, does.
   * "fail" (the default) holds Psi's shipped themes to it; "warn" is for a
   * consumer theme, which built before these colours existed. */
  direction?: "fail" | "warn";
  /** D197 — what secondary text or an accent label under 4.5:1 on a tint, a
   * danger label under it on a menu row, a link or an error under it in an alert
   * (D207), a status colour under it on a frame's main surface (D239), or a neutral tint that cannot be told from its surface, does. "fail" (the
   * default) holds Psi's shipped themes to it; "warn" is for a consumer theme,
   * which was never held to it before. */
  tints?: "fail" | "warn";
  /** Chart failures found before gating, when the series could not be solved
   * at all. The theme's own series pairs are then left out of the contrast
   * report, which would only repeat them, and every other failure is kept. */
  chartFailures?: readonly string[];
}

/** What a theme's gates found: `details` warn, and any failure refuses it. */
export interface ThemeFindings {
  resolved: ResolvedTheme;
  details: ThemeWarning[];
  direction: DirectionReport[];
  contrastFailures: ContrastResult[];
  scopeViolations: ScopeViolation[];
  chartFailures: string[];
  directionFailures: string[];
}

/** The error a theme with these findings gives, or undefined when it builds. */
export function gateError(name: string, found: ThemeFindings, cures: readonly ThemeCure[] = [], partial = false): ThemeGateError | undefined {
  const { contrastFailures, scopeViolations, chartFailures, directionFailures } = found;
  if ([contrastFailures, scopeViolations, chartFailures, directionFailures].every((list) => list.length === 0)) return undefined;
  return new ThemeGateError(name, contrastFailures, scopeViolations, chartFailures, directionFailures, cures, partial);
}

/** Validate, resolve and gate one theme. Throws ValidationError on a malformed
 * definition and ThemeGateError on any contrast, scope or chart failure. */
export function gateTheme(
  name: string,
  theme: ThemeDef,
  palette: Palette,
  slots: SlotMap,
  componentOverrides: Record<string, string> = {},
  options: GateOptions = {},
): GatedTheme {
  const found = inspectTheme(name, theme, palette, slots, componentOverrides, options);
  const error = gateError(name, found);
  if (error) throw error;
  const { resolved, details, direction } = found;
  return { resolved, details, warnings: details.map((d) => d.message), direction };
}

/** Everything the gates find in a theme, warnings and failures, without
 * refusing it. Throws ValidationError on a malformed definition. */
export function inspectTheme(
  name: string,
  theme: ThemeDef,
  palette: Palette,
  slots: SlotMap,
  componentOverrides: Record<string, string> = {},
  options: GateOptions = {},
): ThemeFindings {
  validate(theme, slots);
  const resolved = resolve(theme, palette, slots);
  const details: ThemeWarning[] = gamutDetails(resolved, theme, palette, slots);
  const warnOf = (group: "tints" | "alerts" | "market", missed: readonly ContrastResult[]) => {
    for (const r of missed) {
      const { fg, bg, over, ratio, minRatio } = r;
      const parts = { fg, bg, ...(over && { over }), ratio, minRatio };
      const message = `${group === "market" ? "market colours" : group} in "${name}": ${fg} on ${describeBackground(r)} is ${ratio} (need ${minRatio})`;
      details.push(SEPARATION.includes(fg) ? { code: "tint-separation", ...parts, message } : { code: "contrast", group, ...parts, message });
    }
  };

  const unsolved = (options.chartFailures ?? []).length > 0;
  const seriesNames = new Set<string>(CHART_SERIES_NAMES);
  const contrastFailures = checkContrast(resolved, [...wcagAAPairs, ...componentLabelPairs, ...nonTextPairs, ...tintSeparationPairs])
    .filter((r) => !r.pass && !(unsolved && seriesNames.has(r.fg)));
  if (options.tints === "warn") {
    const onTint = (r: ContrastResult) => (r.fg === "fgSecondary" && r.bg.startsWith("fillTint")) || r.fg === "fgAccentOnTint" || r.fg === "fillTintNeutral";
    warnOf("tints", contrastFailures.filter(onTint));
    contrastFailures.splice(0, contrastFailures.length, ...contrastFailures.filter((r) => !onTint(r)));
  }
  // D207: held for Psi's themes, said of a consumer's, which built before.
  for (const [what, pairs] of [["tints", solidNeutralPairs], ["alerts", alertTextPairs]] as const) {
    const missed = checkContrast(resolved, pairs).filter((r) => !r.pass);
    if (options.tints !== "warn") contrastFailures.push(...missed);
    else warnOf(what, missed);
  }
  // D215: a theme that misses this is written with another ink there
  // (emit/danger-label.ts), so a consumer hears nothing. Psi's own must not.
  if (options.tints !== "warn" && !(DANGER_LABEL in componentOverrides)) contrastFailures.push(...checkContrast(resolved, dangerButtonPairs).filter((r) => !r.pass));
  // D175 — what each component's text token resolves to, on its own surface.
  const componentText = checkComponentText(resolved, componentVars, componentOverrides);
  // D194: for a consumer theme a market ink on a row it recoloured is a
  // warning, like the rest of its market colours. One it set itself is not.
  const marketInk = (r: ContrastResult) => options.direction === "warn"
    && MARKET_INKS.includes(r.fg) && !(r.fg.slice("--psi-".length) in componentOverrides);
  // D197: so is its danger label on a menu row, unless it set the menu's colours.
  // On the pressed row always: nothing held it there before D207.
  const menuDanger = (r: ContrastResult) => options.tints === "warn" && r.fg === "--psi-menu-item-fg-danger"
    && (r.bg === "--psi-menu-item-bg-active" || ![r.fg, r.bg].some((name) => name.slice("--psi-".length) in componentOverrides));
  // D207: and its label on a solid neutral tag, if it read on the tag's former
  // background.
  const formerly = new Set(checkComponentText(resolved, componentVars, { ...FORMER_TAG_BG, ...componentOverrides }).failures.map((r) => r.fg));
  const neutralTag = (r: ContrastResult) => options.tints === "warn" && NEUTRAL_TAG_INKS.includes(r.fg) && !formerly.has(r.fg);
  // D239: and a status colour on the frame's main surface.
  const frameStatus = (r: ContrastResult) => options.tints === "warn"
    && r.bg === "--psi-app-shell-frame-main-bg" && FRAME_STATUS_INKS.includes(r.fg.slice("--psi-".length));
  const warned = (r: ContrastResult) => menuDanger(r) || neutralTag(r) || frameStatus(r);
  contrastFailures.push(...componentText.failures.filter((r) => !marketInk(r) && !warned(r)));
  warnOf("tints", componentText.failures.filter(warned));
  warnOf("market", componentText.failures.filter(marketInk));
  for (const token of componentText.unchecked) {
    const message = `${name}: ${token} has a value the contrast gate cannot compute, so its contrast is not checked; use a --psi- colour token or a literal colour`;
    details.push({ code: "unchecked", token, message });
  }
  // D234: text along the whole of each gradient. A theme that sets neither end
  // cannot miss, so this refuses a consumer's theme too.
  contrastFailures.push(...checkGradients(resolved).filter((r) => !r.pass));
  const scopeViolations = [
    ...checkScopes(componentVars, theme),
    ...checkOverrideScopes(componentOverrides, componentVars, theme),
  ];

  // D162 — every pair of chart series told apart under three deficiencies.
  // A shipped theme fails under the floor; a consumer theme warns (options).
  const chartFailures: string[] = [...(options.chartFailures ?? [])];
  const series = CHART_SERIES_NAMES.map((n) => resolved[n]?.hex);
  if (unsolved) {
    // Already failed; its series are its base's, not a solve for this canvas.
  } else if (series.every((hex): hex is string => hex !== undefined)) {
    const worst = closestPair(series);
    if (options.chartDeltaE === "warn") {
      const message = chartFloorWarning(name, worst);
      if (message) {
        details.push({
          code: "chart-distance", a: `dataSeries${worst.a}`, b: `dataSeries${worst.b}`,
          view: worst.view, deltaE: shownDeltaE(worst), minDeltaE: CHART_DELTA_E_FLOOR, message,
        });
      }
    } else if (worst.deltaE < CHART_DELTA_E_FLOOR) {
      chartFailures.push(`${describeClosestPair(worst)} (need ${CHART_DELTA_E_FLOOR})`);
    }
  } else {
    chartFailures.push("the theme does not carry all six chart series");
  }

  // D194: the market's colours, under every direction preset.
  const direction = checkDirection(theme, palette, slots);
  const market = direction.flatMap(directionDetails);
  if (options.direction === "warn") details.push(...market.map((d) => ({ ...d, message: `market colours in "${name}": ${d.message}` })));
  const directionFailures = options.direction === "warn" ? [] : market.map((d) => d.message);

  return { resolved, details, direction, contrastFailures, scopeViolations, chartFailures, directionFailures };
}
