import { Button, Input, Toolbar } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Toolbar, "align" | "gap" | "as">;

export default defineSpecimen<P>({
  rows: "align",
  columns: "gap",
  skip: [{ prop: "as", reason: "The element, not a look." }],
  render: (props) => (
    <Toolbar {...props}>
      <Input aria-label="Search" placeholder="Search" />
      <Button size={40}>Filter</Button>
    </Toolbar>
  ),
});
