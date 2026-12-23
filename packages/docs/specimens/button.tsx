import { Button } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Button, "variant" | "size" | "type" | "disabled" | "busy" | "href">;

export default defineSpecimen<P>({
  rows: "variant",
  columns: "size",
  extras: { disabled: { disabled: true }, busy: { busy: true }, link: { href: "#" } },
  skip: [{ prop: "type", reason: "Form behaviour, not a look." }],
  render: (props) => <Button {...props}>Save</Button>,
});
