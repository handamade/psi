import { Spinner } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Spinner, "size" | "label" | "announce" | "children">;

export default defineSpecimen<P>({
  columns: "size",
  extras: { "with text": { children: "Reading the card…" } },
  skip: [
    { prop: "label", reason: "Read by a screen reader, not shown." },
    { prop: "announce", reason: "Speech, not a look." },
  ],
  render: (props) => <Spinner announce={false} {...props} />,
});
