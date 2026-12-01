// packages/react/src/Dialog/useFocusRescue.ts
import { useEffect } from "react";
import type { RefObject } from "react";
import { handBackFocus } from "../internal/focus/focusReturn.js";

/** The element can no longer hold focus in this dialog: removed, moved out,
 * disabled, hidden, or inside an inert subtree. */
function departed(el: HTMLElement, dialog: HTMLDialogElement): boolean {
  return (
    !el.isConnected ||
    !dialog.contains(el) ||
    el.matches(":disabled") ||
    el.closest("[hidden], [inert]") !== null
  );
}

/** D152: a rescue in D147's sense. When the control that holds focus in an
 * open dialog is removed or disabled and focus has gone nowhere else, focus
 * goes to `initialFocus` when it can take it, else to the dialog itself. The
 * same pattern as ToastRegion's (D136): focusin records the holder, and a
 * MutationObserver notices it leave. */
export function useFocusRescue(
  dialogRef: RefObject<HTMLDialogElement | null>,
  open: boolean,
  initialFocusRef: RefObject<RefObject<HTMLElement | null> | undefined>,
): void {
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    // Dialog must call this hook after its open effect: the seed relies on the
    // open effect having already focused a control by the time this runs.
    const current = dialog.ownerDocument.activeElement;
    let held: HTMLElement | null =
      current instanceof HTMLElement && current !== dialog && dialog.contains(current) ? current : null;

    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      held = target instanceof HTMLElement && target !== dialog ? target : null;
    };
    const onFocusOut = (event: FocusEvent) => {
      const to = event.relatedTarget;
      if (to instanceof Node) {
        if (!dialog.contains(to)) held = null;
        return;
      }
      // Focus to nothing: a blur, or (in Chromium) the focused node being
      // removed or disabled, which fires focusout first. By the next microtask
      // a removed node is disconnected; a blurred one is still in place.
      const el = event.target as HTMLElement;
      queueMicrotask(() => {
        if (held === el && !departed(el, dialog)) held = null;
      });
    };

    const observer = new MutationObserver(() => {
      if (!held || !dialog.open || !departed(held, dialog)) return;
      const lost = held;
      held = null;
      // A widget's own rescue inside the dialog (Menu D131, a nested Dialog)
      // runs first, because this observer was created before theirs: defer one
      // microtask so theirs lands, then handBackFocus finds focus not lost and
      // does nothing.
      queueMicrotask(() => {
        if (!dialog.open) return;
        const initial = initialFocusRef.current?.current ?? null;
        const usable = initial && initial !== lost && !departed(initial, dialog) ? initial : null;
        handBackFocus({ departing: lost, candidates: [usable, dialog], reason: "rescue" });
      });
    });

    dialog.addEventListener("focusin", onFocusIn);
    dialog.addEventListener("focusout", onFocusOut);
    observer.observe(dialog, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "hidden", "inert"],
    });
    return () => {
      dialog.removeEventListener("focusin", onFocusIn);
      dialog.removeEventListener("focusout", onFocusOut);
      observer.disconnect();
    };
  }, [dialogRef, open, initialFocusRef]);
}
