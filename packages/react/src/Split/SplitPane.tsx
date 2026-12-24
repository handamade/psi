import { useContext, useEffect, useRef } from "react";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import styles from "./split.module.css";
import { SplitPaneContext } from "./SplitContext.js";
import { cleanMin } from "./splitSize.js";
import { useMergedRef } from "../internal/useMergedRef.js";

export interface SplitPaneProps extends HTMLAttributes<HTMLElement> {
  /** Names the pane, which makes it a region landmark (D171). In `AppShell`
   * every pane that holds no `Split` is an F6 stop, named or not. A pane that
   * holds a `Split` is a frame and no F6 stop: leave it unnamed. */
  label?: string;
  /** The smallest share of the split, in whole percent from 0 to 50, this pane
   * can be dragged to. @default 10 */
  minSize?: number;
  /** Enter on the handle, or a drag below half of `minSize`, collapses this
   * pane; the handle stays to bring it back. @default false */
  collapsible?: boolean;
  /** The pane's content, or a nested `Split`. */
  children?: ReactNode;
  className?: string;
  /** Forwarded ref to the `<section>`. */
  ref?: Ref<HTMLElement>;
}

/** One of a `Split`'s two panes (D171): a `<section>` that scrolls on its own,
 * named by `label`, `aria-label` or `aria-labelledby`, with `tabIndex={-1}` so
 * that F6 can focus it. Collapsed, it is `hidden`. */
export function SplitPane({ label, minSize, collapsible = false, children, className, ref, id, ...rest }: SplitPaneProps) {
  const slot = useContext(SplitPaneContext);
  const own = useRef<HTMLElement | null>(null);
  const inSplit = slot != null;
  const ariaLabel = label ?? rest["aria-label"];
  const named = ariaLabel != null || rest["aria-labelledby"] != null;

  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    if (!inSplit) console.warn("Psi SplitPane: a SplitPane goes directly inside a Split.");
    if (minSize != null && cleanMin(minSize) !== minSize) {
      console.warn(`Psi SplitPane: minSize is a percent from 0 to 50; got ${minSize}. Psi uses ${cleanMin(minSize)}, a whole number in that range.`);
    }
    if (!named && !own.current?.querySelector("[data-psi-split]")) {
      console.warn("Psi SplitPane: name a pane with label, aria-label or aria-labelledby, unless it holds a Split.");
    }
  }, [inSplit, minSize, named]);

  const setRef = useMergedRef(own, ref);

  return (
    <section
      {...rest}
      ref={setRef}
      id={id ?? slot?.id}
      tabIndex={-1}
      aria-label={ariaLabel}
      hidden={(collapsible && slot?.collapsed) || rest.hidden || undefined}
      data-psi-split-pane=""
      className={[styles.pane, className].filter(Boolean).join(" ")}
    >
      {children}
    </section>
  );
}
