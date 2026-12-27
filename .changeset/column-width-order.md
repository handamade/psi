---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

Table columns that people make wider or narrower, and put in another order (D222).

- `<Table columns={columns} onColumnsChange={setColumns} resizableColumns>` gives each header a handle at its end. Drag it, or use
  Left and Right, with Shift for larger steps; Home and End go to the least and the greatest width, Enter or a double click
  back to the first one. No other column changes with it, and no row renders while it is dragged.
- `movableColumns` lets a person drag a header to another place, or press Alt with Left or Right. Each move is said to a
  screen reader: "Amount, column 3 of 9". A pinned column stays among the pinned ones, and a column under a grouped header in
  its group.
- Psi reports the next `columns` and your app keeps them: the list that the `column-settings` pattern edits too.
- `TableHeaderCell` takes `minWidth` and `maxWidth`, the limits of the handle. `minWidth` also holds in a table without handles:
  it gives a column of text its room beside a long value.
- `PsiProvider words` takes `Table.resizeLabel`, `Table.columnWidthLabel` and `Table.columnMovedLabel`.
- The `column-settings` pattern takes a screen's own `width` and `pinned` for each column, so hiding one column no longer
  clears the widths and pins the screen started with.

**Upgrade notes:** none
