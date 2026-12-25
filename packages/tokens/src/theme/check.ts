// D202: whether a finished theme file is what the installed version would
// write. A theme built with an older Psi lacks the colours a newer Psi added,
// and CSS does not say so: the page takes the light theme's value, or none.
// D215: and it keeps the values a newer Psi changed.
import { emitThemeCSS } from "../emit/css.js";
import { defaultPalette, defaultSlots } from "../palettes/default.js";
import { lightTheme } from "../themes/light.js";
import { darkTheme } from "../themes/dark.js";
import type { ColorScheme } from "../dsl/types.js";
import { DEFAULTS_MARK, formerDefaults } from "./former-defaults.js";

export interface OutdatedValue {
  /** The custom property. */
  name: string;
  /** What the file sets. */
  value: string;
  /** The release that changed it: Psi wrote `value` until then. */
  changedIn: string;
  /** What Psi writes now. */
  now: string;
}

export interface ThemeCheck {
  /** The theme's `data-psi-theme` name, `:root` for one an app puts there, or
   * the selector of a theme that stands behind another one, such as `.dark`. */
  theme: string;
  /** Where these rules apply, such as `@media (prefers-color-scheme: dark)`, when
   * the CSS has this theme more than once: `:root` can be light, and dark there. */
  condition?: string;
  /** The custom properties it lacks, in the order a new build writes them.
   * Empty when it has them all. */
  missing: string[];
  /** The custom properties that have a value Psi itself wrote in an earlier
   * release and has changed since (D215). A theme can have one on purpose:
   * built again, it keeps the value and is not listed for it. A value Psi never
   * wrote is the theme's own and is never listed. */
  outdated: OutdatedValue[];
}

/** What every built theme sets, and a rule that adjusts another one does not. */
const THEME_MARKS = ["--psi-bg-primary", "--psi-fg-primary"];

const DECLARATION = /^(--_?psi-[\w-]+|color-scheme)\s*:([\s\S]*)$/i;

/** `a, b(c, d)` is two selectors: a comma in brackets, or escaped, is no divider. */
function splitSelectors(list: string): string[] {
  const parts = [""];
  let depth = 0;
  for (const [token] of list.matchAll(TOKEN)) {
    if (token === "(" || token === "[") depth += 1;
    if (token === ")" || token === "]") depth -= 1;
    if (token === "," && depth === 0) parts.push("");
    else parts[parts.length - 1] += token;
  }
  return parts.map((part) => part.trim().replace(/\s+/g, " ")).filter((part) => part !== "");
}

