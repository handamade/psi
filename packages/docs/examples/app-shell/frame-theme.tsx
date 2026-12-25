import { AppShell, AppShellBanner, Banner, NavBar, NavItem, NavTree, PageHeading, Stack, Text } from "@handamade/psi-react";

/** A page that raises its own banner from inside itself. */
function Overview() {
  return (
    <>
      <AppShellBanner>
        <Banner variant="warning">Figures are an hour old.</Banner>
      </AppShellBanner>
      <Stack gap={4}>
        <PageHeading>Overview</PageHeading>
        <Text tone="secondary">The header, the sidebar and the frame share one theme.</Text>
      </Stack>
    </>
  );
}

export default function AppShellFrameTheme() {
  return (
    <AppShell
      frameTheme="dark"
      sidebarOpen
      style={{ height: 320 }}
      mainId="example-frame-main"
      sidebarId="example-frame-sidebar"
      header={<NavBar fluid navLabel="Example" brand={<strong>Acme</strong>} />}
      sidebar={
        <NavTree aria-label="Workspace">
          <NavItem href="#" current>
            Overview
          </NavItem>
          <NavItem href="#">Reports</NavItem>
        </NavTree>
      }
    >
      <Overview />
    </AppShell>
  );
}
