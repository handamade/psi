import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type {
  DialogHTMLAttributes,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent,
  ReactNode,
  Ref,
  RefObject,
  SyntheticEvent,
} from "react";
import { Button } from "../Button/Button.js";
import { hasOpenLightDismissPopover, hasOpenPsiPopover } from "./escape.js";
import {
  closeTracked,
  forgetModal,
  forgetHidden,
  hideModalsInside,
  showModalTracked,
  STILL,
  takeOwnClose,
  topmostOpenModal,
} from "./modalStack.js";
import type { ModalOwner } from "./modalStack.js";
import { DialogBody } from "./DialogBody.js";
import type { ShownBody } from "./DialogBody.js";
import { CloseButton } from "../internal/closeButton/CloseButton.js";
import { createFocusReturnEvent, isFocusLost, useLatestRef } from "../internal/focus/focusReturn.js";
import { initialFocusElement, useFocusRescue } from "./useFocusRescue.js";
import { isComposing } from "../internal/isComposing.js";
import { lockScroll } from "../internal/scrollLock.js";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";
import { rendersNothing } from "../internal/rendersNothing.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { useWords } from "../PsiProvider/words.js";
import styles from "./dialog.module.css";

type Width = 400 | 560 | 720 | 960 | 1200;

/** Where the panel sits. `inline-*` pin it full-height to that edge — that is
 * a drawer / side sheet, and D66 is the decision that it is a placement rather
 * than a sibling component. Logical, not `left`/`right`, so RTL flips without a
 * second code path. */
export type DialogPlacement = "center" | "inline-start" | "inline-end";

/** Why Dialog moves focus (D147): a controlled close; removal while open
 * (D136), or a hide by Suspense or Activity; or a rescue, when the focused
 * control inside went away and the dialog is still open (D177).
 *
 * Changed in 0.46.0: also "rescue". An exhaustive switch needs the new case. */
export type DialogFocusReturnReason = "close" | "unmount" | "rescue";

/** Why Dialog asks to close (D149 adds "form" and "external"): Escape, a
 * backdrop click, the close button, a `<form method="dialog">` submit inside
 * it, or any other close it did not make itself, such as code calling the
 * element's close(). */
export type DialogCloseReason = "esc" | "backdrop" | "close-button" | "form" | "external";

