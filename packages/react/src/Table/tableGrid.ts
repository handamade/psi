import type { FocusEvent, KeyboardEvent, MouseEvent } from "react";
import { isComposing } from "../internal/isComposing.js";
import { afterBlur, controlsIn, gridMove, hasLostFocus, inPopup, isMirrored, showInView, usesOwnKeys, viewHeight } from "../internal/gridKeys.js";
import type { GridMove } from "../internal/gridKeys.js";

/** D220: the keys of a `<Table grid>`. It works on the page, not in React: moving
 * from cell to cell renders nothing, so a thousand rows cost what one does (D172).
 *
 * The focused cell is where the focus is; there is no second record of it to keep
 * in step. What is remembered is where to come back to. */

/** The rows the keys move over: every row of the head, the body and the foot. A
 * table that draws only some of its rows gives its own (D221): `at` then draws the
 * row it is asked for. */
export interface GridRows {
  count: () => number;
  /** -1 when it is not one of them. */
  indexOf: (row: HTMLTableRowElement) => number;
  at: (index: number) => HTMLTableRowElement | null;
  /** The row of an id, drawn for it when it was not; null when it is gone. */
  withId: (id: string) => HTMLTableRowElement | null;
  /** Every one of them is on the page. */
  drawn: boolean;
  /** The group that a row is in, or -1. */
  parentOf: (index: number) => number;
}

const levelOf = (row: Element | undefined): number => Number(row?.getAttribute("aria-level") ?? 0);

/** `table.rows` leaves out the rows of a table in a cell. */
const drawnRows = (table: () => HTMLTableElement | null): GridRows => ({
  count: () => table()?.rows.length ?? 0,
  indexOf: (row) => (row.closest("table") === table() ? row.rowIndex : -1),
  at: (index) => table()?.rows[index] ?? null,
  withId: (id) => [...(table()?.rows ?? [])].find((row) => row.dataset.rowId === id) ?? null,
  parentOf(index) {
    const { rows } = table()!;
    const level = levelOf(rows[index]);
    // 0 is a row that says nothing of its depth.
    if (level < 2) return -1;
    let i = index - 1;
    while (i >= 0 && !(levelOf(rows[i]) > 0 && levelOf(rows[i]) < level)) i--;
    return i;
  },
  drawn: true,
});

interface Place {
  cell: HTMLTableCellElement;
  /** The first column it covers, from 0. */
  column: number;
}

/** The cells that cover a row's columns, those that reach into it from a row above
 * included. */
export function placesOf(row: HTMLTableRowElement): Place[] {
  const section = row.parentElement as HTMLTableSectionElement;
  // Few tables have a cell over several rows, and only then do the rows above count.
  const rows = section.querySelector(":scope > tr > [rowspan]") ? [...section.rows].slice(0, row.sectionRowIndex + 1) : [row];
  // For each column, the cell that covers it and how many more rows it does.
  let open: { cell: HTMLTableCellElement; column: number; rows: number }[] = [];
  for (const [i, tr] of rows.entries()) {
    const carried = open.filter((o) => o !== undefined && o.rows > 0);
    const next: typeof open = [];
    for (const o of carried) for (let c = 0; c < o.cell.colSpan; c++) next[o.column + c] = { ...o, rows: o.rows - 1 };
    let column = 0;
    for (const cell of tr.cells) {
      while (next[column] !== undefined) column++;
      const start = column;
      const reach = cell.rowSpan === 0 ? rows.length - i : cell.rowSpan;
      for (let c = 0; c < cell.colSpan; c++) next[column++] = { cell, column: start, rows: reach - 1 };
    }
    open = next;
  }
  const places: Place[] = [];
  for (const o of open) if (o && places.at(-1)?.cell !== o.cell) places.push({ cell: o.cell, column: o.column });
  return places.filter(({ cell }) => getComputedStyle(cell).display !== "none");
}

/** Of `places`, the one that covers `column`, or the last. */
const placeAt = (places: Place[], column: number): Place | undefined =>
  places.find((p) => column < p.column + p.cell.colSpan) ?? places.at(-1);

/** On the width handle of a header cell (D222). */
export const HANDLE = "data-psi-table-column-handle";

/** Tab goes to a next part of it first. */
const HAS_PARTS = "input, iframe, audio, video";

