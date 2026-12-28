/** Tooltip component tokens (--psi-tooltip-*). Inverted colors: dark bg, light fg. */
export const tooltipVars: Record<string, string> = {
  bg: "var(--psi-bg-inverted)",
  fg: "var(--psi-fg-on-inverted)",

  // D56: tracks a sharper theme down, never rounder than radius-6.
  radius: "min(var(--psi-control-radius), var(--psi-radius-6))",
  // D161: floats over content.
  shadow: "var(--psi-shadow-overlay)",
  // D186: past this a hint wraps; its padding is inside it. A length, not a
  // colour, so it enters no contrast gate and, like --psi-popup-max-height, no
  // scope. PointTooltip does not wrap and does not read it.
  "max-width": "280px",
  // D231: --psi-popup-open-scale for a hint, which moves less than a menu.
  "open-scale": "0.96",
};
