import { cloneElement, isValidElement, useEffect, useId, useRef, useState } from "react";
import type { HTMLAttributes, MouseEvent, ReactElement, ReactNode, Ref, RefObject } from "react";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";
import { triggerElement } from "../internal/popup/triggerElement.js";
import type { PopupPlacement } from "../internal/popup/usePopupPlacement.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { usePopoverPanel } from "./usePopoverPanel.js";
import type { PopoverCloseReason, PopoverFocusReturnReason } from "./usePopoverPanel.js";
import styles from "./popover.module.css";

export type { PopoverCloseReason, PopoverFocusReturnReason } from "./usePopoverPanel.js";

export type PopoverPlacement = PopupPlacement;

export interface PopoverProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "role" | "popover" | "tabIndex" | "hidden" | "children" | "onToggle"> {
  /**
   * The control that opens it: one React element that passes unknown props to a
   * button (a Psi `Button` or `IconButton`, or a `Tooltip` around one). Popover
   * adds `aria-haspopup="dialog"`, `aria-expanded` and `aria-controls`.
   */
  trigger: ReactElement<Record<string, unknown>>;
  /** Controlled open state. The trigger's own `onClick` then opens it, as
   * `Menu`'s does, and `onClose` closes it. Without it Popover opens and closes
   * by itself. A button inside that closes the popover needs it controlled. */
  open?: boolean;
  /** Whether it starts open, when `open` is not set. @default false */
  defaultOpen?: boolean;
  /** Called with the reason when the reader dismisses it: `"esc"`; `"outside"`,
   * a press outside, which also reaches what was pressed; `"trigger"`, a press
   * on the trigger while it is open; `"tab"`, when Tab or Shift Tab moves focus
   * past it. Controlled, it stays open until `open` is false. */
  onClose?: (reason: PopoverCloseReason) => void;
  /** Which corner of the trigger it hangs from. It flips when there is no room.
   * `start` and `end` follow the reading direction. @default "bottom-start" */
  placement?: PopoverPlacement;
  /** Width in px, padding included. Without it, as wide as the content, up to
   * `--psi-popover-max-width` (400px). Set one for a form, so that a message in
   * it does not change the width. */
  width?: 240 | 320 | 400;
  /** The element to focus when it opens, a ref or a function that returns it.
   * Without it, the first control inside, or the panel when there is none; of
   * radios, the chosen one. React's `autoFocus` does nothing here.
   * Focus also goes there when the focused control inside is removed or
   * disabled; without it, to the panel. */
  initialFocus?: RefObject<HTMLElement | null> | (() => HTMLElement | null);
  /** Called when Popover is about to move focus, with a `reason`. `"close"`:
   * back to the trigger; not after a press outside or Tab, which put focus
   * somewhere else. `"rescue"`: the focused control inside went away while it is
   * open. Focus your own element to take over, or call `preventDefault()` to
   * leave focus alone. See the Focus guide. */
  onFocusReturn?: (event: FocusReturnEvent<PopoverFocusReturnReason>) => void;
  /** The panel's name. This or `aria-labelledby` is needed: development builds
   * warn without one. */
  "aria-label"?: string;
  /** The id of a visible heading inside that names the panel. */
  "aria-labelledby"?: string;
  /** Anything: a form, choices, a text with a link. It stays mounted while the
   * popover is closed, so what was typed is kept. */
  children?: ReactNode;
  /** Forwarded ref to the panel. */
  ref?: Ref<HTMLDivElement>;
}

const widthClass: Record<240 | 320 | 400, string> = {
  240: styles.w240,
  320: styles.w320,
  400: styles.w400,
};

/** A panel beside its trigger that holds any content and stays open while the
 * reader works in it: a filter form, a colour choice, a short explanation with a
 * link. It is not modal: the page behind stays usable.
 *
 * Use `Tooltip` for a hint with nothing to press, `Menu` for a list of actions,
 * and `Dialog` for a task that must be finished or cancelled first. See the
 * guide "Choosing an overlay".
 *
 * It is in the top layer, so no `overflow` or `z-index` reaches it, and it works
 * inside a `Dialog`. `Select`, `Combobox`, `Menu`, `Tooltip` and another
 * `Popover` work inside it without closing it. A popup that another library puts
 * elsewhere in the page counts as outside: decline that `"outside"` in
 * `onClose`. A `Dialog` opened from it leaves it open underneath. To close it in
 * the same step, render the `Dialog` outside it: what it holds is hidden with it.
 *
 * Changed in 0.51.0: it grows from the corner where it meets its trigger, and in
 * Chromium it is still drawn for 200ms after it closed (D231). Focus, keys and
 * presses do not wait. `--psi-popup-open-scale: 1` leaves only the fade. */
export function Popover({
  trigger,
  open: openProp,
  defaultOpen = false,
  onClose,
  placement = "bottom-start",
  width,
  initialFocus,
  onFocusReturn,
  children,
  className,
  id,
  onKeyDown,
  onBlur,
  ref,
  ...rest
}: PopoverProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const uid = useId().replace(/:/g, "");
  const panelId = id ?? `psi-popover-${uid}`;

  const [openState, setOpenState] = useState(defaultOpen);
  const open = openProp ?? openState;

  const { anchorProps, panelProps, close } = usePopoverPanel({
    open,
    panelRef,
    anchorRef: triggerRef,
    onClose: (reason) => {
      setOpenState(false);
      onClose?.(reason);
    },
    returnFocusTo: () => triggerElement(triggerRef.current),
    placement,
    initialFocus,
    onFocusReturn,
  });
  const setRef = useMergedRef(panelRef, ref);

  // On the wrapper, so after the trigger's own onClick. Not a press on a
  // Tooltip's hint, which is in the wrapper too.
  const handleTriggerClick = (event: MouseEvent<HTMLDivElement>) => {
    const el = triggerElement(triggerRef.current) ?? triggerRef.current?.firstElementChild;
    if (!el?.contains(event.target as Node)) return;
    // A link used as the trigger prevents its default, and must close it too.
    if (open) close("trigger");
    else if (openProp === undefined && !event.defaultPrevented) setOpenState(true);
  };

  const triggerIsElement = isValidElement(trigger);
  useEffect(() => {
    if (triggerIsElement || process.env.NODE_ENV === "production") return;
    console.warn(
      "Popover: `trigger` must be a single React element that passes props to a button. Without one " +
        "it has no aria-haspopup, aria-expanded or aria-controls.",
    );
  }, [triggerIsElement]);

  const hasName = Boolean(rest["aria-label"] || rest["aria-labelledby"]);
  const warnedRef = useRef(false);
  useEffect(() => {
    if (hasName || warnedRef.current || process.env.NODE_ENV === "production") return;
    warnedRef.current = true;
    console.warn("Popover: no accessible name. Pass aria-label, or aria-labelledby with the id of a heading inside.");
  }, [hasName]);

  return (
    <>
      <div
        ref={triggerRef}
        className={styles.trigger}
        data-psi-popover-trigger
        onClick={handleTriggerClick}
        {...anchorProps}
      >
        {triggerIsElement
          ? cloneElement(trigger, { "aria-haspopup": "dialog", "aria-expanded": open, "aria-controls": panelId })
          : trigger}
      </div>
      <div
        {...rest}
        {...panelProps}
        id={panelId}
        ref={setRef}
        data-width={width}
        className={[panelProps.className, width && widthClass[width], className].filter(Boolean).join(" ")}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          panelProps.onKeyDown(event);
        }}
        onBlur={(event) => {
          onBlur?.(event);
          panelProps.onBlur(event);
        }}
      >
        {children}
      </div>
    </>
  );
}
