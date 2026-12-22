/** LongList component tokens (--psi-long-list-*) — D176.
 *
 * Its box is ScrollRegion's: height, padding and ring are --psi-scroll-region-*.
 * The two offsets undo a padding, so that items, button and the text around the
 * list start on one line.
 *
 * item-gap is 2px, not 4: at 4, exactly 13 lines of 20px fill the 320px box, and
 * where scrollbars hide until used nothing says that there are more. At 2 the
 * edge cuts a line. */
export const longListVars: Record<string, string> = {
  gap: "var(--psi-space-4)",
  "item-gap": "var(--psi-space-2)",
  "box-offset": "calc(-1 * var(--psi-scroll-region-padding))",
  "toggle-offset": "calc(-1 * var(--psi-button-24-padding-inline))",
  "toggle-min-height": "var(--psi-button-24-height)",
  // The line at an edge with items beyond it, and the button's distance from it.
  // Mixed from the text colour, so it shows on every message tint and theme.
  edge: "color-mix(in oklab, currentColor 40%, transparent)",
  "edge-inset": "var(--psi-scroll-region-padding)",
  "edge-gap": "var(--psi-space-4)",
};
