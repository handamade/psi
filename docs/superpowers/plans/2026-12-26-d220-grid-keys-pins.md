# Plan: grid keys and pinned columns (D220)

Spec: `docs/superpowers/specs/2026-12-26-d220-grid-keys-pins-design.md`. Test first where a unit test can see it; what
needs a layout is an interaction spec, run in Chromium and WebKit here and in all three browsers on CI.

1. **Keys.** `internal/gridKeys.ts` (which key is which move, controls, scrolling), `Table/tableGrid.ts` (the grid),
   `Table/useTableGrid.tsx` (the two edges). Unit: `tableGrid.test.tsx`. Remove the trial story and its hook.
2. **Columns.** `TableColumn`, `columns`, the `<colgroup>`, development warnings. Unit: `tableColumns.test.tsx`.
3. **Pins.** `TablePins.tsx`, the rules, two tokens, print and forced colours. `table-css.test.ts`, `table-tokens.test.ts`.
4. **Tiles.** `useGridKeys`. Unit: `useGridKeys.test.tsx`.
5. **Container.** `border-box`; "Changed in 0.50.0".
6. **D172 holds.** `TableRenders.test.tsx`: a move, a tick, a sort and a selection with `grid` and `columns` on.
7. **Browser.** `table-grid.interaction.spec.ts`, `table-pins.interaction.spec.ts`, `grid-keys.interaction.spec.ts`; stories for each.
8. **Docs.** `a11y-meta`, examples, the hook on `Grid`'s page, `llms.txt`, guidance, the `column-settings` pattern, the
   live-data guide, changeset with upgrade notes, `CLAUDE.md`'s number.
9. **Gates**: `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`.
   Then an independent review, `origin/main` merged, the pull request, `vr` baselines from CI's render.
