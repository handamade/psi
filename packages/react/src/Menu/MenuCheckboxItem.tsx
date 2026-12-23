import type { ReactNode } from "react";
import { MenuChoice } from "./MenuChoice.js";

export interface MenuCheckboxItemProps {
  /** Item label: what is on when the tick shows ("Grid lines"). Keep the same
   * words in both states. */
  children: ReactNode;
  /** Whether it is on (controlled). */
  checked: boolean;
  /** Called with the other state when the user chooses the item, before the
   * menu is asked to close. */
  onCheckedChange: (checked: boolean) => void;
  /** Stays reachable by the keyboard, and does nothing when chosen. @default false */
  disabled?: boolean;
}

/** A Menu item that turns one thing on or off (D193): a tick shows that it is
 * on. Choosing it closes the menu, like any item, so for several settings that
 * are changed together use Checkboxes in a Dialog or a Panel. */
export function MenuCheckboxItem({ children, checked, onCheckedChange, disabled = false }: MenuCheckboxItemProps) {
  return (
    <MenuChoice role="menuitemcheckbox" checked={checked} disabled={disabled} onChoose={() => onCheckedChange(!checked)}>
      {children}
    </MenuChoice>
  );
}
