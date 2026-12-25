import { checkData } from "../internal/checkData";
import { TableView } from "../internal/TableView";
import { useChartFormats, useChartWords } from "../internal/useChartSettings";
import { useDevWarnings } from "../internal/useDevWarnings";
import type { PartialLabels, TypedTable } from "../types";
import type { Ref } from "react";

export interface ChartTableProps {
  /** The rows. Every column is formatted from its kind. */
  data: TypedTable;
  /** The table's caption. */
  label: string;
  /** The columns to show, the first naming its row. Unset: every column, in order. @default data.columns.map((c) => c.key) */
  keys?: string[];
  /** A header per column key. Otherwise the key in sentence case. */
  labels?: Record<string, string>;
  /** For every number and date. Unset: `PsiProvider formats.locale`, then the runtime's default locale. */
  locale?: string;
  /** The words after an incomplete row's label. Unset: `PsiProvider words.charts`, then English. @default { current: "so far", other: "part" } */
  partialLabels?: PartialLabels;
  /** On the table. */
  className?: string;
  /** Forwarded ref to the `<table>` (D208). */
  ref?: Ref<HTMLTableElement>;
}

/** A typed table as a Psi Table (D166): numbers right-aligned in tabular figures, the first column a row header carrying "(so far)" or "(part)". Every chart's table view, and usable alone. For a table with buttons, links or sorting, use `Table`, and `useFormat` for its cells.
 *
 * Changed in 0.47.0: in compact density (`data-psi-density="compact"`) its rows are 24px with 12px text. */
export function ChartTable({ data, label, keys, labels, locale, partialLabels, className, ref }: ChartTableProps) {
  const formats = useChartFormats(locale);
  const words = useChartWords({ partialLabels });
  const shown = keys ?? data.columns.map((c) => c.key);
  useDevWarnings(checkData(data, shown));
  return <TableView data={data} label={label} keys={shown} labels={labels} formats={formats} partialLabels={words.partialLabels} className={className} ref={ref} />;
}
