# Plan: charts with real gaps (D214)

Spec: `docs/superpowers/specs/2026-12-25-d214-charts-real-time-design.md`.

Before the first change, save the markup of every chart story from a build of `main`, to compare at the end.
Each step starts with a test that fails.

1. **`internal/timeScale.ts`** (new). `readTimes(data, x, column, formats, closed)` gives each row's instant, the usual step and the
   closed spans that can be cut, or null with the reason. `timeScale(times, length)` gives `at(i)`, `x(instant)`, `slot`, `hit(i)`,
   `joined(i)` and `marks`.
2. **`internal/timeAxis.ts`.** The choice of labels takes clock readings and places instead of rows; `axisLabels` calls it for
   rows as before, `timeLabels` for round times on a time scale.
3. **`LineChart`, `BarChart`.** `spacing` and `closed` in `ChartProps`; both draw from one set of places. The mark of a cut in `chart.module.css`.
4. **`showTimeZone`** in `Column` and `formatCell`.
5. **Shift with an arrow** in `useActivePoint`, and the longer sentence in the plot's name.
6. **Docs.** Doc comments, `a11y-meta.ts`, `llms.txt`, README, the numbers guide, the MCP's line about a column, an example, stories,
   the changeset.
7. **Browser tests, pictures, the five gates, a review, the pull request, baselines from CI.**
