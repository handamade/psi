import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { FocusEvent } from "react";
import { isFocusLost } from "./focus/focusReturn.js";

/** D127: an arrow that disables itself on the first or last page would take
 * keyboard focus with it: the browser leaves it on a disabled button that draws
 * no ring and answers no key, or drops it to the body. So when the arrow that
 * had focus is disabled by the page change, focus moves to `landing`. Only from
 * the arrow that had focus at the press (a pointer click in Safari focuses
 * nothing), and only while focus is still on it or nowhere (D147): a user who
 * has moved on, or an app that sent focus to a caption, is left alone.
 *
 * D200: while `busy` nothing of this happens, because the page is not there yet
 * and the arrow is busy rather than disabled. It happens when `busy` ends, and
 * then for any arrow focus was on: the others can take focus while a page loads.
 *
 * It acts a render after the change, when an app that sets `busy` from an effect
 * has set it. A layout effect asks for that render, so React does it, and the
 * app's effects before it, in the same task: a Dialog or a Popover around the
 * pager rescues lost focus from the next frame on and must find it placed. Call this before
 * `usePageAnnouncement`, which stays silent when focus has left the arrow.
 *
 * `shown` changes when the arrows' ends may have. */
export function useEndFocus(busy: boolean, shown: string, landing: (ended: HTMLButtonElement) => HTMLElement | null | undefined) {
  const pressed = useRef<HTMLElement | null>(null);
  const held = useRef<HTMLElement | null>(null);
  const waited = useRef(false);
  const [turn, setTurn] = useState(0);

  useLayoutEffect(() => {
    if (busy) waited.current = true;
    else if (pressed.current || waited.current) setTurn((n) => n + 1);
  }, [shown, busy]);

  useEffect(() => {
    if (turn === 0 || busy) return;
    const arrows = [pressed.current, waited.current ? held.current : null];
    pressed.current = null;
    waited.current = false;
    const ended = arrows.find((el): el is HTMLButtonElement => el instanceof HTMLButtonElement && el.disabled && isFocusLost(el));
    if (ended) landing(ended)?.focus();
    // The turn is the trigger; the rest is read as it stands then.
  }, [turn]);

  return {
    /** Call before the app's handler, with the arrow. */
    press: (arrow: HTMLElement) => {
      pressed.current = arrow === document.activeElement ? arrow : null;
    },
    onFocus: (event: FocusEvent<HTMLElement>) => {
      held.current = event.target;
    },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      // Leaving while a page loads is the user's own move. A window that loses
      // focus keeps its active element, and is no such move.
      if (!busy || event.currentTarget.contains(event.relatedTarget) || event.target === document.activeElement) return;
      pressed.current = null;
      held.current = null;
    },
  };
}
