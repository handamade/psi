type Box = Pick<DOMRect, "left" | "top" | "right" | "bottom" | "width" | "height">;

/** On a panel that closes with no movement: it has nothing left to stand beside.
 * A Dialog's word for the same (D201). */
const STILL = "data-psi-still";

/** px within which an edge of the panel and one of its control are the same edge:
 * a panel's own margin along the control is 4px, a submenu starts 5px above its item. */
const SAME_EDGE = 8;

/** Where a panel starts on one axis. A share of its size at an edge, so that a
 * panel that grows while it opens still stands on it. */
function originAlong(start: number, end: number, controlStart: number, controlEnd: number): string {
  if (start >= controlEnd) return "0%";
  if (end <= controlStart) return "100%";
  const sharesStart = Math.abs(start - controlStart) <= SAME_EDGE;
  const sharesEnd = Math.abs(end - controlEnd) <= SAME_EDGE;
  if (sharesStart !== sharesEnd) return sharesStart ? "0%" : "100%";
  const middle = (controlStart + controlEnd) / 2 - start;
  return `${Math.max(0, Math.min(middle, end - start))}px`;
}

/** The point of a panel that touches its control, as a `transform-origin`: the
 * side that faces it, and on that side the edge they share, or the middle of the
 * control when they share both or none (D231). It reads the page's own left and
 * right, so a flipped panel, right-to-left and a submenu are no case apart. */
export const originBeside = (panel: Box, control: Box): string =>
  `${originAlong(panel.left, panel.right, control.left, control.right)} ${originAlong(panel.top, panel.bottom, control.top, control.bottom)}`;

/** The box of a panel as it is laid out, not as it is drawn while it opens or
 * closes, when it is smaller (D231).
 *
 * Chromium can give the box without the scale although the style names one: at the
 * very start, and for the whole movement of a panel that one of CSS's fallbacks
 * placed (measured in Chromium 149; the picture is right). So `offsetWidth`, which
 * no scale changes but which is rounded, says which of the two this is. */
export function layoutRect(el: HTMLElement): Box {
  const { left, top, width, height, right, bottom } = el.getBoundingClientRect();
  const drawn = { left, top, right, bottom, width, height };
  const style = getComputedStyle(el);
  const scale = Number.parseFloat(style.scale);
  if (!(scale > 0) || scale === 1) return drawn;
  const ratio = width > height ? width / el.offsetWidth : height / el.offsetHeight;
  if (Math.abs(ratio - 1) <= Math.abs(ratio - scale)) return drawn;
  const [x = 0, y = 0] = style.transformOrigin.split(" ").map((part) => Number.parseFloat(part) || 0);
  const at = { left: left - x * (1 - scale), top: top - y * (1 - scale), width: width / scale, height: height / scale };
  return { ...at, right: at.left + at.width, bottom: at.top + at.height };
}

/** Makes a panel that is showing grow from, and shrink to, its control (D231).
 * CSS does not say which of its fallbacks placed the panel, so it is measured.
 * On the element's own style, not in a custom property: that one would have the
 * style of everything in the panel worked out again. */
export function aimAt(panel: HTMLElement, control: HTMLElement) {
  const box = layoutRect(panel);
  if (box.width === 0 || box.height === 0) return;
  const beside = control.getBoundingClientRect();
  const gone = beside.width === 0 || beside.height === 0;
  if (panel.hasAttribute(STILL) !== gone) panel.toggleAttribute(STILL, gone);
  if (!gone) panel.style.transformOrigin = originBeside(box, beside);
}
