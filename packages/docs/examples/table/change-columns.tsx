import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
  type TableColumn,
} from "@handamade/psi-react";

const start: TableColumn[] = [
  { id: "account", visible: true, width: 160 },
  { id: "owner", visible: true, width: 144 },
  { id: "region", visible: true, width: 144 },
  { id: "total", visible: true, width: 128 },
];

const labels: Record<string, string> = { account: "Account", owner: "Owner", region: "Region", total: "Total" };

const rows: Record<string, string>[] = [
  { account: "Aurora", owner: "Ana Ruiz", region: "eu-central", total: "1,440" },
  { account: "Birch", owner: "Omar Said", region: "us-east", total: "56" },
  { account: "Cedar", owner: "Wei Lin", region: "ap-south", total: "15,240" },
];

export default function TableChangeColumns() {
  // Keep it where you keep a person's other choices, and it is there next time.
  const [columns, setColumns] = useState(start);
  const shown = columns.filter((c) => c.visible);
  return (
    <TableContainer aria-label="Accounts by region">
      <Table columns={columns} onColumnsChange={setColumns} resizableColumns movableColumns>
        <TableHead>
          <TableRow>
            {shown.map(({ id }) => (
              <TableHeaderCell key={id} minWidth={96} numeric={id === "total"}>
                {labels[id]}
              </TableHeaderCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.account}>
              {shown.map(({ id }) => (
                <TableCell key={id} rowHeader={id === "account"} numeric={id === "total"}>
                  {row[id]}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
