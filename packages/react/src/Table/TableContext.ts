import { createContext } from "react";
import type { ReactNode, RefObject } from "react";
import type { TableSize, TableSortState } from "./Table.js";
import type { ColumnTools } from "./tableColumnTools.js";
import type { GridRows } from "./tableGrid.js";
import type { TableList } from "./tableList.js";

/** Shared empty-selection sentinel — the one place an unselected `selected`
 * set is constructed, so `Table`'s default prop and this context's default
 * value can't drift into two different empty sets (D62 review). */
export const EMPTY_SELECTION: ReadonlySet<string> = new Set<string>();

/** What the header side reads: TableHead, TableHeaderCell and the select-all
 * cell. Memoised by Table on these values, so it changes only when one of them
 * does (D172). Callbacks are not in it: consumers often pass them as inline
 * arrows, new on every render, and they are read from the store when an event
 * fires instead. */
export interface TableContextValue {
  /** "default" without a `size`: the row follows the density (D174). */
  size: TableSize | "default";
  /** Read by TableHead, which reports its size to a TableContainer (D128). */
  stickyHeader: boolean;
  sortable: boolean;
  /** The sorted columns, the first one first: none or one of them with `sort`
   * (D200). */
  sorts: readonly TableSortState[];
  /** `sorts` was given: several columns can be sorted at once. */
  multiSort: boolean;
  /** A press can take a column out of the sort: `onSortClear`, or `sorts`. */
  sortClears: boolean;
  /** What a header's button is described by while several are sorted. */
  sortOrderLabel: (position: number, count: number, direction: "asc" | "desc") => string;
  selectable: boolean;
  /** The select-all checkbox's name (D128). */
  selectAllLabel: string;
  /** The column of buttons that open rows (D200). */
  expandable: boolean;
  /** Whether the header has the button that opens every row. */
  expandAll: boolean;
  expandAllLabel: string;
}

export const defaultSortOrderLabel = (position: number, count: number, direction: "asc" | "desc"): string =>
  `Sorted ${position} of ${count}, ${direction === "asc" ? "ascending" : "descending"}`;

export const NO_SORTS: readonly TableSortState[] = [];

export const TableContext = createContext<TableContextValue>({
  size: "default",
  stickyHeader: false,
  sortable: false,
  sorts: NO_SORTS,
  multiSort: false,
  sortClears: false,
  sortOrderLabel: defaultSortOrderLabel,
  selectable: false,
  selectAllLabel: "Select all rows",
  expandable: false,
  expandAll: true,
  expandAllLabel: "Details of every row",
});

/** What a header cell reads of a table whose columns people change (D222). undefined
 * without `resizableColumns` and `movableColumns`. */
export interface TableColumnToolsContextValue {
  tools: ColumnTools;
  resizable: boolean;
  /** The last column takes the room that is left, so it has no handle (D239). */
  lastFills: boolean;
  movable: boolean;
  grid: boolean;
  /** Of every handle, before its column's header. */
  resizeLabel: string;
  widthText: (width: number) => string;
}

export const TableColumnToolsContext = createContext<TableColumnToolsContextValue | undefined>(undefined);

/** What every TableRow reads (D172). Kept apart from TableContext so a sort,
 * which changes the header, does not wake a thousand rows. */
export interface TableRowsContextValue {
  selectable: boolean;
  /** The start of every row checkbox's name (D128). */
  selectRowLabel: string;
  expandable: boolean;
  /** The start of the name of every row's open button (D200). */
  expandRowLabel: string;
  /** The table is an ARIA grid, where a row can say that it is selected (D220). */
  grid: boolean;
  /** The grid has groups, so a row can say how deep it is (D221). */
  tree: boolean;
  /** A group of a table without `rows` says that it is there, until the returned
   * function is called (D221). */
  joinGroups: () => () => void;
}

export const TableRowsContext = createContext<TableRowsContextValue>({
  selectable: false,
  selectRowLabel: "Select row",
  expandable: false,
  expandRowLabel: "Details of row",
  grid: false,
  tree: false,
  joinGroups: () => () => {},
});

