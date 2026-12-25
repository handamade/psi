# Known faults in contrast, the app frame and layout (D207)

Date: 2026-12-24. Status: **Implemented** on branch `claude/focused-moore-3ccbbd`.

Sixteen faults that were known and small, taken together. Each was tried on `main` at `ccf5465d` first. One of them happens
only in part (7), and one never did but had nothing to keep it so (4). Each fix is held by a gate or a test that failed there. D207 was checked free on `main` and every remote branch at spec time.

## What was measured

Colours by script, in Psi's four themes and in 180 generated themes for each of light and dark. "Surfaces" are the page, a
Panel or a table row, a hovered row, and a selected row.

| Fault | Before |
| --- | --- |
| A solid neutral `Tag` or `StatusTag` against its surface | light 1.06 / 1.15 / **1.00** / 1.05, dark 1.17 / 1.07 / **1.00** / 1.22 |
| Link in an alert, generated themes, lowest | danger **4.25**, success **4.00**, warning **3.93**, neutral **4.37** |
| Error text in an alert, generated themes, lowest | danger **4.01**, success and warning **3.92**, neutral **4.32** |
| `accent-subtle` button in a selected row, hovered | light **4.27**, dark **4.33**, acme **4.28**, generated **4.15** |
| The same, pressed | light **3.88**, dark **3.83**, acme **3.82**, generated **3.79** |
| Pressed `danger` menu item | 6.39 and more: right, with nothing that kept it so |

Psi's own four themes pass every alert pair (4.72 and more). In the browser: a `Tag` outside a `Combobox` drew no edge in
forced colours, a hovered menu item looked like the rest, and a disabled `Select`'s arrow measured 2.6 to 2.8:1. Three toasts
of ten lines left a third of the last one on a 560px window with no way to scroll. A radio in a scrolling box made the page
2,216px longer than the window. A `NavBar` in a 160px pane ran 35px past it.

## Decisions

### D207: each fault, with the smallest fix that removes its cause

#### Contrast

1. **A solid neutral tag has a background of its own.** New semantic token `fillTintNeutralStrong`, `fgPrimary` at 12%:
   twice the subtle tag's 6%. `Tag` and `StatusTag` read it for `neutral`. It measures 1.23 to 1.41 on all four surfaces in
   every theme, and its label 8.0 and more. The gate asks 1.2 of Psi's themes and warns an app's. Under an app's
   pale ink the tint is thinned until the label reads. A theme built before this
   release has no such colour and falls back to `fillNeutral3`, the old one. A label of an app's own that read on the old
   background and does not on this one is a warning.
2. **Text in an alert is gated.** `alertTextPairs`: `fgAccent` and `fgDanger` on `fillNeutral3` and the three status tints,
   over the page and a Panel, at 4.5. Generated themes solve for it, so their links and errors get slightly stronger. An
   app's own theme is warned, not stopped: it built before.
3. **The label of an `accent-subtle` button grows stronger with its background.** `--psi-button-accent-subtle-fg-hover` and
   `-fg-active` mix 15% and 30% of `fgPrimary` into the label. The least that clears 4.5 on all four surfaces in every
   theme, in steps of 5%: 4.64 hovered, 4.61 pressed. The background does not change. A label a theme sets itself is the
   label in every state, unless the theme sets those too: white on a solid fill must not be mixed with dark ink.
   The label of a `danger-subtle` button does the same, added after the sixteen: `--psi-button-danger-subtle-fg-hover` and
   `-fg-active` mix in 30% and 45%, the least in steps of 5%. It read 4.49 hovered and 4.00 pressed in light on the page, and
   4.09 and 3.63 on a selected row; in 360 generated themes for each mode, 3.44 and 3.15 there. Now the lowest is 4.58 and 4.64.
   `IconButton` has neither variant.
4. **The pressed `danger` menu item is gated**, with no colour changed.
5. **Forced colours.** Every `Tag` has a 1px edge inside its box, as in a `Combobox`. The menu item under the pointer, or whose submenu is open, takes
   `Highlight`. A disabled `Select` is not faded as well as grey. `StatusTag` is left as it is: its shape shows.

#### The app frame

6. **The header and the sidebar have names on F6.** Each wrapper is a `group` named "Header" or "Sidebar" while F6 has
   focus on it: `words.AppShell.headerLabel` and `sidebarLabel` replace them. A group is not a landmark, so the `banner` and
   the `navigation` inside are still announced once. At rest it has no name, because axe's `region` rule takes one outside a
   landmark for content, and would report every page with an `AppShell`.
7. **Another library's native modal is seen in an open shadow root** on F6, which leaves the key alone under it, and on
   Escape while the sidebar lies over the page: Escape closed the sidebar and left the dialog open.
   The other half of this fault no longer happens. D188 lists a dialog that is not Psi's, in an `inert` `main`, as one that
   cannot be used. In Chromium 149 and WebKit 26.5 it takes focus and clicks, in a shadow root too: a modal dialog is not
   inert because its ancestor is. Nothing was added for it; a test holds it. Not checked in Firefox, which did not start here.
8. **An icon rail inside a dialog or a popover hides its names.** Only a popover or a dialog inside the sidebar is left out.

#### Toasts

