import { useLayoutEffect } from "react";
import { widthOf } from "./TablePins.js";
import { placesOf } from "./tableGrid.js";
import type { TableColumn } from "./tableColumns.js";

const LEAST = "--_psi-table-least";
/** In px, of a column without a width; also in table.module.css. */
const UNSIZED = 160;

/** Keeps the last column's room (D239). In the fixed layout a column without a width gets
 * what is left, which can be nothing. So the table is never narrower than the others and
 * that column's own width, and past that it scrolls. The others' width is measured: it
 * may be a length that follows the font or the density. */
export function TableLastColumn({ table, shown }: { table: () => HTMLTableElement | null; shown: readonly TableColumn[] }) {
  useLayoutEffect(() => {
    const el = table();
    const last = shown.at(-1);
    if (!el || !last) return;
    let watched: Element[] = [];
    const fit = () => {
      const heads = [...(el.tHead?.rows ?? [])].flatMap(placesOf);
      const end = Math.max(...heads.map((p) => p.column + p.cell.colSpan));
      const own = heads.filter((p) => p.column + p.cell.colSpan === end);
      // Of two in one column the lower one, as for the handles.
      const cell = own.filter((p) => p.cell.colSpan === 1).at(-1)?.cell;
      const next = heads.filter((p) => !own.includes(p)).map((p) => p.cell);
      if (next.length !== watched.length || next.some((one, i) => one !== watched[i])) {
        for (const one of watched) sizes?.unobserve(one);
        for (const one of next) sizes?.observe(one);
        watched = next;
      }
      if (!cell) return el.style.removeProperty(LEAST);
      const least = last.width === undefined ? cell.style.width || `${UNSIZED}px` : `${last.width}px`;
      const now = `calc(${widthOf(el) - widthOf(cell)}px + ${least})`;
      if (el.style.getPropertyValue(LEAST) !== now) el.style.setProperty(LEAST, now);
    };
    const sizes = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(fit);
    // A header cell can come from a component that renders by itself, or later.
    const cells = typeof MutationObserver === "undefined" ? undefined : new MutationObserver(fit);
    fit();
    cells?.observe(el.tHead ?? el, { childList: true, subtree: true });
    return () => {
      sizes?.disconnect();
      cells?.disconnect();
      el.style.removeProperty(LEAST);
    };
  }, [table, shown]);
  return null;
}
