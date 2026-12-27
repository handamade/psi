import { useContext, useLayoutEffect } from "react";
import type { RefObject } from "react";
import { TableContainerContext } from "./TableContext.js";
import type { TablePinsContextValue } from "./TableContext.js";
import { pinnedWidth, placesOf } from "./tableGrid.js";
import { showInView } from "../internal/gridKeys.js";

/** The rules in table.module.css go to this many cells: the checkbox, the open
 * button and six columns of the app's. */
export const MAX_PINNED = 8;
/** On the table, how many cells of a row are held; on a header cell, which one it is. */
export const PINNED = "data-psi-table-pinned";
/** Of the visible width, the most that pinned columns take. */
export const MOST = 0.6;

/** What scrolls `el` sideways: a cell sticks to the same one. */
export function scrollerOf(el: Element): Element {
  for (let box = el.parentElement; box !== null; box = box.parentElement) {
    if (/auto|scroll|hidden/.test(getComputedStyle(box).overflowX) && box !== el.ownerDocument.body) return box;
  }
  return el.ownerDocument.documentElement;
}

/** Not as it is drawn: a table may come in under an animation that scales it. */
export const widthOf = (cell: Element): number => Number.parseFloat(getComputedStyle(cell).width) || cell.getBoundingClientRect().width;

/** Holds the first `count` columns in place (D220). A sticky cell needs its distance
 * from the edge, which is the width of the pinned columns before it, so they are
 * measured, again when one of them or the view changes size. The body's cells take
 * theirs from the table's custom properties, by their place in the row; no cell
 * renders for it. */
export function TablePins({ table, count, leads, columns, onChange }: {
  table: RefObject<HTMLTableElement | null>;
  count: number;
  /** Psi's own columns among them. */
  leads: number;
  /** Changes when a column comes, goes or moves. */
  columns: string;
  /** For the rows of groups: where the held columns start. */
  onChange: (pins: TablePinsContextValue | null) => void;
}) {
  const setPinSize = useContext(TableContainerContext)?.setPinSize;
  useLayoutEffect(() => {
    const el = table.current!;
    const scroller = setPinSize ? el.parentElement! : scrollerOf(el);
    let marked: HTMLElement[] = [];
    let sized: Element[] = [];
    let was = "";

    const place = () => {
      const rows = [...(el.tHead?.rows ?? [])];
      if (rows.length === 0 && el.tBodies[0]?.rows[0]) rows.push(el.tBodies[0].rows[0]);
      const places = rows.flatMap(placesOf);
      const one = Array.from({ length: count }, (_, c) => places.find((p) => p.column === c && p.cell.colSpan === 1)?.cell);
      const widths = one.map((cell) => (cell ? widthOf(cell) : 0));
      const view = scroller.clientWidth || Infinity;
      let held = 0;
      let size = 0;
      const starts: number[] = [];
      for (const [i, width] of widths.entries()) {
        if (one[i] === undefined || size + width > view * MOST) break;
        starts.push(size);
        size += width;
        held = i + 1;
      }
      // The checkboxes alone are not worth the room.
      if (held <= leads) held = size = 0;

      const now = `${held} ${starts.join(" ")} ${size}`;
      const cells = [...new Set(places.filter((p) => p.cell.closest("thead") && p.column + p.cell.colSpan <= held))];
      for (const cell of marked) if (!cells.some((p) => p.cell === cell)) cell.removeAttribute(PINNED);
      marked = cells.map((p) => p.cell);
      for (const p of cells) p.cell.setAttribute(PINNED, `${p.column + 1}${p.column + p.cell.colSpan === held ? " last" : ""}`);
      if (now !== was) {
        was = now;
        if (held > 0) el.setAttribute(PINNED, String(held));
        else el.removeAttribute(PINNED);
        for (let i = 1; i <= MAX_PINNED; i++) {
          if (i <= held) el.style.setProperty(`--_psi-table-pin-${i}`, `${starts[i - 1]}px`);
          else el.style.removeProperty(`--_psi-table-pin-${i}`);
        }
        setPinSize?.(held > 0 ? size : undefined);
        onChange(held > 0 ? { starts: starts.slice(0, held) } : null);
      }
      const next = one.filter((cell) => cell !== undefined);
      if (next.length !== sized.length || next.some((cell, i) => cell !== sized[i])) {
        for (const cell of sized) sizes?.unobserve(cell);
        for (const cell of next) sizes?.observe(cell);
        sized = next;
      }
    };

    const sizes = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(place);
    place();
    sizes?.observe(scroller);
    // A header cell can come from a component that renders by itself.
    const cells = typeof MutationObserver === "undefined" || !el.tHead ? undefined : new MutationObserver(place);
    if (el.tHead) cells?.observe(el.tHead, { childList: true, subtree: true });

    // Tab to a control behind a pinned column: Safari does not scroll for it, nor
    // does any browser in a scroller of the app's own, which has no scroll padding.
    // `relatedTarget` tells it from React putting the focus back after a new order.
    const onFocus = (event: FocusEvent) => {
      const to = event.target as HTMLElement;
      const cell = to.closest<HTMLTableCellElement>("td, th");
      if (event.relatedTarget === null || cell?.closest("table") !== el || !to.matches(":focus-visible")) return;
      if (getComputedStyle(cell).position !== "sticky") showInView(to, { block: true, start: pinnedWidth(cell.parentElement as HTMLTableRowElement) });
    };
    el.addEventListener("focusin", onFocus);
    return () => {
      el.removeEventListener("focusin", onFocus);
      sizes?.disconnect();
      cells?.disconnect();
      el.removeAttribute(PINNED);
      for (const cell of marked) cell.removeAttribute(PINNED);
      for (let i = 1; i <= MAX_PINNED; i++) el.style.removeProperty(`--_psi-table-pin-${i}`);
      setPinSize?.(undefined);
      onChange(null);
    };
  }, [table, count, leads, columns, setPinSize, onChange]);
  return null;
}
