import { Button, Field, Input, Toolbar } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Toolbar, "align" | "gap" | "as">;

export default defineSpecimen<P>({
  rows: "align",
  columns: "gap",
  skip: [{ prop: "as", reason: "The element, not a look." }],
  render: (props) => {
    // `start` and `end` are for a row of Fields with visible labels: a button drops by
    // one label line onto the control line. Bare controls would make them look broken.
    const labelled = props.align === "start" || props.align === "end";
    return (
      <Toolbar {...props}>
        {labelled ? (
          <Field label="Search" description={props.align === "start" ? "Name or email" : undefined}>
            <Input placeholder="Search" />
          </Field>
        ) : (
          <Input aria-label="Search" placeholder="Search" />
        )}
        <Button size={32}>Filter</Button>
      </Toolbar>
    );
  },
});
