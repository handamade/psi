import { Card, Text } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Card, "variant" | "hoverLift">;

export default defineSpecimen<P>({
  rows: "variant",
  extras: { "hover lift": { hoverLift: true } },
  render: (props) => (
    <div style={{ inlineSize: 240 }}>
      <Card {...props}>
        <Text weight="medium">Spring release</Text>
        <Text tone="secondary">New themes and two fixes.</Text>
      </Card>
    </div>
  ),
});
