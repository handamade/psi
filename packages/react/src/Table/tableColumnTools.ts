import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { controlsIn, inPopup, isMirrored, showInView, usesOwnKeys } from "../internal/gridKeys.js";
import { isNowhere } from "../internal/focus/focusReturn.js";
import { spokenText } from "../internal/announcer/spokenText.js";
import { gapsFor, movedColumns, stepGap, withWidth } from "./tableColumnOrder.js";
import type { ColumnGroups } from "./tableColumnOrder.js";
import type { TableColumn } from "./tableColumns.js";
import { MOST, PINNED, scrollerOf, widthOf } from "./TablePins.js";
import { HANDLE, pinnedWidth, placesOf } from "./tableGrid.js";

/** D222: what changes a column's width and place. It works on the page: a drag
 * writes to one `<col>`, or to the header cell in hand, and React hears of it once,
 * at the end. So no row renders for a drag, whatever the app does with the list. */

/** On the table, and on the page's root for the cursor, while something is dragged: "width" or "order". */
const DRAGGING = "data-psi-table-dragging";
/** On the header cell in hand. */
const HELD = "data-psi-table-held";
/** On the header cell where the one in hand would go: at its "start" or its "end". */
const DROP = "data-psi-table-drop";
/** How far down the line of a drag goes, and how far the cell in hand is from its place. */
const LINE = "--_psi-table-line-size";
const SHIFT = "--_psi-table-shift";

const STEP = 8;
const BIG_STEP = 32;
/** Under this a press is a press. */
const SLACK = 4;
/** How near an edge the table scrolls, and by how much a frame at most, in px. */
const EDGE = 40;
const FASTEST = 16;

export interface ColumnPlace {
  /** Among the shown columns. */
  index: number;
  /** As it is drawn, in px. */
  width: number;
  isLast: boolean;
  /** The width its entry had when the table first saw it. */
  first: number | undefined;
}

export interface ColumnLimits {
  min: number;
  max: number;
}

export interface ColumnToolsState {
  columns: readonly TableColumn[];
  shown: readonly TableColumn[];
  /** Psi's own columns before them. */
  leads: number;
  pinned: number;
  onChange: ((columns: TableColumn[]) => void) | undefined;
  widthText: (width: number) => string;
  /** Says where a column is now. */
  say: (column: string, position: number, count: number) => void;
}

export interface ColumnTools {
  subscribe: (listener: () => void) => () => void;
  /** Which column a header cell heads; undefined until it is known, null when it heads
   * none, as one over several. The same object while nothing changes. */
  placeOf: (cell: Element | null | undefined) => ColumnPlace | null | undefined;
  update: (state: ColumnToolsState) => void;
  /** Looks again at which cell heads which column, and ends a move that has arrived. */
  locate: () => void;
  dragWidth: (event: ReactPointerEvent<HTMLElement>, limits: ColumnLimits) => void;
  keyWidth: (event: KeyboardEvent<HTMLElement>, limits: ColumnLimits, ownWidth: boolean) => void;
  /** Back to the first width; `ownWidth`: the header cell has a width itself. */
  resetWidth: (handle: Element, ownWidth: boolean) => void;
  dragOrder: (event: ReactPointerEvent<HTMLTableCellElement>) => void;
  keyOrder: (event: KeyboardEvent<HTMLTableCellElement>) => void;
  stop: () => void;
}

/** In ms, how long an app may take to draw a move. */
const ANSWER = 2000;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Whether a press or a key at `target` is the header cell's, not a field's in it
 * nor a popup's. */
function isHeaders(target: Element, cell: Element): boolean {
  if (!cell.contains(target) || inPopup(target, cell)) return false;
  for (let el: Element | null = target; el !== null && el !== cell; el = el.parentElement) {
    if (usesOwnKeys(el) && !el.hasAttribute(HANDLE)) return false;
  }
  return true;
}

/** Follows one pointer until it is let go. On the window: also when what it began on
 * leaves the page. */
