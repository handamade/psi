/** Arithmetic on plain `YYYY-MM-DD` dates (D203). A `Date` is only a counter in
 * UTC here and never leaves this file, so no time zone can move a day. Written
 * with four digits, two dates compare as strings. */

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY = 86_400_000;
const FIRST = "0001-01-01";
const LAST = "9999-12-31";

/** `Date.UTC`, which reads the years 0 to 99 as 1900 to 1999. */
const utc = (year: number, month: number, day: number) => new Date(0).setUTCFullYear(year, month - 1, day);

const written = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The date as a string, or null when there is no such day. */
export function toIso(year: number, month: number, day: number): string | null {
  if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const at = new Date(utc(year, month, day));
  return at.getUTCMonth() === month - 1 ? written(at.getTime()) : null;
}

const fields = (date: string) => date.split("-").map(Number) as [year: number, month: number, day: number];

export const isIsoDate = (date: string): boolean => ISO.test(date) && toIso(...fields(date)) === date;

/** The date in milliseconds, for an Intl formatter whose zone is UTC. */
export const dateMs = (date: string): number => utc(...fields(date));

export function addDays(date: string, days: number): string {
  const at = dateMs(date) + days * DAY;
  return at < dateMs(FIRST) ? FIRST : at > dateMs(LAST) ? LAST : written(at);
}

/** The same day of another month, or that month's last. */
export function addMonths(date: string, months: number): string {
  const [year, month, day] = fields(date);
  const index = year * 12 + month - 1 + months;
  const toYear = Math.floor(index / 12);
  if (toYear < 1) return FIRST;
  if (toYear > 9999) return LAST;
  const toMonth = index - toYear * 12 + 1;
  return written(utc(toYear, toMonth, Math.min(day, new Date(utc(toYear, toMonth + 1, 0)).getUTCDate())));
}

/** 0 for Sunday to 6 for Saturday, as `Date.getDay` counts. */
export const weekdayOf = (date: string): number => new Date(dateMs(date)).getUTCDay();

export const monthStart = (date: string): string => `${date.slice(0, 8)}01`;

export function daysInMonth(date: string): number {
  const [year, month] = fields(date);
  return new Date(utc(year, month + 1, 0)).getUTCDate();
}

export const monthEnd = (date: string): string => `${date.slice(0, 8)}${daysInMonth(date)}`;

export function clampDate(date: string, min: string | null, max: string | null): string {
  if (min !== null && date < min) return min;
  return max !== null && date > max ? max : date;
}
