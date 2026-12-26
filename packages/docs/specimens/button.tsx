import { Button, IconPlus } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Button, "variant" | "size" | "type" | "disabled" | "busy" | "href" | "fill" | "iconStart" | "iconEnd" | "caption">;

export default defineSpecimen<P>({
  rows: "variant",
  columns: "size",
  extras: { disabled: { disabled: true }, busy: { busy: true }, link: { href: "#" }, "icon at the start": { iconStart: <IconPlus /> }, "icon at the end": { iconEnd: <IconPlus /> }, fill: { fill: true }, "two lines": { caption: "From" } },
  skip: [{ prop: "type", reason: "Form behaviour, not a look." }],
  render: (props) => <Button {...props}>Save</Button>,
});
