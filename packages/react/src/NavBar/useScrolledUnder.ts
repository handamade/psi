import { useLayoutEffect } from "react";
import type { RefObject } from "react";
import { hostOf } from "../internal/hostOf.js";

const scrolls = (el: Element) => /^(auto|scroll)$/.test(getComputedStyle(el).overflowY);

/** What moves under the bar (D213): the box its `position: sticky` holds to, or
 * the `main` of the AppShell it is the header of. */
function scrollerOf(bar: Element): Element | null {
  const doc = bar.ownerDocument;
  const out = (el: Element) => el.parentElement ?? hostOf(el);
  for (let el = out(bar); el && el !== doc.body && el !== doc.documentElement; el = out(el)) {
    if (scrolls(el)) return el;
    // The header stands beside main and not in it, so main is not above it here.
    if (el.hasAttribute("data-psi-app-shell")) return el.querySelector(":scope > main");
  }
  // The window takes the body's overflow for its own, unless the root has one.
  if (scrolls(doc.body) && getComputedStyle(doc.documentElement).overflowY !== "visible") return doc.body;
  return doc.scrollingElement;
}

/** Marks the bar `data-psi-scrolled` while content has scrolled under it. On the
 * element and not in state: a scroll must not render the app's bar again. */
export function useScrolledUnder(barRef: RefObject<HTMLElement | null>, on: boolean) {
  useLayoutEffect(() => {
    const bar = barRef.current;
    const view = bar?.ownerDocument.defaultView;
    if (!on || !bar || !view) return;
    const mark = () => bar.toggleAttribute("data-psi-scrolled", (scrollerOf(bar)?.scrollTop ?? 0) > 0);
    mark();
    // Captured: a box's scroll does not bubble. One in a shadow root does not
    // leave it either, so every root around the bar listens too.
    const roots = new Set<Node>([bar.ownerDocument]);
    for (let el: Element | null = bar; el; el = hostOf(el)) roots.add(el.getRootNode());
    for (const root of roots) root.addEventListener("scroll", mark, { capture: true, passive: true });
    // Another width can make another box the one that scrolls.
    view.addEventListener("resize", mark);
    return () => {
      for (const root of roots) root.removeEventListener("scroll", mark, { capture: true });
      view.removeEventListener("resize", mark);
      bar.removeAttribute("data-psi-scrolled");
    };
  }, [barRef, on]);
}
