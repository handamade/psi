import type { HTMLAttributes, ReactNode, Ref } from "react";
import styles from "./table.module.css";
import { TableContainerContext } from "./TableContext.js";

export interface TableBodyProps extends Omit<HTMLAttributes<HTMLTableSectionElement>, "children"> {
  /** The body TableRows. */
  children: ReactNode;
  className?: string;
  /** Forwarded ref to the `<tbody>`. */
  ref?: Ref<HTMLTableSectionElement>;
}

/** `<tbody>` wrapper. Remaining attributes land on it (D85) — `aria-busy`
 * while a page of rows loads, say. */
export function TableBody({ children, className, ref, ...rest }: TableBodyProps) {
  return (
    <tbody {...rest} ref={ref} className={[styles.body, className].filter(Boolean).join(" ")}>
      {/* A table nested in a cell is not the container's: its caption neither
          takes the container's id nor names it (D194). */}
      <TableContainerContext.Provider value={undefined}>{children}</TableContainerContext.Provider>
    </tbody>
  );
}
