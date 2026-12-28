import { Children, Fragment, isValidElement, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, ReactNode, Ref, TableHTMLAttributes } from "react";
import { useWords } from "../PsiProvider/words.js";
import styles from "./table.module.css";
import {
  EMPTY_SELECTION,
  NO_SORTS,
  TableColgroupContext,
  TableColumnToolsContext,
  TableContext,
  TableListContext,
  TableListedRowContext,
  TablePinsContext,
  TableRowContext,
  TableRowsContext,
  TableStoreContext,
  createTableStore,
  defaultSortOrderLabel,
} from "./TableContext.js";
import type { TablePinsContextValue, TableStore } from "./TableContext.js";
import { TableBody } from "./TableBody.js";
import { hasDetail } from "./TableDetail.js";
import { colgroupOf, pinnedColumns, startsWithCaption, useColumnWarnings } from "./tableColumns.js";
import type { TableColumn } from "./tableColumns.js";
import { useOuterRows } from "./TableListBody.js";
import { readList } from "./tableList.js";
import type { TableListRow } from "./tableList.js";
import { TableColumnSync } from "./TableColumnSync.js";
import { createColumnTools } from "./tableColumnTools.js";
import { TableLastColumn } from "./TableLastColumn.js";
import { TablePins } from "./TablePins.js";
import { useTableGrid } from "./useTableGrid.js";
import { useMergedRef } from "../internal/useMergedRef.js";

export type TableSize = 24 | 32 | 40 | 48;

/** One sorted column. */
export interface TableSortState {
  key: string;
  direction: "asc" | "desc";
}

const defaultColumnWidthLabel = (width: number): string => `${width} pixels`;
const defaultColumnMovedLabel = (column: string, position: number, count: number): string => `${column}, column ${position} of ${count}`;

/** Row ids in document order, read off the elements in `TableBody` (D62), for
 * the first render only: no row has mounted yet, so none has registered itself
 * (D181). It is what a server render shows. A row inside a component of the
 * consumer's own is not seen here, and joins when it mounts. */
