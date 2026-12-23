import postcss, { type Declaration } from "postcss";

/** Each dynamic pseudo-class also matches inside `[data-psi-force~="<state>"]`
 * (D154). `:is()` takes its most specific argument, so specificity is
 * unchanged. A forced focus skips `:disabled` elements, which can never have
 * it; `:where()` is 0, so that costs nothing either. A whole copy in the same
 * layers keeps the source order, which a sheet of extra rules would not.
 * Selectors only: `@media (forced-colors: active)` is not a pseudo-class. */
export function forceStates(css: string): string {
  const root = postcss.parse(css);
  root.walkRules((rule) => {
    rule.selector = rule.selector.replace(
      /(?<!:):(hover|focus-visible|active)(?![\w-])/g,
      (_, state: string) =>
        `:is(:${state}, [data-psi-force~="${state}"] ${state === "focus-visible" ? ":where(:not(:disabled))" : "*"})`,
    );
  });
  return root.toString();
}

const isRoot = (selectors: string[]) =>
  selectors.some((s) => s.trim() === ":root" || s.trim() === ":where(:root)");

/** Declares again, inside `[data-explore-scope]`, the custom properties a sheet
 * puts on `:root`, so text styles and geometry substitute as they would on a
 * page in that theme (D154). The base value of a font role would replace
 * the site's own font, so the roles are left to inherit. `heading` is the
 * exception: the site sets none, and its base value is `sans`, which must be
 * the scope's `sans` for a theme's titles to match its text (D195). */
export function scopeRoot(css: string): string {
  const root = postcss.parse(css);
  root.walkComments((c) => void c.remove());
  root.walkRules((rule) => {
    if (rule.parent?.type === "atrule" && /keyframes$/.test((rule.parent as postcss.AtRule).name)) {
      rule.remove();
      return;
    }
    if (!isRoot(rule.selectors)) {
      rule.remove();
      return;
    }
    rule.each((node) => {
      const prop = (node as Declaration).prop ?? "";
      if (!prop.startsWith("--psi-") || /^--psi-font-(sans|serif|mono|display)$/.test(prop)) node.remove();
    });
    rule.selector = ":where([data-explore-scope])";
  });
  // Empty shells, innermost first. A block-less `@layer a, b;` statement has no nodes and stays.
  let removed = true;
  while (removed) {
    removed = false;
    root.walk((node) => {
      if ("nodes" in node && Array.isArray(node.nodes) && node.nodes.length === 0) {
        node.remove();
        removed = true;
      }
    });
  }
  return root.toString();
}

/** D166: `charts` is @handamade/psi-charts' sheet, whose plot takes focus. */
export function exploreCss(sheets: { base: string; components: string; utilities: string; react: string; charts?: string }): string {
  return [
    scopeRoot(sheets.base),
    scopeRoot(sheets.components),
    scopeRoot(sheets.utilities),
    forceStates(sheets.utilities),
    forceStates(sheets.react),
    ...(sheets.charts === undefined ? [] : [forceStates(sheets.charts)]),
  ].join("\n");
}
