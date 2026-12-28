import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { HTMLAttributes, MouseEvent as ReactMouseEvent, ReactNode, Ref } from "react";
import styles from "./app-shell.module.css";
import { handBackFocus, isFocusLost, useLatestRef } from "../internal/focus/focusReturn.js";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";
import { isComposing } from "../internal/isComposing.js";
import { activeIn, f6Stops, nextStop, focusNamed } from "./paneCycle.js";
import { hasOpenModal } from "../Dialog/modalStack.js";
import { AppShellBannerContext, isNothing } from "./AppShellBannerContext.js";
import { RailContext } from "./RailContext.js";
import { RailHints } from "./RailHints.js";
import { entriesWithoutIcon, groupButtonOf, nestedListOf } from "./rail.js";
import { useNarrow } from "./useNarrow.js";
import { unreadSurfaces } from "./unreadSurfaces.js";
import { useStickyBanner } from "./useStickyBanner.js";
import { followsLink, useSidebarOverlay } from "./useSidebarOverlay.js";
import { useWords } from "../PsiProvider/words.js";
import { isKey, isTyping } from "../Toast/focusKey.js";

/** Why AppShell hands focus back (D147). */
export type AppShellFocusReturnReason = "sidebar-close";

export interface AppShellProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** A `SkipLink` (D88), rendered first so it is the first tab stop. Point its
   * `href` at `#` plus `mainId`. */
  skipLink?: ReactNode;
  /** The header row, usually a `NavBar` (D88). It sits in a row of its own
   * above the sidebar and `main`, so nothing scrolls under it. */
  header?: ReactNode;
  /** The sidebar's content, usually a `NavTree` (D88). The shell wraps it in a
   * `<div>`, not an `<aside>`: a `NavTree` is already the landmark. */
  sidebar?: ReactNode;
  /** One page-level `Banner`, or several, rendered inside `<main>` before the
   * page (D113). It sits edge to edge: its wrapper cancels main's padding on
   * three sides, and the page starts one block padding below it. It scrolls
   * with the page. Several stack in a column, `--psi-app-shell-banner-gap`
   * apart (`0px` by default). `null`, `undefined` or a boolean, such as
   * `stale && <Banner …/>`, takes no space. A page raises its own banner with
   * `AppShellBanner`.
   *
   * Changed in 0.47.0: the wrapper is a flex column, so vertical margins on
   * the banners no longer collapse; space them with the token. `banner={false}`
   * renders no wrapper; it used to leave an empty one. */
  banner?: ReactNode;
  /** Keep the banners in view while the page scrolls under them (D213), an
   * `AppShellBanner`'s too. Their tint is laid over `--psi-app-shell-banner-bg`,
   * the page's background by default, so the page does not show through; under
   * `frameTheme` it is `--psi-app-shell-frame-main-bg`. Focus
   * and an anchor's target stop below them. Banners taller than half of `main`,
   * as in a low or much zoomed window, scroll with the page. A `position:
   * sticky` element of the page's own, such as a `Table`'s `stickyHeader`, stops
   * against them (D225). A menu that hangs out of a header of your own goes
   * under them, unless its `z-index` is `var(--psi-z-nav)` or more; a `NavBar`'s
   * does not.
   *
   * Changed in 0.50.0: what is sticky in the page stops below the banners. It
   * went under them, so take out an offset you added for that. A page with
   * `height: 100%`, such as a `Split`, is as tall as what the banners leave; it was
   * taller by their height.
   * @default false */
  stickyBanner?: boolean;
  /** The largest width of the page inside `main`, in px (D213). A wider `main`
   * centres the page, and its scrollbar and the banners stay at the edges. The
   * page is then inside one more `<div>`, as tall as its content, so a page that
   * fills `main`'s height, such as a `Split`, needs `Infinity`: that lifts the
   * limit and keeps the page mounted. Adding or removing the prop mounts it
   * again. */
  pageMaxWidth?: number;
  /** The page, rendered inside `<main>` (D88). */
  children?: ReactNode;
  /** Whether the sidebar is shown. Controlled: wire your Menu toggle's
   * `aria-expanded` and this to one piece of state, which `useAppShellSidebar`
   * keeps for you. Closed, the sidebar leaves the layout and the accessibility
   * tree, and stays in the DOM so the toggle's `aria-controls` keeps naming an
   * element (D88). With `sidebarMotion="instant"` it is `hidden`; with `"slide"`
   * it is not, see there.
   * If focus is inside the sidebar when it closes, it moves to the toggle whose
   * `aria-controls` names the sidebar, or to `main` when there is none (D142).
   *
   * Left out, the sidebar is open in a window of 960px (`md`) or wider and
   * closed in a narrower one (D188). CSS decides that before React runs, so a
   * phone's first paint has no sidebar. `true` and `false` hold at every width.
   *
   * Changed in 0.47.0: left out, it was `true` at every width. Pass `sidebarOpen` to keep the sidebar in a narrow window. */
  sidebarOpen?: boolean;
  /** Called when the shell asks for the sidebar to open or close (D188): with
   * `false` on Escape, a press on the scrim or a followed link while it lies over
   * the page, and with `true` when a group in the rail is pressed. The shell
   * changes nothing itself. `sidebarNarrow="overlay"` and
   * `sidebarCollapse="rail"` need it. */
  onSidebarOpenChange?: (open: boolean) => void;
  /** What a closed sidebar leaves behind in a window of 960px (`md`) or wider
   * (D188). `"rail"` keeps a column of the `NavTree`'s icons,
   * `--psi-app-shell-rail-width` wide (56px, or 44px under `data-psi-density="compact"`). Each entry keeps its name for
   * assistive technology and shows it as a hint on hover and on focus. A group's
   * own entries are not drawn: pressing the group opens the sidebar there, and
   * it carries the current page's mark for them. A class of yours that changes
   * the sidebar's padding, or the tree's padding or icon size, sets the rail's
   * width too. Every entry at the top level needs an `icon`. In a narrower window a closed sidebar is hidden either way.
   * Changed in 0.51.0: the hint opens and closes as a `Tooltip` does, with a little
   * movement (D231).
   * @default "hidden" */
  sidebarCollapse?: "hidden" | "rail";
  /** Where an open sidebar goes in a window narrower than 960px (`md`) (D188).
   * `"overlay"` lays it over the page with a scrim beside it, and it is modal:
   * the rest of the shell is `inert`, focus moves to its first control, and
   * Escape, a press on the scrim or a followed link asks to close it through
   * `onSidebarOpenChange`. Focus then goes back to the toggle. A link that opens
   * a new tab leaves it open. `"column"` keeps it beside the page.
   * @default "column" */
  sidebarNarrow?: "column" | "overlay";
  /** How the sidebar opens and closes (D142). `"instant"` shows and hides it at
   * once, as before. `"slide"` runs its column to 0 and back, fading it, with
   * main's corner following. It applies to a rail and to a sidebar over the page
   * too (D188).
   *
   * The timing is two tokens, `--psi-app-shell-sidebar-duration` and
   * `--psi-app-shell-sidebar-ease`, which alias the `move` motion preset (200ms,
   * `--psi-ease-soft`). They are public: set them on the shell or in a theme to
   * retime it, and use them for whatever of yours moves with the sidebar. Under
   * `prefers-reduced-motion` it is instant, by a rule in
   * `@handamade/psi-tokens/utilities.css` that zeroes the duration steps: without
   * that stylesheet it still slides. So retime it with a step, such as
   * `var(--psi-duration-350)`; a time you write in ms is not zeroed.
   *
   * Closed under `"slide"`, the sidebar is `visibility: hidden` rather than
   * `hidden`: it leaves the tab order and the accessibility tree when the close
   * ends, and is reachable as soon as an open starts. From then on it is also
   * `inert`, which a test without CSS can see (D188). Its content sits in one
   * inner `<div>` that scrolls, held at the sidebar's width so nothing reflows
   * while the column moves: code that scrolls the sidebar must scroll that
   * wrapper, `[data-psi-app-shell-sidebar-scroller]`, not the element with
   * `sidebarId`. With no `sidebar` content it is
   * the instant frame. @default "instant" */
  sidebarMotion?: "instant" | "slide";
  /** A theme name for the whole frame, such as `"dark"` (D185): the header, the
   * sidebar and the surface behind `main`'s corner take that theme and one
   * opaque colour, its `--psi-bg-secondary`, with no line under the header, and
   * `main` becomes a surface in the page's own theme with a rounded top-start
   * corner. The `NavBar` in `header` needs no theme and no tokens of its own.
   * It works with any page theme, the frame's own included. That theme's
   * stylesheet must be loaded. A theme that gives
   * its `NavBar` or `NavTree` text colours for a bar of another colour must set
   * `--psi-app-shell-frame-bg` to that colour too. With `sidebarTheme` as well,
   * that one wins for the sidebar. */
  frameTheme?: string;
  /** A theme name for the sidebar alone, such as `"dark"`. That theme's
   * stylesheet must be loaded, such as `@handamade/psi-tokens/dark.css`; without
   * it the sidebar keeps the page's theme. Sets
   * `data-psi-theme` on the sidebar element, so every token inside re-resolves
   * under that theme while the rest of the page keeps its own (D88). The
   * sidebar paints `--psi-bg-primary` itself; a theme paints no background.
   * Its `color-scheme` follows the theme, so its scrollbars do too (D116).
   * For the header as well, use `frameTheme`. */
  sidebarTheme?: string;
  /** `id` of the sidebar element, which a toggle names with `aria-controls`
   * (D88). @default "sidebar" */
  sidebarId?: string;
  /** Called when the sidebar closes while focus is inside it and Psi is about
   * to move focus to the toggle, or to `main` (D142, D147): `event.target` is
   * where it is going. Focus your own element in the handler to take over, or
   * call `preventDefault()` to leave focus where it is. See the Focus guide. */
  onFocusReturn?: (event: FocusReturnEvent<AppShellFocusReturnReason>) => void;
  /** The key that moves focus to the next region, and with Shift to the previous
   * one: a function key, or a letter or a digit with a modifier other than Shift,
   * such as `"F6"` or `"Alt+P"` (D213). A letter or
   * a digit does nothing where someone types. `null` turns both off,
   * for an app that needs the key or moves focus itself. @default "F6" */
  focusKey?: string | null;
  /** What a screen reader says when F6 lands on the header (D225). Left out, it
   * is `words.AppShell.headerLabel` of a `PsiProvider`, or `"Header"`. */
  headerLabel?: string;
  /** What a screen reader says when F6 lands on the sidebar (D225). Left out, it
   * is `words.AppShell.sidebarLabel` of a `PsiProvider`, or `"Sidebar"`. */
  sidebarLabel?: string;
  /** `id` of `<main>`, which a `SkipLink`'s `href` names (D88). @default "main" */
  mainId?: string;
  className?: string;
  /** Forwarded ref to the root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/** The frame of an application (D88): a header row over a sidebar and a
 * `<main>` that each scroll on their own, filling the viewport (`100dvh`).
 * Because the header has a row of its own and `main` is its own scroller,
 * nothing scrolls under the header, so a focused element is never obscured by
 * it (WCAG 2.2 *Focus Not Obscured*) without `scroll-padding`.
 *
 * `main` carries `id={mainId}` and `tabIndex={-1}`: the target of a `SkipLink`,
 * not a tab stop; focused by the skip link it draws the shared focus ring
 * inside its box.
 *
 * By default a closed sidebar is gone and an open one is a column. Three props
 * change that: `sidebarCollapse="rail"` leaves its icons, `sidebarNarrow="overlay"`
 * lays it over the page in a window narrower than 960px, and
 * `sidebarMotion="slide"` animates both (D142, D188). `useAppShellSidebar` holds
 * the open state for them; the shell stores none. See the App frame guide.
 *
 * A test or a stylesheet finds the parts by attributes (D188):
 * `data-psi-app-shell` on the root, with `data-psi-sidebar-state` (`open`,
 * `closed` or `rail`) and `data-psi-sidebar-motion` (`instant` or `slide`);
 * `data-psi-app-shell-banner` on the banners' wrapper; and
 * `data-psi-app-shell-sidebar-scroller` on the element of the sidebar that
 * scrolls.
 *
 * F6, or the key in `focusKey`, moves focus to the next of the header, the sidebar when shown, and `main`,
 * or, when `main` holds `SplitPane`s, each leaf `SplitPane` (one that holds no
 * `Split`) in its place; Shift+F6 moves back; both wrap (D171). From focus
 * outside them it goes to the next one in the document. It passes over a region
 * that is `inert` or not visible, and does nothing while a modal dialog is open
 * or the sidebar lies over the page (D192). Focus lands on the region itself.
 * On a Mac keyboard F6 may need Fn. The listener is on the document, so use one
 * `AppShell` per page.
 *
 * Changed in 0.47.0: from a `Split`'s handle, the skip link or anything else
 * outside the regions, F6 went to the first one; it goes to the next. In a
 * `<dialog>` that is not modal it did nothing; it works.
 *
 * Changed in 0.48.0: it prints whole, over as many sheets as the page needs; it
 * printed the part of `main` in view (D200).
 *
 * Changed in 0.49.0: the shell cuts what goes past its bottom edge. Visually
 * hidden text far down a page made the whole document scroll. A menu of your own
 * that hangs out of the header and goes past that edge needs its own scrolling
 * now (`Menu` has it). What you place with `position: absolute` and no positioned
 * parent is placed against the shell; it was placed against the window. Anything
 * you hide with `.psi-sr-only` that takes focus, such as an input or a heading,
 * needs a parent with `position: relative`, or focus does not scroll `main` to it.
 *
 * A page whose document must scroll as a whole does not use `AppShell`. Mount it
 * at the root of the page with no margin or padding around it: it is `100dvh`
 * tall, so anything around it makes the document scroll and slides the frame.
 *
 * Do not place a `ToastRegion` at `top-start` in an app with a skip link: the
 * native top layer paints over the focused link.
 *
 * `frameTheme="dark"` puts the header, the sidebar and the surface around
 * `main` in one theme and one colour, with `main` a rounded surface beside them
 * (D185). Its colour is `--psi-app-shell-frame-bg`, set in that theme;
 * `--psi-app-shell-frame-main-bg` and `--psi-app-shell-frame-main-radius`, set in
 * the page's theme, are `main`'s. The corner is square unless a header and a
 * sidebar both meet `main`. The focus rings on the frame, the skip link's
 * included, are the frame theme's, so they show on it. Without the prop the frame
 * paints nothing: `--psi-app-shell-bg`, `--psi-app-shell-main-bg` and
 * `--psi-app-shell-main-radius` (D110) still draw one by hand, but the ring
 * F6 draws around the header then keeps the page's colour. A theme that sets only
 * the names this shell does not read gets a warning in development (D239).
 *
 * The browser gives `<body>` an 8px margin, which makes the page scroll by
 * 16px around the shell. Set `margin: 0` on it, with the root rules on the
 * Installation page. The shell's CSS is in a cascade layer, so a background your
 * own unlayered CSS sets on it wins.
 *
 * `main` pads the page from `--psi-app-shell-main-padding-inline` and
 * `--psi-app-shell-main-padding-block`, 24px by default (D113); set both to `0`
 * if your page pads itself. They take lengths only: a percentage or `auto` breaks
 * the banner, which subtracts them. For a largest width use `pageMaxWidth`:
 * `.psi-container` would add a gutter of its own.
 * The sidebar draws a line on its inline-end edge when
 * `--psi-app-shell-sidebar-border-width` is `var(--psi-border-width)`; it is
 * `0` by default, and its colour is `--psi-app-shell-sidebar-border` (D114).
 * Geometry set on the shell's root, in the page's theme or at `:root` reaches a
 * sidebar or header under its own theme: a sub-theme declares only colour
 * tokens again (D139).
 *
 * `<NavBar brandAlign="sidebar">` in `header` lines its brand up with the
 * sidebar: the brand spans the sidebar's width and a leading 32px `IconButton`
 * with a 16px icon puts it on the sidebar's icon column (D140). The sidebar
 * insets its tree by `--psi-app-shell-sidebar-padding`, 8px. */
