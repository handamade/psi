import { useContext, useLayoutEffect, useRef } from "react";
import type { CSSProperties, ReactNode, Ref, RefObject, TdHTMLAttributes } from "react";
import styles from "./table.module.css";
import { TableRowContext } from "./TableContext.js";
import { flashCell, forgetCell } from "./flash.js";
import { useStruckWord } from "../PsiProvider/words.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { drawsOwnStrike, NO_LINE } from "../internal/ownStrike.js";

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
   * the row (D85). Styled as a cell, at medium weight. Changed in 0.47.0: it
   * is in the table's own font, so it follows a `font-family` or a
   * `--psi-table-{size}-font` you set, and no longer the family of
   * `--psi-table-{size}-header-font`, which is the column headers' (D195). */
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
  /** The value is no longer current: strikes the cell with `.psi-struck`, a `Tag`,
   * a `StatusTag` or a `Count` in it too, and starts it with a visually hidden
   * word, because a line is not announced. Buttons in it stay as they are. Between
   * tags and counts with nothing but spaces there is no line (D227). Put it
   * on the cells it is true of, not on a `Tag` inside one as well. The cell carries
   * `data-struck`, the hook for tests (D212). @default false */
  struck?: boolean;
  /** The hidden word a struck cell starts with. A string replaces it (a
   * translation, or a closer word such as "Withdrawn:"); null drops it, when
   * the cell already says so. @default "No longer current:" */
  struckLabel?: string | null;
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
  useLayoutEffect(() => {
    const from = shown.current;
    shown.current = value;
    if (from === null || value === null) return;
    // The ref, not its element: a child's effect runs before its parent's ref
    // is attached, and an inline ref callback of the app's detaches it on every
    // render.
    if (value > from) flashCell(cell, "up");
    else if (value < from) flashCell(cell, "down");
  }, [value, cell]);
  useLayoutEffect(() => () => forgetCell(cell), [cell]);
  return null;
}

/** Hands a row header's id to its row (D128). A component of its own, as CellFlash
 * is: in a table of thousands of cells most have nothing to report (D212). */
function RowHeaderName({ id, register }: { id: string | undefined; register: (id: string | undefined) => void }) {
  useLayoutEffect(() => {
    register(id);
    return () => register(undefined);
  }, [register, id]);
  return null;
}

function StruckWord({ label }: { label: string | null | undefined }) {
  const word = useStruckWord(label);
  return word != null && <span className="psi-sr-only">{word}</span>;
}

/** `<td>`, or `<th scope="row">` with `rowHeader`. `numeric` means
 * right-aligned *and* tabular — a column that aligns but whose digits jitter
 * between rows defeats the purpose. Remaining attributes land on the cell
 * (D85). The element carries `data-psi-table-cell`, a stable hook for a test or
 * a style of your own (D181). Changed in 0.47.0: text that wraps keeps a small
 * space from the row's lines, so such a row is up to 6px taller; a `style` or a
 * class with your own `padding-block` still wins. */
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
  struck = false,
  struckLabel,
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

  const node = useRef<HTMLTableCellElement | null>(null);
  const setRef = useMergedRef(node, ref);
  // NaN, a share of nothing, draws no bar.
  const share = bar == null || Number.isNaN(bar) ? undefined : Math.min(1, Math.max(0, bar));
  // D212: a table renders this thousands of times, so a plain cell builds no list,
  // and fills a ref only for a flash or for the app.
  const plain = !rowHeader && !tone && !wrap && !struck && share === undefined && !className;
  const unlined = struck && drawsOwnStrike(children);
  const attributes = {
    ...rest,
    ref: ref != null || flash !== undefined ? setRef : undefined,
    colSpan,
    className: plain ? styles.cell : [
      styles.cell,
      rowHeader && styles.rowHeader,
      tone && styles[`tone-${tone}`],
      wrap && styles.wrapAnywhere,
      struck && styles.struck,
      struck && "psi-struck",
      share !== undefined && styles.bar,
      share !== undefined && barFrom === "end" && styles.barFromEnd,
      share !== undefined && barTone && styles[`barTone-${barTone}`],
      className,
    ].filter(Boolean).join(" "),
    style: share === undefined && !unlined ? style : ({
      ...(share !== undefined && { "--_psi-table-bar": share }),
      ...(unlined && NO_LINE),
      ...style,
    } as CSSProperties),
    "data-numeric": numeric || undefined,
    // Only when set: a cell without the prop keeps an attribute of the app's
    // own by that name, as it did before D194.
    ...(tone && { "data-tone": tone }),
    ...(wrap && { "data-wrap": wrap }),
    ...(struck && { "data-struck": "" }),
    ...(share !== undefined && { "data-bar": barFrom, ...(barTone && { "data-bar-tone": barTone }) }),
    "data-psi-table-cell": "",
  };
  const word = struck && <StruckWord label={struckLabel} />;
  const watch = flash !== undefined && <CellFlash value={flash} cell={node} />;
  const name = rowHeader && row && <RowHeaderName id={headerId} register={row.registerHeader} />;
  // Text alone is the cell's only child, which React writes without a node of its
  // own for it (D212). Anything else keeps its place in the list, so that striking
  // or flashing a cell does not make its content again.
  const alone = !word && !watch && !name && (typeof children === "string" || typeof children === "number");
  const content = alone ? children : <>{word}{children}{watch}{name}</>;
  return rowHeader ? (
    <th {...attributes} id={headerId} scope="row">
      {content}
    </th>
  ) : (
    <td {...attributes} id={id}>
      {content}
    </td>
  );
}
