# Grid: the width and the order of columns (D222)

Date: 2026-12-27. Status: **Implemented** on branch `claude/d222-column-width-order-509548`.

Columns that people make wider or narrower and put in another order, by mouse and by keyboard, with every change said to a screen
reader. The owner approved the scope; the defaults below are this spec's. D222 was free on `main` and every remote branch at spec
time. It builds on D169, D220 and D221.

## What was there

| Gap | Today |
| --- | --- |
| Width | `columns` takes a `width` in px, and nobody can change it but the app. With `layout="fixed"` it is the least a column gets: where there is room left the browser shares it out, so a column made 10px wider would take them from all the others. |
| Order | The dialog of the `column-settings` pattern, with a button for each step. Nothing on the table itself. |
| A way round it | A trading blotter wrote a handle, its keys and the drag itself. The handle's name became part of the header's, "Pair Resize Pair", which a screen reader then says for each cell of the column. |

## Tried first

In the fixed layout a row's `::after` drawn as a cell is one more column, without a width. It gets the room that is left, or 0px, and
the others keep exactly the width they have. Measured in Chromium and WebKit with columns of 34, 100, 90 and 120px in a box of 700 and of
344px: after the second one went to 200px the others measured 34, 90 and 120px in both. So nothing has to add widths up, and the table still
fills its container, lines and row colours included.

## Decisions

### D222: `resizableColumns` and `movableColumns` on `Table`, which report the next `columns`

```tsx
<Table columns={columns} onColumnsChange={setColumns} resizableColumns movableColumns grid stickyHeader>
```

- **Two switches, both off.** A table with neither renders what it did.
- **`onColumnsChange(columns)`** is called with the whole next list, hidden columns in it, to be stored as given. The shape stays
  `{ id, visible, width?, pinned? }`, so a dialog of columns edits the same list. The app keeps it, and draws its cells in its order, as before.
- A development build warns when a switch is on without `columns` or without `onColumnsChange`.

#### 1. Widths

- **The handle** is on the end edge of each header cell that heads one column: 24px wide and as high as the header, half on either side of the edge, so that it
  lies on the cells' padding and not on a label: a cell keeps 12px at each side for it, also in a row of 24. On the last column, and there only, it is inside, and that column keeps 24px at its end. A line in it: short and thin at rest, as high as the header and in the
  accent colour under the pointer and with the focus, and as high as the table while it is dragged. In high contrast mode it takes the system's colours.
  *It is drawn at rest too*, because a touch screen has no hover.
- **Keys**: Left and Right 8px, with Shift 32px, the way the arrow points also in right-to-left text; Home and End the least and the greatest width.
- **Limits** are the header cell's `minWidth` and `maxWidth`, 64 and 800px without them. With the two the same the column has no handle. A pinned column stops where the pinned ones together
  would take more than 60% of the view, past which it would let go of its place.
- **Back to the first width**: Enter on the handle, or a double click. That is the header cell's `width` when it has one, and the entry's own `width` goes; otherwise it is the width the entry had when
  the table was first shown. An app that stores widths puts the default on the header cell.
- **It takes the fixed layout**, whatever `layout` says. A column without any width gets 160px.
- **The others never move along.** Room that is left stays empty at the end, with the lines and colours of the rows.
- **A drag writes to the page, not to React**: one `<col>`. Only a pinned column renders something, the table itself and the rows of groups, because the places of the others depend on it. The app hears of the width once, on release. Escape takes it back.
- **A value that does not fit** ends in an ellipsis, so an amount never runs over the next cell. Text still wraps. A header's label stays on one line.
- **The name.** The handle is "Resize" and the column's header. The header cell is named by its label alone (`aria-labelledby`), so the handle's name does not get into it.
  The handle is a `separator` with a value, "128 pixels", which a screen reader reads as it changes; no live region says it a second time.

#### 2. Order

