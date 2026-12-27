import { cloneElement, useContext, useEffect, useRef } from "react";
import type { MouseEvent, ReactNode, Ref } from "react";
import { joinClass, linkChild, linkLabel, opensElsewhere, useNestedLinkWarning } from "../internal/link/linkChild.js";
import { useKeptFocus } from "../internal/link/useKeptFocus.js";
import { useLinkHref } from "../internal/useLinkHref.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { MenuContext } from "./Menu.js";
import styles from "./menu.module.css";

export interface MenuItemProps {
  /** Item label. For an item that is a link of your router's, that link, as the
   * only child: `<MenuItem><Link to="/cards">Cards</Link></MenuItem>` (D204). */
  children: ReactNode;
  /** Fires on activation; Menu then reports the dismissal via onClose("item-select") (D50).
   * Leave it out on a link, unless something has to happen besides: there it
   * runs before the link is followed, and not on a press that opens the link in
   * another tab. */
  onSelect?: () => void;
  /** Make the item a real link to this address (D204), which can be opened in a
   * new browser tab or copied. */
  href?: string;
  /** Anchor target; only used with href. */
  target?: string;
  /** Anchor rel; only used with href. */
  rel?: string;
  /** danger is for destructive actions only (house rule). @default "neutral" */
  variant?: "neutral" | "danger";
  /** Stays reachable by the keyboard, and does nothing when chosen. A link then
   * has no address. @default false */
  disabled?: boolean;
  /** Forwarded ref to the item's `<button>`, or to its `<a>` when it is a link
   * (D208). */
  ref?: Ref<HTMLButtonElement | HTMLAnchorElement>;
}

/** One action in a Menu, or one link (D204). An action is a real <button>, so
 * activation, Enter and Space come from the platform; the roving tabindex is
 * applied by Menu's keyboard hook, which finds items via [data-psi-menu-item]
 * (D53).
 *
 * An item that only goes to a page is a link: with `href`, or with your router's
 * link as the only child, as in a `NavItem`. A press with Ctrl, Cmd or Shift, or
 * with the middle button, opens it elsewhere and leaves the menu open.
 *
 * Changed in 0.47.0: a `danger` item's text is `--psi-fg-danger-on-tint`, not
 * `--psi-fg-danger`, so that it passes AA on a hovered item in every theme. If
 * your CSS sets `--psi-fg-danger` directly, set `--psi-fg-danger-on-tint`
 * too. */
export function MenuItem({
  children,
  onSelect,
  href,
  target,
  rel,
  variant = "neutral",
  disabled = false,
  ref,
}: MenuItemProps) {
  const { close } = useContext(MenuContext);
  const itemRef = useRef<HTMLButtonElement | HTMLAnchorElement>(null);
  // Without onSelect a single element can only be the link.
  const link = href === undefined ? linkChild(children, onSelect === undefined) : null;
  // A disabled router's link is another element than the live one. Menu gives lost
  // focus to the item now at its place, which can be another one (D227).
  const setLinkRef = useKeptFocus(ref, link?.props.ref as Ref<HTMLButtonElement | HTMLAnchorElement> | undefined);
  const setRef = useMergedRef(itemRef, ref);
  // A press can disable its own item, and the browser follows the link after.
  const liveHref = useLinkHref(href, disabled);
  const idle = onSelect === undefined && href === undefined && link === null;

  useNestedLinkWarning(itemRef, "MenuItem");
  useEffect(() => {
    if (!idle || process.env.NODE_ENV === "production") return;
    console.warn("Psi MenuItem: this item does nothing. Pass onSelect, href, or your router's link as the only child.");
  }, [idle]);

  const choose = () => {
    onSelect?.();
    close("item-select");
  };
  const shared = {
    role: "menuitem",
    "data-psi-menu-item": true,
    "data-variant": variant,
    "aria-disabled": disabled || undefined,
    tabIndex: -1,
  } as const;
  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    if (disabled) event.preventDefault();
    else if (!opensElsewhere(event)) choose();
  };

  if (link && !disabled) {
    return cloneElement(link, {
      ...shared,
      ref: setLinkRef,
      className: joinClass(link.props.className, styles.item),
      onClick: (event: MouseEvent<HTMLAnchorElement>) => {
        link.props.onClick?.(event);
        follow(event);
      },
    });
  }
  if (href !== undefined || link) {
    return (
      <a ref={setLinkRef} {...shared} href={link ? undefined : liveHref} target={target} rel={rel} className={styles.item} onClick={follow}>
        {link ? linkLabel(link) : children}
      </a>
    );
  }
  return (
    <button
      ref={setRef}
      type="button"
      {...shared}
      className={styles.item}
      onClick={() => {
        if (!disabled) choose();
      }}
    >
      {children}
    </button>
  );
}
