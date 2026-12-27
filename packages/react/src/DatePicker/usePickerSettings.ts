import { useSyncExternalStore } from "react";
import { clockIn, shortDate } from "../Calendar/dateLocale.js";
import { dateSetting, reportSetting, useDateSettings } from "../Calendar/useDateSettings.js";
import type { DateSettings } from "../Calendar/useDateSettings.js";
import { useFormat } from "../PsiProvider/useFormat.js";
import { allowsTime, dayOf, fieldForm, momentSetting, place, readMoment, timeOf } from "./fieldForm.js";
import type { FieldLimits, Limits } from "./fieldForm.js";
import { fitTime, timePatternOf, writeTime } from "./timeText.js";
import type { TimePrecision } from "./timeText.js";

/** Midnight and the last second before it: what a date without a time means. */
export const DAY_START = "00:00:00";
export const DAY_END = "23:59:59";

/** Two digits in every place, before and after noon, and the form that is read in
 * every locale. */
const SAMPLES = ["2026-12-24T10:58:58", "2026-12-24T22:58:58"];

/** What `isTimeUnavailable` answers (D226): off, or why. */
export type TimeAnswer = boolean | string | null | undefined;

const never = () => () => {};

interface Options {
  component: string;
  settings: DateSettings;
  format: string | undefined;
  time: TimePrecision | undefined;
  isTimeUnavailable: ((time: string, date: string, end: "start" | "end") => TimeAnswer) | undefined;
}

/** What both pickers make of their settings, with a time or without (D210). */
export function usePickerSettings({ component, settings: own, format: ownFormat, time, isTimeUnavailable }: Options) {
  const { formats } = useFormat();
  const limitOf = (limit: string | undefined, at: string) => momentSetting(component, limit, time, fitTime(at, time ?? "second")!);
  const limits: Limits = { min: limitOf(own.min, DAY_START), max: limitOf(own.max, DAY_END) };
  // The calendar has days only.
  const settings = useDateSettings(component, { ...own, min: limits.min ? dayOf(limits.min) : undefined, max: limits.max ? dayOf(limits.max) : undefined });
  const { locale } = settings;
  const format = ownFormat ?? formats.dates?.format;
  const drawn = useSyncExternalStore(never, () => true, () => false);

  return {
    settings,
    /** One field: `fallbackTime` is that of a date without one, `fallback` the
     * time when the app sets none, `waiting` one that was set in the panel for a
     * day still to come, `end` which end of a range it is. */
    fieldOf: (fallbackTime: string | undefined, fallback: string, waiting?: string | null, end: "start" | "end" = "start") => {
      const wanted = fallbackTime === undefined ? null : fitTime(fallbackTime, time ?? "second");
      if (fallbackTime !== undefined && wanted === null) reportSetting(component, fallbackTime, 'a time. Pass HH:mm, such as "09:00".');
      const whole = wanted ?? fitTime(fallback, time ?? "second")!;
      // One drawing asks about a time once: a closed day is looked through for each value.
      const answers = new Map<string, TimeAnswer>();
      const off =
        time &&
        isTimeUnavailable &&
        ((at: string, day: string) => {
          const key = `${day}T${at}`;
          if (!answers.has(key)) answers.set(key, isTimeUnavailable(at, day, end));
          return answers.get(key);
        });
      const field: FieldLimits = { ...limits, isTimeOff: off && ((at, day) => Boolean(off(at, day))), latest: end === "end" };
      // A time that the reader gave stays, and its problem shows. `min` and `max`
      // still hold it, as they did (D210).
      const given: FieldLimits = { ...field, isTimeOff: undefined };
      const form = fieldForm({ locale, format, today: settings.today, time, fallbackTime: waiting ?? whole, ...(waiting ? given : field) });
      const samples = SAMPLES.map(form.fit);
      return {
        form,
        /** What a date in this field is held against. */
        rules: { ...field, isDateUnavailable: own.isDateUnavailable },
        /** Whether the time of this day can be stepped to. */
        allows: (day: string | null, at: string) => day === null || allowsTime(day, at, field),
        /** The time is off (D226): true, or why. */
        timeOff: (value: string | null): boolean | string => (value !== null && time && off?.(timeOf(value), dayOf(value))) || false,
        /** The longest texts of a whole value. */
        longest: [...new Set([...samples.map(form.write), samples[0]!])],
        time: whole,
        /** A value from a prop. */
        read: (value: string | null | undefined) => {
          const moment = momentSetting(component, value, time, whole);
          return moment !== null && time && value!.length === 10 ? place(dayOf(moment), whole, field) : moment;
        },
        /** Whether `read` takes it, or it is none. Says nothing, so it can be asked while drawing. */
        takes: (value: string | null | undefined) => !value || readMoment(value, time, whole) !== null,
        /** A day that was pressed, with the time that is there, `was` the day it is
         * on now. One that Psi put there is looked for again (D226). */
        on: (day: string, at: string | null, was: string | null) => {
          if (at !== null && off && was !== null && place(was, whole, field) === `${was}T${at}`) return place(day, whole, field);
          return place(day, time && (at ?? whole), at === null ? field : given);
        },
      };
    },
    /** The day alone, for the calendar. */
    day: (value: string | null) => value && dayOf(value),
    /** "24 Dec 2026, 14:03" */
    words: (value: string, date = shortDate) =>
      time ? `${date(dayOf(value), locale)}, ${writeTime(timeOf(value), timePatternOf(locale))}` : date(value, locale),
    /** What a quick choice is worked out from, at the press. */
    clock: (): [today: string, now: string] => {
      const now = clockIn(formats.timeZone);
      return [dateSetting(component, own.today) ?? dayOf(now), now];
    },
    /** The same while drawing (D226). A server has another clock, so the first
     * drawing takes the start of the day. */
    drawnAt: (): [today: string, now: string] => [settings.today, drawn ? clockIn(formats.timeZone) : `${settings.today}T${DAY_START}`],
  };
}
