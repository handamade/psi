import { useContext, useState } from "react";
import type { ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from "react";
import { IconCheck } from "../icons/IconCheck.js";
import { blockPress, isAriaDisabled } from "../internal/blockedPress.js";
import { pressOnPointer, pressOnSpace } from "../internal/press/press.js";
import press from "../internal/press/press.module.css";
import { ChipGroupContext } from "./ChipGroupContext.js";
import styles from "./chip.module.css";

export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value" | "type" | "aria-pressed"> {
  /** The label, a word or two. */
  children?: ReactNode;
  /** A `<Count>` after the label (D208), as on a `Tab`. Its text joins the
   * chip's name ("Open 12"). */
  count?: ReactNode;
  /** Which value of its `ChipGroup` the chip stands for. The group then holds
   * whether it is on. */
  value?: string;
  /** On or off (controlled), for a chip of its own. In a `ChipGroup`, a chip
   * with a `value` follows the group instead. */
  selected?: boolean;
  /** On at first (uncontrolled). @default false */
  defaultSelected?: boolean;
  /** Called with the new state after each press, in a group as well. */
  onSelectedChange?: (selected: boolean) => void;
  /** Height in px (24 | 32 | 40 | 48). Without it, the group's, else 32, or 24 under data-psi-density="compact" (D174). @default 32 */
  size?: 24 | 32 | 40 | 48;
  /** Off, and out of the tab order. @default false */
  disabled?: boolean;
  /** Off but still focusable, as on `Button` (D179): a press does nothing. */
  "aria-disabled"?: boolean | "true" | "false";
  /** Forwarded ref to the `<button>`. */
  ref?: Ref<HTMLButtonElement>;
}

const sizeClass = { 24: styles.size24, 32: styles.size32, 40: styles.size40, 48: styles.size48 } as const;

/** A quick filter that is on or off (D206): a pill whose tint, edge and check
 * mark show that it is on, and a toggle button (`aria-pressed`) to a screen
 * reader. Its width does not change with its state. It acts at once and is not
 * part of a form's data. Put several in a `ChipGroup`. For a label that cannot
 * be pressed use `Tag`; for a setting in a form `Checkbox` or `Switch`; for one
 * of two to four views, where one is always chosen, `SegmentedControl`.
 *
 * Changed in 0.51.0: it gives a little while it is held, 2px a side, and springs back
 * (D229). `--psi-press-give: 0px` on it, around it or in a theme turns that off. */
export function Chip({
  children,
  count,
  value,
  selected,
  defaultSelected = false,
  onSelectedChange,
  size,
  disabled = false,
  "aria-disabled": ariaDisabled,
  onClick,
  onPointerDown,
  onKeyDown,
  className,
  ref,
  ...rest
}: ChipProps) {
  const group = useContext(ChipGroupContext);
  const [uncontrolled, setUncontrolled] = useState(defaultSelected);
  const grouped = group !== null && value !== undefined;
  const on = grouped ? group.values.includes(value) : (selected ?? uncontrolled);
  const blocked = isAriaDisabled(ariaDisabled);
  const px = size ?? group?.size;
  const counted = count !== undefined && count !== null && count !== false;

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (grouped) group.toggle(value);
    else if (selected === undefined) setUncontrolled(!on);
    onSelectedChange?.(!on);
  };

  return (
    <button
      ref={ref}
      data-psi-chip=""
      {...rest}
      type="button"
      aria-pressed={on}
      aria-disabled={ariaDisabled}
      disabled={disabled || group?.disabled}
      onClick={blocked ? blockPress : handleClick}
      onPointerDown={blocked ? onPointerDown : pressOnPointer(onPointerDown)}
      onKeyDown={blocked ? onKeyDown : pressOnSpace(onKeyDown)}
      className={[press.press, styles.chip, px === undefined ? styles.sizeDefault : sizeClass[px], blocked ? styles.disabled : undefined, className]
        .filter(Boolean)
        .join(" ")}
    >
      {on && <IconCheck className={styles.check} />}
      <span className={styles.label}>
        {children}
        {counted && <> {count}</>}
      </span>
    </button>
  );
}
