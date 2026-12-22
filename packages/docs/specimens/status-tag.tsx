import { StatusTag } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof StatusTag, "status" | "size" | "subtle" | "glyph" | "struck">;

export default defineSpecimen<P>({
  rows: "status",
  columns: "size",
  extras: { solid: { subtle: false }, "no glyph": { glyph: false }, struck: { struck: true } },
  render: (props) => <StatusTag {...props}>Checked</StatusTag>,
});
