// D175 — the contrast gate for component text. contrast-matrix.ts holds
// semantic colours against each other; this holds what a component's text
// token actually resolves to, a theme's componentOverrides included, against
// the surface that text sits on.
import { rgb, formatHex, wcagContrast } from "culori";
import type { ResolvedTheme } from "./dsl/resolver.js";
import { belowLimit, compositeHex, type ContrastResult } from "./contrast-matrix.js";
import { SPLIT_TOKENS } from "./emit/split-tokens.js";
import { transparentPaint } from "./scales/paint.js";

type ComponentVars = Record<string, Record<string, string>>;

/** One text token and one surface it is drawn on, both without `--psi-`. */
export interface ComponentTextPair {
  token: string;
  surface: string;
  /** @default 4.5 */
  minRatio?: number;
}

const MIN_RATIO = 4.5;

/** Where a text token sits when its name does not say so: text over more than
 * one fill, or over a fill with another name. Everything else is found by
 * `componentTextPairs`. */
const SURFACES: Record<string, readonly string[]> = {
  "banner-fg": ["banner-bg-neutral", "banner-bg-success", "banner-bg-warning", "banner-bg-danger"],
  "banner-icon-fg-neutral": ["banner-bg-neutral"],
  "banner-icon-fg-success": ["banner-bg-success"],
  "banner-icon-fg-warning": ["banner-bg-warning"],
  "banner-icon-fg-danger": ["banner-bg-danger"],
  "inline-alert-fg": ["inline-alert-bg-neutral", "inline-alert-bg-success", "inline-alert-bg-warning", "inline-alert-bg-danger"],
  "inline-alert-icon-fg-neutral": ["inline-alert-bg-neutral"],
  "inline-alert-icon-fg-success": ["inline-alert-bg-success"],
  "inline-alert-icon-fg-warning": ["inline-alert-bg-warning"],
  "inline-alert-icon-fg-danger": ["inline-alert-bg-danger"],
  "button-ghost-fg": ["bg-primary", "bg-secondary", "button-ghost-bg-hover"],
  // D203. The mark is a dot under a day's number, and paints on a chosen day in
  // that day's own ink.
  "calendar-day-fg": ["bg-primary", "bg-secondary", "calendar-day-bg-hover", "calendar-day-bg-range"],
  "calendar-mark-fg": ["bg-primary", "bg-secondary", "calendar-day-bg-hover", "calendar-day-bg-range"],
  "checkbox-check-fg": ["checkbox-box-bg-checked"],
  // D206: hovered and pressed. The selected tint is strongest pressed.
  "chip-fg-hover": ["chip-bg-hover", "chip-bg-active"],
  "chip-selected-fg": ["chip-selected-bg-active"],
  "radio-group-dot-fg": ["radio-group-circle-bg-checked"],
  "switch-thumb-fg-checked": ["switch-track-bg-checked"],
  "combobox-chevron-fg": ["combobox-bg"],
  "combobox-option-fg": ["combobox-popup-bg", "combobox-option-bg-highlight"],
  "combobox-option-check-fg": ["combobox-popup-bg", "combobox-option-bg-highlight"],
  "combobox-option-description-fg": ["combobox-popup-bg", "combobox-option-bg-highlight"],
  "combobox-group-fg": ["combobox-popup-bg"],
  "combobox-status-fg": ["combobox-popup-bg"],
  "select-chevron-fg": ["select-bg"],
  "select-status-fg": ["select-bg"],
  "menu-item-fg": ["menu-bg", "menu-item-bg-hover"],
  "menu-item-fg-danger": ["menu-bg", "menu-item-bg-hover", "menu-item-bg-active"],
  "menu-text-fg": ["menu-bg"],
  "navbar-link-fg": ["navbar-bg"],
  "navbar-link-fg-hover": ["navbar-bg"],
  "nav-tree-item-fg": ["bg-primary", "bg-secondary", "nav-tree-item-bg-hover"],
  // Held by OPT_IN_PAIRS, once a theme sets it.
  "nav-tree-item-fg-parent": [],
  // D239: the same. The default is the page's text on a market tint, which
  // src/direction.ts holds, or the label's colour in a theme that sets the label.
  "price-buy-pip-fg": [],
  "price-sell-pip-fg": [],
  "table-fg": ["table-bg", "table-row-bg-hover", "table-row-bg-selected", "table-group-bg"],
  "table-header-fg": ["table-bg", "table-group-bg"],
  // D200: a chevron. Over its own hover, and on every row at rest.
  "table-expand-fg": ["table-bg", "table-row-bg-hover", "table-row-bg-selected", "table-group-bg", "table-expand-bg-hover"],
  // D194: over a tint as well, src/direction.ts holds the semantic inks.
  ...Object.fromEntries(["up", "down", "buy", "sell"].map((tone) =>
    [`table-${tone}-fg`, ["table-bg", "table-row-bg-hover", "table-row-bg-selected", "table-group-bg"]])),
  "tabs-fg": ["bg-primary", "bg-secondary", "tabs-bg-hover"],
  "toast-icon-fg-neutral": ["toast-bg"],
  "toast-icon-fg-success": ["toast-bg"],
  "toast-icon-fg-warning": ["toast-bg"],
  "toast-icon-fg-danger": ["toast-bg"],
};

