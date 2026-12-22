---
"@handamade/psi-react": patch
---

`Table` no longer renders every row each time it renders. A row now renders only when its own props, its own selection or the table's row settings change: selecting a row, sorting, or a change to another row's data leaves the other rows alone, so rows of your own component wrapped in `memo` skip the work. In a selectable table, give such a component the `rowId` prop too, so select-all can read it. Rows are also now exactly as tall as `size` says: a size-32 row was 35px, 40 was 43px and 48 was 51px, because the cells added the browser's default padding and their border on top. Tables are 3px shorter per row as a result. (D172)

**Upgrade notes:**

- `Table`: rows and the header are exactly as tall as `size`: 32, 40 and 48px, where they were 35, 43 and 51px. `ChartTable` follows. Cells have no block padding; the browser gave them 1px.
- `Table`: a row component of your own wrapped in `memo` no longer renders when only another row or its selection changed.
