import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { AppShell } from "./AppShell.js";
import type { AppShellProps } from "./AppShell.js";
import { useAppShellSidebar } from "./useAppShellSidebar.js";
import { SkipLink } from "../SkipLink/SkipLink.js";
import { NavBar } from "../NavBar/NavBar.js";
import { Button } from "../Button/Button.js";
import { Dialog } from "../Dialog/Dialog.js";
import { IconButton } from "../IconButton/IconButton.js";
import { IconActivity } from "../icons/IconActivity.js";
import { IconBlocks } from "../icons/IconBlocks.js";
import { IconMenu } from "../icons/IconMenu.js";
import { IconSearch } from "../icons/IconSearch.js";
import { IconSettings } from "../icons/IconSettings.js";
import { IconUser } from "../icons/IconUser.js";
import { Count } from "../Count/Count.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";
import { NavTree } from "../NavTree/NavTree.js";
import { NavGroup } from "../NavTree/NavGroup.js";
import { NavItem } from "../NavTree/NavItem.js";
import { PageHeading } from "../PageHeading/PageHeading.js";
import "./AppShell.stories.css";

/** D188 — what a closed sidebar leaves behind, and where an open one goes in a
 * narrow window. `useAppShellSidebar` holds the state. */
const meta: Meta<typeof AppShell> = {
  title: "Components/AppShell/Sidebar modes",
  component: AppShell,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="psi-story-app-root">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof AppShell>;

type Modes = Pick<AppShellProps, "sidebarCollapse" | "sidebarNarrow" | "sidebarMotion" | "frameTheme" | "sidebarOpen">;

function App({ defaultOpen, ...modes }: Modes & { defaultOpen?: boolean }) {
  const { expanded, toggle, ...sidebar } = useAppShellSidebar({ defaultOpen });
  const [reports, setReports] = useState(true);
  const [settings, setSettings] = useState(false);
  const [asking, setAsking] = useState(false);
  return (
    <AppShell
      {...sidebar}
      {...modes}
      skipLink={<SkipLink href="#main">Skip to content</SkipLink>}
      header={
        <NavBar
          fluid
          brandAlign="sidebar"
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
                <IconMenu size={16} />
              </IconButton>
              <a href="#overview">Acme</a>
            </>
          }
          actions={
            <Button variant="neutral" size={32}>
              Account
            </Button>
          }
        />
      }
      sidebar={
        <NavTree aria-label="Main">
          <NavItem href="#overview" icon={<IconSearch />}>
            Overview
          </NavItem>
          <NavItem href="#customers" icon={<IconUser />} count={<Count value={12} />}>
            Customers waiting for a first answer
          </NavItem>
          <NavGroup label="Reports" icon={<IconActivity />} open={reports} onOpenChange={setReports}>
            <NavItem href="#sales" current>
              Sales
            </NavItem>
            <NavItem href="#traffic">Traffic</NavItem>
          </NavGroup>
          <NavGroup label="Settings" icon={<IconSettings />} open={settings} onOpenChange={setSettings}>
            <NavItem href="#profile">Profile</NavItem>
          </NavGroup>
          <NavItem icon={<IconBlocks />}>
            <a
              href="#new"
              onClick={(event) => {
                event.preventDefault();
                // The dialog comes over the sidebar, which stays: without this
                // the shell takes the click for a followed link.
                event.stopPropagation();
                setAsking(true);
              }}
            >
              New project
            </a>
          </NavItem>
        </NavTree>
      }
    >
      <PageHeading>Sales</PageHeading>
      {Array.from({ length: 30 }, (_, i) => (
        <p key={i}>
          Row {i + 1} of a long page, with <a href={`#row-${i + 1}`}>a link to row {i + 1}</a>. Only main scrolls.
        </p>
      ))}
      <Dialog open={asking} onClose={() => setAsking(false)} title="New project">
        <Button onClick={() => setAsking(false)}>Create</Button>
      </Dialog>
    </AppShell>
  );
}

/** `sidebarCollapse="rail"`, closed: the icons stay, each name shows on hover
 * and on focus, and the group that holds the current page carries its mark. */
export const Rail: Story = { render: () => <App defaultOpen={false} sidebarCollapse="rail" /> };