export function AppShell({
  skipLink,
  header,
  sidebar,
  banner,
  stickyBanner = false,
  pageMaxWidth,
  children,
  sidebarOpen,
  onSidebarOpenChange,
  sidebarCollapse = "hidden",
  sidebarNarrow = "column",
  sidebarMotion = "instant",
  frameTheme,
  sidebarTheme,
  sidebarId = "sidebar",
  focusKey = "F6",
  headerLabel,
  sidebarLabel,
  mainId = "main",
  onFocusReturn,
  className,
  ref,
  ...rest
}: AppShellProps) {
  const narrow = useNarrow();
  // No sidebar content is the same layout as a closed one: no empty column.
  const hasSidebar = sidebar != null;
  // D188: left to the shell, the sidebar is open when there is room for it.
  const open = hasSidebar && (sidebarOpen ?? !narrow);
  // D188: closed, it can stay as a column of icons, where there is room.
  const canRail = hasSidebar && sidebarCollapse === "rail";
  const rail = canRail && !open && !narrow;
  const showSidebar = open || rail;
  // D188: open in a narrow window, it can lie over the page.
  const canOverlay = hasSidebar && sidebarNarrow === "overlay";
  const overlaid = canOverlay && open && narrow;
  // D142: sliding needs a column to slide; with no content it is the instant frame.
  const slide = sidebarMotion === "slide" && hasSidebar;
  const framed = !!frameTheme;
  const cls = [
    styles.appShell,
    framed && styles.framed,
    slide && styles.slide,
    !showSidebar && styles.sidebarClosed,
    // D188: a server and the first render take the window for a wide one; the
    // CSS closes the sidebar below md until React has looked.
    ((open && sidebarOpen === undefined) || rail) && styles.narrowClosed,
    canRail && styles.canRail,
    rail && styles.rail,
    canOverlay && styles.overlay,
    className,
  ]
    .filter(Boolean)
    .join(" ");
  const sidebarRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLButtonElement>(null);
  const words = useWords("AppShell");
  // D171, D188: under a sidebar that lies over the page, F6 has nowhere to go.
  const paneRef = useLatestRef({
    showSidebar,
    overlaid,
    focusKey,
    headerLabel: headerLabel ?? words.headerLabel ?? "Header",
    sidebarLabel: sidebarLabel ?? words.sidebarLabel ?? "Sidebar",
  });
  const onFocusReturnRef = useLatestRef(onFocusReturn);

  useSidebarOverlay({ active: overlaid, sidebarRef, scrimRef, onClose: () => onSidebarOpenChange?.(false) });
  const wasOverlaid = useRef(false);

  // D142: a sidebar that closes around focus hands it on, in both modes, before
  // it is hidden; otherwise the browser drops it to <body>. First choice is the
  // toggle that names the sidebar with aria-controls (D88 asks for one), else
  // main, the skip link's target. Content that goes away (sidebar to null)
  // removes the focused node before any effect runs, as in D136; not handled.
  // D147: `onFocusReturn` sees the move. D188: a rail keeps what it still draws,
  // so there only a group's entries hand focus on. A sidebar that lay over the
  // page was modal, so focus on the scrim or nowhere is lost too.
  useLayoutEffect(() => {
    const includeNowhere = wasOverlaid.current && !open;
    wasOverlaid.current = overlaid;
    if (open) return;
    const aside = sidebarRef.current;
    const doc = aside?.ownerDocument;
    if (!aside || !doc) return;
    const active = doc.activeElement;
    let departing: HTMLElement | null = aside;
    if (rail) departing = aside.contains(active) ? nestedListOf(active) : null;
    else if (active !== null && active === scrimRef.current) departing = scrimRef.current;
    // D147: hand back only from a sidebar that still holds focus.
    if (!departing || !isFocusLost(departing, { includeNowhere })) return;
    const toggle = [...doc.querySelectorAll<HTMLElement>("[aria-controls]")].find(
      (el) =>
        !aside.contains(el) &&
        (el.getAttribute("aria-controls") ?? "").split(/\s+/).includes(sidebarId) &&
        !el.matches(":disabled"),
    );
    handBackFocus({
      departing,
      includeNowhere,
      candidates: [toggle, mainRef.current],
      reason: "sidebar-close",
      onFocusReturn: onFocusReturnRef.current,
    });
  }, [open, rail, overlaid, sidebarId, onFocusReturnRef]);
  // D188: a closed sliding sidebar is inert too, so a test that has no CSS finds
  // it closed. After the effect above, which moves focus out, and only when the
  // close has ended. Set on the element: React would set it at the start.
  useLayoutEffect(() => {
    const aside = sidebarRef.current;
    if (!slide || showSidebar || !aside) return;
    let current = true;
    const close = () => {
      if (current) aside.setAttribute("inert", "");
    };
    const running = aside.getAnimations?.() ?? [];
    if (running.length === 0) close();
    else void Promise.allSettled(running.map((animation) => animation.finished)).then(close);
    return () => {
      current = false;
      aside.removeAttribute("inert");
    };
  }, [slide, showSidebar]);
  // D171: F6 and Shift+F6 move focus between the header, the sidebar and each
  // pane in main (or main). On the document, so it works before anything has
  // focus; a prevented event, another modifier, or an open modal dialog (D192)
  // leaves it alone. D213: the key is the app's choice.
  useEffect(() => {
    const doc = mainRef.current?.ownerDocument;
    if (!doc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const key = paneRef.current.focusKey;
      if (!key || e.defaultPrevented || isComposing(e)) return;
      const forward = isKey(e, key);
      if (!forward && !isKey(e, `Shift+${key}`)) return;
      if (/(^|\+)\s*\S$/.test(key) && isTyping(e)) return;
      const main = mainRef.current;
      if (!main || paneRef.current.overlaid || hasOpenModal(doc)) return;
      const stops = f6Stops(headerRef.current, paneRef.current.showSidebar ? sidebarRef.current : null, main);
      const target = nextStop(stops, activeIn(doc), !forward);
      if (!target) return;
      e.preventDefault();
      // D207: the two stops with no name of their own say where focus is.
      if (target === headerRef.current) focusNamed(target, paneRef.current.headerLabel);
      else if (target === sidebarRef.current) focusNamed(target, paneRef.current.sidebarLabel);
      else target.focus();
    };
    doc.addEventListener("keydown", onKeyDown);
    return () => doc.removeEventListener("keydown", onKeyDown);
  }, [paneRef]);
  // D188: a mode that cannot work says so.
  const deaf = (canOverlay || canRail) && !onSidebarOpenChange;
  useEffect(() => {
    if (!deaf || process.env.NODE_ENV === "production") return;
    console.warn(
      'AppShell: sidebarNarrow="overlay" and sidebarCollapse="rail" need onSidebarOpenChange. Without it Escape, the scrim and a link cannot close the sidebar, and a group in the rail cannot open it. useAppShellSidebar() returns one.',
    );
  }, [deaf]);
  // D239: the frame has two sets of surface tokens, and a shell reads one of them.
  useEffect(() => {
    if (!mainRef.current || process.env.NODE_ENV === "production") return;
    const warning = unreadSurfaces(mainRef.current, framed);
    if (warning) console.warn(warning);
  }, [framed]);
  useEffect(() => {
    if (!rail || !sidebarRef.current || process.env.NODE_ENV === "production") return;
    const names = entriesWithoutIcon(sidebarRef.current);
    if (names.length === 0) return;
    console.warn(
      `AppShell: sidebarCollapse="rail" shows only an entry's icon, and these have none: ${names.join(", ")}. Pass NavItem or NavGroup an icon.`,
    );
  }, [rail]);
  // D188: a group's entries have no room in a rail, so pressing it opens the
  // sidebar. A group of the app's own that says it is open must not be pressed
  // shut; NavGroup sees to that itself (D192).
  const onSidebarClickCapture = (event: ReactMouseEvent) => {
    if (!rail || !onSidebarOpenChange || !sidebarRef.current) return;
    const group = groupButtonOf(event.target, sidebarRef.current);
    if (!group) return;
    if (group.getAttribute("aria-expanded") === "true") event.stopPropagation();
    onSidebarOpenChange(true);
  };
  // D188: in a single-page app nothing else would uncover the page asked for.
  const onSidebarClick = (event: ReactMouseEvent) => {
    if (overlaid && followsLink(event)) onSidebarOpenChange?.(false);
  };
  // D185: the wrapper is there while something is in it. The banner prop is
  // known here; an AppShellBanner below asks for it in a layout effect, so its
  // content is in place before the browser paints.
  const [parts, setParts] = useState(0);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const register = useCallback(() => {
    setParts((n) => n + 1);
    return () => setParts((n) => n - 1);
  }, []);
  const bannerSlot = useMemo(() => ({ target, register }), [target, register]);
  const showBanner = !isNothing(banner) || parts > 0;
  useStickyBanner(mainRef, bannerRef, stickyBanner && showBanner);
  // The rounded corner needs both a header and a sidebar beside it (D110).
  const mainCls = [styles.main, (!showSidebar || header == null) && styles.mainSquare].filter(Boolean).join(" ");
  return (
    <AppShellBannerContext.Provider value={bannerSlot}>
      <div
        ref={ref}
        className={cls}
        data-psi-app-shell=""
        data-psi-sidebar-state={open ? "open" : rail ? "rail" : "closed"}
        data-psi-sidebar-motion={slide ? "slide" : "instant"}
        {...rest}
      >
        {/* D185: under every part, so it shows only behind main's corner. The
            skip link is inside it for the frame's theme, and stays first. */}
        {framed ? <div className={styles.frame} data-psi-theme={frameTheme}>{skipLink}</div> : skipLink}
        {header != null && (
          <div ref={headerRef} className={styles.header} tabIndex={-1} data-psi-theme={frameTheme || undefined}>
            {header}
          </div>
        )}
        <div
          ref={sidebarRef}
          id={sidebarId}
          className={styles.sidebar}
          tabIndex={-1}
          hidden={slide ? undefined : !showSidebar}
          data-psi-theme={sidebarTheme || frameTheme || undefined}
          data-psi-app-shell-sidebar-scroller={slide ? undefined : ""}
          onClickCapture={canRail ? onSidebarClickCapture : undefined}
          onClick={canOverlay ? onSidebarClick : undefined}
        >
          <RailContext.Provider value={rail}>
            {slide ? (
              <div className={styles.sidebarInner} data-psi-app-shell-sidebar-scroller="">
                {sidebar}
              </div>
            ) : (
              sidebar
            )}
          </RailContext.Provider>
          {rail && <RailHints sidebarRef={sidebarRef} />}
        </div>
        {/* D188: not a tab stop, since Escape does the same; a name for a
            screen reader on a touch screen, which has no Escape. The press must
            not take focus out of the sidebar. */}
        {canOverlay && (
          <button
            ref={scrimRef}
            type="button"
            className={styles.scrim}
            tabIndex={-1}
            aria-label={words.closeSidebarLabel ?? "Close sidebar"}
            aria-hidden={!overlaid || undefined}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onSidebarOpenChange?.(false)}
          />
        )}
        <main ref={mainRef} id={mainId} className={mainCls} tabIndex={-1}>
          {showBanner && (
            <div ref={bannerRef} className={styles.banner} data-psi-app-shell-banner="">
              {banner}
              {parts > 0 && <div ref={setTarget} className={styles.bannerParts} />}
            </div>
          )}
          {pageMaxWidth === undefined ? (
            children
          ) : (
            <div
              className={Number.isFinite(pageMaxWidth) ? styles.page : styles.pageWhole}
              style={{ maxInlineSize: Number.isFinite(pageMaxWidth) ? pageMaxWidth : undefined }}
            >
              {children}
            </div>
          )}
        </main>
      </div>
    </AppShellBannerContext.Provider>
  );
}
