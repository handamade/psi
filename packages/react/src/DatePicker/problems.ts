import { weekdayOf } from "../Calendar/isoDate.js";
import type { DateSettings, Weekday } from "../Calendar/useDateSettings.js";
import { dayOf, timeOf } from "./fieldForm.js";
import type { FieldLimits } from "./fieldForm.js";

/** What is wrong with a date in the field (D203): it is no full date in this
 * form, or its time is none (D210), it is before `min` or after `max`, or
 * `isDateUnavailable`, or `isTimeUnavailable` (D226), switches it off. */
export type DatePickerProblem = "unreadable" | "too-early" | "too-late" | "unavailable";

/** Why a problem of a DatePicker or a DateRangePicker shows or goes (D210): the
 * text was edited, the field was left, Enter was pressed, a day, a time or a
 * quick choice was picked, the clear button was pressed, or the app set a value
 * or a limit. */
export type DatePickerProblemChangeReason = "typed" | "left" | "entered" | "picked" | "cleared" | "set";

/** As a date's own, or the end is before the start (D203). */
export type DateRangePickerProblem = DatePickerProblem | "reversed";

const MESSAGES: Record<DateRangePickerProblem, string> = {
  unreadable: "Enter a full date.",
  "too-early": "Enter a later date.",
  "too-late": "Enter an earlier date.",
  unavailable: "Choose another date.",
  reversed: "Enter an end date that is not before the start date.",
};
export const defaultProblemMessage = (problem: DateRangePickerProblem) => MESSAGES[problem];

type Rules = FieldLimits & Pick<DateSettings, "isDateUnavailable">;

const isDayOff = ({ isDateUnavailable }: Rules, day: string) => Boolean(isDateUnavailable?.(day, weekdayOf(day) as Weekday));

/** Words the browser's own message. Psi's says a time where the day is right. */
export function problemWords(
  problem: DateRangePickerProblem | null,
  date: string | null,
  rules: Rules,
  own: ((problem: DateRangePickerProblem) => string) | undefined,
): string {
  if (problem === null) return "";
  const words = own?.(problem);
  if (words) return words;
  return problem === "unavailable" && date !== null && !isDayOff(rules, dayOf(date)) ? "Choose another time." : defaultProblemMessage(problem);
}

export function dateProblem(rules: Rules, date: string | null, unreadable: boolean): DatePickerProblem | null {
  const { min, max, isTimeOff } = rules;
  if (unreadable) return "unreadable";
  if (date === null) return null;
  if (min !== null && date < min) return "too-early";
  if (max !== null && date > max) return "too-late";
  const day = dayOf(date);
  return isDayOff(rules, day) || (date !== day && isTimeOff?.(timeOf(date), day)) ? "unavailable" : null;
}
