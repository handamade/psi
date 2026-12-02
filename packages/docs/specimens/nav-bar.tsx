import { Button, NavBar } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

// No `fluid` extra: it differs from the default only above the container's maximum width,
// which a frame this narrow never reaches, so the wall would show two identical cells.
export default defineSpecimen({
  frame: true,
  render: () => (
    <NavBar brand={<strong>Acme</strong>} navLabel="Example" actions={<Button>Sign up</Button>}>
      <a href="#">Product</a>
      <a href="#">Pricing</a>
    </NavBar>
  ),
});
