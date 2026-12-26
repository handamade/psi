import { Button, NavBar } from "@handamade/psi-react";
import type { NavBarProps } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

// No `fluid` extra: it differs from the default only above the container's maximum width,
// which a frame this narrow never reaches, so the wall would show two identical cells.
export default defineSpecimen<NavBarProps>({
  frame: true,
  extras: { "linksAlign center": { linksAlign: "center" } },
  skip: [
    { prop: "surface", reason: "The difference shows only once a page has scrolled under the bar." },
    { prop: "hideLinksBelow", reason: "It follows the window's width, not the frame's: both would look the same here." },
  ],
  render: (props) => (
    <NavBar {...props} brand={<strong>Acme</strong>} navLabel="Example" actions={<Button>Sign up</Button>}>
      <a href="#" aria-current="page">Product</a>
      <a href="#">Pricing</a>
    </NavBar>
  ),
});
