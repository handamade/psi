import { useState } from "react";
import {
  Button,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
  useFormat,
  type TableSortState,
} from "@handamade/psi-react";

const orders = [
  { id: "T-1041", client: "Northwind", amount: 1200 },
  { id: "T-1042", client: "Contoso", amount: 340 },
  { id: "T-1043", client: "Fabrikam", amount: 2750 },
  { id: "T-1044", client: "Tailspin", amount: 90 },
];

export default function TableArrowKeys() {
  const { format } = useFormat();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [sort, setSort] = useState<TableSortState>({ key: "amount", direction: "desc" });
  const [open, setOpen] = useState(orders);
  const rows = [...open].sort((a, b) => (sort.direction === "asc" ? a.amount - b.amount : b.amount - a.amount));
  return (
    <TableContainer maxBlockSize={280}>
      <Table
        grid
        stickyHeader
        selectable
        selected={selected}
        onSelectionChange={setSelected}
        sortable
        sort={sort}
        onSortChange={setSort}
      >
        <TableCaption>Open orders</TableCaption>
        <TableHead>
          <TableRow>
            <TableHeaderCell>Order</TableHeaderCell>
            <TableHeaderCell>Client</TableHeaderCell>
            <TableHeaderCell sortKey="amount" numeric>
              Amount
            </TableHeaderCell>
            <TableHeaderCell>Action</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((order) => (
            <TableRow key={order.id} rowId={order.id}>
              <TableCell rowHeader>{order.id}</TableCell>
              <TableCell>{order.client}</TableCell>
              <TableCell numeric>{format(order.amount, { kind: "count" })}</TableCell>
              <TableCell>
                <Button
                  size={24}
                  variant="neutral"
                  aria-label={`Fill ${order.id}`}
                  onClick={() => setOpen((all) => all.filter((o) => o.id !== order.id))}
                >
                  Fill
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
