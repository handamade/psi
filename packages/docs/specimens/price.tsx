import { Price } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Price, "size" | "move" | "stale" | "pipColor">;

export default defineSpecimen<P>({
  rows: "size",
  extras: { up: { move: "up" }, down: { move: "down" }, "out of date": { stale: true }, "pips in the text's color": { move: "up", pipColor: "text" } },
  render: (props) => <Price value="1.08512" decimals={5} {...props} />,
});
