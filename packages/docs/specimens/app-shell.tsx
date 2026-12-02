import type { ComponentProps } from "react";
import { AppShell, NavBar, NavItem, NavTree, Text } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof AppShell, "sidebarOpen" | "sidebarMotion">;
const header: ComponentProps<typeof AppShell>["header"] = <NavBar fluid navLabel="Example" brand={<strong>Acme</strong>} />;

export default defineSpecimen<P>({
  frame: true,
  extras: { "sidebar closed": { sidebarOpen: false } },
  skip: [{ prop: "sidebarMotion", reason: "Motion only; both look the same at rest." }],
  render: (props) => (
    <AppShell
      {...props}
      style={{ blockSize: 240 }}
      header={header}
      sidebar={
        <NavTree aria-label="Workspace">
          <NavItem href="#" current>Overview</NavItem>
          <NavItem href="#">Reports</NavItem>
        </NavTree>
      }
    >
      <Text>Overview</Text>
    </AppShell>
  ),
});
