import { useRef } from "react";
import type { ReactNode, Ref } from "react";
import { useTabsContext } from "./Tabs.js";
import { useTabsKeyboard } from "./useTabsKeyboard.js";
import { useTabListArrow } from "./useTabListArrow.js";
import { useTabListScroll } from "./useTabListScroll.js";
import { IconChevronRight } from "../icons/IconChevronRight.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { useTravellingMark } from "../internal/mark/useTravellingMark.js";
import { tabMark } from "./tabMark.js";
import styles from "./tabs.module.css";

export interface TabListProps {
  /**
   * Accessible name for the tab set. Declared here rather than inherited so
   * docgen keeps it in the manifest (D60) — a tablist without a name is
   * announced as an unlabelled group, and the prop would otherwise be
   * invisible to an agent reading the manifest.
   */
  "aria-label"?: string;
  /** One `Tab` per view. */
  children: ReactNode;
  /** Goes on the box around the list (D182), so a margin, `flex` or
   * `position: sticky` moves the list and its arrow together. Its `gap`
   * reaches the tabs; for every tab set, or in a theme, set `--psi-tabs-gap`
   * (D239). */
  className?: string;
  /** Forwarded ref to the tablist element. */
  ref?: Ref<HTMLDivElement>;
}

/** The `role="tablist"` container (D67). Owns the roving tabindex: the whole
 * list is one Tab stop, and the arrow keys move between tabs inside it.
 *
 * A horizontal list is always one row. When its tabs do not fit, it scrolls
 * sideways, keeps the selected tab in view, fades the end that hides tabs and
 * draws an arrow there that scrolls to them (D182). The arrow is for the
 * pointer only. Changed in 0.46.0: such a list used to wrap onto more rows, and its
 * rule was a `border-bottom`; to hide the rule, set
 * `--psi-tabs-list-border: transparent`. An element around `Tabs` that sizes
 * to its content, such as a flex or grid item, needs `min-width: 0` for the
 * list to scroll inside it.
 *
 * Changed in 0.47.0: in a right-to-left page Arrow Left moves to the next tab
 * and Arrow Right to the previous one.
 *
 * Changed in 0.51.0: the line of the selected tab travels to a new one (D230). It
 * was simply there. The selection, the focus and the panel change at once, as
 * before. For those 350ms the list holds an `aria-hidden` element more, so
 * count its tabs by role. To have it as it was, set
 * `--psi-motion-settle-duration: 0s` in CSS on the list or around it. */
export function TabList({ "aria-label": ariaLabel, children, className, ref }: TabListProps) {
  const { orientation, onValueChange } = useTabsContext("TabList");
  const innerRef = useRef<HTMLDivElement | null>(null);

  const setRef = useMergedRef(innerRef, ref);

  const handleKeyDown = useTabsKeyboard({ listRef: innerRef, orientation, onValueChange });
  useTabListScroll(innerRef, orientation === "horizontal");
  useTravellingMark(innerRef, tabMark);

  const { boxProps, arrowProps } = useTabListArrow(innerRef);

  return (
    <div
      {...boxProps}
      data-orientation={orientation}
      className={[styles.listBox, className].filter(Boolean).join(" ")}
      data-psi-tablist=""
    >
      {/* Lays out the list and the arrow, whatever `display` the class sets. */}
      <div className={styles.listFrame}>
        <div
          ref={setRef}
          role="tablist"
          aria-label={ariaLabel}
          aria-orientation={orientation}
          data-orientation={orientation}
          className={styles.list}
          onKeyDown={handleKeyDown}
        >
          {children}
        </div>
        {/* Always here: the stylesheet shows it while the list overflows. */}
        <div {...arrowProps} aria-hidden="true" className={styles.arrow} data-psi-tablist-arrow>
          <IconChevronRight size={16} />
        </div>
      </div>
    </div>
  );
}
