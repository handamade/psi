import { useEffect } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, KeyboardEventHandler, RefObject } from "react";
import { useLatestRef } from "../focus/focusReturn.js";
import { isComposing } from "../isComposing.js";

/** The Escapes that dismissed a hint. */
const hintEscapes = new WeakSet<Event>();

/** True for an Escape that a hint prevented because it dismissed it (D186). */
export const isHintEscape = (event: Event) => hintEscapes.has(event);

/** Runs a caller's `onKeyDown` and says whether the key is still the control's
 * to act on: not when the caller prevented it. An Escape that a hint prevented
 * first still is (D186), so there the call itself is watched. */
export function passKeyToCaller<T extends Element>(
  event: ReactKeyboardEvent<T>,
  onKeyDown: KeyboardEventHandler<T> | undefined,
) {
  if (!isHintEscape(event.nativeEvent)) {
    onKeyDown?.(event);
    return !event.defaultPrevented;
  }
  let vetoed = false;
  const preventDefault = event.preventDefault;
  event.preventDefault = () => {
    vetoed = true;
    preventDefault.call(event);
  };
  onKeyDown?.(event);
  event.preventDefault = preventDefault;
  return !vetoed;
}

interface Options {
  /** Any element of the hint: its document is the one listened on. */
  ref: RefObject<HTMLElement | null>;
  /** The hint is showing, and Escape dismisses it. */
  active: boolean;
  onEscape: () => void;
}

/** Escape for a hint that shows without holding focus (WCAG 1.4.13, D186).
 *
 * In the capture phase on the document, so before React's handlers: a Dialog
 * acts on Escape in React's `onKeyDown`, which has run by the time a bubbling
 * document listener does. The key is prevented, which a Dialog (and the
 * browser's own dialog) reads as "not for you", so it stays open until the next.
 *
 * Prevented, not stopped: a hint can show because the pointer rests somewhere
 * while the keyboard works in an open Menu or Combobox, and that popup must
 * still close on the first Escape.
 *
 * It does not ask whether the key was already prevented: with two hints showing
 * (one by focus, one by hover), the one key dismisses both. */
export function useEscapeToDismiss({ ref, active, onEscape }: Options) {
  const onEscapeRef = useLatestRef(onEscape);

  useEffect(() => {
    if (!active) return;
    const doc = ref.current?.ownerDocument ?? document;
    const onKeyDown = (event: KeyboardEvent) => {
      // An Escape that cancels a composition belongs to the input method.
      if (event.key !== "Escape" || isComposing(event)) return;
      event.preventDefault();
      hintEscapes.add(event);
      onEscapeRef.current();
    };
    doc.addEventListener("keydown", onKeyDown, true);
    return () => doc.removeEventListener("keydown", onKeyDown, true);
  }, [active, ref, onEscapeRef]);
}
