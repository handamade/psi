import { useCallback, useLayoutEffect, useRef } from "react";
import type { Ref, RefCallback } from "react";
import { useMergedRef } from "../useMergedRef.js";

/** By its method, not its class: an element of another window has a class of its
 * own there, and a link that is a class component gives its instance. */
const isElement = (node: HTMLElement | null): node is HTMLElement => typeof node?.matches === "function";

/** For a part whose disabled router's link is another element than the live one:
 * the focus, and the tab stop the keyboard gave it, are handed from the old
 * element to the new (D211 in `Tab`, D227 in `MenuItem`). Give the ref it returns
 * to each element the part can be. It fills `ref`, and `own`, the link's own.
 *
 * React clears a ref just before it removes the element, which is the last
 * moment the old one has the focus. */
export function useKeptFocus<T extends HTMLElement>(ref: Ref<T> | undefined, own?: Ref<T> | undefined): RefCallback<T> {
  const node = useRef<T | null>(null);
  const fill = useMergedRef(node, ref, own);
  const left = useRef<{ tabIndex: number } | null>(null);
  const setRef = useCallback(
    (el: T | null) => {
      const leave = () => {
        const old = node.current;
        left.current = isElement(old) && old.matches(":focus") ? { tabIndex: old.tabIndex } : null;
      };
      // A link that merges refs of its own may drop the cleanup, as React
      // Router's does, and call with null.
      if (!el) {
        leave();
        fill(null as unknown as T);
        return;
      }
      const clear = fill(el);
      return () => {
        leave();
        clear?.();
      };
    },
    [fill],
  );
  useLayoutEffect(() => {
    const lost = left.current;
    left.current = null;
    const el = node.current;
    if (!lost || !isElement(el) || el.ownerDocument.activeElement !== el.ownerDocument.body) return;
    el.tabIndex = lost.tabIndex;
    el.focus({ preventScroll: true });
  });
  return setRef;
}
