import { useContext } from "react";
import type { ReactNode, Ref } from "react";
import { IconCheck } from "../icons/index.js";
import { MenuContext } from "./Menu.js";
import styles from "./menu.module.css";

interface MenuChoiceProps {
  role: "menuitemradio" | "menuitemcheckbox";
  checked: boolean;
  disabled: boolean;
  closeOnSelect: boolean;
  /** Runs before the menu is asked to close. */
  onChoose: () => void;
  children: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

/** What MenuRadioItem and MenuCheckboxItem share (D193): MenuItem's button with
 * a 16px slot before the label, and the tick in it. Not exported. */
export function MenuChoice({ role, checked, disabled, closeOnSelect, onChoose, children, ref }: MenuChoiceProps) {
  const { close } = useContext(MenuContext);
  return (
    <button
      ref={ref}
      type="button"
      role={role}
      aria-checked={checked}
      data-psi-menu-item
      aria-disabled={disabled || undefined}
      tabIndex={-1}
      className={`${styles.item} ${styles.choice}`}
      onClick={(event) => {
        if (disabled) return;
        onChoose();
        if (closeOnSelect) close("item-select");
        // Safari does not focus a pressed button, and the arrows start here.
        else event.currentTarget.focus();
      }}
    >
      <span className={styles.tick} aria-hidden="true">
        {checked && <IconCheck size={16} />}
      </span>
      {children}
    </button>
  );
}
