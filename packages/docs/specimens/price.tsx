import { Price } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Price, "size" | "move" | "stale">;

export default defineSpecimen<P>({
  rows: "size",
  extras: { up: { move: "up" }, down: { move: "down" }, "out of date": { stale: true } },
  render: (props) => <Price value="1.08512" decimals={5} {...props} />,
});
