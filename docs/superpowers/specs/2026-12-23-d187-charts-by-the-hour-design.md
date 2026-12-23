# Charts by the hour, number formats and chart fixes (D187)

Date: 2026-12-23. Status: **Implemented** on branch `claude/d187-charts-intraday-c061e5`.

Thirteen requests about `@handamade/psi-charts`, the numbers it prints, and `Meter`. The first real use is a consumer
app that shows intraday prices and exchange rates. The owner approved the scope; the defaults below are this spec's.

D187 was checked free on `main` and every remote branch at spec time.

## What was there

1. **The finest time grain was a day.** A history by the minute had to be a `label` column of clock strings, so the
   axis knew nothing about hours or days.
2. **No kind for a rate, and every value axis started at zero.** EUR/USD at 1.0845 drew as a flat line on an axis
   of "0, 1".
3. **`formatCell` lived in the charts package,** so an app with only a table installed visx to format a cell. It built
   one or two `Intl.NumberFormat` a call: 35µs each, against 0.4µs for one that is reused (Node 24, M1 Pro).
4. **Text that was wrong in some locales.** `%` was glued on by hand: "12,5%" in German, where it is "12,5 %", and in
   Turkish, where it is "%12,5". A signed column had a true minus and an unsigned one a hyphen.
5. **The hidden table rendered again on every move of the active point.**
6. **Values that are not finite printed `NaN`,** and a bad time cell threw an error that named nothing.
7. **The charts' own words could not be set in `PsiProvider`** (D180, section 8).
8. **An agent could not find the data's shape.** `get TypedTable` was an unknown id.

## Decisions

### D187: one format for a value, in `psi-react`; time to the second; a line's axis may fit its data

#### 1. Where number formats live

- **In `@handamade/psi-react`,** as `formatValue(value, format, formats?)` and the hook `useFormat()`. An app with a
  table and no chart has that package already, `PsiProvider` is in it, and `psi-charts` depends on it. So `psi-react`
  needs to know nothing about charts.
- **A chart's `Column` is a `ValueFormat` with a `key`.** What works in a chart works in a table cell.
- `formatCell(value, column, locale)` stays in `psi-charts` and calls `formatValue`.
- **`useFormat()`** returns `format`, which knows the provider's settings, and `formats`, those settings. Without a
  provider it works with the defaults.
- `parseTime` is exported too: it is how `psi-charts` reads a time cell the way `formatValue` does.

#### 2. A value's format

| Field | For | Meaning | Default |
| --- | --- | --- | --- |
| `kind` | all | `label`, `time`, `money`, `count`, `rate`, `percent` | required |
| `currency` | money | ISO 4217 code; a missing one throws | |
| `decimals` | numbers | A number of places, or `[least, most]` | money: the currency's; count: `[0, 3]`; rate: 4; percent: 1 |
| `notation` | numbers | `"standard"`, `"compact"` or `"short"` | `"standard"` |
| `signed` | numbers | Always + or −, and none on zero | false |
| `grain`, `timeZone` | time | Section 4 | |

- **`rate`** is a number whose places are set: EUR/USD at 5, USD/JPY at 3. A rate is not shortened on an axis.
- **Money in whole units** is `decimals: 0`. Cells stay integer minor units.
- **`short`** is the shorthand traders write: `+5.00m`, `−250k`, `€1.20bn`. Thousands have no decimals, millions and
  billions two, and a value that rounds up to 1,000 of a unit takes the next one: 999,999 is `1.00m`.
- **`compact`** is the locale's own: "€1.3m", "1,3 Mio. €", "€125万".
- **Percent** is written by `Intl`, sign, space and side.
- **One minus, U+2212, in every kind and locale,** signed or not. Direction marks in Arabic, Persian and Hebrew
  stay.
- **A missing value is "—", as before. One that is not finite, or a time that cannot be read, is "–".**
- **Formatters are kept** by locale and options. The cache is emptied at 500, so a list of locales on a server
  cannot grow it for ever.

#### 3. `PsiProvider`: `formats`, and the charts' words

- **`formats`**: `locale`, `timeZone`, `shortUnits` (default k, m, bn), and defaults per kind, such as
  `{ rate: { decimals: 5 } }`. A column's own field wins, then the provider's, then Psi's. A component's `locale` prop
  wins over the provider's.
- `NumberInput` reads `formats.locale` too. A provider that sets the locale for some of Psi's numbers would be a trap.
- **`words.charts`** serves all five charts, as `struck` and `status` serve several components: every word prop the
  charts have, and four that had none ("Other", the switch's name, a sparkline's name, and what it says without data).
- **`usePsiWords()`** is how a package outside `psi-react` reads them.
- **Rendering on a server:** without a locale the text is in the server's language and then in the reader's, which is a
  hydration mismatch. The docs say to set `formats.locale`. The time zone is UTC on both sides.

#### 4. Time

- **Grains `hour`, `minute`, `second`.** A cell is an ISO date and time, or milliseconds since 1970.
- **With `Z` or an offset, a cell is an instant,** shown in the column's `timeZone`, then the provider's, then **UTC**.
  Not the reader's own zone: two readers would see two times, and a server a third.
