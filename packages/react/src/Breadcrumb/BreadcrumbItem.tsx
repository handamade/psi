import { cloneElement, createContext, useContext, useRef } from "react";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import { IconChevronRight } from "../icons/IconChevronRight.js";
import { linkChild, useNestedLinkWarning } from "../internal/link/linkChild.js";
import { MenuItem } from "../Menu/MenuItem.js";
import styles from "./breadcrumb.module.css";

/** Where a level is drawn: in the path, or in the menu of those that did not
 * fit, where the same element renders a menu item. */
export const LevelContext = createContext<{ in: "path" | "menu"; index: number; hidden: boolean }>({
  in: "path",
  index: 0,
  hidden: false,
});

export interface BreadcrumbItemProps extends Omit<HTMLAttributes<HTMLLIElement>, "children"> {
  /** The level's name, or one link of your router's with the name in it and its
   * `href` or `to` on it. */
  children: ReactNode;
  /** Make the level a link to this address, with `children` as its text. */
  href?: string;
  /** The page the reader is on: `aria-current="page"`, on the link or, without
   * one, on the text. The last level as a rule. */
  current?: boolean;
  className?: string;
  /** Forwarded ref to the `<li>`. */
  ref?: Ref<HTMLLIElement>;
}

/** One level of a `Breadcrumb` (D204): a link with `href`, or with your router's
 * link as the only child; otherwise text, for the current page or a level that
 * has no page of its own. In a path without room for it, the level is an item of
 * the "…" menu instead. */
export function BreadcrumbItem({ children, href, current = false, className, ref, ...rest }: BreadcrumbItemProps) {
  const level = useContext(LevelContext);
  const link = href === undefined ? linkChild(children) : null;
  const textRef = useRef<HTMLSpanElement | null>(null);
  useNestedLinkWarning(textRef, "BreadcrumbItem");

  if (level.in === "menu") {
    if (href !== undefined) return <MenuItem href={href}>{children}</MenuItem>;
    // The path holds the same link: its ref and its id stay there.
    if (link) return <MenuItem>{cloneElement(link, { ref: null, id: undefined })}</MenuItem>;
    return <MenuItem disabled onSelect={() => {}}>{children}</MenuItem>;
  }

  const mark = current ? ("page" as const) : undefined;
  return (
    <li
      {...rest}
      ref={ref}
      hidden={level.hidden}
      data-psi-breadcrumb-level={level.index}
      className={[styles.item, className].filter(Boolean).join(" ")}
    >
      <IconChevronRight size={16} className={styles.separator} aria-hidden="true" />
      {href !== undefined ? (
        <a href={href} aria-current={mark}>
          {children}
        </a>
      ) : link ? (
        mark ? cloneElement(link, { "aria-current": mark }) : link
      ) : (
        <span ref={textRef} className={styles.text} aria-current={mark}>
          {children}
        </span>
      )}
    </li>
  );
}
