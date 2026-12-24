import type { HTMLAttributes, ReactNode, Ref } from "react";
import { useStatusPrefix, statusIcons } from "../Toast/status.js";
import type { StatusVariant } from "../Toast/status.js";
import { CloseButton } from "../internal/closeButton/CloseButton.js";
import { useMessageFocus } from "../internal/focus/useMessageFocus.js";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";
import { MessageContent } from "../internal/message/MessageContent.js";
import message from "../internal/message/message.module.css";
import { useWords } from "../PsiProvider/words.js";
import styles from "./banner.module.css";

/** Banner's variants are the shared status axis (see Toast/status.ts). */
export type BannerVariant = StatusVariant;

/** Why Banner hands focus back (D176). */
export type BannerFocusReturnReason = "banner-removed" | "control-removed";

export interface BannerProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Status variant. @default "neutral" */
  variant?: BannerVariant;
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
   * the end of the first line, and under the message when the banner is narrower
   * than 480px (D176). Changed in 0.46.0: it stayed beside the message at every
   * width. */
  action?: ReactNode;
  /** When provided, renders the dismiss button and calls this. Banner does not
   * remove itself; the owner disposes. */
  onDismiss?: () => void;
  /** The visually hidden status word (D83). A string replaces the default
   * ("Success:", "Warning:", "Error:") — pass the translated word; `null`
   * drops it. Unset keeps the default, and `neutral` has none. */
  statusLabel?: string | null;
  /** The dismiss button's accessible name (D177) — pass the translated string.
   * Only meaningful with `onDismiss`. @default "Dismiss" */
  dismissLabel?: string;
  /** Called when focus inside the banner is about to be lost and Psi hands it back
   * (D147, D176): the banner was removed (`"banner-removed"`), or only the control
   * that held focus was (`"control-removed"`). `event.target` is the element
   * focused before the banner, or null when that is gone or disabled. Focus your
   * own element to take over, or call `preventDefault()` to leave focus where
   * it is. See the Focus guide. Changed in 0.46.0: focus goes back by itself;
   * it used to fall to the page. */
  onFocusReturn?: (event: FocusReturnEvent<BannerFocusReturnReason>) => void;
  className?: string;
  /** Forwarded ref to the underlying `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

const variantIconClass: Record<BannerVariant, string> = {
  neutral: styles.iconNeutral,
  success: styles.iconSuccess,
  warning: styles.iconWarning,
  danger: styles.iconDanger,
};

/** A full-width, page-level status message (D86). It is not a live region:
 * it renders no `role` and no `aria-live`, so mounting one announces nothing,
 * and announcing stays the application's — route the same event through a
 * `ToastRegion` or an `Announcement` if it must be spoken.
 *
 * Controlled and presentational: it holds no state and never removes itself;
 * `onDismiss` reports and the owner disposes. A tinted strip with no radius
 * and, except in forced colours, no border, it is meant to span the page edge to edge, above the
 * content. For the same message inside content, use `InlineAlert`.
 *
 * Changed in 0.47.0: under `data-psi-density="compact"` its padding is 8 by 12px,
 * not 12 by 16, and its dismiss button 24px. The text stays 14px (D196). */
export function Banner({
  variant = "neutral",
  title,
  children,
  action,
  onDismiss,
  statusLabel,
  dismissLabel,
  onFocusReturn,
  className,
  ref,
  ...rest
}: BannerProps) {
  const Icon = statusIcons[variant];
  const words = useWords("Banner");
  const prefix = useStatusPrefix(variant, statusLabel);
  const setRef = useMessageFocus({ ref: ref as Ref<HTMLElement> | undefined, removed: "banner-removed", onFocusReturn });
  const cls = [message.message, styles.banner, className].filter(Boolean).join(" ");

  return (
    <div {...rest} ref={setRef} className={cls} data-variant={variant} data-psi-banner>
      <span className={[message.icon, variantIconClass[variant]].join(" ")}>
        <Icon size={20} aria-hidden="true" />
      </span>
      <MessageContent prefix={prefix} title={title} action={action}>
        {children}
      </MessageContent>
      {onDismiss && <CloseButton label={dismissLabel ?? words.dismissLabel ?? "Dismiss"} onClick={onDismiss} className={message.dismiss} />}
    </div>
  );
}
