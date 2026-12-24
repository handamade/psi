import { useContext, useLayoutEffect } from "react";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import styles from "./table.module.css";
import { TableContainerContext, TableViewContext } from "./TableContext.js";

export interface TableCaptionProps extends Omit<HTMLAttributes<HTMLTableCaptionElement>, "children"> {
  /** The name line — what the table lists. Also the table's accessible name. */
  children: ReactNode;
  /** A `<Count>` after the name (D204): how many rows there are. Its text joins
   * the table's accessible name ("Cards 238"). */
  count?: ReactNode;
  /** An optional second line: the range shown, say — "Rows 51–100 of more
   * than 100,000". */
  detail?: ReactNode;
  /** Keeps the caption in view while a `TableContainer` scrolls sideways
   * (D200): it stays at the start of the visible part and wraps to its width. Up
   * and down it scrolls away with the rows. @default false */
  sticky?: boolean;
  className?: string;
  /** Forwarded ref to the `<caption>`, so focus can be moved to it. */
  ref?: Ref<HTMLTableCaptionElement>;
}

/** `<caption>` — the table's name, above it, and an optional detail line
 * (D85). It names the table for assistive tech, which an `aria-label` on the
 * `Table` would also do, but a caption is visible.
 *
 * A token-paged list has no page numbers to land on, so after a page change
 * the consumer moves focus here: give it `tabIndex={-1}`, put the range in
 * `detail`, and call `focus()` on the ref. The ring is the shared one (D82),
 * drawn inside the caption's box. Remaining attributes land on the element.
 *
 * Inside a TableContainer it also names the scrolling region (D126). */
export function TableCaption({ children, count, detail, sticky = false, className, id, ref, ...rest }: TableCaptionProps) {
  const container = useContext(TableContainerContext);
  // An empty id names nothing: treat it as absent (D128), as the container
  // treats an empty aria-label.
  const finalId = id || container?.offeredId || undefined;

  useLayoutEffect(() => {
    if (!container) return;
    container.register(finalId);
    return () => container.register(undefined);
  }, [container, finalId]);

  const watchView = useContext(TableViewContext);
  useLayoutEffect(() => (sticky ? watchView?.() : undefined), [sticky, watchView]);

  const lines = (
    <>
      {children}
      {count != null && count !== false && (
        <>
          {" "}
          {count}
        </>
      )}
      {detail != null && <span className={styles.captionDetail}>{detail}</span>}
    </>
  );
  return (
    <caption
      {...rest}
      id={finalId}
      ref={ref}
      className={[styles.caption, className].filter(Boolean).join(" ")}
    >
      {/* The caption is as wide as the table, so what stays is inside it. */}
      {sticky ? <div className={styles.captionSticky}>{lines}</div> : lines}
    </caption>
  );
}
