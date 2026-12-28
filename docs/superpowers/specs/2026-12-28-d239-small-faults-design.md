# Small faults left from 0.50.0 (D239)

Date: 2026-12-28. Status: **Implemented** on branch `claude/competent-kare-78a400`, section 9 on `fix/clear-button-grounds`. Release: 0.51.0.

What building real screens on 0.50.0 left over. The scope is approved; the defaults below are this spec's. Each claim was read or run on `main`
before anything changed. D239 was checked free on `main` and every remote branch.

## Decisions

### D239: small faults, and options that leave today's look alone

#### 1. `Tabs`: the list keeps its tab stop

- A router's link that was reached with an arrow key, left again and then enabled or taken away left its list with no tab stop. *Tab* passed the list by
  until the selection moved.
- The keyboard moves the stop on the page, not in React's state. When the element that held it is replaced, nobody gave it back. The shared hook now does,
  after every change of the items: when none of them can be reached, the one React holds as the stop is. `SegmentedControl` uses the same hook.
- `--psi-tabs-gap` is the space between tabs, 4px as before.

#### 2. The theme gate: status text on the frame's main surface

- A theme that sets `--psi-app-shell-frame-main-bg` had `fg-primary`, `fg-secondary`, `fg-accent` and the focus ring held there. `fg-success`,
  `fg-warning` and `fg-danger` were held on the page's own surfaces and not here. They are now, at 4.5:1.
- **A consumer's theme gets a warning; Psi's own would fail.** That is what D197, D207 and D219 did for every pair added after a theme could have been
  built: a patch of the design system must not stop an app's build. The warning has the code `contrast` and the group `tints`, as the danger label on a
  menu row has, and a cure where one exists.
- A theme that passes today and sets that surface may now say up to three lines more. Nothing else changes for it.
- `fg-tertiary` stays out. It is for marks beside text and is held on no surface.

#### 3. `useGridKeys`: *Tab* from a field goes to its own tile

- One stop for the whole wall means that *Tab* from an amount went to the next tile's amount, or to the button used last, wherever that was.
- New option `tile`, a selector for the box around one tile: `useGridKeys({ tile: "[data-tile]" })`. When a field or another control that keeps its own
  stop takes the focus, the wall's stop moves into that tile: to the item after the field, or the first one when none comes after.
- When the stop is already in that tile, after the field, it stays: a person who pressed *Buy* there comes back to *Buy*. One before the field moves on,
  because *Tab* would pass it.
- Without `tile` nothing changes: Psi cannot tell a tile from a row of a layout by itself, and guessing would move the stop of walls that work today.
- *Shift+Tab* from the price goes back to the field, because the browser's own order is kept. No key is taken over.
- **A guide of its own**, "Arrow keys between tiles": when to use it, the names it needs, `items`, `tile`, and what is left to the app. The API stays on the
  `Grid` page, which links to it. A page under Components is for a component; a hook has no picture, no tokens and no sizes to fill it.

#### 4. `CandlestickChart` takes `labels`

- D224 left `labels` out, because `candleLabels` names the four prices. The time column could then not be named, and the Table view headed it with the
  data's key.
- `labels` names a column by its key, as on the other charts. For a price column it wins over `candleLabels`, in the table, the tooltip and the spoken line:
  it is about this chart's data, and `candleLabels` may come from `PsiProvider`.
- `LineChart` and `BarChart` ignored a label for `x`. All three now use it to head the table's first column.

#### 5. `Table`: the last column can take the width that is left

- With `resizableColumns` the room that is left stays empty at the end (D222). That stays the default. New prop `lastColumnFills`.
- The last column shown then has no width of its own and no handle: its end is the table's end. **Its width, from `columns` or its header cell, or
  else 160px, is the least it gets.** When the others need more, the table scrolls instead of closing it.
- **Only the last one.** With a column in the middle that gives way, dragging an edge after it moves the other edge instead, and the pointer lets go of the
  line it holds. With the last one every edge follows the pointer.
- It follows the order: when a person moves another column to the end, that one fills. The widths in `columns` are not touched by it.
- A width in percent grows with the table, so it is not measured: the least width is worked out from the share. Shares of 100% leave no room, and
  the last column then keeps its own width.
- A column that a person moves to the end or away from it keeps the focus, on the control that it has there.
- Without `resizableColumns` it does nothing and says so in development: there the columns share the room already.

**A width a person chose does not follow the density.** It is one number in px, because it is what they saw when they let go, and it is stored. The
answer for the app's own widths is a length on the header cell and no `width` in `columns`: `width="calc(8ch + 2 * max(var(--psi-table-default-cell-padding-x), 12px))"`
follows both the font and the padding of the density, and *Enter* on the handle returns to it. It works today and was documented for a plain table only, without the 12px that a cell beside a handle keeps. It is
now shown for a table with handles, and held by a test.

#### 6. `--psi-table-row-bg` can fade

- It is registered as a colour, so `transition: --psi-table-row-bg 300ms` on a row works, pinned cells included. It is inherited, as before.
- A registered colour takes no gradient or image. That worked by accident on the cells that are not pinned; the upgrade note says so.

#### 7. `Price`: the large digits in the text's colour

- **In a `buy` or a `sell` button the two large digits are in the page's text colour**, and the small ones keep the side's. The owner chose this on
  2026-12-28 from pictures of both, light and dark.
- Everywhere else a price is as it was. Its large digits take the colour around them, which is the only one known to read there: a banner, a promo gradient,
  secondary text.
- New prop `pipColor`. `"price"` is the label's colour in those buttons too, as in 0.50.0. `"text"` is `--psi-price-pip-fg`, the page's text colour, wherever the price is.
- Two tokens, `--psi-price-buy-pip-fg` and `--psi-price-sell-pip-fg`. A theme that sets `button-buy-fg` or `button-sell-fg`, such as white on a strong fill,
  gets `currentColor` in the one for that side, or its digits would be dark on dark. A theme that sets one of the two itself is held to 4.5:1 on that button.
