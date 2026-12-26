# Plan: candles and trading days (D224)

Spec: `docs/superpowers/specs/2026-12-26-d224-candles-trading-days-design.md`. Each step starts with a test that fails.

1. **`psi-react`.** `showTimeZone` in `ValueFormat` and `formatValue`; `candleLabels` in the words.
2. **Timetables.** `internal/weekly.ts`: read an entry, and list its spans on the column's clock.
3. **The time scale.** `internal/timeScale.ts`: days, whole closed days without width, spans from a timetable, the warnings.
4. **Labels.** `internal/timeAxis.ts`: the calendar's steps.
5. **Measure** contrast and colour distance for up, down and unchanged, by script.
6. **`CandlestickChart`.** `internal/candle.ts` for the shapes, then the component, its stories and a live story.
7. **Browser specs.** Keys, pointer, live prices, forced colours, labels.
8. **Docs.** Manifest, page, specimen, examples, the Numbers and dates guide, both `llms.txt`, README counts, the MCP's column check, changeset.
9. **Pictures, the five gates, a review, the pull request.**