/** An entry of the rail that opens a `Menu`: its items are no part of the rail. */
export const RailWithMenu: Story = {
  tags: ["no-vr"],
  render: function RailWithMenuStory() {
    const [open, setOpen] = useState(false);
    return (
      <AppShell
        sidebarCollapse="rail"
        sidebarOpen={false}
        onSidebarOpenChange={() => {}}
        sidebar={
          <NavTree aria-label="Main">
            <NavItem href="#overview" current icon={<IconSearch />}>
              Overview
            </NavItem>
            <li>
              <Menu
                open={open}
                onClose={() => setOpen(false)}
                trigger={
                  <button onClick={() => setOpen((on) => !on)}>
                    <span aria-hidden="true">
                      <IconSettings />
                    </span>
                    <span>More</span>
                  </button>
                }
              >
                <MenuItem onSelect={() => {}}>
                  <IconUser />
                  <span>Rename the project</span>
                </MenuItem>
              </Menu>
            </li>
          </NavTree>
        }
      >
        <PageHeading>Overview</PageHeading>
      </AppShell>
    );
  },
};

/** The rail in a frame theme. */
export const RailInFrame: Story = {
  render: () => <App defaultOpen={false} sidebarCollapse="rail" frameTheme="dark" />,
};

/** The rail with `sidebarMotion="slide"`. Closed, it looks exactly like Rail. */
export const RailSliding: Story = {
  tags: ["no-vr"],
  render: () => <App defaultOpen={false} sidebarCollapse="rail" sidebarMotion="slide" />,
};

/** `sidebarNarrow="overlay"`: in a window narrower than 960px Menu lays the
 * sidebar over the page. In a wider one it is an ordinary column. */
export const Overlay: Story = { tags: ["no-vr"], render: () => <App sidebarNarrow="overlay" /> };

/** Both modes at once, sliding: icons on a desktop, over the page on a phone. */
export const Both: Story = {
  tags: ["no-vr"],
  render: () => <App sidebarCollapse="rail" sidebarNarrow="overlay" sidebarMotion="slide" />,
};

/** Neither mode, below 960px too: the sidebar is a column when Menu opens it. */
export const Plain: Story = { tags: ["no-vr"], render: () => <App /> };

function Served(modes: Modes) {
  const box = useRef<HTMLDivElement>(null);
  const [app] = useState(() => <App {...modes} />);
  const [html] = useState(() => renderToString(app));
  useEffect(() => {
    let root: ReturnType<typeof hydrateRoot> | undefined;
    const start = () => {
      root ??= hydrateRoot(box.current!, app);
    };
    window.addEventListener("psi-hydrate", start);
    return () => {
      window.removeEventListener("psi-hydrate", start);
      setTimeout(() => root?.unmount());
    };
  }, [app]);
  return <div ref={box} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** The HTML a server sends, until a `psi-hydrate` event on the window lets React
 * take it over: in a narrow window it has no sidebar from the first paint. */
export const FirstPaint: Story = { tags: ["no-vr"], render: () => <Served /> };

/** The same with both modes. */
export const FirstPaintBoth: Story = {
  tags: ["no-vr"],
  render: () => <Served sidebarCollapse="rail" sidebarNarrow="overlay" sidebarMotion="slide" />,
};

/** The same in an app that says `sidebarOpen` itself: as it always was. */
export const FirstPaintOpen: Story = { tags: ["no-vr"], render: () => <Served sidebarOpen /> };

/* A router in ten lines, so the recipe below is the App frame guide's. */
const subscribe = (tell: () => void) => {
  window.addEventListener("popstate", tell);
  return () => window.removeEventListener("popstate", tell);
};
const go = (page: string) => {
  window.history.pushState({ key: Math.random().toString(36).slice(2), page }, "");
  window.dispatchEvent(new PopStateEvent("popstate"));
};
const useLocation = () => ({
  key: useSyncExternalStore(subscribe, () => (window.history.state?.key as string | undefined) ?? "default"),
  page: useSyncExternalStore(subscribe, () => (window.history.state?.page as string | undefined) ?? "list"),
});

const positions = new Map<string, number>();

function RestoreMainScroll() {
  const { key } = useLocation();
  useLayoutEffect(() => {
    const main = document.getElementById("main")!;
    main.scrollTop = positions.get(key) ?? 0;
    const save = () => positions.set(key, main.scrollTop);
    main.addEventListener("scroll", save, { passive: true });
    return () => main.removeEventListener("scroll", save);
  }, [key]);
  return null;
}

/** The App frame guide's recipe for the back button: `main` goes back to where
 * it was, and a new page starts at its top. */
export const BackButton: Story = {
  tags: ["no-vr"],
  render: function BackButtonStory() {
    const { page } = useLocation();
    return (
      <AppShell>
        <PageHeading>{page === "list" ? "Orders" : page}</PageHeading>
        {Array.from({ length: 60 }, (_, i) => (
          <p key={i}>
            <Button variant="ghost" onClick={() => go(`Order ${i + 1}`)}>
              Order {i + 1}
            </Button>
          </p>
        ))}
        <RestoreMainScroll />
      </AppShell>
    );
  },
};
