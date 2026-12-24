/** Divider component tokens (--psi-divider-*) — D206. The hairline of Card,
 * Panel and a Table's rows. Its width is --psi-border-width. */
export const dividerVars: Record<string, string> = {
  border: "var(--psi-border-faint)",
  // A vertical one is as tall as its row, and never shorter than this.
  "min-height": "16px",
};
