import { Select } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Select, "size" | "error" | "disabled">;

export default defineSpecimen<P>({
  columns: "size",
  extras: { error: { error: true }, disabled: { disabled: true } },
  render: (props) => (
    <div style={{ inlineSize: 160 }}>
      <Select aria-label="Region" {...props}>
        <option>Europe</option>
      </Select>
    </div>
  ),
});
