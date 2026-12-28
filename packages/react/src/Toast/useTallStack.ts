import { useLayoutEffect } from "react";
import type { RefObject } from "react";

/** Read from the layout, not from `scrollHeight`: that counts a toast that is still on its way in (D232). */
export function markTall(region: HTMLElement | null) {
  const view = region?.ownerDocument.defaultView;
  if (!region || !view) return;
  // With the padding after the last toast, which WebKit leaves out of a scroller (D218).
  const last = region.lastElementChild as HTMLElement | null;
  const end = last ? last.offsetTop + last.offsetHeight + (parseFloat(view.getComputedStyle(region).paddingBottom) || 0) : 0;
  const tall = end > view.innerHeight;
  region.toggleAttribute("data-psi-tall", tall);
  // Nothing to scroll to, though a covered toast reaches past the edge (D232).
  region.toggleAttribute("data-psi-fits", end > 0 && !tall);
}

/** Marks the region `data-psi-tall` while its toasts are taller than the window,
 * so that it scrolls (D207): CSS alone can count the toasts and not their lines.
 * Before the paint, and before ToastProvider brings a new toast into view. */
export function useTallStack(regionRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => markTall(regionRef.current));
  useLayoutEffect(() => {
    const region = regionRef.current;
    const view = region?.ownerDocument.defaultView;
    if (!region || !view) return;
    // In the next frame: a scrollbar can narrow the toasts being observed.
    let frame = 0;
    const again = () => {
      view.cancelAnimationFrame(frame);
      frame = view.requestAnimationFrame(() => markTall(region));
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
