import { LineChart, type TypedTable } from "@handamade/psi-charts";

const OPEN = Date.parse("2026-03-02T09:00Z");
const MINUTE = 60_000;

/** EUR/USD by the minute for an hour and a half. The axis fits the rate; it does not start at zero. */
const quotes: TypedTable = {
  columns: [
    { key: "at", kind: "time", grain: "minute", timeZone: "Europe/London" },
    { key: "eurusd", kind: "rate", decimals: 5 },
  ],
  rows: Array.from({ length: 90 }, (_, i) => ({
    at: OPEN + i * MINUTE,
    eurusd: 1.0842 + 0.0006 * Math.sin(i / 14) + 0.00015 * Math.sin(i / 2.3),
  })),
};

export default function LineChartIntraday() {
  return (
    <LineChart
      data={quotes}
      label="EUR/USD, 2 March (London)"
      x="at"
      series={["eurusd"]}
      labels={{ eurusd: "EUR/USD" }}
      locale="en-GB"
    />
  );
}
