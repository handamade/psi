import type { KeyboardEvent, KeyboardEventHandler, PointerEvent, PointerEventHandler } from "react";

const SCALE = "--_psi-press-scale";
/** A pressed control loses a tenth of its size at most: 2px a side is a sixth of
 * a 24px button. */
const LEAST = 0.9;

function letGo(event: globalThis.PointerEvent): void {
  // A finger that is lifted leaves too, and the stylesheet springs that back.
  if (event.buttons === 0) return;
  (event.currentTarget as HTMLElement).style.setProperty(SCALE, "none");
}

/** D229: writes the `scale` a control takes while it is pressed; the stylesheet
 * applies it on `:active`. Each side comes in by `--psi-press-give`, the same for
 * a small control and a wide one. CSS cannot do it: it cannot read an element's own
 * width as a number.
 *
 * Where the control would move from under the pointer it does not give, because a
 * pointer that is no longer over it when it is let go does not click it. For the
 * same reason it lets go when the pointer slides off. */
export function startPress(el: HTMLElement, at?: { clientX: number; clientY: number }): void {
  const size = Math.max(el.offsetWidth, el.offsetHeight);
  // Nothing is laid out: jsdom, or a hidden control pressed by a script.
  if (size === 0) return;
  // The theme gate and utilities.css write it in px.
  const give = Number.parseFloat(getComputedStyle(el).getPropertyValue("--psi-press-give")) || 0;
  const scale = Math.max(LEAST, 1 - (2 * give) / size);
  let gives = scale < 1;
  if (gives && at) {
    // The place that will be under the pointer, and half a pixel more: asked of
    // the browser, because a round corner is not part of the control.
    const box = el.getBoundingClientRect();
    const from = (middle: number, point: number) =>
      middle + (point - middle) / scale + Math.sign(point - middle) / 2;
    const hit = (el.getRootNode() as Document | ShadowRoot).elementFromPoint(
      from(box.left + box.width / 2, at.clientX),
      from(box.top + box.height / 2, at.clientY),
    );
    gives = el.contains(hit);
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
