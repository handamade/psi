import { ChartTable, type TypedTable } from "@handamade/psi-charts";
import { defineSpecimen } from "../src/specimen";

/** Two months of spending in pence; November is still running. */
const data: TypedTable = {
  columns: [
    { key: "month", kind: "time", grain: "month" },
    { key: "housing", kind: "money", currency: "GBP" },
    { key: "groceries", kind: "money", currency: "GBP" },
  ],
  rows: [
    { month: "2026-10", housing: 145000, groceries: 44875 },
    { month: "2026-11", housing: 145000, groceries: 12480 },
  ],
  partial: { rows: [1], current: 1 },
};

export default defineSpecimen({
  render: () => <ChartTable data={data} label="Spending" locale="en-GB" />,
});
