import { LineChart, type TypedTable } from "@handamade/psi-charts";

/** Weekly card spending against the same weeks last year, drawn dashed. Amounts are pence. */
const weekly: TypedTable = {
  columns: [
    { key: "week", kind: "time", grain: "week" },
    { key: "spend", kind: "money", currency: "GBP" },
    { key: "lastYear", kind: "money", currency: "GBP" },
  ],
  rows: [
    { week: "2026-10-05", spend: 61240, lastYear: 58310 },
    { week: "2026-10-12", spend: 54980, lastYear: 60120 },
    { week: "2026-10-19", spend: 72310, lastYear: 63450 },
    { week: "2026-10-26", spend: 66870, lastYear: 61900 },
    { week: "2026-11-02", spend: 58420, lastYear: 57760 },
  ],
};

export default function LineChartCompare() {
  return (
    <LineChart
      data={weekly}
      label="Card spending by week"
      x="week"
      series={["spend"]}
      compare="lastYear"
      labels={{ spend: "This year", lastYear: "Last year" }}
      locale="en-GB"
    />
  );
}
