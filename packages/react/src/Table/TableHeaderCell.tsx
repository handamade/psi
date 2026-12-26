import { useContext, useId } from "react";
import type { ReactNode, Ref, ThHTMLAttributes } from "react";
import styles from "./table.module.css";
import { TableContext, TableStoreContext } from "./TableContext.js";
import { TableSortMark } from "./TableSortMark.js";
import { useFormat } from "../PsiProvider/useFormat.js";

export interface TableHeaderCellProps extends Omit<ThHTMLAttributes<HTMLTableCellElement>, "children"> {
  /** Sort key this column emits. Enables the sort control when the table is `sortable`.
   * Any string is a key, an empty one too: leave it out for a column that does not
   * sort. Changed in 0.48.0: a press on a header with an empty `sortKey` is reported;
   * it did nothing before. */
  sortKey?: string;
  /** The directions this column can be sorted in, in the order presses ask for
   * them (D200): `["asc"]` for a column your data sorts one way only,
   * `["desc", "asc"]` to start with the newest first. With one direction the
   * unsorted mark has one arrow, and a press never asks for the other; once the
   * column is sorted, and unless the table has `onSortClear` or `sorts`, a press
   * does nothing and the button is `aria-disabled`. @default ["asc", "desc"] */
  sortDirections?: readonly ("asc" | "desc")[];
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

type Direction = "asc" | "desc";
const BOTH: readonly Direction[] = ["asc", "desc"];

/** What a press asks for: a direction, null to leave the sort, or undefined for
 * nothing. A sort in a direction the column does not offer goes to its first. */
function nextDirection(offered: readonly Direction[], now: Direction | undefined, clears: boolean): Direction | null | undefined {
  const at = now === undefined ? -1 : offered.indexOf(now);
  if (at + 1 < offered.length) return offered[at + 1];
  if (clears) return null;
  return offered.length > 1 ? offered[0] : undefined;
}

/** `<th scope="col">`, in the heading font (D195). `aria-sort` belongs on the th, never on the inner
 * button — assistive tech reads the sort state from the column header. The
 * element carries `data-psi-table-header-cell`, a stable hook (D181). */
export function TableHeaderCell({
  sortKey,
  sortDirections,
  width,
  "aria-sort": ownAriaSort,
  numeric,
  children,
  className,
  style,
  ref,
  ...rest
}: TableHeaderCellProps) {
  const { sortable, sorts, multiSort, sortClears, sortOrderLabel } = useContext(TableContext);
  const store = useContext(TableStoreContext);
  const { format } = useFormat();
  const orderId = useId();
  const isSortable = sortable && sortKey !== undefined;
  const at = isSortable ? sorts.findIndex((s) => s.key === sortKey) : -1;
  const direction = sorts[at]?.direction;
  // ARIA asks for aria-sort on one header at a time, so with several sorted
  // columns the first has it. "none" on the others would be false.
  const ariaSort = !isSortable
    ? ownAriaSort
    : direction === undefined
      ? "none"
      : at > 0
        ? undefined
        : direction === "asc"
          ? "ascending"
          : "descending";

  const offered = sortDirections?.length ? sortDirections : BOTH;
  const next = nextDirection(offered, direction, sortClears);
  const ordered = direction !== undefined && sorts.length > 1;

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
        <>
          <button
            type="button"
            className={styles.sortButton}
            aria-disabled={next === undefined || undefined}
            aria-describedby={ordered ? orderId : undefined}
            onClick={next === undefined ? undefined : () => store.sortBy(sortKey, next)}
          >
            {children}
            <TableSortMark direction={direction} only={offered.length === 1 ? offered[0] : undefined} />
            {/* There in every state, so a label does not move when the number comes. */}
            {multiSort && (
              <span className={styles.sortPosition} aria-hidden="true">
                {ordered && format(at + 1, { kind: "count", notation: "standard" })}
              </span>
            )}
          </button>
          {/* A description, and hidden: in the name it would be read with every
              cell of the column. */}
          {ordered && (
            <span id={orderId} hidden>
              {sortOrderLabel(at + 1, sorts.length, direction)}
            </span>
          )}
        </>
      ) : (
        children
      )}
    </th>
  );
}
