import { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { layoutRect } from "../internal/popup/popupOrigin.js";
import { isOnTheWay } from "./pointerPath.js";

const MENU = "[data-psi-menu]";
const ITEM = "[data-psi-menu-item]";

/** How long the pointer rests on an item before its submenu opens. */
export const SUBMENU_HOVER_MS = 100;
/** How long the pointer may take over other items on its way into a submenu. */
export const SUBMENU_REACH_MS = 300;

/** One menu, and the one submenu open in it (D204). */
export interface MenuLevel {
  /** Whether this menu is open. */
  open: boolean;
  /** The id of the open submenu's own menu element. */
  openId: string | null;
  show: (id: string | null) => void;
}

/** What a MenuSubmenu reads of the menu it is an item of. */
export const MenuLevelContext = createContext<MenuLevel>({ open: false, openId: null, show: () => {} });

/** The items of this menu, and not those of a submenu inside it. Disabled ones
 * too (D131). */
export const itemsOf = (menu: HTMLElement | null): HTMLElement[] =>
  menu ? Array.from(menu.querySelectorAll<HTMLElement>(ITEM)).filter((item) => item.closest(MENU) === menu) : [];

/** Whether an event came from this menu itself, not from a submenu in it: React
 * bubbles both to it. */
export const isOwn = (event: { target: EventTarget; currentTarget: Element }) =>
  (event.target as Element).closest(MENU) === event.currentTarget;

const submenuOf = (item: HTMLElement) =>
  item.getAttribute("aria-haspopup") === "menu" && item.getAttribute("aria-disabled") !== "true"
    ? item.getAttribute("aria-controls")
    : null;

/** Which submenu of a menu is open, and what the pointer does about it (D204).
 * Spread `pointerProps` on the menu element. */
export function useMenuLevel(open: boolean) {
  const [openId, show] = useState<string | null>(null);
  if (!open && openId !== null) show(null);

  const timer = useRef<{ handle: number; id: string | null } | null>(null);
  /** Where the pointer was last on a submenu's item, and which submenu that is:
   * a key or a press may have opened another. Null once it is in the submenu. */
  const from = useRef<{ id: string; x: number; y: number } | null>(null);
  /** When it left that item for another. */
  const leftAt = useRef<number | null>(null);

  const cancel = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current.handle);
    timer.current = null;
  }, []);
  useEffect(() => cancel, [cancel, open]);

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch") return;
    if (!isOwn(event)) {
      // It is in the submenu: what it passed on the way no longer counts.
      cancel();
      from.current = leftAt.current = null;
      return;
    }
    const later = (id: string | null, ms: number, act: () => void) => {
      cancel();
      timer.current = {
        id,
        handle: window.setTimeout(() => {
          timer.current = null;
          act();
        }, ms),
      };
    };
    const rest = (id: string | null) => {
      if (id !== null) later(id, SUBMENU_HOVER_MS, () => show(id));
      else cancel();
    };

    const item = (event.target as Element).closest<HTMLElement>(ITEM);
    const id = item && submenuOf(item);
    const at = { x: event.clientX, y: event.clientY };
    if (openId === null) {
      from.current = id === null ? null : { id, ...at };
      if (timer.current?.id !== id || id === null) rest(id);
      return;
    }
    if (!item) return;
    if (id === openId) {
      cancel();
      from.current = { id, ...at };
      leftAt.current = null;
      return;
    }
    const move = () => {
      from.current = id === null ? null : { id, ...at };
      leftAt.current = null;
      show(null);
      rest(id);
    };
    const submenu = event.currentTarget.ownerDocument.getElementById(openId);
    if (from.current?.id === openId && submenu) {
      leftAt.current ??= Date.now();
      const left = SUBMENU_REACH_MS - (Date.now() - leftAt.current);
      if (left > 0 && isOnTheWay(from.current, at, layoutRect(submenu))) {
        later(id, left, move);
        return;
      }
    }
    move();
  };

  const level = useMemo<MenuLevel>(() => ({ open, openId, show }), [open, openId]);
  return { level, pointerProps: { onPointerMove, onPointerLeave: cancel } };
}
