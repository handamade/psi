import { LineChart, type TimeSpan, type TypedTable } from "@handamade/psi-charts";

const HOUR = 3_600_000;
const openings = ["2026-03-06", "2026-03-09", "2026-03-10", "2026-03-11"].map((day) => Date.parse(`${day}T08:00Z`));

/** A share price by the hour while the exchange is open. On Tuesday the feed stopped at noon for two hours. */
const prices: TypedTable = {
  columns: [
    { key: "at", kind: "time", grain: "hour", timeZone: "Europe/London", showTimeZone: true },
    { key: "price", kind: "money", currency: "GBP" },
  ],
  rows: openings.flatMap((open, day) =>
    [0, 1, 2, 3, 4, 5, 6, 7, 8]
      .filter((hour) => !(day === 2 && (hour === 4 || hour === 5)))
      .map((hour) => ({ at: open + hour * HOUR, price: Math.round(2410 + 14 * day + 30 * Math.sin((day * 9 + hour) / 4)) })),
  ),
};

/** The nights and the weekend, from the close at 16:30. The app knows the exchange's hours; Psi does not. */
const closed: TimeSpan[] = openings.slice(1).map((open, i) => ({ from: openings[i]! + 8.5 * HOUR, to: open }));

export default function LineChartClosedHours() {
  return (
    <LineChart
      data={prices}
      label="Share price (London)"
      x="at"
      series={["price"]}
      valueRange="data"
      spacing="time"
      closed={closed}
      locale="en-GB"
    />
  );
}
