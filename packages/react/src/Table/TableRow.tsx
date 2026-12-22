import { useCallback, useContext, useId, useMemo, useState, useSyncExternalStore } from "react";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import styles from "./table.module.css";
import { TableRowContext, TableRowsContext, TableStoreContext } from "./TableContext.js";
import { TableRowSelectionCell } from "./TableSelectionCell.js";

export interface TableRowProps extends Omit<HTMLAttributes<HTMLTableRowElement>, "children"> {
  /** Stable identity for selection. Required for selectable tables (D62). */
  rowId?: string;
  /** Accessible name for this row's selection checkbox; wins over the
   * default, `Table`'s `selectRowLabel` followed by the row header or the
   * row's position (D128). */
  selectLabel?: string;
  /** The row's cells. */
  children: ReactNode;
  className?: string;
  /** Forwarded ref to the `<tr>`. */
  ref?: Ref<HTMLTableRowElement>;
}

/** `<tr>`. `rowId` is the key the `selected` set holds. A row renders only
 * when something about it changes: its own props, its own selection, or the
 * table's row settings. Selecting another row, sorting, or the table
 * rendering again does not reach it, so a row component of your own wrapped
 * in `memo` skips the work (D172). Such a component may take the row's id under
 * any name: the row registers itself with the table (D181). */
export function TableRow({ rowId, selectLabel, children, className, ref, ...rest }: TableRowProps) {
  const { selectable } = useContext(TableRowsContext);
  const store = useContext(TableStoreContext);
  // Subscribes to one boolean, this row's own (D172).
  const readSelected = useCallback(() => rowId !== undefined && store.isSelected(rowId), [store, rowId]);
  const isSelected = useSyncExternalStore(store.subscribe, readSelected, readSelected);
  // The row header registers its id here, so the row's checkbox can be
  // labelled by it (D128). Offered only in a selectable table, so no other
  // table's row headers gain ids.
  const offeredHeaderId = useId();
  const [headerId, setHeaderId] = useState<string | undefined>(undefined);
  const rowContext = useMemo(() => ({ offeredHeaderId, registerHeader: setHeaderId }), [offeredHeaderId]);
  const row = (
    <tr
      {...rest}
      ref={ref}
      className={[styles.row, className].filter(Boolean).join(" ")}
      data-row-id={rowId}
      data-selected={isSelected || undefined}
    >
      {selectable && rowId !== undefined && (
        <TableRowSelectionCell rowId={rowId} selected={isSelected} selectLabel={selectLabel} headerId={headerId} />
      )}
      {children}
    </tr>
  );
  return selectable ? <TableRowContext.Provider value={rowContext}>{row}</TableRowContext.Provider> : row;
}
