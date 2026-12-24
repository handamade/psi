import { useState } from "react";
import { Calendar } from "@handamade/psi-react";

export default function CalendarBasic() {
  const [day, setDay] = useState("2026-12-23");
  return (
    <Calendar
      aria-label="Trade date"
      locale="en-GB"
      value={day}
      onValueChange={setDay}
      isDateUnavailable={(_, weekday) => weekday === 0 || weekday === 6}
      marks={[{ date: "2026-12-29", label: "Settlement date" }]}
    />
  );
}
