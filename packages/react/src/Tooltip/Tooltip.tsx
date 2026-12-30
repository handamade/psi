import {
  cloneElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useCallback,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import { useLatestRef } from "../internal/focus/focusReturn.js";
import { useAnchoredPopup } from "../internal/popup/useAnchoredPopup.js";
import { useEscapeToDismiss } from "../internal/popup/useEscapeToDismiss.js";
import { useAnchorName, usePopupPlacement } from "../internal/popup/usePopupPlacement.js";
import popup from "../internal/popup/popup.module.css";
import styles from "./tooltip.module.css";

type Placement = "top" | "bottom" | "start" | "end" | "left" | "right";

export interface TooltipProps {
  /** Tooltip content: a short hint. Changed in 0.47.0: past
   * `--psi-tooltip-max-width` (280px) it wraps; it was one line of any length. */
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
export const HOVER_DELAY_MS = 150;

/** How long a trigger may take to scroll into view before its hint goes. */
const SCROLL_INTO_VIEW_MS = 1000;

/** How long after a hint has gone the next one opens without its movement: the
 * reader goes from one to the next (D231). Longer than the rest before a hint
 * opens on hover. */
const QUICK_MS = 400;

/** The hint that began to go last, of all on the page, and when. */
let lastGone: { hint: Element | null; at: number } = { hint: null, at: -Infinity };
/** The hint that opened last. */
let lastShown: Element | null = null;
/** Takes the hint that is fading out of the page. */
let endLast: (() => void) | null = null;

/** The ids of several `aria-describedby` values, in order, or undefined. */
const joinIds = (...ids: unknown[]) => ids.filter((id) => typeof id === "string" && id !== "").join(" ") || undefined;

/** False in jsdom, whose own stylesheet hides every `[popover]` it can never
 * open: there the attribute is left out, so an app's test still finds the
 * tooltip by its role. */
const hasPopover = () => typeof HTMLElement.prototype.showPopover === "function";

/** The bubble, in the page only while it shows or fades out (D186, D231): a
 * manual popover, so no ancestor cuts it and it closes no menu. A component of
 * its own because its hooks start when it mounts. AppShell's rail shows it too
 * (D188), `decorative`: there it repeats the entry's own name.
 *
 * Turn `open` off to close it, and take it out of the page in `onGone`: at once
 * where nothing moves. */
export function TooltipPopup({
  id,
  open,
  decorative,
  anchorRef,
  placement,
  onDismiss,
  onGone,
  children,
}: {
  id?: string;
  open: boolean;
  decorative?: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  placement: Placement;
  onDismiss: () => void;
  onGone: () => void;
  children: ReactNode;
}) {
  const popoverRef = useRef<HTMLSpanElement>(null);
  const anchorName = `--psi-tooltip-${useId().replace(/:/g, "")}`;
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const onDismissRef = useLatestRef(onDismiss);
  const onGoneRef = useLatestRef(onGone);

  // Before the effect that shows it, or the opening would have begun.
  useLayoutEffect(() => {
    const hint = popoverRef.current;
    if (!open || !hint) return;
    endLast?.();
    lastShown = hint;
    // One that comes back while it fades turns back from where it is.
    hint.toggleAttribute("data-psi-quick", lastGone.hint !== hint && performance.now() - lastGone.at < QUICK_MS);
    return () => {
      lastGone = { hint, at: performance.now() };
    };
  }, [open]);

  // Shown before it is placed: the fallback measures it, and a closed popover
  // measures 0.
  useAnchorName({ popoverRef, anchorRef, anchorName });
  const popupProps = useAnchoredPopup({ popoverRef, anchorRef, open, mode: "manual", onDismiss });
  usePopupPlacement({ popoverRef, anchorRef, open, placement });

  // After the effect that hides it, which starts what there is to wait for.
  useEffect(() => {
    if (open) return;
    let waits = true;
    const end = () => {
      if (waits) onGoneRef.current();
      waits = false;
    };
    const moving = popoverRef.current?.getAnimations?.() ?? [];
    // In one step with the next one's opening, such as an arrow key in a toolbar,
    // that one could not end this one yet.
    if (moving.length === 0 || lastShown !== popoverRef.current) {
      end();
      return;
    }
    endLast = end;
    void Promise.allSettled(moving.map((one) => one.finished)).then(end);
    return () => {
      waits = false;
      if (endLast === end) endLast = null;
    };
  }, [open, onGoneRef]);

  // A browser makes a box that scrolls a tab stop, which would swallow a Tab.
  // This one scrolls when the window is too short for it, or its content is
  // wider and cannot wrap. Not otherwise focusable, or a click on the text would
  // move focus into it. No dependency list: any render can change the text.
  const guardTabStop = () => {
    const bubble = bubbleRef.current;
    if (!bubble) return;
    const scrolls = bubble.scrollHeight > bubble.clientHeight || bubble.scrollWidth > bubble.clientWidth;
    if (scrolls) bubble.tabIndex = -1;
    else bubble.removeAttribute("tabindex");
  };
  useEffect(guardTabStop);
  useEffect(() => {
    if (typeof ResizeObserver === "undefined" || !bubbleRef.current) return;
    const observer = new ResizeObserver(guardTabStop);
    observer.observe(bubbleRef.current);
    return () => observer.disconnect();
  }, []);

  // The hint goes when its trigger scrolls out of view: open but unseen, it
  // would take an Escape. At first the trigger gets a moment, because focus can
  // be scrolling it into view. It may never come: a window that gets focus back
  // focuses the trigger where it is.
  useEffect(() => {
    if (!open || typeof IntersectionObserver === "undefined" || !anchorRef.current) return;
    const dismiss = () => onDismissRef.current();
    let seen = false;
    let grace: number | undefined;
    const observer = new IntersectionObserver((entries) => {
      const inView = entries[entries.length - 1]?.isIntersecting ?? false;
      window.clearTimeout(grace);
      if (inView) seen = true;
      else if (seen) dismiss();
      else grace = window.setTimeout(dismiss, SCROLL_INTO_VIEW_MS);
    });
    observer.observe(anchorRef.current);
    return () => {
      window.clearTimeout(grace);
      observer.disconnect();
    };
  }, [open, anchorRef, onDismissRef]);

  return (
    <span
      id={id}
      ref={popoverRef}
      role="tooltip"
      aria-hidden={decorative || undefined}
      {...popupProps}
      popover={hasPopover() ? popupProps.popover : undefined}
      className={[popup.popup, styles.tooltip, placementClass[placement]].filter(Boolean).join(" ")}
    >
      <span ref={bubbleRef} className={styles.bubble}>
        {children}
      </span>
    </span>
  );
}

/** Short hover/focus hint attached to a single trigger element. It is in the
 * top layer, so a scrolling or clipping ancestor does not cut it. Escape hides
 * it, and a `Dialog` around it closes on the next one. A press outside hides it
 * too, and so does scrolling its trigger out of view. Changed in 0.47.0: an
 * ancestor's `z-index`, `overflow` and `transform` no longer reach the hint, so
 * remove any that made room for it; and the Escape that hides it arrives at your
 * own handlers with its default prevented, so one that closes something should
 * skip a prevented key.
 *
 * Changed in 0.51.0: it grows a little from its trigger, and in Chromium it stays
 * in the page for 200ms after it closed, while it fades (D231). From one hint to
 * the next nothing is replayed. `--psi-tooltip-open-scale: 1` leaves only the fade. */
export function Tooltip({
  content,
  children,
  placement = "top",
  ...given
}: TooltipProps) {
  const [visible, setVisible] = useState(false);
  /** In the page: also while it fades out. */
  const [present, setPresent] = useState(false);
  if (visible && !present) setPresent(true);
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

  // Escape dismisses the tooltip while it is visible (WCAG 1.4.13).
  useEscapeToDismiss({ ref: wrapperRef, active: visible, onEscape: hide });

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
      {present && (
        <TooltipPopup
          id={id}
          open={visible}
          anchorRef={wrapperRef}
          placement={placement}
          onDismiss={hide}
          onGone={() => setPresent(false)}
        >
          {content}
        </TooltipPopup>
      )}
    </span>
  );
}