const NAMED = /^(?:\[\s*data-psi-theme\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'\]]+))\s*(?:[is]\s*)?\])+$/i;
const PAGE = /^(?::root|:host|html)$/i;
/** The page, or everything, in front of a selector: it changes how strong the
 * rule is and not which theme it is for. */
const PAGE_BEFORE = /^(?::root|:host|html|body|\*)(?![\w(\\-])\s*>?\s*(?=\S)/i;
const WRAPPED = /^:(?:where|is|host)\(([\s\S]*)\)$/i;

/** Whether the bracket that opens at `from` is the one that closes at the end. */
function closesAtEnd(selector: string, from: number): boolean {
  let depth = 0;
  for (const { 0: token, index } of selector.matchAll(TOKEN)) {
    if (index < from) continue;
    if (token === "(") depth += 1;
    if (token === ")") depth -= 1;
    if (depth === 0) return index === selector.length - 1;
  }
  return false;
}

/** The theme names a selector is only another way to write, `:root` for the
 * page, or none. */
function namesOf(selector: string): string[] {
  let rest = selector;
  while (PAGE_BEFORE.test(rest)) rest = rest.replace(PAGE_BEFORE, "");
  const named = NAMED.exec(rest);
  if (named) return [named[1] ?? named[2] ?? named[3]];
  if (PAGE.test(rest)) return [":root"];
  const wrapped = WRAPPED.exec(rest);
  if (wrapped && closesAtEnd(rest, rest.indexOf("("))) return splitSelectors(wrapped[1]).flatMap(namesOf);
  return [];
}

/** The themes a selector list is for. `:root` counts only by itself: beside an
 * attribute, as in light.css, it is where that theme is the default. A selector
 * that says more, such as `.desk [data-psi-theme="dark"]`, stands for itself. */
function themesOf(selectors: readonly string[]): { theme: string; named: boolean }[] {
  const names = new Set(selectors.flatMap(namesOf));
  if (names.size > 1) names.delete(":root");
  return names.size > 0
    ? [...names].map((theme) => ({ theme, named: true }))
    : selectors.map((theme) => ({ theme, named: false }));
}

/** The selectors of a rule inside other rules, written out, as CSS nesting
 * reads them. */
const nested = (preludes: readonly string[]): string[] =>
  preludes.map(splitSelectors).reduce((outer, inner) => outer.flatMap((parent) =>
    inner.map((child) => (child.includes("&") ? child.replaceAll("&", () => parent) : `${parent} ${child}`))));

// An escaped character, a comment, a string on one line, or any one character.
// An escape or a string is taken whole, so that a brace or a quote in it, as in
// Tailwind's `.before\\:content-\\[\\'\\'\\]`, opens nothing.
const TOKEN = /\\[\s\S]|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|[\s\S]/g;

interface DeclaredTheme {
  theme: string;
  /** Whether it says which theme it is, or only stands behind a selector. */
  named: boolean;
  /** The conditions around its rules, such as a media query; "" when none. */
  condition: string;
  /** Each property's value, and how strongly it is set. */
  values: Map<string, { value: string; strength: number }>;
}

/** The Psi custom properties each theme in a stylesheet declares. What stands
 * under a condition is kept apart: it is not there when the condition is false. */
function declaredThemes(css: string): DeclaredTheme[] {
  const themes = new Map<string, DeclaredTheme>();
  const open: string[] = [];
  let text = "";
  const declaration = () => {
    const [, written, rawValue] = DECLARATION.exec(text.trim()) ?? [];
    text = "";
    if (!written) return;
    const rules = open.filter((prelude) => !prelude.startsWith("@"));
    if (rules.length === 0) return;
    const name = written.startsWith("--") ? written : written.toLowerCase();
    const value = rawValue.replace(/!\s*important\s*$/i, "").trim();
    // An app's own rule outside a layer beats the theme's, which is in one. How
    // specific a selector is does not count here: among equals the last one wins.
    const layered = open.some((prelude) => /^@layer\b/i.test(prelude));
    const strength = value !== rawValue.trim() ? 2 : layered ? 0 : 1;
    const condition = open.filter((prelude) => prelude.startsWith("@") && !/^@layer\b/i.test(prelude)).join(" ");
    for (const { theme, named } of themesOf(nested(rules))) {
      const key = `${theme}\n${condition}`;
      if (!themes.has(key)) themes.set(key, { theme, named, condition, values: new Map() });
      const { values } = themes.get(key)!;
      if (strength >= (values.get(name)?.strength ?? 0)) values.set(name, { value, strength });
    }
  };
  for (const [token] of css.matchAll(TOKEN)) {
    if (token.startsWith("/*")) continue;
    if (token === "{") {
      open.push(text.trim());
      text = "";
    } else if (token === ";") {
      declaration();
    } else if (token === "}") {
      declaration();
      open.pop();
    } else {
      text += token;
    }
  }
  if (open.length > 0) throw new Error(`the CSS ends inside a block that is never closed: ${open[0].slice(0, 80)} {`);
  return [...themes.values()];
}

const base = {
  light: () => emitThemeCSS("light", lightTheme, defaultPalette, defaultSlots, "light"),
  dark: () => emitThemeCSS("dark", darkTheme, defaultPalette, defaultSlots, "dark"),
};
const written: Partial<Record<ColorScheme, Map<string, string>>> = {};
/** What this version writes for a theme with nothing optional in it: no fonts
 * and no component overrides. The palette's names are each theme's own. */
function currentValues(scheme: ColorScheme): Map<string, string> {
  return written[scheme] ??= new Map([...declaredThemes(base[scheme]())[0].values]
    .filter(([name]) => name !== "color-scheme" && name !== DEFAULTS_MARK && !name.startsWith("--psi-palette-"))
    .map(([name, { value }]) => [name, value]));
}

const PALETTE_VAR = /var\(\s*(--psi-palette-[\w-]+)\s*\)/;
/** One form for the same value, whatever the palette is called and whichever
 * minifier wrote it. */
const sameForm = (value: string) => value
  .replace(new RegExp(PALETTE_VAR, "g"), "var(--psi-palette-*)")
  .toLowerCase()
  .replace(/\s+/g, " ")
  .replace(/ ?([(),/*]) ?/g, "$1")
  .replace(/(^|[^\d.])0+(?=\.\d)/g, "$1");

/** The base theme it was built on, from what it tells the browser. Themes say
 * so since 0.30.0 (D116). */
function schemeOf({ values }: DeclaredTheme): ColorScheme | undefined {
  const words = values.get("color-scheme")?.value.toLowerCase().split(/\s+/) ?? [];
  const schemes = (["light", "dark"] as const).filter((scheme) => words.includes(scheme));
  return schemes.length === 1 ? schemes[0] : undefined;
}

function outdatedValues(theme: DeclaredTheme): OutdatedValue[] {
  const scheme = schemeOf(theme);
  const schemes = scheme ? [scheme] : (["light", "dark"] as const);
  const known = Number(theme.values.get(DEFAULTS_MARK)?.value ?? 0);
  const news = formerDefaults.slice(Number.isFinite(known) ? known : 0);
  return [...theme.values].flatMap(([name, { value }]) => {
    const form = sameForm(value);
    // Without a scheme, what either base writes today could be this theme's.
    if (schemes.some((s) => sameForm(currentValues(s).get(name) ?? "") === form)) return [];
    // The newest first: a value can have been Psi's more than once.
    for (const { release, ...former } of [...news].reverse()) {
      const was = schemes.find((s) => former[s][name] !== undefined && sameForm(former[s][name]) === form);
      if (!was) continue;
      const own = PALETTE_VAR.exec(value)?.[1];
      const current = currentValues(was).get(name) ?? "";
      return [{ name, value, changedIn: release, now: own ? current.replace(PALETTE_VAR, `var(${own})`) : current }];
    }
    return [];
  });
}

/** Compare finished theme CSS with the installed version of Psi (D202): one
 * result for each theme in it, and none when it holds no theme. `missing` is
 * what a newer Psi added. `outdated` is what still has a value Psi wrote in an
 * earlier release and has changed since (D215); a build says which changes it
 * knew, so a value a definition keeps on purpose is not in it once the theme is
 * built again. A colour the build works out for each theme, such as a chart
 * series or a label on a tint, has no such list: build your themes again with
 * each upgrade whatever it says. `fonts` and `componentOverrides` are optional
 * and never missing. Changed in 0.49.0: a theme is found behind any selector,
 * such as `.dark` or `:where([data-psi-theme="x"])`, and `outdated` is new; a rule
 * that sets only a few colours of `light`, `dark` or `:root` is no longer taken
 * for a theme. It throws when the CSS ends inside a block, since a theme after
 * that point would go unseen. */
export function checkThemeCss(css: string): ThemeCheck[] {
  return inspectThemeCss(css).map((found) => {
    const result: ThemeCheck & { named?: boolean } = { ...found };
    delete result.named;
    return result;
  });
}

/** Where a rule with a few colours adjusts what a file of Psi's own sets. Under
 * any other name it is all there is of that theme, as far as one file says. */
const PSI_OWN = ["light", "dark", ":root"];

/** `checkThemeCss`, and whether `theme` is a name or a selector: `body` is
 * either. For the command's advice. */
export function inspectThemeCss(css: string): (ThemeCheck & { named: boolean })[] {
  const required = [...currentValues("light").keys()];
  // 0.3.0, the first release, wrote 35 of today's 75 for a whole theme.
  const isWhole = ({ values }: DeclaredTheme) => required.filter((name) => values.has(name)).length >= required.length / 3;
  const themes = declaredThemes(css).filter((t) => THEME_MARKS.every((mark) => t.values.has(mark))
    && ((t.named && !PSI_OWN.includes(t.theme)) || isWhole(t)));
  const always = new Set(themes.filter((t) => t.condition === "").map((t) => t.theme));
  const found = themes
    // Beside the theme itself, a conditional block only sets some of it again,
    // as a minifier does for newer browsers. One for a dark page is a theme.
    .filter((t) => t.condition === "" || !always.has(t.theme) || (/prefers-color-scheme/i.test(t.condition) && isWhole(t)));
  return found.map((t) => ({
    theme: t.theme,
    named: t.named && t.theme !== ":root",
    ...(t.condition !== "" && found.some((other) => other !== t && other.theme === t.theme) ? { condition: t.condition } : {}),
    missing: required.filter((name) => !t.values.has(name)),
    outdated: outdatedValues(t),
  }));
}
