import { Children, Fragment, isValidElement, useLayoutEffect, useMemo, useState } from "react";
import type { ReactNode, Ref, TableHTMLAttributes } from "react";
import styles from "./table.module.css";
import { EMPTY_SELECTION, TableContext, TableRowsContext, TableStoreContext, createTableStore } from "./TableContext.js";
import { TableBody } from "./TableBody.js";

export type TableSize = 24 | 32 | 40 | 48;

/** Controlled sort state. `null` means no column is sorted. */
export interface TableSortState {
  key: string;
  direction: "asc" | "desc";
}

/** Row ids in document order, read off the `TableBody` child's rows.
 * Computed here — not inside `TableBody` — because the select-all checkbox
 * lives in `TableHead`, `TableBody`'s sibling: a context provider mounted
 * inside `TableBody` only reaches `TableBody`'s own descendants, never a
 * sibling subtree. `Table` is the nearest common ancestor of both, so it is
 * the only place this can be computed and provided from (D62 review). */
function collectRowIds(children: ReactNode): { ids: string[]; sawBody: boolean; hasRowWithoutId: boolean } {
  const ids: string[] = [];
  let sawBody = false;
  let hasRowWithoutId = false;

  // Recurses through Fragments among `TableBody`'s own children too — not
  // just at the `Table` level — so a row list wrapped in a `<>...</>` (e.g.
  // to key a mapped group, or interleave a section header) is still found.
  // Without this, `sawBody` stays true (the body itself is visible) so the
  // "no TableBody visible" warning never fires, and the rows inside the
  // Fragment silently vanish from select-all instead (final review finding).
  const walkBodyChildren = (bodyChildren: ReactNode) => {
    Children.forEach(bodyChildren, function walkRow(row) {
      if (!isValidElement(row)) return;
      if (row.type === Fragment) {
        Children.forEach((row.props as { children?: ReactNode }).children, walkRow);
        return;
      }
      const rowId = (row.props as { rowId?: string }).rowId;
      if (typeof rowId === "string") ids.push(rowId);
      else hasRowWithoutId = true;
    });
  };

  Children.forEach(children, function walk(child) {
    if (!isValidElement(child)) return;
    if (child.type === Fragment) {
      Children.forEach((child.props as { children?: ReactNode }).children, walk);
      return;
    }
    if (child.type !== TableBody) return;
    sawBody = true;
    walkBodyChildren((child.props as { children?: ReactNode }).children);
  });
  // `sawBody` separates a structurally invisible body from a legitimately
  // empty one. A selectable table whose filters match nothing renders a real
  // but empty `TableBody` every day — warning on that would be noise, and a
  // warning that cries wolf gets ignored when it matters.
  return { ids, sawBody, hasRowWithoutId };
}

const NO_ROWS = { ids: [] as string[], sawBody: true, hasRowWithoutId: false };

/** Remaining HTML attributes land on the `<table>` (D85): `aria-label`,
 * `aria-busy` while a page loads, `id`, `data-*`. The table's own attributes
 * (`data-size`) win. */
export interface TableProps extends Omit<TableHTMLAttributes<HTMLTableElement>, "children"> {
  /** Row height in px. Without it, 40, or 24 under data-psi-density="compact" (D174).
   * Changed in 0.46.0: without `size` the table's `data-size` reads `"default"`
   * (it was `"40"`), so a selector on `[data-size="40"]` no longer matches it,
   * and `TableSize` gains 24. @default 40 */
  size?: TableSize;
  /** Pins the header while the body scrolls. */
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
  /** Renders the row-selection checkbox column. Every row needs a `rowId`,
   * which `Table` reads off the elements in `TableBody`: a row of your own
   * component (a `memo` row, say) takes `rowId` as a prop too, or select-all
   * and the row's position name skip it. */
  selectable?: boolean;
  /** Controlled selection, keyed by each `TableRow`'s `rowId`. */
  selected?: ReadonlySet<string>;
  /** Called with the next selection. See `onSortChange` on why it is optional. */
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
  /** TableHead and TableBody. */
  children: ReactNode;
  className?: string;
  /** Forwarded ref to the underlying `<table>` element. */
  ref?: Ref<HTMLTableElement>;
}

/** Data table on native table semantics. Holds no state: sorting, selection
 * and pagination are the consumer's (D62, extending D50/D53). Rendering the
 * table again does not render its rows again: a row renders when its own
 * props, its own selection or the row settings change, so rows of your own
 * component wrapped in `memo` cost nothing when another row changes (D172). */
export function Table({
  size,
  stickyHeader,
  sortable = false,
  sort = null,
  onSortChange,
  selectable = false,
  selected = EMPTY_SELECTION,
  onSelectionChange,
  selectAllLabel = "Select all rows",
  selectRowLabel = "Select row",
  children,
  className,
  ref,
  ...rest
}: TableProps) {
  const cls = [styles.table, stickyHeader && styles.sticky, className].filter(Boolean).join(" ");
  // No size: the default row, which follows data-psi-density (D174).
  const rowSize: TableSize | "default" = size ?? "default";
  // Read only when the ids are used. `children` is a new array on every render,
  // so this walk runs on every render of a selectable table; the store keeps the
  // previous ids when the new ones are equal, so rows hear of a change only
  // when there is one (D172).
  const { ids: rowIds, sawBody, hasRowWithoutId } = selectable ? collectRowIds(children) : NO_ROWS;
  if (process.env.NODE_ENV !== "production") {
    if (sortable && !onSortChange) console.warn("Psi Table: `sortable` is set without `onSortChange`; sorting will not respond.");
    if (selectable && !onSelectionChange) console.warn("Psi Table: `selectable` is set without `onSelectionChange`; selection will not respond.");
    if (selectable && !sawBody) console.warn("Psi Table: `selectable` is set but no `TableBody` is visible to `Table`. Wrapping `TableBody` in a component other than a Fragment hides its rows, and select-all will clear the selection instead of filling it.");
    if (selectable && hasRowWithoutId) console.warn("Psi Table: `selectable` is set but a row in `TableBody` has no `rowId`. That row will render without a selection checkbox and select-all will not include it. A row of your own component (a memo row, say) needs the `rowId` prop too, so `Table` can read it.");
  }

  // One store per table, for its life. Written while rendering, so rows that
  // render in this pass read the new values; flushed after commit, so rows
  // that did not render (a memo row) hear of a change that concerns them.
  const [store] = useState(createTableStore);
  store.update({ selected, rowIds, onSelectionChange, onSortChange });
  useLayoutEffect(() => store.flush());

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
          <table {...rest} ref={ref} className={cls} data-size={rowSize}>
            {children}
          </table>
        </TableRowsContext.Provider>
      </TableContext.Provider>
    </TableStoreContext.Provider>
  );
}
