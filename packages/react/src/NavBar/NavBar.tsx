import { Children, useRef } from "react";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import { useMergedRef } from "../internal/useMergedRef.js";
import { useTravellingMark } from "../internal/mark/useTravellingMark.js";
import { linkMark } from "./linkMark.js";
import { useOwnWidth } from "./useOwnWidth.js";
import { useScrolledUnder } from "./useScrolledUnder.js";
import styles from "./navbar.module.css";

export interface NavBarProps extends HTMLAttributes<HTMLElement> {
  /** Brand slot (wordmark / logo link), leading edge. */
  brand?: ReactNode;
  /** Trailing actions slot (theme switch, CTA). */
  actions?: ReactNode;
  /** Nav links. The `<nav>` renders only when there are children, so a bar with
   * a brand and actions and no links has no empty landmark (D88). Give the link
   * of the section the reader is in `aria-current="page"`, or `"true"` on a page
   * inside it: it takes the text's full colour and a line under it (D225). */
  children?: ReactNode;
  /** Accessible name of the links' `<nav>` (its `aria-label`). Rest props land
   * on the `<header>`, so this is the only way to label the `<nav>` (D88). */
  navLabel?: string;
  /** Lay the row out at full width: it drops `psi-container` (the centred
   * max-width column) and keeps the `--psi-gutter` side padding. For an
   * application header over a full-width frame (D88). @default false */
  fluid?: boolean;
  /** Line the brand slot up with an `AppShell` sidebar (D140). With
   * `"sidebar"` the row is laid out `fluid`, and the brand slot spans the
   * sidebar's width (`--psi-navbar-brand-width`, the sidebar's
   * `--psi-app-shell-sidebar-width`) from `--psi-navbar-brand-inset` (12px, or 6px under compact density), so a
   * leading 32px `IconButton` holding a 16px icon, such as a Menu toggle with
   * `<IconMenu size={16} />`, puts its icon on the column where the sidebar's
   * `NavTree` icons start. The links or actions
   * then start where the page in `main` starts. The brand keeps its width when
   * the sidebar is closed, so the toggle does not move under the pointer.
   * Logical properties: it mirrors in right-to-left. The alignment assumes a
   * size-32 toggle, so under `data-psi-density="compact"` pass it `size={32}`. */
  brandAlign?: "sidebar";
  /** Where the links stand (D213). `"end"` puts them before the actions.
   * `"center"` puts them on the bar's centre axis, whatever the widths of the
   * brand and the actions. Where one of those needs the room, the links move off
   * the axis and never lie over it. A long brand takes more lines only in a bar
   * under 560px wide. @default "end" */
  linksAlign?: "end" | "center";
  /** Leaves the links out in a window narrower than this, in px: Psi's `sm` (560)
   * or `md` (960) (D225). They are then out of the tab order and the
   * accessibility tree too, so **show them somewhere else in that window**: in
   * a `Menu` in `actions`, in an `AppShell`'s sidebar, or in a bar of your own.
   * CSS decides it, so a phone's first paint is right. On paper the links stay. Left out, the links stay
   * at every width. */
  hideLinksBelow?: 560 | 960;
  /** When the bar has its background, blur and line (D213). `"scrolled"` shows
   * them only once content has scrolled under the bar, and leaves it clear at
   * the top of the page. It follows what the bar stands in: the window, a box
   * that scrolls, or `main` when the bar is an `AppShell`'s `header`. The line
   * keeps its place, so nothing moves. Keep `"always"` over panes that scroll
   * inside `main`, such as a `SplitPane`: it does not follow them. In HTML from
   * a server the bar is clear until React runs. @default "always" */
  surface?: "always" | "scrolled";
  /** Forwarded ref to the header element. */
  ref?: Ref<HTMLElement>;
}

/** Top navigation bar with brand, nav-link, and trailing-action slots. Plain text
 * in a slot takes `--psi-navbar-fg`, the foreground of the theme on the bar, so
 * `data-psi-theme` on the `NavBar` reaches it (D111). It does not reach the focus
 * rings around the bar: the one F6 draws on an `AppShell`'s header, and the skip
 * link's. For those set `frameTheme` on the `AppShell` instead. Under 320px wide the
 * actions wrap and the bar grows with them, wherever it stands (D189, D207).
 *
 * Changed in 0.49.0: a bar under 320px wide pads its sides by 16px at most, so a
 * brand and a button fit in a narrower one. It kept the wide window's 40px. With
 * `brandAlign` it is as it was.
 *
 * Its row is `--psi-navbar-height`: 64px, or 48px under
 * `data-psi-density="compact"` (D225). A height you set on the element with the
 * density, on the bar or in that element's theme is kept.
 *
 * Changed in 0.50.0: the row is 48px in compact density. It was 64px. To keep
 * that, set `--psi-navbar-height: 4rem` on the bar.
 *
 * Changed in 0.50.0: a link with `aria-current` has the text's full colour and a
 * line under it. It looked like the others. A rule of your own for it,
 * outside `@layer`, still wins; `text-decoration: none` there takes the line off.
 *
 * Changed in 0.51.0: when `aria-current` goes from one link to another while the
 * bar stays, as with a client-side router, the line travels there (D230). After a
 * full page load it is simply there. For those 350ms the `<header>` holds an
 * `aria-hidden` element more. To have it as it was, set
 * `--psi-motion-settle-duration: 0s` on the bar. */
export function NavBar({ brand, actions, children, navLabel, fluid = false, brandAlign, linksAlign = "end", hideLinksBelow, surface = "always", className, ref, ...rest }: NavBarProps) {
  const barRef = useRef<HTMLElement | null>(null);
  const setRef = useMergedRef(barRef, ref);
  useOwnWidth(barRef);
  const clearsAtTop = surface === "scrolled";
  useScrolledUnder(barRef, clearsAtTop);
  // The bar and not its <nav>, which comes and goes with the links.
  useTravellingMark(barRef, linkMark);
  const alignSidebar = brandAlign === "sidebar";
  const cls = [
    styles.navbar,
    alignSidebar && styles.brandSidebar,
    linksAlign === "center" && styles.linksCenter,
    clearsAtTop && styles.clearsAtTop,
    className,
  ]
    .filter(Boolean)
    .join(" ");
  const linksCls = [
    styles.links,
    hideLinksBelow === 560 && styles.hiddenBelow560,
    hideLinksBelow === 960 && styles.hiddenBelow960,
  ]
    .filter(Boolean)
    .join(" ");
  const hasLinks = Children.toArray(children).length > 0;
  return (
    <header ref={setRef} className={cls} {...rest}>
      <div className={`${fluid || alignSidebar ? styles.fluid : "psi-container"} ${styles.inner}`}>
        {brand != null && <div className={styles.brand}>{brand}</div>}
        {hasLinks && (
          <nav className={linksCls} aria-label={navLabel}>
            {children}
          </nav>
        )}
        {actions != null && <div className={styles.actions}>{actions}</div>}
      </div>
    </header>
  );
}
