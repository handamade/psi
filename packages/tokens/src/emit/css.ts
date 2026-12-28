import type {
  ChannelOp,
  ColorScheme,
  Palette,
  SlotMap,
  ThemeDef,
  TokenDef,
} from "../dsl/types.js";
import type { BrandFonts } from "../themes/customers/index.js";
import { compactVars, THEME_WINS } from "../components/density.js";
import { componentVars } from "../components/registry.js";
import { DECLARED_PRESETS, directionPreset, directionSourceVar, DIRECTION_PRESETS, DIRECTION_TOKENS, type DirectionPreset } from "../direction.js";
import { GRADIENT_NAMES, GRADIENT_TOKENS, gradientCSS } from "../gradients.js";
import { lightTheme } from "../themes/light.js";
import { DEFAULTS_MARK, formerDefaults } from "../theme/former-defaults.js";
import { clearButtonOverrides } from "./clear-button.js";
import { DANGER_LABEL_INK, dangerLabelOverride } from "./danger-label.js";
import { withOlderToken } from "./split-tokens.js";
import { classifyComponentTokens, directionDependents, directionOverrideVar, overrideDependents } from "./component-scope.js";

// ── Helpers ────────────────────────────────────────────────────────

export function camelToKebab(str: string): string {
  return str.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

export function tokenVar(name: string): string {
  return `--psi-${camelToKebab(name)}`;
}

export function paletteVar(name: string): string {
  return `--psi-palette-${name}`;
}

/**
 * Convert a ChannelOp to its CSS representation within oklch(from ...).
 * - set  → literal value
 * - delta → calc(channel +/- value)
 * - cap  → min(channel, value)
 * - scale → calc(channel * value)
 */
export function opToCSS(channel: string, op: ChannelOp): string {
  switch (op.op) {
    case "set":
      return `${op.value}`;
    case "delta": {
      const sign = op.value >= 0 ? "+" : "-";
      const abs = Math.abs(op.value);
      return `calc(${channel} ${sign} ${abs})`;
    }
    case "cap":
      return `min(${channel}, ${op.value})`;
    case "scale":
      return `calc(${channel} * ${op.value})`;
  }
}

/**
 * Assemble the full oklch(from var(...) ...) expression for a token.
 *
 * Slot-sourced token with ops:
 *   oklch(from var(--psi-palette-sapphire) 0.65 min(c, 0.23) h)
 *
 * Ref-sourced token with alpha:
 *   oklch(from var(--psi-fg-primary) l c h / 0.7)
 *
 * No-op (just a slot reference, no ops, no alpha):
 *   var(--psi-palette-platinum)
 */
export function tokenToLiveCSS(
  def: TokenDef,
  slots: SlotMap,
  /** How a token this one derives from is named, when not by its public name. */
  nameOf: (token: string) => string = tokenVar,
): string {
  const hasOps = def.l || def.c || def.h;
  const hasAlpha = def.alpha !== undefined;

  // Determine the source CSS var
  let sourceVar: string;
  if (def.from.type === "slot") {
    const paletteName = slots[def.from.name as keyof SlotMap];
    sourceVar = `var(${paletteVar(paletteName)})`;
  } else {
    sourceVar = `var(${nameOf(def.from.name)})`;
  }

  // If no operations and no alpha, just reference the var directly
  if (!hasOps && !hasAlpha) {
    return sourceVar;
  }

  // Build oklch(from ...) expression
  const lPart = def.l ? opToCSS("l", def.l) : "l";
  const cPart = def.c ? opToCSS("c", def.c) : "c";
  const hPart = def.h ? opToCSS("h", def.h) : "h";

  let expr = `oklch(from ${sourceVar} ${lPart} ${cPart} ${hPart}`;
  if (hasAlpha) {
    expr += ` / ${def.alpha}`;
  }
  expr += `)`;

  return expr;
}

// ── Direction presets (D194) ──────────────────────────────────────
//
// A theme declares each preset's colours under a private name, and one rule in
// base.css picks among them on every element that sets a theme or a preset. A
// rule per theme and preset would need to know which of the two attributes is
// the inner one; this way they nest in any order.

const DIRECTIONAL = new Set<string>(DIRECTION_TOKENS);
const switchVar = (preset: DirectionPreset) => `--_psi-direction-${preset}`;

/** A theme's preset colours under their private names. */
function directionSources(theme: ThemeDef, palette: Palette, slots: SlotMap): string[] {
  return DECLARED_PRESETS.flatMap((preset) =>
    Object.entries(directionPreset(theme, palette, slots, preset)).map(([name, def]) =>
      `${directionSourceVar(preset, name)}: ${tokenToLiveCSS(def, slots, (from) => (DIRECTIONAL.has(from) ? directionSourceVar(preset, from) : tokenVar(from)))};`),
  );
}

const SUBTLE_LABELS = ["button-accent-subtle-fg", "button-danger-subtle-fg", "button-buy-fg", "button-sell-fg"];

/** D207: a subtle button's label grows stronger under the pointer by a mix with
 * the text colour, which is right for Psi's label on Psi's tint. One a theme
 * set itself, such as white on a solid fill, stays what it is in every state,
 * unless the theme sets those too. The ink Psi writes for the danger label
 * (D215) is made for that tint, so it goes on getting stronger. */
function withOwnLabel(overrides: Record<string, string>): Record<string, string> {
  const own = SUBTLE_LABELS.filter((label) => label in overrides && overrides[label] !== DANGER_LABEL_INK)
    .flatMap((label) => ["hover", "active"].map((state) => [`${label}-${state}`, `var(--psi-${label})`]));
  // D239: and the large digits of a Price in it, which are the page's text on
  // Psi's tint, and could not be read on a strong fill.
  const pips = ["buy", "sell"].filter((side) => `button-${side}-fg` in overrides)
    .map((side) => [`price-${side}-pip-fg`, "currentColor"]);
  return own.length > 0 ? { ...Object.fromEntries([...own, ...pips]), ...overrides } : overrides;
}

/** The rules that pick a preset. Each preset has a switch: `initial` makes
 * `var(--switch, colour)` give the colour, an empty value makes it give
 * nothing, so of the three terms in a token's value one remains. */
export function emitDirectionCSS(): string {
  const switches = (on: DirectionPreset) =>
    DIRECTION_PRESETS.map((preset) => `    ${switchVar(preset)}:${preset === on ? " initial" : " "};`).join("\n");
  const picks = DIRECTION_TOKENS.map((name) =>
    `    ${tokenVar(name)}: ${DIRECTION_PRESETS.map((preset) => `var(${switchVar(preset)}, var(${directionSourceVar(preset, name)}))`).join(" ")};`);
  return [
    "@layer psi.base {",
    `  :where(:root) {\n${switches(DIRECTION_PRESETS[0])}\n  }`,
    ...DIRECTION_PRESETS.map((preset) => `  :where([data-psi-direction="${preset}"]) {\n${switches(preset)}\n  }`),
    `  :where(:root, [data-psi-theme], [data-psi-direction]) {\n${picks.join("\n")}\n  }`,
    "}",
  ].join("\n") + "\n";
}

/** The gradients (D234), made on every element that sets a theme from the ends
 * that theme declares. A theme file built before them declares none, and must
 * not draw the ends of the theme around it under its own text: there they are
 * unset, and the utility shows the flat colour. A themed element inside a promo
 * also gets the page's text colour, which it would inherit from the promo. */
export function emitGradientCSS(): string {
  const rule = (selector: string, lines: readonly string[]) => `  ${selector} {\n${lines.map((l) => `    ${l}`).join("\n")}\n  }\n`;
  return [
    "@layer psi.base {\n",
    rule(":where([data-psi-theme])", GRADIENT_TOKENS.map((name) => `${tokenVar(name)}: initial;`)),
    rule(":where(:root, [data-psi-theme])", GRADIENT_NAMES.map((name) => `--psi-gradient-${name}: ${gradientCSS(name)};`)),
    rule(":where(.psi-gradient-promo) :where([data-psi-theme])", ["color: var(--psi-fg-primary);"]),
    "}\n",
  ].join("");
}

// ── Base CSS (palette) ────────────────────────────────────────────

export function emitBaseCSS(palette: Palette): string {
  const lines: string[] = [];
  lines.push("@layer psi.base, psi.theme, psi.components, psi.utilities;");
  lines.push("");
  lines.push("@layer psi.base {");
  lines.push("  :root {");

  for (const [name, entry] of Object.entries(palette)) {
    lines.push(
      `    ${paletteVar(name)}: oklch(${entry.l} ${entry.c} ${entry.h});`,
    );
  }

  lines.push("  }");
  lines.push("}");

  return lines.join("\n") + "\n";
}

// ── Theme CSS (semantic tokens) ───────────────────────────────────

export function emitThemeCSS(
  themeName: string,
  theme: ThemeDef,
  palette: Palette,
  slots: SlotMap,
  scheme: ColorScheme,
  opts?: { fonts?: BrandFonts; componentOverrides?: Record<string, string> },
): string {
  const lines: string[] = [];

  // Determine selector
  const selector =
    themeName === "light"
      ? `:root, [data-psi-theme="light"]`
      : `[data-psi-theme="${themeName}"]`;

  lines.push("@layer psi.theme {");
  lines.push(`  ${selector} {`);

  // D116 — the one declaration a theme makes that is not a custom property.
  // It fills no element: it tells the browser which scheme to draw its own
  // parts in (date pickers, select lists, scrollbars, a root canvas nobody
  // paints). Inherited, so a sub-tree theme carries it; layered, so any
  // unlayered consumer rule overrides it.
  lines.push(`    color-scheme: ${scheme};`);
  // D215: which of Psi's changed defaults this build knew, for psi-theme check.
  lines.push(`    ${DEFAULTS_MARK}: ${formerDefaults.length};`);

  // Scope this theme's own palette vars inside its selector block so a
  // customer brand's colors ship only with that theme, and two customers
  // that happen to reuse an anchor name can't collide in a shared :root.
  for (const [name, entry] of Object.entries(palette)) {
    lines.push(
      `    ${paletteVar(name)}: oklch(${entry.l} ${entry.c} ${entry.h});`,
    );
  }

  // D194: the six colours a direction preset sets are declared once for each
  // preset, and base.css picks. A definition without them has none to pick.
  const directional = DIRECTION_TOKENS.every((name) => name in theme);
  // D234: light.css is on `:root` whatever theme the page has, and its gradients
  // must not reach a theme on `<html>` that was built without any.
  const apart = themeName === "light" ? Object.keys(theme).filter((name) => GRADIENT_TOKENS.includes(name)) : [];
  for (const [name, def] of Object.entries(theme)) {
    if ((directional && DIRECTIONAL.has(name)) || apart.includes(name)) continue;
    const cssVar = tokenVar(name);
    const value = tokenToLiveCSS(def, slots);
    lines.push(`    ${cssVar}: ${value};`);
  }
  if (directional) lines.push(...directionSources(theme, palette, slots).map((line) => `    ${line}`));

  if (opts?.fonts) {
    for (const [role, stack] of Object.entries(opts.fonts)) {
      lines.push(`    --psi-font-${role}: ${stack};`);
    }
  }

  lines.push("  }");
  if (apart.length > 0) {
    lines.push(`  :root:not([data-psi-theme]), [data-psi-theme="${themeName}"] {`);
    for (const name of apart) lines.push(`    ${tokenVar(name)}: ${tokenToLiveCSS(theme[name]!, slots)};`);
    lines.push("  }");
  }
  lines.push("}");

  const componentOverrides = withOwnLabel({
    ...dangerLabelOverride(theme, palette, slots, opts?.componentOverrides),
    ...clearButtonOverrides(theme, palette, slots, opts?.componentOverrides),
    ...opts?.componentOverrides,
  });
  if (Object.keys(componentOverrides).length > 0) {
    lines.push("@layer psi.components {");
    lines.push(`  [data-psi-theme="${themeName}"] {`);
    for (const [name, value] of Object.entries(componentOverrides)) {
      lines.push(`    --psi-${name}: ${withOlderToken(value, componentOverrides)};`);
    }
    // D194: components.css declares these again on every data-psi-direction
    // element, where the override would be lost; it reads this name first.
    const directional = directionDependents(componentVars);
    for (const [name, value] of Object.entries(componentOverrides)) {
      if (directional.has(`--psi-${name}`)) lines.push(`    ${directionOverrideVar(`--psi-${name}`)}: ${withOlderToken(value, componentOverrides)};`);
    }
    // D139: a page-scoped alias of an overridden token resolves once, at
    // :root. Declared again here, it follows this theme's value wherever the
    // theme is applied, on <html> or on a narrower element.
    // Classified against the semantic vocabulary every theme shares, as
    // components.css is, whatever subset this definition spells out.
    const scopes = classifyComponentTokens(componentVars, Object.keys(lightTheme));
    const dependents = overrideDependents(componentOverrides, componentVars, scopes);
    for (const [name, value] of Object.entries(dependents)) {
      lines.push(`    --psi-${name}: ${value};`);
    }
    lines.push("  }");
    // D174: the block above outranks the density blocks (zero specificity),
    // so on an element that carries both the theme and
    // data-psi-density="compact" it would keep the default row. Every token
    // it declares that density manages is declared again under compact, with
    // compact's value, at the same specificity and after it, whatever order
    // the stylesheets load in. A theme that declares none emits nothing here.
    // A theme's own bar height is left to win (D225).
    const managed = compactVars(componentVars);
    const compact = Object.keys({ ...componentOverrides, ...dependents })
      .filter((name) => `--psi-${name}` in managed && !THEME_WINS.has(name));
    if (compact.length > 0) {
      lines.push(`  [data-psi-theme="${themeName}"]:where([data-psi-density="compact"]) {`);
      for (const name of compact) {
        lines.push(`    --psi-${name}: ${managed[`--psi-${name}`].compact};`);
      }
      lines.push("  }");
    }
    lines.push("}");
  }

  return lines.join("\n") + "\n";
}
