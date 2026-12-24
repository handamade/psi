import { useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { STILL } from "./modalStack.js";
import styles from "./dialog.module.css";

/** What Dialog reads of its body (D201). */
export interface ShownBody {
  /** The box that scrolls. */
  box: HTMLElement | null;
  /** The dialog's and the content's height, as last shown. */
  size: string | null;
  /** The same two heights now; null while there is no body. */
  read: (() => string) | null;
}

interface DialogBodyProps {
  shown: RefObject<ShownBody>;
  labelledBy: string | undefined;
  label: string | undefined;
  children: ReactNode;
}

/** D201: the part of a Dialog that scrolls, between its header and its footer.
 * Its own component, so that a scroll renders this and not the whole dialog.
 *
 * As in LongList, only a box that scrolls is a tab stop with a role and a name,
 * and an edge with content beyond it gets a line. */
export function DialogBody({ shown, labelledBy, label, children }: DialogBodyProps) {
  const [scrolls, setScrolls] = useState(false);
  const [above, setAbove] = useState(false);
  const [below, setBelow] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const measure = () => {
    const box = boxRef.current;
    if (!box) return;
    // In a low window the box does not scroll, and wide content sticks out of it.
    const overflows =
      box.scrollHeight > box.clientHeight ||
      (box.scrollWidth > box.clientWidth && getComputedStyle(box).overflowX !== "visible");
    // A focused box stays a tab stop until focus leaves it: without tabIndex the
    // browser would drop focus to <body>.
    setScrolls((was) => overflows || (was && box.ownerDocument.activeElement === box));
    // 1px: scrollTop has fractions.
    setAbove(box.scrollTop >= 1);
    setBelow(box.scrollHeight - box.clientHeight - box.scrollTop >= 1);
  };

  useLayoutEffect(() => {
    const box = boxRef.current!;
    const content = contentRef.current!;
    const dialog = box.closest("dialog")!;
    const read = () => `${dialog.offsetHeight}/${content.offsetHeight}`;
    const record = shown.current;
    record.box = box;
    record.read = read;
    measure();
    const forget = () => {
      record.box = null;
      record.read = null;
      if (!dialog.open && record.size !== null) dialog.setAttribute(STILL, "");
    };
    if (typeof ResizeObserver === "undefined") return forget;
    const observer = new ResizeObserver(() => {
      if (dialog.open) record.size = read();
      // An app that clears the content in an effect, once it sees `open` false,
      // does so while the dialog fades. It would shrink on the way out.
      else if (dialog.offsetHeight > 0 && record.size !== null && read() !== record.size) dialog.setAttribute(STILL, "");
      measure();
    });
    observer.observe(dialog);
    observer.observe(box);
    observer.observe(content);
    return () => {
      observer.disconnect();
      forget();
    };
  }, [shown]);

  return (
    <div className={styles.frame} data-above={above ? "" : undefined} data-below={below ? "" : undefined}>
      <div
        ref={boxRef}
        className={styles.body}
        onScroll={measure}
        onBlur={measure}
        {...(scrolls
          ? {
              role: "group",
              tabIndex: 0,
              "aria-labelledby": labelledBy,
              "aria-label": labelledBy ? undefined : label,
            }
          : undefined)}
      >
        <div ref={contentRef} className={styles.content}>
          {children}
        </div>
      </div>
    </div>
  );
}
