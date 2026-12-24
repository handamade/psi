import type { HTMLAttributes, Ref } from "react";
import styles from "./divider.module.css";

export interface DividerProps extends Omit<HTMLAttributes<HTMLHRElement>, "children"> {
  /** `horizontal` between things in a column, as wide as the column; `vertical`
   * between things in a row, as tall as the row. @default "horizontal" */
  orientation?: "horizontal" | "vertical";
  /** Leave the line out of what a screen reader finds, when it only repeats what
   * the headings or the spacing around it already say. @default false */
  decorative?: boolean;
  /** Forwarded ref to the `<hr>`. */
  ref?: Ref<HTMLHRElement>;
}

/** A hairline between two groups of content (D206), in a column or, with
 * `orientation="vertical"`, in a row. It has no space of its own: the parent's
 * gap (`Stack`, `Toolbar`) sets it. A screen reader finds a separator, unless it
 * is `decorative`. Spacing or a heading often separates enough without a line.
 * In a `Menu`, use `MenuSeparator`; `Panel`, `Card` and `Table` draw their own
 * lines. */
export function Divider({ orientation = "horizontal", decorative = false, className, ref, ...rest }: DividerProps) {
  const vertical = orientation === "vertical";
  return (
    <hr
      ref={ref}
      role={decorative ? "none" : undefined}
      aria-orientation={vertical && !decorative ? "vertical" : undefined}
      {...rest}
      className={[vertical ? styles.vertical : styles.horizontal, className].filter(Boolean).join(" ")}
    />
  );
}
