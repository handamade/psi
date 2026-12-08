import { useContext } from "react";
import type { ReactNode } from "react";
import { MenuContext } from "./Menu.js";
import { IconCheck } from "../icons/IconCheck.js";
import styles from "./menu.module.css";

export interface MenuItemProps {
  /** Item label. */
  children: ReactNode;
  /** Fires on activation; Menu then reports the dismissal via onClose("item-select") (D50). */
  onSelect: () => void;
  /** danger is for destructive actions only (house rule). @default "neutral" */
  variant?: "neutral" | "danger";
  disabled?: boolean;
  /** Makes the item one of a set of choices, exactly one of them picked
   * (D170): `role="menuitemradio"` with `aria-checked`, and a check mark
   * before the label of the checked one. Left out, the item is an action
   * (`role="menuitem"`). Give it to every item of the set, `true` on one. */
  checked?: boolean;
}

/** One action in a Menu. Renders a real <button> so activation, Enter and
 * Space come from the platform; the roving tabindex is applied by Menu's
 * keyboard hook, which finds items via [data-psi-menu-item] (D53). */
export function MenuItem({ children, onSelect, variant = "neutral", disabled = false, checked }: MenuItemProps) {
  const { close } = useContext(MenuContext);

  return (
    <button
      type="button"
      role={checked === undefined ? "menuitem" : "menuitemradio"}
      aria-checked={checked}
      data-psi-menu-item
      data-variant={variant}
      aria-disabled={disabled || undefined}
      tabIndex={-1}
      className={styles.item}
      onClick={() => {
        if (disabled) return;
        onSelect();
        close("item-select");
      }}
    >
      {checked !== undefined && (
        <span className={styles.check} aria-hidden="true">
          {checked && <IconCheck size={16} />}
        </span>
      )}
      {children}
    </button>
  );
}