export interface DialogProps
  extends Omit<DialogHTMLAttributes<HTMLDialogElement>, "title" | "onClose" | "open"> {
  /** Body content, between the title and footer slots. It scrolls between them
   * when the window is too low for all of it (D201). An action row inside it, as
   * in a `<form>` around both, scrolls with it: use `footer` for one that
   * stays. */
  children?: ReactNode;
  /** Controlled open state; syncs to showModal()/close(). */
  open: boolean;
  /** Called on every dismissal attempt with its source; the consumer flips `open`.
   * `"form"` and `"external"` report a close Dialog did not make (D149): the
   * element is already closed, and if `open` stays true, Dialog reopens it.
   * After `"form"`, the submitter's value is on the ref's `returnValue`.
   * Calling `form.submit()` fires no `submit` event, so a close it causes is
   * reported as `"external"`.
   *
   * Changed in 0.40.0: also reports "form" and "external". An exhaustive switch on the reason needs the two new cases. */
  onClose: (reason: DialogCloseReason) => void;
  /** Heading; renders an <h2>, in the heading font (D195), wired to aria-labelledby. Without it, pass aria-label; a dialog with neither warns in development (D149). */
  title?: ReactNode;
  /** Supporting text under the title, wired to aria-describedby (D149). An
   * `aria-describedby` you pass is kept after it, never replaced. */
  description?: ReactNode;
  /** Action row (Buttons — one accent per group, danger for destructive). It
   * stays in view while the body scrolls (D201), and in a drawer it is at the
   * bottom of the screen, however short the content (D213). It sits outside `children`, so a button here submits a form in the body
   * through the platform's `form` attribute (D177):
   * `<Button type="submit" form="rename-form">` with
   * `<form id="rename-form">` in the body. Enter in a field uses it too. */
  footer?: ReactNode;
  /** Panel width in px (400 | 560 | 720 | 960 | 1200). For an `inline-*` placement this is
   * the drawer's width; the height is always the full viewport. In a narrower
   * window a centred dialog keeps 16px free on each side. 960 and 1200 are for
   * a table or two columns: the description, and a `<p>` placed
   * directly in the body (`Text` is one unless you pass `as`), stop at 640px
   * (`--psi-dialog-text-max-width`) so that the lines stay readable (D201).
   * @default 560 */
  width?: Width;
  /** Where the panel sits. `inline-start` / `inline-end` pin it full-height to
   * that edge, making it a drawer (D66). @default "center" */
  placement?: DialogPlacement;
  /** false = no close button, Esc and backdrop swallowed — footer is the only exit.
   * `closeOnEscape` can give Escape back on its own (D101). @default true */
  dismissible?: boolean;
  /** Whether Escape reports onClose("esc"), separately from the close button
   * and the backdrop (D101). Escape is handled on keydown and always
   * prevented, so the browser never closes the dialog on its own (D149), even
   * when focus has fallen back to the page body or sits in an element another
   * part of the page moved into the dialog (D177); an Escape a control inside
   * already prevented, such as an open Menu's, or one that ends an IME
   * composition, is left alone. An Escape while a native popover="auto" or
   * "hint" inside is open is left to the browser, which closes that popover
   * first (D152). A consequential confirmation is
   * `dismissible={false} closeOnEscape`: no close button, no backdrop
   * dismissal, and Escape cancels. @default dismissible */
  closeOnEscape?: boolean;
  /** The element to focus each time the dialog opens, after the platform's own
   * focusing (D101), e.g. a ref to the footer's Cancel button, or a function
   * that returns the element or null (D177). Without it, the platform focuses
   * the first focusable control, as before. It is also where focus goes when
   * the focused control inside is removed or disabled; without it, or when it
   * cannot take focus, the dialog itself takes it (D152). A function is called
   * each time, so it can name a new element after the body changes:
   * `initialFocus={() => secretRef.current ?? nameRef.current}`.
   *
   * Changed in 0.46.0: may be a function. Code that reads `.current` from this prop must handle that. */
  initialFocus?: RefObject<HTMLElement | null> | (() => HTMLElement | null);
  /** Called when Dialog moves focus, with a `reason` (D147). To send focus
   * somewhere else, focus your own element in the handler.
   *
   * `"close"` (`open={false}`) and `"unmount"` run after the dialog closed with
   * focus inside it, once the platform has returned focus to the opener:
   * `event.target` is the element now focused. `preventDefault()` has no effect
   * there, because the platform's restore in `close()` cannot be stopped.
   * `"unmount"` is a dialog removed while open (D136), or one that Suspense or
   * Activity hides and may show again: React does not say which.
   *
   * `"rescue"` (D177) runs while the dialog is open, when the focused control
   * inside was removed or disabled and nothing else took focus. It runs before
   * the move: `event.target` is where focus is about to go (`initialFocus`,
   * else the dialog), and `preventDefault()` leaves focus alone. Only elements
   * inside the dialog can take focus then. If focus is still nowhere when the
   * dialog closes, that close is not reported: focus was not inside it.
   *
   * A close Dialog did not make (onClose "form" or "external") is not reported
   * here, because it gives no warning to check focus beforehand (D149). See
   * the Focus guide.
   *
   * Changed in 0.46.0: also called with reason "rescue". A handler that should act only on a close must check `event.reason`. The rescue now moves focus about a frame after the control is gone, so a test must wait for it (`waitFor`, `findBy…`). */
  onFocusReturn?: (event: FocusReturnEvent<DialogFocusReturnReason>) => void;
  /** Visible text for the close button (D101). When set, the close button is a
   * ghost Button with this text instead of the icon-only button. */
  closeLabel?: string;
  /** The icon-only close button's accessible name (D177) — pass the translated
   * string. Not used with `closeLabel`, whose text names the button.
   * @default "Close dialog" */
  dismissLabel?: string;
  /** Forwarded ref to the underlying <dialog> element. */
  ref?: Ref<HTMLDialogElement>;
}

const widthClass: Record<Width, string> = {
  400: styles.w400,
  560: styles.w560,
  720: styles.w720,
  960: styles.w960,
  1200: styles.w1200,
};

