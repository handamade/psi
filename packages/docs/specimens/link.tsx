import { Link } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Link, "current">;

export default defineSpecimen<P>({
  extras: { current: { current: true } },
  render: (props) => <Link href="#" {...props}>Release notes</Link>,
});