function readRowIds(children: ReactNode, withDetail = false): string[] {
  type RowProps = { children?: ReactNode; rowId?: unknown; detail?: unknown };
  const ids: string[] = [];
  const each = (nodes: ReactNode, visit: (el: ReactElement<RowProps>) => void) => {
    Children.forEach(nodes, (child) => {
      if (!isValidElement<RowProps>(child)) return;
      if (child.type === Fragment) each(child.props.children, visit);
      else visit(child);
    });
  };
  each(children, (section) => {
    if (section.type !== TableBody) return;
    each(section.props.children, (row) => {
      if (typeof row.props.rowId === "string" && (!withDetail || hasDetail(row.props.detail))) ids.push(row.props.rowId);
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
    [...body.rows].some(
      (row) => row.dataset.rowId === undefined && row.getAttribute("aria-hidden") !== "true" && ![...row.cells].some((c) => c.colSpan > 1),
    ),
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
   * taller header (D181). Under `AppShell`'s `stickyBanner`, use a `TableContainer`:
   * the shell sets that padding itself, and yours would replace it. */
  stickyHeader?: boolean;
  /** Makes the table a grid to work in with the keyboard (D220): one Tab stop,
   * arrow keys from cell to cell, Home and End, Page Up and Page Down. It takes
   * `role="grid"`. For a table that is only read leave it off: a screen reader has
   * keys of its own there, and a grid takes them away. Your own `onKeyDown` runs
   * first; `preventDefault()` in it keeps a key from the grid. @default false */
  grid?: boolean;
  /** The columns, `{ id, visible, width?, pinned? }` each, in the order they are
   * shown (D220). It does not draw them: you render the cells and leave out those of
   * a hidden column. The visible entries are matched to the cells by their place. The
   * checkbox and the open button are not listed.
   *
   * The entries at the start with `pinned: "start"`, six at most, stay in place
   * while the others scroll sideways, and the checkbox and the open button with them.
   * Together they take at most 60% of the visible width: on a narrow screen the last
   * ones scroll with the rest. Colour a row with `--psi-table-row-bg` on it; a
   * `background` on a row does not reach a pinned cell. Their ground is
   * `--psi-table-bg`, so keep that opaque. `transition: --psi-table-row-bg 300ms` on
   * the row fades it. Changed in 0.51.0: the token takes a colour only; a gradient or
   * an image is ignored, so put one on the cells' own `background`.
   *
   * `width` sets a column's width in px. With `layout="fixed"` it is the least a
   * column gets: when all of them have one and there is room left, they share it. A
   * column without one gets only what is left, which can be nothing, so in a table
   * that scrolls give each a width. Do not write a `<colgroup>` of your own then. */
  columns?: readonly TableColumn[];
  /** Gives each header cell a handle that makes its column wider or narrower (D222):
   * dragged, or with the arrow keys, Shift for larger steps, Home and End for the least
   * and the greatest width, Enter or a double click for the first one: the `width` of
   * the `TableHeaderCell`, so set your default there when `columns` holds widths you
   * stored, or else the one `columns` had when the table was first shown. It needs
   * `columns` and `onColumnsChange`. `minWidth` and `maxWidth` on a `TableHeaderCell`
   * are its limits.
   *
   * It takes the fixed layout, whatever `layout` says, and no other column changes with
   * the one: room that is left stays empty at the end, unless `lastColumnFills`. A column
   * without a width gets 160px. A width a person chose is in px, whatever the density. For
   * a width of your own that follows it, leave `width` out of `columns` and give the
   * `TableHeaderCell` a length: `calc(8ch + 2 * max(var(--psi-table-default-cell-padding-x), 12px))`. A header's label stays on one line, and what does not fit in a cell ends in
   * an ellipsis. Cells keep 12px at each side, also in a row of 24. Put the table in a `TableContainer`, so that it can scroll.
   * @default false */
  resizableColumns?: boolean;
  /** With `resizableColumns`: the last column takes the width that is left, where it
   * would stay empty at the end (D239). That column has no handle, since its end is the
   * table's. Its `width`, in `columns` or on its `TableHeaderCell`, or else 160px, is the
   * least it gets: past that the table scrolls. When another column is moved to the end,
   * that one takes the width. @default false */
  lastColumnFills?: boolean;
  /** Lets a person put the columns in another order (D222): a header cell is dragged
   * with the mouse, or Alt with Left or Right moves the column that has the
   * focus. Each move is said to a screen reader. It needs `columns` and
   * `onColumnsChange`, and your cells drawn in the order of `columns`, with a `key`.
   *
   * A pinned column moves among the pinned ones, and a column under a header cell of
   * several stays under it. By touch a header is not dragged, so offer the list of the
   * `column-settings` pattern too. @default false */
  movableColumns?: boolean;
  /** Called with the next `columns`, hidden ones in it, after each change of a width or
   * of the order; store it as given. A drag calls it once, when it ends. */
  onColumnsChange?: (columns: TableColumn[]) => void;
  /** The whole list, in the order it is shown, for a table of thousands of rows
   * (D221): the ids, or `{ id, group?, level? }`. Only the rows in view are drawn then,
   * by the function you give `TableBody`: `{(id) => <OrderRow id={id} />}`. Give it a
   * new array when the order or the rows change, and the same one when they do not.
   *
   * Every row has one height, that of the highest one drawn, and a cell's text stays
   * on one line. The row with the focus stays drawn, "select all" goes by the whole
   * list, and a screen reader hears how many rows there are. Use `layout="fixed"`: columns that fit their content
   * would change their width while the table scrolls. The browser's own search finds
   * only the rows that are drawn, only those are printed, and `expandable` does not
   * work with it.
   *
   * `group: true` is for a row that you draw as a `TableGroupRow`. The rows after it
   * are its members; leave those of a closed group out of the list. */
  rows?: readonly TableListRow[];
  /** The height of every row in px, in a table with `rows`, for rows higher than
   * `size` makes them, such as cells with two `div`s in them, a line each. Without it
   * the height is measured. */
  rowHeight?: number;
  /** Enables the sort affordance on header cells that declare a `sortKey`. */
  sortable?: boolean;
  /** Controlled sort state; `null` when nothing is sorted. For several columns
   * at once use `sorts`. */
  sort?: TableSortState | null;
  /**
   * Called with the **next** sort state, already toggled — store it as given
   * and do not toggle again. A fresh column arrives `"asc"`; an active `"asc"`
   * column emits `"desc"`; an active `"desc"` column emits `"asc"`, or calls
   * `onSortClear` when you pass it. A header's `sortDirections` changes that
   * order.
   *
   * Optional in the type because `sortable` may be false; a discriminated union
   * expressing the real contract does not survive docgen's flat prop
   * extraction, which would strip these props from the manifest entirely (D62).
   */
  onSortChange?: (sort: TableSortState) => void;
  /** Gives the reader a way back to your own order (D200): the press after a
   * column's last direction calls this, where it would go round to the first.
   * Set `sort` to `null`. */
  onSortClear?: () => void;
  /** Several sorted columns, the first one first; `[]` when nothing is sorted
   * (D200). It takes the place of `sort`. A press changes its own column only:
   * to its first direction, then the next, then out of the list. A new column goes
   * last. The place is drawn beside the arrow and said with `sortOrderLabel`;
   * `aria-sort` is on the first column alone, as ARIA asks. Sorting the rows
   * stays yours: compare by the first column, and by the next where two rows are
   * equal. */
  sorts?: readonly TableSortState[];
  /** Called with the next `sorts`; store it as given. It takes the place of
   * `onSortChange` and `onSortClear`. */
  onSortsChange?: (sorts: TableSortState[]) => void;
  /** What a screen reader hears as the description of a sorted column's button
   * while more than one is sorted. Translate it here.
   * @default (position, count, direction) => `Sorted ${position} of ${count}, ${direction === "asc" ? "ascending" : "descending"}` */
  sortOrderLabel?: (position: number, count: number, direction: "asc" | "desc") => string;
  /** Lets rows open in place to a `detail`, several at once (D200). It adds a
   * column of buttons, after the checkboxes when there are any, and every body
   * `TableRow` needs a `rowId`, as with `selectable`. With a `<colgroup>`, add an
   * empty `<col />` for it. */
  expandable?: boolean;
  /** The open rows, by `rowId`. Controlled. It may hold ids of rows that are not
   * rendered, which stay as they are. For one open row at a time keep only the
   * last id. */
  expanded?: ReadonlySet<string>;
  /** Called with the next `expanded`; store it as given. */
  onExpandedChange?: (expanded: ReadonlySet<string>) => void;
  /** Whether the header has a button that opens every rendered row, and closes
   * them once all are open. False leaves its cell empty, for rows that each
   * fetch their detail. @default true */
  expandAll?: boolean;
  /** Accessible name of that button; `aria-expanded` says the state.
   * @default "Details of every row" */
  expandAllLabel?: string;
  /** The start of the name of each row's button, followed as in `selectRowLabel`
   * by the row header or the position: "Details of row Acme".
   * @default "Details of row" */
  expandRowLabel?: string;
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

/** Data table on native table semantics. Holds no state: sorting, selection,
 * open rows and pagination are the consumer's (D62). Rendering the
 * table again does not render its rows again: a row renders when its own
 * props, its own selection or the row settings change, so rows of your own
 * component wrapped in `memo` cost nothing when another row changes (D172).
 *
 * It renders every row you give it. With numbers changing 500 times a second it
 * was measured above 60 frames a second at 1,000 rows on an Apple M1 Pro, and at
 * 200 rows with the processor slowed four times. Past that, give it `rows` and it
 * draws only those in view (D221), or page or filter them. The Live data guide has
 * the conditions and how to keep up (D181).
 *
 * `grid` adds the arrow keys and `columns` pinned columns (D220). Without them the
 * table is as it was. */
export function Table({
  size,
  layout = "auto",
  stickyHeader,
  grid = false,
  columns,
  resizableColumns = false,
  lastColumnFills = false,
  movableColumns = false,
  onColumnsChange,
  rows: listRows,
  rowHeight,
  sortable = false,
  sort = null,
  onSortChange,
  onSortClear,
  sorts,
  onSortsChange,
  sortOrderLabel: sortOrderProp,
  expandable = false,
  expanded = EMPTY_SELECTION,
  onExpandedChange,
  expandAll = true,
  expandAllLabel: expandAllProp,
  expandRowLabel: expandRowProp,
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
  const expandAllLabel = expandAllProp ?? words.expandAllLabel ?? "Details of every row";
  const expandRowLabel = expandRowProp ?? words.expandRowLabel ?? "Details of row";
  const sortOrderLabel = sortOrderProp ?? words.sortOrderLabel ?? defaultSortOrderLabel;
  const multiSort = sorts !== undefined;
  // Without a list there is nothing to report.
  const resizable = resizableColumns && columns !== undefined;
  const movable = movableColumns && columns !== undefined;
  const fills = resizable && lastColumnFills;
  const cls = [styles.table, (layout === "fixed" || resizable) && styles.fixed, resizable && styles.resizable, fills && styles.lastFills, movable && styles.movable, stickyHeader && styles.sticky, className].filter(Boolean).join(" ");
  // No size: the default row, which follows data-psi-density (D174).
  const rowSize: TableSize | "default" = size ?? "default";
  if (process.env.NODE_ENV !== "production") {
    if (sortable && !multiSort && !onSortChange) console.warn("Psi Table: `sortable` is set without `onSortChange`; sorting will not respond.");
    if (multiSort && !onSortsChange) console.warn("Psi Table: `sorts` is set without `onSortsChange`; sorting will not respond.");
    if (expandable && !onExpandedChange) console.warn("Psi Table: `expandable` is set without `onExpandedChange`; rows will not open.");
    if (selectable && !onSelectionChange) console.warn("Psi Table: `selectable` is set without `onSelectionChange`; selection will not respond.");
    if (resizableColumns || movableColumns) {
      const name = resizableColumns ? "resizableColumns" : "movableColumns";
      if (!columns) console.warn(`Psi Table: \`${name}\` is set without \`columns\`, the list it changes; it does nothing.`);
      else if (!onColumnsChange) console.warn(`Psi Table: \`${name}\` is set without \`onColumnsChange\`; the columns will not change.`);
    }
    if (lastColumnFills && !resizableColumns) console.warn("Psi Table: `lastColumnFills` is set without `resizableColumns`; it does nothing. The columns share the room already.");
    if (listRows && expandable) console.warn("Psi Table: `rows` and `expandable` do not work together. A row with its detail open is higher than the others, and `rows` places them by one height.");
  }

  const node = useRef<HTMLTableElement | null>(null);
  const setRef = useMergedRef(node, ref);
  const warned = useRef(false);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !(selectable || expandable) || warned.current || !node.current) return;
    if (!hasRowWithoutId(node.current)) return;
    warned.current = true;
    console.warn(
      selectable
        ? "Psi Table: `selectable` is set but a row in the body has no `rowId`. It renders without a selection checkbox, one column short, and select-all does not include it."
        : "Psi Table: `expandable` is set but a row in the body has no `rowId`. It renders without the cell of its open button, one column short.",
    );
  });

  // One store per table, for its life. Written while rendering, so rows that
  // render in this pass read the new values; flushed by TableStoreSync after
  // the commit, so rows that did not render (a memo row) hear of a change that
  // concerns them. Rows register themselves in it (D181).
  const [store] = useState(() =>
    createTableStore(selectable || expandable ? readRowIds(children) : [], expandable ? readRowIds(children, true) : []),
  );
  const list = useMemo(() => (listRows ? readList(listRows) : undefined), [listRows]);
  const sortList = useMemo(() => sorts ?? (sort ? [sort] : NO_SORTS), [sorts, sort]);
  store.update({ selected, onSelectionChange, expanded, onExpandedChange, sorts: sortList, multiSort, onSortChange, onSortClear, onSortsChange, list });

  // Memoised on values, never on the callbacks, so a consumer's inline arrows
  // do not wake every row on every render (D172).
  const sortClears = multiSort || onSortClear !== undefined;
  const head = useMemo(
    () => ({
      size: rowSize,
      stickyHeader: Boolean(stickyHeader),
      sortable,
      sorts: sortList,
      multiSort,
      sortClears,
      sortOrderLabel,
      selectable,
      selectAllLabel,
      expandable,
      expandAll,
      expandAllLabel,
    }),
    [rowSize, stickyHeader, sortable, sortList, multiSort, sortClears, sortOrderLabel, selectable, selectAllLabel, expandable, expandAll, expandAllLabel],
  );
  // A list says itself whether it has groups; without one they report themselves.
  const [groups, setGroups] = useState(0);
  const joinGroups = useCallback(() => {
    setGroups((n) => n + 1);
    return () => setGroups((n) => n - 1);
  }, []);
  const tree = grid && (list ? list.hasGroups : groups > 0);
  const rows = useMemo(
    () => ({ selectable, selectRowLabel, expandable, expandRowLabel, grid, tree, joinGroups }),
    [selectable, selectRowLabel, expandable, expandRowLabel, grid, tree, joinGroups],
  );
  const { setRows, before, after, handlers } = useTableGrid(grid, node, store, rest);

  const body = useRef<HTMLTableSectionElement | null>(null);
  const outer = useOuterRows(node, body, list);
  const estimate = rowHeight ?? size ?? 40;
  const inView = useMemo(
    () => list && { list, estimate, rowHeight, before: outer.before, body, connect: setRows },
    [list, estimate, rowHeight, outer.before, setRows],
  );

  const leads = Number(selectable) + Number(expandable);
  const shown = useMemo(() => columns?.filter((c) => c.visible), [columns]);
  const pinned = shown ? pinnedColumns(shown) : 0;
  const colgroup = useMemo(() => (shown ? colgroupOf(shown, leads, resizable, fills) : null), [shown, leads, resizable, fills]);
  const inCaption = colgroup !== null && startsWithCaption(children);
  useColumnWarnings(node, shown, leads, resizable, fills);
  const getTable = useCallback(() => node.current, []);
  const [tools] = useState(() => createColumnTools(getTable));
  const resizeLabel = words.resizeLabel ?? "Resize";
  const widthText = words.columnWidthLabel ?? defaultColumnWidthLabel;
  const columnTools = useMemo(
    () => (resizable || movable ? { tools, resizable, lastFills: fills, movable, grid, resizeLabel, widthText } : undefined),
    [tools, resizable, fills, movable, grid, resizeLabel, widthText],
  );
  const [pins, setPins] = useState<TablePinsContextValue | null>(null);

  return (
    <TableStoreContext.Provider value={store}>
      <TableContext.Provider value={head}>
        <TableRowsContext.Provider value={rows}>
          {/* A table nested in a cell starts afresh: its row headers are not
              the outer row's (D194). */}
          <TableRowContext.Provider value={undefined}>
            <TableListedRowContext.Provider value={undefined}>
              <TableListContext.Provider value={inView}>
                <TablePinsContext.Provider value={pins}>
                <TableColumnToolsContext.Provider value={columnTools}>
                  {before}
                  <table
                    {...(grid && { role: tree ? "treegrid" : "grid", "aria-multiselectable": selectable || undefined })}
                    {...(list && { "aria-rowcount": outer.count + list.rows.length })}
                    {...rest}
                    {...handlers}
                    ref={setRef}
                    className={cls}
                    data-size={rowSize}
                  >
                    {/* The children keep their place, so a list or a width that comes
                        later does not make the rows afresh. */}
                    {inCaption ? null : colgroup}
                    <TableColgroupContext.Provider value={inCaption ? colgroup : null}>{children}</TableColgroupContext.Provider>
                  </table>
                  {after}
                </TableColumnToolsContext.Provider>
                </TablePinsContext.Provider>
              </TableListContext.Provider>
            </TableListedRowContext.Provider>
          </TableRowContext.Provider>
          {shown && pinned > 0 && (
            <TablePins table={node} count={pinned + leads} leads={leads} columns={shown.map((c) => c.id).join("\n")} onChange={setPins} />
          )}
          {shown && fills && <TableLastColumn table={getTable} shown={shown} />}
          {/* After TablePins: a column's most width goes by what is pinned. */}
          {columns && shown && columnTools && (
            <TableColumnSync
              tools={tools}
              table={getTable}
              movable={movable}
              movedLabel={words.columnMovedLabel ?? defaultColumnMovedLabel}
              columns={columns}
              shown={shown}
              leads={leads}
              pinned={pinned}
              onChange={onColumnsChange}
              widthText={widthText}
            />
          )}
          <TableStoreSync store={store} />
        </TableRowsContext.Provider>
      </TableContext.Provider>
    </TableStoreContext.Provider>
  );
}
