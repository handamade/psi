# App frame, header and drawers (D213)

Date: 2026-12-25. Status: **Implemented** on branch `claude/d213-app-frame-ebaebd`.

What an app had to write by hand around `AppShell` and `NavBar`, one fault that made a page longer than its window, and a
drawer whose buttons stand at the bottom. The owner approved the scope on 2026-12-25, the drawer on condition of seeing
pictures; the defaults below are this spec's. D213 was checked free on `main` and every remote branch at spec time.

## What was measured

On `main` at `bd2aba2b`, in Chromium and WebKit with the same result, in a window 1280 by 800.

| What | Before |
| --- | --- |
| The page with one hidden word at the end of `main` | 1,737px |
| The page with one hidden word at the end of a long sidebar | 3,241px |
| The bottom of the footer of the two short drawers in Storybook | 233px and 169px of 800 |
| Where `position: sticky; top: 0` stops in `main` | 24px down: at the edge of its padding |

## Decisions

### D213: the frame's parts take props for what apps did by hand; everything new is off until asked for, except the drawer's footer

#### `AppShell`

1. **The shell is the box for what is absolutely placed in it, and cuts it at its bottom edge.** `position: relative` and
   `overflow: visible clip` on the shell. Hidden text far down `main` or the sidebar no longer makes the document scroll. The sidebar was
   not asked for; it has the same fault from the same cause. On paper the shell cuts nothing.

   The first version, merged and never released, positioned `main` and the sidebar and gave the header `order: 1` to be painted after them. Safari paints
   and hit-tests by the order in the document, whatever `order` says, so there a menu that hangs out of an app's own header lay under the page.
   Measured in Chromium 149 and WebKit 26.5, on a menu with `position: absolute` in a header that is not a `NavBar`:

   | | 0.48.0 | `main` positioned, `order: 1` | header `z-index: 100` | header `z-index: 1` | the shell |
   | --- | --- | --- | --- | --- | --- |
   | The menu lies over the page | yes | **not in WebKit** | yes | yes | yes |
   | A menu at `z-index: 10` over a page's element at 2 | yes | yes | yes | **no** | yes |
   | A menu at 1000 over a page's element at 500 | yes | yes | **no** | **no** | yes |
   | A page's own overlay at 50 covers the header | yes | yes | **no** | yes | yes |
   | A `NavBar`'s menu over a page's element at 50 | yes | yes | yes | **no** | yes |
   | The document grows with hidden text | **1,805px** | 0 | 0 | 0 | 0 |
   | `offsetTop` in `main` as in 0.48.0 | yes | **no** | **no** | **no** | yes |
   | A menu taller than the window can be scrolled to | yes, the frame slides | yes | yes | yes | **no** |

   It cuts downwards only. Cut at the sides too, the last button of a header wider than the window could not be reached: at
   360px "Account" in Storybook ends at 412px, and neither scrolling nor focus brought it into view. With the sides free the
   document scrolls the 52px, as in 0.48.0. So hidden text at the end of content wider than `main` still widens the document.

   The shell keeps the stacking an app has today. Its price is the last row: such a menu has to scroll by itself, as `Menu` does.
   A menu with no `z-index` is still under a positioned element of the page, such as a sticky table header, as in 0.48.0.

   Focus on a hidden input scrolls to it only if its box is inside the scroller. The label of `Checkbox` and `Radio` was that box
   already; `Switch` gets the same line. Anything of an app's own that is hidden and takes focus needs one.
2. **`focusKey`**, `"F6"` by default, `null` for none: `ToastRegion`'s prop, with its way of writing a key. The same key with
   Shift goes back. A key that types a character does nothing where someone types; F6 works there, as before.
3. **`stickyBanner`** keeps the banner slot in view while `main` scrolls.
   - The banners' tints are translucent, so the slot paints an opaque colour under them: `--psi-app-shell-banner-bg`, the
     page's background, or the frame's own under `frameTheme`.
   - What focus scrolls into view lands under the banner and not behind it: `main` gets a `scroll-padding` of the banner's
     height, measured (WCAG 2.2 *Focus Not Obscured*).
   - **A banner taller than half of `main` scrolls away as without the prop**, on a phone or at 400% zoom.
   - On paper it does not stick.
4. **`pageMaxWidth`**, a number of px: the page's largest width, centred, without `main`'s padding in it. Banners stay
   edge to edge and the scrollbar stays at the edge. The page is then inside one more `<div>`; without the prop the page
   stays `main`'s direct child, as D113 decided. Adding or removing the prop would mount the page again, so `Infinity` is a
   value: the `<div>` without a limit.

#### `NavBar`

5. **`linksAlign="center"`** puts the links on the bar's centre axis: three columns, the outer two equal. A long brand or many
   actions push the links off the axis and never go under them. Only in a bar under 560px does a long brand take more lines, as it
   does without the prop.
   `"end"`, against the actions, stays the default.
6. **`surface="scrolled"`** leaves out the bar's background, blur and line until something has scrolled under it. The bar keeps
   its height. It follows what scrolls: in an `AppShell`'s `header` that is `main`; elsewhere the nearest scrolling box
   around the bar, or the window. It is set on the element and renders nothing again. Until React runs the bar has no surface.
   `"always"` stays the default.
7. **A bar under 320px wide pads its sides by 16px at most**, in any window. It kept the window's 40 or 24. The least that
   holds a brand and one button goes from 144px to 96px. `brandAlign="sidebar"` is left alone: its brand is placed from the padding.

#### `Dialog`

8. **A drawer's footer is at the bottom of the screen, however short its content.** It was under the content. In a centred
   dialog, in a drawer whose body scrolls and on paper nothing changes. It has no switch: a drawer is as tall as the
   window, and its buttons belong where a thumb and the eye look for them.

#### Small additions

9. **`count` on `Segment`,** as on `Tab`: its text joins the name ("Blocked 4"). It is never cut: the label gives way, down to two characters. On a
   selected segment a neutral count takes the label's colour, which the contrast gate holds on that tint. While
   `overflow="select"` shows a `Select`, the option has the count's text too.
10. **`icon` on `BreadcrumbItem`,** before the name, inside the link: 16px, decorative, passed without a size. The name stays
    required. In the "…" menu a level is its name alone, since a `MenuItem` has no icon.

#### Upkeep

11. **`useSidebarOverlay.ts` and `ToastRegion.tsx` read the one list of what can take focus** (`internal/focus/tabStop.ts`). A
    `summary`, an `iframe`, a player and editable text now count in both. What is hidden no longer counts in a toast.

## Limits

- `stickyBanner` and a `Table` with `stickyHeader` whose scroller is `main`: both stop at the top, and the banner covers the
  header. Put such a table in a `TableContainer`.
- In HTML from a server, an `AppShellBanner` in a page with `pageMaxWidth` is as wide as the page until React runs.
- `surface="scrolled"` does not follow panes that scroll inside `main`, such as a `SplitPane`. Keep the surface there.
- A toast's announcer line is still not heard over another library's modal with no Psi `Dialog` under it (D207). No small and
  safe way showed: Psi would have to put its live region into that library's dialog.
- Psi's own site keeps its hand-written header here. What it does by hand is `linksAlign="center"`, `surface="scrolled"` (always
  in the docs shell), and `--psi-navbar-height`, `--psi-navbar-bg` and `--psi-navbar-blur`. A mark for the current section is not among them.
