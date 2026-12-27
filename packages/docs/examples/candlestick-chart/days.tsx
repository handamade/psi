import { CandlestickChart, type TypedTable, type WeeklyHours } from "@handamade/psi-charts";

const DAY = 86_400_000;
const FIRST = Date.parse("2026-01-05");
const price = (day: number) => 24 + day / 40 + 1.1 * Math.sin(day / 9) + 0.5 * Math.sin(day / 1.9);

/** A share price for each weekday of thirteen weeks. On Good Friday the exchange was closed. */
const days: TypedTable = {
  columns: [
    { key: "date", kind: "time", grain: "day" },
    ...["open", "high", "low", "close"].map((key) => ({ key, kind: "rate" as const, decimals: 2 })),
  ],
  rows: Array.from({ length: 91 }, (_, day) => {
    const [open, close] = [price(day - 1), price(day)];
    return {
      date: new Date(FIRST + day * DAY).toISOString().slice(0, 10),
      open,
      high: Math.max(open, close) + 0.15 + 0.12 * Math.sin(day * 2.1),
      low: Math.min(open, close) - 0.15 - 0.12 * Math.cos(day * 1.3),
      close,
    };
  }).filter(({ date }, day) => day % 7 < 5 && date !== "2026-04-03"),
};

/** Friday stands beside Monday. Good Friday is not listed, so it stays a gap. */
const closed: WeeklyHours[] = [{ days: [6, 0] }];

export default function CandlestickChartDays() {
  return <CandlestickChart data={days} label="Share price" x="date" spacing="time" closed={closed} height={320} locale="en-GB" />;
}
