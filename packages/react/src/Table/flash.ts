/** D194: a live cell's flash, one pass and one timer for the page.
 *
 * A cell says that its number changed (`flash`), in a layout effect, so every
 * cell of one commit is gathered before the browser paints. Then, in a
 * microtask, the cells in view get `data-flash` and the ones out of it get
 * nothing: an animation on every changed cell of a long table is what took
 * 1,000 rows from 120 frames a second to 14 (D181), and nobody sees most of
 * them. The stylesheet draws the tint and the fade. Attributes are written on
 * the element, not rendered, so no cell renders again to end its flash. */

import styles from "./table.module.css";

export type FlashDirection = "up" | "down";

/** How long the tint holds after the last change, in ms. */
const HOLD = 500;
/** How often the timer looks, in ms: cells that changed near each other begin
 * their fade together. */
const TICK = 100;
/** When a fade's attributes are taken off, in ms. The animation ends by itself,
 * at --psi-table-flash-duration, and after it they draw nothing. */
const CLEAR = 2000;

interface Lit {
  fading: boolean;
  /** When the hold ends, or the attributes come off. */
  until: number;
}

const changed = new Map<HTMLTableCellElement, FlashDirection>();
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
  const seen = [...changed].filter(([cell]) => {
    if (!cell.isConnected) return false;
    const table = cell.closest("table");
    let view = views.get(table);
    if (!view) views.set(table, (view = viewOf(table, cell.ownerDocument.defaultView ?? window)));
    const box = cell.getBoundingClientRect();
    return box.bottom >= view.top && box.top <= view.bottom && box.right >= view.left && box.left <= view.right;
  });
  changed.clear();
  const until = performance.now() + HOLD;
  for (const [cell, direction] of seen) {
    cell.removeAttribute("data-flash-fade");
    cell.setAttribute("data-flash", direction);
    lit.set(cell, { fading: false, until });
  }
  if (lit.size > 0) timer ??= setTimeout(tick, TICK);
}

function tick(): void {
  timer = undefined;
  const now = performance.now();
  for (const [cell, state] of lit) {
    if (now < state.until) continue;
    if (state.fading) {
      put(cell);
    } else {
      cell.setAttribute("data-flash-fade", "");
      state.fading = true;
      state.until = now + CLEAR;
    }
  }
  if (lit.size > 0) timer = setTimeout(tick, TICK);
}

/** Takes a cell's flash off. */
function put(cell: HTMLTableCellElement): void {
  cell.removeAttribute("data-flash");
  cell.removeAttribute("data-flash-fade");
  lit.delete(cell);
}

/** Flash `cell` once this commit is done. The last direction wins. */
export function flashCell(cell: HTMLTableCellElement, direction: FlashDirection): void {
  if (changed.size === 0) queueMicrotask(show);
  changed.set(cell, direction);
}

/** A cell that unmounts, or stops flashing. */
export function forgetCell(cell: HTMLTableCellElement): void {
  changed.delete(cell);
  put(cell);
}