/** What a `Table` with `rows` hands its body (D221). undefined without `rows`. */
export interface TableListContextValue {
  list: TableList;
  /** px of a row until one is measured. */
  estimate: number;
  /** The app's own `rowHeight`. */
  rowHeight: number | undefined;
  /** Rows of the table before the body: the header's. */
  before: number;
  /** The body that draws the list. */
  body: RefObject<HTMLTableSectionElement | null>;
  /** Hands the rows that are not drawn to the grid's keys. */
  connect: (rows: GridRows | null) => void;
}

export const TableListContext = createContext<TableListContextValue | undefined>(undefined);

/** What a row of that list is told of itself, so that the app does not have to. */
export interface TableListedRow {
  id: string;
  /** From 1, the header's rows counted: `aria-rowindex`. */
  place: number;
  /** From 1; undefined when the list says nothing of depth. */
  level: number | undefined;
  /** The list says that it is a group. */
  group: boolean;
  /** `aria-posinset` and `aria-setsize`, in a tree only: a browser would count the
   * rows that are drawn. */
  position: number | undefined;
  setSize: number | undefined;
}

export const TableListedRowContext = createContext<TableListedRow | undefined>(undefined);

/** Where the pinned columns start, in px (D220). For the rows whose cells are not one
 * to a column, a group's (D221); the others take it from the table in CSS. null when
 * nothing is held. Apart from what every row reads: it changes with the view's width. */
export interface TablePinsContextValue {
  starts: readonly number[];
}

export const TablePinsContext = createContext<TablePinsContextValue | null>(null);

/** A row's own state, as one number: a row has one subscription, whatever it
 * can do (D172, D200). */
export const ROW_SELECTED = 1;
export const ROW_EXPANDED = 2;

/** Of the rows a header control speaks for, how many are on. */
export type Share = "all" | "some" | "none";

/** What Table hands its store on every render. */
export interface TableStoreProps {
  selected: ReadonlySet<string>;
  onSelectionChange?: (selected: ReadonlySet<string>) => void;
  expanded: ReadonlySet<string>;
  onExpandedChange?: (expanded: ReadonlySet<string>) => void;
  sorts: readonly TableSortState[];
  onSortChange?: (sort: TableSortState) => void;
  onSortClear?: () => void;
  /** With `sorts` only: it takes the place of the two above. */
  onSortsChange?: (sorts: TableSortState[]) => void;
  multiSort: boolean;
  /** The whole list, of which only some rows are mounted (D221). "Select all" and the
   * positions go by it. */
  list?: TableList;
}

/** Selection, open rows, rows and the callbacks, held outside React's context so
 * a row can listen for its own state alone (D172). A context value is all or
 * nothing: a new `selected` set would wake every row that reads it, though one
 * row changed. Through the store a row subscribes with useSyncExternalStore to
 * one number, its own state, and renders only when that changes.
 *
 * Table writes the latest props while it renders, so rows rendering in the
 * same pass read them, and TableStoreSync notifies listeners after the commit,
 * which reaches rows that did not render (a consumer's memo row). Writing
 * during render is what lets the first render, and a server render, show the
 * selection.
 *
 * Rows register themselves when they mount (D181), so a row counts whatever
 * component rendered it. Until the first commit no row has, and `seed`, the ids
 * Table could read off its children, stands in for them. */
export interface TableStore {
  subscribe: (listener: () => void) => () => void;
  /** ROW_SELECTED and ROW_EXPANDED, added up. */
  rowState: (rowId: string) => number;
  /** 1-based position among the rows that registered; 0 when not known. */
  positionOf: (rowId: string) => number;
  selectAll: () => Share;
  toggle: (rowId: string) => void;
  toggleAll: () => void;
  /** Of the rows that have a detail (D200). */
  expandAll: () => Share;
  toggleExpanded: (rowId: string) => void;
  toggleExpandedAll: () => void;
  /** One column's next direction; null takes it out of the sort (D200). */
  sortBy: (key: string, direction: "asc" | "desc" | null) => void;
  /** A row's first own cell, the checkbox's or the open button's: adds the row,
   * and returns the function that removes it. */
  register: (rowId: string, cell: HTMLTableCellElement) => () => void;
  /** The same for a row that has a detail, by its open button's cell (D200). */
  registerDetail: (rowId: string, cell: HTMLTableCellElement) => () => void;
  /** A selectable row's own, while its position names it. Positions are kept
   * current only while some row does this: they cost a pass over the rows after
   * each commit. Apart from `subscribe`, which React calls after the first
   * flush. */
  watchPositions: () => () => void;
  /** Table's own: the latest props. */
  update: (next: TableStoreProps) => void;
  /** TableStoreSync's own: called when rows come or go, once until the next
   * flush. */
  setWake: (wake: (() => void) | null) => void;
  /** TableStoreSync's own: tells listeners, if anything they read changed
   * since the last call. */
  flush: () => void;
}

