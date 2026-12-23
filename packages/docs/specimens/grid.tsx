import { Card, Grid } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Grid, "gap" | "stretch" | "as">;

export default defineSpecimen<P>({
  rows: "gap",
  extras: { stretch: { stretch: true } },
  skip: [{ prop: "as", reason: "The element, not a look." }],
  render: (props) => (
    <div style={{ inlineSize: 400 }}>
      <Grid minColumnWidth={100} {...props}>
        <Card>One</Card>
        <Card>Two</Card>
      </Grid>
    </div>
  ),
});
