import { useState } from "react";
import {
  DescriptionItem,
  DescriptionList,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@handamade/psi-react";

const orders = [
  { id: "A-104", workspace: "Aurora", seats: 12, contact: "Mira Holm", note: "Invoice yearly" },
  { id: "A-105", workspace: "Birch", seats: 4, contact: "Jon Abara", note: "Trial until March" },
  { id: "A-106", workspace: "Cedar", seats: 31, contact: "Ana Ruiz", note: "Two regions" },
];

export default function TableExpandable() {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set(["A-104"]));
  return (
    <Table expandable expanded={open} onExpandedChange={setOpen} aria-label="Orders">
      <TableHead>
        <TableRow>
          <TableHeaderCell>Order</TableHeaderCell>
          <TableHeaderCell>Workspace</TableHeaderCell>
          <TableHeaderCell numeric>Seats</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {orders.map((o) => (
          <TableRow
            key={o.id}
            rowId={o.id}
            detail={
              <DescriptionList>
                <DescriptionItem term="Contact">{o.contact}</DescriptionItem>
                <DescriptionItem term="Note">{o.note}</DescriptionItem>
              </DescriptionList>
            }
          >
            <TableCell rowHeader>{o.id}</TableCell>
            <TableCell>{o.workspace}</TableCell>
            <TableCell numeric>{o.seats}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
