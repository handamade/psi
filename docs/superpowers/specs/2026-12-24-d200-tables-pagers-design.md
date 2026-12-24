# Tables and pagers (D200)

Date: 2026-12-24. Status: **Approved scope, in build** on branch `claude/d200-tables-pagers-438e06`.

Rows that open in place, sorting by several columns, a header that sorts one way only, a caption that stays, a pager that
says more and does not stack requests, and five faults. The owner approved the scope. D200 was free on `main` and every
remote branch at spec time.

## What was there

Read and measured on `a645c36a`, in Chromium, from the built Storybook.

1. **No row opens.** An app wrote its own button, `aria-expanded`, `aria-controls` and spanning row.
2. **One sorted column, and no way back.** `onSortChange` always gets a direction, so an app cannot return to its own order.
3. **Every sortable header promises both directions.** A press on an ascending-only column that is sorted asks for `desc`,
   and the unsorted mark has two arrows.
4. **A caption scrolls away sideways** with the table in a `TableContainer`.
5. **`Pagination` has no range, no `size`, no first and last, no way to type a page,** and a press while a page loads asks
   for another page.
6. **Faults.**

| Fault | Measured |
| --- | --- |
| Hidden checkbox inputs below the fold stretch the page | page 884px in an 800px window, story `Two row header` |
| Visually hidden text in a `TableContainer`'s cells does the same | 800px becomes 879px |
| A table in a cell takes the outer table's row height, padding, fonts, sticky header and edges | descendant selectors |
| `TableContainer` and `AppShell` print their visible box | |
| An `accent-subtle` button's label in a selected row, light and acme | 4.45 (4.47 from the unrounded colours) |
| A pager's numbers beside its arrows | 34px and 32px |

## Decisions

### D200: rows that open, sorts that end, pagers that wait

**A table or pager that sets no new prop renders as before, apart from the faults.**

#### 1. Rows that open in place

```tsx
<Table expandable expanded={open} onExpandedChange={setOpen}>
  <TableRow rowId="acme" detail={<DescriptionList>…</DescriptionList>}>
```

- **The shape of selection.** `expanded` is a `ReadonlySet` of `rowId`s the app holds; `onExpandedChange` gets the next
  one. Several rows are open at once. An app that wants one keeps the last id.
- **Psi adds a column** after the checkbox column: a 24 × 24 button with a chevron on each row that has a `detail`, an
  empty cell on a row that has none. A row without a `rowId` gets no cell, as with `selectable`.
- **The header's button opens every row,** and closes them once all are open. `expandAll={false}` leaves an empty cell, for
  rows that each fetch. Ids of rows not on the page are kept, as select-all keeps them.
- **The button's name does not change; `aria-expanded` says the state.** "Details of row Acme", from the row header, else the
  position. "Details of every row" in the header. `expandRowLabel` and `expandAllLabel`, or `words.Table`.
- **A closed row has no detail in the page:** nothing is rendered, and `aria-controls` is set only while it names an element.
  What the detail holds in its own state is gone when it closes; keep it in the app.
- **An open row is two `<tr>`s.** The second has `data-psi-table-detail` and one cell across every column, counted from the
  row. No line is drawn between the two. The detail starts where the first column's text does.
- **Opening a row does not move the columns.** The detail's own width is not counted (`contain: inline-size`), so a wide
  table in it needs its own `TableContainer`.
- **A `rowSpan` over several body rows does not go with a detail,** which would come between them. Development builds warn.
- **In a `TableContainer` that scrolls sideways the detail stays in view,** as wide as the visible part.
- **Cost.** A row reads its selection and its open state through the one subscription it already had. Opening a row renders
  that row and, when "all" changes, the header's button. D172's tests are extended, not relaxed.

#### 2. Several sorted columns, and back to unsorted

- **`onSortClear`** beside `sort`: the press after a column's last direction calls it, and the app sets `sort` to `null`.
  Without it the press goes round to the first direction, as before. A new callback, because `null` in `onSortChange` would
  stop existing handlers from compiling.
- **`sorts` and `onSortsChange`** for several columns, first one first. A press changes only its own column: its first
  direction, its next, then out of the list. A new column goes last. No Shift: a modifier cannot be pressed on a phone and
  nothing on the page would say it is there.
- **`aria-sort` is on the first sorted column only,** as ARIA asks. Unsorted columns keep `none`; a column sorted second or
  later has no `aria-sort`, since `none` would be false.
