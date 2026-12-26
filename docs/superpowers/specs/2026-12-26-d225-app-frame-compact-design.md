# App frame and compact mode (D225)

Date: 2026-12-26. Status: **Implemented** on branch `claude/d225-app-frame-compact`.

What an app still wrote by hand around `AppShell` and `NavBar`, the limits D213 left in the frame, and the two parts of a dense screen
that compact density did not reach. The owner approved the scope on 2026-12-26; the defaults below are this spec's. D225 was checked
free on `main` and every remote branch at spec time.

## What was measured

On `main` at `2b7fa740`, in a window 1000 by 640.

| What | Before | After |
| --- | --- | --- |
| A `NavBar`'s row, default and compact | 64px, 64px | 64px, 48px |
| Tabs to panel, default and compact | 16px, 16px | 16px, 12px |
| A link with `aria-current` in a `NavBar` | the look of every other link | the text's full colour, a 2px line |
| A table's sticky header in `main`, under a 40px sticky banner | at `main`'s top, under the banner | at 40px, against the banner |

The last row was tried on a bare page first, in Chromium 149 and WebKit 26.5, with the same numbers.

## Decisions

### D225: the frame names itself, marks where you are, and gets lower in compact density

#### `AppShell`

1. **`headerLabel` and `sidebarLabel`** are the names F6 speaks at those two stops. A prop wins over `words.AppShell`, which wins over
   "Header" and "Sidebar": the order every other word has. The names are still set only while the stop has focus (D207).
2. **What is sticky in the page stops under sticky banners.** A sticky box stops at the *padding* edge of its scroller, so while
   the banners stay, `main`'s top padding is their measured height, and the banners are pulled up over it. A `Table`'s header
   with `stickyHeader`, or anything of the page's own with `top: 0`, stands against the banners. The page starts where it did. `Table` is
   not touched, and a sticky box in a scroller of its own, such as a `TableContainer`, is not moved.
   - Focus still stops below the banners only: a row can be under the *table's* header, as in any page without a
     `TableContainer` (D181). The docs say to use one for a table with links or buttons in its rows.
3. **Two limits stay, and the App frame guide says what to do.** A bar with `surface="scrolled"` follows one scroller; following every
   pane would need the shell to notice panes that come and go without scrolling. The page that has panes passes `surface="always"`.
   A page that fills `main` passes `pageMaxWidth={Infinity}`: a box as tall as `main` would end what is sticky in a longer page.

#### `NavBar`

4. **A link with `aria-current` in the links slot looks current:** `--psi-navbar-link-fg-hover`, the text's full colour, and a line under it,
   2px, in the same colour.
   - The colour is the one a link takes on hover. A theme that colours its own bar has set it, and the build checks it at
     4.5:1 on the bar. The accent has neither. An app that wants the accent sets it on its own link.
   - No new token. No element moves: the line is a text decoration. It is drawn in forced colours too.
   - `aria-current="false"` is not current. Links in a `Menu` that hangs from the slot are left alone.
   - **It reaches apps that set `aria-current` already**, as router links often do by themselves. An app's own unlayered rule wins.
5. **`hideLinksBelow={560}` or `{960}`** leaves the links out of a narrower window: Psi's two breakpoints, in px. It is
   CSS, so a phone's first paint is right. Out means `display: none`: no tab stop and no landmark. The actions keep the trailing edge.
   Psi cannot see whether the links are elsewhere, so the docs say that they must be: in the sidebar, a `Menu` or a bar of the app's own.

#### Compact density

6. **`--psi-navbar-height` is 48px in compact**, `4rem` by D174's second rule (x 0.75, on the spacing scale), which now reads a rem length
   and keeps it in rem. A 24px button has 12px above and below it. A 32px sidebar toggle fits.
   - **A height the app sets still wins:** in its CSS on the element with `data-psi-density`, on the bar or anywhere between, and in a
     theme's `componentOverrides`. For every other spacing token compact wins over a theme (D174); a theme that states a bar's height
     means that bar. One case loses, as for every token since D196: a value set *above* the element with the attribute.
   - `data-psi-density="default"` puts the bar back to 64px only inside a compact subtree. The other tokens are declared again on
     every element with that attribute; for this one it would have undone a height an app or a theme sets above it, in an app with
     nothing compact.
   - What reads the height follows by itself. The shell's header row is as tall as the bar, `main` and the sidebar start under it, and the
     banners are measured.
7. **`--psi-tabs-panel-gap`, 16px, is the space between a horizontal tab list and its panel**, and 12px in compact. It spaces nothing else, so
   it can be set without moving the tabs. A chart's title and switch stand in `Tabs`, so the whole
   chart is 4px less tall there; the drawing keeps the height it is given (D196). Vertical tabs keep their 24px,
   which is beside the panel and not above it.

#### Table columns at two densities (docs)

8. A column width in px fits one density: the text goes from 14px to 12px and the cell's padding from 16px to 8px. The guide gives a
   width that fits both, from the font and the padding token: `calc(8ch + 2 * var(--psi-table-default-cell-padding-x))`.

## Not in this decision

- A page footer, a bottom bar, a new navigation part.
- Psi's own site keeps its own link colour, its own 48px and its own narrow layout until the next release.
- Without sticky banners a table's sticky header in `main` stops 24px down, at `main`'s padding, with rows showing above it. That is
  as it was before D213, and not among the requests.

## Testing

- **Tokens:** the two compact values, the rem rule, and a theme's own bar height under compact.
- **Units:** the names' order; the classes of `hideLinksBelow`.
- **Browser:** the bar, `main`, sidebar and banners in both densities; an app's own height; the panel's gap and the tabs' own; the sticky header
  under banners, at the end of the page too; the current link's contrast and line in four themes; the links gone and back at the
  breakpoints; the guide's column width in both densities.
- **Pictures:** before and after of the same stories.
