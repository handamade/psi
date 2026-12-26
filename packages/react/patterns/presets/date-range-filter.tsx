import { useState } from "react";
import { DateRangePicker, Field, Toolbar, type DateRange, type DateRangePickerProblem, type DateRangePreset } from "@handamade/psi-react";

/** The date `days` days before `date`, both YYYY-MM-DD. */
const before = (date: string, days: number) => {
  const day = new Date(date);
  day.setUTCDate(day.getUTCDate() - days);
  return day.toISOString().slice(0, 10);
};

// Outside the component, so that the list is one and the same on every render.
const CHOICES: DateRangePreset[] = [
  { label: "Today", value: (today) => ({ start: today, end: today }) },
  { label: "Yesterday", value: (today) => ({ start: before(today, 1), end: before(today, 1) }) },
  { label: "Last 7 days", value: (today) => ({ start: before(today, 6), end: today }) },
];

// A list with min, max or isDateUnavailable needs the last three.
const MESSAGES: Record<DateRangePickerProblem, string> = {
  unreadable: "Enter a real date: day, month and year.",
  reversed: "The end is before the start.",
  "too-early": "Choose a later date.",
  "too-late": "Choose an earlier date.",
  unavailable: "Choose another date.",
};

export function DateRangeFilterPattern({ period, onPeriodChange }: {
  /** What the field holds. An end that is null is no limit, so both null is any day. */
  period: DateRange;
  /** Keep every period it gives you, and narrow the list only when `problem` is
   * null. An end that cannot be read is "", so that null empties the field. */
  onPeriodChange: (period: DateRange, problem: DateRangePickerProblem | null) => void;
}) {
  const [shown, setShown] = useState<DateRangePickerProblem | null>(null);
  return (
    <Toolbar align="start" gap={12}>
      <Field label="Period" error={shown && MESSAGES[shown]}>
        <DateRangePicker
          presets={CHOICES}
          clearable
          value={period}
          onValueChange={({ start, end }, problem) =>
            onPeriodChange(problem === "unreadable" ? { start: start ?? "", end: end ?? "" } : { start, end }, problem)
          }
          onProblemChange={setShown}
        />
      </Field>
    </Toolbar>
  );
}
