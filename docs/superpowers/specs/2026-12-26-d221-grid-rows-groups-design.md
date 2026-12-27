# Grid: only the rows in view, and rows in groups (D221)

Date: 2026-12-26. Status: **Implemented** on branch `claude/focused-liskov-88027c`.

A table that scrolls through thousands of rows without delay, and rows in groups with subtotals. The owner approved the
scope; the defaults below are this spec's. D221 was free on `main` and every remote branch at spec time. It builds on D220.

## What was there

| Gap | Today |
| --- | --- |
| Many rows | `Table` renders every row it is given. The live-data guide measured 37 frames a second at 5,000 rows, and says to page or filter. |
| A way round it | A trading blotter drew only the rows in view with Psi's own parts, in 116 lines of its own: the scroll position, the row height, spacer rows, the row numbers for a screen reader. Its focused row went away when it was scrolled out, and "select all" would have gone by the 30 rows drawn. |
| Groups | None. The blotter wrote its own row with a button, and a screen reader heard a group and its members at one depth. |

## Decisions

### D221: `rows` on `Table` draws only those in view, and `TableGroupRow` is a row that opens and closes its members

#### 1. `rows` on `Table`

```tsx
<TableContainer maxBlockSize={600}>
  <Table rows={ids} layout="fixed" stickyHeader>
    <TableHead>…</TableHead>
    <TableBody>{(id) => <OrderRow id={id} />}</TableBody>
  </Table>
</TableContainer>
```

- **One prop switches it on.** `rows` is the whole list, in order, and `TableBody` takes a function that draws one row by its id.
  There is no second switch: a table with ordinary children is as it was.
- **An entry is a string, or `{ id, group?, level? }`.** Strings are what an app has at hand and cost nothing to make 60 times a second.
  The object says what cannot be known of a row that is not drawn: that it is a group, and how deep it is.
- **Psi puts the rest on each row**: its `key`, `rowId`, `aria-rowindex`, `aria-level`. An app that forgets one of them cannot
  get the numbers wrong. A row whose place alone changed renders its `<tr>` and none of its cells.
- **What is drawn**: the rows in view and six either side, two empty rows that hold the height of the rest, and the row with
  the focus wherever it is.
- **The view is worked out, not given**: what is seen of the table inside everything that scrolls around it, a
  `TableContainer`, a pane of the app's, `AppShell`'s `main` or the page. Up to the first drawing in a browser, and on a server, it is taken to be 800px high.
- **Row height**: one for every row, that of the highest one drawn. In compact density a row with a 24px button is 25px high and
  one without is 24, and 5,000 of those would be 5,000px out: the lower rows are given the pixel. It only grows, until the density or the size changes: a height that followed
  what is in view would change what is in view, and flip between the two.
- **The place is kept** when the height changes: the row at the top stays there, or the one with the focus where it was. Only the first scroller around the list is moved for it.
  `rowHeight`, in px, sets it instead, for rows taller than the size's own.
- **A cell's text stays on one line**, and with `layout="fixed"` it ends in an ellipsis, because a cell that wraps would make its row
  higher than the others.
- **The focus is never lost.** The row that holds it stays drawn until the focus goes somewhere else on the page, also while a
  dialog that the row opened has it. It is let go just after the focus has moved, not on the way: a row that leaves in between looks
  like a lost focus, which the grid would take back. In a grid the keys reach rows that are not drawn, and Tab comes back to a row by its id.
- **"Select all" goes by the whole list**, without its group rows. So does the position that names a checkbox of a row
  without a row header.
- **For a screen reader**: `aria-rowcount` is the whole table with its header, `aria-rowindex` each row's place in it.
- **Something above the table that goes away** moves it with no scroll and no new size of its own. An `IntersectionObserver` on the two
  empty rows sees that.
- **An empty list** may have a `TableBody` with a row that says so in place of the function.
- **`overflow-anchor: none`** on the body: the browser would else follow a row that a live sort moves.
- **One body.** A second `TableBody` with ordinary children, a total say, comes before or after it and is counted.

