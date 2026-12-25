import { dateFormatter, numberFormatter } from "../format/formatters.js";
import { addDays, dateMs } from "./isoDate.js";

/** Every name is of the Gregorian calendar, as the value is (D203). */
const GREGORIAN = { calendar: "gregory", timeZone: "UTC" } as const;

/** Regions whose week does not start on Monday, for a browser without
 * `Intl.Locale`'s week info (Firefox). From CLDR; tested against Intl. */
const SUNDAY =
  "AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW";
const SATURDAY = "AE AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY";

/** The first day of the week: 0 for Sunday to 6. */
export function weekStart(locale: string | undefined): number {
  const tag = new Intl.Locale(locale ?? new Intl.DateTimeFormat().resolvedOptions().locale) as Intl.Locale & {
    getWeekInfo?: () => { firstDay: number };
    weekInfo?: { firstDay: number };
  };
  const info = tag.getWeekInfo?.() ?? tag.weekInfo;
  if (info) return info.firstDay % 7;
  const region = tag.maximize().region ?? "";
  if (region === "MV") return 5;
  return SUNDAY.includes(region) ? 0 : SATURDAY.includes(region) ? 6 : 1;
}

export interface WeekdayName {
  /** For the column: at most four letters. */
  short: string;
  long: string;
}

/** A Sunday. */
const SUNDAY_DATE = "2023-01-01";
const LONGEST = 4;

/** The seven names, from the first day of the week. */
export function weekdayNames(locale: string | undefined, firstDay: number): WeekdayName[] {
  const names = (weekday: "long" | "short" | "narrow") =>
    Array.from({ length: 7 }, (_, i) =>
      dateFormatter(locale, { ...GREGORIAN, weekday }).format(dateMs(addDays(SUNDAY_DATE, (firstDay + i) % 7))),
    );
  const long = names("long");
  const short = names("short").map((name) => name.replace(/\.$/, ""));
  const column = short.every((name) => [...name].length <= LONGEST) ? short : names("narrow");
  return long.map((name, i) => ({ long: name, short: column[i]! }));
}

/** "December 2026" */
export const monthTitle = (date: string, locale: string | undefined): string =>
  dateFormatter(locale, { ...GREGORIAN, month: "long", year: "numeric" }).format(dateMs(date));

/** "Thursday 24 December 2026" */
export const fullDate = (date: string, locale: string | undefined): string =>
  dateFormatter(locale, { ...GREGORIAN, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(dateMs(date));

/** "24 Dec 2026" */
export const shortDate = (date: string, locale: string | undefined): string =>
  dateFormatter(locale, { ...GREGORIAN, day: "numeric", month: "short", year: "numeric" }).format(dateMs(date));

/** The number alone: a formatted day is "24日" in Japanese. */
export const dayNumber = (date: string, locale: string | undefined): string =>
  numberFormatter(locale, { useGrouping: false }).format(Number(date.slice(8)));

/** The clock in a time zone, `2026-12-24T14:03:12`; without one, the reader's. */
export function clockIn(timeZone: string | undefined, now: number = Date.now()): string {
  const parts: Record<string, string> = {};
  const clock = dateFormatter("en-US", {
    calendar: "gregory", timeZone, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  for (const { type, value } of clock.formatToParts(now)) parts[type] = value;
  return `${parts.year!.padStart(4, "0")}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
}

/** Today there. */
export const todayIn = (timeZone: string | undefined, now?: number): string => clockIn(timeZone, now).slice(0, 10);
