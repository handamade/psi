import type { Ref } from "react";
import styles from "./menu.module.css";

export interface MenuSeparatorProps {
  /** Forwarded ref to the separator element (D208). */
  ref?: Ref<HTMLDivElement>;
}

/** Hairline rule between Menu item groups. It takes nothing else by design (D53). */
export function MenuSeparator({ ref }: MenuSeparatorProps) {
  return <div ref={ref} role="separator" data-psi-menu-separator className={styles.separator} />;
}
