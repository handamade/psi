import { Children, Fragment, isValidElement, useContext, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { IconChevronRight } from "../icons/IconChevronRight.js";
import styles from "./table.module.css";
import { TableContext, TableRowsContext, TableStoreContext, TableViewContext } from "./TableContext.js";
import { useRowControlName } from "./useRowControlName.js";

/** What React draws nothing for is no detail: `detail={row.note && <p>…</p>}`. */
export const hasDetail = (detail: unknown): boolean => detail != null && typeof detail !== "boolean" && detail !== "";

/** Columns the row's own cells take, fragments opened. A cell inside a component
 * of the app's own counts as one, until the row is on the page. */
function countColumns(cells: ReactNode): number {
  let count = 0;
  Children.forEach(cells, (cell) => {
    if (!isValidElement<{ children?: ReactNode; colSpan?: number }>(cell)) return;
    count += cell.type === Fragment ? countColumns(cell.props.children) : (cell.props.colSpan ?? 1);
  });
  return count;
}

const columnsOf = (row: HTMLTableRowElement | undefined): number =>
  [...(row?.cells ?? [])].reduce((sum, cell) => sum + cell.colSpan, 0);

function ExpandButton({ rowId, open, detailId, headerId }: { rowId: string; open: boolean; detailId: string; headerId?: string }) {
  const { expandRowLabel } = useContext(TableRowsContext);
  const store = useContext(TableStoreContext);
  const name = useRowControlName({ rowId, label: expandRowLabel, headerId });
  return (
    <button
      type="button"
      {...name}
      className={styles.expandButton}
      aria-expanded={open}
      // A closed row's detail is not on the page, so there is nothing to name.
      aria-controls={open ? detailId : undefined}
      onClick={() => store.toggleExpanded(rowId)}
    >
      <IconChevronRight size={16} aria-hidden="true" />
    </button>
  );
}

/** A row's cell in the column of open buttons (D200). Internal. Empty when the
 * row has no detail. Without a checkbox column it is the row's first cell, and
 * makes the row one of the table's, as TableRowSelectionCell does. */
export function TableRowExpandCell({
  rowId,
  detailed,
  ...button
}: {
  rowId: string;
  detailed: boolean;
  open: boolean;
  detailId: string;
  headerId?: string;
}) {
  const { selectable } = useContext(TableRowsContext);
  const store = useContext(TableStoreContext);
  const cell = useRef<HTMLTableCellElement>(null);
  useLayoutEffect(() => (selectable ? undefined : store.register(rowId, cell.current!)), [store, rowId, selectable]);
  useLayoutEffect(() => (detailed ? store.registerDetail(rowId, cell.current!) : undefined), [store, rowId, detailed]);
  return (
    <td ref={cell} className={`${styles.cell} ${styles.expandCell}`}>
      {detailed && <ExpandButton rowId={rowId} {...button} />}
    </td>
  );
}

/** The header's cell of that column: the button that opens every row, or an
 * empty cell. */
export function TableExpandAllCell({ rowSpan }: { rowSpan?: number }) {
  const { expandAll, expandAllLabel } = useContext(TableContext);
  const store = useContext(TableStoreContext);
  // Renders only when the share changes, as the select-all cell does (D172).
  const share = useSyncExternalStore(store.subscribe, store.expandAll, store.expandAll);
  const className = `${styles.headerCell} ${styles.expandCell}`;
  if (!expandAll) return <td rowSpan={rowSpan} className={className} />;
  return (
    <th scope="col" rowSpan={rowSpan} className={className}>
      <button type="button" className={styles.expandButton} aria-label={expandAllLabel} aria-expanded={share === "all"} onClick={store.toggleExpandedAll}>
        <IconChevronRight size={16} aria-hidden="true" />
      </button>
    </th>
  );
}

/** An open row's second `<tr>`: one cell across every column, holding the
 * detail. `cells` are the row's own children, `leads` the cells Psi adds before
 * them: together they are the columns until the page says otherwise. */
export function TableDetailRow({ id, cells, leads, children }: { id: string; cells: ReactNode; leads: number; children: ReactNode }) {
  const ref = useRef<HTMLTableRowElement>(null);
  const [columns, setColumns] = useState(() => leads + countColumns(cells));
  // After every render, not once: columns come and go. The header counts too: a
  // cell that spans rows from above is missing from the row's own.
  useLayoutEffect(() => {
    const row = ref.current!;
    const own = columnsOf(row.previousElementSibling as HTMLTableRowElement);
    setColumns(Math.max(own, columnsOf(row.closest("table")?.tHead?.rows[0])));
  });
  useLayoutEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const row = ref.current!.previousElementSibling as HTMLTableRowElement;
    if ([...row.cells].some((cell) => cell.rowSpan > 1)) {
      console.warn("Psi Table: a row with a `rowSpan` cell is open. Its detail comes between the rows that cell spans, so their columns move. Leave `rowSpan` out of rows that have a `detail`.");
    }
  }, []);
  const watchView = useContext(TableViewContext);
  useLayoutEffect(() => watchView?.(), [watchView]);
  return (
    <tr ref={ref} id={id} className={`${styles.row} ${styles.detailRow}`} data-psi-table-detail="">
      <td colSpan={columns} className={`${styles.detailCell} ${leads > 1 ? styles.detailAfterCheckbox : ""}`.trim()}>
        <div className={styles.detail}>{children}</div>
      </td>
    </tr>
  );
}
