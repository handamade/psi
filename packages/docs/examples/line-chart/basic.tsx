import { LineChart, type TypedTable } from "@handamade/psi-charts";

/** Month-end balances of two accounts. Amounts are pence. */
const balances: TypedTable = {
  columns: [
    { key: "month", kind: "time", grain: "month" },
    { key: "current", kind: "money", currency: "GBP" },
    { key: "savings", kind: "money", currency: "GBP" },
  ],
  rows: [
    { month: "2026-06", current: 184520, savings: 1020000 },
    { month: "2026-07", current: 212760, savings: 1045000 },
    { month: "2026-08", current: 158340, savings: 1070000 },
    { month: "2026-09", current: 241090, savings: 1095000 },
    { month: "2026-10", current: 197630, savings: 1120000 },
    { month: "2026-11", current: 226410, savings: 1145000 },
  ],
};

export default function LineChartBasic() {
  return (
    <LineChart
      data={balances}
      label="Account balances"
      x="month"
      series={["current", "savings"]}
      labels={{ current: "Current account", savings: "Savings" }}
      locale="en-GB"
    />
  );
}
