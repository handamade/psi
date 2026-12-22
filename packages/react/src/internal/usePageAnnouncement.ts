import { useEffect, useRef, useState } from "react";
import { isFocusLost } from "./focus/focusReturn.js";

/** D182: what `Pagination` and `CursorPagination` put in their live region
 * once an arrow has changed the page. Focus stays on the arrow, whose name does
 * not change, so without this a screen reader says nothing.
 *
 * It waits for `page` to change, not for the press: the app may still be
 * loading. It stays silent when focus has gone elsewhere, because what took it
 * speaks for itself: a caption the app focuses, or the current page's button
 * (D127). `onBlur` on the nav clears the text, so no old page is left there to
 * read, as in Select. */
export function usePageAnnouncement(page: number | undefined, message: string) {
  const pressed = useRef<Element | null>(null);
  const [turnedBy, setTurnedBy] = useState<{ arrow: Element } | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    const arrow = pressed.current;
    pressed.current = null;
    setStatus("");
    setTurnedBy(arrow && { arrow });
  }, [page]);

  // A render later, when every effect of the page change has run, the app's
  // own focus move among them.
  useEffect(() => {
    if (turnedBy && isFocusLost(turnedBy.arrow)) setStatus(message);
    // The turn is the trigger; the message is read as it stands then.
  }, [turnedBy]);

  return {
    status,
    /** Call before the app's handler, with the arrow. */
    press: (arrow: Element) => {
      pressed.current = arrow;
    },
    onBlur: () => {
      pressed.current = null;
      setTurnedBy(null);
      setStatus("");
    },
  };
}
