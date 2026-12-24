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

// An escaped character, a comment, a string on one line, or any one character.
// An escape or a string is taken whole, so that a brace or a quote in it, as in
// Tailwind's `.before\\:content-\\[\\'\\'\\]`, opens nothing.
const TOKEN = /\\[\s\S]|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|[\s\S]/g;

interface DeclaredTheme {
  theme: string;
  /** The conditions around its rules, such as a media query; "" when none. */
  condition: string;
  names: Set<string>;
}

/** The Psi custom properties each theme in a stylesheet declares. What stands
 * under a condition is kept apart: it is not there when the condition is false. */
function declaredThemes(css: string): DeclaredTheme[] {
  const themes = new Map<string, DeclaredTheme>();
  const open: string[] = [];
  let text = "";
  const declaration = () => {
    const name = DECLARATION.exec(text.trim())?.[1];
    text = "";
    if (!name) return;
    const rules = open.filter((prelude) => !prelude.startsWith("@"));
    if (rules.length !== 1) return;
    const condition = open.filter((prelude) => prelude.startsWith("@") && !/^@layer\b/i.test(prelude)).join(" ");
    for (const theme of themesOf(rules[0])) {
      const key = `${theme}\n${condition}`;
      if (!themes.has(key)) themes.set(key, { theme, condition, names: new Set() });
      themes.get(key)!.names.add(name);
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

let required: string[] | undefined;
/** What this version writes for a theme with nothing optional in it: no fonts
 * and no component overrides. The palette's names are each theme's own. */
function requiredNames(): string[] {
  required ??= [...declaredThemes(emitThemeCSS("light", lightTheme, defaultPalette, defaultSlots, "light"))[0].names]
    .filter((name) => !name.startsWith("--psi-palette-"));
  return required;
}

/** Compare finished theme CSS with the installed version of Psi (D202): one
 * result for each theme in it, and none when it holds no theme. It sees a colour
 * that is not there, never one that has an older value, so build your themes
 * again with each upgrade whatever it says. `fonts` and `componentOverrides` are
 * optional and never missing. It throws when the CSS ends inside a block, since
 * a theme after that point would go unseen. */
export function checkThemeCss(css: string): ThemeCheck[] {
  const themes = declaredThemes(css).filter(({ names }) => THEME_MARKS.every((mark) => names.has(mark)));
  const always = new Set(themes.filter((t) => t.condition === "").map((t) => t.theme));
  return themes
    // Beside the theme itself, a conditional block only sets some of it again.
    .filter((t) => t.condition === "" || !always.has(t.theme))
    .map(({ theme, names }) => ({ theme, missing: requiredNames().filter((name) => !names.has(name)) }));
}
