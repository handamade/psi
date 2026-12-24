import { useContext, useId, useRef, useState } from "react";
import type { HTMLAttributes, MouseEvent, ReactNode, Ref, RefObject } from "react";
import { FieldContext } from "../Field/Field.js";
import { IconCalendar } from "../icons/IconCalendar.js";
import { IconClose } from "../icons/IconClose.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { usePopoverPanel } from "../Popover/usePopoverPanel.js";
import input from "../Input/input.module.css";
import styles from "./date-picker.module.css";

export type DateFieldSize = 24 | 32 | 40 | 48;

const sizeClass: Record<DateFieldSize, string> = {
  24: input.size24,
  32: input.size32,
  40: input.size40,
  48: input.size48,
};

/** Whether the calendar is open, and how often it was: each time it starts at
 * the value again. */
export function useCalendarOpen(off: boolean) {
  const [state, setState] = useState({ open: false, times: 0 });
  if (off && state.open) setState({ ...state, open: false });
  return {
    open: state.open && !off,
    times: state.times,
    setOpen: (open: boolean) => setState((s) => (open === s.open ? s : { open, times: open ? s.times + 1 : s.times })),
  };
}

interface DateBoxProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
  size?: DateFieldSize;
  invalid: boolean;
  disabled?: boolean;
  /** The buttons do nothing: disabled, or read only. */
  off: boolean;
  /** The field a press on the box goes to. */
  inputRef: RefObject<HTMLInputElement | null>;
  openLabel: string;
  /** The field's own name, which follows `openLabel`. */
  label?: string;
  labelledBy?: string;
  /** The chosen date in words: the button's description. */
  chosen: string | null;
  /** Absent without `clearable`. */
  clear?: { label: string; empty: boolean; onClear: () => void };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The day that takes the focus. */
  stopRef: RefObject<HTMLButtonElement | null>;
  calendar: ReactNode;
}

/** The box, its buttons and the panel of both date pickers (D203). The box is
 * Input's own, styles and tokens. */
export function DateBox({
  ref, size, invalid, disabled, off, inputRef, openLabel, label, labelledBy, chosen, clear,
  open, onOpenChange, stopRef, calendar, className, children, onMouseDown, onKeyDown, onBlur, ...rest
}: DateBoxProps) {
  const id = useId();
  const field = useContext(FieldContext);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const setRef = useMergedRef(boxRef, ref);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const { anchorProps, panelProps, close } = usePopoverPanel({
    open,
    panelRef,
    anchorRef: boxRef,
    onClose: () => onOpenChange(false),
    // The button is off when a choice made the field read only.
    returnFocusTo: () => (buttonRef.current?.disabled ? inputRef.current : buttonRef.current),
    placement: "bottom-start",
    initialFocus: stopRef,
  });

  // "Choose date", then what the field is called.
  const nameId = field?.labelId ?? labelledBy;
  const name = {
    "aria-label": nameId ? openLabel : [openLabel, label].filter(Boolean).join(" "),
    "aria-labelledby": nameId ? `${id}-button ${nameId}` : undefined,
  };

  // A press on the box is a press on the field.
  const handleMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    onMouseDown?.(event);
    const target = event.target as Element;
    if (event.defaultPrevented || event.button !== 0 || target.closest("input, button")) return;
    event.preventDefault();
    if (!disabled && !boxRef.current?.querySelector("input:focus")) inputRef.current?.focus();
  };

  return (
    <>
      <div
        {...rest}
        ref={setRef}
        className={[input.box, size === undefined ? input.sizeDefault : sizeClass[size], invalid && input.error, className]
          .filter(Boolean)
          .join(" ")}
        onMouseDown={handleMouseDown}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          anchorProps.onKeyDown(event);
        }}
        onBlur={(event) => {
          onBlur?.(event);
          anchorProps.onBlur(event);
        }}
      >
        {children}
        <span className={input.actions}>
          {clear && (
            <button
              type="button"
              // Not a tab stop, as in Input: the keyboard empties a field already.
              tabIndex={-1}
              className={[input.button, (clear.empty || off) && styles.hidden].filter(Boolean).join(" ")}
              disabled={disabled}
              aria-label={clear.label}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                clear.onClear();
                inputRef.current?.focus();
              }}
              data-psi-date-clear=""
            >
              <IconClose size={16} />
            </button>
          )}
          <button
            ref={buttonRef}
            id={`${id}-button`}
            type="button"
            className={input.button}
            disabled={off}
            {...name}
            aria-describedby={chosen === null ? undefined : `${id}-chosen`}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={`${id}-panel`}
            onClick={() => (open ? close("trigger") : onOpenChange(true))}
            data-psi-date-open=""
          >
            <IconCalendar size={16} />
          </button>
        </span>
        <span id={`${id}-chosen`} hidden style={{ display: "none" }}>
          {chosen}
        </span>
      </div>
      <div {...panelProps} {...name} id={`${id}-panel`} ref={panelRef}>
        {calendar}
      </div>
    </>
  );
}
