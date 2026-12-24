import { StatusTag } from "@handamade/psi-react";
import type { ComponentProps } from "react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof StatusTag, "size" | "subtle" | "glyph" | "struck"> & Pick<ComponentProps<typeof StatusTag>, "status">;

export default defineSpecimen<P>({
  rows: "status",
  columns: "size",
  extras: {
    solid: { status: "success", subtle: false },
    "no glyph": { status: "success", glyph: false },
    struck: { status: "success", struck: true },
  },
  render: (props) => <StatusTag {...props}>Checked</StatusTag>,
});
