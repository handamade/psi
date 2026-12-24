/** Toast component tokens (--psi-toast-*) — D64/D65. Pure indirection, same
 * posture as menu.ts (D53) and table.ts (D62): the card aliases the shared
 * surface family, so a brand retuning --psi-surface-* gets Toast for free.
 *
 * The variant lives in the status icon's colour only — Toast is an elevated
 * surface card, not a tinted one (a stack of three saturated cards is the
 * loudest thing on the screen, and a tint fights the elevated-surface language
 * every other overlay speaks). The tinted alternative was measured and also
 * passes contrast; it is rejected on design grounds, not on the gate.
 *
 * Toast takes the overlay level since D161, over its border.
 *
 * The three semantic icon foregrounds sit on bgSecondary (what --psi-surface-bg
 * resolves to), so contrast-matrix.ts gates fgSuccess/fgWarning/fgDanger there
 * as well as on bgPrimary. Tightest measured margin is 5.87 (light) against a
 * 4.5 floor. */
export const toastVars: Record<string, string> = {
  bg: "var(--psi-surface-bg)",
  border: "var(--psi-surface-border)",
  radius: "var(--psi-surface-radius)",
  fg: "var(--psi-fg-primary)",
  "icon-fg-neutral": "var(--psi-fg-secondary)",
  "icon-fg-success": "var(--psi-fg-success)",
  "icon-fg-warning": "var(--psi-fg-warning)",
  "icon-fg-danger": "var(--psi-fg-danger)",
  // D136 — the ring on the region, the last place a removed toast's focus
  // goes. The same binding as Menu's ring (D82), so no new contrast pair.
  "focus-ring": "var(--psi-border-focus)",
  // D161: floats over content.
  shadow: "var(--psi-shadow-overlay)",
  // Tighter under compact density; the text stays 14/20 (D196).
  "padding-block": "var(--psi-space-12)",
  "padding-inline": "var(--psi-space-16)",
  gap: "var(--psi-space-12)",
};
