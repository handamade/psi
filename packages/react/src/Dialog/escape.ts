// packages/react/src/Dialog/escape.ts
import { isInertByStyle } from "../internal/focus/tabStop.js";
import { isPopoverOpen } from "../internal/popup/isPopoverOpen.js";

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

/** D198: an open Popover inside `el` that is on the screen. Psi closes it on
 * Escape, wherever in `el` focus is, so the layer around it leaves the key. */
export function hasOpenPsiPopover(el: Element): boolean {
  return Array.from(el.querySelectorAll<HTMLElement>("[data-psi-popover]")).some(
    (panel) => isPopoverOpen(panel) && isRendered(panel),
  );
}

/** False for a panel in a Dialog or a Popover that has closed: it stays open, unseen,
 * also while that one still fades (D231). */
export const isRendered = (el: Element): boolean => !el.checkVisibility || (el.checkVisibility() && !isInertByStyle(el));
