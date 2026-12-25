import { isIsoDate } from "../Calendar/isoDate.js";
import { dateSetting, reportSetting } from "../Calendar/useDateSettings.js";
import { patternOf, placeholderOf, plainText, readDate, writeDate } from "./dateText.js";
import { fitTime, readTime, timePatternOf, timePlaceholder, writeTime } from "./timeText.js";
import type { TimePrecision } from "./timeText.js";

export const dayOf = (value: string): string => value.slice(0, 10);
export const timeOf = (value: string): string => value.slice(11);

export interface Limits {
  min: string | null;
  max: string | null;
}

/** A day with a time that nobody gave for it (D210): inside the limits, when the
 * day is. Without a time, the day. */
export function place(day: string, time: string | undefined, { min, max }: Limits): string {
  if (time === undefined) return day;
  const value = `${day}T${time}`;
  if (min !== null && value < min && dayOf(min) === day) return min;
  return max !== null && value > max && dayOf(max) === day ? max : value;
}

/** A date from a prop, or a date and a time; null without one. A date alone gets
 * `fallbackTime`. */
export function momentSetting(
  component: string,
  value: string | null | undefined,
  precision: TimePrecision | undefined,
  fallbackTime: string,
): string | null {
  if (precision === undefined || value === undefined || value === null || value === "") return dateSetting(component, value);
  const time = value.length === 10 ? fallbackTime : value[10] === "T" ? fitTime(timeOf(value), precision) : null;
  if (isIsoDate(dayOf(value)) && time !== null) return `${dayOf(value)}T${time}`;
  reportSetting(component, value, 'a date and time. Pass YYYY-MM-DDTHH:mm, such as "2026-12-31T14:30", with no zone, or null for none.');
  return null;
}

export interface FormOptions extends Limits {
  locale: string | undefined;
  /** The date's, from the app. */
  format: string | undefined;
  today: string;
  /** Undefined for a date alone. */
  time: TimePrecision | undefined;
  /** The time of a date typed alone. */
  fallbackTime: string;
}

/** How one field's text and value belong together. */
export interface FieldForm {
  /** Changes when the text must be written anew. */
  key: string;
  placeholder: string;
  /** The value as this field holds it, from one held before. */
  fit: (value: string) => string;
  write: (value: string) => string;
  /** Null for an empty field, undefined for text that is no value or could be
   * two. `finished`: not in the middle of typing. */
  read: (text: string, finished: boolean) => string | null | undefined;
}

/** `2026-12-24T14:03`, which means one thing in every language. */
const PLAIN = /^(\d{4}-\d{2}-\d{2})([T ])(\d{2}:\d{2}(?::\d{2})?)$/;
/** A date, then a time, which may have its word for the half of the day first. */
const BOTH = /^(.+?)[\s,]+((?:[^\d\s.,/-]\D*)?\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?!\d)\D*)$/;

export function fieldForm({ locale, format, today, min, max, time, fallbackTime }: FormOptions): FieldForm {
  const date = patternOf(locale, format);
  const key = `${locale ?? ""}|${format ?? ""}|${time ?? ""}`;
  const dates = { today, min: min && dayOf(min), max: max && dayOf(max) };
  const hint = placeholderOf(date, locale);
  if (time === undefined) {
    return {
      key,
      placeholder: hint,
      fit: dayOf,
      write: (value) => writeDate(value, date),
      read: (text, settled) => readDate(text, date, { ...dates, settled }),
    };
  }
  const clock = timePatternOf(locale);
  const readBoth = (day: string, hours: string, settled: boolean, clock24: boolean) => {
    const on = readDate(day, date, { ...dates, settled });
    const at = readTime(hours, clock, { precision: time, settled, clock24 });
    return on && at !== undefined ? `${on}T${at}` : undefined;
  };
  return {
    key,
    placeholder: `${hint} ${timePlaceholder(clock, locale, time)}`,
    fit: (value) => `${dayOf(value)}T${fitTime(timeOf(value), time) ?? fallbackTime}`,
    write: (value) => `${writeDate(dayOf(value), date)} ${writeTime(timeOf(value), clock)}`,
    read: (text, settled) => {
      const plain = plainText(text, date.numerals).trim();
      if (plain === "") return null;
      const machine = PLAIN.exec(plain);
      if (machine && (machine[2] === "T" || !clock.periods || date.units[0]!.unit !== "year")) {
        return readBoth(machine[1]!, machine[3]!, settled, true);
      }
      const alone = readDate(plain, date, { ...dates, settled });
      if (alone) return settled ? place(alone, fallbackTime, { min, max }) : undefined;
      const both = BOTH.exec(plain);
      return both ? readBoth(both[1]!, both[2]!, settled, false) : undefined;
    },
  };
}
