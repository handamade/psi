import { CopyButton } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof CopyButton, "variant" | "size">;

export default defineSpecimen<P>({
  rows: "variant",
  columns: "size",
  render: (props) => <CopyButton value="psi" {...props} />,
});
