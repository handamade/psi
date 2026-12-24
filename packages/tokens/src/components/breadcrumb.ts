/** Breadcrumb component tokens (--psi-breadcrumb-*) — D204. No new contrast
 * pairs: fgPrimary and fgSecondary are gated on every surface. */
export const breadcrumbVars: Record<string, string> = {
  // The levels above are quieter than the page itself, as in a NavTree.
  fg: "var(--psi-fg-secondary)",
  "fg-hover": "var(--psi-fg-primary)",
  "fg-current": "var(--psi-fg-primary)",
  "separator-fg": "var(--psi-fg-secondary)",
  "focus-ring": "var(--psi-border-focus)",
  // Compact density tightens these two (D196's rules).
  font: "var(--psi-text-14-20-regular)",
  // On both sides of a separator.
  gap: "var(--psi-space-4)",
};
