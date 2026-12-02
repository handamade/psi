import { Radio, RadioGroup } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof RadioGroup, "orientation" | "disabled">;

export default defineSpecimen<P>({
  rows: "orientation",
  extras: { disabled: { disabled: true } },
  render: (props) => (
    <RadioGroup aria-label="Plan" defaultValue="team" {...props}>
      <Radio value="solo">Solo</Radio>
      <Radio value="team">Team</Radio>
    </RadioGroup>
  ),
});
