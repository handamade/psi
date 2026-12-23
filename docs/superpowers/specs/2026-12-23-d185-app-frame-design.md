# One frame colour and page banners (D185)

Date: 2026-12-23. Status: **Implemented** on branch `claude/d185-app-frame-319dd4`.

Requests about the frame of an app: one theme for its header, sidebar and the surface around the page, and banners a page
can raise from inside itself. The first real use is a consumer app that builds this frame by hand today. The owner
approved the scope and the defaults below.

D185 was checked free on `main` and every remote branch at spec time.

## What was there

1. **A frame took five settings in three places** (D110): `sidebarTheme`, `data-psi-theme` and two tokens on the
   `NavBar`, and three tokens in the page's theme, one of them a literal copy of the frame theme's canvas. D110 decided
   against a `headerTheme` prop. **This decision reopens that.**
2. **The shell's own focus rings kept the page's colour.** The wrapper F6 focuses had no theme, only the `NavBar`
   inside it. Contrast of the page's ring on another theme's frame, needed 3:1:

   | Page | Frame | On `bg-primary` | On `bg-secondary` |
   | --- | --- | --- | --- |
   | light | dark | 2.88 | 2.65 |
   | acme | dark | 2.73 | 2.51 |
   | light | ember | 2.90 | 2.84 |
   | acme | ember | 2.74 | 2.69 |

3. **A banner could only come from above.** `banner` is a prop of the shell, so a page's own notice had to travel up
   through the app's state. `banner={false}` left an empty wrapper in the page, and two banners touched, always.
4. **No name for a 56px bar.** `size-*` stops at 48.
5. **`body`'s 8px margin made the page scroll by 16px,** and no page said so.
6. **The dark formula wrote its greys' tint as a fixed number,** 0.02 for `fill-neutral4`, whatever the ink's was. A theme with
   a near-grey ink got brown or pink surfaces.
7. **The theme gate refused a palette colour without help.** It cut a name such as `--psi-palette-brandNight` at the
   first capital and did not say what to write instead.

## Decisions

### D185: `frameTheme`, `AppShellBanner`, and greys that follow the ink

#### 1. `frameTheme`

```tsx
<AppShell frameTheme="dark" header={<NavBar fluid … />} sidebar={<NavTree … />}>
```

- **One theme name** for the header, the sidebar and the surface behind `main`'s corner. It gives the whole look: one opaque
  colour, no line under the header, and `main` as a surface with a rounded top-start corner.
- **The colour is the frame theme's `bg-secondary`,** the raised surface, not `bg-primary`. With one theme on both, `bg-primary` is the page's own colour and no frame would show. Measured, page against frame: light 1.09:1, dark 1.09:1, acme 1.09:1, ember 1.02:1.
  Text in the semantic colours was already held to AA on it in every theme.
- **A theme that recolours its own `NavBar` or sidebar text** for a bar of another colour sets `app-shell-frame-bg` to that
  colour as well. Without it, light text meant for a dark bar lands on a light `bg-secondary`. The build checks that text
  once the token is set, and not before: a theme with such a bar and no frame is right as it is.
- **`main` paints the page's `bg-primary`,** the surface every theme gate already measures text on.
- **Three tokens:** `--psi-app-shell-frame-bg`, set in the frame's theme; `--psi-app-shell-frame-main-bg` and
  `--psi-app-shell-frame-main-radius` (12px), set in the page's. A theme that moves one of the two colours has the text and
  the focus ring on it checked by the token build.
- **The focus rings are the frame's.** The header, the sidebar and the skip link carry its theme. Its ring on its own
  frame: light 6.45:1, dark 8.05:1, acme 6.98:1, ember 8.24:1.
- **With `sidebarTheme` as well, `sidebarTheme` wins for the sidebar,** being the narrower one; the header and the frame keep
  `frameTheme`. The sidebar still paints `frame-bg`, so the same name in both is the same as `frameTheme` alone.
- **With `frameTheme`, the `-frame-*` tokens replace** `-bg`, `-main-bg`, `-main-radius` and `-sidebar-bg`, and the header's
  `NavBar` gets its background and line from the shell. An app that moves from the D110 recipe removes its settings.
- **DOM:** one empty element behind the other parts paints the corner and holds the skip link. Without `frameTheme`
  nothing changes: same DOM, same look, and a `NavBar` on its own keeps its translucent background.

#### 2. `AppShellBanner`