/** What the pinned columns cover of the row, in px. */
export const pinnedWidth = (row: HTMLTableRowElement): number =>
  [...row.cells].reduce((sum, cell) => (getComputedStyle(cell).position === "sticky" ? sum + cell.offsetWidth : sum), 0);

const isDetail = (cell: Element): boolean => cell.parentElement!.hasAttribute("data-psi-table-detail");

/** Whether the cell has text that is not its control's. */
function hasTextBeside(cell: Element, control: Element): boolean {
  const texts = cell.ownerDocument.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const node = texts.currentNode;
    if (!node.textContent!.trim() || control.contains(node)) continue;
    if (node.parentElement!.closest("[hidden], label, [popover], dialog") === null) return true;
  }
  return false;
}

/** What has the focus when a cell does: its one control, so that a press works at
 * once, or the cell. The cell too when the control uses the arrow keys itself, or
 * has text beside it that would not be read. */
export function stopOf(cell: HTMLTableCellElement): HTMLElement {
  if (isDetail(cell)) return cell;
  const controls = controlsIn(cell).filter((control) => !control.hasAttribute(HANDLE));
  const only = controls[0];
  return controls.length === 1 && !usesOwnKeys(only) && !hasTextBeside(cell, only) ? only : cell;
}

export interface TableGrid {
  /** For the element before the table and the one after it: Tab comes in through
   * them, and goes out from them. */
  onEnter: (event: FocusEvent<HTMLElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLTableElement>) => void;
  /** `first` is the app's own `onKeyDown`: this one keeps the key from it. */
  onKeyDownCapture: (event: KeyboardEvent<HTMLTableElement>, first?: (event: KeyboardEvent<HTMLTableElement>) => void) => void;
  onKeyUp: (event: KeyboardEvent<HTMLTableElement>) => void;
  onFocus: (event: FocusEvent<HTMLTableElement>) => void;
  onBlur: (event: FocusEvent<HTMLTableElement>) => void;
  onMouseDown: (event: MouseEvent<HTMLTableElement>) => void;
  setRows: (rows: GridRows | null) => void;
  /** For a table that becomes a grid, perhaps with the focus in it already. */
  start: () => void;
  stop: () => void;
}

export interface TableGridOptions {
  table: () => HTMLTableElement | null;
  before: () => HTMLElement | null;
  after: () => HTMLElement | null;
  /** Toggles a row's selection, where rows can be selected. */
  toggleRow: (rowId: string) => void;
}

