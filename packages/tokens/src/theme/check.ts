// D202: whether a finished theme file has every colour the installed version
// needs. A theme built with an older Psi lacks the ones a newer Psi added, and
// CSS does not say so: the page takes the light theme's value, or none.
import { emitThemeCSS } from "../emit/css.js";
import { defaultPalette, defaultSlots } from "../palettes/default.js";
import { lightTheme } from "../themes/light.js";

export interface ThemeCheck {
  /** The theme's `data-psi-theme` name, or `:root` for one an app puts there. */
  theme: string;
  /** The custom properties it lacks, in the order a new build writes them.
   * Empty when the theme is up to date. */
  missing: string[];
}

/** What every built theme sets, and a rule that adjusts another one does not. */
const THEME_MARKS = ["--psi-bg-primary", "--psi-fg-primary"];

const DECLARATION = /^(--_?psi-[\w-]+)\s*:/;
const THEME_PART = /^(?::root|html)?\[\s*data-psi-theme\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'\]]+))\s*\]$/i;

/** The themes a selector list is for. `:root` counts only by itself: beside an
 * attribute, as in light.css, it is where that theme is the default. A selector
 * that says more, such as `.desk [data-psi-theme="dark"]`, is not a theme's. */
function themesOf(selectors: string): string[] {
  const parts = selectors.split(",").map((part) => part.trim());
  const named = parts.flatMap((part) => {
    const match = THEME_PART.exec(part);
    return match ? [match[1] ?? match[2] ?? match[3]] : [];
  });
  if (named.length > 0) return named;
  return parts.some((part) => part === ":root" || part === "html") ? [":root"] : [];
}

/** The Psi custom properties each theme in a stylesheet declares. */
function declaredByTheme(css: string): Map<string, Set<string>> {
  const themes = new Map<string, Set<string>>();
  const open: string[] = [];
  let text = "";
  const declaration = () => {
    const name = DECLARATION.exec(text.trim())?.[1];
    text = "";
    if (!name) return;
    // At-rules (a layer, a media query) may stand around the rule, not a rule.
    const rules = open.filter((prelude) => !prelude.startsWith("@"));
    if (rules.length !== 1) return;
    for (const theme of themesOf(rules[0])) {
      if (!themes.has(theme)) themes.set(theme, new Set());
      themes.get(theme)!.add(name);
    }
  };
  // Comments, strings whole, so that a brace in one is not a block; else one character.
  for (const [token] of css.matchAll(/\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|[\s\S]/g)) {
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
  return themes;
}

let required: string[] | undefined;
/** What this version writes for a theme with nothing optional in it: no fonts
 * and no component overrides. The palette's names are each theme's own. */
function requiredNames(): string[] {
  required ??= [...declaredByTheme(emitThemeCSS("light", lightTheme, defaultPalette, defaultSlots, "light")).get("light")!]
    .filter((name) => !name.startsWith("--psi-palette-"));
  return required;
}

/** Compare finished theme CSS with the installed version of Psi (D202): one
 * result for each theme in it, and none when it holds no theme. It sees a colour
 * that is not there, never one that has an older value, so build your themes
 * again with each upgrade whatever it says. `fonts` and `componentOverrides` are
 * optional and never missing. */
export function checkThemeCss(css: string): ThemeCheck[] {
  return [...declaredByTheme(css)]
    .filter(([, names]) => THEME_MARKS.every((mark) => names.has(mark)))
    .map(([theme, names]) => ({ theme, missing: requiredNames().filter((name) => !names.has(name)) }));
}