- **Drag a header cell** with the mouse, its sort button too. It comes along with the pointer once that has moved 4px, a line shows where it goes, and near an edge the table scrolls. A press that moved nothing still sorts. Escape takes it back.
- **Alt with Left or Right** on a header cell moves its column one place that way. The focus stays with the column, which is scrolled into view.
- **Each move is said**: "Amount, column 3 of 9". At an edge the same line says that nothing changed. Under a `PsiProvider` it speaks, else the table has a live region of its own.
- **Among its own kind.** A pinned column moves among the pinned ones and the others among the others. A column under a grouped header stays in its group, and one beside it steps over the group whole. A group is not moved as one.
- **By touch a header cell is not dragged**: a finger on it scrolls the table. The dialog of columns is the way there, and the way without dragging that WCAG 2.5.7 asks for.

#### 3. In a grid and in a plain table

- **In a grid nothing gets a Tab stop.** The sort button keeps the focus of its cell. F2 goes from it to the handle; where there is no sort button, Enter does too. Escape or F2 comes back.
- **In a plain table** each handle is a Tab stop. Alt works on the sort button and on the handle. A header cell with neither is a stop itself, or its column could not be moved.
- The focusable part carries `aria-keyshortcuts`.

#### 4. Words

`Table.resizeLabel` ("Resize"), `Table.columnWidthLabel` ("128 pixels") and `Table.columnMovedLabel` ("Amount, column 3 of 9") in the `words` of `PsiProvider`. They have no props.

#### 5. `column-settings`

It edits the same list and keeps widths. `Column` there takes the default `width` and `pinned` too: before, a person who had changed nothing and hid one column lost both.

## A least width in the ordinary layout

`minWidth` is written on the header cell as CSS too, so it holds in the automatic layout, where the handle is not used. A column of text that may break anywhere no longer gives way to a long word beside it.

## Not together

- A column without a header cell of its own, under a group's alone, has no handle and is not moved.
- With a grouped header the width of each column comes from `columns`. One without is warned of in development.
- Widths are for a table that can scroll: put it in a `TableContainer`.

## Measured

One column dragged for 120 frames, with the layout forced in each. Production build, on a Mac, 2026-12-27.

| Table | Engine | Rows rendered | Work in a frame, median / 95% | Frame, median / 95% (at rest) |
| --- | --- | --- | --- | --- |
| 5,000 rows with `rows`, 17 drawn | Chromium | 0 | 0.3 / 0.4 ms | 8.3 / 9.7 ms (8.3 / 9.3) |
| 5,000 rows with `rows`, 17 drawn | WebKit | 0 | under 1 / 1 ms | 17 / 19 ms (17 / 18) |
| 1,000 rows, all drawn | Chromium | 0 | 10.3 / 12.8 ms | 16.9 / 25.8 ms (8.2 / 9.8) |
| 1,000 rows, all drawn | WebKit | 0 | under 1 / 1 ms | 17 / 19 ms (17 / 19) |

The app hears once, on release. No row rendered then either, since these are wrapped in `memo`, as a long table's should be. With 1,000 rows drawn Chromium lays out the whole table in each frame, about 60 frames a second here. Past a few hundred rows use `rows`.

**What the styles cost a page that drags nothing.** The cursor of a drag was first `:root:has(.table[data-psi-table-dragging]) *`, as `Split` has it. With such a rule a browser looks at the whole page again for elements that come, drag or no drag: a chart of 1,000 points, whose hidden table has 1,000 rows, blocked the page for 0.8 s while it loaded, not 0.1 s, and its test ran out of time in Chromium and in Firefox on CI. Now a drag sets the attribute on the page's root as well and takes it off at the end. Against `main`, the median of 3 loads in Chromium: longest script 62 ms and 62 ms, styles 236 ms and 235 ms for that chart; the same for a long table and a small one. The numbers in the table above are from before this change.

## Compatibility

A table with neither switch is as it was. Three new tokens: `--psi-table-resize-line`, `--psi-table-resize-line-active` and `--psi-table-drag-shadow`, under the header that is dragged.

## Left out

Fitting a column to its content, moving a group as one, a column that may not be moved or resized by itself (but for `minWidth` equal to `maxWidth`), dragging a header by touch, columns pinned at the end. Saving stays with the app.
