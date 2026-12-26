import { Card, CardAction, Link, Text } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Card, "variant" | "hoverLift" | "edge" | "selected" | "selectedMark">;

export default defineSpecimen<P>({
  rows: "variant",
  columns: "edge",
  extras: { "hover lift": { hoverLift: true }, selected: { selected: true }, "selected, no mark": { selected: true, selectedMark: false } },
  render: (props) => (
    <div style={{ inlineSize: 240 }}>
      <Card {...props}>
        <Text weight="medium">
          {props.selected ? (
            <CardAction href="#card">Spring release</CardAction>
          ) : props.hoverLift ? (
            <Link href="#card">Spring release</Link>
          ) : (
            "Spring release"
          )}
        </Text>
        <Text tone="secondary">New themes and two fixes.</Text>
      </Card>
    </div>
  ),
});
