import type { ReactNode } from "react";
import { AppShell, SkipLink, ToastProvider, useAppShellSidebar } from "@handamade/psi-react";

import type { NavSection } from "../content/docs-nav";
import { SiteChrome } from "../chrome/SiteChrome";
import { AnnounceBridge } from "./AnnounceBridge";
import { DocsNav } from "./DocsNav";

export function DocsShell({
  nav,
  currentPath,
  children,
}: {
  nav?: NavSection[];
  currentPath: string;
  children: ReactNode;
}) {
  // Below 960px the sidebar starts closed and the Menu drawer brings it back.
  const { sidebarOpen, onSidebarOpenChange, expanded, toggle } = useAppShellSidebar();

  return (
    <ToastProvider placement="bottom-end">
      <AnnounceBridge />
      <AppShell
        className="docs-shell"
        skipLink={<SkipLink href="#main">Skip to content</SkipLink>}
        header={<SiteChrome currentPath={currentPath} surface="always" sidebar={nav && { open: expanded, onToggle: toggle, id: "docs-sidebar" }} />}
        sidebar={nav && <DocsNav nav={nav} currentPath={currentPath} />}
        sidebarId="docs-sidebar"
        sidebarOpen={sidebarOpen}
        onSidebarOpenChange={onSidebarOpenChange}
        mainId="main"
      >
        {children}
      </AppShell>
    </ToastProvider>
  );
}
