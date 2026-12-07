/** Meter component tokens (--psi-meter-*) — D165. Pure indirection onto the
 * semantic layer.
 *
 * The fills are the fg* status tokens, never the fill* ones: fillWarning
 * measured 1.63:1 against the track in the light theme, under WCAG 1.4.11's
 * 3:1. They are -fg keys, so they bind `color`, and the fill paints
 * `background-color: currentColor`. A theme cannot put a surface on them.
 *
 * The track is fillNeutral4, 1.10:1 on the canvas, so its end cannot be seen.
 * A 1px borderControl outline, an inset box-shadow, shows its extent.
 * meter-tokens.test.ts measures every fill and the outline per theme, on
 * bgPrimary and bgSecondary. No pair joins wcagAAPairs, so the pinned pair
 * count does not move.
 *
 * The fill's width is not a token: the component sets --psi-meter-ratio
 * (0 to 1) inline, a hook like --psi-pagination-digits. */
export const meterVars: Record<string, string> = {
  "label-fg": "var(--psi-fg-primary)",
  "value-fg": "var(--psi-fg-secondary)",
  "track-bg": "var(--psi-fill-neutral4)",
  "track-border": "var(--psi-border-control)",
  // A limit below its warning share: neutral, so a list of budgets spends no
  // accent and the warning levels stand out.
  "ok-fg": "var(--psi-fg-secondary)",
  "near-fg": "var(--psi-fg-warning)",
  "over-fg": "var(--psi-fg-danger)",
  // A goal is something to reach, so it fills in the accent.
  "filling-fg": "var(--psi-fg-accent)",
  "reached-fg": "var(--psi-fg-success)",
  height: "8px",
  radius: "var(--psi-radius-full)",
};
