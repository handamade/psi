import { BarChart, type TypedTable } from "@handamade/psi-charts";

/** Spending by category, stacked; December is still running. Amounts are pence. */
const spending: TypedTable = {
  columns: [
    { key: "month", kind: "time", grain: "month" },
    { key: "housing", kind: "money", currency: "GBP" },
    { key: "groceries", kind: "money", currency: "GBP" },
    { key: "transport", kind: "money", currency: "GBP" },
    { key: "other", kind: "money", currency: "GBP" },
  ],
  rows: [
    { month: "2026-09", housing: 145000, groceries: 41230, transport: 18640, other: 22110 },
    { month: "2026-10", housing: 145000, groceries: 44875, transport: 21300, other: 31560 },
    { month: "2026-11", housing: 145000, groceries: 39960, transport: 17420, other: 26890 },
    { month: "2026-12", housing: 145000, groceries: 12480, transport: 5210, other: 8340 },
  ],
  partial: { rows: [3], current: 3 },
};

export default function BarChartStacked() {
  return (
    <BarChart
      data={spending}
      label="Spending by category"
      x="month"
      series={["housing", "groceries", "transport"]}
      other="other"
      layout="stacked"
      locale="en-GB"
    />
  );
}
