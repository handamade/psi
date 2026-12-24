import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { fitPath, isCut } from "./fitPath.js";

interface Options {
  navRef: RefObject<HTMLElement | null>;
  listRef: RefObject<HTMLOListElement | null>;
  moreRef: RefObject<HTMLButtonElement | null>;
  /** How many levels the path has. */
  count: number;
}

const LEVEL = "data-psi-breadcrumb-level";
const levelOf = (el: Element | null) => {
  const li = el?.closest(`[${LEVEL}]`);
  return li ? Number(li.getAttribute(LEVEL)) : -1;
};

/** Measures a path and says how many of its levels go behind the "…" button
 * (D204). Where nothing has a size, as in jsdom, `measured` stays false and the
 * whole path shows. */
export function useFittedPath({ navRef, listRef, moreRef, count }: Options) {
  const [measured, setMeasured] = useState(false);
  const [cut, setCut] = useState(0);
  /** Where focus goes once the new cut is drawn. */
  const focusNext = useRef<"more" | "level" | null>(null);

  const measure = useCallback(() => {
    const nav = navRef.current;
    const list = listRef.current;
    const box = nav && getComputedStyle(nav);
    const room = box ? nav.clientWidth - (parseFloat(box.paddingLeft) || 0) - (parseFloat(box.paddingRight) || 0) : 0;
    if (!nav || !list || room <= 0) return;
    if (!measured) {
      // The button has to be there to have a width.
      setMeasured(true);
      return;
    }

    // Everything at its own width for a moment, the hidden levels too.
    list.dataset.measuring = "";
    // A Dialog that scales up as it opens scales these, and not `room`.
    const scale = nav.offsetWidth > 0 ? nav.getBoundingClientRect().width / nav.offsetWidth || 1 : 1;
    const widths = new Array<number>(count).fill(0);
    let more = 0;
    for (const li of list.children) {
      const width = li.getBoundingClientRect().width / scale;
      if (li.hasAttribute(LEVEL)) widths[levelOf(li)] += width;
      else more = width;
    }
    delete list.dataset.measuring;
    const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
    // The width it asks for stays that of the whole path: otherwise, in a row
    // that sizes to its content, it would never have room to grow back.
    const natural = widths.reduce((sum, width) => sum + width + gap, -gap);
    list.style.setProperty("--_psi-breadcrumb-natural", `${Math.ceil(natural)}px`);

    const next = fitPath({ widths, more, gap, room });
    if (next === cut) return;
    const focused = nav.ownerDocument.activeElement;
    if (nav.contains(focused)) {
      const level = levelOf(focused);
      if (level >= 0) focusNext.current = isCut(level, next, count) ? "more" : null;
      else if (next === 0) focusNext.current = "level";
    }
    setCut(next);
  }, [navRef, listRef, measured, count, cut]);

  // After every render: a level's name may have changed.
  useLayoutEffect(measure);

  const lastCut = useRef(cut);
  useLayoutEffect(() => {
    const was = lastCut.current;
    lastCut.current = cut;
    const to = focusNext.current;
    focusNext.current = null;
    if (to === "more") moreRef.current?.focus();
    if (to === "level") {
      const back = Array.from(listRef.current?.children ?? []).filter((li) => isCut(levelOf(li), was, count));
      back.map((li) => li.querySelector("a")).find((link) => link !== null)?.focus();
    }
  }, [cut, count, moreRef, listRef]);

  const measureRef = useRef(measure);
  useLayoutEffect(() => {
    measureRef.current = measure;
  }, [measure]);
  // The room, and a level that changes its own width, as when a font arrives.
  useEffect(() => {
    if (typeof ResizeObserver === "undefined" || !navRef.current) return;
    const observer = new ResizeObserver(() => measureRef.current());
    observer.observe(navRef.current);
    for (const li of listRef.current?.children ?? []) observer.observe(li);
    return () => observer.disconnect();
  }, [navRef, listRef, count, measured, cut]);

  return { measured, cut: Math.min(cut, Math.max(0, count - 1)) };
}
