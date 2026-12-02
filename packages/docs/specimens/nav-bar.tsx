import { Button, NavBar } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof NavBar, "fluid">;

export default defineSpecimen<P>({
  frame: true,
  extras: { fluid: { fluid: true } },
  render: (props) => (
    <NavBar brand={<strong>Acme</strong>} navLabel="Example" actions={<Button>Sign up</Button>} {...props}>
      <a href="#">Product</a>
      <a href="#">Pricing</a>
    </NavBar>
  ),
});
