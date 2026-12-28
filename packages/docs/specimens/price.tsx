import { Price } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Price, "size" | "move" | "stale" | "pipColor">;

export default defineSpecimen<P>({
  rows: "size",
  extras: { up: { move: "up" }, down: { move: "down" }, "out of date": { stale: true }, "large digits in the text's color": { move: "up", pipColor: "text" } },
  skip: [{ prop: "pipColor", value: "price", reason: "Differs from the default in a buy or a sell button only." }],
  render: (props) => <Price value="1.08512" decimals={5} {...props} />,
});
