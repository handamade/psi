import { useState } from "react";
import { AppShell, Button, NavBar, NavGroup, NavItem, NavTree, PageHeading, Stack, Text } from "@handamade/psi-react";

export default function AppShellBasic() {
  const [reports, setReports] = useState(true);
  return (
    <AppShell
      sidebarOpen
      style={{ height: 320 }}
      mainId="example-main"
      sidebarId="example-sidebar"
      header={<NavBar fluid navLabel="Example" brand={<strong>Acme</strong>} actions={<Button size={32}>Invite</Button>} />}
      sidebar={
        <NavTree aria-label="Workspace">
          <NavItem href="#" current>
            Overview
          </NavItem>
          <NavGroup label="Reports" open={reports} onOpenChange={setReports}>
            <NavItem href="#">Weekly</NavItem>
            <NavItem href="#">Monthly</NavItem>
          </NavGroup>
        </NavTree>
      }
    >
      <Stack gap={4}>
        <PageHeading>Overview</PageHeading>
        <Text tone="secondary">The sidebar and the page scroll on their own.</Text>
      </Stack>
    </AppShell>
  );
}
