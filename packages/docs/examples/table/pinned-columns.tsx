import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
  type TableColumn,
} from "@handamade/psi-react";

const columns: TableColumn[] = [
  { id: "account", visible: true, width: 140, pinned: "start" },
  { id: "owner", visible: true, width: 160 },
  { id: "plan", visible: true, width: 160 },
  { id: "region", visible: true, width: 160 },
  { id: "renews", visible: true, width: 160 },
  { id: "seats", visible: false },
  { id: "total", visible: true, width: 160 },
];

const labels: Record<string, string> = {
  account: "Account",
  owner: "Owner",
  plan: "Plan",
  region: "Region",
  renews: "Renews",
  seats: "Seats",
  total: "Total",
};

const rows: Record<string, string>[] = [
  { account: "Aurora", owner: "Ana Ruiz", plan: "Annual", region: "eu-central", renews: "3 March", seats: "12", total: "1,440" },
  { account: "Birch", owner: "Omar Said", plan: "Monthly", region: "us-east", renews: "1 August", seats: "4", total: "56" },
  { account: "Cedar", owner: "Wei Lin", plan: "Annual", region: "ap-south", renews: "19 May", seats: "127", total: "15,240" },
];

export default function TablePinnedColumns() {
  const shown = columns.filter((c) => c.visible);
  return (
    <TableContainer aria-label="Accounts">
      <Table columns={columns} layout="fixed">
        <TableCaption>Accounts</TableCaption>
        <TableHead>
          <TableRow>
            {shown.map(({ id }) => (
              <TableHeaderCell key={id} numeric={id === "total"}>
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
