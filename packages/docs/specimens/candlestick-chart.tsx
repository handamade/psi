import { CandlestickChart, type TypedTable, type WeeklyHours } from "@handamade/psi-charts";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof CandlestickChart, "view" | "defaultView" | "titleAs" | "spacing">;

/** Two weeks of trading: rises, falls, and a day that ended where it began. */
const data: TypedTable = {
  columns: [
    { key: "date", kind: "time", grain: "day" },
    ...["open", "high", "low", "close"].map((key) => ({ key, kind: "rate" as const, decimals: 2 })),
  ],
  rows: [
    { date: "2026-03-02", open: 24.1, high: 24.62, low: 23.96, close: 24.5 },
    { date: "2026-03-03", open: 24.5, high: 24.71, low: 24.2, close: 24.31 },
    { date: "2026-03-04", open: 24.31, high: 24.4, low: 23.7, close: 23.82 },
    { date: "2026-03-05", open: 23.82, high: 24.15, low: 23.6, close: 23.82 },
    { date: "2026-03-06", open: 23.82, high: 24.55, low: 23.78, close: 24.44 },
    { date: "2026-03-09", open: 24.44, high: 25.02, low: 24.36, close: 24.9 },
    { date: "2026-03-10", open: 24.9, high: 25.1, low: 24.63, close: 24.75 },
    { date: "2026-03-11", open: 24.75, high: 25.3, low: 24.7, close: 25.21 },
    { date: "2026-03-12", open: 25.21, high: 25.26, low: 24.8, close: 24.93 },
    { date: "2026-03-13", open: 24.93, high: 25.48, low: 24.88, close: 25.4 },
  ],
};
const weekends: WeeklyHours[] = [{ days: [6, 0] }];

export default defineSpecimen<P>({
  columns: "view",
  extras: { "days at their own date, without weekends": { spacing: "time" } },
  skip: [
    { prop: "defaultView", reason: "The view shown first, uncontrolled; `view` shows both." },
    { prop: "titleAs", reason: "The title's element, not a look." },
  ],
  render: (props) => (
    <CandlestickChart data={data} label="Share price" x="date" closed={props.spacing === "time" ? weekends : undefined} width={280} height={160} locale="en-GB" {...props} />
  ),
});
