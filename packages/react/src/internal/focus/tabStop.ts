/** What can take focus with Tab. Whether it does is asked of the browser, which
 * also knows what CSS hides. */
export const TAB_STOP =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]';

/** Whether `el` is inert by its style, which what is in it inherits: a panel that
 * closes is, while it is still drawn for a moment (D201, D231). */
export const isInertByStyle = (el: Element): boolean => getComputedStyle(el).getPropertyValue("interactivity") === "inert";

/** Whether `el` is drawn and can be used. True in jsdom and in older browsers, where
 * what CSS hides counts too. */
export function isShown(el: Element): boolean {
  if (!el.checkVisibility) return true;
  return el.checkVisibility({ visibilityProperty: true }) && !isInertByStyle(el);
}

/** The first control inside `root` that Tab stops at (D213), once `root` itself
 * shows: what hides `root` from outside, such as a closed Dialog around it, does
 * not count. */
export function firstTabStop(root: Element): HTMLElement | null {
  const rootShows = isShown(root);
  const stop = Array.from(root.querySelectorAll<HTMLElement>(TAB_STOP)).find(
    (el) =>
      el.tabIndex >= 0 &&
      !el.matches(":disabled") &&
      (el.closest("[hidden], [inert]")?.contains(root) ?? true) &&
      (!rootShows || isShown(el)),
  );
  return stop ?? null;
}

/** Whether Tab stops anywhere inside `root` (D204). */
export const hasTabStop = (root: Element): boolean => firstTabStop(root) !== null;
