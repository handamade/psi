import type { WeeklyHours } from "../types";
import { DAY } from "./timeAxis";

/** `WeeklyHours` as days of the week and milliseconds since midnight. */
export interface Week {
  days: ReadonlySet<number>;
  from: number;
  to: number;
}

const CLOCK = /^(\d{1,2}):(\d{2})$/;

function clockOf(text: string, last: number): number | null {
  const found = CLOCK.exec(text);
  const at = found && Number(found[2]) < 60 ? (Number(found[1]) * 60 + Number(found[2])) * 60_000 : null;
  return at !== null && at <= last ? at : null;
}

/** The hours in numbers, or null when a day or a time is none. */
export function readWeekly({ days = [0, 1, 2, 3, 4, 5, 6], from = "00:00", to = "24:00" }: WeeklyHours): Week | null {
  const [start, end] = [clockOf(from, DAY - 1), clockOf(to, DAY)];
  if (start === null || end === null || days.length === 0 || !days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)) return null;
  return { days: new Set(days), from: start, to: end > start ? end : end + DAY };
}

/** Every time they are closed that starts on one of the days from `first` to `last`, or on the day before, as the clock shows it. Days are counted from 1 January 1970, a Thursday. */
export function weeklySpans(week: Week, first: number, last: number): { from: number; to: number }[] {
  const spans = [];
  for (let day = first - 1; day <= last; day++) {
    if (week.days.has((((day + 4) % 7) + 7) % 7)) spans.push({ from: day * DAY + week.from, to: day * DAY + week.to });
  }
  return spans;
}
