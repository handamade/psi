import { ChartTable, type TypedTable } from "@handamade/psi-charts";

/** Spending by category, with December still running. Amounts are pence. */
const spending: TypedTable = {
  columns: [
    { key: "month", kind: "time", grain: "month" },
    { key: "housing", kind: "money", currency: "GBP" },
    { key: "groceries", kind: "money", currency: "GBP" },
    { key: "change", kind: "percent", signed: true },
  ],
  rows: [
    { month: "2026-10", housing: 145000, groceries: 44875, change: 8.8 },
    { month: "2026-11", housing: 145000, groceries: 39960, change: -11 },
    { month: "2026-12", housing: 145000, groceries: 12480, change: null },
  ],
  partial: { rows: [2], current: 2 },
};

export default function ChartTableBasic() {
  return <ChartTable data={spending} label="Spending by category" labels={{ change: "Groceries vs last month" }} locale="en-GB" />;
}
