---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

A table that scrolls through thousands of rows, and rows in groups with subtotals (D221).

- `Table` takes `rows`, the whole list, and `TableBody` a function that draws one row by its id: `{(id) => <OrderRow id={id} />}`.
  Only the rows in view are drawn. It works with a sticky header, pinned columns, selection, compact density and `grid`. The
  row with the focus stays, "select all" goes by the whole list, and a screen reader hears how many rows there are. Every
  row has one height: measured, or set with `rowHeight`.
- `TableGroupRow` is a row that opens and closes the rows after it, with the group's name and count and a subtotal in each
  column. `TableRow` takes `level`, which indents a member. Sorting, grouping and adding up stay yours.
- In a `<Table grid>` with groups the table is a `treegrid`: a screen reader hears each row's level, Enter on a subtotal
  opens the group, and Left on the first cell of a row goes to its group.
- `PsiProvider words` takes `Table.countLabel`, what a screen reader hears for a group's count.

**Upgrade notes:**

- `TableBody`: the type of its `children` can now be a function too. A wrapper of yours that takes `TableBodyProps` and puts `children` somewhere else than in a `TableBody` no longer compiles; type them as `ReactNode`.
