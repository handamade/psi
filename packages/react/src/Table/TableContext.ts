import { createContext } from "react";
import type { TableSize, TableSortState } from "./Table.js";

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
  sort: TableSortState | null;
  selectable: boolean;
  /** The select-all checkbox's name (D128). */
  selectAllLabel: string;
}

export const TableContext = createContext<TableContextValue>({
  size: "default",
  stickyHeader: false,
  sortable: false,
  sort: null,
  selectable: false,
  selectAllLabel: "Select all rows",
});

/** What every TableRow reads (D172). Kept apart from TableContext so a sort,
 * which changes the header, does not wake a thousand rows. */
export interface TableRowsContextValue {
  selectable: boolean;
  /** The start of every row checkbox's name (D128). */
  selectRowLabel: string;
}

export const TableRowsContext = createContext<TableRowsContextValue>({
  selectable: false,
  selectRowLabel: "Select row",
});

/** Selection, rows and the two callbacks, held outside React's context so
 * a row can listen for its own state alone (D172). A context value is all or
 * nothing: a new `selected` set would wake every row that reads it, though one
 * row changed. Through the store a row subscribes with useSyncExternalStore to
 * one boolean, its own, and renders only when that flips.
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
  isSelected: (rowId: string) => boolean;
  /** 1-based position among the table's selectable rows; 0 when not known. */
  positionOf: (rowId: string) => number;
  selectAll: () => "all" | "some" | "none";
  toggle: (rowId: string) => void;
  toggleAll: () => void;
  sortChange: (sort: TableSortState) => void;
  /** A selectable row's own: adds it, and returns the function that removes it. */
  register: (rowId: string, cell: HTMLTableCellElement) => () => void;
  /** A selectable row's own, while its position names it. Positions are kept
   * current only while some row does this: they cost a pass over the rows after
   * each commit. Apart from `subscribe`, which React calls after the first
   * flush. */
  watchPositions: () => () => void;
  /** Table's own: the latest props. */
  update: (next: {
    selected: ReadonlySet<string>;
    onSelectionChange?: (selected: ReadonlySet<string>) => void;
    onSortChange?: (sort: TableSortState) => void;
  }) => void;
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

export function createTableStore(seed: readonly string[] = []): TableStore {
  let selected: ReadonlySet<string> = EMPTY_SELECTION;
  // The checkbox cell of each mounted row, and its row's id.
  const rows = new Map<HTMLTableCellElement, string>();
  // False until the first flush, when the mounted rows replace the seed.
  let live = false;
  let positions: ReadonlyMap<string, number> = numbered(seed);
  let positionWatchers = 0;
  let onSelectionChange: ((selected: ReadonlySet<string>) => void) | undefined;
  let onSortChange: ((sort: TableSortState) => void) | undefined;
  let wake: (() => void) | null = null;
  let rowsChanged = false;
  // What listeners last heard. flush compares against it.
  let flushedSelected = selected;
  const listeners = new Set<() => void>();

  const rowIds = (): Iterable<string> => (live ? rows.values() : seed);

  const rowsMoved = () => {
    if (rowsChanged) return;
    rowsChanged = true;
    wake?.();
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

  const selectAll = (): "all" | "some" | "none" => {
    let any = false;
    let every = true;
    let count = 0;
    for (const id of rowIds()) {
      count++;
      if (selected.has(id)) any = true;
      else every = false;
    }
    return count > 0 && every ? "all" : any ? "some" : "none";
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    isSelected: (rowId) => selected.has(rowId),
    positionOf: (rowId) => positions.get(rowId) ?? 0,
    selectAll,
    toggle(rowId) {
      const next = new Set(selected);
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      onSelectionChange?.(next);
    },
    // `selected` is the consumer's global set, but the rows are only the ones
    // rendered now (a page, say): act on those with set algebra rather than
    // replacing the set, or a paginated table's select-all discards the
    // selection made on other pages (final review finding, D62).
    toggleAll() {
      const next = new Set(selected);
      const clear = selectAll() === "all";
      for (const id of rowIds()) {
        if (clear) next.delete(id);
        else next.add(id);
      }
      onSelectionChange?.(next);
    },
    sortChange: (sort) => onSortChange?.(sort),
    register(rowId, cell) {
      rows.set(cell, rowId);
      rowsMoved();
      return () => {
        rows.delete(cell);
        rowsMoved();
      };
    },
    watchPositions() {
      positionWatchers++;
      rowsMoved();
      return () => {
        positionWatchers--;
      };
    },
    update(next) {
      selected = next.selected;
      onSelectionChange = next.onSelectionChange;
      onSortChange = next.onSortChange;
    },
    setWake(next) {
      wake = next;
    },
    flush() {
      live = true;
      let changed = rowsChanged || selected !== flushedSelected;
      // Rows can change places without coming or going, so the order is read
      // after every commit, for as long as somebody shows a position.
      if (positionWatchers > 0) {
        const next = numbered(inOrder());
        if (!samePositions(positions, next)) {
          positions = next;
          changed = true;
        }
      }
      rowsChanged = false;
      if (!changed) return;
      flushedSelected = selected;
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
}

export const TableContainerContext = createContext<TableContainerContextValue | undefined>(undefined);

/** What a selectable TableRow offers its row-header cell (D128): an id for a
 * cell that has none, and `register`, through which the cell reports the id it
 * ends up with, so the row's checkbox can be labelled by it. undefined outside
 * a selectable table: no row header gets a generated id there. */
export interface TableRowContextValue {
  offeredHeaderId: string;
  registerHeader: (id: string | undefined) => void;
}

export const TableRowContext = createContext<TableRowContextValue | undefined>(undefined);