function samePositions(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): boolean {
  if (a.size !== b.size) return false;
  for (const [id, n] of a) if (b.get(id) !== n) return false;
  return true;
}

const numbered = (ids: Iterable<string>): Map<string, number> => {
  const positions = new Map<string, number>();
  let n = 0;
  for (const id of ids) positions.set(id, ++n);
  return positions;
};

/** How many of `ids` are in `on`. */
function shareOf(ids: Iterable<string>, on: ReadonlySet<string>): Share {
  if (on.size === 0) return "none";
  let any = false;
  let every = true;
  let count = 0;
  for (const id of ids) {
    count++;
    if (on.has(id)) any = true;
    else every = false;
    // Enough to know: of 5,000 rows seldom more than a few are looked at.
    if (any && !every) return "some";
  }
  return count > 0 && every ? "all" : any ? "some" : "none";
}

function toggled(on: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(on);
  if (!next.delete(id)) next.add(id);
  return next;
}

/** `on` is the consumer's global set, but the rows are only the ones rendered
 * now (a page, say): act on those with set algebra rather than replacing the
 * set, or a paginated table's select-all discards the selection made on other
 * pages (final review finding, D62). */
function toggledAll(ids: Iterable<string>, on: ReadonlySet<string>): Set<string> {
  const all = [...ids];
  const next = new Set(on);
  const clear = shareOf(all, on) === "all";
  for (const id of all) {
    if (clear) next.delete(id);
    else next.add(id);
  }
  return next;
}

/** `sorts` with one column's direction set, in its place or last, or removed. */
function sortsWith(sorts: readonly TableSortState[], key: string, direction: "asc" | "desc" | null): TableSortState[] {
  if (direction === null) return sorts.filter((s) => s.key !== key);
  if (sorts.some((s) => s.key === key)) return sorts.map((s) => (s.key === key ? { key, direction } : s));
  return [...sorts, { key, direction }];
}

/** `seed`: the ids Table could read off its children; `detailSeed`: those of
 * them with a detail. */
