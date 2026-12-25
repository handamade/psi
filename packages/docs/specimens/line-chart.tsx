import { LineChart, type TimeSpan, type TypedTable } from "@handamade/psi-charts";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof LineChart, "view" | "defaultView" | "titleAs" | "valueRange" | "spacing">;

/** Four month-end balances in pence. */
const data: TypedTable = {
  columns: [
    { key: "month", kind: "time", grain: "month" },
    { key: "current", kind: "money", currency: "GBP" },
    { key: "savings", kind: "money", currency: "GBP" },
  ],
  rows: [
    { month: "2026-08", current: 158340, savings: 1070000 },
    { month: "2026-09", current: 241090, savings: 1095000 },
    { month: "2026-10", current: 197630, savings: 1120000 },
    { month: "2026-11", current: 226410, savings: 1145000 },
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
  columns: "view",
  extras: { "fits the data": { valueRange: "data" }, "hours at their own time": { spacing: "time" } },
  skip: [
    { prop: "valueRange", value: "zero", reason: "What money starts at unless told." },
    { prop: "defaultView", reason: "The view shown first, uncontrolled; `view` shows both." },
    { prop: "titleAs", reason: "The title's element, not a look." },
  ],
  render: (props) =>
    props.spacing === "time" ? (
      <LineChart data={hours} closed={closed} label="Orders" x="at" series={["orders"]} width={280} height={160} locale="en-GB" {...props} />
    ) : (
      <LineChart data={data} label="Balances" x="month" series={["current", "savings"]} width={280} height={160} locale="en-GB" {...props} />
    ),
});
