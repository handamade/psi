---
"@handamade/psi-react": minor
"@handamade/psi-charts": minor
"@handamade/psi-mcp": minor
---

Charts by the hour, one format for every number, and chart fixes (D187)

**Numbers and dates**

- `useFormat()` and `formatValue()` write money, counts, rates, percentages and times in a table or a text of your own, as the charts do. They keep the formatters they make, so a live table can call them for every cell.
- `kind: "rate"` for exchange rates, with set `decimals`. `notation: "short"` for +5.00m and 250k, `"compact"` for the locale's own shorthand, and `decimals` for money in whole units.
- `<PsiProvider formats>` sets the locale, the time zone and your defaults once, for the charts, `useFormat` and `NumberInput`. Pass `locale` there when you render on a server.

**Charts**

- `grain` takes `hour`, `minute` and `second`, and a column takes a `timeZone`. The axis marks round times, and the date where the day changes.
- `LineChart valueRange="data"` fits the value axis to the data. A line of a `rate` does so unless told otherwise. A bar still starts at zero.
- `<PsiProvider words={{ charts }}>` sets the charts' own words once.
- An arrow key in a chart of 120 rows and 4 series costs about 1 ms. It was 18.
- Series of different kinds or currencies on one axis, two columns with one key, and a time that cannot be read warn in development.

**MCP**

- `get TypedTable` returns the shape of a chart's data, with its kinds, grains and formats, and `search` finds it. Each chart's docs page has it too.

**Upgrade notes:**

- `formatCell` and every chart: a negative number without `signed` has a true minus (−, U+2212). It was a hyphen in most locales.
- `formatCell` and every chart: a percentage is written the locale's way, so German has a space before the sign ("12,5 %"). It was "12,5%".
- `formatCell` and every chart: a value that is not finite, or that its column cannot read, prints "–". It printed "NaN" or "Invalid Date", or threw.
- `BarChart`, `LineChart`: the plot starts further in when the value labels are wider than 48px, such as "100.000 €". They ran past the edge.
- `BarChart`, `LineChart`: the labels of a percentage axis have the decimals that tell them apart. They could repeat.
- `LineChart`: the labels at the line ends get the room their text takes, so the plot can be a few px narrower, and a label close to the limit moves to the legend.
- `BarChart`, `LineChart`: a number written as a string is drawn at its value, and a text that is no number is a gap. Both were drawn at 0.
- Every chart, in development: a warning for series of different kinds or currencies on one axis, two columns with one key, or a time that cannot be read. A test that fails on `console.warn` can find one.
- `BarChart`: the first and last bars answer the pointer up to the plot's edges.
- `BarChart`: a stacked slice of 2px or less stays visible, bars in a very narrow band no longer spill past it, and an outline too thin to have an inside is filled.
- `BarChart`: bars no longer carry `data-y` and `data-h`.
- `LineChart`: a comparison is dotted, not dashed, at an incomplete row.
- `LineChart`: lines that end at different rows get the legend instead of labels at the line ends.
- `BarChart`, `LineChart`: only a key press is spoken. New data under a chosen point was spoken too.
- `BarChart`, `LineChart`: a point past the last row is cleared, and does not come back when the rows do.
- `BarChart`, `LineChart`: the table in the hidden view is not updated until it is shown.
- `BarChart`, `LineChart`: the legend has `role="list"`.
- `Stat`: it is a `role="group"` named by its label.
- `Sparkline`: its name adds "no value yet for …" when the current period is empty.
- Every chart: a key such as `lastYear` is headed "Last year" when `labels` does not name it. It was "LastYear".
- Every chart, with forced colours: the zero line and the crosshair are `CanvasText`, and the grid is `GrayText`.
- `ColumnKind` has `rate`, and `Column["grain"]` has `hour`, `minute` and `second`: a `switch` or a `Record` over all of them needs the new ones.
- `Meter`: the default text prints "–" for a value or `max` that is not finite. A `warnAt` out of range no longer warns with `kind="goal"`, which does not use it.