- On a strong fill (`accent`, `danger`, `outline`) the pips stay in the label's colour, as the triangle does: the page's text colour is not held there.
- Measured in Psi's light and dark themes, under the three market presets, over every ground a button can lie on:

| Lowest contrast | At rest | Hovered or pressed |
| --- | --- | --- |
| Pips in the text's colour, light | 8.61 | 6.80 |
| Pips in the text's colour, dark | 8.39 | 6.21 |
| The label's own colour, light | 5.05 | 4.99 |
| The label's own colour, dark | 5.09 | 4.78 |

- An app that gives the button a strong fill in its own CSS, outside a theme, is not known to Psi. The upgrade note says what to set.

#### 8. Said where people look

- **`NavBar`**: `data-psi-theme` on the bar reaches its text and not the rings around it: the one F6 draws on the header, and the skip link's. `frameTheme`
  on `AppShell` covers both.
- **`Skeleton`**: `data-psi-skeleton` is named as a stable hook, and `data-lines` on it says how many lines it draws.
- **`AppShell`**: a development warning when the page's theme sets the surface tokens that this shell does not read, and one sentence on the page. With
  `frameTheme` those are `--psi-app-shell-bg`, `-main-bg` and `-main-radius`; without it `-frame-bg`, `-frame-main-bg` and `-frame-main-radius`. A theme that
  sets both sets serves both kinds of shell and gets no warning.
- **The `app-shell` pattern** keeps the sidebar's state with `useAppShellSidebar`, as the App frame guide does, so a phone starts with it closed. Its preset is
  written by hand (D169's `module`): the generator knows `useState` only.
- **`IconBanknote`**, from Lucide, for money and payments.

#### 9. `Button`: a clear ground answers the pointer

Its own change, on branch `fix/clear-button-grounds`, after the one above and D229 had merged.

- **What was wrong, measured in a browser.** A hovered and a pressed ground is a shade of the ground at rest, worked out where that one is set. When a
  theme, or an app's CSS at `:root`, clears it, six variants of `Button` showed nothing. `accent-subtle` and `danger-subtle`, whose strength is a fixed
  number, showed black at 18% and 24%. `ghost` and `outline` have grounds of their own and were right.
- **Set on one button's own class it was never lost.** The hovered ground is then still the page's, worked out from the ground that Psi has. That stays.
- **`buildThemeCss` writes the two grounds of each button whose ground `componentOverrides` clears**, as it already writes the labels of a button whose label the
  theme sets (D207, D223). A ground that the theme sets stays, and a button it hovers with nothing is pressed with nothing.
- **The colour is the label's own, 8% hovered and 11% pressed.** It is the one colour such a button has left, so a `sell` is red and a `neutral` is grey, on
  any surface and in a dark theme. A theme that gives the label a new colour gets grounds that match.
- **No other theme's CSS changes by a letter**, and no component's CSS changes. So the press give (D229), a disabled or busy button, a button in a group and
  forced colours are as they were; a browser test holds each of them on a cleared button. `IconButton` reads the same tokens and gets the grounds with it.
- Lowest contrast of a label on its ground, over the page and a Panel, and over a hovered and a selected table row:

| Label | Hovered, 8% | Pressed, 11% |
| --- | --- | --- |
| Primary text, Psi's four themes | 8.95 | 8.28 |
| `accent-subtle` | 5.44 | 5.82 |
| `danger-subtle` | 6.02 | 6.23 |
| `buy` | 5.75 | 6.59 |
| `sell` | 6.00 | 6.63 |
| Accent text on a cleared `accent` | 4.75 | 4.55 |
| Danger text on a cleared `danger` | 4.93 | 4.68 |

- 12% pressed was tried: accent text on a selected row then reads 4.47 in Psi's light theme. In 60 made themes accent and danger text read at least 4.59 on
  the page and a Panel. On a selected row a made theme's own accent text can be under 4.5 before any ground is added; Psi holds it on the page and a Panel.
- **Not checked by the gate:** a label colour of the theme's own on these two grounds, as no hovered ground of a theme's own is checked today. It is held at
  rest, and one that only just passes there falls short here: 4.55 on the page reads 4.15 hovered and 4.00 pressed. Over all hues, the most contrast at
  rest that still missed 4.5 pressed was 5.40, so the guide asks for 5.5. The label that the gate suggests as a cure only just passes at rest.
- **Tried and left out: one formula in the token itself**, which would work at `:root` as well. It has to blend and undo the blend, so in WebKit 3 of 6,000
  random grounds came out one step of 255 off, and a ground that is there must not change. The guide has the three lines for an app's own CSS instead.

## Defaults

| What | Default |
| --- | --- |
| `useGridKeys` `tile` | None: as in 0.50.0 |
| `Table` `lastColumnFills` | `false` |
| `Price` `pipColor` | None: the text's colour in a buy or a sell button, the price's elsewhere |
| `CandlestickChart` `labels` | None: `candleLabels`, and the key in sentence case for `x` |
| `--psi-tabs-gap` | 4px |
| A cleared button's grounds, in a theme | The label's colour, 8% hovered and 11% pressed |
| A frame surface that a status colour misses | A warning for a consumer's theme, a failure for Psi's own |

## Left out

- **`Button`'s side padding as a token: it has one.** `--psi-button-{24,32,40,48,default}-padding-inline`, and `-padding-inline-icon` for a side with an icon,
  were there in 0.50.0.
- **A `Button`'s caption at its outer edge**: `Button`'s files, and a look for the owner to judge first. It was drawn for the comparison, not built.
