import { useRef } from "react";
import type { MouseEvent, RefObject } from "react";

/** D182: the arrow over a tab list that scrolls. For the pointer only: the
 * keyboard already reaches every tab. The stylesheet decides, from the list's
 * `data-overflow`, whether it shows and at which end. */
export function useTabListArrow(listRef: RefObject<HTMLElement | null>) {
  const arrowRef = useRef<HTMLDivElement | null>(null);
  const pressed = useRef(false); // the last click but the present one was on the arrow

  const page = () => {
    const list = listRef.current;
    if (!list) return;
    const { direction, scrollPaddingInlineStart } = getComputedStyle(list);
    // Forward by less than the visible width: what stays clear at both ends,
    // so a tab cut off at one end comes out whole at the other. Back to the
    // very start: a page back would stop in the middle, where the one arrow
    // points forward again, and the first tabs would be out of its reach.
    const clear = Number.parseFloat(scrollPaddingInlineStart) || 0;
    const back = list.dataset.overflow === "start";
    const by = back ? list.scrollWidth : Math.max(list.clientWidth - 2 * clear, list.clientWidth / 2);
    list.scrollBy({
      left: back === (direction === "rtl") ? by : -by, // scrollLeft falls to the left
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };

  // At the end the arrow leaves, and a tab is under the pointer. The rest of a
  // double click must not select it, or give it focus.
  const guard = (event: MouseEvent) => {
    if (event.detail < 2) {
      if (event.type === "mousedown") pressed.current = false;
    } else if (pressed.current && !arrowRef.current?.contains(event.target as Node)) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  return {
    boxProps: { onMouseDownCapture: guard, onClickCapture: guard },
    arrowProps: {
      ref: arrowRef,
      // Focus stays where it is, on a tab for example.
      onMouseDown: (event: MouseEvent) => event.preventDefault(),
      onClick: () => {
        pressed.current = true;
        page();
      },
    },
  };
}
