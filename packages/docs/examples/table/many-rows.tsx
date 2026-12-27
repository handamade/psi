import { memo, useMemo, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
  useFormat,
  type TableSortState,
} from "@handamade/psi-react";

const clients = ["Northwind", "Contoso", "Fabrikam", "Tailspin"];
const orders = new Map(
  Array.from({ length: 5000 }, (_, i) => {
    const id = `T-${1001 + i}`;
    return [id, { id, client: clients[i % 4], amount: ((i * 7919) % 900) + 100 }];
  }),
);

const OrderRow = memo(function OrderRow({ id }: { id: string }) {
  const { format } = useFormat();
  const order = orders.get(id)!;
  return (
    <TableRow>
      <TableCell rowHeader>{order.id}</TableCell>
      <TableCell>{order.client}</TableCell>
      <TableCell numeric>{format(order.amount, { kind: "count" })}</TableCell>
    </TableRow>
  );
});

export default function TableManyRows() {
  const [sort, setSort] = useState<TableSortState>({ key: "amount", direction: "desc" });
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const ids = useMemo(() => {
    const sign = sort.direction === "asc" ? 1 : -1;
    return [...orders.values()].sort((a, b) => sign * (a.amount - b.amount)).map((order) => order.id);
  }, [sort]);
  return (
    <TableContainer maxBlockSize={320} aria-label="Orders">
      <Table
        rows={ids}
        layout="fixed"
        stickyHeader
        sortable
        sort={sort}
        onSortChange={setSort}
        selectable
        selected={selected}
        onSelectionChange={setSelected}
      >
        <TableHead>
          <TableRow>
            <TableHeaderCell>Order</TableHeaderCell>
            <TableHeaderCell>Client</TableHeaderCell>
            <TableHeaderCell sortKey="amount" numeric>
              Amount
            </TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>{(id) => <OrderRow id={id} />}</TableBody>
      </Table>
    </TableContainer>
  );
}
