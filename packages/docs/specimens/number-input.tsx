import { NumberInput } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof NumberInput, "size" | "grouping" | "error" | "disabled">;

export default defineSpecimen<P>({
  columns: "size",
  extras: { error: { error: true }, disabled: { disabled: true } },
  skip: [{ prop: "grouping", reason: "Changes the text, not the look." }],
  render: (props) => (
    <div style={{ inlineSize: 160 }}>
      <NumberInput aria-label="Budget" locale="en" unit="EUR" fractionDigits={2} defaultValue="1250" {...props} />
    </div>
  ),
});
