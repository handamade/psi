import { useContext } from "react";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import styles from "./table.module.css";
import { TableContainerContext, TableListContext } from "./TableContext.js";
import { TableListBody } from "./TableListBody.js";

export interface TableBodyProps extends Omit<HTMLAttributes<HTMLTableSectionElement>, "children"> {
  /** The body TableRows. In a `Table` with `rows` a function that draws one row by its
   * id: `(id) => <OrderRow id={id} />`. It is called for the rows in view, so read
   * what the row needs in it, by the id. Its `key`, and the `rowId` of its
   * `TableRow`, are set for you.
   *
   * Changed in 0.50.0: the type has the function in it, so a wrapper that puts
   * `TableBodyProps["children"]` anywhere but in a `TableBody` should type its own as
   * `ReactNode`. */
  children: ReactNode | ((id: string, index: number) => ReactNode);
  className?: string;
  /** Forwarded ref to the `<tbody>`. */
  ref?: Ref<HTMLTableSectionElement>;
}

/** `<tbody>` wrapper. Remaining attributes land on it (D85) — `aria-busy`
 * while a page of rows loads, say. */
export function TableBody({ children, className, ref, ...rest }: TableBodyProps) {
  const list = useContext(TableListContext);
  if (typeof children === "function") {
    if (list) return <TableListBody {...rest} {...list} draw={children} className={className} ref={ref} />;
    if (process.env.NODE_ENV !== "production") console.warn("Psi TableBody: its child is a function, which draws the `rows` of its Table, and the Table has none. Nothing is drawn.");
    return null;
  }
  return (
    <tbody {...rest} ref={ref} className={[styles.body, className].filter(Boolean).join(" ")}>
      {/* A table nested in a cell is not the container's: its caption neither
          takes the container's id nor names it (D194). */}
      <TableContainerContext.Provider value={undefined}>{children}</TableContainerContext.Provider>
    </tbody>
  );
}
