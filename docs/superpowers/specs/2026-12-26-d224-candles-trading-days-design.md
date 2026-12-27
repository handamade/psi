# Candles, and time axes that know trading days (D224)

Date: 2026-12-26. Status: **Implemented** on branch `claude/youthful-cannon-ef62ae`.

A candlestick chart for `@handamade/psi-charts`, and three additions to the time axis that D214 left out: a chart by the day
without its weekends, a weekly timetable for closed hours, and a time zone's name outside a chart. The owner approved the scope;
the defaults below are this spec's. D224 was checked free on `main` and every remote branch at spec time.

## What was there

- **No chart shows how a price moved inside a step of time.** A line has one value for each.
- **A chart by the day is evenly spaced.** Without rows for the weekend, Friday stands beside Monday, and so does a Tuesday
  beside the Thursday after a missing Wednesday: the reader cannot see that a price is missing. `spacing="time"` warned and did nothing.
- **`closed` takes spans of time.** An app that wants every night cut out lists every night, and works out the two a year on which
  the clock changes.
- **`showTimeZone` is a chart's own field.** `useFormat` ignores it, so an app's table could not write the same time.

## Decisions

### D224: a candle says up and down by its shape, a day the app calls closed takes no room, and a timetable is on the clock

#### 1. `CandlestickChart`

- **`open`, `high`, `low` and `close` are columns of the same table as every other chart's.** They default to those names. The
  table view, the arrow keys, the tooltip, live data, `partial`, `height`, `width` and the provider's words work as in `LineChart`.
  There is no `series`, `labels`, `compare` or `other`: a candle is one price.
- **A rise is hollow and a fall is filled,** in `--psi-chart-up` and `--psi-chart-down`, which follow `data-psi-direction`. So the
  two differ without colour, in print and in forced colours. Rejected: both filled, as many screens have it. The closest two of
  these colours are ΔE 7.6 apart for some readers, too close for marks 3px wide.
- **A price that ends where it began is a dash across the wick,** in `--psi-chart-axis`. It went neither way, so it has neither colour.
- **A body is at least 3px tall,** or hollow and filled look the same when the price has hardly moved.
- **A row that lacks one of the four prices draws nothing.** Its place stays free. The tooltip, the spoken line and the table say
  what is there. Nothing is made up from the neighbours.
- **More candles than room: the candle gets simpler, and rows are never joined.** With 4px or more for each it is whole, with a free pixel beside it. From
  2px it is a line from high to low, 2px wide where the price fell. Under 2px it is that line in one neutral colour, and a
  development build says to pass longer steps. Joining days into weeks is a sum over the data, and Psi draws what it is given.
- **The end of the plot gives up its padding, 8px, when that gives every candle its 4px.** 60 candles in a chart 300px wide need 4px more than the plot has, and that is the size this chart is for.
- **A candle is drawn on whole pixels,** 1px lines and a body of odd width, so the wick is in its middle and nothing blurs.
- **The value axis always fits the prices.** There is no `valueRange`: from zero, every candle would be a dot.
- **The step that is still running looks like the others.** Its time says "(so far)" in the tooltip, the spoken line and the table. A dashed
  1px outline is not readable at this size.
- **The legend, "Up" and "Down", shows from 400px width.** In a tile it would push the title to a second line; the tooltip has the same key and word.
- **In the tooltip the key is in the text's colour.** The tooltip's surface is the opposite of the page's, and the colours for up and down have no contrast there.
- **The crosshair stops 3px from the candle,** or it would read as a wick through a hollow body.
- **`candleLabels` holds the seven words:** the four prices, up, down and unchanged. `PsiProvider words.charts` sets them once.
- **The hollow body is empty, not painted,** so it is right on any background. Grid lines show through it.

#### 2. Days with `spacing="time"`

- **A column of days now stands at its dates.** It was evenly spaced with a warning. Weeks, months and years still are.
- **A closed day takes no room and has no mark.** Friday stands beside Monday and the line runs on: in a year there are 52 weekends,
  and a mark for each would be a pattern along the axis. Between hours a cut keeps its 16px and its marks.
