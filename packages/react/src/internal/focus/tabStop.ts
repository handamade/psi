/** What can take focus with Tab. Whether it does is asked of the browser, which
 * also knows what CSS hides. */
export const TAB_STOP =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]';

/** The first control inside `root` that Tab stops at (D213), once `root` itself
 * shows: what hides `root` from outside, such as a closed Dialog around it, does
 * not count. */
export function firstTabStop(root: Element): HTMLElement | null {
  // Not in jsdom, nor in older browsers: what CSS hides counts there.
  const visible = (el: Element) => el.checkVisibility?.({ visibilityProperty: true }) ?? true;
  const rootShows = visible(root);
  const stop = Array.from(root.querySelectorAll<HTMLElement>(TAB_STOP)).find(
    (el) =>
      el.tabIndex >= 0 &&
      !el.matches(":disabled") &&
      (el.closest("[hidden], [inert]")?.contains(root) ?? true) &&
      (!rootShows || visible(el)),
  );
  return stop ?? null;
}

/** Whether Tab stops anywhere inside `root` (D204). */
export const hasTabStop = (root: Element): boolean => firstTabStop(root) !== null;
