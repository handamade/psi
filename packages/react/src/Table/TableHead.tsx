import { Children, Fragment, cloneElement, isValidElement, useCallback, useContext, useLayoutEffect, useRef } from "react";
import type { HTMLAttributes, ReactElement, ReactNode, Ref } from "react";
import styles from "./table.module.css";
import { TableContainerContext, TableContext } from "./TableContext.js";
import { TableSelectAllCell } from "./TableSelectionCell.js";

export interface TableHeadProps extends Omit<HTMLAttributes<HTMLTableSectionElement>, "children"> {
  /** The header `TableRow`, or several for a grouped header. In a selectable
   * table write each one here or in a fragment, not inside a component of your
   * own that renders more than one: the select-all cell spans the rows it can
   * count (D181). */
  children: ReactNode;
  className?: string;
  /** Forwarded ref to the `<thead>`. */
  ref?: Ref<HTMLTableSectionElement>;
}

type HeaderNode = ReactElement<{ children?: ReactNode }>;

/** Header rows among `children`, fragments opened. */
function countRows(children: ReactNode): number {
  let count = 0;
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    count += child.type === Fragment ? countRows((child as HeaderNode).props.children) : 1;
  });
  return count;
}

/** `children` with the select-all cell first in the first header row. */
function withSelectAll(children: ReactNode, headerRows: number): ReactNode {
  let injected = false;
  const visit = (nodes: ReactNode): ReactNode =>
    Children.map(nodes, (child) => {
      if (injected || !isValidElement(child)) return child;
      const node = child as HeaderNode;
      if (node.type === Fragment) return cloneElement(node, undefined, visit(node.props.children));
      injected = true;
      return cloneElement(
        node,
        undefined,
        <>
          <TableSelectAllCell rowSpan={headerRows > 1 ? headerRows : undefined} />
          {node.props.children}
        </>,
      );
    });
  return visit(children);
}

/** `<thead>`. When the table is selectable, prepends the select-all cell to
 * the FIRST header row so the header's column count matches the body's — the
 * checkbox column is Table's, not the consumer's schema. Clones the row
 * rather than rebuilding it, so the consumer's own props on that `TableRow`
 * survive. With several header rows the cell spans them all. Changed in
 * 0.46.0: it sat in the first row alone; remove an empty cell you added to a
 * later row to make up for it (D181).
 *
 * A sticky header inside a TableContainer reports its block size to the
 * container, which keeps that much of its top clear when focus scrolls a row
 * into view (D128). */
export function TableHead({ children, className, ref, ...rest }: TableHeadProps) {
  const { selectable, stickyHeader } = useContext(TableContext);
  const container = useContext(TableContainerContext);
  const node = useRef<HTMLTableSectionElement | null>(null);

  const setRef = useCallback(
    (el: HTMLTableSectionElement | null) => {
      node.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) (ref as { current: HTMLTableSectionElement | null }).current = el;
    },
    [ref],
  );

  // Measured, not taken from the size ramp: a label may wrap (D128). (A
  // header also measured 43px against a 40px row token until D172 made the
  // cells border-box.) Without ResizeObserver
  // (jsdom, an old engine) it is measured once.
  const report = stickyHeader ? container?.setHeadSize : undefined;
  useLayoutEffect(() => {
    const el = node.current;
    if (!report || !el) return;
    const measure = () => report(el.getBoundingClientRect().height);
    measure();
    if (typeof ResizeObserver === "undefined") return () => report(undefined);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
      report(undefined);
    };
  }, [report]);

  // The select-all cell spans every header row, or the later ones would be one
  // column short (D181).
  const rows = selectable ? withSelectAll(children, countRows(children)) : children;

  return (
    <thead {...rest} ref={setRef} className={[styles.head, className].filter(Boolean).join(" ")}>
      {rows}
    </thead>
  );
}
