/** Chip and ChipGroup component tokens (--psi-chip-*) — D206. Geometry aliases
 * the control ramp (D54), so a 32px chip and a 32px Button are the same 32px
 * from one source; radius is radius-full, as for Tag and SegmentedControl.
 *
 * The selected tint is stated once, pressed, where the gate holds the label on
 * it; rest and hover take part of it, so one override retunes all three.
 *
 * `{size}-check-size` and `-check-gap` are the room the check mark takes out of
 * `{size}-padding-inline`, half on each side, so a chip is as wide on as off. */
export const chipVars: Record<string, string> = {
  fg: "var(--psi-fg-secondary)",
  "fg-hover": "var(--psi-fg-primary)",
  bg: "var(--psi-transparent)",
  "bg-hover": "var(--psi-fill-neutral3)",
  "bg-active": "var(--psi-fill-neutral4)",
  border: "var(--psi-border-strong)",

  "selected-fg": "var(--psi-fg-accent-on-tint)",
  "selected-bg": "oklch(from var(--psi-chip-selected-bg-active) l c h / calc(alpha * 0.5))",
  "selected-bg-hover": "oklch(from var(--psi-chip-selected-bg-active) l c h / calc(alpha * 0.75))",
  "selected-bg-active": "var(--psi-fill-tint-accent)",
  "selected-border": "var(--psi-fill-accent)",

  "focus-ring": "var(--psi-border-focus)",
  radius: "var(--psi-radius-full)",
  "group-gap": "var(--psi-space-8)",

  "24-height": "var(--psi-control-24-height)",
  "32-height": "var(--psi-control-32-height)",
  "40-height": "var(--psi-control-40-height)",
  "48-height": "var(--psi-control-48-height)",
  "24-font": "var(--psi-control-24-font)",
  "32-font": "var(--psi-control-32-font)",
  "40-font": "var(--psi-control-40-font)",
  "48-font": "var(--psi-control-48-font)",
  // A step more than a Button's: a round end needs it.
  "24-padding-inline": "var(--psi-space-12)",
  "32-padding-inline": "var(--psi-space-16)",
  "40-padding-inline": "var(--psi-space-20)",
  "48-padding-inline": "var(--psi-space-24)",
  "24-check-size": "12px",
  "32-check-size": "12px",
  "40-check-size": "16px",
  "48-check-size": "16px",
  "24-check-gap": "var(--psi-space-4)",
  "32-check-gap": "var(--psi-space-4)",
  "40-check-gap": "var(--psi-space-4)",
  "48-check-gap": "var(--psi-space-6)",
};
