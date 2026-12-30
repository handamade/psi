import { useContext, useEffect, useId, useRef } from "react";
import type { KeyboardEvent, MouseEvent, ReactNode, Ref } from "react";
import { IconChevronRight } from "../icons/IconChevronRight.js";
import popup from "../internal/popup/popup.module.css";
import { useAnchoredPopup } from "../internal/popup/useAnchoredPopup.js";
import { useAnchorName, usePopupPlacement } from "../internal/popup/usePopupPlacement.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { MenuLevelContext, isOwn, useMenuLevel } from "./menuLevel.js";
import styles from "./menu.module.css";
import { useMenuKeyboard } from "./useMenuKeyboard.js";

export interface MenuSubmenuProps {
  /** The item's label. It names the submenu too. */
  label: ReactNode;
  /** What a `Menu` takes: `MenuItem`s and the rest, another `MenuSubmenu` too. */
  children: ReactNode;
  /** Stays reachable by the keyboard, and does not open. @default false */
  disabled?: boolean;
  /** Forwarded ref to the item. */
  ref?: Ref<HTMLButtonElement>;
}

const isRtl = (el: Element) => getComputedStyle(el).direction === "rtl";

/** An item of a Menu that opens another menu beside it (D204). It opens and
 * closes by itself, and one is open at a time in a menu. Arrow Right (Left in
 * right-to-left), Enter or Space opens it on its first item, and the other arrow
 * or Escape goes back. With a pointer it opens after a short rest or on a press,
 * and it stays open while the pointer is on its way into it. Choosing an item in
 * it closes the whole menu, as in the menu itself.
 *
 * It opens on the other side, or under its item, where there is no room beside
 * it. One level is easy to follow; for more, use a page or a `Dialog`. */
export function MenuSubmenu({ label, children, disabled = false, ref }: MenuSubmenuProps) {
  const parent = useContext(MenuLevelContext);
  const uid = useId().replace(/:/g, "");
  const menuId = `psi-submenu-${uid}`;
  const itemId = `psi-submenu-item-${uid}`;
  const isShown = parent.open && parent.openId === menuId;
  const open = isShown && !disabled;
  // Or it would come back by itself once it is no longer disabled.
  const { show } = parent;
  useEffect(() => {
    if (disabled && isShown) show(null);
  }, [disabled, isShown, show]);

  const boxRef = useRef<HTMLDivElement | null>(null);
  const itemRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const setItemRef = useMergedRef(itemRef, ref);
  /** Whether opening moves focus in: the keyboard's does, the pointer's not. */
  const openAtRef = useRef<"first" | "last" | "none">("none");
  const pointerTypeRef = useRef("");

  const { level, pointerProps } = useMenuLevel(open);
  const close = () => parent.show(null);

  // Shown before it is placed: the fallback measures it.
  useAnchorName({ popoverRef, anchorRef: itemRef, anchorName: `--psi-submenu-${uid}` });
  const popupProps = useAnchoredPopup({ popoverRef, anchorRef: itemRef, open, mode: "manual", onDismiss: close });
  usePopupPlacement({
    popoverRef,
    anchorRef: itemRef,
    open,
    placement: "end",
    alignStart: true,
  });
  const { onKeyDown, focusFirst } = useMenuKeyboard({
    popoverRef,
    triggerRef: boxRef,
    open,
    openAtRef,
    openAtDefault: "none",
    onEsc: close,
    onMove: () => level.show(null),
  });

  const enter = () => {
    if (disabled) return;
    if (open) {
      focusFirst();
      return;
    }
    openAtRef.current = "first";
    parent.show(menuId);
  };

  const onItemKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== (isRtl(event.currentTarget) ? "ArrowLeft" : "ArrowRight")) return;
    event.preventDefault();
    enter();
  };
  const onClick = (event: MouseEvent<HTMLButtonElement>) => {
    // A press of Enter, Space or a screen reader has no pointer behind it.
    if (event.detail === 0) {
      enter();
      return;
    }
    // Safari does not focus a pressed button, and the arrows start here.
    event.currentTarget.focus();
    if (open && pointerTypeRef.current === "touch") close();
    else if (!disabled) parent.show(menuId);
  };
  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isOwn(event) && event.key === (isRtl(event.currentTarget) ? "ArrowRight" : "ArrowLeft") && !event.defaultPrevented) {
      event.preventDefault();
      close();
      return;
    }
    onKeyDown(event);
  };

  return (
    <div ref={boxRef} role="none" className={styles.submenuBox}>
      <button
        ref={setItemRef}
        type="button"
        role="menuitem"
        id={itemId}
        data-psi-menu-item
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-disabled={disabled || undefined}
        tabIndex={-1}
        className={styles.item}
        onPointerDown={(event) => {
          pointerTypeRef.current = event.pointerType;
        }}
        onKeyDown={onItemKeyDown}
        onClick={onClick}
      >
        {label}
        <IconChevronRight size={16} className={styles.chevron} aria-hidden="true" />
      </button>
      <div
        ref={popoverRef}
        id={menuId}
        {...popupProps}
        {...pointerProps}
        role="menu"
        aria-labelledby={itemId}
        tabIndex={-1}
        data-psi-menu
        data-psi-submenu
        className={`${popup.popup} ${styles.menu} ${styles.submenu}`}
        onKeyDown={onMenuKeyDown}
      >
        <MenuLevelContext.Provider value={level}>{children}</MenuLevelContext.Provider>
      </div>
    </div>
  );
}
