import { useCallback, useLayoutEffect } from "react";
import type { RefObject } from "react";

const HEIGHT = "--_psi-textarea-height";

const browserGrows = () => typeof CSS !== "undefined" && CSS.supports?.("field-sizing", "content");

/** Sets a growing Textarea's height where the browser has no `field-sizing`
 * (D199). The text is measured in a copy of the field, laid out beside it and
 * taken out again before anything is drawn. Collapsing the field itself to
 * measure it would shorten the page for a moment, and a page scrolled to its end
 * would jump. The CSS holds the height between `rows` and `maxRows`.
 *
 * Runs after every render, on a change of width, and when the caller says so:
 * typing in an uncontrolled field may render nothing. */
export function useGrowFallback(ref: RefObject<HTMLTextAreaElement | null>, enabled: boolean): () => void {
  const fit = useCallback(() => {
    const el = ref.current;
    if (!el || browserGrows()) return;
    const copy = el.cloneNode() as HTMLTextAreaElement;
    for (const name of ["id", "name", "autofocus", "aria-describedby"]) copy.removeAttribute(name);
    copy.setAttribute("aria-hidden", "true");
    copy.tabIndex = -1;
    copy.value = el.value || el.placeholder;
    Object.assign(copy.style, {
      position: "absolute",
      visibility: "hidden",
      overflow: "hidden",
      width: `${el.offsetWidth}px`,
      height: "0",
      minHeight: "0",
      maxHeight: "none",
    });
    el.after(copy);
    const text = copy.scrollHeight;
    copy.remove();
    // Not laid out: the observer calls again once it is.
    if (text === 0) return;
    el.style.setProperty(HEIGHT, `${text + el.offsetHeight - el.clientHeight}px`);
  }, [ref]);

  useLayoutEffect(() => {
    if (enabled) fit();
  });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!enabled || !el || browserGrows()) return;
    let width = el.offsetWidth;
    let frame = 0;
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => {
      if (el.offsetWidth === width) return;
      width = el.offsetWidth;
      // Not now: a new height of what it observes is reported as a loop.
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    });
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(frame);
      el.style.removeProperty(HEIGHT);
    };
  }, [enabled, fit, ref]);

  return useCallback(() => {
    if (enabled) fit();
  }, [enabled, fit]);
}
