# Grid: keys and pinned columns (D220)

Date: 2026-12-26. Status: **Implemented** on branch `claude/jovial-nightingale-780c39`.

Arrow keys from cell to cell, the same keys on a wall of tiles, first columns that stay while the rest scrolls sideways,
one list that describes the columns, and a table container that fits the height it is given. The owner approved the scope;
the defaults below are this spec's. D220 was free on `main` and every remote branch at spec time.

## What was there

Read or measured on `2b7fa740`.

| Gap | Today |
| --- | --- |
| Keys | A table has none. Tab stops at every checkbox, sort button and row button: a table of 50 rows with a checkbox and one button is more than 100 stops. |
| Tiles | The same: a wall of price tiles is as many stops as it has buttons. |
| Pinned columns | None. `TableContainer` keeps the header and the caption in place, not a column. |
| Columns | The `column-settings` pattern keeps `{ id, visible }`. D169 reserved `width` and `pinned` for later. |
| `maxBlockSize="100%"` | The container's border comes on top: in a 300px pane it is 302px high, and the pane scrolls by 2px. |

## The trial

The approach was that a grid stays inside `Table`: each part is switched on by itself, and a table that switches nothing on
is as it was. It was tried first, in a throwaway story: keys, a pinned column, a sticky header, selection, sorting,
flashing cells and a rough version of drawing only the rows in view, together, on 1,000 drawn rows and on 5,000 with about
27 drawn. **It works, so there is no separate grid component.** In Chromium 149 and in WebKit:

- 0 rows render for a move. The focused cell keeps the focus through 200 changed rows and the new order they give.
- No cell with the focus was behind the header or a pinned column after any key.
- The same keys work on rows that are not drawn: Page Down, Ctrl+End, and Arrow Down after the focused row was scrolled
  4,900px away.

Firefox does not start on the Mac used (as in D218), so what is said of it here is from CI.

## Decisions

### D220: `Table` becomes a grid with one prop, and one list says which columns stay

#### 1. `grid` on `Table`

- **Off by default.** Off, the table renders what it did.
- **Roles.** The table is `role="grid"`. Browsers then read its `td` as a gridcell and its `th` as a column or row header,
  so the cells say nothing new. With `selectable`: `aria-multiselectable` on the table and `aria-selected` on each body row.
  No `aria-readonly`: without it nothing is announced, and a cell can be edited by what is in it.
- **When to use it.** For a table a person works in: a blotter, a watch list, a list with actions in each row. Not for a
  table that is only read: a screen reader has better keys of its own for that, and a grid takes them away.

| Key | Does |
| --- | --- |
| Tab, Shift+Tab | Into the grid, to the cell last used, or the first cell of the first row. From any cell, out of it. |
| Arrows | The next cell that way. They stop at the edges. Right to left, left and right go the other way in the row. |
| Home, End | The first and last cell of the row. |
| Ctrl+Home, Ctrl+End | The first cell of the first row, the last cell of the last one. |
| Page Up, Page Down | As many rows as fit in the view, less the sticky header. |
| Enter, F2 | Into a cell with several controls, or a field. |
| Escape, F2 | Out of it, to the cell. |
| Space | On a checkbox, ticks it. Shift+Space on any cell of a row that can be selected ticks that row, on a button too, which then does not get the key. |

- **The header is part of the grid**, one Arrow Up from the first row. So sorting and "select all" are a key away and need
  no stop of their own.
- **A cell with one control gives that control the focus**, when it does not use the arrow keys itself and has no text
  beside it: a checkbox, a sort button, a link, a row's button. Space and Enter then work at once. A menu's button opens
  with Enter; Arrow Down goes to the next row.
- **Any other cell takes the focus itself**: text, several controls, a control with text beside it, a field, a
  `SegmentedControl`. Enter goes in. Inside, the keys belong to the control, Tab goes to the cell's next control and from
  the last one out of the grid. The grid moves it itself, since Safari's Tab goes past buttons and links.
- **An open detail row is a row**, with one cell. Enter goes to its first control.
- **Sorting** keeps the focus on the header's button. **A new order** keeps it on the same cell of the same row, wherever
  the row went; the view does not follow, and the next arrow brings it back.
- **When the focused row leaves the table**, the focus goes to the row that took its place, in the same column, and to the
  *cell*, never to its control. A key that was already on its way must not press the button of another row.
  The same after a dialog that the row opened and that deleted it. A button that is disabled while it has the focus gives it to
  its own cell: browsers would leave it nowhere.
- **One Tab stop** is made with two empty focusable elements, one before the table and one after. The controls in the cells
  keep their own `tabindex`. So a move changes nothing in React, a row that arrives needs nothing, and it works for rows
  that are not drawn. `TableContainer` stops being a Tab stop while it holds a grid: the keys scroll it.
- **The app's own `onKeyDown` runs first**, and `preventDefault()` there keeps a key from the grid. Keys with Alt, or with
  Ctrl other than the two above, are not used, so Alt+arrows are free.
