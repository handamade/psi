# Market colours, live cells and table faults (D194)

Date: 2026-12-23. Status: **Implemented** on branch `claude/d194-market-cells-38b8ae`.

Nine requests about `Table` and the colours of a market. The first real use is a live table in a consumer app,
with about 30 rows in view. The owner approved the scope; the defaults below are this spec's.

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
  market too, unless it sets `dataUp` or `dataDown`. When those two are too close to tell apart, the theme's own green
  and red are drawn at Psi's lightness instead, and when those are as well, up and down are Psi's green and red. Without
  that, 60 of 90 themes the generator makes (15 hues, 3 strengths, light and dark) had a pair as close as ΔE 3.0; with
  it none does.
- **Buy is blue (hue 260) and sell is red (hue 25) in every theme,** fixed like the chart series (D162).
- **The text ink is a step past the mark:** lightness 0.45 against 0.48 in light, 0.78 against 0.75 in dark. The green ink
  is 0.44 and 0.76. In light, 0.45 read 4.29 on a down bar over a down flash. In dark, green and red both at 0.78 were
  ΔE 5.4 apart under deuteranopia; at 0.76 the green is 8.2 from the red.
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
do (D173). What no step can fix is a warning. So is a market ink on a row that the theme recoloured through
`componentOverrides`, such as a darker `table-row-bg-selected`: that theme built on 0.46 and still does. A market ink the
theme sets itself is held to 4.5:1 like any other component text (D175).

#### 3. Measured

Computed from the resolved tokens with the repo's own contrast and ΔE functions.

| Lowest contrast, any preset | Light | Dark | Acme | Ember |
| --- | --- | --- | --- | --- |
| A mark on the page and a Panel | 5.37 | 7.60 | 5.47 | 8.16 |
| Up ink (`green-up`) | 4.53 | 5.14 | 4.60 | 5.69 |
| Down ink (`green-up`) | 5.01 | 4.85 | 5.13 | 5.37 |
| Up and down inks (`blue-up`) | 4.86, 4.91 | 5.14, 4.94 | 4.85, 4.90 | 5.69, 5.47 |
| Buy ink | 4.72 | 5.09 | 4.82 | 5.64 |
| Sell ink | 5.01 | 4.85 | 5.11 | 5.37 |
| Body text | 8.36 | 8.32 | 8.63 | 9.76 |

The inks' and body text's lowest is a red bar over a red flash, or its blue-orange counterpart. `red-up` has the
`green-up` values with up and down exchanged.

| Closest view, ΔE | Light and Acme | Dark and Ember |
| --- | --- | --- |
| Green and red marks | 10.3 deuteranopia | 7.6 deuteranopia |
| Green and red inks | 8.5 deuteranopia | 8.2 protanopia |
| Blue and orange marks | 27.1 tritanopia | 25.6 protanopia |
| Blue and orange inks | 25.4 tritanopia | 21.8 protanopia |
| Buy and sell marks | 28.3 deuteranopia | 19.2 protanopia |
| Buy and sell inks | 26.3 deuteranopia | 16.5 protanopia |

**Plain canvases** (white, a light cream, a light grey, black, navy), solved: the lowest ink is 4.60 on the grey, the
lowest mark 5.20, and the closest pair 7.6. None warns.

**Not gated: `--psi-fg-secondary` on a coloured bar.** It is as low as 4.08 in light and 4.13 in acme, over a bar in a
selected row or a flash. The docs say to keep the text of such a cell in its usual colour or a tone.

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
  or a preset is set. So the two attributes nest in any order. A theme from the MCP's `theme` tool, or from the site's
  theme console, is written the same way.
- **A theme's own `componentOverrides` win over a preset.** A theme that sets `table-up-fg` keeps that colour in every
  preset, and says so in one place: to follow the presets, set the semantic colour instead.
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
- **Only cells in view flash.** A cell above or below the view, or in a hidden tab, gets no attribute and no animation.
  That is what makes it affordable, below.
