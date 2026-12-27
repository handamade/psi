import { LineChart, type TypedTable, type WeeklyHours } from "@handamade/psi-charts";

const DAY = 86_400_000;
const FIRST = Date.parse("2026-03-02");

/** A price for each weekday of eight weeks. On Good Friday and Easter Monday the exchange was closed. */
const prices: TypedTable = {
  columns: [
    { key: "date", kind: "time", grain: "day" },
    { key: "price", kind: "money", currency: "GBP" },
  ],
  rows: Array.from({ length: 56 }, (_, day) => ({
    date: new Date(FIRST + day * DAY).toISOString().slice(0, 10),
    price: Math.round(2410 + 2 * day + 45 * Math.sin(day / 6) + 14 * Math.sin(day / 1.7)),
  })).filter(({ date }, day) => day % 7 < 5 && date !== "2026-04-03" && date !== "2026-04-06"),
};

/** Friday stands beside Monday. The two holidays are not listed, so they stay a gap; { from: "2026-04-03", to: "2026-04-04" } would leave out the first. */
const closed: WeeklyHours[] = [{ days: [6, 0] }];

export default function LineChartWithoutWeekends() {
  return (
    <LineChart data={prices} label="Share price" x="date" series={["price"]} valueRange="data" spacing="time" closed={closed} locale="en-GB" />
  );
}
