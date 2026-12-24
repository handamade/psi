/** What can take focus with Tab. Whether it does is asked of the browser, which
 * also knows what CSS hides. */
export const TAB_STOP =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]';

/** Whether Tab stops anywhere inside `root` (D204) once `root` itself shows: what
 * hides `root` from outside, such as a closed Dialog around it, does not count. */
export function hasTabStop(root: Element): boolean {
  // Not in jsdom, nor in older browsers: what CSS hides counts there.
  const visible = (el: Element) => el.checkVisibility?.({ visibilityProperty: true }) ?? true;
  const rootShows = visible(root);
  return Array.from(root.querySelectorAll<HTMLElement>(TAB_STOP)).some(
    (el) =>
      el.tabIndex >= 0 &&
      !el.matches(":disabled") &&
      (el.closest("[hidden], [inert]")?.contains(root) ?? true) &&
      (!rootShows || visible(el)),
  );
}
