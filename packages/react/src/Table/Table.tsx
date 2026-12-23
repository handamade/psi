import { Children, Fragment, isValidElement, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, ReactNode, Ref, TableHTMLAttributes } from "react";
import { useWords } from "../PsiProvider/words.js";
import styles from "./table.module.css";
import { EMPTY_SELECTION, TableContext, TableRowContext, TableRowsContext, TableStoreContext, createTableStore } from "./TableContext.js";
import type { TableStore } from "./TableContext.js";
import { TableBody } from "./TableBody.js";
import { useMergedRef } from "../internal/useMergedRef.js";

export type TableSize = 24 | 32 | 40 | 48;

/** Controlled sort state. `null` means no column is sorted. */
export interface TableSortState {
  key: string;
  direction: "asc" | "desc";
}

/** Row ids in document order, read off the elements in `TableBody` (D62), for
 * the first render only: no row has mounted yet, so none has registered itself
 * (D181). It is what a server render shows. A row inside a component of the
 * consumer's own is not seen here, and joins when it mounts. */
function readRowIds(children: ReactNode): string[] {
  const ids: string[] = [];
  const each = (nodes: ReactNode, visit: (el: ReactElement<{ children?: ReactNode; rowId?: unknown }>) => void) => {
    Children.forEach(nodes, (child) => {
      if (!isValidElement<{ children?: ReactNode; rowId?: unknown }>(child)) return;
      if (child.type === Fragment) each(child.props.children, visit);
      else visit(child);
    });
  };
  each(children, (section) => {
    if (section.type !== TableBody) return;
    each(section.props.children, (row) => {
      if (typeof row.props.rowId === "string") ids.push(row.props.rowId);
    });
  });
  return ids;
}

/** Runs after everything in the table has committed: tells the store's
 * listeners what changed. Table renders it after the `<table>`, so its effects
 * come after every row's. When rows come or go in a commit Table was not part
 * of, the store wakes it, and React batches that into one more pass (D181). */
function TableStoreSync({ store }: { store: TableStore }) {
  const [, wake] = useState(0);
  useLayoutEffect(() => {
    store.setWake(() => wake((n) => n + 1));
    return () => store.setWake(null);
  }, [store]);
  useLayoutEffect(() => store.flush());
  return null;
}

/** True when a body row has no `rowId`. A row with a spanning cell is a message
 * (an empty state, a group's name), not a record, and is left out. */
function hasRowWithoutId(table: HTMLTableElement): boolean {
  return [...table.tBodies].some((body) =>
    [...body.rows].some((row) => row.dataset.rowId === undefined && ![...row.cells].some((c) => c.colSpan > 1)),
  );
}

/** Remaining HTML attributes land on the `<table>` (D85): `aria-label`,
 * `aria-busy` while a page loads, `id`, `data-*`. The table's own attributes
 * (`data-size`) win. */
export interface TableProps extends Omit<TableHTMLAttributes<HTMLTableElement>, "children"> {
  /** Row height in px. Without it, 40, or 24 under data-psi-density="compact" (D174).
   * Changed in 0.46.0: without `size` the table's `data-size` reads `"default"`
   * (it was `"40"`), so a selector on `[data-size="40"]` no longer matches it,
   * and `TableSize` gains 24. @default 40 */
  size?: TableSize;
  /** How columns get their width (D181). `"auto"` fits them to the content.
   * `"fixed"` takes the `width` of the first header row's `TableHeaderCell`s and
   * shares the rest equally, whatever the rows hold, so tables stacked on one
   * page line up. @default "auto" */
  layout?: "auto" | "fixed";
  /** Pins the header, every row of it, while the body scrolls. Put the table in
   * a `TableContainer` with a `maxBlockSize`: it keeps the header's height clear,
   * so a row that keyboard focus lands on is never behind the header. Without
   * one the header sticks to whatever scrolls, the page or `AppShell`'s `main`.
   * Psi does not set that element's scroll padding, so set it yourself:
   * `scroll-padding-block-start: var(--psi-table-default-row-height)`, more for a
   * taller header (D181). */
  stickyHeader?: boolean;
  /** Enables the sort affordance on header cells that declare a `sortKey`. */
  sortable?: boolean;
  /** Controlled sort state; `null` when nothing is sorted. */
  sort?: TableSortState | null;
  /**
   * Called with the **next** sort state, already toggled — store it as given
   * and do not toggle again. A fresh column arrives `"asc"`; an active `"asc"`
   * column emits `"desc"`; an active `"desc"` column emits `"asc"`.
   *
   * Optional in the type because `sortable` may be false; a discriminated union
   * expressing the real contract does not survive docgen's flat prop
   * extraction, which would strip these props from the manifest entirely (D62).
   */
  onSortChange?: (sort: TableSortState) => void;
  /** Renders the row-selection checkbox column. Every `TableRow` needs a
   * `rowId`. A row counts once it is on the page, whatever component of yours
   * rendered it (D181). */
  selectable?: boolean;
  /** Controlled selection, keyed by each `TableRow`'s `rowId`. It may hold ids
   * of rows that are not rendered, on another page or filtered out: `Table`
   * keeps them, and the select-all checkbox shows the state of the rendered
   * rows only. Show the total yourself, and drop the others if a bulk action
   * must not reach them. */
  selected?: ReadonlySet<string>;
  /** Called with the next selection. Select-all adds or removes the rendered
   * rows and leaves every other id in `selected` as it was, so a selection
   * outlives a page change. See `onSortChange` on why it is optional. */
  onSelectionChange?: (selected: ReadonlySet<string>) => void;
  /** Accessible name of the select-all checkbox, for a translated app (D128).
   * @default "Select all rows" */
  selectAllLabel?: string;
  /**
   * The start of each row checkbox's accessible name, for a translated app
   * (D128). A row without `selectLabel` is named this followed by its row
   * header — the row's `TableCell rowHeader`, so "Select row Acme" — or, with
   * no row header, by its position among the table's rows: "Select row 3".
   * That position counts body rows only, one less than the row number a
   * screen reader announces with the header row, so prefer a row header.
   * @default "Select row"
   */
  selectRowLabel?: string;
  /** TableHead and TableBody, with a TableCaption or a `<colgroup>` before them. */
  children: ReactNode;
  className?: string;
  /** Forwarded ref to the underlying `<table>` element. */
  ref?: Ref<HTMLTableElement>;
}

