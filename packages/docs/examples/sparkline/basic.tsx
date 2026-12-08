import { Text } from "@handamade/psi-react";
import { Sparkline, type TypedTable } from "@handamade/psi-charts";

/** Six months of grocery spending; December is still running. Amounts are pence. */
const groceries: TypedTable = {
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
    { month: "2026-12", amount: 12480 },
  ],
  partial: { rows: [5], current: 5 },
};

export default function SparklineBasic() {
  return (
    <Text>
      Groceries <Sparkline data={groceries} label="Groceries" x="month" y="amount" locale="en-GB" />
    </Text>
  );
}
