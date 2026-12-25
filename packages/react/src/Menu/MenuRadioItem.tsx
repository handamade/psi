import { useContext, useEffect } from "react";
import type { ReactNode, Ref } from "react";
import { MenuChoice } from "./MenuChoice.js";
import { MenuRadioGroupContext } from "./MenuRadioGroup.js";

export interface MenuRadioItemProps {
  /** Item label. */
  children: ReactNode;
  /** The value this item stands for. */
  value: string;
  /** Stays reachable by the keyboard, and does nothing when chosen. @default false */
  disabled?: boolean;
  /** Ask the menu to close (`onClose("item-select")`) when the item is chosen.
   * Pass `false` where it is one of several settings that a reader sets in one
   * go (D204).
   * @default true */
  closeOnSelect?: boolean;
  /** Forwarded ref to the item's `<button>` (D208). */
  ref?: Ref<HTMLButtonElement>;
}

/** One value in a MenuRadioGroup (D193). It has a tick when the group has its
 * value; the slot for the tick is there either way, so the labels start on one
 * line. */
export function MenuRadioItem({ children, value, disabled = false, closeOnSelect = true, ref }: MenuRadioItemProps) {
  const group = useContext(MenuRadioGroupContext);
  const inGroup = group !== null;
  useEffect(() => {
    if (inGroup || process.env.NODE_ENV === "production") return;
    console.warn("Psi MenuRadioItem: a MenuRadioItem goes inside a MenuRadioGroup, which holds its value.");
  }, [inGroup]);
  const checked = group?.value === value;
  return (
    <MenuChoice
      ref={ref}
      role="menuitemradio"
      checked={checked}
      disabled={disabled}
      closeOnSelect={closeOnSelect}
      onChoose={() => {
        if (!checked) group?.onValueChange(value);
      }}
    >
      {children}
    </MenuChoice>
  );
}
