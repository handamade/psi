import {
  cloneElement,
  useEffect,
  useId,
  useRef,
  useState,
  useCallback,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import { useAnchoredPopup } from "../internal/popup/useAnchoredPopup.js";
import { useEscapeToDismiss } from "../internal/popup/useEscapeToDismiss.js";
import { usePopupPlacement } from "../internal/popup/usePopupPlacement.js";
import popup from "../internal/popup/popup.module.css";
import styles from "./tooltip.module.css";

type Placement = "top" | "bottom" | "start" | "end" | "left" | "right";

export interface TooltipProps {
  /** Tooltip content: a short hint. Past `--psi-tooltip-max-width` (280px) it
   * wraps. */
  content: ReactNode;
  /** The trigger element (must accept onFocus/Blur). It keeps its own `aria-*`:
   * the tooltip's id is added to its `aria-describedby`. */
  children: ReactElement<Record<string, unknown>>;
  /** Preferred side of the trigger. With no room there the hint opens on the
   * opposite side. `"start"` and `"end"` follow the reading direction, so they
   * mirror in right-to-left; `"left"` and `"right"` do not. Prefer `"start"`
   * and `"end"`. Changed in 0.47.0: the hint always opened on the side it was
   * given, also outside the window. @default "top" */
  placement?: Placement;
}

const placementClass: Record<Placement, string> = {
  top: styles.top,
  bottom: styles.bottom,
  start: styles.start,
  end: styles.end,
  left: styles.left,
  right: styles.right,
};

/** Hover must not open the tooltip on incidental mouse-over (WCAG 1.4.13). */
const HOVER_DELAY_MS = 150;

/** The ids of several `aria-describedby` values, in order, or undefined. */
const joinIds = (...ids: unknown[]) => ids.filter((id) => typeof id === "string" && id !== "").join(" ") || undefined;

/** False in jsdom, whose own stylesheet hides every `[popover]` it can never
 * open: there the attribute is left out, so an app's test still finds the
 * tooltip by its role. */
const hasPopover = () => typeof HTMLElement.prototype.showPopover === "function";

/** The bubble, in the page only while it shows (D186): a manual popover, so no
 * ancestor cuts it and it closes no menu. A component of its own because its
 * hooks start when it mounts. */
function TooltipPopup({
  id,
  anchorRef,
  placement,
  onDismiss,
  children,
}: {
  id: string;
  anchorRef: RefObject<HTMLElement | null>;
  placement: Placement;
  onDismiss: () => void;
  children: ReactNode;
}) {
  const popoverRef = useRef<HTMLSpanElement>(null);
  const anchorName = `--psi-tooltip-${useId().replace(/:/g, "")}`;
  // Shown before it is placed: the fallback measures it, and a closed popover
  // measures 0.
  const popupProps = useAnchoredPopup({ popoverRef, anchorRef, open: true, mode: "manual", onDismiss });
  usePopupPlacement({ popoverRef, anchorRef, open: true, placement, anchorName });

  return (
    <span
      id={id}
      ref={popoverRef}
      role="tooltip"
      {...popupProps}
      popover={hasPopover() ? popupProps.popover : undefined}
      className={[popup.popup, styles.tooltip, placementClass[placement]].filter(Boolean).join(" ")}
    >
      {/* tabIndex: a browser makes a box that scrolls a tab stop, and this one
          scrolls when the window is too short for it. */}
      <span className={styles.bubble} tabIndex={-1}>
        {children}
      </span>
    </span>
  );
}

/** Short hover/focus hint attached to a single trigger element. It is in the
 * top layer, so a scrolling or clipping ancestor does not cut it. Escape hides
 * it and nothing else: a `Dialog` around it closes on the next one. Changed in
 * 0.47.0: an ancestor's `z-index`, `overflow` and `transform` no longer reach
 * the hint; remove any that made room for it. */
export function Tooltip({
  content,
  children,
  placement = "top",
  ...given
}: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const timerRef = useRef<number | undefined>(undefined);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== undefined) {
      window.clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
  }, []);

  const show = useCallback(() => setVisible(true), []);
  // A pending open goes too, or a hover that began before Escape would bring
  // the hint back.
  const hide = useCallback(() => {
    clearTimer();
    setVisible(false);
  }, [clearTimer]);

  // Clear any pending open timer on unmount.
  useEffect(() => clearTimer, [clearTimer]);

  // Escape dismisses the tooltip while it is visible (WCAG 1.4.13). On the
  // trigger of an open popup the key is the popup's: a pointer resting on a
  // menu's trigger must not make the menu need two (D186). Read from the DOM,
  // where the trigger's ARIA ends up whoever set it.
  useEscapeToDismiss({
    ref: wrapperRef,
    active: visible,
    onEscape: hide,
    passOn: () =>
      wrapperRef.current?.querySelector('[aria-haspopup]:not([aria-haspopup="false"])[aria-expanded="true"]') != null,
  });

  // Hover lives on the wrapper, which holds the trigger and the bubble, so
  // the pointer can move onto the bubble without leaving (WCAG 1.4.13
  // hoverable, D105). The child's own mouse handlers run untouched.
  const onMouseEnter = () => {
    clearTimer();
    timerRef.current = window.setTimeout(show, HOVER_DELAY_MS);
  };

  // D186: a component that clones its trigger to add ARIA, as Menu does, may be
  // handed a Tooltip. What it adds belongs on the trigger.
  const passed: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(given)) {
    if (name.startsWith("aria-") && value !== undefined) passed[name] = value;
  }

  const trigger = cloneElement(children, {
    ...passed,
    "aria-describedby": joinIds(children.props["aria-describedby"], passed["aria-describedby"], visible && id),
    onFocus: (e: React.FocusEvent) => {
      show();
      const childOnFocus = children.props.onFocus as
        | ((e: React.FocusEvent) => void)
        | undefined;
      childOnFocus?.(e);
    },
    onBlur: (e: React.FocusEvent) => {
      hide();
      const childOnBlur = children.props.onBlur as
        | ((e: React.FocusEvent) => void)
        | undefined;
      childOnBlur?.(e);
    },
  });

  return (
    <span
      ref={wrapperRef}
      className={styles.wrapper}
      onMouseEnter={onMouseEnter}
      onMouseLeave={hide}
    >
      {trigger}
      {visible && (
        <TooltipPopup id={id} anchorRef={wrapperRef} placement={placement} onDismiss={hide}>
          {content}
        </TooltipPopup>
      )}
    </span>
  );
}
