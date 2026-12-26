---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

A table to work in with the keyboard, and columns that stay (D220).

- `Table` takes `grid`: one Tab stop, arrow keys from cell to cell, Home and End, Page Up and Page Down. Enter goes into a
  cell with several controls and Escape comes out. The focus stays on its cell while values change, through a new order, and
  goes to the row that takes its place when its row is removed.
- `Table` takes `columns`, a list of `{ id, visible, width, pinned }` (`TableColumn`). The first columns with
  `pinned: "start"` stay while the rest scrolls sideways, with a sticky header, the checkbox and the open button, right to
  left too. They take at most 60% of the width and are not pinned on paper.
- `useGridKeys` gives the same keys to things that are not a table, such as a wall of price tiles in a `Grid`.
- `TableContainer maxBlockSize="100%"` fits its pane: the border is now part of the size.
- The `column-settings` pattern edits the same list, so its `pinned` is `"start"` only.

**Upgrade notes:**

- `TableContainer`: its size includes its border, and any padding you gave it. With `maxBlockSize` in px the box is 2px less high than before and shows 2px less of its rows; add 2 to keep the old height. A width or height you set on it through `style` or a class is that much smaller too. Nothing changes in an app whose own CSS sets `box-sizing: border-box` on everything.
