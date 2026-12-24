/** ButtonGroup component tokens (--psi-button-group-*) — D206. */
export const buttonGroupVars: Record<string, string> = {
  // The line between two buttons, in the following button's own label colour,
  // so it shows on all eight variants and no variant needs a token of its own.
  border: "color-mix(in srgb, currentColor 24%, transparent)",
  // Beside an outline button it stands in for that button's edge.
  "border-outline": "var(--psi-button-outline-border)",
};