- **Only whole days count.** A closed night does nothing on a chart by the day; hours that add up to a whole day leave it out.
- **A day without a row that nobody called closed stays a gap,** and the line breaks there. A public holiday is an entry of its own.
- **`to` is when it opens again,** as with hours, so a day off is `{ from: "2026-12-25", to: "2026-12-26" }`. One that ends where it starts is told so in a development build.
- **A closed day with a row is drawn.** The data wins, as in D214.
- **Labels are the finest of days, weeks from Monday, fortnights, months, quarters and years that fits.** Each stands at the first open day of its stretch and names that day; January says the year.
- **Days stay equally wide over a clock change:** a date has no hours.

#### 3. A weekly timetable in `closed`

- **`WeeklyHours`: `{ days?, from?, to? }`,** beside spans in the same list. `{ from: "17:00", to: "08:00" }` is every night,
  `{ days: [6, 0] }` every weekend.
- **`to` at or before `from` is on the next day.** Without `from` it starts with the day, without `to` it ends with it. `days` names the days a span starts on, from 0 for
  Sunday, as `firstDayOfWeek` counts them.
- **Spans that touch become one.** A foreign-exchange weekend, Friday 17:00 to Sunday 17:00, is three entries and one cut.
- **The times are on the column's clock** and follow it. In spring a time that the clock skips is the moment of the change; in autumn a time that comes twice
  is the first of the two.
- **A night with a row in it is not cut, without a warning,** since late trading happens. When every one has a row inside, a development build says so and names the time zone as the likely cause.
- **A timetable is worked out for 10 years of hours or 100 years of days at most.** A first row with a time that is not real, the year 1 or 1970, made thousands of
  closed spans and took seconds. The chart now draws without the timetable, and a development build asks about that row.
- Rejected: a calendar of exchanges and their holidays. It would be data that ages inside a design system.

#### 4. `showTimeZone` in `formatValue` and `useFormat`

- **The field moves from a chart's `Column` to `ValueFormat`,** which `Column` extends. The rules are D214's: only a time within a day that names an instant, the short name in the
  reader's language, after the time.
- **The charts' own code for it is gone,** so the charts need `psi-react` 0.50.0.

## Measured

By a script over the four themes and the three directions, on the page and on a Panel or Card:

| | Lowest |
| --- | --- |
| Up and down against the background | 5.37:1 |
| The neutral dash against the background | 5.15:1 |
| Up from down, normal vision and three deficiencies simulated | ΔE 7.6 (dark and ember, green-up and red-up, deuteranopia) |
| The dash from up or down, the same | ΔE 3.1 (acme, deuteranopia) |

The last is why the dash is a shape of its own and not a grey candle.

One new price under a chosen candle, 60 candles, script, style and layout: 1.6 ms (median of 100, three runs, Chromium). One arrow key over a year of days, 260 candles: 2.2 ms.

## Out of scope

- Volume bars, indicators, drawing tools, zooming and panning. The volume can stand in a `BarChart` below with the same `spacing` and `closed`; its two value axes may differ
  in width, so the steps line up only when their labels are equally wide.
- Joining rows into longer steps.
- Weeks and longer at their own time.
- `Sparkline` at its own time.

## Verification

- Unit: every form and shape of a candle, the words, missing and disordered prices, live prices; days over weekends, holidays and clock changes; timetables over both changes, east and west of Greenwich; labels from 2 to
  2,600 days at five widths; the zone's name in `formatValue`.
- In a browser: keys and pointer over 60 candles in 300px, a new price shown and not spoken, a new step, forced colours, labels apart, candles that do not touch.
- By eye: 300×180 with 60 candles, normal and compact; 1120×400 with a year of days; light, dark, ember; red-up and blue-up.
- `vr`: new stories; no baseline of an existing one changes.
