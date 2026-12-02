import { Checkbox } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Checkbox, "defaultChecked" | "indeterminate" | "disabled">;

export default defineSpecimen<P>({
  // `indeterminate` is a DOM property, so it needs JavaScript to show.
  hydrate: true,
  extras: {
    checked: { defaultChecked: true },
    indeterminate: { indeterminate: true },
    disabled: { disabled: true },
  },
  render: (props) => <Checkbox {...props}>Email me</Checkbox>,
});
