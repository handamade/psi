import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeaderCell, TableRow } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Table, "size" | "layout">;

export default defineSpecimen<P>({
  columns: "size",
  extras: { "fixed layout": { layout: "fixed" } },
  render: (props) => (
    <Table {...props}>
      <TableCaption>Workspaces</TableCaption>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Name</TableHeaderCell>
          <TableHeaderCell numeric>Seats</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        <TableRow>
          <TableCell rowHeader>Aurora</TableCell>
          <TableCell numeric>12</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
});
