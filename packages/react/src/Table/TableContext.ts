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

/** Selection, row ids and the two callbacks, held outside React's context so
 * a row can listen for its own state alone (D172). A context value is all or
 * nothing: a new `selected` set would wake every row that reads it, though one
 * row changed. Through the store a row subscribes with useSyncExternalStore to
 * one boolean, its own, and renders only when that flips.
 *
 * Table writes the latest values while it renders, so rows rendering in the
 * same pass read them, and notifies listeners after it commits, which reaches
 * rows that did not render (a consumer's memo row). Writing during render is
 * what lets the first render, and a server render, show the selection. */
export interface TableStore {
  subscribe: (listener: () => void) => () => void;
  isSelected: (rowId: string) => boolean;
  /** 1-based position among the rows Table reads; 0 when absent. */
  positionOf: (rowId: string) => number;
  selectAll: () => "all" | "some" | "none";
  toggle: (rowId: string) => void;
  toggleAll: () => void;
  sortChange: (sort: TableSortState) => void;
  /** Table's own: the latest props. Row ids are kept when unchanged. */
  update: (next: {
    selected: ReadonlySet<string>;
    rowIds: readonly string[];
    onSelectionChange?: (selected: ReadonlySet<string>) => void;
    onSortChange?: (sort: TableSortState) => void;
  }) => void;
  /** Table's own: tells listeners, if anything they read changed since the
   * last call. */
  flush: () => void;
}

function sameIds(a: readonly string[], b: readonly string[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function createTableStore(): TableStore {
  let selected: ReadonlySet<string> = EMPTY_SELECTION;
  let rowIds: readonly string[] = [];
  let positions: Map<string, number> | null = null;
  let onSelectionChange: ((selected: ReadonlySet<string>) => void) | undefined;
  let onSortChange: ((sort: TableSortState) => void) | undefined;
  // What listeners last heard. flush compares against these.
  let flushedSelected = selected;
  let flushedIds = rowIds;
  const listeners = new Set<() => void>();

  const positionOf = (rowId: string) => {
    if (!positions) {
      positions = new Map();
      rowIds.forEach((id, i) => positions!.set(id, i + 1));
    }
    return positions.get(rowId) ?? 0;
  };

  const selectAll = (): "all" | "some" | "none" => {
    let any = false;
    let every = rowIds.length > 0;
    for (const id of rowIds) {
      if (selected.has(id)) any = true;
      else every = false;
    }
    return every ? "all" : any ? "some" : "none";
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    isSelected: (rowId) => selected.has(rowId),
    positionOf,
    selectAll,
    toggle(rowId) {
      const next = new Set(selected);
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      onSelectionChange?.(next);
    },
    // `selected` is the consumer's global set, but the row ids are only the
    // rows rendered now (a page, say): act on those with set algebra rather
    // than replacing the set, or a paginated table's select-all discards the
    // selection made on other pages (final review finding, D62).
    toggleAll() {
      const next = new Set(selected);
      if (selectAll() === "all") rowIds.forEach((id) => next.delete(id));
      else rowIds.forEach((id) => next.add(id));
      onSelectionChange?.(next);
    },
    sortChange: (sort) => onSortChange?.(sort),
    update(next) {
      selected = next.selected;
      if (!sameIds(rowIds, next.rowIds)) {
        rowIds = next.rowIds;
        positions = null;
      }
      onSelectionChange = next.onSelectionChange;
      onSortChange = next.onSortChange;
    },
    flush() {
      if (selected === flushedSelected && rowIds === flushedIds) return;
      flushedSelected = selected;
      flushedIds = rowIds;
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
