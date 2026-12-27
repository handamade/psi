/** Tabs component tokens (--psi-tabs-*) — D67. Pure indirection, same posture
 * as menu.ts (D53), table.ts (D62) and toast.ts (D64): colour aliases the
 * semantic layer, geometry aliases the D54/D55 control ramp so a 32px tab and
 * a 32px Button are the same 32px from one source.
 *
 * No new contrast pairs: fgAccent and fgSecondary on bgPrimary are already in
 * wcagAAPairs, and the geometry keys carry no bg/fg/border segment so
 * keyGroup() returns undefined and they stay out of both D46 gates.
 *
 * bar-gap (D165) spaces TabsBar's items; geometry, so outside both D46 gates.
 *
 * arrow-width (D182) is the arrow over a list that scrolls, and what the list
 * keeps clear for it. 24px, the smallest target WCAG 2.5.8 allows.
 *
 * gap (D239) is the space between two tabs, in either orientation. Compact density
 * leaves it: 4px is small already.
 *
 * panel-gap (D225) is the space between a horizontal list and its panel, and
 * nothing else's: it was `gap` on the root, which an app could not lower without
 * the tabs. Compact density lowers it.
 *
 * fg-disabled is deliberately NOT contrast-gated. Disabled text is exempt from
 * WCAG 1.4.3, and gating it would force a contrast that defeats the
 * affordance — the same reasoning behind Menu's item-fg-disabled, which binds
 * the same token. */
export const tabsVars: Record<string, string> = {
  fg: "var(--psi-fg-secondary)",
  "fg-selected": "var(--psi-fg-accent)",
  "fg-disabled": "var(--psi-fg-quaternary)",
  "bg-hover": "var(--psi-fill-neutral3)",
  indicator: "var(--psi-fill-accent)",
  "list-border": "var(--psi-border-faint)",
  gap: "var(--psi-space-4)",
  "bar-gap": "var(--psi-space-12)",
  "arrow-width": "var(--psi-space-24)",
  "panel-gap": "var(--psi-space-16)",
  "focus-ring": "var(--psi-border-focus)",
  "24-height": "var(--psi-control-24-height)",
  "24-padding-x": "var(--psi-control-24-padding-inline)",
  "32-height": "var(--psi-control-32-height)",
  "40-height": "var(--psi-control-40-height)",
  "32-padding-x": "var(--psi-control-32-padding-inline)",
  "40-padding-x": "var(--psi-control-40-padding-inline)",
};
