import { useCallback, useEffect, useId, useMemo, useRef } from "react";
import type { FocusEvent, HTMLAttributes, KeyboardEvent, RefObject } from "react";
import { hasOpenLightDismissPopover, hasOpenPsiPopover, isRendered } from "../Dialog/escape.js";
import { isUnderModal, modalAround, onNextModalGone, subscribeModals, topmostOpenModal } from "../Dialog/modalStack.js";
import { initialFocusElement, useFocusRescue } from "../Dialog/useFocusRescue.js";
import type { InitialFocus, RescueHost } from "../Dialog/useFocusRescue.js";
import { afterNextFrame } from "../internal/afterNextFrame.js";
import { focusCaughtBy, handBackFocus, useLatestRef } from "../internal/focus/focusReturn.js";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";
import { isComposing } from "../internal/isComposing.js";
import { TAB_STOP } from "../internal/focus/tabStop.js";
import { isPopoverOpen } from "../internal/popup/isPopoverOpen.js";
import { useAnchoredPopup } from "../internal/popup/useAnchoredPopup.js";
import { useAnchorName, usePopupPlacement } from "../internal/popup/usePopupPlacement.js";
import type { PopupPlacement } from "../internal/popup/usePopupPlacement.js";
import popup from "../internal/popup/popup.module.css";
import styles from "./popover.module.css";

/** Why Popover asks to close (D198): Escape; a press outside it and its trigger;
 * a press on the trigger; or Tab, which moved focus past it. */
export type PopoverCloseReason = "esc" | "outside" | "trigger" | "tab";

/** Why Popover moves focus (D198): it closes, or the focused control inside was
 * removed or disabled while it stays open. */
export type PopoverFocusReturnReason = "close" | "rescue";

/** False in jsdom, whose own stylesheet hides every `[popover]` it can never
 * open. True on a server, which renders for a browser. */
const hasPopover = () => typeof HTMLElement === "undefined" || typeof HTMLElement.prototype.showPopover === "function";

/** A Psi Dialog that does not hold the panel is over it. */
const isUnderDialog = (panel: Element) => {
  const modal = topmostOpenModal();
  return modal !== null && !modal.contains(panel);
};

/** One frame, where a Dialog waits a task more: the nearer rescue goes first. */
const nextFrame: RescueHost["wait"] = (doc, callback) => {
  const frame = doc.defaultView?.requestAnimationFrame(callback);
  return () => {
    if (frame !== undefined) doc.defaultView?.cancelAnimationFrame(frame);
  };
};

// The rescue runs only while `open`, and jsdom cannot say that the panel is.
const rescueHost: RescueHost = { isOpen: () => true, isOnTop: (panel) => !isUnderDialog(panel), wait: nextFrame };

/** Tab goes to the chosen radio of a group, never to another one of it. */
function isPassedOver(el: HTMLElement, panel: HTMLElement): boolean {
  if (!(el instanceof HTMLInputElement) || el.type !== "radio" || el.checked || !el.name) return false;
  return Array.from(panel.querySelectorAll<HTMLInputElement>('input[type="radio"]:checked')).some(
    (radio) => radio.name === el.name && radio.form === el.form && !radio.disabled,
  );
}

function focusInside(panel: HTMLElement, initialFocus: InitialFocus | undefined) {
  const doc = panel.ownerDocument;
  const takes = (el: HTMLElement) => {
    el.focus();
    return doc.activeElement === el;
  };
  const initial = initialFocusElement(initialFocus);
  if (initial && takes(initial)) return;
  // The browser focuses an element with the `autofocus` attribute when it shows
  // the panel. React's `autoFocus` sets none, and is too early: still hidden.
  if (panel !== doc.activeElement && panel.contains(doc.activeElement)) return;
  for (const el of panel.querySelectorAll<HTMLElement>(TAB_STOP)) {
    if (el.tabIndex >= 0 && !el.matches(":disabled") && !isPassedOver(el, panel) && takes(el)) return;
  }
  panel.focus();
}

interface Options {
  open: boolean;
  panelRef: RefObject<HTMLElement | null>;
  /** What the panel is placed beside. A press in it is not "outside". */
  anchorRef: RefObject<HTMLElement | null>;
  /** Called on a dismissal; the panel stays open until `open` changes. */
  onClose: (reason: PopoverCloseReason) => void;
  /** The control that gets focus back. */
  returnFocusTo: () => HTMLElement | null;
  placement: PopupPlacement;
  initialFocus?: InitialFocus;
  onFocusReturn?: (event: FocusReturnEvent<PopoverFocusReturnReason>) => void;
}

