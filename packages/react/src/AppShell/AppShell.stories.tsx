import { useEffect, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { AppShell } from "./AppShell.js";
import { AppShellBanner } from "./AppShellBanner.js";
import { SkipLink } from "../SkipLink/SkipLink.js";
import { NavBar } from "../NavBar/NavBar.js";
import { Button } from "../Button/Button.js";
import { IconButton } from "../IconButton/IconButton.js";
import { IconMenu } from "../icons/IconMenu.js";
import { IconSettings } from "../icons/IconSettings.js";
import { IconUser } from "../icons/IconUser.js";
import { IconSearch } from "../icons/IconSearch.js";
import { Banner } from "../Banner/Banner.js";
import { NavTree } from "../NavTree/NavTree.js";
import { NavGroup } from "../NavTree/NavGroup.js";
import { NavItem } from "../NavTree/NavItem.js";
import { PageHeading } from "../PageHeading/PageHeading.js";
import { Table } from "../Table/Table.js";
import { TableBody } from "../Table/TableBody.js";
import { TableCell } from "../Table/TableCell.js";
import { TableHead } from "../Table/TableHead.js";
import { TableHeaderCell } from "../Table/TableHeaderCell.js";
import { TableRow } from "../Table/TableRow.js";
import "./AppShell.stories.css";

/** D88 — the frame of an application: a header row over a sidebar and a
 * `main` that each scroll on their own, so nothing hides under the header.
 * Press Tab for the skip link; Enter lands focus in `main`. */
const meta: Meta<typeof AppShell> = {
  title: "Components/AppShell",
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

/** The Menu toggle, the groups and the open state are the story's: AppShell
 * and NavGroup are controlled. Links use `#` fragments so a click never
 * leaves the story. */
function Demo({
  initialOpen,
  shellStyle,
  headerProps,
  headerText,
  banner,
  plainSidebar,
  brandAligned,
  sidebarMotion,
  frameTheme,
  pageBanners,
  stickyBanner,
  pageMaxWidth,
}: {
  initialOpen: boolean;
  /** D213: the banners stay while the page scrolls. */
  stickyBanner?: boolean;
  /** D213: the page's largest width. */
  pageMaxWidth?: number;
  /** D185: one theme for the header, the sidebar and the frame. */
  frameTheme?: string;
  /** D185: what the page raises from inside itself. */
  pageBanners?: ReactNode;
  /** D142: the sidebar's open and close. */
  sidebarMotion?: "instant" | "slide";
  shellStyle?: CSSProperties;
  headerProps?: HTMLAttributes<HTMLElement> & { "data-psi-theme"?: string };
  headerText?: string;
  banner?: ReactNode;
  /** Leave the sidebar on the page's theme, where a line sets it apart (D114). */
  plainSidebar?: boolean;
  /** D140: an icon Menu toggle and a brand that line up with the sidebar, and
   * icons on the sidebar's entries. */
  brandAligned?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const [reports, setReports] = useState(true);
  const [settings, setSettings] = useState(false);
  return (
    <AppShell
      sidebarOpen={open}
      sidebarMotion={sidebarMotion}
      frameTheme={frameTheme}
      sidebarTheme={plainSidebar || frameTheme ? undefined : "dark"}
      style={shellStyle}
      banner={banner}
      stickyBanner={stickyBanner}
      pageMaxWidth={pageMaxWidth}
      skipLink={<SkipLink href="#main">Skip to content</SkipLink>}
      header={
        <NavBar
          fluid
          brandAlign={brandAligned ? "sidebar" : undefined}
          {...headerProps}
          brand={
            brandAligned ? (
              <>
                <IconButton
                  variant="ghost"
                  size={32}
                  aria-label="Menu"
                  aria-expanded={open}
                  aria-controls="sidebar"
                  onClick={() => setOpen((o) => !o)}
                >
                  <IconMenu size={16} />
                </IconButton>
                <a href="#overview">Acme</a>
              </>
            ) : (
            <>
              <Button
                variant="ghost"
                size={32}
                aria-expanded={open}
                aria-controls="sidebar"
                onClick={() => setOpen((o) => !o)}
              >
                Menu
              </Button>
              <a href="#overview">Acme</a>
            </>
            )
          }
          actions={
            <>
              {headerText && <span>{headerText}</span>}
              <Button variant="neutral" size={32}>
                Account
              </Button>
            </>
          }
        />
      }
      sidebar={
        <NavTree aria-label="Main">
          <NavItem icon={brandAligned ? <IconSearch /> : undefined}>
            <a href="#overview">Overview</a>
          </NavItem>
          <NavGroup
            label="Reports"
            icon={brandAligned ? <IconUser /> : undefined}
            open={reports}
            onOpenChange={setReports}
          >
            <NavItem>
              <a href="#sales" aria-current="page">
                Sales
              </a>
            </NavItem>
            <NavItem>
              <a href="#traffic">Traffic</a>
            </NavItem>
          </NavGroup>
          <NavGroup
            label="Settings"
            icon={brandAligned ? <IconSettings /> : undefined}
            open={settings}
            onOpenChange={setSettings}
          >
            <NavItem>
              <a href="#profile">Profile</a>
            </NavItem>
            <NavItem>
              <a href="#billing">Billing</a>
            </NavItem>
          </NavGroup>
        </NavTree>
      }
    >
      {pageBanners}
      <PageHeading>Sales</PageHeading>
      {Array.from({ length: 40 }, (_, i) => (
        <p key={i}>
          Row {i + 1} of a long page, with <a href={`#row-${i + 1}`}>a link to row {i + 1}</a>. Only main scrolls.
        </p>
      ))}
    </AppShell>
  );
}

/** Open: a dark sidebar inside the light page, and a long `main` that scrolls
 * on its own under a header that stays put. */
export const Default: Story = { render: () => <Demo initialOpen /> };

/** Closed: the sidebar is `hidden`, not narrowed; `main` takes the full width
 * and the Menu toggle reads `aria-expanded="false"`. */
export const SidebarClosed: Story = { render: () => <Demo initialOpen={false} /> };

/** D110 — what a theme file sets, written inline so the story shows it. The
 * root's colour is the `dark` theme's `bgPrimary`: no `var()` reaches a sub-theme
 * from the page's scope. app-shell.interaction.spec.ts fails if the two drift. */
const frameStyle = {
  "--psi-app-shell-bg": "oklch(0.15 0.01 250)",
  "--psi-app-shell-main-bg": "var(--psi-bg-primary)",
  "--psi-app-shell-main-radius": "var(--psi-radius-12)",
} as CSSProperties;

const frameHeader = {
  "data-psi-theme": "dark",
  style: {
    "--psi-navbar-bg": "var(--psi-bg-primary)",
    "--psi-navbar-border-width": "0",
  } as CSSProperties,
};

/** One dark theme over the header and the sidebar, with no line between them,
 * and `main` a surface with a rounded top-start corner beside them. Plain text in
 * the header takes the dark theme's foreground, not the page's (D111). */
export const Frame: Story = {
  render: () => (
    <Demo initialOpen shellStyle={frameStyle} headerProps={frameHeader} headerText="Signed in as Ada" />
  ),
};

/** D140 — `brandAlign="sidebar"` on the `NavBar`: the Menu toggle's icon sits
 * on the sidebar's icon column and the brand spans the sidebar's width, under
 * the header's own dark theme. The header reads the page's sidebar width
 * through the sub-theme (D139). */
export const BrandAligned: Story = {
  render: () => (
    <Demo initialOpen brandAligned shellStyle={frameStyle} headerProps={frameHeader} headerText="Signed in as Ada" />
  ),
};

/** With the sidebar closed the corner squares: it would be a notch against the
 * viewport's edge. */
export const FrameSidebarClosed: Story = {
  render: () => (
    <Demo initialOpen={false} shellStyle={frameStyle} headerProps={frameHeader} headerText="Signed in as Ada" />
  ),
};

/** D113 — a page banner passed to `banner`: edge to edge above the page, which
 * starts one block padding below it. The banner scrolls with the page. */
export const WithBanner: Story = {
  render: () => (
    <Demo
      initialOpen
      banner={
        <Banner
          variant="warning"
          title="Sales data is two hours old"
          action={
            <Button variant="ghost" size={32}>
              Refresh
            </Button>
          }
        >
          The last sync failed, so figures may be out of date.
        </Banner>
      }
    />
  ),
};

/** D114 — a sidebar on the page's own theme, set apart by a line:
 * `--psi-app-shell-sidebar-border-width` at `var(--psi-border-width)`. It is `0` by default. */
export const SidebarLine: Story = {
  render: () => (
    <Demo
      initialOpen
      plainSidebar
      shellStyle={{ "--psi-app-shell-sidebar-border-width": "var(--psi-border-width)" } as CSSProperties}
    />
  ),
};

/** D142 — `sidebarMotion="slide"`: Menu runs the sidebar's column to 0 and
 * back over `--psi-app-shell-sidebar-duration` and `-ease` (the `move` preset),
 * fading it, while its content holds still. Open, it looks exactly like
 * Default. Instant under `prefers-reduced-motion`. */
export const Sliding: Story = { render: () => <Demo initialOpen sidebarMotion="slide" /> };

/** D142 — the same frame closed: the sidebar's column is 0px and the sidebar
 * `visibility: hidden`, out of the tab order; `main` takes the width. */
export const SlidingClosed: Story = { render: () => <Demo initialOpen={false} sidebarMotion="slide" /> };

/** D185 — `frameTheme="dark"` alone: the header, the sidebar and the surface
 * around `main` in one theme and one opaque colour, no line, and `main` a
 * rounded surface. Switch the page's theme: a dark page still shows its frame. */
export const FrameTheme: Story = {
  render: () => <Demo initialOpen brandAligned frameTheme="dark" headerText="Signed in as Ada" />,
};

/** D185 — the same frame with the sidebar closed: the corner is square. */
export const FrameThemeClosed: Story = {
  render: () => <Demo initialOpen={false} brandAligned frameTheme="dark" headerText="Signed in as Ada" />,
};

/** D185 with D142 — the same frame with a sliding sidebar. Open, it looks
 * exactly like FrameTheme; app-frame.interaction.spec.ts drives it. */
export const FrameThemeSliding: Story = {
  tags: ["no-vr"],
  render: () => <Demo initialOpen brandAligned frameTheme="dark" sidebarMotion="slide" />,
};

const stale = (
  <Banner
    variant="warning"
    title="Sales data is two hours old"
    action={
      <Button variant="ghost" size={32}>
        Refresh
      </Button>
    }
  >
    The last sync failed, so figures may be out of date.
  </Banner>
);

/** D185 — two banners the page raises with `AppShellBanner`, stacked in the
 * shell's slot, edge to edge. */
export const PageBanners: Story = {
  render: () => (
    <Demo
      initialOpen
      brandAligned
      frameTheme="dark"
      headerText="Signed in as Ada"
      pageBanners={
        <>
          <AppShellBanner>{stale}</AppShellBanner>
          <AppShellBanner>
            <Banner variant="neutral">Reports move to a new address on 1 March.</Banner>
          </AppShellBanner>
        </>
      }
    />
  ),
};

/** D213 — `stickyBanner`: the banners, the page's own too, stay in view while the
 * page scrolls under them. */
export const StickyBanner: Story = {
  render: function StickyBannerStory() {
    useEffect(() => {
      document.getElementById("main")!.scrollTop = 200;
    }, []);
    return (
      <Demo
        initialOpen
        stickyBanner
        banner={stale}
        pageBanners={
          <AppShellBanner>
            <Banner variant="neutral">Reports move to a new address on 1 March.</Banner>
          </AppShellBanner>
        }
      />
    );
  },
};

/** D225 — a `Table` with `stickyHeader` that scrolls with `main`: its header
 * stops under the sticky banners. */
export const StickyBannerOverTable: Story = {
  render: function StickyBannerOverTableStory() {
    useEffect(() => {
      document.getElementById("main")!.scrollTop = 300;
    }, []);
    return (
      <AppShell stickyBanner banner={stale} header={<NavBar fluid brand={<a href="#top">Acme</a>} />}>
        <PageHeading>Orders</PageHeading>
        <Table aria-label="Orders" size={32} stickyHeader>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Order</TableHeaderCell>
              <TableHeaderCell numeric>Amount</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {Array.from({ length: 60 }, (_, i) => (
              <TableRow key={i}>
                <TableCell>
                  <a href={`#order-${i + 1}`}>Order {i + 1}</a>
                </TableCell>
                <TableCell numeric>{(i + 1) * 100}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </AppShell>
    );
  },
};

/** D213 — `pageMaxWidth={560}`: the page is centred in a wider `main`. The banner
 * and the scrollbar stay at main's edges. */
export const PageMaxWidth: Story = { render: () => <Demo initialOpen pageMaxWidth={560} banner={stale} /> };

/** D213 — hidden text below the fold, in main and in the sidebar, with the bar
 * clear until main has scrolled. The document itself never scrolls. */
export const HiddenTextBelowTheFold: Story = {
  tags: ["no-vr"],
  render: () => {
    const long = (what: string) => (
      <>
        {Array.from({ length: 60 }, (_, i) => (
          <p key={i}>{what} {i + 1}</p>
        ))}
        <span className="psi-sr-only">Hidden in {what}</span>
      </>
    );
    return (
      <AppShell
        header={<NavBar fluid surface="scrolled" brand={<a href="#top">Acme</a>} />}
        sidebar={long("sidebar")}
      >
        {long("page")}
      </AppShell>
    );
  },
};

const PAGES = {
  orders: { title: "Orders", banner: "Orders are an hour old" },
  users: { title: "Users", banner: "Two users wait for approval" },
  billing: { title: "Billing", banner: null },
} as const;

/** One page of an app: it raises its own banner and heading. */
function Page({ name, extra }: { name: keyof typeof PAGES; extra: boolean }) {
  const { title, banner } = PAGES[name];
  return (
    <>
      <AppShellBanner>{banner && <Banner variant="warning">{banner}</Banner>}</AppShellBanner>
      <AppShellBanner>{extra && <Banner variant="neutral">Raised by a click</Banner>}</AppShellBanner>
      <PageHeading>{title}</PageHeading>
      <p>The page starts here.</p>
    </>
  );
}

/** D185 — each page brings its own banner and takes it away: Orders and Users
 * have one, Billing has none. app-frame.interaction.spec.ts drives it. */
export const PageChange: Story = {
  tags: ["no-vr"],
  render: function PageChangeStory() {
    const [name, setName] = useState<keyof typeof PAGES>("billing");
    const [extra, setExtra] = useState(false);
    return (
      <AppShell
        frameTheme="dark"
        header={
          <NavBar
            fluid
            brand={<a href="#orders">Acme</a>}
            actions={
              <>
                {(Object.keys(PAGES) as (keyof typeof PAGES)[]).map((key) => (
                  <Button key={key} variant="ghost" size={32} onClick={() => setName(key)}>
                    {PAGES[key].title}
                  </Button>
                ))}
                <Button variant="neutral" size={32} onClick={() => setExtra((on) => !on)}>
                  Raise another
                </Button>
              </>
            }
          />
        }
      >
        <Page key={name} name={name} extra={extra} />
      </AppShell>
    );
  },
};

const serverApp = (banner?: ReactNode) => (
  <AppShell banner={banner}>
    <AppShellBanner>
      <Banner variant="warning">Orders are an hour old</Banner>
    </AppShellBanner>
    <AppShellBanner>
      <Banner variant="neutral">Reports move to a new address</Banner>
    </AppShellBanner>
    <PageHeading>Orders</PageHeading>
    <p>The page starts here.</p>
  </AppShell>
);

function ServerRenderedApp({ banner }: { banner?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [app] = useState(() => serverApp(banner));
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

/** D185 — the HTML a server sends, until a `psi-hydrate` event on the window
 * lets React take it over: the banners move to the slot and nothing on the
 * screen does. */
export const ServerRendered: Story = { tags: ["no-vr"], render: () => <ServerRenderedApp /> };

/** D185 — the same with a banner of the app's in the `banner` prop. */
export const ServerRenderedWithAppBanner: Story = {
  tags: ["no-vr"],
  render: () => <ServerRenderedApp banner={<Banner variant="neutral">Maintenance tonight</Banner>} />,
};
