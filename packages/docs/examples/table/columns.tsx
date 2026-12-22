import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@handamade/psi-react";

const groups = [
  { name: "Europe", rows: [["Aurora", "Annual", 12], ["Birch and Partners", "Monthly", 4]] },
  { name: "Asia", rows: [["Cedar", "Annual, renews in March", 1270]] },
] as const;

export default function TableColumns() {
  return (
    <div style={{ display: "grid", gap: 24, inlineSize: "100%" }}>
      {groups.map((group) => (
        <Table key={group.name} layout="fixed" size={32}>
          <TableCaption>{group.name}</TableCaption>
          <TableHead>
            <TableRow>
              <TableHeaderCell width="40%">Workspace</TableHeaderCell>
              <TableHeaderCell>Plan</TableHeaderCell>
              <TableHeaderCell width={96} numeric>
                Seats
              </TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {group.rows.map(([name, plan, seats]) => (
              <TableRow key={name}>
                <TableCell rowHeader>{name}</TableCell>
                <TableCell>{plan}</TableCell>
                <TableCell numeric>{seats}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ))}
    </div>
  );
}
