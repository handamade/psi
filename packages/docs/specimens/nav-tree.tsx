import { Count, NavGroup, NavItem, NavTree } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen({
  render: () => (
    <div style={{ inlineSize: 240 }}>
      <NavTree aria-label="Example">
        <NavItem href="#" current>Introduction</NavItem>
        <NavGroup label="Components" open onOpenChange={() => {}}>
          <NavItem href="#" count={<Count value={4} />}>Button</NavItem>
          <NavItem href="#">Field</NavItem>
        </NavGroup>
      </NavTree>
    </div>
  ),
});
