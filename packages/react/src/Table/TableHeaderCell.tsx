import { useContext, useId, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import type { CSSProperties, ReactNode, Ref, ThHTMLAttributes } from "react";
import styles from "./table.module.css";
import { MOVE_KEYS, TableColumnHandle, limitsOf } from "./TableColumnHandle.js";
import { TableColumnToolsContext, TableContext, TableStoreContext } from "./TableContext.js";
import { TableSortMark } from "./TableSortMark.js";
import { useFormat } from "../PsiProvider/useFormat.js";
import { controlsIn } from "../internal/gridKeys.js";
import { useMergedRef } from "../internal/useMergedRef.js";

export interface TableHeaderCellProps extends Omit<ThHTMLAttributes<HTMLTableCellElement>, "children"> {
  /** Sort key this column emits. Enables the sort control when the table is `sortable`.
   * Any string is a key, an empty one too: leave it out for a column that does not
   * sort. Changed in 0.48.0: a press on a header with an empty `sortKey` is reported;
   * it did nothing before. */
  sortKey?: string;
  /** The directions this column can be sorted in, in the order presses ask for
   * them (D200): `["asc"]` for a column your data sorts one way only,
   * `["desc", "asc"]` to start with the newest first. With one direction the
   * unsorted mark has one arrow, and a press never asks for the other; once the
   * column is sorted, and unless the table has `onSortClear` or `sorts`, a press
   * does nothing and the button is `aria-disabled`. @default ["asc", "desc"] */
  sortDirections?: readonly ("asc" | "desc")[];
  /** The column's width: a number is px, a string any CSS length or
   * percentage (`"30%"`), padding and border included (D181). Exact with
   * `<Table layout="fixed">`, which reads it from the first header row only. In
   * the auto layout it is a request, and content that does not fit widens the
   * column. With a grouped header, put the widths in a
   * `<colgroup>` instead; in a selectable table start it with an empty `<col />`,
   * which is the checkbox column's. */
  width?: number | string;
  /** The least the column gets, in px (D222). A person cannot make it narrower in a
   * table with `resizableColumns`: 64 there without it. In the auto layout content that
   * breaks anywhere cannot shrink it further either, which is what gives a column of
   * text its room beside a long value. `layout="fixed"` does not read it. */
  minWidth?: number;
  /** The most a person can make the column, in px, with `resizableColumns` (D222). The
   * same as `minWidth` takes its handle away. @default 800 */
  maxWidth?: number;
  /** The column's sort, when `Table` does not sort it: no `sortable`, or no
   * `sortKey`. Draw the arrow with `TableSortMark`. On a column `Table` sorts,
   * its own value wins. Changed in 0.46.0: yours was always dropped (D181). */
  "aria-sort"?: "none" | "ascending" | "descending" | "other";
  /** Right-aligns and renders tabular figures (D62). */
  numeric?: boolean;
  /** Header label. */
  children?: ReactNode;
  className?: string;
  /** Forwarded ref to the `<th>`. */
  ref?: Ref<HTMLTableCellElement>;
}

const neverChanges = () => () => {};

type Direction = "asc" | "desc";
const BOTH: readonly Direction[] = ["asc", "desc"];

/** What a press asks for: a direction, null to leave the sort, or undefined for
 * nothing. A sort in a direction the column does not offer goes to its first. */
function nextDirection(offered: readonly Direction[], now: Direction | undefined, clears: boolean): Direction | null | undefined {
  const at = now === undefined ? -1 : offered.indexOf(now);
  if (at + 1 < offered.length) return offered[at + 1];
  if (clears) return null;
  return offered.length > 1 ? offered[0] : undefined;
}

/** The width in table.module.css of a column without one, when people change widths. */
const UNSIZED = 160;

/** `<th scope="col">`, in the heading font (D195). `aria-sort` belongs on the th, never on the inner
 * button — assistive tech reads the sort state from the column header. The
 * element carries `data-psi-table-header-cell`, a stable hook (D181). */
export function TableHeaderCell({
  sortKey,
  sortDirections,
  width,
  minWidth,
  maxWidth,
  "aria-sort": ownAriaSort,
  numeric,
  children,
  className,
  style,
  ref,
  ...rest
}: TableHeaderCellProps) {
  const { sortable, sorts, multiSort, sortClears, sortOrderLabel } = useContext(TableContext);
  const store = useContext(TableStoreContext);
  const { format } = useFormat();
  const orderId = useId();
  const isSortable = sortable && sortKey !== undefined;
  const at = isSortable ? sorts.findIndex((s) => s.key === sortKey) : -1;
  const direction = sorts[at]?.direction;
  // ARIA asks for aria-sort on one header at a time, so with several sorted
  // columns the first has it. "none" on the others would be false.
  const ariaSort = !isSortable
    ? ownAriaSort
    : direction === undefined
      ? "none"
      : at > 0
        ? undefined
        : direction === "asc"
          ? "ascending"
          : "descending";

  const offered = sortDirections?.length ? sortDirections : BOTH;
  const next = nextDirection(offered, direction, sortClears);
  const ordered = direction !== undefined && sorts.length > 1;

  const columnTools = useContext(TableColumnToolsContext);
  const cell = useRef<HTMLTableCellElement | null>(null);
  const setRef = useMergedRef(cell, ref);
  const place = useSyncExternalStore(
    columnTools?.tools.subscribe ?? neverChanges,
    () => columnTools?.tools.placeOf(cell.current),
    () => undefined,
  );
  const ids = useId();
  const labelId = `${ids}-label`;
  const { colSpan = 1, "aria-label": ownLabel, "aria-labelledby": ownLabelledBy, onKeyDown, onPointerDown } = rest;
  const resizable = columnTools !== undefined && columnTools.resizable && colSpan === 1;
  const limits = limitsOf(minWidth, maxWidth, place?.first ?? (typeof width === "number" ? width : undefined));
  // Null: it heads no column, as the header of a group of which one column is left.
  const hasHandle = resizable && place !== null && limits.min < limits.max && !(columnTools.lastFills && (place === undefined || place.isLast));
  // Its own label alone names the cell: a screen reader says the name with every cell
  // of the column, and the handle's is not part of it.
  const isNamed = ownLabel !== undefined || ownLabelledBy !== undefined;
  const cellId = rest.id ?? (hasHandle && isNamed ? ids : undefined);
  const movable = columnTools?.movable && place ? columnTools : undefined;
  // What the keys that move the column work on: a control of Psi's, else the cell. In a
  // grid the cell gets the focus without a Tab stop of its own.
  const unsized = Math.min(Math.max(UNSIZED, limits.min), limits.max);
  const isStop = movable !== undefined && !isSortable && !hasHandle;

  // D239: a column that comes to the end or leaves it can lose what had the focus, its
  // handle or the cell's own tab stop. In a grid the cell takes it by itself.
  const handleHadFocus = useRef(false);
  const inGrid = columnTools?.grid;
  useLayoutEffect(() => {
    const el = cell.current;
    const lost = handleHadFocus.current;
    handleHadFocus.current = false;
    if (!el || inGrid) return;
    if (!hasHandle && lost) (controlsIn(el)[0] ?? el).focus({ preventScroll: true });
    else if (hasHandle && el.ownerDocument.activeElement === el) el.querySelector<HTMLElement>("[data-psi-table-column-handle]")?.focus({ preventScroll: true });
  }, [hasHandle, inGrid]);

  const label = isSortable && resizable ? <span className={styles.sortLabel}>{children}</span> : children;
  const content = isSortable ? (
    <>
      <button
        type="button"
        className={styles.sortButton}
        aria-disabled={next === undefined || undefined}
        aria-describedby={ordered ? orderId : undefined}
        aria-keyshortcuts={movable && MOVE_KEYS}
        onClick={next === undefined ? undefined : () => store.sortBy(sortKey, next)}
      >
        {label}
        <TableSortMark direction={direction} only={offered.length === 1 ? offered[0] : undefined} />
        {/* There in every state, so a label does not move when the number comes. */}
        {multiSort && (
          <span className={styles.sortPosition} aria-hidden="true">
            {ordered && format(at + 1, { kind: "count", notation: "standard" })}
          </span>
        )}
      </button>
      {/* A description, and hidden: in the name it would be read with every
          cell of the column. */}
      {ordered && (
        <span id={orderId} hidden>
          {sortOrderLabel(at + 1, sorts.length, direction)}
        </span>
      )}
    </>
  ) : (
    children
  );

  const sizes: CSSProperties = {
    ...(width !== undefined && { width }),
    ...(minWidth !== undefined && !columnTools?.resizable && { minWidth }),
    // The stylesheet's width is not within these limits.
    ...(resizable && width === undefined && unsized !== UNSIZED && { width: unsized }),
  };

  return (
    <th
      {...(isStop && { "aria-keyshortcuts": MOVE_KEYS, ...(!movable.grid && { tabIndex: 0 }) })}
      // It has been the last one, or can be: without the attribute it would let go of the
      // focus before the handle can take it.
      {...(movable?.lastFills && !movable.grid && !isSortable && hasHandle && { tabIndex: -1 })}
      {...rest}
      {...(columnTools?.movable && {
        // The app's own first: `preventDefault()` keeps the key or the press from it.
        // Also over several columns, where the browser would go a page back.
        onKeyDown: (event) => {
          onKeyDown?.(event);
          if (!event.defaultPrevented) columnTools.tools.keyOrder(event);
        },
      })}
      {...(movable && {
        onPointerDown: (event) => {
          onPointerDown?.(event);
          if (!event.defaultPrevented) movable.tools.dragOrder(event);
        },
      })}
      {...(resizable && !isNamed && { "aria-labelledby": labelId })}
      id={cellId}
      ref={setRef}
      scope="col"
      style={Object.keys(sizes).length === 0 ? style : { ...sizes, ...style }}
      className={[styles.headerCell, resizable && place?.isLast && styles.lastHeader, className].filter(Boolean).join(" ")}
      data-numeric={numeric || undefined}
      data-psi-table-header-cell=""
      aria-sort={ariaSort}
    >
      {resizable ? (
        <>
          <span id={labelId} className={styles.headerLabel}>
            {content}
          </span>
          {hasHandle && (
            <TableColumnHandle
              context={columnTools}
              place={place}
              limits={limits}
              ownWidth={width !== undefined}
              hadFocus={handleHadFocus}
              id={`${ids}-handle`}
              labelledBy={isNamed ? (ownLabelledBy ?? cellId!) : labelId}
            />
          )}
        </>
      ) : (
        content
      )}
    </th>
  );
}
