/** Dialog component tokens (--psi-dialog-*). Elevated surface — binds the
 * shared --psi-surface-* family (D51); backdrop reuses the heavy scrim the
 * NavBar glass treatment uses (D50). `fg` binds the panel's body foreground
 * so the native <dialog> UA stylesheet's `color: CanvasText` never leaks
 * through on dark themes (VR catch). */
export const dialogVars: Record<string, string> = {
  bg: "var(--psi-surface-bg)",
  border: "var(--psi-surface-border)",
  radius: "var(--psi-surface-radius)",
  backdrop: "var(--psi-scrim-heavy)",
  fg: "var(--psi-fg-primary)",
  "title-fg": "var(--psi-fg-primary)",
  // D195: the title is in the heading face, as every title below the page's.
  "title-font": "var(--psi-text-heading-18-28-medium)",
  // D149 — the description under the title, in the secondary text colour.
  "description-fg": "var(--psi-fg-secondary)",
  // D82 — the ring on the <dialog> and on a drawer's scrolling panel, which
  // are tab stops themselves; the controls inside carry their own.
  "focus-ring": "var(--psi-border-focus)",
  // D161 — a modal, drawers included.
  shadow: "var(--psi-shadow-modal)",
  // The panel's padding and gap, the gap before the X, between title and
  // description, and between the footer's buttons (D196).
  padding: "var(--psi-space-24)",
  gap: "var(--psi-space-16)",
  "header-gap": "var(--psi-space-12)",
  "heading-gap": "var(--psi-space-4)",
  "footer-gap": "var(--psi-space-8)",
  // D201: the line at an edge of the body with content beyond it, mixed as
  // LongList's is. And how wide text runs in a 960 or 1200 dialog: a literal,
  // like --psi-field-stack-max-width.
  edge: "color-mix(in oklab, currentColor 40%, transparent)",
  "text-max-width": "640px",
};
