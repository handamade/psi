import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  MouseEventHandler,
  Ref,
  ReactNode,
} from "react";
import { isValidElement } from "react";
import { useBusy } from "../Spinner/useBusy.js";
import { useLinkHref } from "../internal/useLinkHref.js";
import { blockPress, isAriaDisabled, pressOnEnter } from "../internal/blockedPress.js";
import { pressOnPointer, pressOnSpace } from "../internal/press/press.js";
import press from "../internal/press/press.module.css";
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
  /** The button's own action is in flight (D184). A loader shows in place of the icon,
   * at its size, and a press does nothing, as with `aria-disabled`: no
   * `onClick`, no submit, by pointer, Enter or Space, with any `type` and with
   * `href`. The button keeps
   * focus, its name, its size and its colours, and a screen reader finds
   * "In progress" as its description (`words.busy` on `PsiProvider`). It
   * announces nothing: say the outcome yourself. Set it in the handler that
   * starts the action, and do not set `disabled` with it, which drops focus.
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

/** The size of the icon in the button, for the loader that takes its place:
 * its `size`, its `width`, or an icon's default. */
const iconSize = (icon: ReactNode): number => {
  const { size, width } = isValidElement<{ size?: unknown; width?: unknown }>(icon) ? icon.props : {};
  return Number(size ?? width) || 20;
};

/** Square icon-only button; same variant/size/href contract as Button.
 * Give it an accessible name (`aria-label`).
 *
 * Changed in 0.51.0: it gives a little while it is held, 2px a side, and springs back
 * (D229). `--psi-press-give: 0px` on it, around it or in a theme turns that off. */
export function IconButton({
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
  onPointerDown,
  onKeyDown,
  ref,
  ...rest
}: IconButtonProps) {
  const blocked = busy || isAriaDisabled(ariaDisabled);
  const liveHref = useLinkHref(href, blocked);
  const { loader, describedBy } = useBusy(busy, ariaDescribedBy, iconSize(children));
  const cls = [
    press.press,
    styles.iconButton,
    variantClass[variant],
    size === undefined ? styles.sizeDefault : sizeClass[size],
    (blocked && !busy) || (href !== undefined && disabled) ? styles.disabled : undefined,
    busy ? styles.busy : undefined,
    href !== undefined && disabled ? styles.inert : undefined,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (href !== undefined) {
    const anchorRest = { ...rest, onPointerDown, onKeyDown } as unknown as AnchorHTMLAttributes<HTMLAnchorElement>;
    return (
      <a
        ref={ref as Ref<HTMLAnchorElement>}
        className={cls}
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
        onPointerDown={!blocked ? pressOnPointer(anchorRest.onPointerDown) : anchorRest.onPointerDown}
        onKeyDown={liveHref === undefined && !disabled ? pressOnEnter(anchorRest.onKeyDown) : anchorRest.onKeyDown}
      >
        {loader ?? children}
      </a>
    );
  }

  return (
    <button
      ref={ref as Ref<HTMLButtonElement>}
      className={cls}
      disabled={disabled}
      aria-disabled={busy || ariaDisabled}
      aria-describedby={describedBy}
      onClick={blocked ? blockPress : onClick}
      {...rest}
      onPointerDown={!blocked ? pressOnPointer(onPointerDown) : onPointerDown}
      onKeyDown={!blocked ? pressOnSpace(onKeyDown) : onKeyDown}
    >
      {loader ?? children}
    </button>
  );
}
