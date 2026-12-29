import type { MarkKind } from "../internal/mark/useTravellingMark.js";
import { isOpaque } from "../internal/mark/way.js";
import styles from "./segmented.module.css";

/** The pill of the selected segment on its way to another (D230).
 *
 * It is a picture of the whole track with every label in the selected colours, and a
 * clip in the pill's shape moves over it. So a letter is in the selected colour where
 * the pill is and in the other one where it is not, however strong a theme makes the
 * pill, and nothing is scaled: the ends stay round and the ring stays one line wide.
 * The ring is what the inner clip leaves of the outer one. */
export const segmentMark: MarkKind = {
  items: "[data-psi-segment]",
  chosen: '[data-psi-segment]:is([aria-checked="true"], [aria-selected="true"])',
  attributes: ["aria-checked", "aria-selected"],
  stand: (item) => {
    const { left, right, top, width } = item.getBoundingClientRect();
    return width === 0 ? null : { start: left, end: right, across: top };
  },
  element: () => {
    const ring = document.createElement("span");
    ring.className = styles.mark;
    ring.inert = true;
    const face = document.createElement("span");
    face.className = styles.markFace;
    ring.append(face);
    return ring;
  },
  draw: ({ row, element, item, scale, whole, signal }) => {
    const face = element.firstElementChild as HTMLElement;
    // The labels under the picture must not show through it.
    if (!isOpaque(getComputedStyle(face).backgroundColor)) return null;

    const px = (n: number) => `${n / scale}px`;
    // WebKit moves a clipped box to whole pixels, and the clip with it: put it there.
    const { left, right, top, bottom } = element.getBoundingClientRect();
    const origin = { left: whole(left), right: whole(right), top: whole(top), bottom: whole(bottom) };
    const width = origin.right - origin.left;
    Object.assign(element.style, {
      left: px(origin.left - left),
      right: "auto",
      top: px(origin.top - top),
      bottom: "auto",
      width: px(width),
      height: px(origin.bottom - origin.top),
    });
    const copies = Array.from(row.querySelectorAll<HTMLElement>("[data-psi-segment]"), (segment) => {
      const box = segment.getBoundingClientRect();
      const copy = segment.cloneNode(true) as HTMLElement;
      for (const { name } of Array.from(copy.attributes)) if (name !== "class") copy.removeAttribute(name);
      for (const named of copy.querySelectorAll("[id]")) named.removeAttribute("id");
      copy.classList.add(styles.copy!);
      copy.tabIndex = -1;
      Object.assign(copy.style, {
        left: px(box.left - origin.left),
        top: px(box.top - origin.top),
        width: px(box.width),
        height: px(box.height),
      });
      copy.toggleAttribute("data-disabled", segment.getAttribute("aria-disabled") === "true");
      return { copy, segment };
    });
    face.append(...copies.map(({ copy }) => copy));
    // The focus ring is under the picture, and can move while the pill is on its way.
    const showFocus = () => {
      for (const { copy, segment } of copies) copy.toggleAttribute("data-focus", segment.matches(":focus-visible"));
    };
    showFocus();
    row.addEventListener("focusin", showFocus, { signal });
    row.addEventListener("focusout", showFocus, { signal });

    const box = item.getBoundingClientRect();
    const height = box.height / scale;
    const above = (whole(box.top) - origin.top) / scale;
    const below = (origin.bottom - whole(box.bottom)) / scale;
    const across = width / scale;
    const before = (origin.left - left) / scale;
    const line = Number.parseFloat(getComputedStyle(face).scrollMarginTop) || 0;
    const radius = Math.min(Number.parseFloat(getComputedStyle(item).borderTopLeftRadius) || 0, height / 2);
    const pill = (start: number, end: number, by: number) =>
      `inset(${above + by}px ${across - end + before + by}px ${below + by}px ${start - before + by}px round ${Math.max(0, radius - by)}px)`;

    return [
      { element, look: ({ start, end }) => ({ clipPath: pill(start, end, 0) }) },
      { element: face, look: ({ start, end }) => ({ clipPath: pill(start, end, line) }) },
    ];
  },
};
