import { useEffect, useRef, useState } from "react";
import type { FocusEvent, RefObject } from "react";
import type { useVoice } from "./announcer/AnnouncerContext.js";
import { isFocusLost } from "./focus/focusReturn.js";

/** D182: what `Pagination` and `CursorPagination` put in their live region
 * once an arrow has changed the page, or hand to the PsiProvider (D180). Focus
 * stays on the arrow, whose name does not change, so without this a screen
 * reader says nothing.
 *
 * It waits for `page` to change, not for the press: the app may still be
 * loading. From a press on it says each new page, once, until focus leaves the
 * pager or a page number is pressed: two quick presses can bring two pages, and
 * an app may have no page for a moment before the new one is there. It stays
 * silent when focus has gone elsewhere, because what took it speaks for itself:
 * a caption the app focuses, or the current page's button (D127). `onBlur` on
 * the nav clears the text, so no old page is left there to read, as in Select.
 *
 * `within` is for a pager none of whose buttons names the page: focus anywhere
 * in it counts as still on the arrow, so the last page is said when D127 moves
 * focus to the other direction. `page` is undefined while there is none. */
export function usePageAnnouncement(
  voice: ReturnType<typeof useVoice>,
  page: number | undefined,
  message: string,
  within?: RefObject<HTMLElement | null>,
) {
  const pressed = useRef<Element | null>(null);
  const known = useRef(page); // the page last said, or shown at the press
  const [turn, setTurn] = useState<{ arrow: Element } | null>(null);
  const [status, setText] = useState("");
  const setStatus = (text: string) => {
    setText(text);
    voice.say(text);
  };
  const release = () => {
    pressed.current = null;
    setTurn(null);
    setStatus("");
  };

  useEffect(() => {
    if (page === undefined) return setStatus("");
    if (page === known.current) return;
    setStatus("");
    const arrow = pressed.current;
    if (!arrow) known.current = page;
    setTurn(arrow && { arrow });
  }, [page]);

  // A render later, when every effect of the page change has run, the app's
  // own focus move among them.
  useEffect(() => {
    // No page: the app emptied its data just now, and nothing has been said.
    if (!turn || page === undefined || page === known.current) return;
    known.current = page;
    if (isFocusLost(turn.arrow) || within?.current?.contains(document.activeElement)) setStatus(message);
    else pressed.current = null;
    // The turn is the trigger; the message is read as it stands then.
  }, [turn]);

  return {
    status,
    /** Call before the app's handler, with the arrow. */
    press: (arrow: Element) => {
      pressed.current = arrow;
      if (page !== undefined) known.current = page;
    },
    /** Call when a page number is pressed: its own name is the page. */
    release,
    onBlur: (event: FocusEvent<HTMLElement>) => {
      if (!within?.current?.contains(event.relatedTarget)) release();
    },
  };
}
