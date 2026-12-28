import { useContext, useLayoutEffect, useRef } from "react";
import type { ReactNode, Ref } from "react";
import { CloseButton } from "../internal/closeButton/CloseButton.js";
import { useStatusPrefix, statusIcons } from "./status.js";
import type { StatusVariant } from "./status.js";
import { useWords } from "../PsiProvider/words.js";
import { rendersNothing } from "../internal/rendersNothing.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { LeaveContext } from "./useToastStack.js";
import styles from "./toast.module.css";

/** Toast's variants are the shared status axis (see status.ts). */
export type ToastVariant = StatusVariant;

/** Which of ToastRegion's two live wrappers speaks a child (D83). */
export type ToastPoliteness = "polite" | "assertive";

export interface ToastProps {
  /** Status variant. @default "neutral" */
  variant?: ToastVariant;
  /** The message. */
  children: ReactNode;
  /** Trailing affordance — a ghost Button (Undo, Retry, View). */
  action?: ReactNode;
  /** When provided, renders the dismiss button and calls this. Toast does not
   * remove itself; the owner disposes. */
  onDismiss?: () => void;
  /** Which live wrapper ToastRegion routes this toast into (D83). Unset, the
   * variant decides: neutral and success are polite, warning and danger
   * assertive. Set it when the kind of event, not its tone, decides — the
   * outcome of the user's own action may interrupt even when it succeeded. */
  politeness?: ToastPoliteness;
  /** The visually hidden status word (D83). A string replaces the default
   * ("Success:", "Warning:", "Error:") — pass the translated word; `null`
   * drops it. Unset keeps the default, and `neutral` has none. */
  statusLabel?: string | null;
  /** The dismiss button's accessible name (D117) — pass the translated string.
   * The button stays an icon; only its name changes. Only meaningful with
   * `onDismiss`. @default "Dismiss notification" */
  dismissLabel?: string;
  className?: string;
  /** Forwarded ref to the underlying `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

const variantIconClass: Record<ToastVariant, string> = {
  neutral: styles.iconNeutral,
  success: styles.iconSuccess,
  warning: styles.iconWarning,
  danger: styles.iconDanger,
};

/** A single transient notification card (D64). Controlled and presentational:
 * it holds no state, runs no timer, and never removes itself — `onDismiss`
 * reports and the owner disposes, exactly as Dialog (D50) and Menu (D53) do.
 *
 * Toast does not carry its own `role`/`aria-live`. Politeness belongs to the
 * two persistent wrappers inside ToastRegion, because a live region must
 * pre-exist the content it announces; a role on the toast itself would
 * reintroduce the mount-with-content problem one level down.
 * `politeness` (D83) only tells the region which wrapper to use.
 *
 * Composed by hand with ToastRegion for full control, or driven by
 * ToastProvider's queue.
 *
 * Changed in 0.47.0: under `data-psi-density="compact"` its padding is 8 by 12px,
 * not 12 by 16, and its dismiss button 24px. A region follows the density where
 * the `ToastProvider` or `ToastRegion` stands, so set the density on `<html>` for
 * a whole app (D196). */
export function Toast({
  variant = "neutral",
  children,
  action,
  onDismiss,
  statusLabel,
  dismissLabel,
  className,
  ref,
}: ToastProps) {
  const Icon = statusIcons[variant];
  // `politeness` is deliberately not read here: ToastRegion reads it off the
  // element to pick a wrapper, the same way it reads `variant`.
  const words = useWords("Toast");
  const prefix = useStatusPrefix(variant, statusLabel);
  const cls = [styles.toast, className].filter(Boolean).join(" ");

  const innerRef = useRef<HTMLDivElement | null>(null);
  const setRef = useMergedRef(innerRef, ref);
  const leave = useContext(LeaveContext);
  // D232: React runs this before it takes the element out.
  useLayoutEffect(() => {
    const el = innerRef.current;
    if (el && leave) return () => leave(el);
  }, [leave]);

  return (
    <div ref={setRef} className={cls} data-variant={variant} data-psi-toast>
      <span className={[styles.icon, variantIconClass[variant]].join(" ")}>
        <Icon size={20} aria-hidden="true" />
      </span>
      <div className={styles.body} data-psi-toast-body="">
        {prefix && <span className="psi-sr-only">{prefix}</span>}
        {children}
      </div>
      {!rendersNothing(action) && <div className={styles.action} data-psi-toast-action="">{action}</div>}
      {onDismiss && (
        <CloseButton
          label={dismissLabel ?? words.dismissLabel ?? "Dismiss notification"}
          className={styles.dismiss}
          onClick={onDismiss}
          // D136: where ToastRegion sends focus when a neighbouring toast that
          // held it goes away.
          data-psi-toast-dismiss=""
        />
      )}
    </div>
  );
}
