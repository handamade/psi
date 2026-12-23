import { useRef } from "react";
import type { MouseEvent, RefObject } from "react";
import { tabsIn } from "./useTabListScroll.js";

/** A click this soon after a press on the arrow, and this near to it, is the
 * rest of a double press. The browser's own click count would not do: WebKit
 * counts every tap as the first. */
const REPEAT_MS = 500;
const REPEAT_PX = 24;

/** How far to scroll so that the first tab the end cuts off, or hides, comes
 * to the start, clear of the fade there. A fixed distance could step over a
 * tab. The arrow and each fade are `unit` wide. */
function nextStop(list: HTMLElement, rtl: boolean, unit: number) {
  const box = list.getBoundingClientRect();
  for (const tab of tabsIn(list)) {
    const { left, right, width } = tab.getBoundingClientRect();
    const start = rtl ? box.right - right : left - box.left;
    if (start + width <= box.width - 2 * unit + 1) continue;
    // Clear of the arrow too, which is there if this turns out to be the end.
    const fits = width <= box.width - 4 * unit;
    const by = start - (fits ? 2 * unit : unit);
    if (by > (fits ? 1 : unit)) return by;
    break; // as good as there already, and too wide to show whole
  }
  return list.clientWidth / 2;
}

/** D182: the arrow over a tab list that scrolls. For the pointer only: the
 * keyboard already reaches every tab. The stylesheet decides, from the list's
 * `data-overflow`, whether it shows and at which end. */
export function useTabListArrow(listRef: RefObject<HTMLElement | null>) {
  const arrowRef = useRef<HTMLDivElement | null>(null);
  const pressed = useRef<{ time: number; x: number; y: number } | null>(null);
  const dropped = useRef(false); // the mousedown, so its click goes too, however late

  const note = (event: MouseEvent) => {
    pressed.current = { time: event.timeStamp, x: event.clientX, y: event.clientY };
  };

  const scroll = () => {
    const list = listRef.current;
    if (!list) return;
    const rtl = getComputedStyle(list).direction === "rtl";
    // Back is to the very start: a page back would stop in the middle, where
    // the one arrow points forward again, and the first tabs would be out of
    // its reach.
    const by = list.dataset.overflow === "start" ? -list.scrollWidth : nextStop(list, rtl, arrowRef.current?.offsetWidth ?? 0);
    list.scrollBy({
      left: rtl ? -by : by, // scrollLeft falls to the left
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };

  // At the end the arrow leaves, and a tab is under the pointer. The rest of a
  // double press must not select it, or give it focus.
  const guard = (event: MouseEvent) => {
    const last = pressed.current;
    const held = dropped.current && event.type === "click" && event.detail > 0; // 0 is a key
    dropped.current = false;
    if (!last || arrowRef.current?.contains(event.target as Node)) return;
    const repeat =
      event.timeStamp - last.time <= REPEAT_MS &&
      Math.hypot(event.clientX - last.x, event.clientY - last.y) <= REPEAT_PX;
    if (!repeat && !held) return;
    if (event.type === "click") note(event); // a third press counts from here
    else dropped.current = true;
    event.preventDefault();
    event.stopPropagation();
  };

  return {
    boxProps: { onMouseDownCapture: guard, onClickCapture: guard },
    arrowProps: {
      ref: arrowRef,
      // Focus stays where it is, on a tab for example.
      onMouseDown: (event: MouseEvent) => event.preventDefault(),
      onClick: (event: MouseEvent) => {
        note(event);
        scroll();
      },
    },
  };
}
