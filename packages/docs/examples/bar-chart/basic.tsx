import { BarChart, type TypedTable } from "@handamade/psi-charts";

/** Money in and out per month, side by side. Amounts are pence. */
const cashflow: TypedTable = {
  columns: [
    { key: "month", kind: "time", grain: "month" },
    { key: "income", kind: "money", currency: "GBP" },
    { key: "spending", kind: "money", currency: "GBP" },
  ],
  rows: [
    { month: "2026-07", income: 412000, spending: 356450 },
    { month: "2026-08", income: 412000, spending: 389120 },
    { month: "2026-09", income: 438500, spending: 341870 },
    { month: "2026-10", income: 412000, spending: 402300 },
    { month: "2026-11", income: 412000, spending: 367915 },
  ],
};

export default function BarChartBasic() {
  return <BarChart data={cashflow} label="Income and spending" x="month" series={["income", "spending"]} locale="en-GB" />;
}
