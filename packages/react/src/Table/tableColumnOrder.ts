import type { TableColumn } from "./tableColumns.js";

/** D222: the arithmetic of moving a column. A gap is a place between two shown
 * columns: 0 is before the first, `count` after the last. */
export interface ColumnGroups {
  /** Columns shown. */
  count: number;
  /** Of them, the ones at the start that stay in place. */
  pinned: number;
  /** The columns under each header cell that covers several, `end` not among them. */
  spans: readonly { start: number; end: number }[];
}

/** The gaps the column at `at` may go to: among its own kind, pinned or not, in its
 * own group, and never into another one. */
export function gapsFor(at: number, { count, pinned, spans }: ColumnGroups): number[] {
  const isPinned = at < pinned;
  return Array.from({ length: count + 1 }, (_, gap) => gap).filter(
    (gap) =>
      (isPinned ? gap <= pinned : gap >= pinned) &&
      spans.every(({ start, end }) => (start <= at && at < end ? start <= gap && gap <= end : gap <= start || gap >= end)),
  );
}

/** Where one step takes it, or undefined at the end of its way. */
export function stepGap(at: number, by: -1 | 1, groups: ColumnGroups): number | undefined {
  const gaps = gapsFor(at, groups);
  // The gaps on either side of the column are where it is.
  return by > 0 ? gaps.find((gap) => gap > at + 1) : gaps.filter((gap) => gap < at).at(-1);
}

/** The list with the shown column at `at` in `gap`. */
export function movedColumns(columns: readonly TableColumn[], at: number, gap: number): readonly TableColumn[] {
  if (gap === at || gap === at + 1) return columns;
  const shown = columns.filter((c) => c.visible);
  const moved = shown[at];
  const next = columns.filter((c) => c !== moved);
  // Next to the column it passed last, so a hidden one between them stays where it is.
  next.splice(gap > at ? next.indexOf(shown[gap - 1]) + 1 : next.indexOf(shown[gap]), 0, moved);
  return next;
}

/** The list with one column's width, or without it. */
export function withWidth(columns: readonly TableColumn[], id: string, width: number | undefined): TableColumn[] {
  return columns.map((column) => {
    if (column.id !== id) return column;
    const next = { ...column, width };
    if (width === undefined) delete next.width;
    return next;
  });
}
