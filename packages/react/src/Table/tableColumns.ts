import { Children, createElement, isValidElement, useEffect, useRef } from "react";
import type { ReactNode, RefObject } from "react";
import { TableCaption } from "./TableCaption.js";
import { MAX_PINNED } from "./TablePins.js";
import { placesOf } from "./tableGrid.js";

/** One column of a table: what a dialog of columns edits and an app stores for a
 * person (D169, D220). A list of them is in the order they are shown. */
export interface TableColumn {
  /** Your own key for the column. Not shown. */
  id: string;
  /** Whether you render its cells. */
  visible: boolean;
  /** In px, padding and border included. */
  width?: number;
  /** It stays at the start while the others scroll sideways. */
  pinned?: "start";
}

/** Of the cells that can be held, two are left for the checkbox and the open button. */
const MOST_COLUMNS = MAX_PINNED - 2;

/** How many of the shown columns are pinned: the run at the start. */
export function pinnedColumns(shown: readonly TableColumn[]): number {
  const loose = shown.findIndex((c) => c.pinned !== "start");
  return Math.min(loose === -1 ? shown.length : loose, MOST_COLUMNS);
}

/** Whether the table's own caption comes first. One in a component of the app's is
 * not seen, and the `<colgroup>` then comes before it, which every browser takes. */
export function startsWithCaption(children: ReactNode): boolean {
  const first = Children.toArray(children)[0];
  return isValidElement(first) && first.type === TableCaption;
}

/** The widths as a `<colgroup>`, or null without any, unless they can come. The last
 * column has none when it `fills` the room that is left. */
export function colgroupOf(shown: readonly TableColumn[], leads: number, always = false, fills = false): ReactNode {
  if (!always && !shown.some((c) => c.width !== undefined)) return null;
  return createElement(
    "colgroup",
    null,
    // The checkbox and the open button have their own width.
    ...Array.from({ length: leads }, () => createElement("col")),
    ...shown.map((c, i) =>
      createElement("col", { style: c.width === undefined || (fills && i === shown.length - 1) ? undefined : { width: c.width } }),
    ),
  );
}

/** Development only: a list that does not say what the table shows. */
export function useColumnWarnings(table: RefObject<HTMLTableElement | null>, shown: readonly TableColumn[] | undefined, leads: number, resizable: boolean, fills: boolean) {
  const warned = useRef(new Set<string>());
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !shown) return;
    const warn = (key: string, text: string) => {
      if (warned.current.has(key)) return;
      warned.current.add(key);
      console.warn(`Psi Table: ${text}`);
    };
    const pinned = pinnedColumns(shown);
    const late = shown.slice(pinned).find((c) => c.pinned === "start");
    if (late && pinned === MOST_COLUMNS) warn("most", `at most ${MOST_COLUMNS} columns can be pinned; "${late.id}" scrolls with the rest.`);
    else if (late) warn("late", `the pinned columns are the first ones of \`columns\`; "${late.id}" comes after one that is not pinned, and scrolls with the rest.`);
    const row = table.current?.tHead?.rows[0];
    if (!row) return;
    const bare = shown.slice(0, fills ? -1 : undefined).find((c) => c.width === undefined);
    if (resizable && bare && [...row.cells].some((cell) => cell.colSpan > 1)) {
      warn("width", `with \`resizableColumns\` and a grouped header every entry of \`columns\` needs a \`width\`; "${bare.id}" has none, and the room that is left goes to it.`);
    }
    const cells = [...row.cells].reduce((n, cell) => n + cell.colSpan, 0) - leads;
    if (cells !== shown.length) {
      warn("count", `\`columns\` has ${shown.length} visible entries and the header ${cells} columns. They are matched by their place, so leave the checkbox and the open button out of the list and the cells of a hidden column out of the rows.`);
    }
    const groups = [...(table.current?.tHead?.rows ?? [])].flatMap(placesOf);
    if (groups.some((p) => p.column < pinned + leads && p.column + p.cell.colSpan > pinned + leads)) {
      warn("group", "a header cell covers pinned columns and others. It scrolls with the others; give each side a header cell of its own.");
    }
  });
}
