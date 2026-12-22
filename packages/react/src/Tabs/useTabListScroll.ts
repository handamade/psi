import { useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

/** Kept clear beside the selected tab, so the next one peeks out and can be
 * clicked. The stylesheet's scroll-padding-inline is the same 32px, for the
 * browser's own scroll when a tab takes focus. */
const CLEAR_PX = 32;

const tabsIn = (list: HTMLElement) => Array.from(list.querySelectorAll<HTMLElement>("[data-psi-tab]"));

/** Scrolls the list, and only the list: `scrollIntoView` would move the page
 * too when a tab set mounts below the fold. */
function reveal(list: HTMLElement) {
  const tab = tabsIn(list).find((t) => t.getAttribute("aria-selected") === "true");
  if (!tab || list.scrollWidth <= list.clientWidth) return;
  const box = list.getBoundingClientRect();
  const { left, right } = tab.getBoundingClientRect();
  let by = Math.max(0, right - (box.right - CLEAR_PX));
  // Measured after the move above: a tab wider than the list shows its start.
  if (left - by < box.left + CLEAR_PX) by = left - (box.left + CLEAR_PX);
  // The same sign in both directions of writing: scrollLeft falls to the left.
  if (by !== 0) list.scrollLeft += by;
}

/** Says on the element which ends hide tabs, for the stylesheet's fade. While
 * any does, the list leaves the tab order: Firefox puts a scroll container in
 * it, and the list has one stop, its tab (D67). Written to the DOM, not to
 * state: a scroll must not render the tabs. */
function mark(list: HTMLElement) {
  const hidden = list.scrollWidth - list.clientWidth;
  if (hidden <= 1) {
    delete list.dataset.overflow;
    list.removeAttribute("tabindex");
    return;
  }
  const at = Math.abs(list.scrollLeft); // negative in right-to-left text
  const start = at > 1;
  const end = at < hidden - 1;
  list.dataset.overflow = start && end ? "both" : start ? "start" : "end";
  list.tabIndex = -1;
}

/** D182: a horizontal tab list that does not fit scrolls sideways. This keeps
 * the selected tab in view when the list mounts, when another tab becomes the
 * selected one and when the list changes width, and nothing else moves it, so
 * a re-render never undoes the user's own scroll. */
export function useTabListScroll(listRef: RefObject<HTMLElement | null>, enabled: boolean) {
  const selected = useRef<string | undefined>(undefined);
  const observer = useRef<ResizeObserver | null>(null);
  const observed = useRef(new Set<Element>());

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!enabled || !list) return;
    const seen = observed.current;
    let width: number | undefined;
    const onScroll = () => mark(list);
    list.addEventListener("scroll", onScroll, { passive: true });
    if (typeof ResizeObserver !== "undefined") {
      observer.current = new ResizeObserver(() => {
        if (width !== list.clientWidth) reveal(list);
        width = list.clientWidth;
        mark(list);
      });
      observer.current.observe(list);
    }
    return () => {
      list.removeEventListener("scroll", onScroll);
      observer.current?.disconnect();
      observer.current = null;
      seen.clear();
      selected.current = undefined;
      delete list.dataset.overflow;
      list.removeAttribute("tabindex");
    };
  }, [listRef, enabled]);

  // No dependency list on purpose: tabs come and go, and the selection moves,
  // with the list's children, which no value here names. It reads layout only
  // when one of those changed.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!enabled || !list) return;
    const tabs = tabsIn(list);
    // Each tab is watched too: a late web font or a longer label changes what
    // fits, and the list's own box stays the same.
    const seen = observed.current;
    let changed = false;
    for (const tab of tabs) {
      if (seen.has(tab)) continue;
      seen.add(tab);
      observer.current?.observe(tab);
      changed = true;
    }
    for (const tab of seen) {
      if (tabs.includes(tab as HTMLElement)) continue;
      seen.delete(tab);
      observer.current?.unobserve(tab);
      changed = true;
    }
    const now = tabs.find((t) => t.getAttribute("aria-selected") === "true")?.dataset.value;
    if (now !== selected.current) {
      selected.current = now;
      reveal(list);
    }
    if (changed) mark(list);
  });
}
