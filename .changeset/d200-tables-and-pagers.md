---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
"@handamade/psi-charts": minor
"@handamade/psi-mcp": minor
---

Tables whose rows open in place, sorting by several columns, and pagers that say more and wait for a page (D200).

- **Rows that open in place.** `<Table expandable expanded onExpandedChange>` and `<TableRow detail={…}>`. Psi adds the button, its name and state, the detail across every column, and a button in the header that opens every row. Several rows can be open.
- **Sorting by several columns** with `sorts` and `onSortsChange`. Each sorted header shows its place in the order and says it. With one sorted column, `onSortClear` gives a way back to unsorted.
- **A header that sorts one way**: `<TableHeaderCell sortDirections={["asc"]}>` shows one arrow and never asks for the other direction. `<TableSortMark only="asc">` is the mark for a button of your own.
- **A caption that stays in view** while the table scrolls sideways: `<TableCaption sticky>`.
- **`Pagination`** can show the range ("1–50 of 1,234", from `itemCount` and `pageSize`), first and last buttons (`firstAndLast`) and a field for a page number (`goToPage`), and takes `size={40}`.
- **`busy` on `Pagination` and `CursorPagination`** while a page loads: more presses ask for nothing, and the pressed button shows the loader and keeps focus.
- **Fixed:** checkboxes in a scrolled table no longer make the page longer than it looks. A table in a cell keeps its own size and header. `TableContainer` and `AppShell` print whole, not just the visible part. The label of an `accent-subtle` button passes AA on a selected row.

**Upgrade notes:**

- `Pagination`: the page numbers are 32px tall like the arrows, 24px in compact density. They were 2px taller.
- `Pagination`, `CursorPagination`: their buttons are `type="button"`. In a `<form>` they used to submit it.
- `Button`, `IconButton`: the text of `accent-subtle` is a little darker in the light themes, `--psi-fg-accent-on-tint`.
- `Checkbox`: its `<label>` is `position: relative`.
- `TableContainer`: it is `position: relative`, so an absolutely positioned element in a cell is placed from it and scrolls with it.
- `TableContainer`, `AppShell`: on paper they are as tall as their content, and a sticky table header prints above the rows of each sheet, not over them.
- `Table`: a table inside a cell of another keeps its own row height, padding, fonts and edges, starts aligned to the start, and is sticky only when it says so.
