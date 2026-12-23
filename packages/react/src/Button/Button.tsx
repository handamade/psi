import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  MouseEventHandler,
  Ref,
  ReactNode,
} from "react";
import { useBusy } from "../Spinner/useBusy.js";
import { useLinkHref } from "../internal/useLinkHref.js";
import { blockPress, isAriaDisabled, pressOnEnter } from "../internal/blockedPress.js";
import styles from "./button.module.css";

type Variant =
  | "accent"
  | "accent-subtle"
  | "neutral"
  | "neutral-subtle"
  | "ghost"
  | "danger"
  | "danger-subtle"
  | "outline";

type Size = 24 | 32 | 40 | 48;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Label content. A direct icon child is sized by the button, half its
   * height (12/16/20/24), whatever the icon's own `size` (D97). A label in a
   * direct `<span>` is capped by `--psi-button-label-max-width` (default
   * `none`) and ends in an ellipsis past it (D98). */
  children?: ReactNode;
  /** Visual variant. The background and text colour fade over the feedback
   *  motion preset on every change, not only on hover and press. When they
   *  follow live data, such as a price, set `--psi-motion-feedback-duration: 0s`
   *  on the button or on the element around the live content: each update
   *  otherwise starts a transition. The hover fade goes with it (D179).
   *  @default "neutral" */
  variant?: Variant;
  /** Height in px (24 | 32 | 40 | 48). Without it, 32, or 24 under data-psi-density="compact" (D174). @default 32 */
  size?: Size;
  /** Button type. Declared so the manifest lists it and a pattern can say
   * `submit` (D87). No default is set: the platform's applies — `submit`
   * inside a form, a plain button elsewhere. Enter in a field presses the
   * form's first submit button, so inside a form give every button that does
   * not submit, such as "Try again", `type="button"`. */
  type?: "button" | "submit" | "reset";
  /** Render as an anchor with this href (D33). disabled → aria-disabled,
   * no href attribute, pointer-events: none. */
  href?: string;
  /** The button's own action is in flight (D184). A loader shows in place of its icon,
   * or before the label when it has none, and a press does nothing, as with
   * `aria-disabled`: no `onClick`, no submit, by pointer, Enter or Space, with
   * any `type` and with `href`. The button keeps
   * focus, its name, its width (unless you set `padding-inline`
   * yourself) and its colours, and a screen reader finds
   * "In progress" as its description (`words.busy` on `PsiProvider`). It
   * announces nothing: say the outcome yourself. Set it in the handler that
   * starts the action (a link still opens on that press), and do not set
   * `disabled` with it, which drops focus.
   * @default false */
  busy?: boolean;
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
  "accent-subtle": styles.accentSubtle,
  neutral: styles.neutral,
  "neutral-subtle": styles.neutralSubtle,
  ghost: styles.ghost,
  danger: styles.danger,
  "danger-subtle": styles.dangerSubtle,
  outline: styles.outline,
};

const sizeClass: Record<Size, string> = {
  24: styles.size24,
  32: styles.size32,
  40: styles.size40,
  48: styles.size48,
};

/** Action trigger. With `href` renders an anchor with identical styling (D33);
 * `disabled` then maps to `aria-disabled`. */
export function Button({
  variant = "neutral",
  size,
  href,
  target,
  rel,
  disabled,
  busy = false,
  "aria-disabled": ariaDisabled,
  "aria-describedby": ariaDescribedBy,
  children,
  className,
  onClick,
  ref,
  ...rest
}: ButtonProps) {
  const blocked = busy || isAriaDisabled(ariaDisabled);
  const liveHref = useLinkHref(href, blocked);
  const { loader, describedBy } = useBusy(busy, ariaDescribedBy);
  const cls = [
    styles.button,
    variantClass[variant],
    size === undefined ? styles.sizeDefault : sizeClass[size],
    (blocked && !busy) || (href !== undefined && disabled) ? styles.disabled : undefined,
    busy ? styles.busy : undefined,
    href !== undefined && disabled ? styles.inert : undefined,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  // React refuses children, even empty ones, beside dangerouslySetInnerHTML.
  const content = rest.dangerouslySetInnerHTML ? undefined : (
    <>
      {loader}
      {children}
    </>
  );

  if (href !== undefined) {
    const anchorRest = rest as unknown as AnchorHTMLAttributes<HTMLAnchorElement>;
    return (
      <a
        ref={ref as Ref<HTMLAnchorElement>}
        className={cls}
        data-variant={variant}
        // Blocked, it has no href either: a middle click or the context menu
        // would open one whatever `click` does. The role and the tab stop
        // give back what an anchor without an href loses (D179).
        href={disabled ? undefined : liveHref}
        role={blocked && !disabled ? "link" : undefined}
        tabIndex={blocked && !disabled ? 0 : undefined}
        target={target}
        rel={rel}
        aria-disabled={disabled || busy || ariaDisabled}
        aria-describedby={describedBy}
        // CSS `pointer-events: none` (see .button.inert) suppresses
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
        onKeyDown={liveHref === undefined && !disabled ? pressOnEnter(anchorRest.onKeyDown) : anchorRest.onKeyDown}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      ref={ref as Ref<HTMLButtonElement>}
      className={cls}
      data-variant={variant}
      disabled={disabled}
      aria-disabled={busy || ariaDisabled}
      aria-describedby={describedBy}
      onClick={blocked ? blockPress : onClick}
      {...rest}
    >
      {content}
    </button>
  );
}
