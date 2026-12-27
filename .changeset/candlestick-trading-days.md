---
"@handamade/psi-charts": minor
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

A candlestick chart, and time axes that know trading days and hours (D224).

- **`CandlestickChart`** draws the open, high, low and close of each step of time. A rise is hollow and a fall is filled, in the colours `data-psi-direction` sets, and an unchanged price is a dash, so nothing rests on colour. It has the same table view, arrow keys, tooltip, live prices and compact size as the other charts. 60 candles fit a tile 300px wide; with less than 4px for each, a candle is drawn as a line.
- **A daily chart without its weekends:** `spacing="time" closed={[{ days: [6, 0] }]}`. Friday stands beside Monday, and a weekday without a price stays a gap. The axis names days, weeks, months or years, whichever fit.
- **A weekly timetable for `closed`:** `{ from: "17:00", to: "08:00" }` is every night and `{ days: [6, 0] }` every weekend. The times follow the clock when it changes. A day off is `{ from: "2026-12-25", to: "2026-12-26" }`.
- **`showTimeZone` in `formatValue` and `useFormat`:** "2 Mar 2026, 14:05 GMT". It was for a chart's column only.

**Upgrade notes:**

- `LineChart`, `BarChart`: `spacing="time"` on a column of days now puts each day at its own date, so weekends without rows are gaps. It was evenly spaced, with a warning in development. Leave `spacing` out to keep the days side by side.
- `useFormat`, `formatValue`: `showTimeZone: true` in a format writes the time zone. It was ignored.
- `@handamade/psi-charts` needs `@handamade/psi-react` 0.50.0 or later. Upgrade the two together: with the older charts package, a time with `showTimeZone` would name its zone twice.
- `LineChartProps`, `BarChartProps`: `closed` also takes `WeeklyHours`. Code that reads `closed[0].from` out of the props' type needs to check which kind of entry it has.
