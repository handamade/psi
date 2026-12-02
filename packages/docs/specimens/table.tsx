import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeaderCell, TableRow } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Table, "size">;

export default defineSpecimen<P>({
  columns: "size",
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
