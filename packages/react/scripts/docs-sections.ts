/** Theming-section builder for emit-docs (HAN-41): only claim what the
 * component's token family actually offers. `varsCss` is the content of
 * `tokens/dist/components/<name>.vars.css`, or null when no family exists.
 * `families` are the component token families its stylesheets bind when it
 * has none of its own — a member of the Table family binds `--psi-table-*`
 * (D128), and saying it binds "scale tokens only" was false. A family has
 * derived hover states only when a `-hover` token's value is a shade of another
 * token, `oklch(from …)`: Table's hover is a neutral fill of its own, whatever
 * the row's colour is (D181). `own` is the family's tokens under this member's
 * own name, such as `--psi-app-shell-banner-gap` (D185), named here while they
 * are few (D208). A `-hover-shadow` (D161) is a lift, not a state. */
export function themingSection(
  tokenName: string,
  varsCss: string | null,
  states: { hover: string; active: string },
  families: string[] = [],
  own: string[] = [],
): string {
  if (varsCss === null) {
    if (families.length > 0) {
      const list = families.map((f) => `\`--psi-${f}-*\``);
      const named = list.length === 1 ? list[0] : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
      const names = own.length > 4 ? [tokenName] : own;
      const tokens = names.map((n) => `\`${n}\``).join(", ").replace(/, (?=[^,]*$)/, " and ");
      if (own.length > 0) return `Its own ${own.length > 1 ? "tokens" : "token"}, ${tokens}, ${own.length > 1 ? "belong" : "belongs"} to its family. Its styling binds the ${named} tokens; override those at any scope.`;
      return `This component has no \`${tokenName}\` tokens of its own. Its styling binds the ${named} tokens; override those at any scope.`;
    }
    return `This component has no \`${tokenName}\` tokens — its styling binds scale tokens only, so there is nothing component-scoped to override. Theme changes reach it through the semantic tokens of its children and surroundings.`;
  }
  if (!/-hover\s*:\s*oklch\(\s*from\b/.test(varsCss)) {
    return `Override \`${tokenName}\` custom properties at any scope.`;
  }
  return `Override \`${tokenName}\` custom properties at any scope; interactive states derive automatically (${states.hover} hover, ${states.active} active).`;
}

/** The component token families a stylesheet binds (D128): every
 * `var(--psi-…)` name it reads, looked up among the names each family's
 * generated `.vars.css` declares. Exact names, not prefixes, so a semantic
 * or scale token that happens to share a family's prefix does not count.
 * `familyVars` maps a family name to its `.vars.css` text. Sorted by name. */
export function boundFamilies(css: string, familyVars: Record<string, string>): string[] {
  const used = new Set([...css.matchAll(/var\(\s*(--psi-[a-z0-9-]+)/g)].map((m) => m[1]));
  const found: string[] = [];
  for (const [family, vars] of Object.entries(familyVars)) {
    const declared = [...vars.matchAll(/(--psi-[a-z0-9-]+)\s*:/g)].map((m) => m[1]);
    if (declared.some((name) => used.has(name))) found.push(family);
  }
  return found.sort();
}

interface VariantEntry { variant: string; intent: string; typicalUse: string }

/** The guidance entries for the variants a component takes (D145). The list in
 * guidance.json is every variant Psi has, so on its own it told Card about nine
 * it rejects. A component that shows a status, one whose `variant` includes
 * `success` or that takes `status`, gets the status meanings: `danger` on a
 * Banner is a failure, not a destructive action (D173). */
export function variantGuidance(
  props: Array<{ name: string; type: string }>,
  guidance: { variants: VariantEntry[]; statusVariants: VariantEntry[] },
): VariantEntry[] {
  const values = (name: string) =>
    new Set((props.find((p) => p.name === name)?.type ?? "").split(" | ").map((v) => v.trim().replace(/^"(.*)"$/, "$1")));
  const variant = values("variant");
  const status = values("status");
  if (status.has("success")) return guidance.statusVariants.filter((v) => status.has(v.variant));
  if (variant.has("success")) return guidance.statusVariants.filter((v) => variant.has(v.variant));
  return guidance.variants.filter((v) => variant.has(v.variant));
}