```tsx
function OrdersPage({ stale }) {
  return (
    <>
      <AppShellBanner>{stale && <Banner variant="warning" … />}</AppShellBanner>
      <PageHeading>Orders</PageHeading>
    </>
  );
}
```

- **Anywhere below an `AppShell`,** its content shows in the shell's banner slot. It leaves with the page that rendered
  it. It has one prop, `children`.
- **It is in place before the first paint** and moves nothing. The wrapper is there only while something is in it:
  `null`, `undefined`, a boolean or an empty string is nothing, for the `banner` prop too.
- **Several stack in a column,** the `banner` prop's first, then each part in the order its content appeared.
  `--psi-app-shell-banner-gap` spaces them, `0px` by default.
- **On the server it renders where it stands,** since a server cannot fill an element it has already sent. Styled as the
  slot is, so as the first thing in the page nothing moves when React takes over. Anywhere lower, it moves up then. Taking over makes
  the content anew: state inside it starts again, and focus inside it is lost. State also starts again when the page suspends.
- **Outside an `AppShell`** it renders its content in place, so a page can be shown on its own.
- **It announces nothing,** as the `banner` prop does not (D113).

#### 3. Smaller things

- **`--psi-navbar-56-height`,** 3.5rem. A theme sets `"navbar-height": "var(--psi-navbar-56-height)"`. The default stays
  64px.
- **`margin: 0` joins the root rules** on the Installation page and wherever else they are shown, and `AppShell`'s page says why. Psi
  still ships no rule for `body`.
- **A page that paints its own background on the shell** in unlayered CSS beats Psi's, which is in a layer. The
  `AppShell` page says so.
- **The gate names the colour whole and says what to do:** bind a semantic token, and set that token's formula to change its
  colour. It still refuses, because no contrast check reads a palette colour.

#### 4. Greys that follow the ink

The dark formula's tints are now multiples of the ink's: `bg-primary` 0.5, `bg-secondary` 0.75, and `fill-neutral1` to `6` 0.6, 0.75, 0.9, 1, 1.1
and 1.25. Psi's dark ink is 0.02, so those are the old numbers there. `fg-primary` keeps its fixed 0.01: it is anchored on
the canvas, not on the ink.

| Theme | Colours moved | Largest move (ΔE) |
| --- | --- | --- |
| light, dark, acme | 0 | 0 |
| **ember** | **6** | **3.5** |
| generated, muted green, dark | 15 | 5.7 |
| generated, calm fintech, dark | 12 | 3.8 |
| generated, balanced orange, dark | 14 | 3.5 |
| generated, vivid violet and electric blue, dark | 0 | 0 |
| generated, all five, light | 0 | 0 |

ΔE is CIEDE2000; about 2 is where a side-by-side difference starts to show. Ember's are its greys, `fill-neutral1` to `6`: `#15110c` to `#13110e`, `#1a150f` to `#181512`, `#221c14` to `#201c18`, `#2a2319` to `#27231e`, `#322a1f` to `#2f2a25`, `#3b3125` to `#37322b`.
Every contrast gate passes, also over 360 hues, 5 strengths and both modes of the generator.

**A dark theme an app generated earlier and saved moves too,** because its file keeps only its corrections on top of this
formula. Those were solved to exactly 4.5:1 against the old surfaces, so some now miss: of 600 saved dark themes (120
hues, 5 strengths) 77 fail the build, 41 muted, 32 calm and 4 balanced, by 0.04 at most (4.46 for 4.5). It fails loudly and names the
pair. Generating it again fixes it, and so does raising the named text colours' lightness by 0.005: all 77 then pass. Light
themes are untouched. This is the change's one breaking case.

The formula language gains `scale(n)`, a multiple of the anchor's channel, exported with `set`, `delta` and `cap`.

## Defaults

`frameTheme` is off. The frame is `bg-secondary`, the corner 12px, the banner gap 0, the bar 64px. The narrower theme
prop wins. Banners stack in the order they appear.

## Not in this change

The sidebar's motions, saved scroll positions, hooks on the shell's parts and small screens; `NavTree`'s looks; F6's
order. Each has its own decision. A hand-built header, with a theme on the `NavBar` and no `frameTheme`, keeps the page's ring on its wrapper:
`frameTheme` is the fix.

## Verification

- Unit: the part, the props, the tokens, the gate's message, the generator over 360 hues.
- Browser: both looks in light, dark and ember, the corner open, closed, sliding and right-to-left; rings of the skip
  link, header and sidebar at 3:1 or more; a banner that mounts, leaves, changes with the page and arrives from the
  server, each with no layout shift.
