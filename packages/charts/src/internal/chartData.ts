import type { Column, PartialLabels, TypedTable } from "../types";
import { cellAt, partialSuffix } from "./columns";
import { formatCell, type Formats } from "./format";
import type { SeriesSpec } from "./series";

/** The ChartTable columns that mirror a chart: the category, every series, then Other and the comparison. */
export function tableKeys(props: { x: string; series: string[]; other?: string; compare?: string }): string[] {
  return [props.x, ...props.series, ...(props.other ? [props.other] : []), ...(props.compare ? [props.compare] : [])];
}

/** Column key to the label the chart shows for it, and to the caller's own for the category (D239). */
export function tableLabels(specs: SeriesSpec[], labels?: Record<string, string>): Record<string, string> {
  return { ...labels, ...Object.fromEntries(specs.map((s) => [s.key, s.label])) };
}

/** A category's title: its formatted value, plus " (so far)" or " (part)" when its bucket is incomplete. */
export function categoryTitle(data: TypedTable, x: string, xCol: Column, i: number, formats: Formats, partialLabels: PartialLabels): string {
  return formatCell(cellAt(data.rows[i]!, x), xCol, formats) + partialSuffix(data, i, partialLabels);
}
