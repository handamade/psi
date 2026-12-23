import type {
  ChannelOp,
  ColorScheme,
  Palette,
  SlotMap,
  ThemeDef,
  TokenDef,
} from "../dsl/types.js";
import type { BrandFonts } from "../themes/customers/index.js";
import { compactVars } from "../components/density.js";
import { componentVars } from "../components/registry.js";
import { lightTheme } from "../themes/light.js";
import { classifyComponentTokens, overrideDependents } from "./component-scope.js";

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
export function tokenToLiveCSS(def: TokenDef, slots: SlotMap): string {
  const hasOps = def.l || def.c || def.h;
  const hasAlpha = def.alpha !== undefined;

  // Determine the source CSS var
  let sourceVar: string;
  if (def.from.type === "slot") {
    const paletteName = slots[def.from.name as keyof SlotMap];
    sourceVar = `var(${paletteVar(paletteName)})`;
  } else {
    sourceVar = `var(${tokenVar(def.from.name)})`;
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

  // Scope this theme's own palette vars inside its selector block so a
  // customer brand's colors ship only with that theme, and two customers
  // that happen to reuse an anchor name can't collide in a shared :root.
  for (const [name, entry] of Object.entries(palette)) {
    lines.push(
      `    ${paletteVar(name)}: oklch(${entry.l} ${entry.c} ${entry.h});`,
    );
  }

  for (const [name, def] of Object.entries(theme)) {
    const cssVar = tokenVar(name);
    const value = tokenToLiveCSS(def, slots);
    lines.push(`    ${cssVar}: ${value};`);
  }

  if (opts?.fonts) {
    for (const [role, stack] of Object.entries(opts.fonts)) {
      lines.push(`    --psi-font-${role}: ${stack};`);
    }
  }

  lines.push("  }");
  lines.push("}");

  if (opts?.componentOverrides && Object.keys(opts.componentOverrides).length > 0) {
    lines.push("@layer psi.components {");
    lines.push(`  [data-psi-theme="${themeName}"] {`);
    for (const [name, value] of Object.entries(opts.componentOverrides)) {
      lines.push(`    --psi-${name}: ${value};`);
    }
    // D139: a page-scoped alias of an overridden token resolves once, at
    // :root. Declared again here, it follows this theme's value wherever the
    // theme is applied, on <html> or on a narrower element.
    // Classified against the semantic vocabulary every theme shares, as
    // components.css is, whatever subset this definition spells out.
    const scopes = classifyComponentTokens(componentVars, Object.keys(lightTheme));
    const dependents = overrideDependents(opts.componentOverrides, componentVars, scopes);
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
    const managed = compactVars(componentVars);
    const compact = Object.keys({ ...opts.componentOverrides, ...dependents })
      .filter((name) => `--psi-${name}` in managed);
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
