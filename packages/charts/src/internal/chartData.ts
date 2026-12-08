import type { Column, PartialLabels, TypedTable } from "../types";
import { partialSuffix } from "./columns";
import { axisTicks, formatCell, moneyUnit } from "./format";
import type { SeriesSpec } from "./series";

/** The ChartTable columns that mirror a chart: the category, every series, then Other and the comparison. */
export function tableKeys(props: { x: string; series: string[]; other?: string; compare?: string }): string[] {
  return [props.x, ...props.series, ...(props.other ? [props.other] : []), ...(props.compare ? [props.compare] : [])];
}

/** Column key to the label the chart shows for it. */
export function tableLabels(specs: SeriesSpec[]): Record<string, string> {
  return Object.fromEntries(specs.map((s) => [s.key, s.label]));
}

/** The value axis' domain: always includes zero; a flat one gets one currency unit (or 1) of height so it still has a scale.
 * Money and count ticks land on whole units, so a side that holds values reaches at least one whole unit (100 cents for EUR,
 * 1 yen for JPY): otherwise the nearest whole tick would fall outside the plot. */
export function valueDomain(values: number[], valueCol: Column, locale?: string): [number, number] {
  const unit = moneyUnit(valueCol, locale);
  const whole = valueCol.kind === "money" || valueCol.kind === "count";
  let lo = Math.min(0, ...values);
  let hi = Math.max(0, ...values);
  if (hi === lo) return [lo, lo + unit];
  if (whole && lo < 0) lo = Math.min(lo, -unit);
  if (whole && hi > 0) hi = Math.max(hi, unit);
  return [lo, hi];
}

/** Ticks and the largest absolute domain value (what tick labels are abbreviated against) for a built value scale. */
export function valueAxis(
  scale: { domain(): number[]; ticks(count: number): number[] },
  valueCol: Column,
  locale?: string,
): { ticks: number[]; domainMax: number } {
  const domain = scale.domain() as [number, number];
  return { ticks: axisTicks(domain, scale.ticks(4), valueCol, locale), domainMax: Math.max(...domain.map(Math.abs)) };
}

/** A category's title: its formatted value, plus " (so far)" or " (part)" when its bucket is incomplete. */
export function categoryTitle(data: TypedTable, x: string, xCol: Column, i: number, locale: string | undefined, partialLabels: PartialLabels): string {
  return formatCell(data.rows[i]![x], xCol, locale) + partialSuffix(data, i, partialLabels);
}
