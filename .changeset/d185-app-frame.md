---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

One theme for the whole app frame: `<AppShell frameTheme="dark">` puts the header, the sidebar and the surface around the page in one theme and one opaque colour, with no line under the header and the page as a rounded surface. The `NavBar` needs no settings, and the focus rings on the frame show on its colour. `--psi-app-shell-frame-bg`, `--psi-app-shell-frame-main-bg` and `--psi-app-shell-frame-main-radius` tune it. (D185)

`AppShellBanner` is a page's own banner: render it anywhere in the page and its content shows in the shell's banner slot, and leaves with the page. Several banners stack, `--psi-app-shell-banner-gap` apart.

`--psi-navbar-56-height` names a 56px bar. A dark theme's greys now follow its ink colour, so a neutral ink gives neutral greys. `scale()` joins the theme formulas. When the theme gate refuses a palette colour, it names it in full and says what to use instead. The Installation page's root rules include `margin: 0` on `body`.

**Upgrade notes:**

- `AppShell`: the `banner` wrapper is a flex column, so vertical margins on banners inside it no longer collapse. `--psi-app-shell-banner-gap` spaces them.
- `AppShell`: `banner={false}` (and `true` or an empty string) renders no wrapper. It used to leave an empty, hidden `<div>` at the start of `main`.
- `ember` theme: the grey surfaces `--psi-fill-neutral1` to `6` lose some of their brown, such as `#2a2319` to `#27231e`. `light`, `dark` and `acme` do not change.
- Your own `base: "dark"` theme: its greys change when the ink's chroma is not 0.01, and so do the page and raised surfaces unless the theme sets them.
- Breaking, `buildThemeCss` and `psi-theme`: a dark theme that a past release derived and you keep in a file can now be refused, because a text colour lands at 4.46 to 4.49 where 4.5 is needed. Derive it again, or raise the named colour's `l` by 0.005.
