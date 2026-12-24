import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@handamade/psi-react";
import type { TableSortState } from "@handamade/psi-react";

const rows = [
  { workspace: "Aurora", region: "eu-central", seats: 12 },
  { workspace: "Birch", region: "us-east", seats: 4 },
  { workspace: "Cedar", region: "eu-central", seats: 31 },
  { workspace: "Dune", region: "us-east", seats: 9 },
];

const compare = (a: string | number, b: string | number) =>
  typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b));

export default function TableSorting() {
  const [sorts, setSorts] = useState<TableSortState[]>([
    { key: "region", direction: "asc" },
    { key: "seats", direction: "desc" },
  ]);
  const sorted = [...rows].sort((a, b) => {
    for (const { key, direction } of sorts) {
      const by = compare(a[key as keyof typeof a], b[key as keyof typeof b]);
      if (by !== 0) return direction === "asc" ? by : -by;
    }
    return 0;
  });
  return (
    <Table sortable sorts={sorts} onSortsChange={setSorts} aria-label="Workspaces">
      <TableHead>
        <TableRow>
          <TableHeaderCell sortKey="workspace">Workspace</TableHeaderCell>
          <TableHeaderCell sortKey="region">Region</TableHeaderCell>
          <TableHeaderCell sortKey="seats" sortDirections={["desc", "asc"]} numeric>Seats</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {sorted.map((r) => (
          <TableRow key={r.workspace}>
            <TableCell rowHeader>{r.workspace}</TableCell>
            <TableCell>{r.region}</TableCell>
            <TableCell numeric>{r.seats}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
