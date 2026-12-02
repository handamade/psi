import { InlineAlert } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof InlineAlert, "variant" | "title">;

export default defineSpecimen<P>({
  rows: "variant",
  extras: { "no title": { title: undefined } },
  render: (props) => (
    <div style={{ inlineSize: 400 }}>
      <InlineAlert title="Title" {...props}>Your edits are not saved yet.</InlineAlert>
    </div>
  ),
});
