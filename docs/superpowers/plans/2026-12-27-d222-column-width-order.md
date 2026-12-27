# Plan: the width and the order of columns (D222)

Spec: `docs/superpowers/specs/2026-12-27-d222-column-width-order-design.md`. Each step starts with a test that fails.

1. **The arithmetic.** `tableColumnOrder.ts`: where a column may go, and the list after a move or a width.
2. **The handle.** Its name and the header's, keys, limits, the first width, the reports.
3. **Moving by keyboard.** The line that is said, the focus, pinned columns, groups.
4. **The styles.** Filler, handle, clipped values, high contrast; tokens.
5. **The drags.** On the page only, with Escape, right to left, scrolling at the edges. Browser specs in Chromium and WebKit.
6. **The grid.** F2 to the handle, the sort button stays the stop, the column of the focus after a move.
7. **`column-settings`**, docs, example, `llms.txt`, words, changeset.
8. **The measurement** of a drag at 1,000 drawn rows and at 5,000 with `rows`.
9. **Pictures, the five gates, a review, the pull request.**
