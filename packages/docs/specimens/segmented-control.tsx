import { Segment, SegmentedControl } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof SegmentedControl, "size" | "fill" | "overflow">;

export default defineSpecimen<P>({
  columns: "size",
  extras: { fill: { fill: true }, "overflow menu": { overflow: "menu" } },
  render: (props) => {
    const control = (
      <SegmentedControl aria-label="View" value="list" onValueChange={() => {}} {...props}>
        <Segment value="list">List</Segment>
        <Segment value="board">Board</Segment>
        <Segment value="map" disabled>Map</Segment>
      </SegmentedControl>
    );
    // `fill` takes the width it is given, and a cell gives it none: so give it some.
    if (props.fill) return <div style={{ inlineSize: 320 }}>{control}</div>;
    // overflow="menu" takes its container's width too; a narrow one shows the More button (D170).
    return props.overflow === "menu" ? <div style={{ inlineSize: 160 }}>{control}</div> : control;
  },
});
