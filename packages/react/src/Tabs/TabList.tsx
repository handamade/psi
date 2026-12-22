import { useRef } from "react";
import type { ReactNode, Ref } from "react";
import { useTabsContext } from "./Tabs.js";
import { useTabsKeyboard } from "./useTabsKeyboard.js";
import { useTabListScroll } from "./useTabListScroll.js";
import { useMergedRef } from "../internal/useMergedRef.js";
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
  className?: string;
  /** Forwarded ref to the tablist element. */
  ref?: Ref<HTMLDivElement>;
}

/** The `role="tablist"` container (D67). Owns the roving tabindex: the whole
 * list is one Tab stop, and the arrow keys move between tabs inside it.
 *
 * A horizontal list is always one row. When its tabs do not fit, it scrolls
 * sideways, keeps the selected tab in view and fades the end that hides tabs
 * (D182). Changed in 0.46.0: such a list used to wrap onto more rows, and its
 * rule was a `border-bottom`; to hide the rule, set
 * `--psi-tabs-list-border: transparent`. An element around `Tabs` that sizes
 * to its content, such as a flex or grid item, needs `min-width: 0` for the
 * list to scroll inside it. */
export function TabList({ "aria-label": ariaLabel, children, className, ref }: TabListProps) {
  const { orientation, onValueChange } = useTabsContext("TabList");
  const innerRef = useRef<HTMLDivElement | null>(null);

  const setRef = useMergedRef(innerRef, ref);

  const handleKeyDown = useTabsKeyboard({ listRef: innerRef, orientation, onValueChange });
  useTabListScroll(innerRef, orientation === "horizontal");

  return (
    <div
      ref={setRef}
      role="tablist"
      aria-label={ariaLabel}
      aria-orientation={orientation}
      data-orientation={orientation}
      className={[styles.list, className].filter(Boolean).join(" ")}
      onKeyDown={handleKeyDown}
    >
      {children}
    </div>
  );
}
