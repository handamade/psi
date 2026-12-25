# Charts with real gaps (D214)

Date: 2026-12-25. Status: **Implemented** on branch `claude/d214-charts-07617b`.

Four additions to `@handamade/psi-charts`, all left out of D187: an axis on which an hour without rows takes the width
of an hour, closed hours that are cut out and marked, the time zone's name after a time, and a larger step for the arrow
keys. The owner approved the scope; the defaults below are this spec's. D214 was free on `main` and every remote branch
at spec time.

## What was there

- **Rows stand evenly.** Four trading days by the hour draw as one line: 17:00 and 08:00 the next morning are as far
  apart as 16:00 and 17:00, and the line joins them. The reader cannot see that a night has passed.
- **The zone is said nowhere.** D187 left it to the chart's label. In the autumn the hour from 01:00 comes twice, and the
  tooltip prints the same time for both.
- **One key, one point.** 1,000 rows take 999 presses from end to end.

## Decisions

### D214: rows may stand at their own time, closed hours are cut only where the app says so, and Shift makes the arrow keys take larger steps

#### 1. `spacing="time"` on `LineChart` and `BarChart`

- **`spacing`: `"even"` (the default) or `"time"`.** Without it nothing changes, not one path in the drawing.
- **A row stands at its instant,** not at its clock's reading. When the clocks change, the day is 23 or 25 hours wide
  and no hour is drawn over another. A cell without an offset is a clock time and is placed as written.
- **For times within a day:** `hour`, `minute` and `second`. A column of days, weeks, months or years, or of labels, stays
  evenly spaced, and a development build says so. Days have labels of their own to solve, and nobody has asked.
- **The usual step is the median distance between two rows.** A bar is as wide as that step allows, and the plot has half
  of one at each end, as before.
- **A line breaks where two rows are more than one and a half steps apart,** and at every closed span. One missing hour
  is a gap; a row a few seconds late is not. A row alone between two gaps gets its marker, as it does beside a missing
  value. The dashes of an incomplete row do not cross a gap.
- **Rows that come at no steady pace, such as single trades, should be put into buckets first.** The option does not guess.
- **The pointer finds the nearest row,** also from inside a gap. The tooltip and the crosshair are at the row, not at the
  pointer.
- **A row whose time cannot be read has no place,** so it is not drawn and the pointer does not find it. It stays in the
  table, and the arrow keys still read it. Rows out of order cannot be placed either: the chart is then evenly spaced, and a development build names the row.
- **A horizontal `BarChart` stays even,** with a warning: it is a list, and a night would be a hole in it.
- **`Sparkline` stays even.** It has no axis on which a gap could be read.

#### 2. The labels of a time axis

- They stand on round times, not on rows: the same steps as in D187, and the date at midnight, or where the day opens
  when its midnight is cut out or skipped by a clock change. The rules for what gives way to what are D187's, now applied to the axis instead of the rows.
- A gap at its real width is labelled like the rest of the axis. A closed span that is cut has no labels, and a time right before it
  gives way to the first one after it.

#### 3. `closed`: hours that are cut out

- **`closed={[{ from, to }]}`,** each end written like a cell of the time column. The app lists the spans; Psi does not
  know a market's hours, its holidays or its time zone rules. A span without rows that the app does not name stays at its
  real width: only the app can tell "closed" from "nothing arrived".
- **A cut span is as wide as one step plus 16px,** and two short strokes on the axis mark the cut, the usual sign for a
  broken axis. The 16px shrink when there are many, to a third of the plot in all, so a month of nights does not squeeze out the days.
  The strokes are `--psi-chart-axis`, which clears 4.5:1, and `CanvasText` in forced colours.
- **Marks closer than 8px to the one before are left out,** or a year of nights would be a bar along the axis.
- **A span with a row inside is not cut.** The data wins, and a development build names the span. A row exactly at `from` or
  `to` is outside: a closing price at 17:00 belongs to the day.
- **A span that is no wider than its cut would be** keeps its real width and has no mark.
- `closed` without `spacing="time"` does nothing and warns.
- Rejected: a shaded band at full width (it marks the night and still spends two thirds of the chart on it), and a dashed line
  from top to bottom (it reads as the crosshair, or as a comparison).

#### 4. `showTimeZone` on a time column

- **It is the column's own field,** beside `timeZone`: "2 Mar 2026, 14:05 GMT". So one setting serves the tooltip, the
  spoken line, the chart's table, `ChartTable`, `Sparkline`'s name and `formatCell`.
- **The zone is the one that places the time (D187):** the column's `timeZone`, then the provider's, then UTC.
- **The name is `Intl`'s short one in the reader's language,** so London is GMT or BST in English and "GMT+1" in German
  summer. It is per cell, because it changes with the clock: that is what tells the two autumn hours apart. A minus is
  U+2212.
- **Only a time that names an instant, within a day, has it.** A clock time without an offset belongs to no zone Psi knows, and
  a date has none.
- **It stands after the time in every language,** also in Chinese, where `Intl` would put it before.
- **Not on the axis:** the same letters on every label would only crowd it. Keep naming the zone in the chart's label.
- `useFormat` in `psi-react` does not read the field. An app's own table says the zone in its heading.

#### 5. Shift with an arrow key

- **Shift and an arrow move a twentieth of the rows, five at least.** From end to end that is 20 presses at most for any
  chart of 100 rows or more, and 6 for one of 30. It stops at the ends. Alone, an arrow still moves one.
- **Shift, as `Split` has it, and not Page Up and Page Down.** `Calendar` and `Combobox` use those two, but there the reader
  has opened the thing. A chart lies in a page, a click on it moves the focus there, and Page Down would then stop
  scrolling the page. Shift with an arrow scrolls nothing. It reached the chart before too, as a plain arrow.
- **Screen readers:** NVDA and JAWS hand Shift with an arrow to the page wherever they hand over the arrow itself. VoiceOver's own keys
  hold Control and Option, which the chart leaves alone. From the documentation, not tried.
- **A chart of more than 100 rows says so in its name:** "Use the arrow keys to read values, with Shift for larger steps."
  A `keysLabel` of the app's own is left as it is.

## Out of scope

- Zooming, panning, and new chart types.
- Real gaps for days and longer: a daily chart without its weekends.
- A weekly timetable for `closed`, such as "every night from 17:00". A function in the app that lists the spans does it.
- A time zone's name in `formatValue` and `useFormat`.

## Verification

- Unit: places over a night, over both clock changes and with a zone of half an hour; the cuts' arithmetic, a row inside a
  span, touching and overlapping spans; the labels; the zone's name by locale, season and kind of cell; the keys; each warning.
- Every chart without the options draws the same markup as before, compared over all chart stories.
- In a browser: the keys over 1,000 rows, the pointer in a gap, labels apart and inside the chart, and forced colours.
- Cost of one arrow key at 1,000 rows, script and layout: 7.5 ms evenly spaced and 7.6 ms on a time axis (median of 100 presses, three runs,
  Chromium, on a Mac busy with other work).
- `vr`: new stories; no baseline of an existing one changes.
