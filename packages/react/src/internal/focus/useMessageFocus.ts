// packages/react/src/internal/focus/useMessageFocus.ts
import { useCallback, useInsertionEffect, useLayoutEffect, useRef } from "react";
import type { Ref, RefCallback } from "react";
import { handBackFocus, isNowhere, useLatestRef, wasDeclined } from "./focusReturn.js";
import type { FocusReturnEvent } from "./focusReturn.js";

interface Options<R extends string> {
  /** The consumer's ref to the message's root. */
  ref: Ref<HTMLElement> | undefined;
  /** The reason when the whole message goes. */
  removed: R;
  onFocusReturn: ((event: FocusReturnEvent<R | "control-removed">) => void) | undefined;
}

/** For each message's root, the elements focused before focus entered it, the
 * latest first: one outside, and if that is in another message, what came
 * before that one, and so on. At most one per message. */
const originsOf = new WeakMap<Node, readonly HTMLElement[]>();

/** Set while a message hands focus to an element: what else it had. The focus
 * event has no relatedTarget then, because the focused node is gone. */
let handedOn: readonly HTMLElement[] = [];

/** `from`, then the origins of the message it is in, if any. */
function originsThrough(from: Element | null): HTMLElement[] {
  if (!(from instanceof HTMLElement) || isNowhere(from)) return [];
  let node: Node | null = from;
  while (node && !originsOf.has(node)) node = node.parentNode;
  return [from, ...(node ? originsOf.get(node)! : [])];
}

/** Whether focus can go to it: in the page, enabled, shown and not inert. */
const usable = (el: HTMLElement) =>
  el.isConnected && !el.matches(":disabled") && !el.closest("[inert]") && (el.checkVisibility?.({ visibilityProperty: true }) ?? true);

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

  // A ref, `autoFocus` or an effect may focus the message as it mounts, before
  // the listeners below are there. This runs before all of them.
  const before = useRef<Element | null>(null);
  useInsertionEffect(() => {
    before.current = document.activeElement;
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const doc = root.ownerDocument;
    // An element in another dialog cannot take focus back.
    const dialog = root.closest("dialog");
    const setOrigins = (els: readonly HTMLElement[]) =>
      originsOf.set(root, els.filter((el) => el.isConnected && !root.contains(el) && el.closest("dialog") === dialog));
    // The element in the message that holds focus, while it does.
    let held: Element | null = root.contains(doc.activeElement) ? doc.activeElement : null;
    // Focus left for another dialog, such as one the action opened, which gives
    // it back when it closes.
    let lent = false;
    setOrigins(held ? originsThrough(before.current) : []);

    const onFocusIn = (event: FocusEvent) => {
      const from = event.relatedTarget as Element | null;
      const entered = held === null && !lent;
      held = event.target as Element;
      lent = false;
      if (root.contains(from)) return;
      if (!isNowhere(from)) {
        // Back from a dialog: what came before the message has not changed.
        if (from!.closest("dialog") === dialog) setOrigins(originsThrough(from));
      } else if (entered) setOrigins(handedOn);
      // Else the window has focus again, and nothing else changed.
    };
    const onFocusOut = (event: FocusEvent) => {
      const to = event.relatedTarget;
      if (to instanceof Element) {
        if (root.contains(to)) return;
        held = null;
        lent = to.closest("dialog") !== dialog;
        return;
      }
      // Focus to nothing: a blur, or (in Chromium) the focused node being
      // removed, which fires focusout while it is still connected. By the next
      // microtask a removed node is gone. When only the window lost focus, the
      // active element has not changed.
      const el = event.target as Element;
      queueMicrotask(() => {
        if (held === el && root.contains(el) && doc.activeElement !== el) held = null;
      });
    };
    const handBack = (departing: Element, reason: R | "control-removed") => {
      if (wasDeclined(departing)) return;
      const candidates = originsOf.get(root)!.filter(usable);
      handedOn = candidates;
      try {
        handBackFocus({ departing, candidates, reason, onFocusReturn: latest.current ?? undefined });
      } finally {
        handedOn = [];
      }
    };

    const observer = new MutationObserver(() => {
      if (!held || root.contains(held)) return;
      const lost = held;
      held = null;
      // One microtask more, so that a part with its own hand-back, such as a
      // removed Tag, goes first.
      queueMicrotask(() => {
        if (root.isConnected) handBack(lost, "control-removed");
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
      queueMicrotask(() => {
        if (!root.isConnected) handBack(root, removed);
      });
    };
  }, [removed, latest]);

  return setRef;
}
