import { IconButton, IconEdit } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof IconButton, "variant" | "size" | "disabled" | "busy">;

export default defineSpecimen<P>({
  rows: "variant",
  columns: "size",
  extras: { disabled: { disabled: true }, busy: { busy: true } },
  render: (props) => (
    <IconButton aria-label="Edit" {...props}>
      <IconEdit aria-hidden="true" />
    </IconButton>
  ),
});
