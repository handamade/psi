import { useState } from "react";
import { DateRangePicker, Field, type DateRange, type DateRangePickerProblem } from "@handamade/psi-react";

export default function DateRangePickerBasic() {
  const [period, setPeriod] = useState<DateRange>({ start: "2026-12-01", end: "2026-12-18" });
  const [problem, setProblem] = useState<DateRangePickerProblem | null>(null);
  return (
    <Field
      label="Period"
      controlWidth={320}
      error={problem && (problem === "reversed" ? "The end is before the start." : "Enter both dates up to 31 December 2026.")}
    >
      <DateRangePicker
        startName="from"
        endName="to"
        locale="en-GB"
        max="2026-12-31"
        clearable
        value={period}
        onValueChange={setPeriod}
        onProblemChange={setProblem}
      />
    </Field>
  );
}