/** Marks, not text, though they paint in `currentColor` and so carry an `fg`
 * key: WCAG 1.4.11 asks 3:1 of them (D191, D200). */
const GRAPHICS: ReadonlySet<string> = new Set(["calendar-mark-fg", "switch-thumb-fg-checked", "table-expand-fg"]);

/** D239: the page's status colours. A theme with a frame was not held to them. */
export const FRAME_STATUS_INKS: readonly string[] = ["fg-success", "fg-warning", "fg-danger"];

/** D185: what is drawn on the two surfaces of an AppShell's frameTheme. Held
 * only when a theme moves that surface: the defaults are bg-secondary and
 * bg-primary, already gated, and a theme that recolours its bar for a shell
 * with no frame must not fail on a surface it never paints. The page in main
 * has no text token of its own, so its semantic colours are named; the shared
 * focus ring needs 3:1. */
const FRAME_PAIRS: readonly ComponentTextPair[] = [
  ...["app-shell-sidebar-fg", "nav-tree-item-fg", "nav-tree-item-fg-parent", "nav-tree-group-fg", "navbar-fg", "navbar-link-fg", "navbar-link-fg-hover"]
    .map((token) => ({ token, surface: "app-shell-frame-bg" })),
  { token: "border-focus", surface: "app-shell-frame-bg", minRatio: 3 },
  { token: "fg-primary", surface: "app-shell-frame-main-bg" },
  { token: "fg-secondary", surface: "app-shell-frame-main-bg" },
  { token: "fg-accent", surface: "app-shell-frame-main-bg" },
  ...FRAME_STATUS_INKS.map((token) => ({ token, surface: "app-shell-frame-main-bg" })),
  { token: "border-focus", surface: "app-shell-frame-main-bg", minRatio: 3 },
];

/** D189: held only when a theme sets the token named by `when`. Each one
 * defaults to an alias of a value that was never held on these surfaces, and a
 * theme that worked before must still build: white text on a solid current
 * surface is right on the page's own entry, and a brand-derived dark theme's
 * accent text is 4.37 on the hover surface. A theme that moves
 * app-shell-frame-bg is the exception: FRAME_PAIRS holds the parent there, set
 * or not, so light text for a solid current surface needs its own
 * nav-tree-item-fg-parent. */
const OPT_IN_PAIRS: readonly (ComponentTextPair & { when: string })[] = [
  ...["bg-primary", "bg-secondary", "nav-tree-item-bg-hover"]
    .map((surface) => ({ token: "nav-tree-item-fg-parent", surface, when: "nav-tree-item-fg-parent" })),
  { token: "nav-tree-item-fg-current", surface: "nav-tree-item-bg-current-hover", when: "nav-tree-item-bg-current-hover" },
  ...["buy", "sell"].map((side) => ({ token: `price-${side}-pip-fg`, surface: `button-${side}-bg`, when: `price-${side}-pip-fg` })),
];

/** The page and the raised surface: where text with no surface of its own sits. */
const PAGE: readonly string[] = ["bg-primary", "bg-secondary"];

/** No paint: the keyword, or its token (D189). */
const TRANSPARENT = new Set(["transparent", "var(--psi-transparent)"]);

const isText = (key: string) => /(^|-)fg(-|$)/.test(key) || /(^|-)placeholder$/.test(key);
/** WCAG 1.4.3 asks nothing of an inactive control's text. */
const isDisabled = (key: string) => /-disabled$/.test(key);

/** Every component text token with each surface it is held against: the ones
 * SURFACES names, else its sibling background (`tag-danger-fg` on
 * `tag-danger-bg`, a placeholder on its control's `bg`), else the page and the
 * raised surface. Disabled text and `currentColor` are left out. */
export function componentTextPairs(vars: ComponentVars): ComponentTextPair[] {
  const pairs: ComponentTextPair[] = [];
  for (const [component, tokens] of Object.entries(vars)) {
    for (const [key, value] of Object.entries(tokens)) {
      if (!isText(key) || isDisabled(key) || value === "currentColor") continue;
      const token = `${component}-${key}`;
      const sibling = key.replace(/(^|-)(?:fg|placeholder)(?=-|$)/, "$1bg");
      const paints = tokens[sibling] !== undefined && !TRANSPARENT.has(tokens[sibling]);
      const surfaces = SURFACES[token] ?? (paints ? [`${component}-${sibling}`] : PAGE);
      for (const surface of surfaces) pairs.push({ token, surface, ...(GRAPHICS.has(token) && { minRatio: 3 }) });
    }
  }
  return pairs;
}

