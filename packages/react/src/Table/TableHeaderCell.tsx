import { useContext } from "react";
import type { ReactNode, Ref, ThHTMLAttributes } from "react";
import styles from "./table.module.css";
import { TableContext, TableStoreContext } from "./TableContext.js";
import { TableSortMark } from "./TableSortMark.js";

export interface TableHeaderCellProps extends Omit<ThHTMLAttributes<HTMLTableCellElement>, "children"> {
  /** Sort key this column emits. Enables the sort control when the table is `sortable`. */
  sortKey?: string;
  /** The column's width: a number is px, a string any CSS length or
   * percentage (`"30%"`), padding and border included (D181). Exact with
   * `<Table layout="fixed">`, which reads it from the first header row only. In
   * the auto layout it is a request, and content that does not fit widens the
   * column. With a grouped header, put the widths in a
   * `<colgroup>` instead; in a selectable table start it with an empty `<col />`,
   * which is the checkbox column's. */
  width?: number | string;
  /** The column's sort, when `Table` does not sort it: no `sortable`, or no
   * `sortKey`. Draw the arrow with `TableSortMark`. On a column `Table` sorts,
   * its own value wins. Changed in 0.46.0: yours was always dropped (D181). */
  "aria-sort"?: "none" | "ascending" | "descending" | "other";
  /** Right-aligns and renders tabular figures (D62). */
  numeric?: boolean;
  /** Header label. */
  children?: ReactNode;
  className?: string;
  /** Forwarded ref to the `<th>`. */
  ref?: Ref<HTMLTableCellElement>;
}

/** `<th scope="col">`, in the heading font (D195). `aria-sort` belongs on the th, never on the inner
 * button — assistive tech reads the sort state from the column header. The
 * element carries `data-psi-table-header-cell`, a stable hook (D181). */
export function TableHeaderCell({
  sortKey,
  width,
  "aria-sort": ownAriaSort,
  numeric,
  children,
  className,
  style,
  ref,
  ...rest
}: TableHeaderCellProps) {
  const { sortable, sort } = useContext(TableContext);
  const store = useContext(TableStoreContext);
  const isSortable = sortable && sortKey !== undefined;
  const isActive = isSortable && sort?.key === sortKey;
  const ariaSort = !isSortable
    ? ownAriaSort
    : isActive
      ? sort!.direction === "asc"
        ? "ascending"
        : "descending"
      : "none";

  const activate = () => {
    if (!sortKey) return;
    const direction = isActive && sort!.direction === "asc" ? "desc" : "asc";
    store.sortChange({ key: sortKey, direction });
  };

  return (
    <th
      {...rest}
      ref={ref}
      scope="col"
      style={width === undefined ? style : { width, ...style }}
      className={[styles.headerCell, className].filter(Boolean).join(" ")}
      data-numeric={numeric || undefined}
      data-psi-table-header-cell=""
      aria-sort={ariaSort}
    >
      {isSortable ? (
        <button type="button" className={styles.sortButton} onClick={activate}>
          {children}
          <TableSortMark direction={isActive ? sort!.direction : undefined} />
        </button>
      ) : (
        children
      )}
    </th>
  );
}
