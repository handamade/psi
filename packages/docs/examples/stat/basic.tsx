import { Stat, type TypedTable } from "@handamade/psi-charts";

/** This month's figures beside last month's. Amounts are pence. */
const november: TypedTable = {
  columns: [
    { key: "spending", kind: "money", currency: "GBP" },
    { key: "lastMonth", kind: "money", currency: "GBP" },
    { key: "income", kind: "money", currency: "GBP" },
    { key: "lastIncome", kind: "money", currency: "GBP" },
  ],
  rows: [{ spending: 367915, lastMonth: 402300, income: 438500, lastIncome: 412000 }],
};

export default function StatBasic() {
  return (
    <div style={{ display: "flex", gap: 32, flexWrap: "wrap" }}>
      <Stat data={november} label="Spending" field="spending" compare="lastMonth" goodDirection="down" compareLabel="vs October" locale="en-GB" />
      <Stat data={november} label="Income" field="income" compare="lastIncome" compareLabel="vs October" locale="en-GB" />
    </div>
  );
}
