/** Menu component tokens (--psi-menu-*) — D53. Container is pure indirection
 * onto the shared popup family (D179), which aliases the surface family;
 * item states reuse Button's ghost recipe rather than introducing anchors, so
 * a brand retuning --psi-surface-* gets Menu for free. item-fg-disabled binds
 * --psi-fg-quaternary (not the plan's --psi-fg-muted, which does not exist);
 * fg-quaternary is the lowest-contrast foreground available in the theme. */
export const menuVars: Record<string, string> = {
  bg: "var(--psi-popup-bg)",
  border: "var(--psi-popup-border)",
  radius: "var(--psi-popup-radius)",
  padding: "var(--psi-popup-padding)",
  fg: "var(--psi-popup-fg)",
  "item-bg": "var(--psi-transparent)",
  "item-bg-hover": "var(--psi-fill-neutral3)",
  "item-bg-active": "var(--psi-fill-neutral4)",
  "item-fg": "var(--psi-popup-fg)",
  // D197 — D173's ink, solved for harder surfaces than the hovered row;
  // fg-danger falls to 4.32 there in a dark theme derived from a brand.
  "item-fg-danger": "var(--psi-fg-danger-on-tint)",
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
  shadow: "var(--psi-popup-shadow)",
  // Every item, MenuText and the tick's slot. Compact density takes a one-line
  // item from 36px to 28px (D196).
  font: "var(--psi-text-14-20-regular)",
  "item-padding-block": "var(--psi-space-8)",
  "item-padding-inline": "var(--psi-space-12)",
  "tick-gap": "var(--psi-space-8)",
  // D204 — the arrow on an item that opens a submenu.
  "chevron-fg": "var(--psi-fg-secondary)",
};
