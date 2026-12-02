import { Field, Input } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Field, "labelPosition" | "controlWidth" | "error" | "required" | "description">;

export default defineSpecimen<P>({
  rows: "labelPosition",
  columns: "controlWidth",
  extras: {
    description: { description: "We only send receipts." },
    error: { error: "Enter an address with an @." },
    required: { required: true },
  },
  render: (props) => (
    <Field label="Email" {...props}>
      <Input type="email" />
    </Field>
  ),
});
