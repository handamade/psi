import { useCallback, useEffect, useId, useMemo, useRef } from "react";
import type { FocusEvent, HTMLAttributes, KeyboardEvent, RefObject } from "react";
import { hasOpenLightDismissPopover } from "../Dialog/escape.js";
import { topmostOpenModal } from "../Dialog/modalStack.js";
import { initialFocusElement, useFocusRescue } from "../Dialog/useFocusRescue.js";
import type { InitialFocus, RescueHost } from "../Dialog/useFocusRescue.js";
import { handBackFocus, isNowhere, useLatestRef } from "../internal/focus/focusReturn.js";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";
import { isPopoverOpen, useAnchoredPopup } from "../internal/popup/useAnchoredPopup.js";
import { usePopupPlacement } from "../internal/popup/usePopupPlacement.js";
import type { PopupPlacement } from "../internal/popup/usePopupPlacement.js";
import popup from "../internal/popup/popup.module.css";
import styles from "./popover.module.css";

/** Why Popover asks to close (D198): Escape; a press outside it and its trigger;
 * a press on the trigger; or Tab, which moved focus past it. */
export type PopoverCloseReason = "esc" | "outside" | "trigger" | "tab";

/** Why Popover moves focus (D198): it closes, or the focused control inside was
 * removed or disabled while it stays open. */
export type PopoverFocusReturnReason = "close" | "rescue";

/** What can take focus with Tab. Whether it does is asked of the browser, which
 * also knows what CSS hides. */
const TAB_STOP =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]';

/** False in jsdom, whose own stylesheet hides every `[popover]` it can never
 * open. True on a server, which renders for a browser. */
const hasPopover = () => typeof HTMLElement === "undefined" || typeof HTMLElement.prototype.showPopover === "function";

/** A modal Dialog that does not hold the panel makes it inert. */
const isCovered = (panel: Element) => {
  const modal = topmostOpenModal();
  return modal !== null && !modal.contains(panel);
};

/** Another popover inside this one that is open: the Escape is for it. */
const holdsOpenPopover = (panel: Element) =>
  hasOpenLightDismissPopover(panel) ||
  Array.from(panel.querySelectorAll<HTMLElement>("[data-psi-popover]")).some(isPopoverOpen);

/** One frame, where a Dialog waits a task more: the nearer rescue goes first. */
const nextFrame: RescueHost["wait"] = (doc, callback) => {
  const frame = doc.defaultView?.requestAnimationFrame(callback);
  return () => {
    if (frame !== undefined) doc.defaultView?.cancelAnimationFrame(frame);
  };
};

// The rescue runs only while `open`, and jsdom cannot say that the panel is.
const rescueHost: RescueHost = { isOpen: () => true, isOnTop: (panel) => !isCovered(panel), wait: nextFrame };

function focusInside(panel: HTMLElement, initialFocus: InitialFocus | undefined) {
  const doc = panel.ownerDocument;
  const takes = (el: HTMLElement) => {
    el.focus();
    return doc.activeElement === el;
  };
  const initial = initialFocusElement(initialFocus);
  if (initial && takes(initial)) return;
  // The browser focuses an `autofocus` element when it shows the panel.
  if (panel !== doc.activeElement && panel.contains(doc.activeElement)) return;
  for (const el of panel.querySelectorAll<HTMLElement>(TAB_STOP)) {
    if (el.tabIndex >= 0 && !el.matches(":disabled") && takes(el)) return;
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

  // The last dismissal reported, forgotten at the next key or press: the owner
  // may decline one, and close for a reason of its own later.
  const lastReason = useRef<PopoverCloseReason | null>(null);
  const tabbing = useRef(false);
  const lostOnClose = useRef(false);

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
    const types = ["pointerdown", "keydown", "keyup"];
    for (const type of types) win.addEventListener(type, onInput, true);
    return () => {
      for (const type of types) win.removeEventListener(type, onInput, true);
    };
  }, [open, panelRef]);

  // Before the effect that hides the panel: a hidden one has lost focus already.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      return;
    }
    if (!wasOpen.current) return;
    wasOpen.current = false;
    const reason = lastReason.current;
    lastReason.current = null;
    // The reader has chosen another place.
    if (reason === "outside" || reason === "tab") return;
    handBackFocus({
      departing: panelRef.current,
      // Safari does not focus a button that is pressed, so focus is nowhere.
      includeNowhere: reason === "trigger" || lostOnClose.current,
      candidates: [returnFocusToRef.current()],
      reason: "close",
      onFocusReturn: onFocusReturnRef.current,
    });
  }, [open, panelRef, returnFocusToRef, onFocusReturnRef]);

  const onOutside = useCallback(() => {
    if (panelRef.current && !isCovered(panelRef.current)) close("outside");
  }, [close, panelRef]);
  const popupProps = useAnchoredPopup({ popoverRef: panelRef, anchorRef, open, mode: "manual", onDismiss: onOutside });
  // After the effect that shows the panel: a hidden one has no size to place.
  usePopupPlacement({ popoverRef: panelRef, anchorRef, open, placement, anchorName, fit: true });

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

  /** Take an Escape that nothing nearer took. */
  const takeEscape = useCallback(
    (event: globalThis.KeyboardEvent | KeyboardEvent) => {
      const panel = panelRef.current;
      const { isComposing } = "nativeEvent" in event ? event.nativeEvent : event;
      if (!panel || event.key !== "Escape" || event.defaultPrevented || isComposing) return;
      if (isCovered(panel) || holdsOpenPopover(panel)) return;
      // React's own event, where there is one: a Dialog or a Popover around
      // this one asks that event whether it was prevented.
      event.preventDefault();
      close("esc");
    },
    [close, panelRef],
  );

  // An Escape that reaches neither the panel nor the anchor. With focus nowhere
  // it is taken on <body>, before a Dialog around the panel, which listens on
  // the document. From another control it is taken on the document, after
  // React's handlers, which may stand on the document too.
  useEffect(() => {
    const doc = panelRef.current?.ownerDocument;
    if (!open || !doc) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const target = event.target as Element;
      if (event.currentTarget === doc.body && !isNowhere(target)) return;
      if (event.cancelBubble || panelRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
      takeEscape(event);
    };
    const { body } = doc;
    body.addEventListener("keydown", onKeyDown);
    doc.addEventListener("keydown", onKeyDown);
    return () => {
      body.removeEventListener("keydown", onKeyDown);
      doc.removeEventListener("keydown", onKeyDown);
    };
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
        if (panelRef.current?.contains(to) || anchorRef.current?.contains(to)) return;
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