interface Colour {
  hex: string;
  alpha: number;
}

const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
const ALIAS = /^var\(--psi-([a-z0-9-]+)\)$/;

/** Where a component token's colour comes from: the last token its aliases
 * lead to, a semantic one by its own name (`fgAccent`), and the first on the way
 * that the theme's componentOverrides set (D219). */
export interface ColourSource {
  token: string;
  semantic: boolean;
  own?: string;
}

interface ComponentColours {
  own: Readonly<Record<string, string>>;
  unchecked: ReadonlySet<string>;
  colourOf: (name: string) => Colour | undefined;
  sourceOf: (name: string) => ColourSource;
}

/** What each component token's value is in a theme, its overrides applied. */
export function componentColours(
  resolved: ResolvedTheme,
  vars: ComponentVars,
  overrides: Record<string, string> = {},
): ComponentColours {
  const semantic = new Map<string, Colour>(
    Object.entries(resolved).map(([name, t]) => [kebab(name), { hex: t.hex, alpha: t.oklch.alpha ?? 1 }]),
  );
  const values = new Map<string, string>();
  values.set("transparent", transparentPaint);
  for (const [component, tokens] of Object.entries(vars)) {
    for (const [key, value] of Object.entries(tokens)) values.set(`${component}-${key}`, value);
  }
  // D219: `initial` on a token that split off another is that other, as unset.
  const own = Object.fromEntries(Object.entries(overrides)
    .filter(([name, value]) => !(value.trim() === "initial" && `--psi-${name}` in SPLIT_TOKENS)));
  for (const [name, value] of Object.entries(own)) values.set(name, value.trim());

  const unchecked = new Set<string>();
  const colourOf = (name: string, seen: ReadonlySet<string> = new Set()): Colour | undefined => {
    const value = values.get(name);
    if (value === undefined) return semantic.get(name);
    const alias = ALIAS.exec(value)?.[1];
    if (alias !== undefined && !seen.has(alias) && (values.has(alias) || semantic.has(alias))) {
      return colourOf(alias, new Set([...seen, name]));
    }
    const literal = alias === undefined ? rgb(value) : undefined;
    const hex = literal && formatHex({ mode: "rgb", r: literal.r, g: literal.g, b: literal.b });
    if (hex) return { hex, alpha: literal!.alpha ?? 1 };
    if (name in own) unchecked.add(`--psi-${name}`);
    return undefined;
  };
  const sourceOf = (name: string): ColourSource => {
    const seen = new Set<string>();
    let at = name;
    let set: string | undefined;
    for (;;) {
      seen.add(at);
      if (at in own) set ??= at;
      const value = values.get(at);
      if (value === undefined) break;
      const alias = ALIAS.exec(value)?.[1];
      if (alias === undefined || seen.has(alias)) return { token: at, semantic: false, own: set };
      at = alias;
    }
    const camel = Object.keys(resolved).find((key) => kebab(key) === at);
    return { token: camel ?? at, semantic: camel !== undefined, own: set };
  };
  return { own, unchecked, colourOf, sourceOf };
}

/** Hold every component text token to 4.5:1 on its surfaces (a mark to 3:1), with a theme's
 * componentOverrides applied. `unchecked` names each override whose value has
 * no colour to compute here (`color-mix()`, a `var()` outside the theme); Psi's
 * own such values are mixes of two gated colours and are not named. */
export function checkComponentText(
  resolved: ResolvedTheme,
  vars: ComponentVars,
  overrides: Record<string, string> = {},
): { failures: ContrastResult[]; unchecked: string[] } {
  const { own, unchecked, colourOf } = componentColours(resolved, vars, overrides);

  const page = resolved.bgPrimary;
  if (!page) throw new Error("Theme must include bgPrimary for contrast checking");
  const over = (c: Colour, base: string) => (c.alpha < 1 ? compositeHex(c.hex, c.alpha, base) : c.hex);

  const failures: ContrastResult[] = [];
  const pairs = [
    ...componentTextPairs(vars),
    ...FRAME_PAIRS.filter((p) => p.surface in own),
    ...OPT_IN_PAIRS.filter((p) => p.when in own),
  ];
  for (const { token, surface, minRatio = MIN_RATIO } of pairs) {
    const text = colourOf(token);
    const ground = colourOf(surface);
    if (!text || !ground) continue;
    const drawnGround = over(ground, page.hex);
    const ratio = wcagContrast(over(text, drawnGround), drawnGround);
    if (ratio >= minRatio) continue;
    failures.push({
      fg: `--psi-${token}`,
      bg: `--psi-${surface}`,
      minRatio,
      ratio: belowLimit(ratio, minRatio, 2),
      pass: false,
    });
  }
  return { failures, unchecked: [...unchecked] };
}
