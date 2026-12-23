import { LineChart, type TypedTable } from "@handamade/psi-charts";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof LineChart, "view" | "defaultView" | "titleAs" | "valueRange">;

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

export default defineSpecimen<P>({
  columns: "view",
  extras: { "fits the data": { valueRange: "data" } },
  skip: [
    { prop: "valueRange", value: "zero", reason: "What money starts at unless told." },
    { prop: "defaultView", reason: "The view shown first, uncontrolled; `view` shows both." },
    { prop: "titleAs", reason: "The title's element, not a look." },
  ],
  render: (props) => (
    <LineChart data={data} label="Balances" x="month" series={["current", "savings"]} width={280} height={160} locale="en-GB" {...props} />
  ),
});