9. **F8 goes to the notifications.** `focusKey` on `ToastProvider` and `ToastRegion`: another key, with modifiers as in
   `"Alt+T"`, or `null` for none. It does nothing in a text field, with no toast on the screen, under a modal, or when the
   app has prevented the event. When the last toast goes while the stack itself has focus, focus goes back where it was. F6 does not reach the stack, which is outside the frame.
10. **A stack taller than the window scrolls, whatever its count.** It was a stack of four, or a window under 480px.

#### Layout

11. **A `NavBar` narrower than 320px does in any window what it did in a window that narrow (D189).** It measures itself: a
    container query would take its width from its content away, as D189 says. The media query stays for the first paint.
12. **A `Radio`'s hidden input stays in its label,** as a `Checkbox`'s has since D200.
13. **`--psi-space-0` is `0px`.** `calc()` drops a declaration that adds a bare 0 to a length.
14. **A server-drawn chart with a fixed `width` does not move when React takes over.** It is drawn with the default layout,
    because a server cannot read tokens. Where the page's layout is another, compact density or an app's own, it now keeps
    its room and is not painted until React has read them. With scripts off it is painted as before, and on a page that
    never runs React it is painted after 4 seconds.
15. **`Split` says what it uses instead of a `minSize` it cannot,** for `NaN`, a fraction, and a value outside 0 to 50.
16. **`Split` can be a named group:** `groupLabel` puts `role="group"` and the name on the root. `label` still names the handle.

#### Arrows in forced colours, added after the sixteen

17. **The separators of a `Breadcrumb`, the arrow of a menu item that opens a submenu and the arrow of a `NavTree` group take
    the text's colour in forced colours.** Browsers force `color` on text and not on an `svg`, so an icon with a colour of
    its own kept the theme's: nearly gone with a light theme under a dark contrast theme. `NavTree`'s did so only where an
    app sets `--psi-nav-tree-chevron-fg`; by default it already has the text's colour. A browser test now reads every
    story for a visible icon in a colour that is neither the text's nor the system's, and found these three alone.

#### Two states in forced colours, added after the arrows

18. **A disabled menu item takes `GrayText`,** as a `Chip`, a `Button` and a day in a `Calendar` do, with its arrow and what
    it holds. Its colour was the theme's, which the browser drops, so it looked like an item that works. An icon with a
    colour of its own and the edge of a `Tag` are grey too: the browser forces neither.
19. **The bar of the current page in a `NavTree` is drawn in `Highlight`, 3px wide at least.** It is a background and was
    dropped with the item's surface, which left the medium weight alone, and a gap in the guide line where a look has one.
    A look may have a bar of 1px on a line of 1px. In the system's two colours that reads as an unbroken line, so a
    thinner bar is raised to 3px, the default, still centred on the line; a wider one keeps its width. The colour lies on
    an opaque `Canvas`: Chromium's emulated `Highlight` is translucent, and over the guide line it came out as (4,0,58) on
    black. A group's bar in `AppShell`'s icon rail has the same least width. The surface stays dropped: the bar and the
    weight are the marks.

### Defaults chosen here

- 12% and not a border, so a solid tag keeps its size and looks like the other solid tags.
- F8 as the key, the one other libraries use for notifications.
- F8 puts focus on the stack itself, which is announced by its name; *Tab* then goes to the first button in it.
- "Header" and "Sidebar" as the names.

## Limits

- A `ToastProvider`'s or an announcer's line is still not heard over another library's modal that is in a shadow root, or that
  has no Psi `Dialog` under it. Psi would have to put its live region in that library's dialog without being asked. The way
  is what it was: a `PsiProvider` with `announce` inside that modal.
- A closed shadow root cannot be looked into.
- In a wide window a `NavBar` keeps that window's 24px side padding, so a brand and one button need about 140px.
- A `NavBar` that takes its width from its content, in a flex row, is narrower with the small gap. One that is about 320px
  wide can stay small after its room comes back.
- A theme file built with an earlier release takes the new tint from the theme on the page, a light one under a dark file.
  It is built again with the upgrade, as `checkThemeCss` says.
- Links in a `NavBar` do not wrap. An app that shows it in a narrow pane leaves them out.

## Follow-ups

- In forced colours other components have the faults of 18 and 19. Found by measuring every story and reading every state's
  rule in the source, and not fixed:
  - Disabled, and in the colour of what works: a `Tab`, a `Segment` of a `SegmentedControl`, an option of a `Combobox`.
  - Marked by a background alone: the current page in `Pagination`, and the option of a `Combobox` that the arrow keys are on.
    Neither has any other mark there. A `Skeleton` draws nothing at all.
  - Disabled, and faded instead of grey: `Checkbox`, `Radio`, `Switch`, `FileInput`. Grey and faded as well, which 5 found too
    faint in a `Select`: `Button`, `IconButton`, `Chip`, `Input`.
- At rest the label of a `danger-subtle` button is `fgDanger` on its tint, and no gate holds it on a row. Psi's own themes pass
  (4.54 and more). Generated ones do not: down to 4.26 on a hovered row and 4.02 on a selected one in light, 4.13 and 3.59 in
  dark. `fgDangerOnTint`, as in `Tag`, is the ink to try. It changes the look at rest.
