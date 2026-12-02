import { Skeleton } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Skeleton, "variant" | "size" | "lines">;

export default defineSpecimen<P>({
  rows: "variant",
  columns: "size",
  extras: { "three lines": { variant: "text", lines: 3 } },
  render: (props) => (
    <div style={{ inlineSize: 120 }}>
      <Skeleton {...props} />
    </div>
  ),
});
