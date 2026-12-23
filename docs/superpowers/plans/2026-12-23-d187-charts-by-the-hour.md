# D187 build plan: charts by the hour

Spec: `../specs/2026-12-23-d187-charts-by-the-hour-design.md`. Test first in each step.

1. **`psi-react/src/format/`:** `formatters.ts` (the kept `Intl` formatters), `parseTime.ts`, `formatValue.ts`. Every
   kind in nine locales, the shorthand's edges, a clock change.
2. **`PsiProvider`:** `formats`, merged by nested providers; `useFormat`, `usePsiWords`, `words.charts`; `NumberInput`
   reads the locale.
3. **`Meter`:** the warning only for a limit, and no `NaN`.
4. **Charts, the numbers:** `formatCell` through `formatValue`; `isMissing` and own keys in `table.ts`; the time axis's
   round steps; the fitted range; the label margin. Existing output must not move.
5. **Charts, the behaviour:** the stale point, the silent redraw, the hidden table, the first and last bar's hit area.
6. **Charts, the drawing:** thin segments, narrow bands, dots, direct labels, forced colours, roles.
7. **Warnings and words** in all five charts.
8. **Docs and MCP:** the data's types in the manifest, `get TypedTable`, the guide, examples, `llms.txt`, READMEs.
9. **Stories and `charts.interaction.spec.ts`;** the hidden table measured before and after.
10. Independent review, five gates, the pull request, CI's baselines, pictures.
