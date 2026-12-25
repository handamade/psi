import { useState } from "react";
import { DatePicker, Field, type DatePickerProblem } from "@handamade/psi-react";

const holidays: Record<string, string> = { "2026-12-25": "Christmas Day", "2026-12-28": "Boxing Day (substitute day)" };

/** A reason, `true` for a day that needs none, or `false`. */
const isDayOff = (date: string, weekday: number) => holidays[date] ?? (weekday === 0 || weekday === 6);

export default function DatePickerDaysOff() {
  const [date, setDate] = useState<string | null>("2026-12-24");
  const [problem, setProblem] = useState<DatePickerProblem | null>(null);
  const reason = date && holidays[date];
  return (
    <Field
      label="Delivery date"
      description="A working day."
      error={problem && (problem === "unavailable" ? `Choose a working day.${reason ? ` This is ${reason}.` : ""}` : "Enter a date.")}
    >
      <DatePicker locale="en-GB" isDateUnavailable={isDayOff} value={date} onValueChange={setDate} onProblemChange={setProblem} />
    </Field>
  );
}
