import { useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { STILL } from "./modalStack.js";
import styles from "./dialog.module.css";

/** What Dialog shares with its body (D201). */
export interface ShownBody {
  /** The dialog's and the content's height, as last shown. */
  size: string | null;
  /** The same two heights now; null while there is no body. */
  read: (() => string) | null;
  /** Decide again whether the body scrolls, and where its lines are. */
  measure: (() => void) | null;
}

interface DialogBodyProps {
  shown: RefObject<ShownBody>;
  labelledBy: string | undefined;
  label: string | undefined;
  children: ReactNode;
}

/** D201: the part of a Dialog that scrolls, between its header and its footer.
 * Its own component, so that a change of its state renders this and not the
 * whole dialog.
 *
 * It scrolls only while its content does not fit. A box that always could would
 * cut the shadow and the popup of what is in a short dialog. So the marks the
 * stylesheet reads are set here by hand, in time for the browser's own focusing
 * and for the first paint; React holds only the role, the name and the tab stop. */
export function DialogBody({ shown, labelledBy, label, children }: DialogBodyProps) {
  const [scrolls, setScrolls] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const frame = frameRef.current!;
    const box = boxRef.current!;
    const content = contentRef.current!;
    const panel = frame.parentElement!;
    const dialog = box.closest("dialog")!;
    const record = shown.current;
    const read = () => `${dialog.offsetHeight}/${content.offsetHeight}`;
    let last = { box: 0, panel: 0 };

    // In a low window the panel scrolls instead (dialog.module.css), and back.
    // The browser starts the new scroller at the top: put the reader where they
    // were, with the focused control in view.
    const carryOver = (toBox: boolean) => {
      const above = frame.offsetTop - panel.offsetTop;
      if (toBox) box.scrollTop = last.panel - above;
      else if (last.box > 0) panel.scrollTop = last.box + above;
      const active = dialog.ownerDocument.activeElement;
      if (active && active !== box && content.contains(active)) active.scrollIntoView?.({ block: "nearest" });
    };

    const measure = () => {
      if (dialog.offsetHeight === 0) return; // not shown, or a DOM without layout
      // The content in the flow, not scrollHeight: a popup that sticks out of a
      // dialog that fits is no reason to scroll. offsetTop is the padding.
      const room = box.clientHeight - 2 * content.offsetTop;
      const overflows = content.offsetHeight - room > 1; // rounding
      const did = box.hasAttribute("data-scrolls");
      box.toggleAttribute("data-scrolls", overflows);
      if (did !== overflows && dialog.open) carryOver(overflows);
      last = { box: box.scrollTop, panel: panel.scrollTop };
      frame.toggleAttribute("data-empty", content.offsetHeight === 0);
      frame.toggleAttribute("data-above", overflows && box.scrollTop >= 1);
      frame.toggleAttribute("data-below", overflows && box.scrollHeight - box.clientHeight - box.scrollTop >= 1);
      // A focused box stays a tab stop until focus leaves it: without tabIndex
      // the browser would drop focus to <body>.
      setScrolls((was) => overflows || (was && box.ownerDocument.activeElement === box));
      if (dialog.open) record.size = read();
    };

    record.read = read;
    record.measure = measure;
    measure();
    const forget = () => {
      record.read = null;
      record.measure = null;
      if (!dialog.open && record.size !== null) dialog.setAttribute(STILL, "");
    };
    if (typeof ResizeObserver === "undefined") return forget;
    const observer = new ResizeObserver(() => {
      // An app that clears the content in an effect, once it sees `open` false,
      // does so while the dialog fades. It would shrink on the way out.
      if (!dialog.open && dialog.offsetHeight > 0 && record.size !== null && read() !== record.size) {
        dialog.setAttribute(STILL, "");
      }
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

  const measure = () => shown.current.measure?.();

  return (
    <div ref={frameRef} className={styles.frame}>
      <div
        ref={boxRef}
        className={styles.body}
        data-psi-dialog-body=""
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
