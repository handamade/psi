import type { HTMLAttributes, ReactNode, Ref } from "react";
import styles from "./page-heading.module.css";

export interface PageHeadingProps extends HTMLAttributes<HTMLHeadingElement> {
  /** The page's title. */
  children?: ReactNode;
  /** Buttons or a menu for the page, such as "New invoice" (D182). They share
   * a row with the `h1`, at its end, and go under it when the two do not fit.
   * Several sit 8px apart in a fragment. Without it, only the `h1` is
   * rendered. Actions may appear later, as in `actions={canEdit && …}`: the row
   * is there from the start, so the `h1` keeps its focus. */
  actions?: ReactNode;
  /** Forwarded ref to the `h1`. */
  ref?: Ref<HTMLHeadingElement>;
}

/** The page's one heading (D118): an `h1` at 24/32 medium in the brand's
 * display face, margin 0. Use one per screen, as the first thing in the page;
 * inside an AppShell, the page's first child, after any `banner`. Margin 0
 * keeps the page one block padding below the header and below a banner
 * alike (D113). Actions for the page go in `actions`, never inside the
 * heading; `className`, `ref` and every other prop stay on the `h1` (D182).
 * A sentence about the page is a `Text tone="secondary"` right after the
 * heading, the two in a `Stack gap={4}`, never inside the heading or `actions`:
 * the title alone is the page's name (D216).
 * Sub-headings are `Text as="h2"` or `"h3"`. */
export function PageHeading(props: PageHeadingProps) {
  const { className, children, actions, ref, ...rest } = props;
  const cls = [styles.pageHeading, className].filter(Boolean).join(" ");
  const heading = (
    <h1 ref={ref} className={cls} {...rest}>
      {children}
    </h1>
  );
  // Passed, not truthy: a row that came and went would rebuild the h1.
  if (!("actions" in props)) return heading;
  return (
    <div className={styles.row}>
      {heading}
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}
