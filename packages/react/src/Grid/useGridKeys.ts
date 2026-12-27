import { useState } from "react";
import type { FocusEvent, KeyboardEvent, RefCallback } from "react";
import { TAB_STOP } from "../internal/focus/tabStop.js";
import { afterBlur, controlsIn, gridMove, hasLostFocus, inPopup, isMirrored, showInView, usesOwnKeys, viewHeight } from "../internal/gridKeys.js";
import type { GridMove } from "../internal/gridKeys.js";

export interface UseGridKeysOptions {
  /** A CSS selector for what the arrow keys go to. What it leaves out keeps its own
   * Tab stop, and so does a control that uses the arrow keys itself, such as a
   * field or a `Select`. Read once, on the first render.
   * @default 'button, a[href], [role="button"], [role="link"]' */
  items?: string;
  /** A CSS selector for the box around one tile (D239), for tiles with a field in them:
   * `"[data-tile]"`. While a field, or another control with a Tab stop of its own, has
   * the focus, the wall's stop is in the same tile: Tab goes from an amount to that
   * tile's price, to the button after the field or the one used last there. Without it
   * Tab goes to the button used last on the whole wall. Read once, on the first render. */
  tile?: string;
}

/** Spread it on the element around the tiles. */
export interface GridKeysProps {
  /** Finds the buttons and links. */
  ref: RefCallback<HTMLElement>;
  /** Moves between them. A handler of your own goes on a parent, or calls this one. */
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  /** Takes Arrow Down from a menu's button: Enter opens the menu. */
  onKeyDownCapture: (event: KeyboardEvent<HTMLElement>) => void;
  /** Remembers the one used last, where Tab comes back to. */
  onFocus: (event: FocusEvent<HTMLElement>) => void;
  /** Knows when the focus has left. */
  onBlur: (event: FocusEvent<HTMLElement>) => void;
}

const ITEMS = 'button, a[href], [role="button"], [role="link"]';

interface Placed {
  el: HTMLElement;
  box: DOMRect;
}
const middle = (box: DOMRect) => box.left + box.width / 2;

/** The items in the rows they are seen in, each from left to right. An item is in a
 * row when its middle is above the bottom of everything in it. */
function rowsOf(items: HTMLElement[]): Placed[][] {
  const placed = items.map((el) => ({ el, box: el.getBoundingClientRect() })).sort((a, b) => a.box.top - b.box.top);
  const rows: Placed[][] = [];
  let bottom = -Infinity;
  for (const item of placed) {
    if (item.box.top + item.box.height / 2 < bottom) {
      rows.at(-1)!.push(item);
      bottom = Math.min(bottom, item.box.bottom);
    } else {
      rows.push([item]);
      bottom = item.box.bottom;
    }
  }
  for (const row of rows) row.sort((a, b) => a.box.left - b.box.left);
  return rows;
}