/** Popover's panel without its trigger (D198): the top layer, placement,
 * dismissal and focus. For another part that opens such a panel from a control
 * of its own. Spread `anchorProps` on the anchor and `panelProps` on the panel,
 * the caller's own handlers first; call `close` to report a dismissal the hook
 * cannot see, such as a press on the trigger. Keep the panel mounted and switch `open`:
 * that change, not an unmount, hands focus back. */
export function usePopoverPanel({
  open,
  panelRef,
  anchorRef,
  onClose,
  returnFocusTo,
  placement,
  initialFocus,
  onFocusReturn,
}: Options) {
  const anchorName = `--psi-popover-${useId().replace(/:/g, "")}`;
  const onCloseRef = useLatestRef(onClose);
  const initialFocusRef = useLatestRef(initialFocus);
  const onFocusReturnRef = useLatestRef(onFocusReturn);
  const returnFocusToRef = useLatestRef(returnFocusTo);
  const openRef = useLatestRef(open);

  // The last dismissal reported, forgotten when that press ends and at the next
  // key or press: the owner may decline one, and close for a reason of its own.
  const lastReason = useRef<PopoverCloseReason | null>(null);
  const tabbing = useRef(false);
  const lostOnClose = useRef(false);
  /** What had focus as the last click began, before any handler of the app's. */
  const focusAtClick = useRef<Element | null>(null);

  const close = useCallback(
    (reason: PopoverCloseReason) => {
      lastReason.current = reason;
      onCloseRef.current(reason);
    },
    [onCloseRef],
  );

  // On the window, so before the listener that reports a press outside.
  useEffect(() => {
    const win = panelRef.current?.ownerDocument.defaultView;
    if (!open || !win) return;
    const onInput = (event: Event) => {
      if (event.type !== "keyup") lastReason.current = null;
      tabbing.current = event.type === "keydown" && (event as globalThis.KeyboardEvent).key === "Tab";
    };
    const onClick = () => {
      focusAtClick.current = win.document.activeElement;
    };
    const types = ["pointerdown", "pointerup", "keydown", "keyup"];
    for (const type of types) win.addEventListener(type, onInput, true);
    win.addEventListener("click", onClick, true);
    return () => {
      win.removeEventListener("click", onClick, true);
      for (const type of types) win.removeEventListener(type, onInput, true);
    };
  }, [open, panelRef]);

  const reshowing = useRef(false);
  const onOutside = useCallback(() => {
    if (panelRef.current && !reshowing.current && !isUnderModal(panelRef.current)) close("outside");
  }, [close, panelRef]);
  useAnchorName({ popoverRef: panelRef, anchorRef, anchorName });
  const popupProps = useAnchoredPopup({ popoverRef: panelRef, anchorRef, open, mode: "manual", onDismiss: onOutside });
  // After the effect that shows the panel: a hidden one has no size to place.
  usePopupPlacement({ popoverRef: panelRef, anchorRef, open, placement });

  useEffect(() => {
    if (open && panelRef.current) focusInside(panelRef.current, initialFocusRef.current);
  }, [open, panelRef, initialFocusRef]);

  // After the effect above, whose focus it reads.
  useFocusRescue({
    dialogRef: panelRef,
    open,
    initialFocusRef,
    onFocusReturnRef,
    host: rescueHost,
    lostOnCloseRef: lostOnClose,
  });

  // Hands focus back in the cleanup: before any effect of the same update, so
  // before the panel is hidden, and before a Dialog that opens in its place asks
  // where focus was. After the hook above, whose cleanup sets `lostOnClose`.
  const cancelReturn = useRef(() => {});
  useEffect(() => {
    if (!open) return;
    cancelReturn.current();
    return () => {
      const panel = panelRef.current;
      const reason = lastReason.current;
      lastReason.current = null;
      // Still open: it leaves the page, or StrictMode runs the effects again.
      if (openRef.current || !panel) return;
      // The reader has chosen another place.
      if (reason === "outside" || reason === "tab") return;
      const caughtBy = reason === "trigger" ? focusCaughtBy(returnFocusToRef.current(), focusAtClick.current) : null;
      focusAtClick.current = null;
      const giveBack = (includeNowhere: boolean) =>
        void handBackFocus({
          departing: panel,
          includeNowhere,
          caughtBy,
          candidates: [returnFocusToRef.current()],
          reason: "close",
          onFocusReturn: onFocusReturnRef.current,
        });
      // A Dialog over it, such as a confirmation, returns focus to the panel it
      // was opened from, and that is gone. Look again once the Dialog has closed
      // and the browser has taken focus out of it, which it does after a frame.
      const afterDialog = () => {
        cancelReturn.current = onNextModalGone(() => {
          cancelReturn.current = afterNextFrame(panel.ownerDocument, () => {
            if (isUnderDialog(panel)) afterDialog();
            else giveBack(true);
          });
        });
      };
      if (isUnderDialog(panel)) afterDialog();
      else giveBack(reason === "trigger" || lostOnClose.current);
    };
  }, [open, openRef, panelRef, returnFocusToRef, onFocusReturnRef]);
  useEffect(() => () => cancelReturn.current(), []);

  // showModal() puts a Dialog over what was shown before it, also over a panel
  // inside it: one open from the start, or left open when the Dialog last
  // closed. Show the panel again, above.
  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;
    let around = modalAround(panel);
    return subscribeModals(() => {
      const now = modalAround(panel);
      if (now === around) return;
      around = now;
      if (!now || !isPopoverOpen(panel)) return;
      // A test DOM can send `toggle` at once, between the two.
      reshowing.current = true;
      panel.hidePopover?.();
      panel.showPopover?.();
      reshowing.current = false;
      focusInside(panel, initialFocusRef.current);
    });
  }, [open, panelRef, initialFocusRef]);

  useEffect(() => {
    if (open || process.env.NODE_ENV === "production") return;
    const modal = topmostOpenModal();
    if (!modal || !panelRef.current?.contains(modal)) return;
    console.warn(
      "Popover: it closed around an open Dialog, which nobody can see now, and which blocks the page. " +
        "Render the Dialog outside the Popover, or keep the Popover open.",
    );
  }, [open, panelRef]);

  /** Take an Escape that nothing nearer took. */
  const takeEscape = useCallback(
    (event: globalThis.KeyboardEvent | KeyboardEvent) => {
      const panel = panelRef.current;
      if (!panel || event.key !== "Escape" || event.defaultPrevented || isComposing(event)) return;
      if (!isRendered(panel) || isUnderModal(panel)) return;
      // Another popover inside this one takes it.
      if (hasOpenLightDismissPopover(panel) || hasOpenPsiPopover(panel)) return;
      // React's own event, where there is one: a Dialog or a Popover around
      // this one asks that event whether it was prevented.
      event.preventDefault();
      close("esc");
    },
    [close, panelRef],
  );

  // An Escape that reaches neither the panel nor the anchor. On the document,
  // after React's handlers: a control elsewhere that takes the key prevents it,
  // and a Dialog around the panel leaves it (hasOpenPsiPopover).
  useEffect(() => {
    const doc = panelRef.current?.ownerDocument;
    if (!open || !doc) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const target = event.target as Element;
      if (event.cancelBubble || panelRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
      takeEscape(event);
    };
    doc.addEventListener("keydown", onKeyDown);
    return () => doc.removeEventListener("keydown", onKeyDown);
  }, [open, panelRef, anchorRef, takeEscape]);

  const handlers = useMemo(
    () => ({
      onKeyDown: (event: KeyboardEvent) => {
        if (open) takeEscape(event);
      },
      // Tab moved focus past the panel and its anchor. Focus that code moved, or
      // that left the page, closes nothing.
      onBlur: (event: FocusEvent) => {
        const to = event.relatedTarget as Node | null;
        if (!open || !tabbing.current || !to) return;
        const holds = (el: Node) => panelRef.current?.contains(el) || anchorRef.current?.contains(el);
        // React also sends the blur of what the content portals elsewhere, such
        // as a Dialog over the panel.
        if (!holds(event.target) || holds(to)) return;
        close("tab");
      },
    }),
    [open, takeEscape, close, panelRef, anchorRef],
  );

  const canPop = hasPopover();
  const panelProps = {
    ...handlers,
    ...popupProps,
    popover: canPop ? popupProps.popover : undefined,
    hidden: canPop ? undefined : !open,
    role: "dialog",
    // Takes focus when nothing in it can. Never a Tab stop.
    tabIndex: -1,
    className: `${popup.popup} ${styles.popover}`,
    "data-psi-popover": "",
    "data-placement": placement,
  } satisfies HTMLAttributes<HTMLElement> & Record<`data-${string}`, unknown>;

  return { anchorProps: handlers, panelProps, close };
}
