import { BarChart, type TypedTable } from "@handamade/psi-charts";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof BarChart, "layout" | "orientation" | "view" | "defaultView" | "titleAs">;

/** Three months of spending in pence. */
const data: TypedTable = {
  columns: [
    { key: "month", kind: "time", grain: "month" },
    { key: "housing", kind: "money", currency: "GBP" },
    { key: "groceries", kind: "money", currency: "GBP" },
  ],
  rows: [
    { month: "2026-09", housing: 145000, groceries: 41230 },
    { month: "2026-10", housing: 145000, groceries: 44875 },
    { month: "2026-11", housing: 145000, groceries: 39960 },
  ],
};

export default defineSpecimen<P>({
  rows: "layout",
  columns: "orientation",
  extras: { table: { view: "table" } },
  skip: [
    { prop: "view", value: "chart", reason: "Every cell above is the chart view." },
    { prop: "defaultView", reason: "The view shown first, uncontrolled; `view` shows both." },
    { prop: "titleAs", reason: "The title's element, not a look." },
  ],
  render: (props) => (
    <BarChart data={data} label="Spending" x="month" series={["housing", "groceries"]} width={280} height={160} locale="en-GB" {...props} />
  ),
});
