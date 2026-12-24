# Plan: tables and pagers (D200)

Spec: `docs/superpowers/specs/2026-12-24-d200-tables-pagers-design.md`. Each step: failing test, code, passing test.

1. **CSS faults.** `table.module.css` to child combinators, `TableContainer`'s containing block and print rules, `Checkbox`'s
   label, `AppShell`'s print rules, the pager's slot, `accent-subtle-fg`. `table-css.test.ts`, `button-tokens.test.ts`.
2. **Sorting.** Store and head context hold a list of sorts; `onSortClear`, `sorts`, `sortDirections`, `only`, the position
   and its words. `TableSort.test.tsx`.
3. **Open rows.** Store state, the toggle cells, the detail row, tokens. New `TableRows.test.tsx`; `TableRenders.test.tsx` extended.
4. **Caption.** `sticky`, and the container's visible width as a private property, measured only when something needs it.
5. **Pagers.** Range, `size`, first and last, go to page, `busy`. Both unit files, `usePageAnnouncement`.
6. **Stories and browser tests.** `table-rows`, `table-sort`; `pagination`, `print`, `table` extended.
7. **Words.** JSDoc notes, `a11y-meta.ts`, `llms.txt`, docs examples, `CLAUDE.md`'s range, the changeset.
8. **Independent review;** fix findings. Merge `origin/main`. All five gates.
9. **Pull request,** no auto-merge, `vr` baselines from CI, screenshots, the hand-over note.
