import { Stack, Tag } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Stack, "align" | "gap" | "direction">;

export default defineSpecimen<P>({
  rows: "align",
  columns: "gap",
  extras: { row: { direction: "row" } },
  render: (props) => (
    <div style={{ inlineSize: 120 }}>
      <Stack {...props}>
        <Tag>One</Tag>
        <Tag>Second</Tag>
      </Stack>
    </div>
  ),
});
