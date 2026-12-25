import { useLayoutEffect } from "react";
import type { RefObject } from "react";

function mark(region: HTMLElement | null) {
  const view = region?.ownerDocument.defaultView;
  if (!region || !view) return;
  // WebKit leaves the padding after the last toast out of a scroller's
  // `scrollHeight`, so a stack only that much too tall stopped scrolling (D218).
  const last = region.lastElementChild as HTMLElement | null;
  const end = last ? last.offsetTop + last.offsetHeight + (parseFloat(view.getComputedStyle(region).paddingBottom) || 0) : 0;
  region.toggleAttribute("data-psi-tall", Math.max(region.scrollHeight, end) > view.innerHeight);
}

/** Marks the region `data-psi-tall` while its toasts are taller than the window,
 * so that it scrolls (D207): CSS alone can count the toasts and not their lines.
 * Before the paint, and before ToastProvider brings a new toast into view. */
export function useTallStack(regionRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => mark(regionRef.current));
  useLayoutEffect(() => {
    const region = regionRef.current;
    const view = region?.ownerDocument.defaultView;
    if (!region || !view) return;
    // In the next frame: a scrollbar can narrow the toasts being observed.
    let frame = 0;
    const again = () => {
      view.cancelAnimationFrame(frame);
      frame = view.requestAnimationFrame(() => mark(region));
    };
    view.addEventListener("resize", again);
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(again);
    for (const half of region.children) observer?.observe(half);
    return () => {
      view.cancelAnimationFrame(frame);
      view.removeEventListener("resize", again);
      observer?.disconnect();
    };
  }, [regionRef]);
}
