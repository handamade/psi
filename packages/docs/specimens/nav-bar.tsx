import { Button, NavBar } from "@handamade/psi-react";
import type { NavBarProps } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

// No `fluid` extra: it differs from the default only above the container's maximum width,
// which a frame this narrow never reaches, so the wall would show two identical cells.
export default defineSpecimen<NavBarProps>({
  frame: true,
  extras: { "linksAlign center": { linksAlign: "center" } },
  skip: [{ prop: "surface", reason: "The difference shows only once a page has scrolled under the bar." }],
  render: (props) => (
    <NavBar {...props} brand={<strong>Acme</strong>} navLabel="Example" actions={<Button>Sign up</Button>}>
      <a href="#">Product</a>
      <a href="#">Pricing</a>
    </NavBar>
  ),
});
