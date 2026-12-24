import { useCallback, useSyncExternalStore } from "react";
import { useFormat } from "../PsiProvider/useFormat.js";
import { todayIn, weekStart } from "./dateLocale.js";
import { isIsoDate } from "./isoDate.js";

/** The day of the week, as `Date.getDay` counts them: 0 is Sunday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** A day the app worked out, such as a settlement date (D203). */
export interface DateMark {
  /** `YYYY-MM-DD` */
  date: string;
  /** What the day is: `"Settlement date"`. */
  label: string;
}

/** What `Calendar`, `DatePicker` and `DateRangePicker` share. */
export interface DateSettings {
  /** The first day that can be chosen, `YYYY-MM-DD`. Earlier months are not shown. */
  min?: string;
  /** The last day that can be chosen, `YYYY-MM-DD`. Later months are not shown. */
  max?: string;
  /** Switches single days off: `(date, weekday) => weekday === 0 || weekday === 6`
   * for weekends. `date` is `YYYY-MM-DD` and `weekday` 0 for Sunday to 6 for
   * Saturday. Called for each day on show, so keep it quick. The keyboard still
   * reaches such a day, and a screen reader says it is unavailable. */
  isDateUnavailable?: (date: string, weekday: Weekday) => boolean;
  /** Days the app worked out, such as `[{ date: "2026-12-28", label: "Settlement
   * date" }]`. Each has a dot and adds its label to the day's name, and a line
   * under the days says which day it is, also while another month is open. Each
   * is a line, so pass one or two. */
  marks?: readonly DateMark[];
  /** Language tag, such as `"de"`, for the names, the digits and the first day
   * of the week. Unset: `PsiProvider formats.locale`, then the runtime's, so set
   * one of them when you render on a server. */
  locale?: string;
  /** 0 for Sunday, 1 for Monday, to 6. Unset: `PsiProvider
   * formats.dates.firstDayOfWeek`, then the locale's. */
  firstDayOfWeek?: Weekday;
  /** The day marked as today, `YYYY-MM-DD`, and the one a calendar without a value
   * opens at. Set it in a test, or for a business day of your own. Unset: the
   * day in `PsiProvider formats.timeZone`, or on the reader's clock. */
  today?: string;
}

const reported = new Set<string>();

/** A date from a prop, or null without one. */
export function dateSetting(component: string, date: string | null | undefined): string | null {
  if (date === undefined || date === null || date === "") return null;
  if (isIsoDate(date)) return date;
  if (process.env.NODE_ENV !== "production" && !reported.has(date)) {
    reported.add(date);
    console.error(`${component}: "${date}" is not a date. Pass YYYY-MM-DD, such as "2026-12-31", or null for none.`);
  }
  return null;
}

const never = () => () => {};

/** The settings with the provider's and the locale's filled in. */
export function useDateSettings(component: string, settings: DateSettings) {
  const { formats } = useFormat();
  const locale = settings.locale ?? formats.locale;
  const { timeZone } = formats;
  // A server has a clock of its own. The browser's replaces it once it is there.
  const now = useSyncExternalStore(
    never,
    useCallback(() => todayIn(timeZone), [timeZone]),
    useCallback(() => todayIn(timeZone ?? "UTC"), [timeZone]),
  );
  return {
    locale,
    firstDay: settings.firstDayOfWeek ?? formats.dates?.firstDayOfWeek ?? weekStart(locale),
    today: dateSetting(component, settings.today) ?? now,
    min: dateSetting(component, settings.min),
    max: dateSetting(component, settings.max),
    isDateUnavailable: settings.isDateUnavailable,
    marks: settings.marks,
  };
}

export type ResolvedDateSettings = ReturnType<typeof useDateSettings>;
