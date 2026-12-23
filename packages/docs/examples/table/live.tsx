import { useState } from "react";
import {
  Button,
  Stack,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  useFormat,
} from "@handamade/psi-react";

const start = [
  { pair: "EUR/USD", side: "Buy", rate: 1.08423, change: 0.12, filled: 0.72 },
  { pair: "GBP/USD", side: "Sell", rate: 1.27108, change: -0.31, filled: 0.35 },
  { pair: "EUR/GBP", side: "Buy", rate: 0.85298, change: 0.04, filled: 1 },
];

export default function TableLive() {
  const { format } = useFormat();
  const [quotes, setQuotes] = useState(start);
  // Stands in for a price feed.
  const move = () =>
    setQuotes((all) =>
      all.map((q) => {
        const by = Math.round((Math.random() - 0.5) * 40) / 100_000;
        return { ...q, rate: q.rate + by, change: q.change + (by / q.rate) * 100 };
      }),
    );
  return (
    <Stack gap={16} align="start">
      <Table size={32}>
        <TableCaption>Quotes</TableCaption>
        <TableHead>
          <TableRow>
            <TableHeaderCell>Pair</TableHeaderCell>
            <TableHeaderCell>Side</TableHeaderCell>
            <TableHeaderCell numeric>Rate</TableHeaderCell>
            <TableHeaderCell numeric>Change</TableHeaderCell>
            <TableHeaderCell numeric>Filled</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {quotes.map((q) => (
            <TableRow key={q.pair}>
              <TableCell rowHeader>{q.pair}</TableCell>
              <TableCell tone={q.side === "Buy" ? "buy" : "sell"}>{q.side}</TableCell>
              <TableCell numeric flash={q.rate}>
                {format(q.rate, { kind: "rate", decimals: 5 })}
              </TableCell>
              <TableCell numeric tone={q.change < 0 ? "down" : "up"}>
                {q.change < 0 ? "▼" : "▲"} {format(q.change, { kind: "percent", decimals: 2, signed: true })}
              </TableCell>
              <TableCell numeric bar={q.filled}>
                {format(q.filled * 100, { kind: "percent", decimals: 0 })}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Button size={32} variant="neutral-subtle" onClick={move}>
        Move the prices
      </Button>
    </Stack>
  );
}