- **Without an offset it is a clock time and is printed as written.** A date alone never moves, as before.
- **The time zone is not printed.** Say it in the chart's label when readers could doubt it.
- **Axis labels stand on round times** (every 5 minutes, 30 minutes, 6 hours), the smallest step that fits. Seconds show
  only when the step is under a minute.
- **Where the day changes, the label is the date.** A chart that covers several days starts with one. A chart within one
  day has only times; the tooltip, the readout and the table carry the full date.
- **A first day with too little room gives its date up.** A chart from 23:55 to 00:55 is labelled for the day most of it is
  in; the same goes for a short day later on.
- **Rows stay evenly spaced,** so a night without rows closes up. A continuous time scale is still out (D166).
- Day, week, month and year axes are unchanged.

#### 5. The value axis of a line

- **`LineChart valueRange`**: `"zero"` or `"data"`. The default is `"data"` when the first series is a `rate`, which is
  a new kind, and `"zero"` for the rest, so no existing chart moves.
- **`"data"`** runs from the lowest to the highest value, on round ticks that never repeat. A money axis over less
  than a few units shows its cents. A flat line sits in the middle.
- The zero line is drawn only when zero is in range.
- **`BarChart` has no such prop.** A bar's length is its value, so its axis includes zero, rates too.
- The space left of the axis grows for labels wider than before ("$67,432.50").

#### 6. What a chart does with bad data

**A bad cell is data: it is drawn as a gap, prints "–", and a development build names it. A bad column is code: it
throws, by name.** A live screen should not go down for one tick.

- Not finite: a gap in a line, no bar, no part of a stack or a total. A number in a string ("1.0845") is read as one.
- A time that cannot be read warns with the column and the cell.
- Two columns with one key warn. The first is used, as before.
- **Series that differ in kind or currency on one axis warn,** with both named. `other` and `compare` count.
- A warning is logged once, in `StrictMode` too.

#### 7. The active point

- **A point past the last row is cleared,** so it does not come back when rows do.
- **The first and last bar's hit area reach the plot's edges.**
- **Only a key speaks.** Once a key had chosen a point, every redraw with new numbers was spoken. The line is now set by
  the key press, and the tooltip still follows the data.
- **The hidden table is not rendered** when the point moves, nor when new data arrives. It is brought up to date as it is
  shown.

Measured per arrow key, script and layout, for a `LineChart` of 4 series (median of 100 presses, three runs, a production
build in Chromium on an Apple M1 Pro that was busy with other work). New data costs the same as a key.

| Rows | Before | Formatters cached only | And the hidden table left alone |
| --- | --- | --- | --- |
| 30 | 5.4 ms | 1.2 ms | 0.4 ms |
| 120 | 17.7 ms | 3.8 ms | 0.9 ms |
| 480 | 66.1 ms | 13.2 ms | 2.0 ms |

The table is for a chart by the day, which both versions can draw. By the minute a key costs the same up to 480 rows
(2.2 ms), and 4.8 ms with 1,000 rows across midnight, against 3.2 ms by the day.

Most of the old cost was a new `Intl` formatter for each cell of the hidden table. Leaving the table alone is worth
another 3 to 7 times.

#### 8. Drawing

- A stacked segment thinner than the gap keeps up to 1px; it used to vanish.
- Bars in a very narrow band share it; they used to spill past it.
- An outline too thin to have an inside is filled.
- A direct label's room counts wide letters and Chinese, Japanese and Korean characters. Lines that end at different
  rows use the legend, since a label at the edge would be far from its line.
- A comparison's dash turns to dots at an incomplete row, since its line is dashed everywhere.
- `Sparkline` says when the current period has no value yet.
- `lastYear` is headed "Last year". Keys such as `constructor` no longer read JavaScript's own.
- `data-y` and `data-h` are gone from the bars; the tests read the paths.

#### 9. Accessibility

- Forced colours: the zero line and the crosshair are `CanvasText`, the grid `GrayText`.
- The legend has `role="list"`, which Safari drops with the bullets.
- `Stat` is a group named by its label.

#### 10. `Meter`

- `warnAt` is checked only for `kind="limit"`, which uses it.
- The default text, and one from the provider, print "–" for a value or `max` that is not finite.

#### 11. The docs and the MCP

- `packages/charts`' manifest has the data's types, read from the source. Each chart's page shows them.
- **`get TypedTable`** answers with the shape, the kinds and the grains; `Column` and `ColumnKind` lead there. `search`
  finds it.
- A guide, **Numbers and dates**: formats in a table, trading formats, time zones, and rendering on a server.

## Out of scope

- `PointTooltip`'s own API, colour-blind presets, direction colours outside charts, new chart types, a declarative
  chart format.
- A continuous time scale, session breaks, and a time zone's name in a label.
- Pip size: `decimals` says the same.
- Fewer, coarser arrow-key steps for a chart of a thousand points.

## Verification

- Unit: each kind in five locales and its minus in nine, the shorthand's edges, time zones over a clock change, axis labels in one day and
  over several, the fitted range, and every fix above with the test the earlier review found missing.
- In a browser (`charts.interaction.spec.ts`): the pointer at both ends of a bar chart, the keyboard over a chart by the
  minute, a redraw that stays silent, the table after new data, and forced colours.
- `vr`: new stories, and the ones section 8 changes.
