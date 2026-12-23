import { useContext, useLayoutEffect, useRef } from "react";
import type { CSSProperties, ReactNode, Ref, RefObject, TdHTMLAttributes } from "react";
import styles from "./table.module.css";
import { TableRowContext } from "./TableContext.js";
import { flashCell, forgetCell } from "./flash.js";
import { useMergedRef } from "../internal/useMergedRef.js";

/** A market's meanings (D194). Up and down follow `data-psi-direction`; buy
 * and sell do not. */
export type TableCellTone = "up" | "down" | "buy" | "sell";

export interface TableCellProps extends Omit<TdHTMLAttributes<HTMLTableCellElement>, "children"> {
  /** Right-aligns and renders tabular figures (D62). */
  numeric?: boolean;
  /** Columns the cell spans — an empty-state row spanning the table (D85). */
  colSpan?: number;
  /** Renders `<th scope="row">` instead of `<td>`: the cell that names its
   * row, an identifier say, so a screen reader reads it with every cell in
   * the row (D85). Styled as a cell, at medium weight. */
  rowHeader?: boolean;
  /** Colours the cell's text: `"up"` and `"down"` for a change, `"buy"` and
   * `"sell"` for a side (D194). It adds nothing to the text, so write the sign,
   * an arrow or the word too: some readers cannot tell the colours apart. */
  tone?: TableCellTone;
  /** The number the cell shows. When it rises or falls the cell flashes: a tint
   * for the direction holds for half a second, then fades (D194). The first
   * number does not flash, nor does one that comes from or goes to `null`, and a
   * cell out of view does not. Give rows a stable `key`, or a sort flashes them.
   * Under reduced motion the tint goes without fading. Nothing is announced. */
  flash?: number | null;
  /** A share from 0 to 1, drawn as a bar behind the text (D194). It is
   * decoration: assistive technology reads the cell's text only, so write the
   * number too. `null` draws none. */
  bar?: number | null;
  /** The bar's colour, with `tone`'s meanings. Neutral grey without it. */
  barTone?: TableCellTone;
  /** The side the bar grows from; it mirrors right to left. @default "start" */
  barFrom?: "start" | "end";
  /** `"anywhere"` lets a long string with no spaces, an account number or a hash
   * say, break inside the cell instead of widening its column (D194). A
   * `numeric` cell stays on one line, and `<Table layout="fixed">` breaks one
   * without it. */
  wrap?: "anywhere";
  /** Cell content. */
  children?: ReactNode;
  className?: string;
  /** Forwarded ref to the cell element. */
  ref?: Ref<HTMLTableCellElement>;
}

/** Watches a cell's number and flashes the cell when it changes (D194). A
 * component of its own, so a cell without `flash` runs no effect for it. */
function CellFlash({ value, cell }: { value: number | null; cell: RefObject<HTMLTableCellElement | null> }) {
  const shown = useRef(value);
  // Kept when it flashes: a child mounts before its parent's ref is set, and
  // unmounts after it is cleared.
  const flashed = useRef<HTMLTableCellElement | null>(null);
  useLayoutEffect(() => {
    const from = shown.current;
    shown.current = value;
    const el = cell.current;
    if (from === null || value === null || !el) return;
    if (value > from) flashCell(el, "up");
    else if (value < from) flashCell(el, "down");
    else return;
    flashed.current = el;
  }, [value, cell]);
  useLayoutEffect(
    () => () => {
      if (flashed.current) forgetCell(flashed.current);
    },
    [],
  );
  return null;
}

/** `<td>`, or `<th scope="row">` with `rowHeader`. `numeric` means
 * right-aligned *and* tabular — a column that aligns but whose digits jitter
 * between rows defeats the purpose. Remaining attributes land on the cell
 * (D85). The element carries `data-psi-table-cell`, a stable hook for a test or
 * a style of your own (D181). */
export function TableCell({
  numeric,
  colSpan,
  rowHeader,
  tone,
  flash,
  bar,
  barTone,
  barFrom = "start",
  wrap,
  children,
  className,
  style,
  id,
  ref,
  ...rest
}: TableCellProps) {
  // A row header in a selectable table registers its id with its row, so the
  // row's checkbox is labelled by it (D128). An empty id names nothing.
  const row = useContext(TableRowContext);
  const headerId = rowHeader ? id || row?.offeredHeaderId || undefined : id;
  const register = rowHeader ? row?.registerHeader : undefined;
  useLayoutEffect(() => {
    if (!register) return;
    register(headerId);
    return () => register(undefined);
  }, [register, headerId]);

  const node = useRef<HTMLTableCellElement | null>(null);
  const setRef = useMergedRef(node, ref);
  // NaN, a share of nothing, draws no bar.
  const share = bar == null || Number.isNaN(bar) ? undefined : Math.min(1, Math.max(0, bar));
  const attributes = {
    ...rest,
    ref: setRef,
    colSpan,
    className: [styles.cell, rowHeader && styles.rowHeader, className].filter(Boolean).join(" "),
    style: share === undefined ? style : ({ "--_psi-table-bar": share, ...style } as CSSProperties),
    "data-numeric": numeric || undefined,
    "data-tone": tone,
    "data-wrap": wrap,
    "data-bar": share === undefined ? undefined : barFrom,
    "data-bar-tone": share === undefined ? undefined : barTone,
    "data-psi-table-cell": "",
  };
  const watch = flash !== undefined && <CellFlash value={flash} cell={node} />;
  return rowHeader ? (
    <th {...attributes} id={headerId} scope="row">
      {children}
      {watch}
    </th>
  ) : (
    <td {...attributes} id={id}>
      {children}
      {watch}
    </td>
  );
}