function follow(event: ReactPointerEvent<HTMLElement>, move: (event: PointerEvent) => void, done: (keep: boolean, stillDown: boolean) => void): () => void {
  const { pointerId } = event;
  const win = event.currentTarget.ownerDocument.defaultView!;
  const onMove = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    // The release went elsewhere: to a dialog of the system, or a lost window.
    if ((ev.buttons & 1) === 0) end(true, false);
    else move(ev);
  };
  const onEnd = (ev: PointerEvent) => {
    if (ev.pointerId === pointerId) end(ev.type === "pointerup", false);
  };
  const onKey = (ev: globalThis.KeyboardEvent) => {
    if (ev.key !== "Escape") return;
    // Not for the dialog around the table.
    ev.preventDefault();
    ev.stopPropagation();
    end(false, true);
  };
  // A link in a header cell has a drag of the browser's own.
  const onDragStart = (ev: DragEvent) => ev.preventDefault();
  const end = (keep: boolean, stillDown: boolean) => {
    win.removeEventListener("pointermove", onMove, true);
    win.removeEventListener("pointerup", onEnd, true);
    win.removeEventListener("pointercancel", onEnd, true);
    win.removeEventListener("keydown", onKey, true);
    win.removeEventListener("dragstart", onDragStart, true);
    done(keep, stillDown);
  };
  win.addEventListener("pointermove", onMove, true);
  win.addEventListener("pointerup", onEnd, true);
  win.addEventListener("pointercancel", onEnd, true);
  win.addEventListener("keydown", onKey, true);
  win.addEventListener("dragstart", onDragStart, true);
  return () => end(false, true);
}

/** The release at the end of a drag is a click too, on the sort button it began on. */
function swallowClick(win: Window, stillDown: boolean): void {
  const off = () => win.removeEventListener("click", swallow, true);
  const swallow = (ev: Event) => {
    ev.preventDefault();
    ev.stopPropagation();
    off();
  };
  // Some browsers send none.
  const over = () => setTimeout(off);
  win.addEventListener("click", swallow, true);
  if (stillDown) win.addEventListener("pointerup", over, { capture: true, once: true });
  else over();
}

