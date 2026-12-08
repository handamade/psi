import { Meter } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Meter, "kind">;

export default defineSpecimen<P>({
  rows: "kind",
  render: (props) => <Meter label="Groceries" value={460} max={500} valueText="€460 of €500" {...props} />,
});
