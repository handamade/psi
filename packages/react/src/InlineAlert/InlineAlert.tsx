import type { HTMLAttributes, ReactNode, Ref } from "react";
import { useStatusPrefix, statusIcons } from "../Toast/status.js";
import type { StatusVariant } from "../Toast/status.js";
import { useMessageFocus } from "../internal/focus/useMessageFocus.js";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";
import { MessageContent } from "../internal/message/MessageContent.js";
import message from "../internal/message/message.module.css";
import styles from "./inline-alert.module.css";

/** InlineAlert's variants are the shared status axis (see Toast/status.ts). */
export type InlineAlertVariant = StatusVariant;

/** Why InlineAlert hands focus back (D176). */
export type InlineAlertFocusReturnReason = "alert-removed" | "control-removed";

export interface InlineAlertProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Status variant. @default "neutral" */
  variant?: InlineAlertVariant;
  /** A short heading, rendered before the body in the medium weight and the
   * heading font (D195). */
  title?: ReactNode;
  /** The message: bare text, or blocks such as `<p>`, a list or a
   * `LongList`. Blocks that are direct children are 8px apart and their own
   * block margins are replaced; a `<p>` right after the title is tight to it
   * (D95, D176). Changed in 0.46.0: lists, `<div>`s and other blocks are spaced
   * too, not only consecutive paragraphs. To space them yourself, wrap them in
   * one `<div>`. A component that renders bare text, such as a translation,
   * needs a `<p>` around it when blocks follow. */
  children: ReactNode;
  /** Trailing affordance — a ghost Button (Review, Retry, Learn more). It sits at
   * the end of the first line, and under the message when the alert is narrower
   * than 480px (D176). Changed in 0.46.0: it stayed beside the message at every
   * width. */
  action?: ReactNode;
  /** The visually hidden status word (D83). A string replaces the default
   * ("Success:", "Warning:", "Error:") — pass the translated word; `null`
   * drops it. Unset keeps the default, and `neutral` has none. */
  statusLabel?: string | null;
  /** Called when focus inside the alert is about to be lost and Psi hands it back
   * (D147, D176): the alert was removed (`"alert-removed"`), or only the control
   * that held focus was (`"control-removed"`). `event.target` is the element
   * focused before the alert, or null when that is gone or disabled. Focus your
   * own element to take over, or call `preventDefault()` to leave focus where
   * it is. See the Focus guide. Changed in 0.46.0: focus goes back by itself;
   * it used to fall to the page. */
  onFocusReturn?: (event: FocusReturnEvent<InlineAlertFocusReturnReason>) => void;
  className?: string;
  /** Forwarded ref to the underlying `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

const variantIconClass: Record<InlineAlertVariant, string> = {
  neutral: styles.iconNeutral,
  success: styles.iconSuccess,
  warning: styles.iconWarning,
  danger: styles.iconDanger,
};

/** Not `role="alert"`, despite its name. It is not a live region: it renders
 * no `role` and no `aria-live`, so mounting one announces nothing, and
 * announcing stays the application's — route the same event through a
 * `ToastRegion` or an `Announcement` if it must be spoken.
 *
 * A status message that sits inside content (D86): above a form, in a panel.
 * A tinted surface with a 1px border in the variant's colour and a radius; it
 * fills the width of its container rather than setting its own. Presentational
 * and stateless, with no dismiss button. For a page-wide strip, use `Banner`.
 *
 * Changed in 0.47.0: under `data-psi-density="compact"` its padding is 8 by 12px,
 * not 12 by 16. The text stays 14px (D196). */
export function InlineAlert({
  variant = "neutral",
  title,
  children,
  action,
  statusLabel,
  onFocusReturn,
  className,
  ref,
  ...rest
}: InlineAlertProps) {
  const Icon = statusIcons[variant];
  const prefix = useStatusPrefix(variant, statusLabel);
  const setRef = useMessageFocus({ ref: ref as Ref<HTMLElement> | undefined, removed: "alert-removed", onFocusReturn });
  const cls = [message.message, styles.inlineAlert, className].filter(Boolean).join(" ");

  return (
    <div {...rest} ref={setRef} className={cls} data-variant={variant} data-psi-inline-alert>
      <span className={[message.icon, variantIconClass[variant]].join(" ")}>
        <Icon size={20} aria-hidden="true" />
      </span>
      <MessageContent prefix={prefix} title={title} action={action}>
        {children}
      </MessageContent>
    </div>
  );
}