export function createColumnTools(table: () => HTMLTableElement | null): ColumnTools {
  let state: ColumnToolsState = { columns: [], shown: [], leads: 0, pinned: 0, onChange: undefined, widthText: String, say: () => {} };
  let places = new Map<Element, ColumnPlace>();
  let located = false;
  /** The cell that heads each shown column. */
  let heads: HTMLTableCellElement[] = [];
  let spans: ColumnGroups["spans"] = [];
  const first = new Map<string, number | undefined>();
  const listeners = new Set<() => void>();
  /** Ends the drag that is on, and takes it back. */
  let cancel: (() => void) | null = null;
  /** A move that was reported, until the app has drawn it. */
  let pending: { id: string; to: number; from: HTMLElement | null; nth: number; order: string; at: number } | null = null;

  const cellOf = (el: Element) => el.closest<HTMLTableCellElement>("th")!;
  const groups = (): ColumnGroups => ({ count: state.shown.length, pinned: state.pinned, spans });
  /** A width that the app does not give in px can have changed with the page. */
  const widthAt = ({ index }: ColumnPlace) => state.shown[index].width ?? (Math.round(widthOf(heads[index])) || 0);
  const orderOf = (columns: readonly TableColumn[]) => columns.map((c) => c.id).join("\n");
  const report = (columns: readonly TableColumn[]) => state.onChange?.([...columns]);

  const sayPlace = (index: number) => {
    const name = heads[index] ? spokenText(heads[index], `[hidden], [${HANDLE}]`) : "";
    state.say(name || state.shown[index].id, index + 1, state.shown.length);
  };

  /** A pinned column may grow until the pinned ones take what they may of the view:
   * past that it would let go of its place, and of the pointer. */
  const greatest = (index: number, now: number, max: number): number => {
    const el = table()!;
    const held = Number(el.getAttribute(PINNED) ?? 0);
    const last = heads[held - 1 - state.leads];
    if (index + state.leads >= held || !last) return max;
    const size = Number.parseFloat(el.style.getPropertyValue(`--_psi-table-pin-${held}`)) + widthOf(last);
    const room = (scrollerOf(el).clientWidth || Infinity) * MOST - size;
    return Math.min(max, Math.max(now, Math.floor(now + room)));
  };

  /** Marks what is dragged, and draws lines down the table. */
  const begin = (kind: "width" | "order", cell: HTMLTableCellElement) => {
    const el = table()!;
    const lined = new Set<HTMLElement>([cell]);
    const measure = () => {
      for (const one of lined) one.style.setProperty(LINE, `${el.getBoundingClientRect().bottom - one.getBoundingClientRect().top}px`);
    };
    const root = el.ownerDocument.documentElement;
    for (const one of [el, root]) one.setAttribute(DRAGGING, kind);
    cell.setAttribute(HELD, "");
    measure();
    // A narrower column can make rows higher.
    const sizes = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    sizes?.observe(el);
    return {
      line(one: HTMLElement) {
        lined.add(one);
        measure();
      },
      end() {
        sizes?.disconnect();
        for (const one of [el, root]) one.removeAttribute(DRAGGING);
        cell.removeAttribute(HELD);
        for (const one of lined) one.style.removeProperty(LINE);
      },
    };
  };

  const setWidth = (index: number, width: number) => {
    const { id } = state.shown[index];
    if (width !== state.shown[index].width) report(withWidth(state.columns, id, width));
  };

  const resetWidth = (handle: Element, ownWidth: boolean) => {
    const place = places.get(cellOf(handle));
    const column = place && state.shown[place.index];
    if (!column) return;
    const width = ownWidth ? undefined : first.get(column.id);
    if (width !== column.width) report(withWidth(state.columns, column.id, width));
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    placeOf: (cell) => (cell && located ? (places.get(cell) ?? null) : undefined),

    update(next) {
      // Under a drag the columns have become others.
      if (cancel && orderOf(next.shown) !== orderOf(state.shown)) cancel();
      state = next;
      for (const { id, width } of next.columns) if (!first.has(id)) first.set(id, width);
    },

    locate() {
      const next = new Map<Element, ColumnPlace>();
      const covers: { start: number; end: number }[] = [];
      heads = [];
      for (const { cell, column } of [...(table()?.tHead?.rows ?? [])].flatMap(placesOf)) {
        const start = column - state.leads;
        if (start < 0) continue;
        if (cell.colSpan > 1) covers.push({ start, end: start + cell.colSpan });
        // Of two in one column the lower one.
        else if (start < state.shown.length) heads[start] = cell;
      }
      spans = covers;
      heads.forEach((cell, index) => {
        const width = state.shown[index].width ?? (Math.round(widthOf(cell)) || 0);
        const now: ColumnPlace = { index, width, isLast: index === state.shown.length - 1, first: first.get(state.shown[index].id) };
        const was = places.get(cell);
        next.set(cell, was && (Object.keys(now) as (keyof ColumnPlace)[]).every((key) => was[key] === now[key]) ? was : now);
      });
      const changed = !located || next.size !== places.size || [...next].some(([cell, place]) => places.get(cell) !== place);
      places = next;
      located = true;
      if (changed) for (const listener of listeners) listener();

      if (!pending) return;
      const { id, to, from, nth, order, at } = pending;
      if (orderOf(state.shown) === order) return;
      pending = null;
      // The app kept the old order then, and this is a change of its own.
      if (Date.now() - at > ANSWER) return;
      const cell = heads[to];
      // The app made something else of it.
      if (state.shown[to]?.id !== id || !cell) return;
      sayPlace(to);
      const active = cell.ownerDocument.activeElement;
      if (!from || !(isNowhere(active) || table()!.tHead!.contains(active))) return;
      // React keeps the focus on a cell it moves. An app that draws its cells without a
      // `key` of their own has changed what the cells say instead.
      const stop = from.isConnected && cell.contains(from) ? from : nth === -1 ? cell : controlsIn(cell)[nth];
      if (stop && stop !== stop.ownerDocument.activeElement) {
        if (stop === cell && !cell.hasAttribute("tabindex")) cell.tabIndex = -1;
        stop.focus({ preventScroll: true });
      }
      const inline = getComputedStyle(cell).position === "sticky";
      showInView(cell, { block: true, inline, start: inline ? 0 : pinnedWidth(cell.parentElement as HTMLTableRowElement) });
    },

    dragWidth(event, { min, max }) {
      const handle = event.currentTarget;
      const cell = cellOf(handle);
      const place = places.get(cell);
      const col = place && table()!.querySelector(":scope > colgroup")?.children[place.index + state.leads];
      if (event.button !== 0 || cancel || !place || !(col instanceof HTMLElement)) return;
      // Its default is to select the text that the pointer passes.
      event.preventDefault();
      handle.focus({ preventScroll: true });
      handle.setPointerCapture?.(event.pointerId);
      const { index } = place;
      const from = widthAt(place);
      const most = greatest(index, from, max);
      const by = isMirrored(table()!) ? -1 : 1;
      const x = event.clientX;
      let width = from;
      const drag = begin("width", cell);
      const say = (now: string, text: string) => {
        handle.setAttribute("aria-valuenow", now);
        handle.setAttribute("aria-valuetext", text);
      };
      cancel = follow(
        event,
        (ev) => {
          const next = clamp(Math.round(from + by * (ev.clientX - x)), Math.min(min, from), most);
          if (next === width) return;
          width = next;
          col.style.width = `${next}px`;
          say(String(next), state.widthText(next));
        },
        (keep) => {
          cancel = null;
          drag.end();
          // As React knows it, which can have changed since: it writes the new one, or the
          // app has said no.
          const known = state.shown[index]?.width;
          col.style.width = known === undefined ? "" : `${known}px`;
          const shows = places.get(cell)?.width ?? from;
          say(String(shows), state.widthText(shows));
          if (keep && width !== from) setWidth(index, width);
        },
      );
    },

    keyWidth(event, { min, max }, ownWidth) {
      const handle = event.currentTarget;
      const place = places.get(cellOf(handle));
      if (event.altKey || event.ctrlKey || event.metaKey || !place) return;
      const now = widthAt(place);
      const step = event.shiftKey ? BIG_STEP : STEP;
      const right = isMirrored(table()!) ? -step : step;
      const next = { ArrowRight: now + right, ArrowLeft: now - right, Home: min, End: max }[event.key];
      if (next === undefined && event.key !== "Enter") return;
      event.preventDefault();
      if (cancel) return;
      if (next === undefined) resetWidth(handle, ownWidth);
      else setWidth(place.index, clamp(next, Math.min(min, now), Math.max(now, greatest(place.index, now, max))));
    },

    resetWidth,

    dragOrder(event) {
      const cell = event.currentTarget;
      const target = event.target as Element;
      const place = places.get(cell);
      // A finger scrolls the table.
      if (event.button !== 0 || event.pointerType === "touch" || cancel || !place || !isHeaders(target, cell) || target.closest(`[${HANDLE}]`)) return;
      const { index } = place;
      const el = table()!;
      const win = el.ownerDocument.defaultView!;
      const { pointerId, clientX: from } = event;
      const isPinned = index < state.pinned;
      const mirrored = isMirrored(el);
      const scroller = scrollerOf(el);
      const scrolled = scroller.scrollLeft;
      let going: { drag: ReturnType<typeof begin>; edges: { gap: number; x: number }[]; least: number; most: number; view: [number, number] } | null = null;
      let gap = index;
      let marked: HTMLElement | null = null;
      let last = from;
      let frame = 0;

      /** The line of a gap is on the cell after it, but not on one that is not pinned
       * for a pinned column: that one may be scrolled away. */
      const anchor = (at: number): [HTMLTableCellElement | undefined, "start" | "end"] =>
        at === state.shown.length || (isPinned && at > 0) ? [heads[at - 1], "end"] : [heads[at], "start"];

      const lift = () => {
        const edges = gapsFor(index, groups()).flatMap((at) => {
          const [beside, side] = anchor(at);
          const box = beside?.getBoundingClientRect();
          return box ? [{ gap: at, x: (side === "start") === mirrored ? box.right : box.left }] : [];
        });
        const xs = edges.map((edge) => edge.x);
        const box = cell.getBoundingClientRect();
        const outer = scroller === el.ownerDocument.documentElement ? { left: 0, right: scroller.clientWidth } : scroller.getBoundingClientRect();
        const held = pinnedWidth(cell.parentElement as HTMLTableRowElement);
        cell.setPointerCapture?.(pointerId);
        going = {
          drag: begin("order", cell),
          edges,
          least: Math.min(...xs) - box.left,
          most: Math.max(...xs) - box.right,
          view: mirrored ? [outer.left, outer.right - held] : [outer.left + held, outer.right],
        };
        return going;
      };

      const mark = (next: number) => {
        if (next === gap) return;
        gap = next;
        marked?.removeAttribute(DROP);
        marked = null;
        if (gap === index || gap === index + 1) return;
        const [beside, side] = anchor(gap);
        if (!beside) return;
        marked = beside;
        beside.setAttribute(DROP, side);
        going!.drag.line(beside);
      };

      const settle = () => {
        const { edges, least, most } = going!;
        const x = last + (isPinned ? 0 : scroller.scrollLeft - scrolled);
        cell.style.setProperty(SHIFT, `${clamp(x - from, least, most)}px`);
        let nearest = edges[0];
        for (const edge of edges) if (Math.abs(edge.x - x) < Math.abs(nearest.x - x)) nearest = edge;
        mark(nearest.gap);
      };

      /** Near an edge that the pointer has gone towards, the table scrolls. */
      const pull = (): number => {
        const [start, end] = going!.view;
        if (isPinned) return 0;
        if (last > from && last > end - EDGE) return Math.min(FASTEST, (last - end + EDGE) / 4);
        if (last < from && last < start + EDGE) return -Math.min(FASTEST, (start + EDGE - last) / 4);
        return 0;
      };
      const scroll = () => {
        frame = 0;
        const by = pull();
        const was = scroller.scrollLeft;
        if (by !== 0) scroller.scrollLeft += by;
        if (scroller.scrollLeft === was) return;
        settle();
        frame = win.requestAnimationFrame(scroll);
      };

      cancel = follow(
        event,
        (ev) => {
          last = ev.clientX;
          if (!going) {
            if (Math.abs(last - from) < SLACK || lift().edges.length === 0) return;
          }
          settle();
          if (frame === 0 && pull() !== 0) frame = win.requestAnimationFrame(scroll);
        },
        (keep, stillDown) => {
          cancel = null;
          if (!going) return;
          win.cancelAnimationFrame(frame);
          going.drag.end();
          marked?.removeAttribute(DROP);
          cell.style.removeProperty(SHIFT);
          swallowClick(win, stillDown);
          if (!keep || gap === index || gap === index + 1) return;
          pending = { id: state.shown[index].id, to: gap > index ? gap - 1 : gap, from: null, nth: -1, order: orderOf(state.shown), at: Date.now() };
          report(movedColumns(state.columns, index, gap));
        },
      );
    },

    keyOrder(event) {
      const cell = event.currentTarget;
      const place = places.get(cell);
      const isArrow = event.key === "ArrowLeft" || event.key === "ArrowRight";
      if (!isArrow || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.defaultPrevented || !isHeaders(event.target as Element, cell)) return;
      // Also at an edge: in some browsers it goes a page back.
      event.preventDefault();
      if (cancel || !place) return;
      const { index } = place;
      const gap = stepGap(index, (event.key === "ArrowRight") !== isMirrored(table()!) ? 1 : -1, groups());
      if (gap === undefined) return sayPlace(index);
      const from = cell.ownerDocument.activeElement as HTMLElement;
      pending = { id: state.shown[index].id, to: gap > index ? gap - 1 : gap, from, nth: controlsIn(cell).indexOf(from), order: orderOf(state.shown), at: Date.now() };
      report(movedColumns(state.columns, index, gap));
    },

    stop: () => cancel?.(),
  };
}
