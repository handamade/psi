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
import { IconButton } from "../IconButton/IconButton.js";
import { hasOpenLightDismissPopover } from "./escape.js";
import { closeTracked, forgetModal, showModalTracked, topmostOpenModal } from "./modalStack.js";
import { IconClose } from "../icons/index.js";
import { createFocusReturnEvent, isFocusLost, useLatestRef } from "../internal/focus/focusReturn.js";
import { useFocusRescue } from "./useFocusRescue.js";
import { lockScroll } from "../internal/scrollLock.js";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";
import styles from "./dialog.module.css";

type Width = 400 | 560 | 720;

/** Where the panel sits. `inline-*` pin it full-height to that edge — that is
 * a drawer / side sheet, and D66 is the decision that it is a placement rather
 * than a sibling component. Logical, not `left`/`right`, so RTL flips without a
 * second code path. */
export type DialogPlacement = "center" | "inline-start" | "inline-end";

/** Why Dialog hands focus back (D147): a controlled close, or removal while open (D136). */
export type DialogFocusReturnReason = "close" | "unmount";

/** Why Dialog asks to close (D149 adds "form" and "external"): Escape, a
 * backdrop click, the close button, a `<form method="dialog">` submit inside
 * it, or any other close it did not make itself, such as code calling the
 * element's close(). */
export type DialogCloseReason = "esc" | "backdrop" | "close-button" | "form" | "external";

export interface DialogProps
  extends Omit<DialogHTMLAttributes<HTMLDialogElement>, "title" | "onClose" | "open"> {
  /** Body content, between the title and footer slots. */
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
  /** Heading; renders an <h2> wired to aria-labelledby. Without it, pass aria-label; a dialog with neither warns in development (D149). */
  title?: ReactNode;
  /** Supporting text under the title, wired to aria-describedby (D149). An
   * `aria-describedby` you pass is kept after it, never replaced. */
  description?: ReactNode;
  /** Action row (Buttons — one accent per group, danger for destructive). */
  footer?: ReactNode;
  /** Panel width in px (400 | 560 | 720). For an `inline-*` placement this is
   * the drawer's width; the height is always the full viewport. @default 560 */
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
   * when focus has fallen back to the page body; an Escape a control inside
   * already prevented, such as an open Menu's, or one that ends an IME
   * composition, is left alone. An Escape while a native popover="auto" or
   * "hint" inside is open is left to the browser, which closes that popover
   * first (D152). A consequential confirmation is
   * `dismissible={false} closeOnEscape`: no close button, no backdrop
   * dismissal, and Escape cancels. @default dismissible */
  closeOnEscape?: boolean;
  /** The element to focus each time the dialog opens, after the platform's own
   * focusing (D101), e.g. a ref to the footer's Cancel button. Without it, the
   * platform focuses the first focusable control, as before. It is also where
   * focus goes when the focused control inside is removed or disabled; without
   * it, or when it cannot take focus, the dialog itself takes it (D152). */
  initialFocus?: RefObject<HTMLElement | null>;
  /** Called after the dialog closes while focus is inside it (D147), once the
   * platform has returned focus to the opener: `event.target` is the element
   * now focused. Focus your own element in the handler to take over.
   * `preventDefault()` has no effect here, because the platform's restore in
   * `close()` cannot be stopped. `reason` is `"close"` for `open={false}` and
   * `"unmount"` for a dialog removed while open (D136). A close Dialog did
   * not make (onClose "form" or "external") is not reported here, because it
   * gives no warning to check focus beforehand (D149). See the Focus guide. */
  onFocusReturn?: (event: FocusReturnEvent<DialogFocusReturnReason>) => void;
  /** Visible text for the close button (D101). When set, the close button is a
   * ghost Button with this text instead of the icon-only "Close dialog"
   * button. */
  closeLabel?: string;
  /** Forwarded ref to the underlying <dialog> element. */
  ref?: Ref<HTMLDialogElement>;
}

