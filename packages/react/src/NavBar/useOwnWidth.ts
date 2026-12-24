import { useLayoutEffect } from "react";
import type { RefObject } from "react";

/** D189's width, under which a brand and two buttons stop fitting. */
const SMALL = 320;

/** Marks the bar `data-psi-small` while it is narrower than 320px itself, in a
 * wide window too (D207). A container query would need the bar to be a size
 * container, which takes no width from its content. */
export function useOwnWidth(barRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar || typeof ResizeObserver === "undefined") return;
    const mark = () => bar.toggleAttribute("data-psi-small", bar.offsetWidth > 0 && bar.offsetWidth < SMALL);
    mark();
    const observer = new ResizeObserver(mark);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [barRef]);
}
