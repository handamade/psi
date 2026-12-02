import { Input } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Input, "size" | "type" | "error" | "disabled" | "defaultValue">;

export default defineSpecimen<P>({
  columns: "size",
  extras: { filled: { defaultValue: "Ada" }, error: { error: true }, disabled: { disabled: true } },
  skip: [{ prop: "type", reason: "The browser's own controls, not Psi's look." }],
  render: (props) => (
    <div style={{ inlineSize: 160 }}>
      <Input aria-label="Name" placeholder="Name" {...props} />
    </div>
  ),
});