const widthClass: Record<Width, string> = {
  400: styles.w400,
  560: styles.w560,
  720: styles.w720,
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
) {
  const held = isFocusLost(el, { includeNowhere: false });
  closeTracked(el);
  if (!held || !onFocusReturn) return;
  const doc = el.ownerDocument;
  const active = doc.activeElement;
  const target =
    active instanceof HTMLElement && active !== doc.body && active !== doc.documentElement ? active : null;
  onFocusReturn(createFocusReturnEvent(target, reason));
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
 * A focused control removed or disabled while the dialog is open hands focus
 * to initialFocus, else to the dialog, which is tabIndex={-1} for this (D152).
 * See the Focus guide.
 *
 * Changed in 0.41.0: a consumer's onClick and onCancel run before Dialog's own handlers instead of replacing them, so backdrop dismissal and the cancel event keep working. To stop either, call event.preventDefault() in your handler. */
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
  // D149: Psi's own close() calls that have not yet delivered their `close`
  // event. Counted, not inferred from `open`: the event is a queued task, and
  // a passive cleanup or a quick reopen can run before it.
  const ownCloses = useRef(0);
  // D152: the element the close/submit listeners are attached to.
  const listenedOn = useRef<HTMLDialogElement | null>(null);

  const setRef = (node: HTMLDialogElement | null) => {
    innerRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    if (open && !el.open) {
      showModalTracked(el);
      // D101: after the platform has focused its first control, so this wins.
      initialFocus?.current?.focus();
    } else if (!open && el.open) {
      ownCloses.current += 1;
      closeAndReport(el, "close", onFocusReturnRef.current);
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
    if (el && hiddenClose.current) {
      hiddenClose.current = false;
      if (openRef.current && !el.open) {
        showModalTracked(el);
        initialFocusRef.current?.current?.focus();
      }
    }
    return () => {
      if (el?.open) {
        hiddenClose.current = true;
        ownCloses.current += 1;
        closeAndReport(el, "unmount", onFocusReturnRef.current);
      }
    };
  }, []);

  // D149: a close Dialog did not make — a <form method="dialog"> submit, code
  // calling close(), or a close request it could not intercept — is reported
  // through onClose("form" | "external"), and then `open` wins: if it is still
  // true, the open effect reopens the element. Psi's own closes are counted
  // (`ownCloses`, bumped before each close() Psi makes on an open element) and
  // their `close` events swallowed: the event is a queued task that can arrive
  // after a passive cleanup (unmount) or after a reopen.
  // D152: the listeners are attached once per element and never removed. The
  // `close` event after each of Psi's own close() calls must find them, or
  // `ownCloses` leaks: an <Activity mode="hidden"> runs this effect's cleanup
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
      if (ownCloses.current > 0) {
        ownCloses.current -= 1; // Psi's own close
        return;
      }
      if (!el.isConnected || !openRef.current) return;
      onCloseRef.current(reason);
      setResync((n) => n + 1);
    };

    el.addEventListener("submit", onSubmit);
    el.addEventListener("close", onNativeClose);
  }, []);

  // D149: an Escape pressed while focus is nowhere (on <body>) never reaches
  // the dialog's onKeyDown, and the browser would make its own close request.
  // A document listener catches that one case, for the topmost Psi modal that
  // is still open (D152: closed ones are skipped, see modalStack.ts).
  useEffect(() => {
    const el = innerRef.current;
    if (!el || !open || !el.open) return;
    const doc = el.ownerDocument;

    const onDocKeyDown = (e: KeyboardEvent) => {
      if (e.target !== doc.body && e.target !== doc.documentElement) return;
      if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
      if (topmostOpenModal() !== el) return;
      if (hasOpenLightDismissPopover(el)) return; // D152
      e.preventDefault();
      if (escapeClosesRef.current) onCloseRef.current("esc");
    };

    doc.addEventListener("keydown", onDocKeyDown);
    return () => doc.removeEventListener("keydown", onDocKeyDown);
  }, [open, resync]);

  useFocusRescue(innerRef, open, initialFocusRef);

  // D152: one counted lock for every Dialog, so nested dialogs removed in one
  // commit restore the page in any order. A layout effect, so a Suspense
  // re-suspend, which runs layout cleanups only, releases it too.
  useLayoutEffect(() => {
    if (!open) return;
    return lockScroll(innerRef.current?.ownerDocument ?? document);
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
    onCancel?.(e);
    // D158: a file input inside sends a bubbling `cancel` when its picker is
    // cancelled. That is not a request to close the dialog.
    if (e.target !== e.currentTarget) return;
    const declined = e.defaultPrevented;
    e.preventDefault(); // stay controlled — only onClose may flip `open`
    if (!declined && (closeOnEscape ?? dismissible)) onClose("esc");
  };

  const handleClick = (e: MouseEvent<HTMLDialogElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (dismissible && e.target === innerRef.current) onClose("backdrop");
  };

  // D149: cancelling the Escape keydown stops the browser from making a close
  // request at all, so neither `cancel` nor its forced close can follow. A key
  // something inside already handled (an open Menu prevents it) is left alone.
  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDialogElement>) => {
    onKeyDown?.(e);
    // An Escape that ends an IME composition belongs to the input method.
    if (e.key !== "Escape" || e.defaultPrevented || e.nativeEvent.isComposing) return;
    // D152: an open native popover inside takes this Escape; the browser closes it.
    if (innerRef.current && hasOpenLightDismissPopover(innerRef.current)) return;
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
      <div className={styles.panel}>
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
                <Button variant="ghost" size={32} onClick={() => onClose("close-button")}>
                  {closeLabel}
                </Button>
              ) : (
                <IconButton
                  variant="ghost"
                  size={32}
                  aria-label="Close dialog"
                  onClick={() => onClose("close-button")}
                >
                  <IconClose aria-hidden="true" />
                </IconButton>
              ))}
          </div>
        )}
        {children}
        {footer != null && <div className={styles.footer}>{footer}</div>}
      </div>
    </dialog>
  );
}
