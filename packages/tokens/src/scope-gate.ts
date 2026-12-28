import type { ThemeDef } from "./dsl/types.js";
import { durationScale, motionPresets } from "./scales/motion.js";
import { PROPERTY_GROUPS, expandScopes, keyGroup } from "./scopes.js";
import { classifyComponentTokens } from "./emit/component-scope.js";

export interface ScopeViolation {
  component: string;
  key: string;
  group: string;
  token: string;
  scopes: readonly string[];
}

// Upper case too (D185): a palette name is emitted as written, and
// `--psi-palette-brandNight` was cut to `--psi-palette-brand`.
const VAR_RE = /var\((--psi-[\w-]+)/g;
// border-width (D157) is named whole: the rest of --psi-border-* are colours.
// transparent (D189) is no paint, so any colour key may bind it.
// disabled-opacity (D215) is a number and press-give (D229) a length, no colour.
const SCALE_RE = /^--psi-(?:(?:space|size|radius|text|font|duration|ease|motion|z)-|(?:border-width|disabled-opacity|transparent|press-give)$)/;
const camelToKebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

/** Collect the semantic token names (camelCase) a component-token value
 * ultimately binds, following component-token chains across the whole
 * registry (own family and cross-family, e.g. dialog-bg → surface-bg).
 * Unresolvable --psi- refs are returned as raw var names (prefixed "!")
 * for the caller to flag. */
function semanticRefs(
  component: string,
  value: string,
  all: Record<string, Record<string, string>>,
  kebabToName: Map<string, string>,
  seen: Set<string> = new Set(),
): string[] {
  const out: string[] = [];
  for (const m of value.matchAll(VAR_RE)) {
    const varName = m[1];
    const bare = varName.slice("--psi-".length);
    if (SCALE_RE.test(varName)) continue;
    // Component refs resolve through the registry; longest prefix wins.
    const owner = Object.keys(all)
      .filter((c) => bare.startsWith(`${c}-`))
      .sort((a, b) => b.length - a.length)[0];
    if (owner !== undefined) {
      const key = bare.slice(owner.length + 1);
      const guard = `${owner}:${key}`;
      if (seen.has(guard)) continue;
      seen.add(guard);
      const ownerValue = all[owner][key];
      if (ownerValue === undefined) { out.push(`!${varName}`); continue; }
      out.push(...semanticRefs(owner, ownerValue, all, kebabToName, seen));
      continue;
    }
    const name = kebabToName.get(bare);
    out.push(name ?? `!${varName}`);
  }
  return out;
}

function checkOne(
  component: string,
  key: string,
  value: string,
  all: Record<string, Record<string, string>>,
  theme: ThemeDef,
  kebabToName: Map<string, string>,
): ScopeViolation[] {
  const group = keyGroup(key);
  if (!group) return [];
  const groupProps = new Set(PROPERTY_GROUPS[group]);
  const violations: ScopeViolation[] = [];
  for (const name of semanticRefs(component, value, all, kebabToName)) {
    if (name.startsWith("!")) {
      violations.push({ component, key, group, token: name.slice(1), scopes: [] });
      continue;
    }
    const scopes = theme[name]?.scopes;
    if (scopes === undefined) continue; // unscoped tokens are valid everywhere
    const allowed = scopes.includes(group) || expandScopes(scopes).some((p) => groupProps.has(p));
    if (!allowed) violations.push({ component, key, group, token: name, scopes });
  }
  return violations;
}

/** D141: a duration token must be exactly one var() of a duration step or of a
 * preset's duration, both of which reduced motion zeroes (D30). A literal
 * (`200ms`) never reads a duration token, so nothing would zero it. Math is
 * refused too: `calc()` of a step would zero, `max()` with a literal would
 * not, and telling them apart is more than this needs. A fallback is refused,
 * since it is what renders whenever the named token is missing. The `-ease`
 * half is not gated: a curve cannot break reduced motion. */
const DURATION_VALUE = /^var\(--psi-(?:duration-(\d+)|motion-([a-z]+)-duration)\)$/;
const isDurationKey = (key: string) => key.split("-").at(-1) === "duration";

function durationViolation(component: string, key: string, value: string): ScopeViolation[] {
  if (!isDurationKey(key)) return [];
  const m = DURATION_VALUE.exec(value.trim());
  const ok = m !== null && (m[1] !== undefined
    ? (durationScale as readonly number[]).includes(Number(m[1]))
    : Object.hasOwn(motionPresets, m[2]));
  if (ok) return [];
  return [{
    component, key, group: "duration", token: value,
    scopes: ["var(--psi-duration-<step>)", "var(--psi-motion-<preset>-duration)"],
  }];
}

/** D157: a theme sets the shared `border-width` to a px length of 1 or more.
 * `0` removes the only edge a field has (WCAG 1.4.11), which the contrast gate
 * cannot see, and a unitless `0` makes every calc() that reads the token
 * invalid. A component's own border width (`navbar-border-width`) is not held:
 * 0 there removes a line that separates two regions. */
function borderWidthViolation(fullKey: string, value: string): ScopeViolation[] {
  if (fullKey !== "border-width") return [];
  const m = /^(\d*\.?\d+)px$/.exec(value.trim());
  if (m !== null && Number(m[1]) >= 1) return [];
  return [{ component: "border", key: "width", group: "border-width", token: value, scopes: ["a px length of 1 or more"] }];
}

/** D215: a theme sets the shared `disabled-opacity` to a number above 0 and up
 * to 1. At 0 a disabled control is gone while its place and its name stay. A
 * percentage is refused, so a script that reads the token reads one form. */
function disabledOpacityViolation(fullKey: string, value: string): ScopeViolation[] {
  if (fullKey !== "disabled-opacity") return [];
  const v = value.trim();
  if (/^\d*\.?\d+$/.test(v) && Number(v) > 0 && Number(v) <= 1) return [];
  return [{ component: "disabled", key: "opacity", group: "disabled-opacity", token: value, scopes: ["a number above 0 and up to 1"] }];
}

/** D229: a theme sets the shared `press-give` to a px length from 0px to 4px. A
 * script reads it as px. More than 4px takes a control visibly out of its place. */
function pressGiveViolation(fullKey: string, value: string): ScopeViolation[] {
  if (fullKey !== "press-give") return [];
  const m = /^(\d*\.?\d+)px$/.exec(value.trim());
  if (m !== null && Number(m[1]) <= 4) return [];
  return [{ component: "press", key: "give", group: "press-give", token: value, scopes: ["a px length from 0px to 4px"] }];
}

/** D46 primary gate: every component token whose key declares a property
 * group (-bg/-fg/-border) may only bind semantic tokens scoped to it. */
export function checkScopes(
  componentVars: Record<string, Record<string, string>>,
  theme: ThemeDef,
): ScopeViolation[] {
  const kebabToName = new Map(Object.keys(theme).map((n) => [camelToKebab(n), n]));
  const violations: ScopeViolation[] = [];
  for (const [component, vars] of Object.entries(componentVars)) {
    for (const [key, value] of Object.entries(vars)) {
      violations.push(...checkOne(component, key, value, componentVars, theme, kebabToName));
      violations.push(...durationViolation(component, key, value));
    }
  }
  return violations;
}

/** Same gate for brand componentOverrides ("button-accent-bg": "..."):
 * component resolved by longest known prefix; unknown prefixes are skipped
 * (non-color overrides like media-tint carry no component token shape).
 *
 * D139: an override of a page-scoped token (geometry, type, motion) may bind
 * no semantic token at all. A page-scoped token is not declared again under a
 * sub-theme, so the page's resolved colour would reach into every sub-theme
 * inside it, unchecked against that theme's contrast. Such a violation carries
 * the group "page". */
export function checkOverrideScopes(
  overrides: Record<string, string>,
  componentVars: Record<string, Record<string, string>>,
  theme: ThemeDef,
): ScopeViolation[] {
  const kebabToName = new Map(Object.keys(theme).map((n) => [camelToKebab(n), n]));
  const components = Object.keys(componentVars).sort((a, b) => b.length - a.length);
  const scopes = classifyComponentTokens(componentVars, Object.keys(theme));
  const violations: ScopeViolation[] = [];
  for (const [fullKey, value] of Object.entries(overrides)) {
    violations.push(...borderWidthViolation(fullKey, value));
    violations.push(...disabledOpacityViolation(fullKey, value));
    violations.push(...pressGiveViolation(fullKey, value));
    const component = components.find((c) => fullKey.startsWith(`${c}-`));
    // D141: every -duration override, whether or not Psi knows its component.
    if (!component) {
      const [head, ...rest] = fullKey.split("-");
      violations.push(...durationViolation(head, rest.join("-"), value));
      continue;
    }
    const key = fullKey.slice(component.length + 1);
    violations.push(...durationViolation(component, key, value));
    violations.push(...checkOne(component, key, value, componentVars, theme, kebabToName));
    if (scopes.get(`--psi-${fullKey}`) === "page") {
      for (const token of semanticRefs(component, value, componentVars, kebabToName)) {
        // "!" marks a var outside the theme: a scale or layout value, unless it
        // is a palette entry, which a theme declares.
        if (token.startsWith("!") && !token.startsWith("!--psi-palette-")) continue;
        const name = token.startsWith("!") ? token.slice(1) : token;
        violations.push({ component, key, group: "page", token: name, scopes: theme[name]?.scopes ?? [] });
      }
    }
  }
  return violations;
}
