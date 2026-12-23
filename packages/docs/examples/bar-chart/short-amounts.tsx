import { BarChart, type TypedTable } from "@handamade/psi-charts";

/** Net position by currency, in the shorthand traders write. */
const positions: TypedTable = {
  columns: [
    { key: "currency", kind: "label" },
    { key: "net", kind: "count", notation: "short", signed: true },
  ],
  rows: [
    { currency: "EUR", net: 5000000 },
    { currency: "GBP", net: -2250000 },
    { currency: "JPY", net: 850000 },
    { currency: "CHF", net: -400000 },
    { currency: "AUD", net: 1750000 },
  ],
};

export default function BarChartShortAmounts() {
  return <BarChart data={positions} label="Net position" x="currency" series={["net"]} locale="en-GB" />;
}
