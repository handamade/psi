import { useContext, useLayoutEffect, useRef } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from "react";
import { IconChevronRight } from "../icons/IconChevronRight.js";
import { useFormat } from "../PsiProvider/useFormat.js";
import { useWords } from "../PsiProvider/words.js";
import styles from "./table.module.css";
import { TableListedRowContext, TablePinsContext, TableRowsContext } from "./TableContext.js";

export interface TableGroupRowProps extends Omit<HTMLAttributes<HTMLTableRowElement>, "children"> {
  /** The group's name, such as "EUR/USD". */
  label: ReactNode;
  /** How many members the group has, open or closed. It is shown after the name in
   * the app's number format. */
  count?: number;
  /** Whether the members are shown. Controlled: leave the rows of a closed group out
   * yourself. */
  open: boolean;
  /** Called with the next state. The row never changes `open` itself. */
  onOpenChange: (open: boolean) => void;
  /** How many of your columns the name takes, for a first column narrower than a
   * group's name. The checkbox and the open button are not counted: their columns are
   * the name's too. In a table with pinned columns keep it to those: a name wider than
   * them does not stay in place. @default 1 */
  colSpan?: number;
  /** What a screen reader hears for `count`. Translate it here.
   * @default (count) => `${count} rows` */
  countLabel?: (count: number, text: string) => string;
  /** How deep the group is, from 1, for groups in groups. In a table with `rows` it is
   * read off the list. @default 1 */
  level?: number;
  /** The row's `data-row-id`. In a table with `rows` it is set for you. */
  rowId?: string;
  /** The other columns: a `TableCell` for each, with a subtotal in it or empty. */
  children?: ReactNode;
  className?: string;
  /** Forwarded ref to the `<tr>`. */
  ref?: Ref<HTMLTableRowElement>;
}

/** A row that opens and closes the rows after it (D221): the group's name and the
 * number of its members in a button with `aria-expanded`, and subtotals in the columns
 * they belong to. You add the numbers up, and you leave out the rows of a closed group.
 * Give the members `level={2}`, which indents them; in a table with `rows` that is done
 * for you.
 *
 * It is never selected, and "select all" leaves it out. In a `<Table grid>` with
 * groups the table is a `treegrid` and a screen reader hears each row's level. Enter or
 * Space on the name opens and closes the group, and so does Enter on a subtotal. Left
 * on the first cell of a row goes to the name of its group. */
export function TableGroupRow({
  label,
  count,
  open,
  onOpenChange,
  colSpan = 1,
  countLabel: countLabelProp,
  level: ownLevel,
  rowId,
  children,
  className,
  style,
  ref,
  ...rest
}: TableGroupRowProps) {
  const words = useWords("Table");
  const { format } = useFormat();
  const { selectable, expandable, grid, tree, joinGroups } = useContext(TableRowsContext);
  const listed = useContext(TableListedRowContext);
  const pins = useContext(TablePinsContext);
  const level = ownLevel ?? listed?.level ?? 1;
  const inList = listed !== undefined;
  useLayoutEffect(() => (grid && !inList ? joinGroups() : undefined), [grid, inList, joinGroups]);
  const warned = useRef(false);
  useLayoutEffect(() => {
    if (process.env.NODE_ENV === "production" || warned.current || !listed || listed.group) return;
    warned.current = true;
    console.warn(`Psi TableGroupRow: the row "${listed.id}" is a group, and \`rows\` does not say so. Write it as \`{ id, group: true }\` there, or "select all" takes it for a row.`);
  }, [listed]);

  const text = count === undefined ? "" : format(count, { kind: "count", notation: "standard" });
  const countLabel = countLabelProp ?? words.countLabel ?? ((n: number, shown: string) => `${shown} ${n === 1 ? "row" : "rows"}`);

  // The name's cell stands for several columns, so the pinned ones after it are at
  // other places in this row than in the others.
  const span = colSpan + Number(selectable) + Number(expandable);
  const held = pins === null ? 0 : Math.max(0, pins.starts.length - span + 1);
  const own: Record<string, string | number> = { "--_psi-table-level": level };
  for (let i = 2; i <= held; i++) own[`--_psi-table-pin-${i}`] = `${pins!.starts[span + i - 2]}px`;

  return (
    <tr
      {...(tree && { "aria-level": level, "aria-expanded": open })}
      {...rest}
      {...(listed && { "aria-rowindex": listed.place, "aria-posinset": listed.position, "aria-setsize": listed.setSize })}
      ref={ref}
      className={[styles.row, styles.groupRow, level > 1 && styles.deep, className].filter(Boolean).join(" ")}
      style={{ ...own, ...style } as CSSProperties}
      data-row-id={rowId ?? listed?.id}
      data-psi-table-group-row=""
      data-psi-table-pinned={held > 0 ? held : undefined}
    >
      <th scope="row" colSpan={span > 1 ? span : undefined} className={`${styles.cell} ${styles.rowHeader} ${styles.groupName}`}>
        <button type="button" className={styles.groupButton} aria-expanded={open} data-psi-table-group="" onClick={() => onOpenChange(!open)}>
          <IconChevronRight size={16} aria-hidden="true" />
          <span className={styles.groupLabel}>{label}</span>
          {count !== undefined && (
            <>
              {" "}
              <span aria-hidden="true" className={styles.groupCount}>
                {text}
              </span>
              <span className="psi-sr-only">{countLabel(count, text)}</span>
            </>
          )}
        </button>
      </th>
      {children}
    </tr>
  );
}
