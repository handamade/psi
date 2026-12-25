import type { ReactNode, Ref } from "react";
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
  /** Ask the menu to close (`onClose("item-select")`) when the item is chosen.
   * Pass `false` on each of several settings that a reader sets in one go
   * (D204). @default true */
  closeOnSelect?: boolean;
  /** Forwarded ref to the item's `<button>` (D208). */
  ref?: Ref<HTMLButtonElement>;
}

/** A Menu item that turns one thing on or off (D193): a tick shows that it is
 * on. Choosing it closes the menu, like any item. Where the menu holds several
 * settings that are changed together, pass `closeOnSelect={false}` on each. */
export function MenuCheckboxItem({
  children,
  checked,
  onCheckedChange,
  disabled = false,
  closeOnSelect = true,
  ref,
}: MenuCheckboxItemProps) {
  return (
    <MenuChoice
      ref={ref}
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
