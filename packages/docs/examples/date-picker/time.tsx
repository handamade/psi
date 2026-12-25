import { useState } from "react";
import { DateRangePicker, Field, type DateRange, type DateRangePickerProblem } from "@handamade/psi-react";

const words: Record<DateRangePickerProblem, string> = {
  unreadable: "Enter a date and a time, such as 24/12/2026 14:03:12.",
  "too-early": "Enter 1 January 2026 or later.",
  "too-late": "Enter 31 December 2026 or earlier.",
  unavailable: "Choose another day.",
  reversed: "The end is before the start.",
};

export default function DatePickerTime() {
  // Each end has its time and no zone: "2026-12-22T17:45:30".
  const [period, setPeriod] = useState<DateRange>({ start: "2026-12-10T09:30:00", end: "2026-12-22T17:45:30" });
  const [problem, setProblem] = useState<DateRangePickerProblem | null>(null);
  return (
    <Field label="Period (London time)" controlWidth={480} error={problem && words[problem]}>
      <DateRangePicker
        time="second"
        locale="en-GB"
        min="2026-01-01"
        max="2026-12-31"
        clearable
        value={period}
        onValueChange={setPeriod}
        onProblemChange={setProblem}
      />
    </Field>
  );
}
