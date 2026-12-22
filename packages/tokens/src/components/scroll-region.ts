/** ScrollRegion component tokens (--psi-scroll-region-*) — D176.
 *
 * max-height is how tall the region grows before it scrolls. 320px like
 * --psi-popup-max-height, but a token of its own: a theme that retunes popups
 * must not move a list on the page. A standalone length, like
 * --psi-field-stack-max-width; not a colour, so it enters no contrast gate.
 *
 * padding keeps the focus ring, drawn 2px inside the box, off the first and last
 * line and the sides; text scrolled past an edge does go under it. A
 * message pulls the region out by the same length, so its text lines up. */
export const scrollRegionVars: Record<string, string> = {
  "max-height": "320px",
  padding: "var(--psi-space-4)",
  "focus-ring": "var(--psi-border-focus)",
};
