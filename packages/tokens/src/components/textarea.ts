/** Textarea component tokens (--psi-textarea-*) — D104. Pure aliases of the
 * input's semantics and the value ramp, so a multi-line field reads as the same
 * control family as Input. Every value is an existing gated semantic;
 * counter-fg is fg-secondary, gated at 4.5 on every surface.
 *
 * D199: a size is a control's text and padding; the height is the rows. The row
 * without a size is `font`, `padding-inline` and `padding-block`, not
 * `default-*`: an app may already override the first two (D195). Compact density
 * lists all three. The block padding is about what a control that high has
 * around its line of text: (32 - 20) / 2. */
export const textareaVars: Record<string, string> = {
  bg: "var(--psi-bg-primary)",
  fg: "var(--psi-fg-primary)",
  placeholder: "var(--psi-fg-secondary)",
  // D120: the field's border is its only edge (its fill is the canvas), so
  // WCAG 1.4.11 asks 3:1 at rest and on hover. Both are gated (nonTextPairs).
  border: "var(--psi-border-control)",
  "border-hover": "var(--psi-border-control-hover)",
  "border-error": "var(--psi-fg-danger)",
  "focus-ring": "var(--psi-border-focus)",
  radius: "var(--psi-control-radius)",
  "padding-inline": "var(--psi-control-value-32-padding-inline)",
  "padding-block": "var(--psi-space-6)",
  font: "var(--psi-control-value-32-font)",

  "24-padding-inline": "var(--psi-control-value-24-padding-inline)",
  "32-padding-inline": "var(--psi-control-value-32-padding-inline)",
  "40-padding-inline": "var(--psi-control-value-40-padding-inline)",
  "48-padding-inline": "var(--psi-control-value-48-padding-inline)",

  // 10px is off the space scale, so the last one is a plain length.
  "24-padding-block": "var(--psi-space-4)",
  "32-padding-block": "var(--psi-space-6)",
  "40-padding-block": "var(--psi-space-8)",
  "48-padding-block": "10px",

  "24-font": "var(--psi-control-value-24-font)",
  "32-font": "var(--psi-control-value-32-font)",
  "40-font": "var(--psi-control-value-40-font)",
  "48-font": "var(--psi-control-value-48-font)",

  "counter-fg": "var(--psi-fg-secondary)",
  // D175: the counter past the limit, with softLimit. Field's error colour.
  "counter-over-fg": "var(--psi-fg-danger)",
};