- Not included: Ctrl+A, a range of cells, type to find.

#### 2. `useGridKeys`, the same keys outside a table

- **A hook, spread on the element around the tiles**: `<Grid {...useGridKeys()} role="group" aria-label="Prices">`. Both share the
  code that reads a key and brings a stop into view.
- **It moves between the buttons and links in it**, by where they are on the screen, so it needs no columns and follows a
  grid that wraps. Up and down go to the nearest one in the next row.
- **A field keeps its own Tab stop.** An amount in a tile needs its arrow keys, and would otherwise be out of reach.
  `items`, a selector, narrows what the keys go to; what it leaves out keeps its Tab stop too.
- **It sets no role.** Tiles are not a table, and `role="grid"` without rows is an error.
- **When the focused tile goes, the element around the tiles takes the focus**, for the reason above, and the next arrow goes
  on from there. The same when its button is disabled.

#### 3. `columns` on `Table`

```ts
interface TableColumn {
  id: string;
  visible: boolean;
  width?: number;      // px
  pinned?: "start";
}
```

- **It describes; it does not draw.** The app still renders the cells, and leaves out the hidden ones as before. The visible
  entries, in order, are its cells from left to right. The checkbox and the open button are Psi's and are not listed.
- **`pinned: "start"`** keeps the column in place. The pinned ones are the first ones: the run at the start of the list
  counts, and a development build warns of one after it. At most six. The checkbox and the open button stay with them. A union
  with one member, so that `"end"` can be added.
- **`width`** sets the column's width in px, through a `<colgroup>`. With `layout="fixed"` it is the least a column gets: when
  every column has one and there is room left, the browser shares it out. In an automatic layout it is what the browser starts
  from. The `<colgroup>` is drawn without touching the app's parts, so a list that arrives later renders no row afresh. An app with a `<colgroup>` of its own leaves it out.
- The `column-settings` pattern uses the type, so a saved list already has the shape.

#### 4. Pinned columns

- **Offsets are measured** from the header's cells and kept in custom properties on the table, so no cell renders for them. They are
  measured again when a pinned column or the view changes size.
- **The ground is opaque**: `--psi-table-bg`, the table's own ground, with the row's hover, selection and a cell's flash
  drawn on it, so a pinned cell looks as its row does. A line, `--psi-table-border`, marks the edge; it takes no width. No tokens of their own: a
  token that names another is worked out at the theme, so a colour set on one table would not have reached its pinned cells.
- **An app that colours a row** sets `--psi-table-row-bg` on it. A `background` on the row does not reach a pinned cell.
- **They never take over a narrow screen.** Together at most 60% of what is visible of the scroller, a `TableContainer` or the
  app's own: from the last on, columns that do not fit scroll with the rest. If only the checkbox would be left, nothing
  is pinned.
- **A focused cell is never behind one**: the grid's keys scroll clear of them, and the container has scroll padding for a
  control reached any other way. WebKit does not use that padding when Tab reaches a control, so the table scrolls for it
  there. That also covers a scroller of the app's own, which has no such padding.
  A sticky header or column stops at its scroller's padding, which is where an `AppShell` keeps its sticky banners (D225):
  the keys count that padding too, up and down and for Page Down.
- Grouped headers work: a group's cell stays when all of its columns do. Printed, nothing is pinned. A body cell over
  several rows in a pinned column is not supported.

#### 5. `TableContainer` fits its pane

- **`box-sizing: border-box`.** `maxBlockSize` is now the height of the whole box, border included, as it is for
  `ScrollRegion`. `"100%"` fits.
- **What changes for a px value**: the box is 2px less high than before, so 2px less of the rows shows. `maxBlockSize={480}`
  was 482px and is 480px. A size set through `style` or a class shrinks the same way. An app whose reset sets `border-box`
  on everything already had this and sees no change. Noted as "Changed in 0.50.0".

## Left out

Drawing only the rows in view, rows that group, resizing and moving columns, editing in a cell, columns pinned at the end.
Sorting, grouping and saving the list stay with the app.

Follow-up: a `TableContainer` named by its caption has no name in server-rendered HTML until the page hydrates, as before.
Two on one page that have not hydrated yet are two regions without a name.

## Measured

Headless, on the trial's 1,000 drawn rows of 12 cells, checkbox and first column pinned, on a busy laptop; medians.

| | Chromium | WebKit |
| --- | --- | --- |
| Rows rendered by a move | 0 | 0 |
| A move, all rows drawn | 1.3 to 1.9ms | 7ms |
| A move, 27 rows drawn | 0.4ms | 1ms |
| 20 rows change, plain table | 19 to 22ms | 17 to 27ms |
| 20 rows change, grid | — | 24ms |
| 20 rows change, grid and pins | 22 to 25ms | 33 to 38ms |

**What pins cost in WebKit is the price of a sticky cell in every row**, not of these rules: a plain table given only
`position: sticky` on its row headers costs as much. It is per drawn row, so drawing only the rows in view removes it.
