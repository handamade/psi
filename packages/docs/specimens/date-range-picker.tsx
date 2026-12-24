import { DateRangePicker } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof DateRangePicker, "size" | "error" | "disabled"> & { firstDayOfWeek?: number };

export default defineSpecimen<P>({
  columns: "size",
  extras: { error: { error: true }, disabled: { disabled: true } },
  skip: [{ prop: "firstDayOfWeek", reason: "Shows in the open calendar only." }],
  render: ({ size, error, disabled }) => (
    <div style={{ inlineSize: 320 }}>
      <DateRangePicker
        aria-label="Period"
        locale="en-GB"
        today="2026-12-24"
        defaultValue={{ start: "2026-12-01", end: "2026-12-18" }}
        size={size}
        error={error}
        disabled={disabled}
      />
    </div>
  ),
});