What does not work with it, said on the docs page: the browser's search in the page, printing (only the drawn rows print),
rows of different heights, so `expandable` with a `detail` too, and column widths that follow the content, which would
change while scrolling: use `layout="fixed"`.

#### 2. `useRowsInView`, the way it is done

Internal, in `src/internal/rowsInView/`, and free of tables: it is given an element, a count, a height to start from and the
place that must stay drawn, and gives the places to draw and the gaps between them. `Combobox` can use it for long lists of options.

#### 3. `TableGroupRow`

```tsx
<TableGroupRow label="EUR/USD" count={412} open={open} onOpenChange={setOpen} colSpan={2}>
  <TableCell numeric>…subtotal…</TableCell>
</TableGroupRow>
```

- **Controlled**, with `open` and `onOpenChange`, as `NavGroup` is. The app leaves the members of a closed group out.
- **The first cell is a button** in a `<th scope="row">`: a chevron, the name, the count. The count is read "412 rows"; `countLabel` translates it.
  `aria-expanded` says the state.
- **`colSpan`** is how many columns the name takes, for a first column narrower than a group's name. The other cells are the
  app's own `TableCell`s, a subtotal or an empty one for each column left.
- **The columns of checkboxes and of open buttons are the name cell's**, so the chevron is under the checkboxes and there is no empty
  cell to stop at. A group cannot be selected.
- **`level`**, from 1, on `TableGroupRow` and on `TableRow`, for groups in groups. With `rows` it is worked out: a group is at 1 and the rows after
  it one deeper; an entry's own `level` wins. The first cell of a deeper row is indented, so that it stands under its group's name.
- **A token, `--psi-table-group-bg`**, is the ground of the row: the fill of a row under the pointer, on which every colour of
  a cell is already checked. The text is at the header's weight.

#### 4. In a grid

- **The table is `role="treegrid"`** while it has groups, by itself. Rows get `aria-level`, groups `aria-expanded`, and with `rows` each row its place in its group (`aria-posinset`, `aria-setsize`), which a browser would count from the drawn ones. Without `grid` none of this
  is set, because a plain table has no levels; the button says its own state.

| Key | Does |
| --- | --- |
| Enter, Space | On a group's name: opens or closes it. |
| Enter | On any other cell of a group row, when nothing in the cell takes it: the same. |
| Left, on the first cell of a row | Goes to the name of the group the row is in. Right to left it is Right. |

- **Left and Right do not open or close.** In a grid that goes cell by cell they go to the next cell, and a Right that opened a closed
  group first would keep its subtotals out of reach until it was open.

## Measured

The trading blotter, 5,000 rows, 2,000 updates a second and a sort that follows them, with its own way of drawing the rows in view and
with `rows`, in one run and in turns. Chromium, Apple M1 Pro, six readings of 3 seconds each; the middle one of the six and the range:

| | Work on the main thread, ms a second | Frames a second |
| --- | --- | --- |
| The blotter's own | 764 (358 to 798) | 45.5 (40 to 47) |
| `rows` | 714 (707 to 731) | 49.5 (34 to 51) |
| `rows` and `grid`, three readings | 675 (623 to 741) | 51 (51 to 53) |

Other programs ran at the same time, so the frame rates are lower than on a quiet machine, for both alike.

## Compatibility

A table without `rows` and without `TableGroupRow` is as it was. One type is wider: `TableBodyProps["children"]` can be a function, which an
app's own wrapper around it may have to narrow. It is in the upgrade notes and on the page as "Changed in 0.50.0".

## Left out

- Editing in a cell, drawing only the columns in view, rows of different heights.
- Widths, resizing and moving columns: D222.
- A checkbox for a whole group; a group's row that stays at the top while its members scroll; opening every group at once from the header.
- Sorting, grouping and adding up stay with the app.