const placementClass: Record<DialogPlacement, string> = {
  center: styles.center,
  "inline-start": styles.inlineStart,
  "inline-end": styles.inlineEnd,
};

/** D147: close, then report the platform's restore. The platform focuses the
 * opener inside close(), and a handler run before it could not focus outside
 * the still-open modal, so the event comes after. */
function closeAndReport(
  el: HTMLDialogElement,
  reason: DialogFocusReturnReason,
  onFocusReturn: ((event: FocusReturnEvent<DialogFocusReturnReason>) => void) | undefined,
  rescueWaiting: RefObject<boolean>,
) {
  // D177: with a rescue still waiting, focus was in the dialog when it was lost.
  const held = isFocusLost(el, { includeNowhere: false }) || (rescueWaiting.current && isFocusLost(el));
  rescueWaiting.current = false;
  closeTracked(el, reason === "unmount");
  if (!held || !onFocusReturn) return;
  const doc = el.ownerDocument;
  const active = doc.activeElement;
  const target =
    active instanceof HTMLElement && active !== doc.body && active !== doc.documentElement ? active : null;
  onFocusReturn(createFocusReturnEvent(target, reason));
}

/** Whether an open popover inside takes this Escape. For a native one `mark` is
 * then true until the browser's own request to the dialog can no longer come
 * (D218). WebKit sends that `cancel` just before the popover's `toggle`, and the
 * key may be released before both (D227). A popover that did not close sends no
 * `toggle`: the next key or press ends it. */
function leaveToPopover(el: HTMLDialogElement, mark: RefObject<boolean>): boolean {
  if (!hasOpenLightDismissPopover(el)) return hasOpenPsiPopover(el);
  const win = el.ownerDocument.defaultView;
  const end = (event: Event) => {
    if (event.type === "toggle" && (event as ToggleEvent).newState !== "closed") return;
    mark.current = false;
    el.removeEventListener("toggle", end, true);
    win?.removeEventListener("keydown", end, true);
    win?.removeEventListener("pointerdown", end, true);
  };
  mark.current = true;
  // On the dialog: a `toggle` does not leave a shadow root.
  el.addEventListener("toggle", end, true);
  win?.addEventListener("keydown", end, true);
  win?.addEventListener("pointerdown", end, true);
  return true;
}

/** D201: a closed dialog keeps the scroll position it had. Start a new opening at
 * the top, or where the control that has focus shows. */
function rewind(el: HTMLDialogElement) {
  const panel = el.firstElementChild;
  const scrollers = [panel, panel?.querySelector(":scope > * > [data-psi-dialog-body]")];
  if (!scrollers.some((s) => s && s.scrollTop > 0)) return;
  for (const s of scrollers) if (s) s.scrollTop = 0;
  const active = el.ownerDocument.activeElement;
  if (active && active !== el && el.contains(active)) active.scrollIntoView?.({ block: "nearest" });
}

