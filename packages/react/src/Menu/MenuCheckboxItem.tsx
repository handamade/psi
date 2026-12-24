import type { ReactNode } from "react";
import { MenuChoice } from "./MenuChoice.js";

export interface MenuCheckboxItemProps {
  /** Item label: what is on when the tick shows ("Grid lines"). Keep the same
   * words in both states. */
  children: ReactNode;
  /** Whether it is on (controlled). */
  checked: boolean;
  /** Called with the other state when the user chooses the item. */
  onCheckedChange: (checked: boolean) => void;
  /** Stays reachable by the keyboard, and does nothing when chosen. @default false */
  disabled?: boolean;
  /** Ask the menu to close (`onClose("item-select")`) when the item is chosen
   * (D204). @default false */
  closeOnSelect?: boolean;
}

/** A Menu item that turns one thing on or off (D193): a tick shows that it is
 * on. The menu stays open, so several can be changed in one visit; the change
 * applies at once.
 *
 * Changed in 0.48.0: choosing it no longer closes the menu. For the old way, pass
 * `closeOnSelect` (D204). */
export function MenuCheckboxItem({
  children,
  checked,
  onCheckedChange,
  disabled = false,
  closeOnSelect = false,
}: MenuCheckboxItemProps) {
  return (
    <MenuChoice
      role="menuitemcheckbox"
      checked={checked}
      disabled={disabled}
      closeOnSelect={closeOnSelect}
      onChoose={() => onCheckedChange(!checked)}
    >
      {children}
    </MenuChoice>
  );
}
