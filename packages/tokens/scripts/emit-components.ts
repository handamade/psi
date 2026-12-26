import { classifyComponentTokens, directionDependents, directionOverrideVar, type ComponentTokenScope } from "../src/emit/component-scope.js";
import { withFallbacks } from "../src/emit/fallbacks.js";
import { SPLIT_TOKENS, withOlderToken } from "../src/emit/split-tokens.js";
import { componentVars } from "../src/components/registry.js";
import { compactVars, THEME_WINS } from "../src/components/density.js";
import { lightTheme } from "../src/themes/light.js";

let registryScopes: Map<string, ComponentTokenScope> | undefined;
/** The shipped registry's classification, against the semantic vocabulary
 * every theme shares. */
export function defaultComponentScopes(): Map<string, ComponentTokenScope> {
  return (registryScopes ??= classifyComponentTokens(componentVars, Object.keys(lightTheme)));
}

let registryDirectional: Set<string> | undefined;
const directional = (name: string) => (registryDirectional ??= directionDependents(componentVars)).has(name);

/** One component's tokens, split by scope (D139). Page-scoped tokens are
 * declared at `:root` alone, so a sub-theme inherits the page's value;
 * theme-scoped tokens are declared again on every `data-psi-theme` element, so
 * their colours re-resolve there. The few that follow a market's direction are
 * declared again on every `data-psi-direction` element too (D194). */
export function emitComponentVarsCSS(
  component: string,
  vars: Record<string, string>,
  scopes: Map<string, ComponentTokenScope> = defaultComponentScopes(),
): string {
  const page: string[] = [];
  const theme: string[] = [];
  const direction: string[] = [];
  for (const [k, defined] of Object.entries(vars)) {
    const name = `--psi-${component}-${k}`;
    // D219: the part reads the older token where this one has no value.
    const v = name in SPLIT_TOKENS ? "initial" : withOlderToken(withFallbacks(defined));
    const scope = scopes.get(name);
    if (scope === undefined) throw new Error(`${name} has no scope; classify the whole registry first`);
    (scope === "page" ? page : theme).push(`    ${name}: ${v};`);
    if (directional(name)) {
      // A theme's own value, when it set one, and never an outer theme's.
      theme.push(`    ${directionOverrideVar(name)}: initial;`);
      direction.push(`    ${name}: var(${directionOverrideVar(name)}, ${v});`);
    }
  }
  // :where() = zero specificity: brand overrides (D34), emitted at
  // [data-psi-theme="<name>"] in this same layer, win regardless of import order.
  const blocks: string[] = [];
  if (page.length > 0) blocks.push(`  :where(:root) {\n${page.join("\n")}\n  }`);
  if (theme.length > 0) blocks.push(`  :where(:root, [data-psi-theme]) {\n${theme.join("\n")}\n  }`);
  if (direction.length > 0) blocks.push(`  :where([data-psi-direction]) {\n${direction.join("\n")}\n  }`);
  return `@layer psi.components {\n${blocks.join("\n")}\n}\n`;
}

/** D174: compact values under the attribute, then the default values again so
 * `data-psi-density="default"` inside a compact subtree restores them. Both
 * blocks are zero-specificity and come after every :root block, so they win
 * on the element that carries the attribute. A theme's component overrides
 * outrank them; emitThemeCSS declares the ones density manages again under
 * `[data-psi-theme="x"]:where([data-psi-density="compact"])`.
 *
 * D225: a token whose own value holds in compact goes back to the default only
 * inside a compact subtree. Elsewhere `data-psi-density="default"` on an inner
 * element would undo a bar's height that a theme or an app set above it. */
export function emitDensityCSS(): string {
  const entries = Object.entries(compactVars(componentVars));
  const own = entries.filter(([name]) => THEME_WINS.has(name.replace("--psi-", "")));
  const block = (selector: string, pick: "compact" | "default", of: typeof entries) =>
    `  :where(${selector}) {\n${of.map(([name, v]) => `    ${name}: ${v[pick]};`).join("\n")}\n  }`;
  return `@layer psi.components {\n${[
    block('[data-psi-density="compact"]', "compact", entries),
    block('[data-psi-density="default"]', "default", entries.filter((entry) => !own.includes(entry))),
    block('[data-psi-density="compact"] [data-psi-density="default"]', "default", own),
  ].join("\n")}\n}\n`;
}
