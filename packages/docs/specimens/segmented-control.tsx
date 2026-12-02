import { Segment, SegmentedControl } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof SegmentedControl, "size" | "fill">;

export default defineSpecimen<P>({
  columns: "size",
  extras: { fill: { fill: true } },
  render: (props) => (
    <SegmentedControl aria-label="View" value="list" onValueChange={() => {}} {...props}>
      <Segment value="list">List</Segment>
      <Segment value="board">Board</Segment>
      <Segment value="map" disabled>Map</Segment>
    </SegmentedControl>
  ),
});
