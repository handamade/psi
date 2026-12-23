import type { ComponentProps } from "react";
import { AppShell, IconActivity, IconSearch, NavBar, NavItem, NavTree, Text } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof AppShell, "sidebarOpen" | "sidebarMotion" | "sidebarCollapse" | "sidebarNarrow">;
const header: ComponentProps<typeof AppShell>["header"] = <NavBar fluid navLabel="Example" brand={<strong>Acme</strong>} />;

export default defineSpecimen<P>({
  frame: true,
  extras: {
    "sidebar closed": { sidebarOpen: false },
    "sidebar closed to a rail": { sidebarOpen: false, sidebarCollapse: "rail" },
  },
  skip: [
    { prop: "sidebarMotion", reason: "Motion only; both look the same at rest." },
    { prop: "sidebarNarrow", reason: "Shows in a window narrower than 960px, over the whole of it." },
  ],
  render: (props) => (
    <AppShell
      sidebarOpen
      onSidebarOpenChange={() => {}}
      {...props}
      style={{ blockSize: 240 }}
      header={header}
      sidebar={
        <NavTree aria-label="Workspace">
          <NavItem href="#" current icon={<IconSearch />}>Overview</NavItem>
          <NavItem href="#" icon={<IconActivity />}>Reports</NavItem>
        </NavTree>
      }
    >
      <Text>Overview</Text>
    </AppShell>
  ),
});
