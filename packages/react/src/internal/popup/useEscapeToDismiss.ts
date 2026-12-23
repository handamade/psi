import { useEffect } from "react";
import type { RefObject } from "react";
import { useLatestRef } from "../focus/focusReturn.js";

interface Options {
  /** Any element of the hint: its document is the one listened on. */
  ref: RefObject<HTMLElement | null>;
  /** The hint is showing, and Escape dismisses it. */
  active: boolean;
  onEscape: () => void;
  /** True to dismiss the hint and leave the key to what is under it. */
  passOn?: () => boolean;
}

/** Escape for a hint that shows without holding focus (WCAG 1.4.13, D186).
 *
 * In the capture phase on the document, so before React's handlers and every
 * other listener: a Dialog acts on Escape in React's `onKeyDown`, which has run
 * by the time a bubbling document listener does. The key is prevented and
 * stopped, so it closes the hint alone and the next one reaches the Dialog.
 *
 * It does not ask whether the key was already prevented: with two hints showing
 * (one by focus, one by hover), the one key dismisses both. */
export function useEscapeToDismiss({ ref, active, onEscape, passOn }: Options) {
  const onEscapeRef = useLatestRef(onEscape);
  const passOnRef = useLatestRef(passOn);

  useEffect(() => {
    if (!active) return;
    const doc = ref.current?.ownerDocument ?? document;
    const onKeyDown = (event: KeyboardEvent) => {
      // An Escape that cancels a composition belongs to the input method.
      if (event.key !== "Escape" || event.isComposing) return;
      if (!passOnRef.current?.()) {
        event.preventDefault();
        event.stopPropagation();
      }
      onEscapeRef.current();
    };
    doc.addEventListener("keydown", onKeyDown, true);
    return () => doc.removeEventListener("keydown", onKeyDown, true);
  }, [active, ref, onEscapeRef, passOnRef]);
}
