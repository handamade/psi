import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  MouseEventHandler,
  Ref,
  ReactNode,
} from "react";
import { blockPress, isAriaDisabled, pressOnEnter } from "../internal/blockedPress.js";
import styles from "./icon-button.module.css";

type Variant = "accent" | "neutral" | "ghost" | "danger";
type Size = 24 | 32 | 40 | 48;

export interface IconButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** The icon element — an Icon* component. */
  children?: ReactNode;
  /** Accessible name for the icon-only control. Required: an IconButton has
   * no text to name it, so omitting this ships an unnameable button (D60).
   * If you also pass `aria-labelledby`, that wins per the accname algorithm. */
  "aria-label": string;
  /** Visual variant. @default "neutral" */
  variant?: Variant;
  /** Square size in px (24 | 32 | 40 | 48). Without it, 32, or 24 under data-psi-density="compact" (D174). @default 32 */
  size?: Size;
  /** Render as an anchor with this href (D33). disabled → aria-disabled,
   * no href attribute, pointer-events: none. */
  href?: string;
  /** The disabled state that keeps focus (D179), for a button that turns
   * itself off while the user is on it, or that must stay reachable to say why
   * it is off. It looks like `disabled`, a little less faded while it shows
   * the focus ring, and a press does nothing: no `onClick`, no submit, by
   * pointer, Enter or Space. With `href` it stays in the tab order and leads
   * nowhere. Say the reason in text that `aria-describedby` names; to answer
   * the press itself, use `onClickCapture`. Changed in 0.46.0:
   * `aria-disabled="true"` had no look of its own, and `onClick`, a submit and
   * an `href` still worked; move a handler that must run to
   * `onClickCapture`. */
  "aria-disabled"?: boolean | "true" | "false";
  /** Anchor target; only used with href. */
  target?: string;
  /** Anchor rel; only used with href. */
  rel?: string;
  /** Forwarded ref to the underlying element. */
  ref?: Ref<HTMLButtonElement | HTMLAnchorElement>;
}

const variantClass: Record<Variant, string> = {
  accent: styles.accent,
  neutral: styles.neutral,
  ghost: styles.ghost,
  danger: styles.danger,
};

const sizeClass: Record<Size, string> = {
  24: styles.size24,
  32: styles.size32,
  40: styles.size40,
  48: styles.size48,
};

/** Square icon-only button; same variant/size/href contract as Button.
 * Give it an accessible name (`aria-label`). */
export function IconButton({
  variant = "neutral",
  size,
  href,
  target,
  rel,
  disabled,
  "aria-disabled": ariaDisabled,
  className,
  onClick,
  ref,
  ...rest
}: IconButtonProps) {
  const blocked = isAriaDisabled(ariaDisabled);
  const cls = [
    styles.iconButton,
    variantClass[variant],
    size === undefined ? styles.sizeDefault : sizeClass[size],
    blocked || (href !== undefined && disabled) ? styles.disabled : undefined,
    href !== undefined && disabled ? styles.inert : undefined,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (href !== undefined) {
    const anchorRest = rest as unknown as AnchorHTMLAttributes<HTMLAnchorElement>;
    return (
      <a
        ref={ref as Ref<HTMLAnchorElement>}
        className={cls}
        // Blocked, it has no href either: a middle click or the context menu
        // would open one whatever `click` does. The role and the tab stop
        // give back what an anchor without an href loses (D179).
        href={disabled || blocked ? undefined : href}
        role={blocked && !disabled ? "link" : undefined}
        tabIndex={blocked && !disabled ? 0 : undefined}
        target={target}
        rel={rel}
        aria-disabled={disabled || ariaDisabled}
        // CSS `pointer-events: none` (see .iconButton.inert) suppresses
        // pointer-triggered activation in real browsers; this guard also
        // blocks keyboard/synthetic dispatch of the click handler itself.
        onClick={
          disabled
            ? undefined
            : blocked
              ? blockPress
              : (onClick as unknown as MouseEventHandler<HTMLAnchorElement>)
        }
        {...anchorRest}
        onKeyDown={blocked && !disabled ? pressOnEnter(anchorRest.onKeyDown) : anchorRest.onKeyDown}
      />
    );
  }

  return (
    <button
      ref={ref as Ref<HTMLButtonElement>}
      className={cls}
      disabled={disabled}
      aria-disabled={ariaDisabled}
      onClick={blocked ? blockPress : onClick}
      {...rest}
    />
  );
}
