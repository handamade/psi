/** What Input and NumberInput share. */
export const textFieldVars: Record<string, string> = {
  bg: "var(--psi-bg-primary)",
  fg: "var(--psi-fg-primary)",
  // D175: a placeholder is text the user reads, so 4.5:1, which fg-tertiary
  // missed (2.84:1 in light). The component text gate holds it.
  placeholder: "var(--psi-fg-secondary)",
  // D120: the field's border is its only edge (its fill is the canvas), so
  // WCAG 1.4.11 asks 3:1 at rest and on hover. Both are gated (nonTextPairs).
  border: "var(--psi-border-control)",
  "border-hover": "var(--psi-border-control-hover)",
  "border-error": "var(--psi-fg-danger)",
  "focus-ring": "var(--psi-border-focus)",

  // ── Shape (D56) ──
  radius: "var(--psi-control-radius)",

  // ── Size ramp (D54) — value ramp, shared with Select ──
  "24-height": "var(--psi-control-24-height)",
  "32-height": "var(--psi-control-32-height)",
  "40-height": "var(--psi-control-40-height)",
  "48-height": "var(--psi-control-48-height)",

  "24-padding-inline": "var(--psi-control-value-24-padding-inline)",
  "32-padding-inline": "var(--psi-control-value-32-padding-inline)",
  "40-padding-inline": "var(--psi-control-value-40-padding-inline)",
  "48-padding-inline": "var(--psi-control-value-48-padding-inline)",

  "24-font": "var(--psi-control-value-24-font)",
  "32-font": "var(--psi-control-value-32-font)",
  "40-font": "var(--psi-control-value-40-font)",
  "48-font": "var(--psi-control-value-48-font)",
};

/** Input component tokens (--psi-input-*). */
export const inputVars: Record<string, string> = {
  ...textFieldVars,

  // ── prefix, suffix and the buttons (D199) ──
  "affix-fg": "var(--psi-fg-secondary)",
  "affix-gap": "var(--psi-space-4)",
  "button-fg": "var(--psi-fg-secondary)",

  // As Combobox's: a 24px control has room for 20px buttons at its very end, and
  // sets their 24px targets that much further apart.
  "24-button-trim": "4px",
  "32-button-trim": "0px",
  "40-button-trim": "0px",
  "48-button-trim": "0px",
  "24-padding-inline-end": "0px",
  "32-padding-inline-end": "var(--psi-space-4)",
  "40-padding-inline-end": "var(--psi-space-4)",
  "48-padding-inline-end": "var(--psi-space-4)",
};
