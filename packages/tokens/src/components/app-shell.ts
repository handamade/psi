/** AppShell component tokens (--psi-app-shell-*) — D88.
 *
 * sidebar-width is a deliberate default for the sidebar column of the frame.
 * 16rem is a standalone literal, matching --psi-toolbar-control-width: no
 * shared scale reaches this range (sizeScale tops at 48, spacingScale at 144,
 * both for heights and gaps, not column widths). The header's height stays
 * --psi-navbar-height: the NavBar owns it.
 *
 * sidebar-bg, sidebar-fg and focus-ring alias the semantic layer, so under a
 * `data-psi-theme="dark"` sidebar inside a light page they re-resolve dark:
 * colour tokens are declared under `:where(:root, [data-psi-theme])`. The
 * geometry here (width, padding, radius, border width) is declared at `:root`
 * alone, so a themed sidebar or header keeps the page's value (D139). The
 * theme paints no background of its own: the sidebar paints sidebar-bg.
 *
 * No contrast pair added: fgPrimary on bgPrimary is already gated in every
 * theme, dark included, and the pinned pair count does not move.
 *
 * D110 — bg, main-bg and main-radius draw a frame whose main is a surface with
 * a rounded top-start corner. They paint nothing by default, not a semantic
 * alias: main-bg at --psi-bg-primary would paint over whatever a consumer shows
 * behind the frame. bg shows only behind the corner, so it holds no text, and
 * it must equal the canvas of the theme on the header and the sidebar. No var()
 * reaches a sub-theme from the page's scope and --psi-bg-inverted is another
 * colour, so it is the sub-theme's value, written in the theme file. main-radius
 * is its own token: --psi-surface-radius also rounds Dialog, Panel, Menu, Table
 * and Toast. No contrast pair added: main takes page content, which fgPrimary on
 * bgPrimary already gates for the expected value.
 *
 * D113 — main-padding-inline and main-padding-block pad the page inside main,
 * and the banner wrapper cancels them to sit edge to edge. The default is a
 * real 24px, not 0: a page that touches the frame's edges is no look to keep.
 * The keys carry no bg, fg or border segment, so they stay out of the colour
 * scope map, as the control geometry keys do (D54).
 *
 * D114 — sidebar-border and sidebar-border-width draw a line on the sidebar's
 * inline-end edge, the same pair as navbar's. Width 0 by default: no line and
 * no pixel. A transparent colour would have kept the pixel (D110 found that on
 * NavBar); `var(--psi-border-width)` turns the line on (D157). The colour resolves under the sidebar's theme. No contrast pair: the
 * line separates two regions and identifies no control.
 *
 * D140 — sidebar-padding insets the sidebar's tree, 8px, which was hardcoded in
 * app-shell.module.css. A token now, so a NavBar's brand column
 * (--psi-navbar-brand-inset) follows it to the sidebar's icon column.
 *
 * D142 — sidebar-duration and sidebar-ease time the sidebar's open and close
 * under `sidebarMotion="slide"`: the column, the fade, main's corner. They alias
 * D141's `move` preset (200ms, --psi-ease-soft), so prefers-reduced-motion
 * zeroes them, and the theme gate holds a theme's duration to a step or a
 * preset. Page-scoped: a sidebar sub-theme keeps the page's timing.
 *
 * D185 — frame-bg, frame-main-bg and frame-main-radius are what the shell
 * paints under `frameTheme`, in place of sidebar-bg, bg, main-bg and
 * main-radius. frame-bg is one colour for the header, the sidebar and the
 * surface behind main's corner, all three under the frame's theme, so nothing
 * can drift apart. It is bg-secondary, not bg-primary: with one theme on the
 * page and the frame, bg-primary would be main's own colour and no frame would
 * show. frame-main-bg and frame-main-radius are read from the page's theme.
 * component-text.ts holds text and the focus ring on both surfaces.
 *
 * banner-gap spaces the banners in the banner slot. 0px, not 0: it is used
 * inside calc().
 *
 * D213 — banner-bg is the surface under banners that stay in view: a Banner's own
 * tint is translucent, and the page scrolls under it. It is the page's colour, so
 * a Banner looks as it does in the flow. No contrast pair added: Banner's own
 * pairs are gated over bg-primary. Under a frame theme it is frame-main-bg.
 *
 * D188 — the closed sidebar as a rail, and the sidebar over the page.
 * rail-width is what a NavTree entry needs to show its icon alone: the
 * sidebar's padding, the entry's (--psi-nav-tree-item-padding-inline, D189) and
 * the icon, so an icon keeps its place when the sidebar closes. 56px, 44px under
 * compact. rail-current-bg, rail-indicator and rail-indicator-width mark the
 * group that holds the current page, whose own entry a rail does not draw; they
 * alias NavTree's. overlay-margin is what the overlay always leaves of the page, to
 * see and to press. scrim and overlay-shadow are Dialog's: the overlay is modal. */
export const appShellVars: Record<string, string> = {
  "sidebar-width": "16rem",
  "sidebar-padding": "var(--psi-space-8)",
  "sidebar-bg": "var(--psi-bg-primary)",
  "sidebar-fg": "var(--psi-fg-primary)",
  "sidebar-border": "var(--psi-border-faint)",
  "sidebar-border-width": "0",
  "sidebar-duration": "var(--psi-motion-move-duration)",
  "sidebar-ease": "var(--psi-motion-move-ease)",
  "focus-ring": "var(--psi-border-focus)",
  bg: "var(--psi-transparent)",
  "main-bg": "var(--psi-transparent)",
  "main-radius": "var(--psi-radius-0)",
  "frame-bg": "var(--psi-bg-secondary)",
  "frame-main-bg": "var(--psi-bg-primary)",
  "frame-main-radius": "var(--psi-radius-12)",
  "main-padding-inline": "var(--psi-space-24)",
  "main-padding-block": "var(--psi-space-24)",
  "banner-gap": "0px",
  "banner-bg": "var(--psi-bg-primary)",
  "rail-width": "calc((var(--psi-app-shell-sidebar-padding) + var(--psi-nav-tree-item-padding-inline)) * 2 + var(--psi-nav-tree-icon-size))",
  "rail-current-bg": "var(--psi-nav-tree-item-bg-current)",
  "rail-indicator": "var(--psi-nav-tree-indicator)",
  "rail-indicator-width": "var(--psi-nav-tree-indicator-width)",
  scrim: "var(--psi-scrim-heavy)",
  "overlay-margin": "var(--psi-space-48)",
  "overlay-shadow": "var(--psi-shadow-modal)",
};