/** Modal dialog on the native <dialog> top layer: focus trap, aria-modal and
 * focus restore come from the platform; title/footer slots, Esc/backdrop/
 * close-button dismissal via onClose(reason) (D50).
 *
 * Focus returns to the opener whether the dialog closes (`open={false}`) or is
 * removed while open (`{open && <Dialog open />}`): unmounting closes it first
 * (D136). `onFocusReturn` reports that return after it happens, with reason
 * `"close"` or `"unmount"`. Focusing another element in the handler takes
 * over (D147).
 *
 * `placement` moves the panel and nothing else (D66): an `inline-start` /
 * `inline-end` Dialog is a drawer, pinned full-height to that edge, with the
 * same modality, focus trap, focus restore and dismissal reasons as a centered
 * one. There is deliberately no separate Drawer component — a sibling would
 * have to duplicate or wrap all of that.
 *
 * Only the body scrolls (D201): the title, the close button and the footer stay,
 * and a line shows at an edge with more content beyond it. While it scrolls, the
 * body is a tab stop, so the arrow keys work in it. In a window 360px high or
 * less, as at 400% zoom, the whole panel scrolls instead.
 *
 * On `open={false}` a centred dialog fades out and a drawer slides out, in
 * browsers that can keep a closed dialog on top (Chrome and Edge 135 and later);
 * in others it goes at once (D201). Focus, `onFocusReturn` and the page do not
 * wait for it. Nothing moves under reduced motion. A dialog
 * that is removed (`{open && <Dialog open />}`), or whose content changes size
 * as it closes, also goes at once: keep it rendered, with its content, and
 * change only `open`.
 *
 * A focused control removed or disabled while the dialog is open hands focus
 * to initialFocus, else to the dialog, which is tabIndex={-1} for this (D152).
 * `onFocusReturn` hears of it first, with reason `"rescue"` (D177). See the
 * Focus guide.
 *
 * Dialogs nested in the DOM stack in order when one render opens them: the
 * inner one is on top (D177). One portalled out of its outer dialog does not
 * count as nested. Dialog needs no portal: it is on the top layer.
 *
 * Changed in 0.41.0: a consumer's onClick and onCancel run before Dialog's own handlers instead of replacing them, so backdrop dismissal and the cancel event keep working. To stop either, call event.preventDefault() in your handler.
 *
 * Changed in 0.46.0: a centred dialog is exactly `width` px wide. It was 2px wider, because its border came on top.
 *
 * Changed in 0.46.0: a backdrop click closes only when the press began on the backdrop too, so selecting text out of the panel does not. A test that sends pointer events must press on the dialog element.
 *
 * Changed in 0.46.0: Dialog handles Escape itself, on keydown, also in an element that another part of the page moved into the dialog. The browser used to make a close request there: `onCancel` ran, and a second Escape could close a dialog with `closeOnEscape` off. Now `onCancel` does not run for that key; use `onClose`.
 *
 * Changed in 0.47.0: under `data-psi-density="compact"` the padding is 16px, not 24, the title 14px, and the gaps and the close button are smaller too. For the old look in a compact app, put `data-psi-density="default"` on the Dialog; what is in it is then at the default size as well (D196).
 *
 * Changed in 0.48.0: the body scrolls between the title and the footer. A long dialog used to scroll as a whole, so its actions were at the end of the content. `children` are inside three more elements, and an element with `position: absolute` in the body is placed against the body, not the dialog. In a body that scrolls, a popup that is not on the top layer is cut at the body's edge. The dialog element itself never scrolls: to scroll from code, use `ref.current.querySelector("[data-psi-dialog-body]")`.
 *
 * Changed in 0.48.0: a closing dialog stays visible for 200ms after `open={false}` in Chrome and Edge. It is inert, and focus is already back. A browser test that looks right after closing must wait until it is hidden.
 *
 * Changed in 0.49.0: in a drawer whose content is shorter than the window, the footer is at the bottom of the screen. It was right under the content. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  footer,
  width = 560,
  placement = "center",
  dismissible = true,
  closeOnEscape,
  initialFocus,
  onFocusReturn,
  closeLabel,
  dismissLabel,
  onKeyDown,
  onClick,
  onCancel,
  "aria-describedby": ariaDescribedBy,
  className,
  children,
  ref,
  ...rest
}: DialogProps) {
  const innerRef = useRef<HTMLDialogElement | null>(null);
  const words = useWords("Dialog");
  const titleId = useId();
  const descriptionId = useId();
  const onFocusReturnRef = useLatestRef(onFocusReturn);
  const openRef = useLatestRef(open);
  const initialFocusRef = useLatestRef(initialFocus);
  // D152: set when the D136 cleanup closed an open dialog. React keeps the
  // component when Suspense hides it (or Activity does), and runs this
  // layout effect again on reveal, which reopens it.
  const hiddenClose = useRef(false);
  const onCloseRef = useLatestRef(onClose);
  const escapeClosesRef = useLatestRef(closeOnEscape ?? dismissible);
  // D149: StrictMode runs the mount effects twice; the warning prints once.
  const warnedRef = useRef(false);
  // D149: bumped after a close Dialog did not make, so the open effect runs
  // again and reopens the element when `open` is still true.
  const [resync, setResync] = useState(0);
  // D177: where the last press began, read by the backdrop check in onClick.
  const pressedOn = useRef<EventTarget | null>(null);
  // D218: Safari closes a native popover on Escape and asks the dialog to close
  // as well, at once or in a later task. The mark says that this Escape was the
  // popover's.
  const escapeWasPopovers = useRef(false);
  // D152: the element the close/submit listeners are attached to.
  const listenedOn = useRef<HTMLDialogElement | null>(null);
  // D201: what DialogBody last showed, and whether it was closed since.
  const body = useRef<ShownBody>({ size: null, read: null, measure: null });
  const wasClosed = useRef(false);

  const setRef = useMergedRef(innerRef, ref);

  // D177: what the modal stack calls back when dialogs nest. Reads only refs,
  // so the copy a stack entry keeps is never stale.
  const ownerOf = (el: HTMLDialogElement): ModalOwner => ({
    focusInitial: () => {
      if (wasClosed.current) rewind(el);
      wasClosed.current = false;
      initialFocusElement(initialFocusRef.current)?.focus();
    },
    settle: () => body.current.measure?.(),
    hide: () => {
      hiddenClose.current = true;
      closeAndReport(el, "unmount", onFocusReturnRef.current, rescueWaiting);
    },
    reveal: () => {
      if (!hiddenClose.current) return;
      hiddenClose.current = false;
      if (openRef.current && !el.open && el.isConnected) showModalTracked(el, ownerOf(el));
    },
  });

  // D201: a body that changed size in the render that closes the dialog, such as
  // one read from the record that has just been cleared, would shrink and then
  // fade. That dialog goes at once. A layout effect, so it reads the size before
  // the observer in DialogBody hears of the change.
  const hasBody = !rendersNothing(children);
  useLayoutEffect(() => {
    const shown = body.current;
    if (open) {
      if (!hasBody) shown.size = null; // gone while the dialog stays open
    } else if (shown.size !== null && shown.read?.() !== shown.size) innerRef.current?.setAttribute(STILL, "");
  }, [open, hasBody]);

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    if (!open) wasClosed.current = true;
    if (open && !el.open) {
      showModalTracked(el, ownerOf(el));
    } else if (!open && el.open) {
      closeAndReport(el, "close", onFocusReturnRef.current, rescueWaiting);
    }
    // Keyed on `open` and on `resync` (D149), never on initialFocus: it is a
    // ref, read once per open, so a new ref object on a re-render never
    // refocuses an open dialog. A re-sync after an outside close is an open.
  }, [open, resync]);

  // D136: the platform returns focus to the opener on close(), and only on
  // close(). A dialog removed while open — `{open && <Dialog open />}` removes
  // on every dismissal — would leave focus on <body>. React runs a component's
  // layout cleanups before it removes the component's host nodes, so this
  // close() reaches a dialog that is still connected, and the platform's own
  // restore runs, exactly as on the controlled close. Nothing is reported
  // through onClose: the consumer removed it. D152: Suspense and Activity run
  // this cleanup when they hide the dialog, and keep the component. A modal
  // that is hidden must close, or the page stays inert; on reveal this effect
  // runs again and reopens it, as on any open. A real unmount discards the ref.
  useLayoutEffect(() => {
    const el = innerRef.current;
    if (el) ownerOf(el).reveal();
    return () => {
      if (!el) return;
      // D177: an outer dialog may have closed this one just now. This effect
      // reopens it on a reveal, so the outer one must not.
      forgetHidden(el);
      if (!el.open) return;
      // D177: React runs this before the cleanups of dialogs nested inside.
      hideModalsInside(el);
      ownerOf(el).hide();
    };
  }, []);

  // D149: a close Dialog did not make — a <form method="dialog"> submit, code
  // calling close(), or a close request it could not intercept — is reported
  // through onClose("form" | "external"), and then `open` wins: if it is still
  // true, the open effect reopens the element. Psi's own closes are recorded
  // by closeTracked and their `close` events swallowed: the event comes later,
  // possibly after a passive cleanup (unmount) or after a reopen.
  // D152: the listeners are attached once per element and never removed. The
  // `close` event after each of Psi's own close() calls must find them, or
  // its record outlives it: an <Activity mode="hidden"> runs this effect's cleanup
  // before that event arrives, and then keeps the component. The element
  // belongs to this component alone and is collected with it.
  useEffect(() => {
    const el = innerRef.current;
    if (!el || listenedOn.current === el) return;
    listenedOn.current = el;
    let formClose = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const onSubmit = (event: Event) => {
      const form = event.target as HTMLFormElement;
      const submitter = (event as SubmitEvent).submitter;
      const method = (submitter?.getAttribute("formmethod") ?? form.getAttribute("method") ?? "").toLowerCase();
      if (method !== "dialog") return;
      formClose = true;
      // A consumer's handler can still cancel this submit, and React's
      // handlers run after this listener. A microtask would run before the
      // browser closes the dialog, so a later task checks: a real
      // dialog-method submit has closed the element by then.
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (el.open) formClose = false;
      }, 0);
    };

    const onNativeClose = () => {
      // D152: a stale `close` event (Psi's own, or StrictMode's) can arrive
      // after a reopen; only an element that is closed now leaves the stack.
      if (!el.open) forgetModal(el);
      const reason: DialogCloseReason = formClose ? "form" : "external";
      formClose = false;
      if (takeOwnClose(el)) return;
      if (!el.isConnected || !openRef.current) return;
      onCloseRef.current(reason);
      setResync((n) => n + 1);
    };

    // D177: in the capture phase, so a control inside that stops the event
    // cannot hide where the press began.
    const onPointerDown = (event: Event) => {
      pressedOn.current = event.target;
    };

    el.addEventListener("pointerdown", onPointerDown, true);
    el.addEventListener("submit", onSubmit);
    el.addEventListener("close", onNativeClose);
  }, []);

  // D149: an Escape pressed while focus is nowhere (on <body>) never reaches
  // the dialog's onKeyDown, and the browser would make its own close request.
  // A document listener catches it, for the topmost Psi modal that is still
  // open (D152: closed ones are skipped, see modalStack.ts). D177: and an
  // Escape from an element inside the dialog whose React parent is elsewhere,
  // which React's handlers never bring here. On the document, not on the
  // <dialog>: there it would run before React's handlers, so an Escape meant
  // for an open Menu or Combobox would close the dialog as well.
  useEffect(() => {
    const el = innerRef.current;
    if (!el || !open || !el.open) return;
    const doc = el.ownerDocument;

    const onDocKeyDown = (e: KeyboardEvent) => {
      const target = e.target as Node;
      if (target !== doc.body && target !== doc.documentElement && !el.contains(target)) return;
      if (e.key !== "Escape" || e.defaultPrevented || isComposing(e)) return;
      // D177: React rendered into `document` listens on this same node, where
      // its stopPropagation() does not stop this listener.
      if (e.cancelBubble) return;
      if (topmostOpenModal() !== el) return;
      if (leaveToPopover(el, escapeWasPopovers)) return; // D152, D198
      e.preventDefault();
      if (escapeClosesRef.current) onCloseRef.current("esc");
    };

    doc.addEventListener("keydown", onDocKeyDown);
    return () => doc.removeEventListener("keydown", onDocKeyDown);
  }, [open, resync]);

  // After the open effect, whose focus it reads.
  const rescueWaiting = useFocusRescue({ dialogRef: innerRef, open, initialFocusRef, onFocusReturnRef });

  // D152: one counted lock for every Dialog, so nested dialogs removed in one
  // commit restore the page in any order. A layout effect, so a Suspense
  // re-suspend, which runs layout cleanups only, releases it too.
  useLayoutEffect(() => {
    if (!open) return;
    const el = innerRef.current;
    const doc = el?.ownerDocument ?? document;
    const release = lockScroll(doc);
    // D201: the page's scrollbar comes back here and takes its width from what a
    // fixed box is placed in. The stylesheet gives that back to a closing dialog,
    // which would step aside before it fades.
    return () => {
      const before = doc.documentElement.clientWidth;
      release();
      const taken = before - doc.documentElement.clientWidth;
      if (taken > 0) el?.style.setProperty("--_psi-dialog-scrollbar", `${taken}px`);
      else el?.style.removeProperty("--_psi-dialog-scrollbar");
    };
  }, [open]);

  // D149: a dialog with no name is announced as just "dialog".
  const hasName = title != null || rest["aria-label"] != null || rest["aria-labelledby"] != null;
  useEffect(() => {
    if (hasName || warnedRef.current || process.env.NODE_ENV === "production") return;
    warnedRef.current = true;
    console.warn("Dialog: no accessible name. Pass a title, or aria-label when the dialog has no visible heading.");
    // Once per mount: the name is a static property of the dialog.
  }, []);

  // D149: the description's id first, then any the consumer passes. Taken
  // out of the rest props, which are spread after this and would replace it.
  const describedBy =
    [description != null ? descriptionId : null, ariaDescribedBy].filter(Boolean).join(" ") || undefined;

  // D152: the consumer's onCancel and onClick run first, as onKeyDown does
  // (D149). Destructured out of the rest props, which are spread after these
  // handlers and would otherwise replace them.
  const handleCancel = (e: SyntheticEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget && escapeWasPopovers.current) {
      escapeWasPopovers.current = false;
      e.preventDefault();
      return;
    }
    onCancel?.(e);
    // D158: a file input inside sends a bubbling `cancel` when its picker is
    // cancelled. That is not a request to close the dialog.
    if (e.target !== e.currentTarget) return;
    const declined = e.defaultPrevented;
    e.preventDefault(); // stay controlled — only onClose may flip `open`
    if (!declined && (closeOnEscape ?? dismissible)) onClose("esc");
  };

  const handleClick = (e: MouseEvent<HTMLDialogElement>) => {
    const pressed = pressedOn.current;
    pressedOn.current = null;
    onClick?.(e);
    if (e.defaultPrevented) return;
    // D177: a press inside released on the backdrop also lands here, because
    // the browser sends that click to the common ancestor. No press at all is a
    // click made by code.
    if (dismissible && e.target === innerRef.current && (pressed === null || pressed === innerRef.current)) {
      onClose("backdrop");
    }
  };

  // D149: cancelling the Escape keydown stops the browser from making a close
  // request at all, so neither `cancel` nor its forced close can follow. A key
  // something inside already handled (an open Menu prevents it) is left alone.
  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDialogElement>) => {
    onKeyDown?.(e);
    // An Escape that ends an IME composition belongs to the input method.
    if (e.key !== "Escape" || e.defaultPrevented || isComposing(e)) return;
    // D227: WebKit takes focus out of a closed dialog a frame later. Until then a
    // key still comes here, and it is the page's.
    const el = innerRef.current;
    if (!el?.open) return;
    // D152: an open native popover inside takes this Escape; the browser closes it.
    // D198: so does an open Popover, which closes itself.
    if (leaveToPopover(el, escapeWasPopovers)) return;
    e.preventDefault();
    if (closeOnEscape ?? dismissible) onClose("esc");
  };

  const cls = [styles.dialog, widthClass[width], placementClass[placement], className]
    .filter(Boolean)
    .join(" ");

  const heading =
    title != null ? (
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
    ) : null;

  return (
    <dialog
      ref={setRef}
      className={cls}
      data-placement={placement}
      tabIndex={-1}
      aria-labelledby={title != null ? titleId : undefined}
      aria-describedby={describedBy}
      onCancel={handleCancel}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      {...rest}
    >
      <div className={styles.panel} onScroll={() => body.current.measure?.()}>
        {(title != null || description != null || dismissible) && (
          <div className={styles.header}>
            {description != null ? (
              <div className={styles.heading}>
                {heading}
                <p id={descriptionId} className={styles.description}>
                  {description}
                </p>
              </div>
            ) : (
              heading
            )}
            {dismissible &&
              (closeLabel != null ? (
                <Button variant="ghost" className={styles.closeText} onClick={() => onClose("close-button")}>
                  {closeLabel}
                </Button>
              ) : (
                <CloseButton
                  label={dismissLabel ?? words.dismissLabel ?? "Close dialog"}
                  className={styles.close}
                  onClick={() => onClose("close-button")}
                />
              ))}
          </div>
        )}
        {hasBody && (
          <DialogBody
            shown={body}
            labelledBy={rest["aria-labelledby"] ?? (title != null ? titleId : undefined)}
            label={rest["aria-label"]}
          >
            {children}
          </DialogBody>
        )}
        {footer != null && <div className={styles.footer}>{footer}</div>}
      </div>
    </dialog>
  );
}