/** Data table on native table semantics. Holds no state: sorting, selection
 * and pagination are the consumer's (D62, extending D50/D53). Rendering the
 * table again does not render its rows again: a row renders when its own
 * props, its own selection or the row settings change, so rows of your own
 * component wrapped in `memo` cost nothing when another row changes (D172).
 *
 * It renders every row you give it. With numbers changing 500 times a second it
 * was measured above 60 frames a second at 1,000 rows on an Apple M1 Pro, and at
 * 200 rows with the processor slowed four times. Past that, page or filter the
 * rows. The Live data guide has the conditions and how to keep up (D181). */
export function Table({
  size,
  layout = "auto",
  stickyHeader,
  sortable = false,
  sort = null,
  onSortChange,
  selectable = false,
  selected = EMPTY_SELECTION,
  onSelectionChange,
  selectAllLabel: selectAllProp,
  selectRowLabel: selectRowProp,
  children,
  className,
  ref,
  ...rest
}: TableProps) {
  const words = useWords("Table");
  const selectAllLabel = selectAllProp ?? words.selectAllLabel ?? "Select all rows";
  const selectRowLabel = selectRowProp ?? words.selectRowLabel ?? "Select row";
  const cls = [styles.table, layout === "fixed" && styles.fixed, stickyHeader && styles.sticky, className].filter(Boolean).join(" ");
  // No size: the default row, which follows data-psi-density (D174).
  const rowSize: TableSize | "default" = size ?? "default";
  if (process.env.NODE_ENV !== "production") {
    if (sortable && !onSortChange) console.warn("Psi Table: `sortable` is set without `onSortChange`; sorting will not respond.");
    if (selectable && !onSelectionChange) console.warn("Psi Table: `selectable` is set without `onSelectionChange`; selection will not respond.");
  }

  const node = useRef<HTMLTableElement | null>(null);
  const setRef = useMergedRef(node, ref);
  const warned = useRef(false);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !selectable || warned.current || !node.current) return;
    if (!hasRowWithoutId(node.current)) return;
    warned.current = true;
    console.warn("Psi Table: `selectable` is set but a row in the body has no `rowId`. It renders without a selection checkbox, one column short, and select-all does not include it.");
  });

  // One store per table, for its life. Written while rendering, so rows that
  // render in this pass read the new values; flushed by TableStoreSync after
  // the commit, so rows that did not render (a memo row) hear of a change that
  // concerns them. Rows register themselves in it (D181).
  const [store] = useState(() => createTableStore(selectable ? readRowIds(children) : []));
  store.update({ selected, onSelectionChange, onSortChange });

  // Memoised on values, never on the callbacks, so a consumer's inline arrows
  // do not wake every row on every render (D172).
  const head = useMemo(
    () => ({ size: rowSize, stickyHeader: Boolean(stickyHeader), sortable, sort, selectable, selectAllLabel }),
    [rowSize, stickyHeader, sortable, sort, selectable, selectAllLabel],
  );
  const rows = useMemo(() => ({ selectable, selectRowLabel }), [selectable, selectRowLabel]);

  return (
    <TableStoreContext.Provider value={store}>
      <TableContext.Provider value={head}>
        <TableRowsContext.Provider value={rows}>
          {/* A table nested in a cell starts afresh: its row headers are not
              the outer row's (D194). */}
          <TableRowContext.Provider value={undefined}>
            <table {...rest} ref={setRef} className={cls} data-size={rowSize}>
              {children}
            </table>
          </TableRowContext.Provider>
          <TableStoreSync store={store} />
        </TableRowsContext.Provider>
      </TableContext.Provider>
    </TableStoreContext.Provider>
  );
}
