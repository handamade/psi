import { useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

export const tabsIn = (list: HTMLElement) => Array.from(list.querySelectorAll<HTMLElement>("[data-psi-tab]"));
const selectedTab = (list: HTMLElement) => tabsIn(list).find((t) => t.getAttribute("aria-selected") === "true");

/** Scrolls the list, and only the list: `scrollIntoView` would move the page
 * too when a tab set mounts below the fold. */
function reveal(list: HTMLElement, tab = selectedTab(list)) {
  if (!tab || list.scrollWidth <= list.clientWidth) return;
  const box = list.getBoundingClientRect();
  const { left, right, width } = tab.getBoundingClientRect();
  // The stylesheet's scroll-padding, which the browser keeps clear too when a
  // tab takes focus: the arrow, and room for the next tab to peek out and be
  // clicked. A wide tab leaves less. Then half of it goes to each side, but the
  // end side, where the arrow is, keeps up to half the padding.
  const clear = Number.parseFloat(getComputedStyle(list).scrollPaddingInlineStart) || 0;
  const room = box.width - width;
  const atEnd = Math.min(clear, Math.max(room / 2, Math.min(room, clear / 2)));
  const atStart = Math.max(0, Math.min(clear, room - atEnd));
  const rtl = getComputedStyle(list).direction === "rtl";
  const [clearLeft, clearRight] = rtl ? [atEnd, atStart] : [atStart, atEnd];
  let by = Math.max(0, right - (box.right - clearRight));
  // Measured after the move above: a tab wider than the list shows its start.
  if (left - by < box.left + clearLeft) by = left - (box.left + clearLeft);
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

/** Whether the selected tab shows in full, or fills the list. */
function inView(list: HTMLElement) {
  const tab = selectedTab(list);
  if (!tab) return true;
  const box = list.getBoundingClientRect();
  const { left, right, width } = tab.getBoundingClientRect();
  return Math.min(right, box.right) - Math.max(left, box.left) >= Math.min(width, box.width) - 1;
}

/** D182: a horizontal tab list that does not fit scrolls sideways. This keeps
 * the selected tab in view: when the list mounts, when another tab becomes the
 * selected one, when the list changes width, and when tabs come, go or change
 * width. That last one leaves the list alone if the user has scrolled the
 * selected tab away, so a count that ticks does not pull it back. */
export function useTabListScroll(listRef: RefObject<HTMLElement | null>, enabled: boolean) {
  const sync = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!enabled || !list) return;
    const observed = new Set<Element>();
    let selected: string | undefined;
    let width = list.clientWidth;
    let held = true; // the selected tab was in view when the user last scrolled
    let own = list.scrollLeft; // where the list last scrolled itself to

    const settle = (moved: boolean) => {
      if (moved || held) {
        reveal(list);
        held = true;
        own = list.scrollLeft;
      }
      mark(list);
    };
    const onScroll = () => {
      // The event of the list's own scroll comes a frame late, when the labels
      // may have grown already: it says nothing about the user.
      if (Math.abs(list.scrollLeft - own) > 1) held = inView(list);
      mark(list);
    };
    list.addEventListener("scroll", onScroll, { passive: true });

    // A tab can take focus without being selected: a disabled one, or
    // focusTab(). The browser's own scroll is not enough, since Chromium leaves
    // a tab where it is once most of it shows, though the arrow covers the rest.
    const show = (event: Event) => {
      const tab = (event.target as Element).closest<HTMLElement>("[data-psi-tab]");
      if (!tab) return;
      reveal(list, tab);
      held = inView(list);
      own = list.scrollLeft;
      mark(list);
    };
    let byPointer = false;
    let away: EventTarget | null = null; // the focused tab, while the window is not
    const onMouseDown = () => {
      // The tabs must not move between the press and the click.
      byPointer = true;
      setTimeout(() => (byPointer = false));
    };
    const onFocusOut = (event: FocusEvent) => {
      away = document.activeElement === event.target ? event.target : null;
    };
    const onFocusIn = (event: FocusEvent) => {
      const back = away === event.target;
      away = null;
      if (!back && !byPointer) show(event);
    };
    list.addEventListener("mousedown", onMouseDown);
    list.addEventListener("focusout", onFocusOut);
    list.addEventListener("focusin", onFocusIn);
    list.addEventListener("click", show); // the selected tab too, whose click changes nothing

    // Each tab is watched too: a late web font or a longer label changes what
    // fits, and the list's own box stays the same.
    const sizes =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            const resized = width !== list.clientWidth;
            width = list.clientWidth;
            settle(resized);
          });
    sizes?.observe(list);

    // Reads layout only when the tabs or the selection changed.
    sync.current = () => {
      const tabs = tabsIn(list);
      let changed = false;
      for (const tab of tabs) {
        if (observed.has(tab)) continue;
        observed.add(tab);
        sizes?.observe(tab);
        changed = true;
      }
      for (const tab of observed) {
        if (tabs.includes(tab as HTMLElement)) continue;
        observed.delete(tab);
        sizes?.unobserve(tab);
        changed = true;
      }
      const now = selectedTab(list)?.dataset.value;
      const moved = now !== selected;
      selected = now;
      if (changed || moved) settle(moved);
    };
    // A component inside the list can add tabs without rendering the list.
    const children = new MutationObserver(() => sync.current?.());
    children.observe(list, { childList: true, subtree: true });

    return () => {
      list.removeEventListener("scroll", onScroll);
      list.removeEventListener("mousedown", onMouseDown);
      list.removeEventListener("focusout", onFocusOut);
      list.removeEventListener("focusin", onFocusIn);
      list.removeEventListener("click", show);
      sizes?.disconnect();
      children.disconnect();
      sync.current = null;
      delete list.dataset.overflow;
      list.removeAttribute("tabindex");
    };
  }, [listRef, enabled]);

  // No dependency list on purpose: the selection moves with the list's
  // children, which no value here names.
  useLayoutEffect(() => sync.current?.());
}
