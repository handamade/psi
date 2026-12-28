/** Shared popup tokens (--psi-popup-*) — D131, D179. A token-only family with
 * no component behind it, same posture as surface.ts (D51) and control.ts
 * (D54): Menu and Combobox alias it, so a theme retunes every popup in one
 * line and can still override one. Component CSS never binds it
 * (psi/component-tokens-only); the .psi-popup utility does, for a popup Psi
 * did not write.
 *
 * bg and fg are the raised surface and its text, a pair the contrast gate
 * already holds. padding is one length: the popups' size limits double it.
 *
 * max-height caps a popup's block size; past it the popup scrolls. 320px is
 * about 8.7 rows of 36px, so a cut-off ninth row shows that it scrolls. A
 * length, not a colour: no contrast pair, and no -fg/-bg/-border segment, so
 * the scope gate leaves it unscoped, like --psi-field-stack-max-width (D125).
 *
 * open-scale (D231) is the size a popup opens from and closes to, as a share of
 * its own. 1 leaves only the fade. popup.module.css reads it for every popup of
 * Psi's; a Tooltip has its own. */
export const popupVars: Record<string, string> = {
  bg: "var(--psi-surface-bg)",
  fg: "var(--psi-fg-primary)",
  border: "var(--psi-surface-border)",
  radius: "var(--psi-surface-radius)",
  padding: "var(--psi-space-4)",
  // D161 — a popup floats over content.
  shadow: "var(--psi-shadow-overlay)",
  "max-height": "320px",
  "open-scale": "0.9",
};
