import { useEffect, useRef, useState } from "react";
import type { FocusEvent, RefObject } from "react";
import type { useVoice } from "./announcer/AnnouncerContext.js";
import { isFocusLost } from "./focus/focusReturn.js";

/** D182: what `Pagination` and `CursorPagination` put in their live region
 * once an arrow has changed the page, or hand to the PsiProvider (D180). Focus stays on the arrow, whose name does
 * not change, so without this a screen reader says nothing.
 *
 * It waits for `page` to change, not for the press: the app may still be
 * loading. It stays silent when focus has gone elsewhere, because what took it
 * speaks for itself: a caption the app focuses, or the current page's button
 * (D127). `onBlur` on the nav clears the text, so no old page is left there to
 * read, as in Select.
 *
 * `within` is for a pager none of whose buttons names the page: focus anywhere
 * in it counts as still on the arrow, so the last page is said when D127 moves
 * focus to the other direction. `page` is undefined while there is none; the
 * press then waits for the next one. */
export function usePageAnnouncement(
  voice: ReturnType<typeof useVoice>,
  page: number | undefined,
  message: string,
  within?: RefObject<HTMLElement | null>,
) {
  const pressed = useRef<Element | null>(null);
  const [turnedBy, setTurnedBy] = useState<{ arrow: Element } | null>(null);
  const [status, setText] = useState("");
  const setStatus = (text: string) => {
    setText(text);
    voice.say(text);
  };

  useEffect(() => {
    if (page === undefined) return setStatus("");
    const arrow = pressed.current;
    pressed.current = null;
    setStatus("");
    setTurnedBy(arrow && { arrow });
  }, [page]);

  // A render later, when every effect of the page change has run, the app's
  // own focus move among them.
  useEffect(() => {
    if (!turnedBy) return;
    if (isFocusLost(turnedBy.arrow) || within?.current?.contains(document.activeElement)) setStatus(message);
    // The turn is the trigger; the message is read as it stands then.
  }, [turnedBy]);

  return {
    status,
    /** Call before the app's handler, with the arrow. */
    press: (arrow: Element) => {
      pressed.current = arrow;
    },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      if (within?.current?.contains(event.relatedTarget)) return;
      pressed.current = null;
      setTurnedBy(null);
      setStatus("");
    },
  };
}
