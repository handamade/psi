import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  useFormat,
} from "@handamade/psi-react";

const quotes = [
  { pair: "EUR/USD", at: "2026-03-02T09:31:04Z", rate: 1.08423, change: 0.12, amount: 5000000 },
  { pair: "GBP/USD", at: "2026-03-02T09:31:02Z", rate: 1.27108, change: -0.31, amount: -250000 },
  { pair: "EUR/GBP", at: "2026-03-02T09:30:58Z", rate: 0.85298, change: null, amount: null },
];

export default function TableFormats() {
  const { format } = useFormat();
  return (
    <Table>
      <TableCaption>Quotes</TableCaption>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Pair</TableHeaderCell>
          <TableHeaderCell>Time (UTC)</TableHeaderCell>
          <TableHeaderCell numeric>Rate</TableHeaderCell>
          <TableHeaderCell numeric>Change</TableHeaderCell>
          <TableHeaderCell numeric>Position</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {quotes.map((q) => (
          <TableRow key={q.pair}>
            <TableCell rowHeader>{q.pair}</TableCell>
            <TableCell>{format(q.at, { kind: "time" })}</TableCell>
            <TableCell numeric>{format(q.rate, { kind: "rate", decimals: 5 })}</TableCell>
            <TableCell numeric>{format(q.change, { kind: "percent", decimals: 2, signed: true })}</TableCell>
            <TableCell numeric>{format(q.amount, { kind: "count", notation: "short", signed: true })}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
