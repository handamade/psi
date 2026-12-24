import { Divider, Stack, Text } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Divider, "orientation">;

export default defineSpecimen<P>({
  rows: "orientation",
  render: (props) => (
    <div style={{ inlineSize: 160 }}>
      <Stack direction={props.orientation === "vertical" ? "row" : "column"} gap={8}>
        <Text>Draft</Text>
        <Divider {...props} />
        <Text>Sent</Text>
      </Stack>
    </div>
  ),
});
