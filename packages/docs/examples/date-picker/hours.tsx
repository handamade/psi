import { useState } from "react";
import { DatePicker, Field, type DatePickerProblem } from "@handamade/psi-react";

/** The reason, or `false` for a time that is on. A Friday ends earlier. */
const isTimeOff = (time: string, date: string) => {
  const end = new Date(date).getUTCDay() === 5 ? "15:00" : "17:00";
  return (time < "09:00" || time >= end) && `Pickup is from 09:00 to ${end}.`;
};

export default function DatePickerHours() {
  const [pickup, setPickup] = useState<string | null>("2026-12-22T09:30");
  const [problem, setProblem] = useState<DatePickerProblem | null>(null);
  return (
    <Field label="Pickup" controlWidth={240} error={problem && (problem === "unavailable" ? "Choose a time when pickup is open." : "Enter a date and a time.")}>
      <DatePicker time="minute" locale="en-GB" isTimeUnavailable={isTimeOff} value={pickup} onValueChange={setPickup} onProblemChange={setProblem} />
    </Field>
  );
}
