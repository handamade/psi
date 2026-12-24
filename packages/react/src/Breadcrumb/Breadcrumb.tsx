import { Children, Fragment, isValidElement, useRef, useState } from "react";
import type { HTMLAttributes, ReactElement, ReactNode, Ref } from "react";
import { IconButton } from "../IconButton/IconButton.js";
import { IconChevronRight } from "../icons/IconChevronRight.js";
import { IconMoreHorizontal } from "../icons/IconMoreHorizontal.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { Menu } from "../Menu/Menu.js";
import { useWords } from "../PsiProvider/words.js";
import { LevelContext } from "./BreadcrumbItem.js";
import { isCut } from "./fitPath.js";
import { useFittedPath } from "./useFittedPath.js";
import styles from "./breadcrumb.module.css";

export interface BreadcrumbProps extends Omit<HTMLAttributes<HTMLElement>, "aria-label" | "children"> {
  /** Accessible name of the navigation landmark. @default "Breadcrumb" */
  "aria-label"?: string;
  /** A `BreadcrumbItem` per level, from the top one to the current page. */
  children: ReactNode;
  /** The name of the "…" button, from how many levels it holds. @default "Show 3 more levels" */
  moreLabel?: (hidden: number) => string;
  className?: string;
  /** Forwarded ref to the `<nav>`. */
  ref?: Ref<HTMLElement>;
}

/** The levels, whatever fragments they come in. */
function levelsOf(children: ReactNode, prefix = ""): { key: string; element: ReactElement }[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return [];
    const key = `${prefix}${child.key}`;
    return child.type === Fragment ? levelsOf(child.props.children, `${key}/`) : [{ key, element: child }];
  });
}

const moreLevels = (hidden: number) => `Show ${hidden} more ${hidden === 1 ? "level" : "levels"}`;

/** The path to the current page (D204): a `<nav>` around a list of
 * `BreadcrumbItem`s, for a page that sits under others. It says where the page
 * is, not what the reader did before.
 *
 * It takes one row. Where that has no room for the whole path, the levels after
 * the first go behind a "…" button in their place, which opens a menu of the
 * same links; the first level goes last. The current page always shows, cut with
 * an ellipsis when it is longer than the row, so keep its full name in the page's
 * heading. All levels stay in the markup, and before the script runs the path
 * wraps.
 *
 * It measures the room it is given, so it can sit in a header or beside a button.
 * There, let it shrink: a flex row of your own needs nothing, a grid column
 * `minmax(0, 1fr)`. */
export function Breadcrumb({ "aria-label": ariaLabel, children, moreLabel, className, ref, ...rest }: BreadcrumbProps) {
  const words = useWords("Breadcrumb");
  const navRef = useRef<HTMLElement | null>(null);
  const setRef = useMergedRef(navRef, ref);
  const listRef = useRef<HTMLOListElement | null>(null);
  const moreRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);

  const levels = levelsOf(children);
  const count = levels.length;
  const { measured, cut } = useFittedPath({ navRef, listRef, moreRef, count });
  if (cut === 0 && open) setOpen(false);

  const hidden = levels.filter((_, index) => isCut(index, cut, count));
  const path = levels.map(({ key, element }, index) => (
    <LevelContext.Provider key={key} value={{ in: "path", index, hidden: isCut(index, cut, count) }}>
      {element}
    </LevelContext.Provider>
  ));
  // Always second, also when the first level is behind it: the list's order.
  // From the first measurement on, so that its own width can be measured.
  const more = measured && (
    <li key="psi-more" hidden={cut === 0} className={`${styles.item} ${styles.more}`}>
      <IconChevronRight size={16} className={styles.separator} aria-hidden="true" />
      <Menu
        open={open}
        onClose={() => setOpen(false)}
        trigger={
          <IconButton
            ref={moreRef as Ref<HTMLButtonElement | HTMLAnchorElement>}
            variant="ghost"
            size={24}
            aria-label={(moreLabel ?? words.moreLabel ?? moreLevels)(hidden.length)}
            onClick={() => setOpen((was) => !was)}
          >
            <IconMoreHorizontal size={16} />
          </IconButton>
        }
      >
        {hidden.map(({ key, element }, index) => (
          <LevelContext.Provider key={key} value={{ in: "menu", index, hidden: false }}>
            {element}
          </LevelContext.Provider>
        ))}
      </Menu>
    </li>
  );

  return (
    <nav
      {...rest}
      ref={setRef}
      aria-label={ariaLabel ?? words["aria-label"] ?? "Breadcrumb"}
      className={[styles.breadcrumb, className].filter(Boolean).join(" ")}
    >
      <ol ref={listRef} className={styles.list} data-measured={measured || undefined}>
        {path[0]}
        {more}
        {path.slice(1)}
      </ol>
    </nav>
  );
}
