# Plan: only the rows in view, and rows in groups (D221)

Spec: `docs/superpowers/specs/2026-12-26-d221-grid-rows-groups-design.md`. Each step starts with a test that fails.

1. **The arithmetic and the hook.** `internal/rowsInView/`: which places are drawn, and what is seen of an element.
2. **The list.** `tableList.ts`; `rows` and `rowHeight` on `Table`; a function as the child of `TableBody`; `aria-rowcount` and
   `aria-rowindex`; selection and positions by the list.
3. **The focus and the keys.** The row with the focus stays; `tableGrid.ts` asks the list for rows that are not drawn.
4. **A first measurement** beside the blotter's own version, before the rest is built on it.
5. **`TableGroupRow`.** The row, `level`, `treegrid`, Left to the group, Enter on a subtotal, pinned columns, the token.
6. **Browser specs**, in Chromium and WebKit: scrolling, the focus, a live sort, the header and pinned columns, a page that scrolls.
7. **Docs.** JSDoc, page members, examples, the Live data guide, `llms.txt`, counts, `a11y-meta`, guidance, changeset.
8. **The measurement**, on a quiet machine, both versions in one run.
9. **Pictures, the five gates, a review, the pull request.**
