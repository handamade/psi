import { weekdayOf } from "../Calendar/isoDate.js";
import type { ResolvedDateSettings, Weekday } from "../Calendar/useDateSettings.js";

/** What is wrong with a date in the field (D203): it is no full date in this
 * form, it is before `min` or after `max`, or `isDateUnavailable` switches it
 * off. */
export type DatePickerProblem = "unreadable" | "too-early" | "too-late" | "unavailable";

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
  { min, max, isDateUnavailable }: ResolvedDateSettings,
  date: string | null,
  unreadable: boolean,
): DatePickerProblem | null {
  if (unreadable) return "unreadable";
  if (date === null) return null;
  if (min !== null && date < min) return "too-early";
  if (max !== null && date > max) return "too-late";
  return isDateUnavailable?.(date, weekdayOf(date) as Weekday) ? "unavailable" : null;
}