export function createTableGrid({ table, before, after, toggleRow }: TableGridOptions): TableGrid {
  let rows = drawnRows(table);
  /** Where the focus is, or was when it left. */
  let last: { row: HTMLTableRowElement; index: number; cell: HTMLTableCellElement; column: number; start: number; focused: HTMLElement } | null = null;
  /** The column a move was made for: a cell over several columns does not forget it. */
  let aim: number | null = null;
  /** Cells this made focusable: the focused one, and until the focus has moved the
   * one it goes to. */
  const made = new Set<HTMLElement>();
  let leaving = false;
  let watching = false;
  /** The row that took the place of the last one, when that has left the page. */
  let heir: Node | null = null;
  /** Shift+Space was the grid's: Firefox would press the button when it is let go. */
  let tookSpace = false;

  /** The table's own cell around `el`: a table in a cell has its own. */
  const ownCell = (el: EventTarget | null): HTMLTableCellElement | null => {
    let cell = (el as Element | null)?.closest<HTMLTableCellElement>("td, th") ?? null;
    while (cell && cell.closest("table") !== table()) cell = cell.parentElement!.closest<HTMLTableCellElement>("td, th");
    return cell;
  };

  const canStop = (row: HTMLTableRowElement | null): row is HTMLTableRowElement =>
    row !== null && row.cells.length > 0 && row.getAttribute("aria-hidden") !== "true" && getComputedStyle(row).display !== "none";

  /** The first row from `index` on, that way, which has cells to stop at. */
  const rowFrom = (index: number, step: 1 | -1): HTMLTableRowElement | null => {
    for (let i = index; i >= 0 && i < rows.count(); i += step) {
      const row = rows.at(i);
      if (canStop(row)) return row;
    }
    return null;
  };

  const inBody = (row: HTMLTableRowElement) => row.parentElement!.tagName === "TBODY";
  const firstBodyRow = (): HTMLTableRowElement | null => {
    const head = table()?.tHead?.rows.length ?? 0;
    return rowFrom(head, 1) ?? rowFrom(0, 1);
  };

  const makeFocusable = (el: HTMLElement) => {
    if (!el.matches("td, th") || el.hasAttribute("tabindex")) return;
    el.tabIndex = -1;
    made.add(el);
  };

  const focusOn = (el: HTMLElement, column: number) => {
    aim = column;
    makeFocusable(el);
    el.focus({ preventScroll: true });
    aim = null;
  };

  /** The header, when it stays in view. */
  const heldHead = (): HTMLElement | null => {
    const head = table()!.tHead;
    return head !== null && getComputedStyle(head).position === "sticky" ? head : null;
  };

  const land = (cell: HTMLTableCellElement, column: number) => {
    focusOn(stopOf(cell), column);
    const head = heldHead();
    const inline = getComputedStyle(cell).position === "sticky";
    showInView(cell, {
      block: head?.contains(cell),
      inline,
      top: head?.offsetHeight,
      // In a TableContainer this is its scroll padding too. Without one, whatever
      // scrolls does not know of the pinned columns.
      start: inline || isDetail(cell) ? 0 : pinnedWidth(cell.parentElement as HTMLTableRowElement),
    });
  };

  const landInRow = (row: HTMLTableRowElement | null, column: number): boolean => {
    const place = row && placeAt(placesOf(row), column);
    if (!place) return false;
    land(place.cell, column);
    return true;
  };

  /** Where the last row was. One that a list has moved since it had the focus says so
   * itself, also after it has left the page. */
  const lastIndex = (): number => {
    const now = rows.indexOf(last!.row);
    return Math.min(now === -1 ? last!.index : now, rows.count() - 1);
  };

  /** Comes back to the cell that had the focus last, or starts at the first one of
   * the body. */
  const enter = () => {
    if (last) {
      if (last.cell.isConnected && ownCell(last.cell) === last.cell) return void land(last.cell, keptColumn(last.cell));
      const id = last.row.dataset.rowId;
      const again = last.row.isConnected ? last.row : id !== undefined ? rows.withId(id) : null;
      if (landInRow(again ?? rowFrom(lastIndex(), -1), last.column)) return;
    }
    landInRow(firstBodyRow(), 0);
  };

  const leave = (by: "before" | "after") => {
    // The browser goes on from there once the key's event is done.
    leaving = true;
    (by === "before" ? before() : after())?.focus({ preventScroll: true });
    leaving = false;
  };

  /** Rows as high as the view from `index`, that way. */
  const pageFrom = (row: HTMLTableRowElement, step: 1 | -1): HTMLTableRowElement | null => {
    let room = viewHeight(table()!, heldHead()?.offsetHeight) - row.offsetHeight;
    let to: HTMLTableRowElement | null = null;
    for (let i = rows.indexOf(row) + step; i >= 0 && i < rows.count(); i += step) {
      const next = rows.at(i);
      if (!canStop(next)) continue;
      // From the header a page starts at the body, and never ends in the header.
      if (to !== null && !inBody(next)) break;
      room -= next.offsetHeight;
      if (to !== null && room < 0) break;
      to = next;
    }
    return to;
  };

  const columnOf = (cell: HTMLTableCellElement): number =>
    placesOf(cell.parentElement as HTMLTableRowElement).find((p) => p.cell === cell)?.column ?? 0;

  /** The column that the cell was come to for: another than its own when it covers
   * several, or when its row is short. A header cell can have moved since (D222). */
  const keptColumn = (cell: HTMLTableCellElement): number => {
    const from = columnOf(cell);
    return last?.cell === cell && last.start === from ? last.column : from;
  };

  /** The focus is on `el`, in `cell`. */
  const note = (el: HTMLElement, cell: HTMLTableCellElement) => {
    const row = cell.parentElement as HTMLTableRowElement;
    // Back in the same cell, a cell over several columns keeps the column too.
    const column = aim !== null && aim !== Infinity ? aim : keptColumn(cell);
    last = { row, index: rows.indexOf(row), cell, column, start: columnOf(cell), focused: el };
    heir = null;
    for (const other of made) {
      if (other === el) continue;
      other.removeAttribute("tabindex");
      made.delete(other);
    }
    watch(true);
  };

  const go = (move: GridMove, cell: HTMLTableCellElement) => {
    const row = cell.parentElement as HTMLTableRowElement;
    const column = keptColumn(cell);
    const index = rows.indexOf(row);
    const places = placesOf(row);
    const at = places.findIndex((p) => p.cell === cell);
    const across = (place: Place | undefined) => place && land(place.cell, place.column);
    switch (move) {
      case "left":
        if (at > 0) return across(places[at - 1]);
        // Rows in groups: from the start of a row to the name of its group.
        return void (levelOf(row) > 1 && landInRow(rows.at(rows.parentOf(index)), 0));
      case "right":
        return across(places[at + 1]);
      case "rowStart":
        return across(places[0]);
      case "rowEnd":
        return across(places.at(-1));
      case "up":
        return landInRow(rowFrom(index - 1, -1), column);
      case "down":
        return landInRow(rowFrom(index + Math.max(1, cell.rowSpan), 1), column);
      case "first":
        return landInRow(firstBodyRow(), 0);
      case "last":
        return landInRow(rowFrom(rows.count() - 1, -1), Infinity);
      case "pageUp":
      case "pageDown":
        return landInRow(pageFrom(row, move === "pageUp" ? -1 : 1), column);
    }
  };

  /** Focus went with what left the page or was turned off: the nearest cell that
   * stayed takes it, and never a control in it. Nobody asked for the move, so a key
   * already on its way must not press the button of another row. Nothing scrolls. */
  const rescue = (records: MutationRecord[]) => {
    if (!last) return;
    // The row that took its place, or else the one before it. Kept, because the
    // focus may be in a dialog that asked, and come back later.
    const beside = (side: "nextSibling" | "previousSibling") => {
      let node: Node | null = heir ?? last!.row;
      while (node && !node.isConnected) {
        const gone: Node = node;
        node = records.find((r) => [...r.removedNodes].includes(gone))?.[side] ?? null;
      }
      return node;
    };
    if (!last.row.isConnected) heir = beside("nextSibling") ?? beside("previousSibling");
    if (!hasLostFocus(last.focused)) return;
    // A popup in the cell sees to its own.
    if (last.focused.isConnected && inPopup(last.focused, last.cell)) return;
    const { column } = last;
    const take = (row: HTMLTableRowElement | null): boolean => {
      const place = row && placeAt(placesOf(row), column);
      if (place) focusOn(place.cell, column);
      return Boolean(place);
    };
    if (last.cell.isConnected) return focusOn(last.cell, column);
    if (last.row.isConnected && take(last.row)) return;
    // Beside a row that stayed out of view for the focus is no row that follows it.
    const near = rows.drawn && heir instanceof HTMLTableRowElement ? heir : null;
    take(canStop(near) ? near : rowFrom(lastIndex(), -1));
  };
  const observer = typeof MutationObserver === "undefined" ? null : new MutationObserver(rescue);
  const watch = (on: boolean) => {
    if (on === watching) return;
    watching = on;
    if (on) observer?.observe(table()!, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled"] });
    else observer?.disconnect();
  };

  /** The dialog that had the focus has closed. */
  const dialogClosed = () => {
    if (!table()) return;
    rescue([]);
    if (!table()!.contains(table()!.ownerDocument.activeElement)) watch(false);
  };

  const onCell = (el: EventTarget, cell: HTMLTableCellElement) => el === cell || el === stopOf(cell);

  return {
    onEnter(event) {
      if (leaving) return;
      const caption = table()?.caption;
      const stops = caption ? controlsIn(caption, true) : [];
      // The caption is not in the grid, but it is between the two elements.
      if (stops.length > 0 && event.currentTarget === before()) stops[0].focus();
      else enter();
    },

    // A menu's button opens it with Arrow Down. In a grid that key goes to the next
    // row, and Enter opens the menu, so the grid takes it before the button does.
    onKeyDownCapture(event, first) {
      const cell = ownCell(event.target);
      if (event.defaultPrevented || !cell || !(event.target as Element).matches("[aria-haspopup]") || !onCell(event.target, cell)) return;
      const move = gridMove(event, isMirrored(table()!));
      if (!move) return;
      event.stopPropagation();
      first?.(event);
      if (event.defaultPrevented) return;
      event.preventDefault();
      go(move, cell);
    },

    onKeyUp(event) {
      if (event.key !== " " || !tookSpace) return;
      tookSpace = false;
      event.preventDefault();
    },

    onKeyDown(event) {
      if (isComposing(event)) return;
      const target = event.target as HTMLElement;
      const caption = table()!.caption;
      if (event.key === "Tab" && caption?.contains(target)) {
        const stops = controlsIn(caption, true);
        // An app puts the focus on the caption itself after a page change.
        const at = target === caption ? -1 : stops.indexOf(target);
        if (at === -1 && target !== caption) return;
        if (event.shiftKey) {
          if (at <= 0) leave("before");
        } else if (at === stops.length - 1) {
          event.preventDefault();
          enter();
        } else if (at === -1) {
          event.preventDefault();
          stops[0].focus();
        }
        return;
      }
      const cell = ownCell(target);
      if (!cell || event.defaultPrevented || inPopup(target, cell)) return;
      const outside = onCell(target, cell);

      if (event.key === "Tab" && !event.altKey && !event.ctrlKey && !event.metaKey) {
        if (outside) {
          const stops = event.shiftKey && caption ? controlsIn(caption, true) : [];
          if (stops.length === 0) return leave(event.shiftKey ? "before" : "after");
          event.preventDefault();
          return stops.at(-1)!.focus();
        }
        // In a cell: on to its next control, and from the last one out. Not `target`:
        // a grid in this cell may have put the focus on its own way out.
        const inside = controlsIn(cell, true);
        const from = target.ownerDocument.activeElement as HTMLElement;
        const at = inside.indexOf(from);
        if (at === -1) return;
        if (!event.shiftKey && at === inside.length - 1) return leave("after");
        const to = event.shiftKey && at === 0 ? cell : inside[at + (event.shiftKey ? -1 : 1)];
        // Safari's Tab goes past buttons and links, so this goes to them. The rest is
        // the browser's: it knows the parts of a date field and the one stop of a
        // group of radio buttons.
        if (usesOwnKeys(to) || (from.matches(HAS_PARTS) && to !== cell)) return;
        event.preventDefault();
        makeFocusable(to);
        to.focus();
        return;
      }

      if (outside) {
        const move = gridMove(event, isMirrored(table()!));
        if (move) {
          event.preventDefault();
          go(move, cell);
          return;
        }
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        // On a button too, which it would press. A row that can be selected says so.
        const row = cell.parentElement as HTMLTableRowElement;
        if (event.key === " " && event.shiftKey && row.dataset.rowId !== undefined && row.hasAttribute("aria-selected")) {
          event.preventDefault();
          tookSpace = true;
          if (!event.repeat) toggleRow(row.dataset.rowId);
        } else if (target !== cell) {
          // Past the sort button, to the width of its column.
          const handle = event.key === "F2" && !event.shiftKey && cell.querySelector<HTMLElement>(`:scope > [${HANDLE}][tabindex]`);
          if (!handle) return;
          event.preventDefault();
          handle.focus();
        } else if ((event.key === "Enter" || event.key === "F2") && !event.shiftKey) {
          const first = controlsIn(cell)[0];
          if (first) {
            event.preventDefault();
            first.focus();
          } else if (event.key === "Enter") {
            // A subtotal has nothing of its own to open: the group opens or closes.
            row.querySelector<HTMLElement>(":scope > th > [data-psi-table-group]")?.click();
          }
        }
      } else if (event.key === "Escape" || event.key === "F2") {
        event.preventDefault();
        land(cell, keptColumn(cell));
      }
    },

    onFocus(event) {
      const cell = ownCell(event.target);
      if (cell) note(event.target, cell);
    },

    onBlur(event) {
      afterBlur(event, event.currentTarget, () => watch(false), dialogClosed);
    },

    onMouseDown(event) {
      const cell = ownCell(event.target);
      if (!cell || event.defaultPrevented) return;
      // The browser gives the focus to the nearest thing that can take it.
      if ((event.target as Element).closest("label") === null) makeFocusable(cell);
    },

    setRows(next) {
      rows = next ?? drawnRows(table);
    },

    start() {
      const active = table()?.ownerDocument.activeElement as HTMLElement | null | undefined;
      const cell = active && ownCell(active);
      if (cell) note(active, cell);
    },

    stop() {
      watch(false);
    },
  };
}
