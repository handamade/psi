import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button, Dialog, IconButton, IconGitHub, IconMenu, IconMonitor, IconMoon, IconSearch, IconSun, Link, Menu, MenuRadioGroup, MenuRadioItem, NavBar, SegmentedControl, Segment } from "@handamade/psi-react";

import { releaseVersion } from "virtual:psi-facts";

import { SearchDialog } from "../components/SearchDialog";
import { OPEN_SEARCH_EVENT } from "../lib/search";
import { REPO_URL, STORYBOOK_BASE } from "../lib/storybook";
import { PsiLogo } from "../PsiLogo";
import { useModePref, type ModePref } from "../theme";
import { SiteNames } from "./SiteNames";
import { useMatchMedia, WIDE } from "./useWide";

const PAGES = [
  ["Docs", "/docs/"],
  ["Components", "/docs/components/"],
  ["Explore", "/docs/explore/"],
] as const;

const MORE = [
  ["Storybook", STORYBOOK_BASE],
  [`Changelog (v${releaseVersion})`, "/docs/changelog/"],
  ["MCP", "/docs/get-started/ai/"],
  ["llms.txt", "/llms.txt"],
  ["GitHub", REPO_URL],
] as const;

const MODES = [["light", "Light"], ["dark", "Dark"], ["system", "System"]] as const;

function ModeControl({ pref, onPref, fill }: { pref: ModePref; onPref: (p: ModePref, from?: Element | null) => void; fill?: boolean }) {
  const control = useRef<HTMLDivElement>(null);
  // The segment, not the row: the new mode spreads from what was pressed (D235).
  const pick = (value: string) => onPref(value as ModePref, control.current?.querySelector(`[data-value="${value}"]`));
  return (
    <SegmentedControl ref={control} aria-label="Colour mode" size={24} value={pref} onValueChange={pick} fill={fill}>
      {MODES.map(([value, label]) => <Segment key={value} value={value}>{label}</Segment>)}
    </SegmentedControl>
  );
}

const MODE_ICONS = { light: IconSun, dark: IconMoon, system: IconMonitor } satisfies Record<ModePref, unknown>;

/** The page whose section `path` is in: the longest of PAGES it starts with. */
function sectionOf(path: string): string | undefined {
  return PAGES.map(([, href]) => href)
    .filter((href) => path.startsWith(href))
    .sort((a, b) => b.length - a.length)[0];
}

