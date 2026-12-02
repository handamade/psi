import { Panel, Text } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Panel, "padding">;

export default defineSpecimen<P>({
  columns: "padding",
  render: (props) => (
    <Panel {...props}>
      <Text>Next invoice on 1 March.</Text>
    </Panel>
  ),
});
