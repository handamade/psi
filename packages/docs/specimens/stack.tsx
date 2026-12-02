import { Stack, Tag } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Stack, "align" | "gap">;

export default defineSpecimen<P>({
  rows: "align",
  columns: "gap",
  render: (props) => (
    <div style={{ inlineSize: 120 }}>
      <Stack {...props}>
        <Tag>One</Tag>
        <Tag>Second</Tag>
      </Stack>
    </div>
  ),
});
