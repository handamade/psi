// packages/react/src/Dialog/escape.ts

/** D152: an open popover inside the dialog (or, D188, a sidebar over the page) that the browser closes on Escape
 * (popover "auto", which "" also means, or "hint"). Such a popover was shown
 * after the dialog, because showModal() hides open auto popovers, so it is
 * above the dialog and the browser's close request goes to it. An invalid
 * value is the manual state, which Escape never closes. Where the engine does
 * not know :popover-open, the query throws and the answer is false. */
export function hasOpenLightDismissPopover(dialog: Element): boolean {
  let open: ArrayLike<Element>;
  try {
    open = dialog.querySelectorAll(":popover-open");
  } catch {
    return false;
  }
  for (const el of Array.from(open)) {
    const state = (el.getAttribute("popover") ?? "").toLowerCase();
    if (state === "" || state === "auto" || state === "hint") return true;
  }
  return false;
}
