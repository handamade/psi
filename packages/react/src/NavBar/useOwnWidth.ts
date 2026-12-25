import { useLayoutEffect } from "react";
import type { RefObject } from "react";

/** D189's width, under which a brand and two buttons stop fitting. */
const SMALL = 320;
/** The sm breakpoint, under which a long brand may wrap beside centred links (D213). */
const NARROW = 560;

/** Marks the bar `data-psi-small` while it is narrower than 320px itself, in a
 * wide window too (D207), and `data-psi-narrow` under 560px (D213). A container query would need the bar to be a size
 * container, which takes no width from its content. */
export function useOwnWidth(barRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar || typeof ResizeObserver === "undefined") return;
    const mark = () => {
      const width = bar.offsetWidth;
      bar.toggleAttribute("data-psi-small", width > 0 && width < SMALL);
      bar.toggleAttribute("data-psi-narrow", width > 0 && width < NARROW);
    };
    mark();
    // In the next frame: the mark changes the bar's own height, and a change
    // made while the observer reports is an error on the window.
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(mark);
    });
    observer.observe(bar);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [barRef]);
}
