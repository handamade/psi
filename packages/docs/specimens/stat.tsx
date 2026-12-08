import { Stat, type TypedTable } from "@handamade/psi-charts";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Stat, "goodDirection">;

/** This month's spending beside last month's, in pence: a rise. */
const data: TypedTable = {
  columns: [
    { key: "spending", kind: "money", currency: "GBP" },
    { key: "lastMonth", kind: "money", currency: "GBP" },
  ],
  rows: [{ spending: 402300, lastMonth: 367915 }],
};

export default defineSpecimen<P>({
  rows: "goodDirection",
  render: (props) => <Stat data={data} label="Spending" field="spending" compare="lastMonth" locale="en-GB" {...props} />,
});
