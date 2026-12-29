import type { MarkKind } from "../internal/mark/useTravellingMark.js";
import styles from "./tabs.module.css";

const isVertical = (element: HTMLElement) => element.dataset.orientation === "vertical";

/** The line under, or beside, the selected tab, on its way to another (D230). It is
 * flat, so it can be scaled along the row. */
export const tabMark: MarkKind = {
  items: "[data-psi-tab]",
  chosen: '[data-psi-tab][aria-selected="true"]',
  attributes: ["aria-selected"],
  stand: (item) => {
    const { left, right, top, bottom, width, height } = item.getBoundingClientRect();
    if (width === 0 && height === 0) return null;
    return isVertical(item) ? { start: top, end: bottom, across: left } : { start: left, end: right, across: bottom };
  },
  element: (list) => {
    const line = document.createElement("span");
    line.className = styles.mark;
    line.dataset.orientation = list.dataset.orientation;
    return line;
  },
  draw: ({ element, to }) => {
    const vertical = isVertical(element);
    const length = to.end - to.start;
    if (length <= 0) return null;
    element.style[vertical ? "height" : "width"] = `${length}px`;
    return [
      {
        element,
        look: ({ start, end }) => {
          const share = Math.max(0, end - start) / length;
          return vertical
            ? { translate: `0px ${start}px`, scale: `1 ${share}` }
            : { translate: `${start}px 0px`, scale: `${share} 1` };
        },
      },
    ];
  },
};
