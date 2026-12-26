---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
---

The app frame says where you are, and takes less room on a dense screen (D225).

- **A link with `aria-current` in a `NavBar` looks current.** It has the text's full colour and a line under it. Most routers set the attribute by themselves.
- **`NavBar` takes `hideLinksBelow={560}` or `{960}`**, which leaves its links out of a narrower window. Show them somewhere else there: in a `Menu`, in the sidebar or in a bar of your own.
- **`AppShell` takes `headerLabel` and `sidebarLabel`**, the names a screen reader says when F6 lands on the header and the sidebar.
- **A table's sticky header stops under sticky banners.** With `stickyBanner`, a `Table` with `stickyHeader` that scrolls with the page had its header under the banners.
- **Compact mode reaches the header and the tabs.** Under `data-psi-density="compact"` a `NavBar` is 48px tall, and a panel stands 12px under its tabs. `--psi-tabs-panel-gap` sets that space without moving the tabs.

The App frame guide covers links on a phone, pages with panes and pages that fill `main`. The guide Sizes and variants gives column widths that fit both densities.

**Upgrade notes:**

- `NavBar`: in compact density the row is 48px. It was 64px. A `--psi-navbar-height` you set on the element with `data-psi-density`, further in, or in that element's theme still wins. One set above that element does not reach the bar any more.
- `NavBar`: a link with `aria-current` in the links slot has the colour `--psi-navbar-link-fg-hover` and a line under it. It looked like the others. Your own CSS for it, outside `@layer`, still wins; `text-decoration: none` takes the line off.
- `Tabs`: in compact density a horizontal tab list stands 12px above its panel. It was 16px. A chart with its Chart and Table switch is 4px less tall in all; the drawing keeps its height.
- `AppShell` with `stickyBanner`: a sticky element of the page stops under the banners. It went under them. `main` has the banners' height as its top padding while they stay, whatever padding you set there; the page starts where it did. A page with `height: 100%`, such as a `Split`, is less tall by the banners' height, so it no longer goes past `main`.
