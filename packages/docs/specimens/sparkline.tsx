import { Sparkline, type TypedTable } from "@handamade/psi-charts";
import { defineSpecimen } from "../src/specimen";

/** Five months of grocery spending in pence. */
const data: TypedTable = {
  columns: [
    { key: "month", kind: "time", grain: "month" },
    { key: "amount", kind: "money", currency: "GBP" },
  ],
  rows: [
    { month: "2026-07", amount: 38420 },
    { month: "2026-08", amount: 41860 },
    { month: "2026-09", amount: 41230 },
    { month: "2026-10", amount: 44875 },
    { month: "2026-11", amount: 39960 },
  ],
};

export default defineSpecimen({
  render: () => <Sparkline data={data} label="Groceries" x="month" y="amount" locale="en-GB" />,
});
