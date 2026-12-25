---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

`AppShell`, `NavBar` and drawers take on what apps did by hand around them.

- `AppShell`: `stickyBanner` keeps the banners in view while the page scrolls. `pageMaxWidth` is the page's largest width, in px. `focusKey` changes F6 and Shift+F6, or turns them off with `null`.
- `AppShell`: visually hidden text far down `main` or the sidebar no longer makes the whole document scroll.
- `NavBar`: `linksAlign="center"` puts the links on the bar's centre axis. `surface="scrolled"` shows the bar's background, blur and line only once content has scrolled under it.
- `Dialog`: a drawer's `footer` is at the bottom of the screen, however short its content.
- `Segment` takes a `count`, as `Tab` does, and `BreadcrumbItem` an `icon`.
- New token: `--psi-app-shell-banner-bg`, the surface under banners that stay.

**Upgrade notes:**

- `Dialog`: in a drawer whose content is shorter than the window, the footer moves from under the content to the bottom of the screen.
- `AppShell`: `main` and the sidebar are positioned. An element in them with `position: absolute` and no positioned parent of its own is placed against them and scrolls with them; it was placed against the window. They are also the `offsetParent` of what is in them: code that scrolls `main` to `el.offsetTop - main.offsetTop` must drop the subtraction.
- `AppShell`: the header is painted after `main`, so a menu that hangs out of an app's own header without a `z-index` still lies over the page.
- `NavBar`: a bar under 320px wide has 16px at its sides, where it had 24px or 40px. With `brandAlign="sidebar"` nothing changes.
- `AppShell`: focus that goes into a sidebar lying over the page can land on editable text, an `iframe` or a media player, when one comes first.
- `ToastRegion`: when a toast without a dismiss button hands focus on, a control in it that is hidden no longer takes it, and a `summary` or editable text can.
