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
  const text = formatValue(value, column, formats);
  const zone = column.kind === "time" && column.showTimeZone ? zoneName(value, column, asFormats(formats)) : null;
  return zone ? `${text} ${zone}` : text;
}

/** Whether a time cell is a moment, and not only a clock's reading: milliseconds, or text with `Z` or an offset. `parseTime` moves such a cell with the zone. */
export function namesInstant(value: Cell | undefined): boolean {
  const wall = (timeZone: string) => parseTime(value, { grain: "second", timeZone })?.wall;
  return wall("UTC") !== wall("Etc/GMT-1");
}

const zones = new Map<string, Intl.DateTimeFormat>();

/** "GMT", "BST" or "GMT+9": what the reader's language calls the zone at that moment, so it changes with the clock (D214). */
function zoneName(value: Cell | undefined, column: Column, { locale, timeZone }: PsiFormats): string | null {
  const time = parseTime(value, column, { timeZone });
  if (!time || !isSubDay(time.grain) || !namesInstant(value)) return null;
  const zone = column.timeZone ?? timeZone ?? "UTC";
  const key = `${locale}|${zone}`;
  let formatter = zones.get(key);
  if (!formatter) {
    if (zones.size >= 100) zones.clear();
    zones.set(key, (formatter = new Intl.DateTimeFormat(locale, { hour: "numeric", timeZone: zone, timeZoneName: "short" })));
  }
  const instant = parseTime(value, { grain: "second", timeZone: "UTC" })!.wall;
  return formatter.formatToParts(instant).find((part) => part.type === "timeZoneName")?.value.replace("-", "\u2212") ?? null;
}

export type SubDay = "second" | "minute" | "hour";
export const isSubDay = (grain: TimeGrain): grain is SubDay => grain === "second" || grain === "minute" || grain === "hour";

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
