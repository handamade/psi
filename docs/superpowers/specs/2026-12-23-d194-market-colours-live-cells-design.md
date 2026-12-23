# Market colours, live cells and table faults (D194)

Date: 2026-12-23. Status: **Building** on branch `claude/d194-market-cells-38b8ae`.

Nine requests about `Table` and the colours of a market. The first real use is a consumer app's trading screen with
about 30 live rows in view. The owner approved the scope; the defaults below are this spec's.

D194 was checked free on `main` and every remote branch at spec time.

## What was there

1. **Up and down existed for charts only.** `--psi-chart-up` and `-down` were aliases of `--psi-fg-success` and
   `--psi-fg-danger`. So changing an error colour recoloured the market, there was no tint for either direction, and
   nothing measured them on a table row.
2. **No buy and sell.** Many dealing screens colour a side blue and red, which is not the direction of a price.
3. **One pair for everybody.** Green against red is ΔE 7.6 apart under deuteranopia in the dark theme, and in some
   markets red means up.
4. **No flash on a changed cell.** The Live data guide said not to make one, because an animation on every changed cell
   took 1,000 rows from 120 to 14 frames a second (D181).
5. **No bar inside a cell.** Apps drew one with an absolutely positioned element of their own.
6. **Wrapped text touched the row's lines:** a cell has no block padding (D172).
7. **A long string with no break point widened the table** in the default layout, and nothing let one cell break it.
8. **A table nested in a cell took ids from the outer table.** Reproduced: a `rowHeader` cell of a plain table inside a
   selectable row takes that row's header id, so three elements share it. A nested `TableCaption` takes the outer
   `TableContainer`'s caption id the same way.
9. **With three or more header rows and no body rows** the select-all cell kept its bottom line and a square corner.

## Decisions

### D194: up, down, buy and sell are semantic colours with a text ink and a tint each; the direction pair has named presets; a cell can flash, draw a bar and break a long string

#### 1. Three tokens for each of four meanings

| For | Up | Down | Buy | Sell |
| --- | --- | --- | --- | --- |
| A mark, or text on the page and a Panel | `--psi-data-up` | `--psi-data-down` | `--psi-data-buy` | `--psi-data-sell` |
| Text anywhere, table rows and tints included | `--psi-fg-up` | `--psi-fg-down` | `--psi-fg-buy` | `--psi-fg-sell` |
| A wash behind text | `--psi-fill-tint-up` | `--psi-fill-tint-down` | `--psi-fill-tint-buy` | `--psi-fill-tint-sell` |

- **`--psi-chart-up` and `-down` point to `--psi-data-up` and `-down`,** whose values are the ones charts draw today in
  every shipped theme.
- **They no longer follow the error colour.** They start from the same palette entries, so a brand's green and red are
  still its own. A theme built with `buildThemeCss` that sets `fgSuccess` or `fgDanger` keeps those colours for its
  market too, unless it sets `dataUp` or `dataDown`.
- **Buy is blue (hue 260) and sell is red (hue 25) in every theme,** fixed like the chart series (D162).
- **The text ink is a step past the mark:** lightness 0.45 against 0.48 in light, 0.78 against 0.75 in dark.
- The utilities `.psi-fg-up`, `-down`, `-buy` and `-sell` come with the tokens (D94).

#### 2. What is gated

Text at 4.5:1 or more, for each preset and each shipped theme:

- each mark on the page and on a Panel;
- each ink on a row at rest, hovered and selected, and on the page;
- each ink, and body text, on **every** tint over each of those, not only on its own: a rising P&L sits in a cell that
  flashes down;
- each ink, and body text, on a bar's tint over a flash's tint, and on the neutral bar.