- **The attributes go when the fade ends,** so a row that moves, or a table that is shown again, does not play it twice.
  They are `data-psi-table-flash` and `-fade`: an app's own `data-flash` on a cell is left alone, and so are `data-tone`,
  `data-bar` and `data-wrap` on a cell without the prop.
- Nothing is announced: it is an attribute on the cell. The timing is one timer for the page, and no cell renders again
  to end its flash.

**The bar.** Drawn by the cell's own CSS, so there is no element for assistive technology to meet; the number is the
text. Inset 2px from the row's lines and 4px from the cell's sides. Its width changes at once, with no transition. It mirrors
right to left.

**Not taken:** the bar in `psi-charts`, which would make a price ladder install a chart library; a bar both ways from a
middle, which nobody asked for; a `flash` that takes a direction, because the number already has one.

#### 7. The table's faults

- **Wrapped text keeps 4px from the row's lines** (2px in a 24 row), the line itself counted, on top of the space in its
  own line height. A row with one line keeps its height at every size. **Only a cell of plain text gets it,** inline
  elements such as `strong`, `a` and an icon of up to 16px included, at any depth. A control, a tag, a larger icon, an
  image or a block of the app's own anywhere in the cell keeps the full height, so a row holding a button is as tall as
  it was, also when the button is inside a `Tooltip`. **Not covered:** a `span` of the app's own that its CSS makes taller
  than the row's line, which can add up to 6px to its row.
- **`wrap="anywhere"`** on the cells of one column. An amount (`numeric`) stays on one line.
- **A nested table starts afresh:** no id, name or header size passes from the outer table to one in its cells.
- **A header cell that spans every header row** takes the bottom edge when there are no body rows: the select-all cell
  for any number of rows, a cell of the app's own for two to four.

## The flash's cost

Frames per second while 500 numbers a second change, in a `TableContainer` 700px tall: 24px rows of 8 cells, 4 of them
changing and each with `flash`, rows in `memo`, published once a frame. Production Storybook of this branch, Chromium
149 headless at 1200 × 800, Apple M1 Pro with other work running (load average 30 to 60), display capped at 120. Two
runs of 2 seconds. "Slowed" is the browser's 4× CPU slowdown.

| Rows | No flash | Flash | Slowed, no flash | Slowed, flash |
|---|---|---|---|---|
| 30 | 120 | 120 | 109–119 | 114–121 |
| 200 | 120 | 120 | 64–72 | 52–59 |
| 500 | 120 | 120 | 39–40 | 33–36 |
| 1,000 | 120 | 118–120 | 23–27 | 23 |

**What the view check buys:** with it switched off, so that every changed cell flashed, 1,000 rows ran at 91 to 103
over three runs, and 200 slowed rows at 31 to 34 against 55 to 65.

Measured again after the review's fixes, two runs each on a quieter machine, no cell of the table above was slower:
1,000 slowed rows ran at 31 to 32 without the flash and 29 to 37 with it.

**A table that uses none of this** costs about what it did: 1,000 slowed rows ran at 24 to 31 with the old `TableCell`
and at 23 to 28 with the new one, six runs each. The means are 28 and 26, a gap about as wide as the spread between
runs on this machine.

The limit the docs state is the one D181 set, with or without a flash: 1,000 live rows on a fast laptop, and 200 with
the processor slowed four times.

Not measured: Firefox, Safari, and a real slow machine.

## Out of scope

Pinned columns, virtual rows, resizing, group rows, expandable rows, multi-column sorting. Solid buy and sell buttons.

## Verification

- Token build and unit: every pair and preset; custom themes over a sweep of canvases; the emitted CSS.
- In a browser: the two attributes nested both ways, the flash's hold, fade, reduced motion and view, the bar's
  geometry both ways, row heights before and after, wrapped text's space, the header's corner.
- `vr`: new stories only. **Any existing baseline that changes is a defect,** wrapped cells aside.
