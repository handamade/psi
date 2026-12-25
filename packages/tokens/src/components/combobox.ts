/** Combobox component tokens (--psi-combobox-*) — D130. Pure indirection:
 * the control binds what Select binds, the popup and its options what Menu
 * binds, so the token build's contrast gate already covers every pair and no
 * new formula exists. The popup cap aliases the shared --psi-popup-max-height
 * (D131 amends D130, which gave it a literal of its own). */
export const comboboxVars: Record<string, string> = {
  // ── The control: Select's values ──
  bg: "var(--psi-bg-primary)",
  fg: "var(--psi-fg-primary)",
  placeholder: "var(--psi-fg-secondary)",
  border: "var(--psi-border-control)",
  "border-hover": "var(--psi-border-control-hover)",
  "border-error": "var(--psi-fg-danger)",
  "focus-ring": "var(--psi-border-focus)",
  "chevron-fg": "var(--psi-fg-secondary)",
  radius: "var(--psi-control-radius)",
  // D191: where one Tag ends and the next begins. Their neutral tint shows on
  // this control (1.12:1 in light, D197), but not that strongly.
  "tag-border": "var(--psi-border-neutral)",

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

  // A 24px control has room for two 20px buttons at its very end. How much
  // narrower they are is also how far apart their 24px targets are set (D191).
  "24-button-trim": "4px",
  "32-button-trim": "0px",
  "40-button-trim": "0px",
  "48-button-trim": "0px",
  "24-padding-inline-end": "0px",
  "32-padding-inline-end": "var(--psi-space-4)",
  "40-padding-inline-end": "var(--psi-space-4)",
  "48-padding-inline-end": "var(--psi-space-4)",

  // The Tags of `multiple`, which its rows are built around. Resolved at :root or
  // where the density is set: with --psi-tag-height on another element, set both.
  "tag-height": "var(--psi-tag-height)",

  // ── The popup: the shared popup surface, as Menu's is (D179) ──
  "popup-bg": "var(--psi-popup-bg)",
  "popup-border": "var(--psi-popup-border)",
  "popup-radius": "var(--psi-popup-radius)",
  "popup-padding": "var(--psi-popup-padding)",
  "popup-shadow": "var(--psi-popup-shadow)",
  // Past this the popup scrolls, keeping the highlighted option in view.
  "popup-max-height": "var(--psi-popup-max-height)",

  // ── An option: Menu's item values. Hover moves the highlight, so the two
  // share one background. ──
  // The list. Compact density tightens it (D196).
  "option-font": "var(--psi-text-14-20-regular)",
  "option-padding-block": "var(--psi-space-8)",
  "option-padding-inline": "var(--psi-space-12)",
  "option-gap": "var(--psi-space-8)",
  "option-bg": "var(--psi-transparent)",
  "option-bg-highlight": "var(--psi-fill-neutral3)",
  "option-fg": "var(--psi-popup-fg)",
  "option-fg-disabled": "var(--psi-fg-quaternary)",
  "option-check-fg": "var(--psi-popup-fg)",
  "option-description-fg": "var(--psi-fg-secondary)",

  // D211: a group's heading.
  "group-fg": "var(--psi-fg-secondary)",

  // ── The status and "more" lines: MenuText's value ──
  "status-fg": "var(--psi-fg-secondary)",
};
