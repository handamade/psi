// packages/react/src/internal/focus/useMessageFocus.ts
import { useCallback, useLayoutEffect, useRef } from "react";
import type { Ref, RefCallback } from "react";
import { handBackFocus, isNowhere, useLatestRef } from "./focusReturn.js";
import type { FocusReturnEvent } from "./focusReturn.js";

interface Options<R extends string> {
  /** The consumer's ref to the message's root. */
  ref: Ref<HTMLElement> | undefined;
  /** The reason when the whole message goes. */
  removed: R;
  onFocusReturn: ((event: FocusReturnEvent<R | "control-removed">) => void) | undefined;
}

/** D176, for Banner and InlineAlert: when the message that holds focus is
 * removed, or only the focused control inside it is, focus goes back to the
 * element that had it before focus entered the message. D147's rule holds:
 * Psi moves focus only when it is lost, and the consumer sees it first.
 *
 * Returns the ref for the root. */
export function useMessageFocus<R extends string>({ ref, removed, onFocusReturn }: Options<R>): RefCallback<HTMLElement> {
  const rootRef = useRef<HTMLElement | null>(null);
  const latest = useLatestRef(onFocusReturn);

  // Hands the consumer's callback its own cleanup (React 19), so that adding
  // this hook changes nothing for it.
  const setRef = useCallback<RefCallback<HTMLElement>>(
    (node) => {
      rootRef.current = node;
      if (typeof ref !== "function") {
        if (ref) ref.current = node;
        return;
      }
      return ref(node);
    },
    [ref],
  );

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const doc = root.ownerDocument;
    // The element in the message that holds focus, while it does.
    let held: Element | null = root.contains(doc.activeElement) ? doc.activeElement : null;
    // The element focused before focus entered the message, while it is there.
    let origin: HTMLElement | null = null;

    const onFocusIn = (event: FocusEvent) => {
      held = event.target as Element;
      const from = event.relatedTarget;
      // Focus moving inside, or arriving from nowhere (another window), keeps
      // the origin: leaving the message is what clears it.
      if (!(from instanceof HTMLElement) || isNowhere(from) || root.contains(from)) return;
      // An element in another dialog cannot take focus back.
      origin = from.closest("dialog") === root.closest("dialog") ? from : null;
    };
    const onFocusOut = (event: FocusEvent) => {
      const to = event.relatedTarget;
      if (to instanceof Node) {
        if (!root.contains(to)) held = origin = null;
        return;
      }
      // Focus to nothing: a blur, or (in Chromium) the focused node being
      // removed, which fires focusout while it is still connected. By the next
      // microtask a removed node is gone. When only the window lost focus, the
      // active element has not changed.
      const el = event.target as Element;
      queueMicrotask(() => {
        if (held === el && root.contains(el) && doc.activeElement !== el) held = origin = null;
      });
    };
    const usable = (el: HTMLElement | null) => (el?.isConnected && !el.matches(":disabled") ? el : null);
    const handBack = (departing: Element, reason: R | "control-removed", to: HTMLElement | null) =>
      handBackFocus({
        departing,
        candidates: [usable(to)],
        reason,
        onFocusReturn: latest.current ?? undefined,
      });

    const observer = new MutationObserver(() => {
      if (!held || root.contains(held)) return;
      const lost = held;
      held = null;
      // One microtask more, so that a part with its own hand-back, such as a
      // removed Tag, goes first.
      queueMicrotask(() => {
        if (!root.isConnected) return;
        handBack(lost, "control-removed", origin);
        if (!root.contains(doc.activeElement)) origin = null;
      });
    });

    root.addEventListener("focusin", onFocusIn);
    root.addEventListener("focusout", onFocusOut);
    observer.observe(root, { childList: true, subtree: true });
    // The cleanup runs while the message is still in the page, the microtask
    // after React has removed it. A message still connected then was not
    // removed (StrictMode's simulated unmount, or <Activity>).
    return () => {
      root.removeEventListener("focusin", onFocusIn);
      root.removeEventListener("focusout", onFocusOut);
      observer.disconnect();
      if (!root.contains(doc.activeElement)) return;
      const back = origin;
      queueMicrotask(() => {
        if (!root.isConnected) handBack(root, removed, back);
      });
    };
  }, [removed, latest]);

  return setRef;
}
