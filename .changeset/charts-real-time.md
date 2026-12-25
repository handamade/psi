---
"@handamade/psi-charts": minor
"@handamade/psi-mcp": patch
---

`LineChart` and `BarChart` take `spacing="time"`, for a column of times within a day. Each row stands at its own time, so a night, a weekend or an hour without data keeps its real width, and a line breaks there. Without it every chart is drawn as before.

`closed` lists hours to cut out, such as an exchange's nights and weekends. Each cut is a little wider than one step and is marked on the axis, as long as the marks have room. Hours without rows that are not listed stay as wide as they lasted.

`showTimeZone` on a time column writes the zone after a time, "2 Mar 2026, 14:05 GMT", in the tooltip, the spoken line and the table.

Shift with an arrow key moves a twentieth of the chart, five categories at least. A chart of 1,000 rows is 20 presses from end to end.

**Upgrade notes:**

- `LineChart`, `BarChart`: Shift with an arrow key takes a larger step. It moved one category before, like the arrow alone.
- `LineChart`, `BarChart`: the accessible name of a chart with more than 100 rows ends in "Use the arrow keys to read values, with Shift for larger steps." It keeps your own words where `keysLabel` is set, on the chart or in `PsiProvider`.
