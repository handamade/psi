import { useState } from "react";
import { DateRangePicker, Field, type DateRange, type DateRangePreset } from "@handamade/psi-react";

const back = (date: string, days: number) => {
  const day = new Date(date);
  day.setUTCDate(day.getUTCDate() - days);
  return day.toISOString().slice(0, 10);
};

// Outside the component, so that the list is one and the same on every render.
const presets: DateRangePreset[] = [
  { label: "Today", value: (today) => ({ start: today, end: today }) },
  { label: "Yesterday", value: (today) => ({ start: back(today, 1), end: back(today, 1) }) },
  { label: "Last 7 days", value: (today) => ({ start: back(today, 6), end: today }) },
];

export default function DatePickerPresets() {
  const [period, setPeriod] = useState<DateRange>({ start: null, end: null });
  return (
    <Field label="Period" controlWidth={320}>
      <DateRangePicker locale="en-GB" presets={presets} value={period} onValueChange={setPeriod} />
    </Field>
  );
}
