import { Segment, SegmentedControl } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof SegmentedControl, "size" | "fill">;

export default defineSpecimen<P>({
  columns: "size",
  extras: { fill: { fill: true } },
  render: (props) => {
    const control = (
      <SegmentedControl aria-label="View" value="list" onValueChange={() => {}} {...props}>
        <Segment value="list">List</Segment>
        <Segment value="board">Board</Segment>
        <Segment value="map" disabled>Map</Segment>
      </SegmentedControl>
    );
    // `fill` takes the width it is given, and a cell gives it none: so give it some.
    return props.fill ? <div style={{ inlineSize: 320 }}>{control}</div> : control;
  },
});