function createGridKeys(selector: string, tile: string | undefined): GridKeysProps {
  let root: HTMLElement | null = null;
  /** The one item Tab stops at, and its place among them. */
  let current: HTMLElement | null = null;
  let index = 0;
  /** The item with the focus, also while a dialog it opened has it. */
  let focused: HTMLElement | null = null;
  /** Where up and down aim: a short row does not make them forget it. */
  let aim: number | null = null;
  /** The items, with the tabindex each had. */
  const had = new Map<HTMLElement, string | null>();

  const items = (): HTMLElement[] =>
    controlsIn(root!).filter((el) => el.matches(selector) && !usesOwnKeys(el) && !inPopup(el, root!) && (had.has(el) || el.tabIndex >= 0));

  const giveBack = (el: HTMLElement) => {
    const was = had.get(el);
    if (was == null) el.removeAttribute("tabindex");
    else el.setAttribute("tabindex", was);
    had.delete(el);
  };

  const sync = () => {
    if (!root) return;
    const all = items();
    if (!current || !all.includes(current)) current = all[Math.min(index, all.length - 1)] ?? null;
    if (current) index = all.indexOf(current);
    for (const el of all) {
      if (!had.has(el)) had.set(el, el.getAttribute("tabindex"));
      const to = el === current ? 0 : -1;
      if (el.tabIndex !== to || !el.hasAttribute("tabindex")) el.tabIndex = to;
    }
    for (const el of [...had.keys()]) if (!root.contains(el)) had.delete(el);
  };

  const onChange: MutationCallback = (records) => {
    const matters = (node: Node) => node instanceof Element && (node.matches(TAB_STOP) || node.querySelector(TAB_STOP) !== null);
    if (!records.some((r) => r.type === "attributes" || [...r.addedNodes, ...r.removedNodes].some(matters))) return;
    sync();
    rescue();
  };

  /** The focus went with an item that left the page or was turned off. Not to another
   * tile: a key already on its way must not press its button. */
  const rescue = () => {
    if (!root || !focused || !hasLostFocus(focused)) return;
    focused = null;
    if (!root.hasAttribute("tabindex")) root.tabIndex = -1;
    root.focus({ preventScroll: true });
  };

  const land = (el: HTMLElement) => {
    el.focus({ preventScroll: true });
    // The whole tile, where it fits, then the item for certain.
    let tile = el;
    while (tile.parentElement !== root) tile = tile.parentElement!;
    showInView(tile);
    showInView(el);
  };

  const target = (move: GridMove, from: HTMLElement): HTMLElement | undefined => {
    const rows = rowsOf(items());
    const r = rows.findIndex((row) => row.some((p) => p.el === from));
    if (r === -1) return undefined;
    const row = rows[r];
    const c = row.findIndex((p) => p.el === from);
    const start = (of: Placed[]) => (isMirrored(root!) ? of.at(-1) : of[0])!.el;
    const end = (of: Placed[]) => (isMirrored(root!) ? of[0] : of.at(-1))!.el;
    const x = aim ?? middle(row[c].box);
    aim = null;
    const nearest = (of: Placed[] | undefined) => {
      aim = x;
      return of?.reduce((best, p) => (Math.abs(middle(p.box) - x) < Math.abs(middle(best.box) - x) ? p : best)).el;
    };
    switch (move) {
      case "left":
        return row[c - 1]?.el;
      case "right":
        return row[c + 1]?.el;
      case "up":
        return nearest(rows[r - 1]);
      case "down":
        return nearest(rows[r + 1]);
      case "rowStart":
        return start(row);
      case "rowEnd":
        return end(row);
      case "first":
        return start(rows[0]);
      case "last":
        return end(rows.at(-1)!);
      case "pageUp":
      case "pageDown": {
        const step = move === "pageUp" ? -1 : 1;
        const room = viewHeight(root!) - row[c].box.height;
        let to = r + step;
        while (rows[to + step] && Math.abs(rows[to + step][0].box.top - row[c].box.top) <= room) to += step;
        return nearest(rows[to]);
      }
    }
  };

  /** The stop comes to the tile of a control that is not an item: where Tab goes next,
   * so after it where there is one. */
  const comeTo = (control: Element) => {
    const box = tile === undefined ? null : control.closest(tile);
    if (!root || !box || box === root || !root.contains(box)) return;
    const here = items().filter((el) => box.contains(el));
    const after = here.filter((el) => control.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
    const among = after.length > 0 ? after : here;
    if (among.length === 0 || (current && among.includes(current))) return;
    current = among[0];
    sync();
  };

  const press = (event: KeyboardEvent<HTMLElement>) => {
    const from = event.target as HTMLElement;
    const move = gridMove(event, false);
    if (!move || !root || (from !== root && !had.has(from))) return;
    event.preventDefault();
    const keep = move === "up" || move === "down" || move === "pageUp" || move === "pageDown" ? aim : null;
    aim = keep;
    const to = from === root ? current : target(move, from);
    const aimed = aim;
    if (to) land(to);
    aim = aimed;
  };

  let changes: MutationObserver | undefined;
  let sizes: ResizeObserver | undefined;

  return {
    ref(el) {
      changes?.disconnect();
      sizes?.disconnect();
      if (!el) for (const item of [...had.keys()]) giveBack(item);
      root = el;
      if (!el) return;
      sync();
      if (typeof MutationObserver !== "undefined") {
        changes = new MutationObserver(onChange);
        changes.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["disabled", "hidden", "inert"] });
      }
      // What a media query hides comes and goes with the width.
      if (typeof ResizeObserver !== "undefined") {
        sizes = new ResizeObserver(sync);
        sizes.observe(el);
      }
    },

    // A menu's button opens it with Arrow Down. Here that key goes to the next row,
    // and Enter opens the menu.
    onKeyDownCapture(event) {
      if (event.defaultPrevented || event.target === root || !(event.target as Element).matches("[aria-haspopup]")) return;
      press(event);
      if (event.defaultPrevented) event.stopPropagation();
    },

    onKeyDown(event) {
      if (!event.defaultPrevented) press(event);
    },

    onFocus(event) {
      aim = null;
      if (!had.has(event.target)) return comeTo(event.target);
      focused = event.target;
      current = event.target;
      sync();
    },

    onBlur(event) {
      const left = () => (focused = null);
      const closed = () => {
        rescue();
        if (focused !== root?.ownerDocument.activeElement) left();
      };
      afterBlur(event, event.currentTarget, left, closed);
    },
  };
}

/** The keys of a `Table` with `grid`, for things that are not a table: a wall of
 * price tiles, a board of cards with buttons (D220). Tab stops once, at the button
 * used last, and the arrow keys go from there to the next one by where it is on the
 * screen, so a `Grid` that wraps needs nothing said. Home and End go to the ends of
 * the row, Ctrl+Home and Ctrl+End to the first and the last, Page Up and Page Down
 * by what fits in the view.
 *
 * Spread it on the element around them, and name that element:
 *
 *     const keys = useGridKeys();
 *     <Grid {...keys} role="group" aria-label="Prices">…</Grid>
 *
 * The keys go to buttons and links. A field or a `Select` uses the arrow keys itself
 * and keeps its own Tab stop. For fewer, pass a CSS selector:
 * `useGridKeys({ items: "[data-price]" })`; what it leaves out keeps its Tab stop too.
 * When a tile has a field, name the box around a tile with `tile`, and Tab goes from the
 * field to the buttons of the same tile. The guide "Arrow keys between tiles" shows both.
 *
 * It sets no role and never renders your tiles. When the tile with the focus goes away,
 * or its button is disabled, the element around them takes the focus and the next arrow
 * goes on from the same place. For a ref of your own as well, call the one it returns from yours. */
export function useGridKeys({ items = ITEMS, tile }: UseGridKeysOptions = {}): GridKeysProps {
  const [props] = useState(() => createGridKeys(items, tile));
  return props;
}
