import { useCallback, useContext, useId, useSyncExternalStore } from "react";
import styles from "./table.module.css";
import { Checkbox } from "../Checkbox/Checkbox.js";
import { TableContext, TableRowsContext, TableStoreContext } from "./TableContext.js";

/** Per-row selection checkbox. Internal — not exported from index.ts.
 * Its name, most specific first (D128): the row's `selectLabel`; then
 * `selectRowLabel` followed by the row header, by `aria-labelledby` naming the
 * checkbox itself and that cell, so it follows the cell's content; then
 * `selectRowLabel` followed by the row's 1-based position among the rows
 * Table reads. Never the raw rowId. */
export function TableRowSelectionCell({
  rowId,
  selected,
  selectLabel,
  headerId,
}: {
  rowId: string;
  /** The row's own selection, which TableRow already subscribes to. */
  selected: boolean;
  selectLabel?: string;
  headerId?: string;
}) {
  const { selectRowLabel } = useContext(TableRowsContext);
  const store = useContext(TableStoreContext);
  const ownId = useId();
  const byHeader = selectLabel === undefined && headerId !== undefined;
  // The position names the checkbox only when nothing better does, so only
  // then does this cell listen for it: a row named by its header does not
  // render when rows above it come or go (D172).
  const readPosition = useCallback(
    () => (selectLabel === undefined && !byHeader ? store.positionOf(rowId) : 0),
    [store, rowId, selectLabel, byHeader],
  );
  const position = useSyncExternalStore(store.subscribe, readPosition, readPosition);
  const label =
    selectLabel ?? (byHeader || position === 0 ? selectRowLabel : `${selectRowLabel} ${position}`);
  return (
    <td className={`${styles.cell} ${styles.selectCell}`}>
      <Checkbox
        id={ownId}
        aria-label={label}
        aria-labelledby={byHeader ? `${ownId} ${headerId}` : undefined}
        checked={selected}
        onChange={() => store.toggle(rowId)}
      />
    </td>
  );
}

/** Select-all header checkbox, indeterminate on a partial selection. */
export function TableSelectAllCell() {
  const { selectAllLabel } = useContext(TableContext);
  const store = useContext(TableStoreContext);
  // "all" | "some" | "none": renders only when that changes (D172). The set
  // algebra that keeps other pages' selection is the store's toggleAll.
  const state = useSyncExternalStore(store.subscribe, store.selectAll, store.selectAll);
  const all = state === "all";
  const some = state !== "none";

  return (
    <th scope="col" className={`${styles.headerCell} ${styles.selectCell}`}>
      <Checkbox aria-label={selectAllLabel} checked={all} indeterminate={some && !all} onChange={store.toggleAll} />
    </th>
  );
}
