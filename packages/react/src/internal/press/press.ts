import type { KeyboardEvent, KeyboardEventHandler, PointerEvent, PointerEventHandler } from "react";

const SCALE = "--_psi-press-scale";
/** A pressed control loses a tenth of its size at most: 2px a side is a sixth of
 * a 24px button. */
const LEAST = 0.9;

function letGo(event: Event): void {
  (event.currentTarget as HTMLElement).style.setProperty(SCALE, "none");
}

/** D229: writes the `scale` a control takes while it is pressed; the stylesheet
 * applies it on `:active`. Each side comes in by `--psi-press-give`, the same for
 * a small control and a wide one. CSS cannot do it: it cannot read an element's own
 * width as a number.
 *
 * With the pointer in the strip that would move away it does not give, because a
 * pointer that is no longer over the control when it is let go does not click it.
 * For the same reason it lets go at once when the pointer slides off. */
export function startPress(el: HTMLElement, at?: { clientX: number; clientY: number }): void {
  const size = Math.max(el.offsetWidth, el.offsetHeight);
  // Nothing is laid out: jsdom, or a hidden control pressed by a script.
  if (size === 0) return;
  // The theme gate and utilities.css write it in px.
  const give = Number.parseFloat(getComputedStyle(el).getPropertyValue("--psi-press-give")) || 0;
  const scale = Math.max(LEAST, 1 - (2 * give) / size);
  let gives = scale < 1;
  if (gives && at) {
    const box = el.getBoundingClientRect();
    const strip = (length: number) => (length * (1 - scale)) / 2 + 0.5;
    gives =
      Math.min(at.clientX - box.left, box.right - at.clientX) >= strip(box.width) &&
      Math.min(at.clientY - box.top, box.bottom - at.clientY) >= strip(box.height);
    // The same function each time, so a second press does not add a second one.
    if (gives) el.addEventListener("pointerleave", letGo, { once: true });
  }
  el.style.setProperty(SCALE, gives ? String(Number(scale.toFixed(4))) : "none");
}

export const pressOnPointer =
  <E extends HTMLElement>(own?: PointerEventHandler<E>) =>
  (event: PointerEvent<E>): void => {
    own?.(event);
    startPress(event.currentTarget, event);
  };

/** *Space* holds a button down, as a pointer does. *Enter* acts at once. */
export const pressOnSpace =
  <E extends HTMLElement>(own?: KeyboardEventHandler<E>) =>
  (event: KeyboardEvent<E>): void => {
    own?.(event);
    if (event.key === " ") startPress(event.currentTarget);
  };
