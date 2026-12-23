/** D194: a live cell's flash, one pass and one timer for the page.
 *
 * A cell says that its number changed (`flash`), in a layout effect, so every
 * cell of one commit is gathered before the browser paints. Then, in a
 * microtask, the cells in view get `data-psi-table-flash` and the ones out of it get
 * nothing: an animation on every changed cell of a long table is what took
 * 1,000 rows from 120 frames a second to 14 (D181), and nobody sees most of
 * them. The stylesheet draws the tint and the fade. Attributes are written on
 * the element, not rendered, so no cell renders again to end its flash. */

import type { RefObject } from "react";
import styles from "./table.module.css";

export type FlashDirection = "up" | "down";

/** How long the tint holds after the last change, in ms. */
const HOLD = 500;
/** How often the timer looks, in ms: cells that changed near each other begin
 * their fade together. */
const TICK = 100;
const FLASH = "data-psi-table-flash";
const FADE = "data-psi-table-flash-fade";
/** The attributes come off when the fade ends: left on, a row that moved, or a
 * table shown again, would play it again. This is for a page that sends no
 * animation event, in ms: styles missing, or a test's DOM. */
const CLEAR = 2000;

interface Lit {
  fading: boolean;
  /** When the hold ends, or the attributes come off. */
  until: number;
}

type CellRef = RefObject<HTMLTableCellElement | null>;

const changed = new Map<CellRef, FlashDirection>();
const lit = new Map<HTMLTableCellElement, Lit>();
let timer: ReturnType<typeof setTimeout> | undefined;

type Edges = Pick<DOMRect, "left" | "top" | "right" | "bottom">;

/** What of the page a table's cells can be seen in: the window, and the
 * TableContainer around it when there is one. */
function viewOf(table: Element | null, page: Window): Edges {
  const window = { left: 0, top: 0, right: page.innerWidth, bottom: page.innerHeight };
  const box = table?.closest(`.${styles.container}`)?.getBoundingClientRect();
  if (!box) return window;
  return {
    left: Math.max(window.left, box.left),
    top: Math.max(window.top, box.top),
    right: Math.min(window.right, box.right),
    bottom: Math.min(window.bottom, box.bottom),
  };
}

function show(): void {
  const views = new Map<Element | null, Edges>();
  // Read every position, then write: a read after a write would lay the page
  // out again for each cell.
  const seen = [...changed].flatMap(([ref, direction]): [HTMLTableCellElement, FlashDirection][] => {
    const cell = ref.current;
    // A table in a closed tab has no box, and would flash when shown.
    if (!cell?.isConnected || cell.checkVisibility?.() === false) return [];
    const table = cell.closest("table");
    let view = views.get(table);
    if (!view) views.set(table, (view = viewOf(table, cell.ownerDocument.defaultView ?? window)));
    const box = cell.getBoundingClientRect();
    const inView = box.bottom >= view.top && box.top <= view.bottom && box.right >= view.left && box.left <= view.right;
    return inView ? [[cell, direction]] : [];
  });
  changed.clear();
  const until = performance.now() + HOLD;
  for (const [cell, direction] of seen) {
    cell.removeAttribute(FADE);
    cell.setAttribute(FLASH, direction);
    lit.set(cell, { fading: false, until });
  }
  if (lit.size > 0) timer ??= setTimeout(tick, TICK);
}

function tick(): void {
  timer = undefined;
  const now = performance.now();
  for (const [cell, state] of lit) {
    if (!cell.isConnected) {
      put(cell);
    } else if (now < state.until) {
      continue;
    } else if (state.fading) {
      put(cell);
    } else {
      cell.addEventListener("animationend", faded);
      cell.addEventListener("animationcancel", faded);
      cell.setAttribute(FADE, "");
      state.fading = true;
      state.until = now + CLEAR;
    }
  }
  if (lit.size > 0) timer = setTimeout(tick, TICK);
}

/** The fade ended, or was cut short by a move or by hiding the table. A cell
 * that changed again meanwhile holds its new tint. */
function faded(event: AnimationEvent): void {
  const cell = event.currentTarget as HTMLTableCellElement;
  if (event.target === cell && lit.get(cell)?.fading) put(cell);
}

/** Takes a cell's flash off. */
function put(cell: HTMLTableCellElement): void {
  cell.removeEventListener("animationend", faded);
  cell.removeEventListener("animationcancel", faded);
  cell.removeAttribute(FLASH);
  cell.removeAttribute(FADE);
  lit.delete(cell);
}

/** Flash a cell once this commit is done. The last direction wins. */
export function flashCell(cell: CellRef, direction: FlashDirection): void {
  if (changed.size === 0) queueMicrotask(show);
  changed.set(cell, direction);
}

/** A cell that unmounts, or stops flashing: a change not yet shown is dropped.
 * One that is lit goes out by itself, or with its element. */
export function forgetCell(cell: CellRef): void {
  changed.delete(cell);
}
