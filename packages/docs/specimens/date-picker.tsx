import { DatePicker } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof DatePicker, "size" | "time" | "error" | "disabled"> & { firstDayOfWeek?: number };

export default defineSpecimen<P>({
  columns: "size",
  extras: { error: { error: true }, disabled: { disabled: true }, minute: { time: "minute" }, second: { time: "second" } },
  skip: [{ prop: "firstDayOfWeek", reason: "Shows in the open calendar only." }],
  render: ({ size, time, error, disabled }) => (
    <div style={{ inlineSize: time ? 240 : 160 }}>
      <DatePicker aria-label="Trade date" locale="en-GB" today="2026-12-24" defaultValue="2026-12-24" size={size} time={time} error={error} disabled={disabled} />
    </div>
  ),
});
