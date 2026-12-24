import { Calendar } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen<{ firstDayOfWeek?: number }>({
  skip: [{ prop: "firstDayOfWeek", reason: "Changes the order of the columns, not the look." }],
  render: () => (
    <Calendar
      aria-label="Trade date"
      locale="en-GB"
      today="2026-12-24"
      defaultValue="2026-12-23"
      marks={[{ date: "2026-12-29", label: "Settlement date" }]}
    />
  ),
});