export function createTableStore(seed: readonly string[] = [], detailSeed: readonly string[] = []): TableStore {
  let props: TableStoreProps = { selected: EMPTY_SELECTION, expanded: EMPTY_SELECTION, sorts: NO_SORTS, multiSort: false };
  // The first own cell of each mounted row, and its row's id.
  const rows = new Map<HTMLTableCellElement, string>();
  const details = new Map<HTMLTableCellElement, string>();
  // False until the first flush, when the mounted rows replace the seeds.
  let live = false;
  let positions: ReadonlyMap<string, number> = numbered(seed);
  let positionWatchers = 0;
  let wake: (() => void) | null = null;
  let rowsChanged = false;
  // What listeners last heard. flush compares against it.
  let flushed = props;
  const listeners = new Set<() => void>();

  const rowIds = (): Iterable<string> => props.list?.members() ?? (live ? rows.values() : seed);
  const detailIds = (): Iterable<string> => (live ? details.values() : detailSeed);

  const rowsMoved = () => {
    if (rowsChanged) return;
    rowsChanged = true;
    wake?.();
  };

  const join = (into: Map<HTMLTableCellElement, string>) => (rowId: string, cell: HTMLTableCellElement) => {
    into.set(cell, rowId);
    rowsMoved();
    return () => {
      into.delete(cell);
      rowsMoved();
    };
  };

  /** The mounted rows in the page's order. `table.rows` leaves out the rows of
   * a table nested in a cell, and the cell is always its row's first. */
  const inOrder = (): string[] => {
    const table = rows.keys().next().value?.closest("table");
    const ids: string[] = [];
    if (table) {
      for (const row of table.rows) {
        const id = rows.get(row.cells[0]);
        if (id !== undefined) ids.push(id);
      }
    }
    return ids;
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    rowState: (rowId) => (props.selected.has(rowId) ? ROW_SELECTED : 0) + (props.expanded.has(rowId) ? ROW_EXPANDED : 0),
    positionOf: (rowId) => positions.get(rowId) ?? 0,
    selectAll: () => shareOf(rowIds(), props.selected),
    toggle: (rowId) => props.onSelectionChange?.(toggled(props.selected, rowId)),
    toggleAll: () => props.onSelectionChange?.(toggledAll(rowIds(), props.selected)),
    expandAll: () => shareOf(detailIds(), props.expanded),
    toggleExpanded: (rowId) => props.onExpandedChange?.(toggled(props.expanded, rowId)),
    toggleExpandedAll: () => props.onExpandedChange?.(toggledAll(detailIds(), props.expanded)),
    sortBy(key, direction) {
      if (props.multiSort) props.onSortsChange?.(sortsWith(props.sorts, key, direction));
      else if (direction === null) props.onSortClear?.();
      else props.onSortChange?.({ key, direction });
    },
    register: join(rows),
    registerDetail: join(details),
    watchPositions() {
      positionWatchers++;
      rowsMoved();
      return () => {
        positionWatchers--;
      };
    },
    update(next) {
      props = next;
    },
    setWake(next) {
      wake = next;
    },
    flush() {
      live = true;
      const newList = props.list !== flushed.list;
      let changed = rowsChanged || newList || props.selected !== flushed.selected || props.expanded !== flushed.expanded;
      // Rows can change places without coming or going, so the order is read
      // after every commit, for as long as somebody shows a position.
      if (positionWatchers > 0 && (!props.list || newList || rowsChanged)) {
        const next = numbered(props.list?.members() ?? inOrder());
        if (!samePositions(positions, next)) {
          positions = next;
          changed = true;
        }
      }
      rowsChanged = false;
      if (!changed) return;
      flushed = props;
      listeners.forEach((l) => l());
    },
  };
}

/** Outside a Table: nothing selected, never changes. */
export const TableStoreContext = createContext<TableStore>(createTableStore());

/** What a TableContainer offers its table's caption (D126): an id for a
 * caption that has none, and `register`, through which the caption reports the
 * id it ends up with (undefined when it unmounts), so the container can name
 * itself with aria-labelledby. undefined outside a container: a bare table's
 * caption gets no id. */
export interface TableContainerContextValue {
  offeredId: string;
  register: (id: string | undefined) => void;
  /** A sticky TableHead reports its block size in px (undefined when it stops
   * sticking or unmounts), which the container keeps clear of focus with
   * scroll-padding (D128). */
  setHeadSize: (px: number | undefined) => void;
  /** The width of the pinned columns, kept clear in the same way (D220). */
  setPinSize: (px: number | undefined) => void;
  /** A `grid` in it has the Tab stop, so the container gives up its own, until the
   * returned function is called (D220). */
  holdsGrid: () => () => void;
}

export const TableContainerContext = createContext<TableContainerContextValue | undefined>(undefined);

/** Asks the nearest TableContainer to keep the width of its visible part in
 * `--_psi-table-view-size`, for as long as something is held in view while the
 * table scrolls sideways: a sticky caption, an open row's detail (D200). It
 * returns the function that stops asking. Apart from the context above, which
 * TableBody withdraws from the rows. undefined outside a container. */
export const TableViewContext = createContext<(() => () => void) | undefined>(undefined);

/** What a TableRow that can be selected or opened offers its row-header cell (D128, D200): an id for a
 * cell that has none, and `register`, through which the cell reports the id it
 * ends up with, so the row's checkbox and open button can be labelled by it.
 * undefined in any other table: no row header gets a generated id there. */
export interface TableRowContextValue {
  offeredHeaderId: string;
  registerHeader: (id: string | undefined) => void;
}

export const TableRowContext = createContext<TableRowContextValue | undefined>(undefined);

/** The `<colgroup>` of the column widths, for the table's caption to draw after
 * itself, where HTML has it (D220). */
export const TableColgroupContext = createContext<ReactNode>(null);