export function SiteChrome({ currentPath, surface = "scrolled", sidebar }: {
  /** This page's address, for the mark in the header and the bottom bar. Left out where the page is in no section. */
  currentPath?: string;
  /** NavBar's. The docs shell has a sidebar to part from, so it passes "always". */
  surface?: "always" | "scrolled";
  sidebar?: { open: boolean; onToggle: () => void; id: string };
} = {}) {
  const section = currentPath && sectionOf(currentPath);
  const current = (href: string) => (href !== section ? undefined : href === currentPath ? "page" : "true");
  // The bottom bar has the page links below 960px. Wide on the server, and
  // chrome.css hides them there until this runs, so nothing flashes.
  const wide = useMatchMedia(WIDE, true);
  // `shown`, not the stored preference: a derived brand can paint its own mode
  // over an explicit one, and the control must say what the page is.
  const [, , setPref, , shown] = useModePref();
  const IconMode = MODE_ICONS[shown];
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);

  const menuButton = useRef<HTMLButtonElement>(null);
  const modeButton = useRef<HTMLButtonElement>(null);

  // Ctrl+K is kill-line in a macOS text field, so Apple platforms get Meta+K
  // only. Unknown until mounted, so the server and first client render agree.
  const [apple, setApple] = useState(false);
  useLayoutEffect(() => {
    const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
    setApple(/Mac|iPhone|iPad|iPod/i.test(nav.userAgentData?.platform || nav.userAgent));
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((apple ? e.metaKey : e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [apple]);
  useEffect(() => {
    const onOpen = () => setSearchOpen(true);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
  }, []);

  const closeMenu = () => {
    setMenuOpen(false);
    menuButton.current?.focus();
  };

  // "Open navigation" sends focus to what it opened: the sidebar's current link,
  // else its first. Run after the commit that closes the drawer (its close()
  // hands focus back to Menu) and draws the sidebar, so this lands last.
  const focusSidebar = useRef(false);
  const sidebarId = sidebar?.id;
  const sidebarOpen = sidebar?.open;
  useEffect(() => {
    if (!focusSidebar.current || menuOpen || !sidebarOpen || !sidebarId) return;
    focusSidebar.current = false;
    const nav = document.getElementById(sidebarId);
    const target = nav?.querySelector<HTMLElement>("[aria-current]") ?? nav?.querySelector<HTMLElement>("a[href], button");
    target?.focus();
  }, [menuOpen, sidebarOpen, sidebarId]);

  return (
    <>
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
      <NavBar
        className="site-header"
        fluid
        linksAlign="center"
        surface={surface}
        navLabel="Site"
        brand={<a className="wordmark" href="/" aria-label="Psi, home"><PsiLogo height={16} /></a>}
        actions={<div className="site-header-tools">
          <IconButton size={32} variant="ghost" aria-label="Search" onClick={() => setSearchOpen(true)} aria-keyshortcuts={apple ? "Meta+K" : "Control+K"}>
            <IconSearch size={16} aria-hidden="true" />
          </IconButton>
          <span className="site-header-mode">
            <Menu open={modeOpen} onClose={() => setModeOpen(false)} placement="bottom-end" aria-label="Colour mode"
              trigger={<IconButton ref={modeButton} size={32} variant="ghost" aria-label={`Colour mode: ${shown}`} onClick={() => setModeOpen((o) => !o)}><IconMode size={16} aria-hidden="true" /></IconButton>}>
              <MenuRadioGroup value={shown} onValueChange={(value) => setPref(value as ModePref, modeButton.current)}>
                {MODES.map(([value, label]) => <MenuRadioItem key={value} value={value}>{label}</MenuRadioItem>)}
              </MenuRadioGroup>
            </Menu>
            <IconButton size={32} variant="ghost" aria-label="GitHub" href={REPO_URL}>
              <IconGitHub size={16} aria-hidden="true" />
            </IconButton>
            <nav className="site-header-names" aria-label="Portfolio, Psi and Lab"><SiteNames /></nav>
          </span>
        </div>}
      >
        {wide && PAGES.map(([label, href]) => (
          <a key={href} className="site-page-link" href={href} aria-current={current(href)}>{label}</a>
        ))}
      </NavBar>

      <nav className="site-bottom-bar" aria-label="Site, bottom">
        {PAGES.map(([label, href]) => (
          <a key={href} href={href} aria-current={current(href)}>{label}</a>
        ))}
        <button ref={menuButton} type="button" data-site-mark="" aria-expanded={menuOpen} aria-controls="site-menu" onClick={() => setMenuOpen(true)}>
          <IconMenu size={16} aria-hidden="true" />
          Menu
        </button>
      </nav>

      <Dialog id="site-menu" open={menuOpen} onClose={closeMenu} placement="inline-end" width={400} title="Menu">
        {sidebar && (
          <Button variant="neutral" size={40} aria-controls={sidebar.id} aria-expanded={sidebar.open}
            onClick={() => {
              if (sidebar.open) {
                sidebar.onToggle();
                closeMenu();
              } else {
                focusSidebar.current = true;
                sidebar.onToggle();
                setMenuOpen(false);
              }
            }}>
            {sidebar.open ? "Close navigation" : "Open navigation"}
          </Button>
        )}
        <nav aria-label="Portfolio, Psi and Lab"><SiteNames /></nav>
        <p className="site-menu-label">Appearance</p>
        <ModeControl pref={shown} onPref={setPref} fill />
        <p className="site-menu-label">More</p>
        <ul className="site-menu-links">
          {MORE.map(([label, href]) => (
            <li key={label}><Link href={href}>{label}</Link></li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}
