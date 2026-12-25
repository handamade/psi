import { cloneElement, Fragment, isValidElement, useContext, useRef } from "react";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, MouseEventHandler, ReactElement, ReactNode, Ref } from "react";
import { blockPress, isAriaDisabled } from "../internal/blockedPress.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { CardContext } from "./CardContext.js";
import styles from "./card.module.css";

export interface CardActionProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** The card's title, a few words: it is the name of the link or button. Or
   * one link element, your router's, with the title as its text; it keeps its
   * own props, and of these takes `className` and `ref` alone. */
  children?: ReactNode;
  /** Where the card leads: renders `<a href>`. Router apps leave it out and
   * pass their own link as the only child. */
  href?: string;
  /** Anchor target; only used with `href`. */
  target?: string;
  /** Anchor rel; only used with `href`. */
  rel?: string;
  /** Off, and out of the tab order. Only for a button: leave a link that leads
   * nowhere out of the card. @default false */
  disabled?: boolean;
  /** Off but still focusable, as on `Button` (D179). Only for a button. */
  "aria-disabled"?: boolean | "true" | "false";
  /** Forwarded ref to the link or button. With your router's link as the child it
   * goes to that link, which must pass a `ref` on, as routers' links do; the
   * link's own `ref` still works. Changed in 0.49.0: with a child link it was
   * ignored (D212). */
  ref?: Ref<HTMLButtonElement | HTMLAnchorElement>;
}

type RouterLink = ReactElement<{
  className?: string | ((state: never) => string | undefined);
  ref?: Ref<HTMLButtonElement | HTMLAnchorElement>;
  "aria-current"?: AnchorHTMLAttributes<HTMLAnchorElement>["aria-current"];
}>;
const join = (...names: (string | undefined | false)[]) => names.filter(Boolean).join(" ");

/** Makes the whole `Card` around it one link or button (D206). Put it around the
 * card's title, inside the heading: it stretches over the card, while its name
 * stays the title and other buttons, links and fields in the card still work.
 * With `href` it is a link, with `onClick` a button, and a router app passes its
 * own link as the only child, as with `Link`. One to a card. In a card with
 * `selected`, a button says so with `aria-pressed` and a link with
 * `aria-current`. A `Table`, a `ScrollRegion`, a `Calendar`, a `TabList` or a
 * `TabPanel` in the card is not part of the press. In your own CSS, an element between the action and the card
 * must not be positioned (`position: relative`), or the press stops at its edge;
 * and a box around another control must have no `opacity`, `transform`,
 * `isolation` or `z-index`, or the press covers the control. Outside a `Card`,
 * use `Button` or `Link`. */
export function CardAction({
  children,
  href,
  target,
  rel,
  disabled,
  "aria-disabled": ariaDisabled,
  onClick,
  className,
  ref,
  ...rest
}: CardActionProps) {
  const { selected } = useContext(CardContext);
  const current = selected ? ("true" as const) : undefined;
  // A link of the app's own: a component, or an <a>. Any other tag is a title.
  const link =
    isValidElement(children) && children.type !== Fragment && (typeof children.type !== "string" || children.type === "a")
      ? (children as RouterLink)
      : null;
  const node = useRef<HTMLButtonElement | HTMLAnchorElement | null>(null);
  const linkRef = useMergedRef(node, ref, link?.props.ref);

  if (href !== undefined) {
    return (
      <a
        ref={ref as Ref<HTMLAnchorElement>}
        href={href}
        target={target}
        rel={rel}
        aria-current={current}
        onClick={onClick as unknown as MouseEventHandler<HTMLAnchorElement>}
        {...(rest as unknown as AnchorHTMLAttributes<HTMLAnchorElement>)}
        className={join(styles.action, className)}
      >
        {children}
      </a>
    );
  }

  const blocked = isAriaDisabled(ariaDisabled);
  if (link && onClick === undefined && !disabled && !blocked) {
    const own = link.props.className;
    return cloneElement(link, {
      // Only when asked for: a link of the app's own may not take one.
      ...(ref ? { ref: linkRef } : {}),
      // A router's className may be a function of its state (NavLink).
      className:
        typeof own === "function"
          ? (state: never) => join(styles.action, own(state), className)
          : join(styles.action, own, className),
      ...(current && link.props["aria-current"] === undefined ? { "aria-current": current } : {}),
    });
  }

  return (
    <button
      ref={ref as Ref<HTMLButtonElement>}
      type="button"
      aria-pressed={selected}
      {...rest}
      disabled={disabled}
      aria-disabled={ariaDisabled}
      onClick={blocked ? blockPress : onClick}
      className={join(styles.action, blocked && styles.actionOff, className)}
    >
      {children}
    </button>
  );
}
