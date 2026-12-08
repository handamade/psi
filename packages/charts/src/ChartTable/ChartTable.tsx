import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeaderCell, TableRow } from "@handamade/psi-react";
import { column, headerLabel, isNumeric, partialSuffix } from "../internal/columns";
import { formatCell } from "../internal/format";
import { DEFAULT_PARTIAL_LABELS, type PartialLabels, type TypedTable } from "../types";

export interface ChartTableProps {
  /** The rows. Every column is formatted from its kind. */
  data: TypedTable;
  /** The table's caption. */
  label: string;
  /** The columns to show, the first naming its row. Unset: every column, in order. @default data.columns.map((c) => c.key) */
  keys?: string[];
  /** A header per column key. Otherwise the key in sentence case. */
  labels?: Record<string, string>;
  /** For every number and date. Unset: the runtime's default locale. */
  locale?: string;
  /** The words after an incomplete row's label. @default { current: "so far", other: "part" } */
  partialLabels?: PartialLabels;
  /** On the table. */
  className?: string;
}

/** A typed table as a Psi Table (D166): numbers right-aligned in tabular figures, the first column a row header carrying "(so far)" or "(part)". Every chart's table view, and usable alone. */
export function ChartTable({ data, label, keys, labels = {}, locale, partialLabels = DEFAULT_PARTIAL_LABELS, className }: ChartTableProps) {
  const cols = (keys ?? data.columns.map((c) => c.key)).map((k) => column(data, k));
  return (
    <Table size={32} className={className}>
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
                {formatCell(row[c.key], c, locale)}
                {i === 0 ? partialSuffix(data, r, partialLabels) : ""}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
