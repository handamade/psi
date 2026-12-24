import { useEffect } from "react";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import styles from "./button-group.module.css";

export interface ButtonGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** `Button`, `IconButton`, `CopyButton` or `FileTrigger` children, or a
   * `Menu`, `Popover` or `Tooltip` around one. Each keeps its own `variant` and
   * `size`: give them all the same size. */
  children?: ReactNode;
  /** As wide as its container. The Buttons share the width evenly; an
   * `IconButton` stays square. @default false */
  fill?: boolean;
  /** The group's name, what its buttons act on: "Invoice", "Zoom". This or
   * `aria-labelledby` is needed: development builds warn without one. */
  "aria-label"?: string;
  /** Forwarded ref to the root element. */
  ref?: Ref<HTMLDivElement>;
}

/** Buttons that belong together, joined into one shape (D206): several actions
 * on one thing, or a split button, a `Button` beside a `Menu`. One accent per
 * group. A screen reader finds a named group, and each button is its own tab
 * stop. It does not wrap, so keep it to a few short labels; actions that only
 * stand near each other go in a `Toolbar`. It is for actions, not for a choice:
 * use `SegmentedControl` for one of two to four, `ChipGroup` for filters. */
export function ButtonGroup({ children, fill = false, className, ref, ...rest }: ButtonGroupProps) {
  const hasName = Boolean(rest["aria-label"] || rest["aria-labelledby"]);
  useEffect(() => {
    if (hasName || process.env.NODE_ENV === "production") return;
    console.warn("ButtonGroup: no accessible name. Pass aria-label, what the buttons act on, or aria-labelledby.");
  }, [hasName]);

  return (
    <div
      ref={ref}
      role="group"
      data-psi-button-group=""
      {...rest}
      className={[styles.group, fill ? styles.fill : undefined, className].filter(Boolean).join(" ")}
    >
      {children}
    </div>
  );
}
