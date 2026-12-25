import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeaderCell, TableRow } from "@handamade/psi-react";
import type { PartialLabels, TypedTable } from "../types";
import type { Ref } from "react";
import { cellAt, column, headerLabel, isNumeric, partialSuffix } from "./columns";
import { cx } from "./cx";
import { formatCell, type Formats } from "./format";
import styles from "./chart.module.css";

export interface TableViewProps {
  data: TypedTable;
  label: string;
  keys: string[];
  labels?: Record<string, string>;
  formats: Formats;
  partialLabels: PartialLabels;
  className?: string;
  ref?: Ref<HTMLTableElement>;
}

/** ChartTable without its settings and warnings, which a chart has read already. */
export function TableView({ data, label, keys, labels = {}, formats, partialLabels, className, ref }: TableViewProps) {
  const cols = keys.map((k) => column(data, k));
  return (
    <Table ref={ref} className={cx(styles.table, className)}>
      <TableCaption>{label}</TableCaption>
      <TableHead>
        <TableRow>
          {cols.map((c) => (
            <TableHeaderCell key={c.key} numeric={isNumeric(c)}>
              {headerLabel(c, labels)}
            </TableHeaderCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {data.rows.map((row, r) => (
          <TableRow key={r}>
            {cols.map((c, i) => (
              <TableCell key={c.key} rowHeader={i === 0} numeric={isNumeric(c)}>
                {formatCell(cellAt(row, c.key), c, formats)}
                {i === 0 ? partialSuffix(data, r, partialLabels) : ""}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
