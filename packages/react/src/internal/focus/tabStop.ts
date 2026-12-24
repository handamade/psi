/** What can take focus with Tab. Whether it does is asked of the browser, which
 * also knows what CSS hides. */
export const TAB_STOP =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]';

/** Whether Tab stops anywhere inside `root` (D204). */
export function hasTabStop(root: Element): boolean {
  return Array.from(root.querySelectorAll<HTMLElement>(TAB_STOP)).some(
    (el) =>
      el.tabIndex >= 0 &&
      !el.matches(":disabled") &&
      !el.closest("[hidden], [inert]") &&
      // Not in jsdom, nor in older browsers: what CSS hides counts there.
      (el.checkVisibility?.({ visibilityProperty: true }) ?? true),
  );
}
