import { isNowhere } from "./focus/focusReturn.js";
import { TAB_STOP } from "./focus/tabStop.js";

/** D220: what the keys of a grid mean, and how a stop comes into view. Shared by
 * `Table`'s `grid` and by `useGridKeys`, so the same keys do the same thing in a
 * table and on a wall of tiles. */
export type GridMove = "left" | "right" | "up" | "down" | "rowStart" | "rowEnd" | "first" | "last" | "pageUp" | "pageDown";

interface Pressed {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

const KEYS: Record<string, GridMove> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
  Home: "rowStart",
  End: "rowEnd",
  PageUp: "pageUp",
  PageDown: "pageDown",
};

/** The move a key asks for, or null. A key held with a modifier is the browser's
 * or the app's, but for Ctrl+Home and Ctrl+End. "left" and "right" are sides of the
 * screen: `mirrored` turns them for a part that reads right to left. */
export function gridMove(event: Pressed, mirrored: boolean): GridMove | null {
  const move = KEYS[event.key];
  if (move === undefined || event.altKey || event.metaKey || event.shiftKey) return null;
  if (event.ctrlKey) return move === "rowStart" ? "first" : move === "rowEnd" ? "last" : null;
  if (mirrored && move === "left") return "right";
  if (mirrored && move === "right") return "left";
  return move;
}

export const isMirrored = (el: Element): boolean => getComputedStyle(el).direction === "rtl";

/** A control that uses the arrow keys, Home or End itself: text, a value that
 * steps, one of several choices. */
const OWN_KEYS = [
  'input:not([type="checkbox"], [type="button"], [type="submit"], [type="reset"], [type="image"], [type="file"], [type="color"])',
  "select",
  "textarea",
  "iframe",
  "audio",
  "video",
  '[contenteditable]:not([contenteditable="false"])',
  ...["textbox", "searchbox", "combobox", "listbox", "slider", "spinbutton", "scrollbar", "separator", "radio", "tab", "tree", "grid", "treegrid", "region"].map(
    (role) => `[role="${role}"]`,
  ),
].join(", ");

export const usesOwnKeys = (control: Element): boolean => control.matches(OWN_KEYS);

/** What can take focus in `root`, in the page's order: not what is off or hidden.
 * With `tabbable` only what Tab stops at. */
export function controlsIn(root: Element, tabbable = false): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(TAB_STOP)).filter(
    (el) =>
      (!tabbable || el.tabIndex >= 0) &&
      !el.matches(":disabled") &&
      el.closest("[hidden], [inert]") === null &&
      // Not in jsdom, nor in older browsers.
      (el.checkVisibility?.({ visibilityProperty: true }) ?? true),
  );
}

/** Whether `el` is inside a popup that something in `root` opened: the keys there
 * are the popup's. */
export function inPopup(el: Element, root: Element): boolean {
  const popup = el.closest("dialog, [popover], [role=dialog], [role=menu], [role=listbox]");
  return popup !== null && popup !== root && root.contains(popup);
}

/** Whether `el` had the focus and can no longer have it: it is gone, or off, as a
 * button that was pressed often is. Browsers then leave the focus nowhere, some of
 * them on `el` for a moment. */
export function hasLostFocus(el: Element): boolean {
  if (el.isConnected && !el.matches(":disabled")) return false;
  const active = el.ownerDocument.activeElement;
  // Safari leaves it on a dialog that has closed until it draws again.
  return active === el || isNowhere(active) || active!.closest("dialog:not([open])") !== null;
}

/** Where the focus went from `root`, after a blur in it. `left` is called when the
 * person put it somewhere else, also nowhere, with a press on the page; not when the
 * element is gone or off, nor when only the window lost the focus. A dialog that is
 * not around `root`, and asks "Delete this one?", is not somewhere else: `closed` is
 * called once it has closed. */
export function afterBlur({ target, relatedTarget }: { target: Element; relatedTarget: EventTarget | null }, root: Element, left: () => void, closed: () => void): void {
  const went = (to: Element) => {
    if (root.contains(to)) return;
    const dialog = to.closest("dialog");
    if (dialog === null || dialog.contains(root)) left();
    else dialog.addEventListener("close", () => setTimeout(closed), { once: true });
  };
  if (relatedTarget !== null) return went(relatedTarget as Element);
  // Safari does not say that it went to a dialog, so this looks when it is there.
  setTimeout(() => {
    const active = target.ownerDocument.activeElement;
    if (!isNowhere(active)) went(active!);
    else if (target.isConnected && !target.matches(":disabled")) left();
  });
}

