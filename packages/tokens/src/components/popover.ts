/** Popover component tokens (--psi-popover-*) — D198. The surface is the shared
 * popup family's (D179), so a theme that retunes popups retunes this one too,
 * and no new pair reaches the contrast gate. The rest is its own: it holds a
 * form or a text, where Menu and Combobox hold rows. */
export const popoverVars: Record<string, string> = {
  bg: "var(--psi-popup-bg)",
  fg: "var(--psi-popup-fg)",
  border: "var(--psi-popup-border)",
  radius: "var(--psi-popup-radius)",
  shadow: "var(--psi-popup-shadow)",
  // Compact density tightens these two (D196's rules).
  padding: "var(--psi-space-16)",
  font: "var(--psi-text-14-20-regular)",
  // Without `width`, as wide as the content up to this. Padding and border count.
  "max-width": "400px",
  // Not --psi-popup-max-height, a cap for rows: past this the panel scrolls.
  "max-height": "480px",
  // The panel takes focus itself when nothing in it can.
  "focus-ring": "var(--psi-border-focus)",
};
