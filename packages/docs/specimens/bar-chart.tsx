import { BarChart, type TimeSpan, type TypedTable } from "@handamade/psi-charts";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof BarChart, "layout" | "orientation" | "view" | "defaultView" | "titleAs" | "spacing">;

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

/** Two mornings by the hour, for a time axis: the night between them is cut out. */
const hours: TypedTable = {
  columns: [
    { key: "at", kind: "time", grain: "hour" },
    { key: "orders", kind: "count" },
  ],
  rows: [
    { at: "2026-03-02T09:00Z", orders: 320 },
    { at: "2026-03-02T10:00Z", orders: 410 },
    { at: "2026-03-02T11:00Z", orders: 380 },
    { at: "2026-03-02T12:00Z", orders: 290 },
    { at: "2026-03-03T09:00Z", orders: 350 },
    { at: "2026-03-03T10:00Z", orders: 460 },
    { at: "2026-03-03T11:00Z", orders: 430 },
    { at: "2026-03-03T12:00Z", orders: 340 },
  ],
};
const closed: TimeSpan[] = [{ from: "2026-03-02T13:00Z", to: "2026-03-03T09:00Z" }];

export default defineSpecimen<P>({
  rows: "layout",
  columns: "orientation",
  extras: { table: { view: "table" }, "hours at their own time": { spacing: "time" } },
  skip: [
    { prop: "view", value: "chart", reason: "Every cell above is the chart view." },
    { prop: "defaultView", reason: "The view shown first, uncontrolled; `view` shows both." },
    { prop: "titleAs", reason: "The title's element, not a look." },
  ],
  render: (props) =>
    props.spacing === "time" ? (
      <BarChart data={hours} closed={closed} label="Orders" x="at" series={["orders"]} width={280} height={160} locale="en-GB" {...props} />
    ) : (
      <BarChart data={data} label="Spending" x="month" series={["housing", "groceries"]} width={280} height={160} locale="en-GB" {...props} />
    ),
});