const px = (value: string): number => Number.parseFloat(value) || 0;

export interface InView {
  /** `el` is held in place in that direction, as a sticky header's cell or a
   * pinned column's is: nothing covers it in the first scroller around it, which
   * scrolls only when `el` is out of its view, not being held yet. */
  block?: boolean;
  inline?: boolean;
  /** What lies over the start of that scroller, in px. Its own scroll padding
   * counts too, whichever is more. */
  top?: number;
  start?: number;
}

/** What a sticky element of this size covers at a scroller's edge: it stops at the
 * scroller's padding, which an `AppShell` uses for its sticky banners (D225). */
const held = (size: number, padding: string, isPage: boolean): number => (size === 0 || isPage ? size : size + px(padding));

/** Scrolls everything around `el` as little as will show it, clear of the
 * scrollers' scroll padding. Not `scrollIntoView`: that would also scroll for what
 * is held in place. */
export function showInView(el: HTMLElement, { block = false, inline = false, top: over = 0, start = 0 }: InView = {}): void {
  const doc = el.ownerDocument;
  const page = doc.scrollingElement;
  const mirrored = isMirrored(el);
  for (let box = el.parentElement; box !== null; box = box.parentElement) {
    const style = getComputedStyle(box);
    const isPage = box === page;
    const scrolls = (overflow: string) => isPage || overflow === "auto" || overflow === "scroll" || overflow === "hidden";
    const down = scrolls(style.overflowY) && box.scrollHeight > box.clientHeight;
    const across = scrolls(style.overflowX) && box.scrollWidth > box.clientWidth;
    if (!down && !across) continue;
    const at = el.getBoundingClientRect();
    const around = isPage ? { left: 0, top: 0 } : box.getBoundingClientRect();
    const left = around.left + (isPage ? 0 : box.clientLeft);
    const top = around.top + (isPage ? 0 : box.clientTop);
    const width = isPage ? doc.documentElement.clientWidth : box.clientWidth;
    const height = isPage ? doc.documentElement.clientHeight : box.clientHeight;
    const need = (from: number, to: number, min: number, max: number) =>
      from < min || to - from > max - min ? from - min : to > max ? to - max : 0;
    const fromLeft = Math.max(px(style.scrollPaddingLeft), mirrored ? 0 : held(start, style.paddingLeft, isPage));
    const fromRight = Math.max(px(style.scrollPaddingRight), mirrored ? held(start, style.paddingRight, isPage) : 0);
    const x = !across ? 0 : inline ? need(at.left, at.right, left, left + width) : need(at.left, at.right, left + fromLeft, left + width - fromRight);
    const fromTop = Math.max(px(style.scrollPaddingTop), held(over, style.paddingTop, isPage));
    const y = !down ? 0 : block ? need(at.top, at.bottom, top + (isPage ? 0 : px(style.paddingTop)), top + height) : need(at.top, at.bottom, top + fromTop, top + height - px(style.scrollPaddingBottom));
    if (x !== 0 || y !== 0) box.scrollBy({ left: x, top: y, behavior: "instant" });
    // Held in the first scroller around it only: the next one moves the lot.
    if (down) {
      block = false;
      over = 0;
    }
    if (across) {
      inline = false;
      start = 0;
    }
  }
}

/** The height of what is seen of `el`'s surroundings: its nearest scroller's, less
 * its scroll padding, or `over`, what a sticky header covers of it. For Page Up and
 * Page Down. */
export function viewHeight(el: Element, over = 0): number {
  const doc = el.ownerDocument;
  for (let box = el.parentElement; box !== null; box = box.parentElement) {
    const style = getComputedStyle(box);
    if (box === doc.scrollingElement) break;
    if ((style.overflowY === "auto" || style.overflowY === "scroll") && box.scrollHeight > box.clientHeight) {
      return box.clientHeight - Math.max(px(style.scrollPaddingTop), held(over, style.paddingTop, false)) - px(style.scrollPaddingBottom);
    }
  }
  const page = getComputedStyle(doc.documentElement);
  return (doc.defaultView?.innerHeight ?? 0) - Math.max(px(page.scrollPaddingTop), over) - px(page.scrollPaddingBottom);
}
