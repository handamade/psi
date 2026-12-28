import { useState } from "react";
import { AppShell, Button, IconBlocks, IconButton, IconChartColumnBig, IconMenu, IconSettings, NavBar, NavGroup, NavItem, NavTree, PageHeading, SkipLink, useAppShellSidebar } from "@handamade/psi-react";

/** The frame of an app. The sidebar starts open in a wide window and closed in a
 * narrow one, and what a person chose in the wide one is kept. */
export function AppShellPattern() {
  const { sidebarOpen, onSidebarOpenChange, expanded, toggle } = useAppShellSidebar();
  const [group1Open, setGroup1Open] = useState(true);
  const [group2Open, setGroup2Open] = useState(true);
  return (
    <AppShell
      sidebarOpen={sidebarOpen}
      onSidebarOpenChange={onSidebarOpenChange}
      sidebarTheme="dark"
      skipLink={<SkipLink href="#main">Skip to content</SkipLink>}
      header={
        <NavBar
          fluid
          brand={
            <>
              <IconButton
                variant="ghost"
                size={32}
                aria-label="Menu"
                aria-expanded={expanded}
                aria-controls="sidebar"
                onClick={toggle}
              >
                <IconMenu />
              </IconButton>
              [product name]
            </>
          }
          actions={<Button variant="neutral" size={32}>[account]</Button>}
        />
      }
      sidebar={
        <NavTree aria-label="Main">
          <NavItem href="#overview" current icon={<IconChartColumnBig />}>Overview</NavItem>
          <NavGroup label="[group name]" icon={<IconBlocks />} open={group1Open} onOpenChange={setGroup1Open}>
            <NavItem href="#group-1-first">[page name]</NavItem>
            <NavItem href="#group-1-second">[page name]</NavItem>
          </NavGroup>
          <NavGroup label="[group name]" icon={<IconSettings />} open={group2Open} onOpenChange={setGroup2Open}>
            <NavItem href="#group-2-first">[page name]</NavItem>
            <NavItem href="#group-2-second">[page name]</NavItem>
          </NavGroup>
        </NavTree>
      }
    >
      <PageHeading>[page title]</PageHeading>
      [the page; it scrolls on its own]
    </AppShell>
  );
}
