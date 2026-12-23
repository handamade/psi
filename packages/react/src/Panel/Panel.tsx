import type { HTMLAttributes, Ref, ReactNode } from "react";
import styles from "./panel.module.css";

export interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  /** Panel contents. */
  children?: ReactNode;
  /** Inner padding in px. @default 24 */
  padding?: 16 | 24;
  /** Forwarded ref to the root element. */
  ref?: Ref<HTMLDivElement>;
}

/** Elevated surface panel (D51): secondary background, faint hairline,
 * radius-12 — the shared --psi-surface-* recipe Dialog's panel also binds.
 * Not a Card: no media slot, no hover lift, opaque by design. To hold a surface
 * close to its edge, such as a Card at 8px, match the corners (D189): outer
 * radius = inner radius + padding, so `--psi-panel-radius: var(--psi-radius-16)`
 * around a Card's 8. */
export function Panel({ padding = 24, className, children, ref, ...rest }: PanelProps) {
  const cls = [styles.panel, padding === 16 ? styles.padding16 : undefined, className]
    .filter(Boolean)
    .join(" ");
  return (
    <div ref={ref} className={cls} {...rest}>
      {children}
    </div>
  );
}
