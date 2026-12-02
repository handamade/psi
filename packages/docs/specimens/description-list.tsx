import { DescriptionItem, DescriptionList } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof DescriptionList, "layout" | "gap">;

export default defineSpecimen<P>({
  rows: "layout",
  columns: "gap",
  render: (props) => (
    <DescriptionList {...props}>
      <DescriptionItem term="Plan">Team</DescriptionItem>
      <DescriptionItem term="Seats">12</DescriptionItem>
    </DescriptionList>
  ),
});
