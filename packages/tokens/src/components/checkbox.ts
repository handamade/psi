/** Checkbox component tokens (--psi-checkbox-*). */
export const checkboxVars: Record<string, string> = {
  fg: "var(--psi-fg-primary)",
  // D199: the line under the label. Text the user reads, gated at 4.5.
  "description-fg": "var(--psi-fg-secondary)",
  "box-bg": "var(--psi-bg-primary)",
  "box-border": "var(--psi-border-control)",
  "box-bg-checked": "var(--psi-fill-accent)",
  "box-border-checked": "var(--psi-fill-accent)",
  // D108: an unchecked, aria-invalid box, in the error colour Input uses.
  "box-border-error": "var(--psi-fg-danger)",

  // D56: tracks a sharper theme down, never rounder than radius-4 — the box
  // is ~16px, so the 8px control default would read as a circle.
  "box-radius": "min(var(--psi-control-radius), var(--psi-radius-4))",

  "check-fg": "var(--psi-fg-on-accent)",
  "focus-ring": "var(--psi-border-focus)",
};
