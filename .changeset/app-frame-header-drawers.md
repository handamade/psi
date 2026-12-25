---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

`AppShell`, `NavBar` and drawers take on what apps did by hand around them.

- `AppShell`: `stickyBanner` keeps the banners in view while the page scrolls. `pageMaxWidth` is the page's largest width, in px. `focusKey` changes F6 and Shift+F6, or turns them off with `null`.
- `AppShell`: visually hidden text far down `main` or the sidebar no longer makes the whole document scroll.
- `Switch`: focus on one far down a box that scrolls now scrolls to it.
- `NavBar`: `linksAlign="center"` puts the links on the bar's centre axis. `surface="scrolled"` shows the bar's background, blur and line only once content has scrolled under it.
- `Dialog`: a drawer's `footer` is at the bottom of the screen, however short its content.
- `Segment` takes a `count`, as `Tab` does, and `BreadcrumbItem` an `icon`.
- New token: `--psi-app-shell-banner-bg`, the surface under banners that stay.

**Upgrade notes:**

- `Dialog`: in a drawer whose content is shorter than the window, the footer moves from under the content to the bottom of the screen.
- `AppShell`: the shell cuts what goes past its bottom edge, where it made the document scroll. A menu of an app's own that hangs out of the header and goes past that edge needs its own scrolling; `Menu` has it.
- `AppShell`: an element with `position: absolute` and no positioned parent of its own is placed against the shell; it was placed against the window. In a shell that fills the window nothing moves.
- `NavBar`: a bar under 320px wide has 16px at its sides, where it had 24px or 40px. With `brandAlign="sidebar"` nothing changes.
- `AppShell`: focus that goes into a sidebar lying over the page can land on editable text, an `iframe` or a media player, when one comes first.
- `ToastRegion`: when a toast without a dismiss button hands focus on, a control in it that is hidden no longer takes it, and a `summary` or editable text can.
