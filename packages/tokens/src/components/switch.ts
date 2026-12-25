/** Switch component tokens (--psi-switch-*). */
export const switchVars: Record<string, string> = {
  fg: "var(--psi-fg-primary)",
  // D211: the line under the label. Text the user reads, gated at 4.5.
  "description-fg": "var(--psi-fg-secondary)",
  /** D122: the unchecked track is the gated control fill (3:1 on its surface,
   * and the white thumb 3:1 on it), not fillNeutral4 (1.10-1.27). */
  "track-bg": "var(--psi-fill-control)",
  "track-bg-hover": "var(--psi-fill-control-hover)",
  /** D191: gated at 3:1 on both surfaces, as the unchecked track is. */
  "track-bg-checked": "var(--psi-fill-accent)",
  /** D191: the ring of an aria-invalid switch, in the error colour Checkbox uses. */
  "track-border-error": "var(--psi-fg-danger)",
  "thumb-bg": "var(--psi-fill-static-white)",
  /** D191: the thumb on the checked track. White measured 2.62 on Ember's
   * accent; this is what every other mark on fillAccent is painted in. A text
   * token, so the thumb binds it to `color` and paints in currentColor. */
  "thumb-fg-checked": "var(--psi-fg-on-accent)",
  "focus-ring": "var(--psi-border-focus)",
  // D161 — was a literal rgba(0, 0, 0, 0.16), which no theme could change.
  "thumb-shadow": "var(--psi-shadow-raised)",
};