And ΔE 7 or more (D162's floor) between up and down, and between buy and sell, for marks and inks, with normal vision
and three simulated deficiencies.

**A theme of an app's own is solved, not refused:** a mark or an ink that misses moves by hundredths, as status inks
do (D173). What no step can fix is a warning. Every theme that built on 0.46 still builds.

#### 3. Measured

Computed from the resolved tokens with the repo's own contrast and ΔE functions.

| Lowest contrast | Light | Dark | Acme | Ember |
| --- | --- | --- | --- | --- |

#### 4. Presets, and how an app picks one

`data-psi-direction` on any element, usually `<html>`, beside `data-psi-theme`:

| Value | Up | Down | For |
| --- | --- | --- | --- |
| `green-up` (default) | green | red | Most markets |
| `red-up` | red | green | Markets where red means up, such as mainland China, Japan and Korea |
| `blue-up` | blue | orange | Readers who cannot tell green from red |

- Charts, tables and the utilities all follow, and so does a themed area inside the page, with that theme's own values.
  An inner element with another value changes itself and what is in it.
- **How:** a theme declares every preset's colours under private names, and one rule picks among them wherever a theme
  or a preset is set. So the two attributes nest in any order.
- **Buy and sell do not change with it.** In `blue-up` the up blue is the buy blue. The word says which it is.
- It is a reader's choice as much as a market's: an app should offer it as a setting.

#### 5. Colour is never the only sign

`tone` on `TableCell` colours the text and adds nothing to it, so the docs and every example show a sign or an arrow.
The flash needs it more than text does: **under deuteranopia the green and red tints are ΔE 1.1 apart in light and 1.3
in dark, so the flash says that a cell changed and the sign says which way.** With `blue-up` they are 3.7 and 5.3.

#### 6. `TableCell`

| Prop | Meaning | Default |
| --- | --- | --- |
| `tone` | `"up"`, `"down"`, `"buy"` or `"sell"`: the text's colour | the row's |
| `flash` | The number the cell shows. When it goes up or down, the cell flashes | no flash |
| `bar` | A share from 0 to 1, drawn as a bar behind the text | no bar |
| `barTone` | The bar's colour, as `tone` | neutral grey |
| `barFrom` | `"start"` or `"end"`: the edge the bar grows from | `"start"` |
| `wrap` | `"anywhere"` breaks a long string inside the cell | words only |

**The flash.** Hold, then fade.

- The tint appears at once, with the new number, and holds for 500ms. Each new change holds it for another 500ms, so a
  busy cell stays lit rather than blinking. The last direction wins. Then it fades over 350ms
  (`--psi-table-flash-duration`, the `emphasis` preset).
- **Under reduced motion it does not fade:** the tint shows and goes.
- **The first number does not flash,** so a row that arrives, or that a scroll brings in, is still. Nor does a number
  that comes from or goes to nothing. A re-sort does not flash rows that have an id as their React `key`.
- **It takes the place of the row's hover or selection colour in that cell** rather than mixing with it.
- **Only cells in view flash.** A cell above or below the view gets no attribute and no animation. That is what makes it
  affordable, below.
- Nothing is announced: it is an attribute on the cell. The timing is one timer for the page, and no cell renders again
  to end its flash.

**The bar.** Drawn by the cell's own CSS, so there is no element for assistive technology to meet; the number is the
text. Inset 2px from the row's lines and 4px from the cell's sides. Its width changes at once, with no transition. It mirrors
right to left.

**Not taken:** the bar in `psi-charts`, which would make a price ladder install a chart library; a bar both ways from a
middle, which nobody asked for; a `flash` that takes a direction, because the number already has one.

#### 7. The table's faults

- **Wrapped text keeps 4px from the row's lines** (2px in a 24 row), on top of the space in its own line height. A row
  with one line keeps its height at every size. **A control or a block of the app's own in a cell gives that space
  back,** so a row holding a button is as tall as it was.
- **`wrap="anywhere"`** on the cells of one column. An amount (`numeric`) stays on one line.
- **A nested table starts afresh:** no id, name or header size passes from the outer table to one in its cells.
- **A header cell that spans every header row** takes the bottom edge when there are no body rows: the select-all cell
  for any number of rows, a cell of the app's own for two to four.

## The flash's cost

MEASURED2

## Out of scope

Pinned columns, virtual rows, resizing, group rows, expandable rows, multi-column sorting. Solid buy and sell buttons.

## Verification

- Token build and unit: every pair and preset; custom themes over a sweep of canvases; the emitted CSS.
- In a browser: the two attributes nested both ways, the flash's hold, fade, reduced motion and view, the bar's
  geometry both ways, row heights before and after, wrapped text's space, the header's corner.
- `vr`: new stories only. **Any existing baseline that changes is a defect,** wrapped cells aside.
