import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button, Dialog, IconButton, IconCheck, IconGitHub, IconMenu, IconSearch, Link, Menu, MenuItem, SegmentedControl, Segment } from "@handamade/psi-react";

import { releaseVersion } from "virtual:psi-facts";

import { SearchDialog } from "../components/SearchDialog";
import { REPO_URL, STORYBOOK_BASE } from "../lib/storybook";
import { PsiLogo } from "../PsiLogo";
import { useModePref, type ModePref } from "../theme";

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

function ModeControl({ pref, onPref, fill }: { pref: ModePref; onPref: (p: ModePref) => void; fill?: boolean }) {
  return (
    <SegmentedControl aria-label="Colour mode" size={24} value={pref} onValueChange={(v) => onPref(v as ModePref)} fill={fill}>
      <Segment value="light">Light</Segment>
      <Segment value="dark">Dark</Segment>
      <Segment value="system">System</Segment>
    </SegmentedControl>
  );
}

const MODES = [["light", "Light"], ["dark", "Dark"], ["system", "System"]] as const;

/** Sun, moon and monitor are not in the icon set yet; drawn to its grid
 * (24 box, 2px round stroke). The trigger shows the mode that is selected. */
const MODE_PATHS: Record<ModePref, string[]> = {
  light: ["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z", "M12 2v2", "M12 20v2", "m4.93 4.93 1.41 1.41", "m17.66 17.66 1.41 1.41", "M2 12h2", "M20 12h2", "m6.34 17.66-1.41 1.41", "m19.07 4.93-1.41 1.41"],
  dark: ["M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"],
  system: ["M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z", "M8 21h8", "M12 17v4"],
};

function IconMode({ mode }: { mode: ModePref }) {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {MODE_PATHS[mode].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

export function SiteChrome({ sidebar }: { sidebar?: { open: boolean; onToggle: () => void; id: string } } = {}) {
  // `shown`, not the stored preference: a derived brand can paint its own mode
  // over an explicit one, and the control must say what the page is.
  const [, , setPref, , shown] = useModePref();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);

  // The bar draws its surface only once the page has moved under it. The docs
  // shell scrolls inside itself, so there the stylesheet draws it always.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const menuButton = useRef<HTMLButtonElement>(null);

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
      <header className="site-header" data-scrolled={scrolled || undefined}>
        <a className="wordmark" href="/" aria-label="Psi, home">
          <PsiLogo height={16} />
        </a>
        <nav className="site-nav" aria-label="Site">
          {PAGES.map(([label, href]) => (
            <a key={href} href={href}>{label}</a>
          ))}
        </nav>
        <div className="site-header-tools">
          <IconButton size={32} variant="ghost" aria-label="Search" onClick={() => setSearchOpen(true)} aria-keyshortcuts={apple ? "Meta+K" : "Control+K"}>
            <IconSearch size={16} aria-hidden="true" />
          </IconButton>
          <span className="site-header-mode">
            <Menu open={modeOpen} onClose={() => setModeOpen(false)} placement="bottom-end" aria-label="Colour mode"
              trigger={<IconButton size={32} variant="ghost" aria-label={`Colour mode: ${shown}`} onClick={() => setModeOpen((o) => !o)}><IconMode mode={shown} /></IconButton>}>
              {MODES.map(([value, label]) => (
                <MenuItem key={value} onSelect={() => { setPref(value); setModeOpen(false); }}>
                  <span className="site-mode-item"><span className="site-mode-tick">{shown === value && <IconCheck size={16} aria-label="Selected:" />}</span>{label}</span>
                </MenuItem>
              ))}
            </Menu>
            <IconButton size={32} variant="ghost" aria-label="GitHub" href={REPO_URL}>
              <IconGitHub size={16} aria-hidden="true" />
            </IconButton>
          </span>
        </div>
      </header>

      <nav className="site-bottom-bar" aria-label="Site, bottom">
        {PAGES.map(([label, href]) => (
          <a key={href} href={href}>{label}</a>
        ))}
        <button ref={menuButton} type="button" aria-expanded={menuOpen} aria-controls="site-menu" onClick={() => setMenuOpen(true)}>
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
