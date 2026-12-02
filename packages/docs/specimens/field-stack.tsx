import { Field, FieldStack, Input } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof FieldStack, "labelPosition" | "gap">;

export default defineSpecimen<P>({
  // The stack stacks its start-labelled fields below 480px of its own width, so give it room.
  rows: "gap",
  columns: "labelPosition",
  render: (props) => (
    <div style={{ inlineSize: 520 }}>
      <FieldStack {...props}>
        <Field label="Name">
          <Input />
        </Field>
        <Field label="Email">
          <Input type="email" />
        </Field>
      </FieldStack>
    </div>
  ),
});
