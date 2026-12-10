import { Split, SplitPane, Text } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Split, "orientation">;

export default defineSpecimen<P>({
  columns: "orientation",
  render: (props) => (
    <div style={{ blockSize: 160, inlineSize: 240 }}>
      <Split label={`Resize ${props.orientation} panes`} {...props}>
        <SplitPane label={`${props.orientation} first`}><Text>First</Text></SplitPane>
        <SplitPane label={`${props.orientation} second`}><Text>Second</Text></SplitPane>
      </Split>
    </div>
  ),
});
