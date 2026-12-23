import { AppShell, AppShellBanner, Banner, NavBar, NavItem, NavTree, Text } from "@handamade/psi-react";

/** A page that raises its own banner from inside itself. */
function Overview() {
  return (
    <>
      <AppShellBanner>
        <Banner variant="warning">Figures are an hour old.</Banner>
      </AppShellBanner>
      <Text as="h2" size={18} weight="medium">
        Overview
      </Text>
      <Text tone="secondary">The header, the sidebar and the frame share one theme.</Text>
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
