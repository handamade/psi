import type { PsiFormats, TimeGrain, ValueFormat } from "./types.js";
import { dateFormatter } from "./formatters.js";

export interface ParsedTime {
  /** The format's `grain`, or what the value itself is written to. */
  grain: TimeGrain;
  /** What a clock in the value's time zone shows, in milliseconds, counted as
   * if that clock were UTC. Write it with `timeZone: "UTC"`. */
  wall: number;
}

const DATE = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;
const MOMENT = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d+))?)?\s?(?:(Z)|([+-])(\d{2}):?(\d{2})?)?$/i;

/** `Date.UTC`, which reads the years 0 to 99 as 1900 to 1999. */
function utc(year: number, month: number, day: number, hour: number, minute: number, second: number, ms = 0): number {
  return new Date(Date.UTC(2000, 0, 1, hour, minute, second, ms)).setUTCFullYear(year, month - 1, day);
}

/** The first of January of year 1. Before it a formatter prints years BC without saying so. */
const FIRST = utc(1, 1, 1, 0, 0, 0);

/** The clock's reading, or null when there is no such date or time. */
function clock(year: number, month: number, day: number, hour = 0, minute = 0, second = 0, ms = 0): number | null {
  if (hour > 23 || minute > 59 || second > 59) return null;
  const at = utc(year, month, day, hour, minute, second, ms);
  const read = new Date(at);
  return at >= FIRST && read.getUTCFullYear() === year && read.getUTCMonth() === month - 1 && read.getUTCDate() === day ? at : null;
}

const QUARTER = 15 * 60_000;
const offsets = new Map<string, number>();

/** How far a zone's clock is ahead of UTC. Since the 1970s every zone changes its clock on a quarter of an hour, so one answer serves 15 minutes. */
function offsetAt(instant: number, timeZone: string): number {
  if (timeZone === "UTC") return 0;
  const start = Math.floor(instant / QUARTER) * QUARTER;
  const key = `${timeZone}|${start}`;
  const known = offsets.get(key);
  if (known !== undefined) return known;
  const parts: Record<string, number> = {};
  const fields = dateFormatter("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(start);
  for (const { type, value } of fields) parts[type] = Number(value);
  const ahead = utc(parts.year!, parts.month!, parts.day!, parts.hour!, parts.minute!, parts.second!) - start;
  // The formatter says "1" for the year before year 1 too: no clock is a year ahead.
  const offset = Math.abs(ahead) > 96 * QUARTER ? NaN : ahead;
  if (offsets.size >= 10_000) offsets.clear();
  offsets.set(key, offset);
  return offset;
}

/** Reads a time the way `formatValue` does (D187): the grain, and what the
 * clock shows in its time zone. Null when it cannot be read. For placing times
 * of your own; to print one, use `formatValue`. */
export function parseTime(
  value: string | number | null | undefined,
  format: Pick<ValueFormat, "grain" | "timeZone">,
  formats?: Pick<PsiFormats, "timeZone">,
): ParsedTime | null {
  if (value === null || value === undefined) return null;
  const at = (instant: number, grain: TimeGrain): ParsedTime | null => {
    // Past what a Date can hold there is no clock to read, nor before year 1.
    const readable = (ms: number) => ms >= FIRST && !Number.isNaN(new Date(ms).getTime());
    if (!readable(instant)) return null;
    const wall = instant + offsetAt(instant, format.timeZone ?? formats?.timeZone ?? "UTC");
    return readable(wall) ? { grain: format.grain ?? grain, wall } : null;
  };
  // A year may be a number. The same number as milliseconds would be two seconds past 1970.
  const isYear = typeof value === "number" && Number.isInteger(value) && value >= 1000 && value <= 9999 && (format.grain ?? "year") === "year";
  if (typeof value === "number" && !isYear) return at(value, "second");
  const text = String(value).trim();
  const date = DATE.exec(text);
  if (date) {
    const wall = clock(Number(date[1]), Number(date[2] ?? 1), Number(date[3] ?? 1));
    return wall === null ? null : { grain: format.grain ?? (date[3] ? "day" : date[2] ? "month" : "year"), wall };
  }
  const moment = MOMENT.exec(text);
  if (!moment) return null;
  const [, year, month, day, hour, minute, second, fraction, z, sign, offsetHours, offsetMinutes] = moment;
  const wall = clock(Number(year), Number(month), Number(day), Number(hour), Number(minute), Number(second ?? 0), Math.floor(Number(`0.${fraction ?? 0}`) * 1000));
  if (wall === null) return null;
  const grain: TimeGrain = second === undefined ? "minute" : "second";
  if (!z && !sign) return { grain: format.grain ?? grain, wall };
  if (Number(offsetHours ?? 0) > 23 || Number(offsetMinutes ?? 0) > 59) return null;
  const ahead = z ? 0 : (Number(offsetHours) * 60 + Number(offsetMinutes ?? 0)) * 60_000 * (sign === "-" ? -1 : 1);
  return at(wall - ahead, grain);
}
