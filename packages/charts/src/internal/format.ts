import { formatValue, parseTime, type PsiFormats, type TimeGrain } from "@handamade/psi-react";
import type { Cell, Column } from "../types";

/** A locale, or `PsiProvider`'s settings: what `formatValue` takes. */
export type Formats = string | PsiFormats | undefined;

export const asFormats = (formats: Formats): PsiFormats => (typeof formats === "string" ? { locale: formats } : (formats ?? {}));

/** A money column's currency. column() checks it when a chart reads the column, so a missing one throws at first render, not at the first non-empty cell. */
export function currencyOf(column: Column): string {
  if (!column.currency) throw new Error(`Psi charts: money column "${column.key}" has no currency`);
  return column.currency;
}

/** A cell as text, from its column's kind (D166). Missing is "—"; a number that
 * is not finite, or a time that cannot be read, is "–" (D187). The third argument
 * is a locale or `PsiProvider`'s settings. Without a chart, use `formatValue` or
 * `useFormat` from `@handamade/psi-react`: this is the same formatter.
 *
 * Changed in 0.47.0: a percent is written the locale's own way ("12,5 %" in
 * German, "%12,5" in Turkish), and a negative number always has a true minus
 * (U+2212). Compare numbers, not this text. */
export function formatCell(value: Cell | undefined, column: Column, formats?: string | PsiFormats): string {
  if (column.kind === "money" && value !== null && value !== undefined) currencyOf(column);
  return formatValue(value, column, formats);
}

const SUB_DAY: TimeGrain[] = ["second", "minute", "hour"];
export const isSubDay = (grain: TimeGrain) => SUB_DAY.includes(grain);

// As in psi-react's formatValue: a formatter is built once. A few forms by a few locales.
const built = new Map<string, Intl.DateTimeFormat>();

/** A clock's reading (parseTime's `wall`) in one of the axis' short forms. */
export function dateText(wall: number, options: Intl.DateTimeFormatOptions, locale: string | undefined): string {
  const key = `${locale}|${JSON.stringify(options)}`;
  let formatter = built.get(key);
  if (!formatter) {
    if (built.size >= 100) built.clear();
    built.set(key, (formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" })));
  }
  return formatter.format(wall);
}

export function shortDate(wall: number, grain: TimeGrain, formats: Formats): string {
  const options: Intl.DateTimeFormatOptions = grain === "year" ? { year: "numeric" } : grain === "month" ? { month: "short" } : { day: "numeric", month: "short" };
  return dateText(wall, options, asFormats(formats).locale);
}

/** A category's label on an axis: a date is shortened ("Mar", "2 Mar"), the rest is as in a cell. Times within a day are in timeAxis.ts. */
export function formatAxisLabel(value: Cell | undefined, column: Column, formats?: Formats): string {
  const time = column.kind === "time" ? parseTime(value, column, asFormats(formats)) : null;
  return time ? shortDate(time.wall, time.grain, formats) : formatCell(value, column, formats);
}
