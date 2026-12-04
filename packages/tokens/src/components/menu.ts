/** Menu component tokens (--psi-menu-*) — D53. Container is pure indirection
 * onto the shared surface family (same posture as panel.ts and dialog.ts);
 * item states reuse Button's ghost recipe rather than introducing anchors, so
 * a brand retuning --psi-surface-* gets Menu for free. item-fg-disabled binds
 * --psi-fg-quaternary (not the plan's --psi-fg-muted, which does not exist);
 * fg-quaternary is the lowest-contrast foreground available in the theme. */
export const menuVars: Record<string, string> = {
  bg: "var(--psi-surface-bg)",
  border: "var(--psi-surface-border)",
  radius: "var(--psi-surface-radius)",
  fg: "var(--psi-fg-primary)",
  "item-bg": "transparent",
  "item-bg-hover": "var(--psi-fill-neutral3)",
  "item-bg-active": "var(--psi-fill-neutral4)",
  "item-fg": "var(--psi-fg-primary)",
  "item-fg-danger": "var(--psi-fg-danger)",
  "item-fg-disabled": "var(--psi-fg-quaternary)",
  "separator-border": "var(--psi-border-faint)",
  // D82 — the ring on a focused item; until then the browser drew its own.
  "focus-ring": "var(--psi-border-focus)",
  // D99 — MenuText, a line that is not an action. fgSecondary on the menu
  // surface (bgSecondary) is already gated at 4.5:1, so no new pair.
  "text-fg": "var(--psi-fg-secondary)",
  // D131 — past this the menu scrolls. An alias of the shared popup cap, so a
  // theme retunes every popup at once and can still override Menu's alone.
  "max-height": "var(--psi-popup-max-height)",
  // D161 — a menu floats over content.
  shadow: "var(--psi-shadow-overlay)",
};
