import { Chip } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Chip, "size" | "defaultSelected" | "disabled">;

export default defineSpecimen<P>({
  columns: "size",
  extras: { selected: { defaultSelected: true }, disabled: { disabled: true } },
  render: (props) => <Chip {...props}>Unread</Chip>,
});
