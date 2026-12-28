import { useLayoutEffect } from "react";
import { widthOf } from "./TablePins.js";
import { placesOf } from "./tableGrid.js";
import type { TableColumn } from "./tableColumns.js";

const LEAST = "--_psi-table-least";
const LAST = "--_psi-table-last";
/** In px, of a column without a width; also in table.module.css. */
const UNSIZED = 160;

/** Keeps the last column's room (D239). In the fixed layout a column without a width gets
 * what is left, which can be nothing. So the table is never narrower than the others and
 * that column's own width, and past that it scrolls. The others' width is measured: it
 * may be a length that follows the font or the density. One in percent is not: it grows
 * with the table, which would grow with it. */
export function TableLastColumn({ table, shown }: { table: () => HTMLTableElement | null; shown: readonly TableColumn[] }) {
  useLayoutEffect(() => {
    const el = table();
    const last = shown.at(-1);
    if (!el || !last) return;
    let watched: Element[] = [];
    const set = (name: string, value: string | null) => {
      if (value === null) el.style.removeProperty(name);
      else if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
    };
    const fit = () => {
      const heads = [...(el.tHead?.rows ?? [])].flatMap(placesOf);
      const end = Math.max(...heads.map((p) => p.column + p.cell.colSpan));
      const own = heads.filter((p) => p.column + p.cell.colSpan === end);
      // Of two in one column the lower one, as for the handles.
      const cell = own.filter((p) => p.cell.colSpan === 1).at(-1)?.cell;
      let percent = 0;
      let shared = 0;
      const next: Element[] = [];
      for (const { cell: head, column } of heads) {
        if (own.some((p) => p.cell === head)) continue;
        const index = column - (end - shown.length);
        const width = head.colSpan === 1 && index >= 0 && shown[index].width === undefined ? head.style.width : "";
        if (width.includes("%")) {
          percent += Number.parseFloat(width) || 0;
          shared += widthOf(head);
        } else next.push(head);
      }
      if (next.length !== watched.length || next.some((one, i) => one !== watched[i])) {
        for (const one of watched) sizes?.unobserve(one);
        for (const one of next) sizes?.observe(one);
        watched = next;
      }
      const width = !cell ? null : last.width === undefined ? cell.style.width || `${UNSIZED}px` : `${last.width}px`;
      // The others take all of it, whatever the table's width: there is no room to fill.
      const full = percent >= 100;
      const fixed = cell ? Math.max(0, Math.round((widthOf(el) - widthOf(cell) - shared) * 100) / 100) : 0;
      set(LAST, full ? width : null);
      set(LEAST, full || !width || width.includes("%") ? null : percent > 0 ? `calc((${fixed}px + ${width}) / ${1 - percent / 100})` : `calc(${fixed}px + ${width})`);
    };
    const sizes = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(fit);
    // A header cell can come from a component that renders by itself, or later.
    const cells = typeof MutationObserver === "undefined" ? undefined : new MutationObserver(fit);
    fit();
    cells?.observe(el.tHead ?? el, { childList: true, subtree: true });
    return () => {
      sizes?.disconnect();
      cells?.disconnect();
      set(LEAST, null);
      set(LAST, null);
    };
  }, [table, shown]);
  return null;
}