- **The order is said in words:** with two or more sorted, each sorted header's button is described "Sorted 2 of 3,
  descending" (`sortOrderLabel`). A description, so that it is not read again with every cell of the column. The number is
  drawn beside the arrow. Its room is always kept, so no label moves.

#### 3. A header that sorts one way

- **`<TableHeaderCell sortDirections={["asc"]}>`**: the directions the column offers, in the order presses ask for them.
  `["desc"]` is newest first only; `["desc", "asc"]` starts with newest first. Default `["asc", "desc"]`.
- **The unsorted mark shows one arrow** for one direction. `TableSortMark` takes `only="asc"` for a header of the app's own.
- **Sorted, with no way back,** a press does nothing, so the button is `aria-disabled` and keeps its look and focus. With
  `onSortClear` or `sorts` the press clears the column.

#### 4. A caption that stays

`<TableCaption sticky>`: the name and the detail line stay at the start of the visible part while the table scrolls sideways,
and wrap to its width. Up and down it still scrolls away. A prop, because it adds an element inside the caption.

#### 5. Pagers

- **`itemCount` and `pageSize`** together draw the range, "1–50 of 1,234", before the arrows. Its numbers are counts in the
  `PsiProvider`'s locale, never shortened. `rangeLabel` writes it another way. Its room is that of the last page's range, so
  the arrows hold still (D127).
- **`size`**, 32 or 40, as `CursorPagination` has.
- **`firstAndLast`** adds the two buttons. At or below 560px they are not drawn: pages 1 and the last are there as numbers.
- **`goToPage`** adds a field with a visible label, "Go to page", and a "Go" button; Enter in the field does the same. A number past an end goes to that end;
  anything else changes nothing. A button, because a phone's number pad has no Enter. It is not a `<form>`, so a pager can
  stand in one, and Enter does not submit the form around it. For the same reason every button of both pagers is now
  `type="button"`: before, a page button in a form submitted it.
- At or below 560px the range and the field take lines of their own; above it they do when they do not fit beside the
  numbers, which stay on one line. With either part the arrows and numbers are wrapped in one more element.
- **`busy`** on both pagers: no press asks for a page. The button that was pressed shows the loader and keeps focus, also
  when it has just reached an end; the others are `aria-disabled` at full strength, so a quick load does not flash the pager.
  An arrow that focus went to meanwhile and that ends disabled hands focus on too. Focus moves (D127) and the new page is said (D182) when `busy` ends, not before: that is when the page is there.
- Page numbers on the buttons stay without separators, as they were.

#### 6. Faults

- **Hidden inputs:** `Checkbox`'s label is the containing block of its input, as `Switch`'s is. `TableContainer` is one for
  any hidden text in its cells.
- **Nested tables:** every rule that reaches into a table does so by child combinators, so a table in a cell keeps its own
  size, header and edges. It also starts with its own alignment and wrapping rather than a `numeric` cell's.
- **Paper:** a `TableContainer` and an `AppShell` print whole, as D193 has it for `ScrollRegion`. The header and the sidebar
  print as they did.
- **`accent-subtle` buttons** take D197's `fgAccentOnTint`: 4.65 in a selected row. On the page, hovered, 4.45 becomes 4.65.
- **The pager's numbers** are as tall as its arrows.

## Defaults taken

Chosen here, none asked: the open column is Psi's and not the row's title; pressing the row itself does nothing; no Shift for a
second column; no limit on the number of sorted columns; `sticky` is for sideways only; `busy` does not dim the pager.

## Out of scope

Pinned columns, grid keys, virtual rows, resizing and reordering columns, group rows with subtotals.

## Follow-ups

- **`AppShell`'s `main` has the hidden-text fault too:** it is not a containing block, so a `StatusTag` below the fold stretches
  the page (800px became 5,697px with 100 lines of hidden text).
- **`RadioGroup`'s hidden inputs have it as well:** 30 groups in a 200px scroller made an 800px page 3,948px. Its label needs
  the same rule as `Checkbox`'s.
- **An `accent-subtle` button hovered or pressed in a selected row** is 4.27 and 3.85 in light: the hover tint is stronger and
  no gate holds it.

## Verification

- Unit: props, names, states, callbacks, render counts, the CSS selectors.
- Browser: `table-rows`, `pagination` and `print` interaction specs.
- `vr`: new stories, and every story with a pager, an `accent-subtle` button or a nested table.
