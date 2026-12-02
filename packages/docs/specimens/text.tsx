import { Text } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Text, "as" | "size" | "weight" | "tone" | "struck">;

export default defineSpecimen<P>({
  rows: "weight",
  columns: "size",
  extras: { secondary: { tone: "secondary" }, struck: { struck: true } },
  skip: [{ prop: "as", reason: "The element, not a look." }],
  render: (props) => <Text {...props}>Themes resolve at build time.</Text>,
});
