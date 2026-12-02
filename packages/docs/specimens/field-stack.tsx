import { Field, FieldStack, Input } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof FieldStack, "labelPosition" | "gap">;

export default defineSpecimen<P>({
  rows: "labelPosition",
  columns: "gap",
  render: (props) => (
    <FieldStack {...props}>
      <Field label="Name">
        <Input />
      </Field>
      <Field label="Email">
        <Input type="email" />
      </Field>
    </FieldStack>
  ),
});
