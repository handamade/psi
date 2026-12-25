import { useCallback, useSyncExternalStore } from "react";
import { useFormat } from "../PsiProvider/useFormat.js";
import { todayIn, weekStart } from "./dateLocale.js";
import { isIsoDate } from "./isoDate.js";

/** The day of the week, as `Date.getDay` counts them: 0 is Sunday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** A day the app worked out, such as a settlement date (D203). */
export interface DateMark {
  /** `YYYY-MM-DD`. A mark with `""` is left out. */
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
   * Saturday. Return the reason in place of `true`, as in
   * `(date) => holidays[date]`, and the day's name has it and a line under the
   * days shows it (D210). `false`, `undefined`, `null` and `""` leave the day on.
   * Called for each day on show, so keep it quick. The keyboard still reaches
   * such a day, and a screen reader says it is unavailable. */
  isDateUnavailable?: (date: string, weekday: Weekday) => boolean | string | null | undefined;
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

/** Says once in development what a prop should have been. */
export function reportSetting(component: string, value: string, wanted: string) {
  if (process.env.NODE_ENV === "production" || reported.has(value)) return;
  reported.add(value);
  console.error(`${component}: "${value}" is not ${wanted}`);
}

/** A date from a prop, or null without one. */
export function dateSetting(component: string, date: string | null | undefined): string | null {
  if (date === undefined || date === null || date === "") return null;
  if (isIsoDate(date)) return date;
  reportSetting(component, date, 'a date. Pass YYYY-MM-DD, such as "2026-12-31", or null for none.');
  return null;
}

function reportLimits(component: string, min: string, max: string) {
  const limits = `min "${min}" is after max "${max}"`;
  if (process.env.NODE_ENV === "production" || reported.has(limits)) return;
  reported.add(limits);
  console.error(`${component}: ${limits}, so no day can be chosen.`);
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
  const min = dateSetting(component, settings.min);
  const max = dateSetting(component, settings.max);
  if (min !== null && max !== null && min > max) reportLimits(component, min, max);
  return {
    locale,
    firstDay: settings.firstDayOfWeek ?? formats.dates?.firstDayOfWeek ?? weekStart(locale),
    today: dateSetting(component, settings.today) ?? now,
    min,
    max,
    isDateUnavailable: settings.isDateUnavailable,
    // One without a date is not worked out yet.
    marks: settings.marks?.filter((mark) => dateSetting(component, mark.date) !== null),
  };
}

export type ResolvedDateSettings = ReturnType<typeof useDateSettings>;
