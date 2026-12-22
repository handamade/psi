# D181 build plan: table column widths, headers, hooks and live data

Spec: `../specs/2026-12-22-d181-table-columns-live-data-design.md`. Test first in each step.

1. **Widths.** `Table.tsx` (`layout`), `TableHeaderCell.tsx` (`width`), `table.module.css` (`.fixed`, the
   checkbox column per size). Tests: `Table.test.tsx`, `table-css.test.ts`.
2. **Hooks.** `Input.tsx`, `Select.tsx`, `TableCell.tsx`, `TableHeaderCell.tsx`.
3. **Sort.** `TableSortMark.tsx`, exported; `aria-sort`. Tests: `TableSort.test.tsx`. Page member, `llms.txt`
   counts.
4. **Rows register.** `TableContext.ts` store, `TableSelectionCell.tsx`, `Table.tsx`. Tests:
   `TableSelection.test.tsx`, `TableRenders.test.tsx`.
5. **Header.** Sticky `.head`; select-all `rowSpan` in `TableHead.tsx`; empty-body edges.
6. **Stories and browser specs.** `ColumnWidths`, `TwoRowHeader`, `OwnSort`; `table.interaction.spec.ts`.
7. **Docs machinery and patterns.** `docs-sections.ts`; pattern state `null`/`Set` with `type` (schema, loader,
   `patterns.ts`, MCP types); `data-table`, both pagers; `guidance.ts`.
8. **Measure live rows** in Chromium against the built package; write the number in the spec, JSDoc and guide.
9. **Guide** `live-data.mdx`, `pages.ts`, the site gate's list; `llms.txt`; theming guide; changeset;
   `CLAUDE.md` range.
10. **Gates:** `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site
    build && pnpm test:site`, then `test:e2e`, an independent review, the pull request.
