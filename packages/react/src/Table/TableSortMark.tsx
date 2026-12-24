import type { HTMLAttributes, Ref } from "react";
import styles from "./table.module.css";

export interface TableSortMarkProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** The way the column is sorted. Without it, the two-way mark of a column
   * that can be sorted and is not. */
  direction?: "asc" | "desc";
  /** The one way the column can be sorted, when it is one way only (D200): the
   * mark of a column that is not sorted then has one arrow, not two. No effect
   * with `direction`. */
  only?: "asc" | "desc";
  className?: string;
  /** Forwarded ref to the `<span>`. */
  ref?: Ref<HTMLSpanElement>;
}

/** The arrow `TableHeaderCell` draws on a sortable column (D181), for a header
 * whose sort is yours: several columns at once, a grid library, a server. Put
 * it after the label in your own `<button>`, and set `aria-sort` on the
 * `TableHeaderCell`: the mark is `aria-hidden` and says nothing by itself. It is
 * one size in every state, so a label never moves when its column is sorted.
 * For the position in a sort of several columns, put the number beside it, as
 * `Table` does with `sorts` (D200). */
export function TableSortMark({ direction, only, className, ref, ...rest }: TableSortMarkProps) {
  return (
    <span
      {...rest}
      ref={ref}
      className={[styles.sortIndicator, className].filter(Boolean).join(" ")}
      aria-hidden="true"
      data-mark={direction ?? (only ? `only-${only}` : "both")}
      data-active={direction !== undefined || undefined}
    >
      {/* Private inline SVGs in currentColor (D126), the stroke conventions of src/icons. */}
      <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        {direction === undefined && only && <polyline points={only === "asc" ? "7 14.5 12 9.5 17 14.5" : "7 9.5 12 14.5 17 9.5"} />}
        {direction === undefined && !only && (
          <>
            <polyline points="7 9 12 4 17 9" />
            <polyline points="7 15 12 20 17 15" />
          </>
        )}
        {direction === "asc" && (
          <>
            <line x1="12" y1="19" x2="12" y2="5" />
            <polyline points="5 12 12 5 19 12" />
          </>
        )}
        {direction === "desc" && (
          <>
            <line x1="12" y1="5" x2="12" y2="19" />
            <polyline points="19 12 12 19 5 12" />
          </>
        )}
      </svg>
    </span>
  );
}
