import { useCallback, useContext, useId, useMemo, useState, useSyncExternalStore } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from "react";
import styles from "./table.module.css";
import { ROW_EXPANDED, ROW_SELECTED, TableListedRowContext, TableRowContext, TableRowsContext, TableStoreContext } from "./TableContext.js";
import { TableDetailRow, TableRowExpandCell, hasDetail } from "./TableDetail.js";
import { TableRowSelectionCell } from "./TableSelectionCell.js";

export interface TableRowProps extends Omit<HTMLAttributes<HTMLTableRowElement>, "children"> {
  /** Stable identity for selection and for open rows. Required in a
   * `selectable` or `expandable` table (D62). In a table with `rows` it is the id the
   * row was drawn by, without being passed (D221). */
  rowId?: string;
  /** How deep the row is among rows in groups, from 1: a row of a group is at 2
   * (D221). It indents the row's first cell, and in a `grid` a screen reader hears
   * it. In a table with `rows` it is worked out from the list. */
  level?: number;
  /** Accessible name for this row's selection checkbox; wins over the
   * default, `Table`'s `selectRowLabel` followed by the row header or the
   * row's position (D128). */
  selectLabel?: string;
  /** What the row opens to, in an `expandable` table (D200): a
   * `DescriptionList`, a list, a `TableContainer` with a table of its own. It
   * takes a line across every column under the row, and is rendered only while
   * the row is open, so keep what it must not forget in your own state. Without it
   * the row has no button. It does not widen the columns: what may be wider than
   * the table goes in a `TableContainer`. A cell with a `rowSpan` over several body
   * rows does not work with it: the detail comes between those rows. */
  detail?: ReactNode;
  /** The row's cells. */
  children: ReactNode;
  className?: string;
  /** Forwarded ref to the `<tr>`. */
  ref?: Ref<HTMLTableRowElement>;
}

/** `<tr>`. `rowId` is the key the `selected` and `expanded` sets hold. A row
 * renders only when something about it changes: its own props, its own selection,
 * its opening, or the table's row settings. Selecting another row, sorting, or the table
 * rendering again does not reach it, so a row component of your own wrapped
 * in `memo` skips the work (D172). Such a component may take the row's id under
 * any name: the row registers itself with the table (D181).
 *
 * An open row is two `<tr>`s (D200): its own, with `data-expanded`, and one after
 * it with `data-psi-table-detail`. The other props land on the first. */
export function TableRow({ rowId: ownId, level: ownLevel, selectLabel, detail, children, className, style, ref, ...rest }: TableRowProps) {
  const { selectable, expandable, grid, tree } = useContext(TableRowsContext);
  const listed = useContext(TableListedRowContext);
  const rowId = ownId ?? listed?.id;
  const level = ownLevel ?? listed?.level;
  const deep = level !== undefined && level > 1;
  const store = useContext(TableStoreContext);
  // Subscribes to one number, this row's own state (D172, D200).
  const readState = useCallback(() => (rowId === undefined ? 0 : store.rowState(rowId)), [store, rowId]);
  const state = useSyncExternalStore(store.subscribe, readState, readState);
  const isSelected = (state & ROW_SELECTED) !== 0;
  const detailed = expandable && rowId !== undefined && hasDetail(detail);
  const isOpen = detailed && (state & ROW_EXPANDED) !== 0;
  // The row header registers its id here, so the row's checkbox can be
  // labelled by it (D128), and its open button (D200). Offered only then, so no other
  // table's row headers gain ids.
  const offeredHeaderId = useId();
  const [headerId, setHeaderId] = useState<string | undefined>(undefined);
  const rowContext = useMemo(() => ({ offeredHeaderId, registerHeader: setHeaderId }), [offeredHeaderId]);
  const detailId = `${offeredHeaderId}-detail`;
  const row = (
    <tr
      {...(grid && selectable && rowId !== undefined && { "aria-selected": isSelected })}
      {...(tree && level !== undefined && { "aria-level": level })}
      {...rest}
      {...(listed && { "aria-rowindex": listed.place, "aria-posinset": listed.position, "aria-setsize": listed.setSize })}
      ref={ref}
      className={[styles.row, isOpen && styles.rowOpen, deep && styles.deep, className].filter(Boolean).join(" ")}
      style={deep ? ({ "--_psi-table-level": level, ...style } as CSSProperties) : style}
      data-row-id={rowId}
      data-selected={isSelected || undefined}
      {...(isOpen && { "data-expanded": "" })}
    >
      {selectable && rowId !== undefined && (
        <TableRowSelectionCell rowId={rowId} selected={isSelected} selectLabel={selectLabel} headerId={headerId} />
      )}
      {expandable && rowId !== undefined && (
        <TableRowExpandCell rowId={rowId} detailed={detailed} open={isOpen} detailId={detailId} headerId={headerId} />
      )}
      {children}
    </tr>
  );
  const own = selectable || expandable ? <TableRowContext.Provider value={rowContext}>{row}</TableRowContext.Provider> : row;
  if (!expandable) return own;
  return (
    <>
      {own}
      {isOpen && (
        <TableDetailRow id={detailId} cells={children} leads={selectable ? 2 : 1}>
          {detail}
        </TableDetailRow>
      )}
    </>
  );
}
