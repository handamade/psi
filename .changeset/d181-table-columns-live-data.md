---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

`Table` gets column widths, stable hooks, a header that sticks as one piece, and a guide for live data (D181).

- **Column widths.** `<Table layout="fixed">` with `width` on `TableHeaderCell` (px, or a string such as `"30%"`), so tables stacked on one page line up whatever their rows hold. The default layout is unchanged.
- **Your own sorting.** On a column `Table` does not sort, `TableHeaderCell` keeps the `aria-sort` you pass; it used to remove it. `TableSortMark` is the arrow `Table` draws, for a column you sort yourself.
- **Several header rows** stay in order under `stickyHeader` instead of sliding over each other, and the select-all cell spans them all. If you added an empty header cell to make up for it, remove it.
- **Select-all finds every row** that is on the page, whatever component of yours rendered it. A row component no longer needs a prop called `rowId`.
- **Stable hooks:** `data-psi-input`, `data-psi-select`, `data-psi-table-cell` and `data-psi-table-header-cell`, and the naming rule for all of them in the Theming guide.
- **Docs.** A Live data guide, with the number of rows `Table` was measured at. `selected` says what happens to rows on other pages, and `stickyHeader` says how to keep a focused row out from under a header that sticks to the page.
- **Patterns.** The `data-table` preset holds its sort and selection in state. The page-size `Select` in `table-pagination` and `cursor-pagination` is 80px wide. In the MCP server's pattern data, a state entry may be `null` or an empty set, with a `type`.
- The Theming section of a component page says that hover and pressed colours derive from the resting one only where they do.

**Upgrade notes:**

- `TableCell` and `TableHeaderCell`: have `data-psi-table-cell` and `data-psi-table-header-cell`.
- `Input` and `Select`: the native element has `data-psi-input` or `data-psi-select`.
- `Table`: under `stickyHeader` the `<thead>` sticks, and no longer each header cell.
- `Table`: with `selectable` and several header rows, the select-all cell has a `rowspan` over all of them. If you added an empty cell to make up for it, remove it.
- `Table`: select-all also counts rows inside a component of yours that takes no `rowId` prop. It used to miss them.
- `Table`: a row inside such a component, with no row header or `selectLabel`, has its position in its checkbox's name: `Select row 3`. It was `Select row`.
- `TableHeaderCell`: keeps your `aria-sort` on a column `Table` does not sort. It used to drop it.
- MCP `PatternEntry`: a state's `initial` may be `null` or `[]`.
