import { useState } from "react";
import { DatePicker, Field } from "@handamade/psi-react";

const isWeekend = (date: string) => [0, 6].includes(new Date(date).getUTCDay());

/** Two weekdays after the trade. Your own rule knows the holidays too. */
function settlementOf(trade: string) {
  const day = new Date(trade);
  for (let left = 2; left > 0; ) {
    day.setUTCDate(day.getUTCDate() + 1);
    if (!isWeekend(day.toISOString().slice(0, 10))) left--;
  }
  return day.toISOString().slice(0, 10);
}

export default function DatePickerSettlement() {
  const [trade, setTrade] = useState<string | null>("2026-12-24");
  return (
    <Field label="Trade date">
      <DatePicker
        locale="en-GB"
        clearable
        isDateUnavailable={isWeekend}
        marks={trade ? [{ date: settlementOf(trade), label: "Settlement date" }] : []}
        value={trade}
        onValueChange={setTrade}
      />
    </Field>
  );
}
