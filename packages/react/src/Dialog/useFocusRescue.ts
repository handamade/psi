// packages/react/src/Dialog/useFocusRescue.ts
import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { afterNextFrame } from "../internal/afterNextFrame.js";
import { handBackFocus } from "../internal/focus/focusReturn.js";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";
import { onNextModalGone, topmostOpenModal } from "./modalStack.js";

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

/** Dialog's `initialFocus`: a ref, or (D177) a function called when needed. */
export type InitialFocus = RefObject<HTMLElement | null> | (() => HTMLElement | null);

export function initialFocusElement(initialFocus: InitialFocus | undefined): HTMLElement | null {
  return (typeof initialFocus === "function" ? initialFocus() : initialFocus?.current) ?? null;
}

interface Options {
  dialogRef: RefObject<HTMLDialogElement | null>;
  open: boolean;
  initialFocusRef: RefObject<InitialFocus | undefined>;
  /** D177: the consumer's handler, kept current by Dialog. */
  onFocusReturnRef: RefObject<((event: FocusReturnEvent<"rescue">) => void) | undefined>;
}

/** D152: a rescue in D147's sense. When the control that holds focus in an
 * open dialog is removed or disabled and focus has gone nowhere else, focus
 * goes to `initialFocus` when it can take it, else to the dialog itself. The
 * same pattern as ToastRegion's (D136): focusin records the holder, and a
 * MutationObserver notices it leave. D177: the consumer hears of it first.
 *
 * Returns a ref that is true while a rescue waits. A dialog that closes in that
 * time held focus when it was lost, so its close is still reported. */
export function useFocusRescue({ dialogRef, open, initialFocusRef, onFocusReturnRef }: Options): RefObject<boolean> {
  const waiting = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    waiting.current = false;
    let cancel = () => {};
    // Dialog must call this hook after its open effect: the seed relies on the
    // open effect having already focused a control by the time this runs.
    const doc = dialog.ownerDocument;
    const current = doc.activeElement;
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
      // a removed node is disconnected; a blurred one is still in place. D177:
      // so is one that was moved, which React focuses again before then.
      const el = event.target as HTMLElement;
      queueMicrotask(() => {
        if (held === el && doc.activeElement !== el && !departed(el, dialog)) held = null;
      });
    };

    // D177: a widget's own rescue inside the dialog (Menu D131, Pagination) and
    // the app's effects go first. Then handBackFocus finds focus placed and
    // does nothing, or finds it still lost.
    const rescue = (lost: HTMLElement) => {
      waiting.current = true;
      cancel();
      cancel = afterNextFrame(doc, () => {
        // Only the dialog on top can take focus. When another one closes, look
        // again: the platform may have had no element to return focus to.
        if (dialog.open && topmostOpenModal() !== dialog) {
          cancel = onNextModalGone(() => rescue(lost));
          return;
        }
        waiting.current = false;
        if (!dialog.open) return; // closed from outside; its `close` event is on the way
        // Disabled for a moment only, and Chromium never took its focus away.
        if (doc.activeElement === lost && !departed(lost, dialog)) {
          held = lost;
          return;
        }
        const initial = initialFocusElement(initialFocusRef.current);
        const usable = initial && initial !== lost && !departed(initial, dialog) ? initial : null;
        handBackFocus({
          departing: lost,
          candidates: [usable, dialog],
          reason: "rescue",
          onFocusReturn: onFocusReturnRef.current,
        });
      });
    };

    const observer = new MutationObserver(() => {
      if (!held || !dialog.open || !departed(held, dialog)) return;
      const lost = held;
      held = null;
      rescue(lost);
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
      // `waiting` stays set: Dialog's open effect, which closes the element,
      // runs after this cleanup and reads it.
      cancel();
      dialog.removeEventListener("focusin", onFocusIn);
      dialog.removeEventListener("focusout", onFocusOut);
      observer.disconnect();
    };
  }, [dialogRef, open, initialFocusRef, onFocusReturnRef]);

  return waiting;
}
