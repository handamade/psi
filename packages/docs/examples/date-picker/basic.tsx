import { useState } from "react";
import { DatePicker, Field, type DatePickerProblem } from "@handamade/psi-react";

const words: Record<DatePickerProblem, string> = {
  unreadable: "Enter a date as day, month and year, such as 24/12/2026.",
  "too-early": "Enter 1 December 2026 or later.",
  "too-late": "Enter 31 March 2027 or earlier.",
  unavailable: "Choose a weekday.",
};

export default function DatePickerBasic() {
  const [date, setDate] = useState<string | null>("2026-12-24");
  const [problem, setProblem] = useState<DatePickerProblem | null>(null);
  return (
    <Field label="Trade date" description="A weekday, up to 31 March 2027." error={problem && words[problem]}>
      <DatePicker
        name="tradeDate"
        locale="en-GB"
        min="2026-12-01"
        max="2027-03-31"
        isDateUnavailable={(_, weekday) => weekday === 0 || weekday === 6}
        value={date}
        onValueChange={setDate}
        onProblemChange={setProblem}
      />
    </Field>
  );
}
