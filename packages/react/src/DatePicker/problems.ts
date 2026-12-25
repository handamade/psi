import { weekdayOf } from "../Calendar/isoDate.js";
import type { DateSettings, Weekday } from "../Calendar/useDateSettings.js";
import { dayOf } from "./fieldForm.js";
import type { Limits } from "./fieldForm.js";

/** What is wrong with a date in the field (D203): it is no full date in this
 * form, or its time is none (D210), it is before `min` or after `max`, or
 * `isDateUnavailable` switches it off. */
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

export function dateProblem(
  { min, max, isDateUnavailable }: Limits & Pick<DateSettings, "isDateUnavailable">,
  date: string | null,
  unreadable: boolean,
): DatePickerProblem | null {
  if (unreadable) return "unreadable";
  if (date === null) return null;
  if (min !== null && date < min) return "too-early";
  if (max !== null && date > max) return "too-late";
  const day = dayOf(date);
  return isDateUnavailable?.(day, weekdayOf(day) as Weekday) ? "unavailable" : null;
}
