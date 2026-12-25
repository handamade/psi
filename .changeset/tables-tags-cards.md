---
"@handamade/psi-react": minor
"@handamade/psi-tokens": patch
---

`TableCell` takes `struck` and `struckLabel`, for a value that is no longer current. It strikes the cell's text and the tags in it, and starts the cell with a visually hidden "No longer current:". `data-struck` is the hook for tests.

`Tag`, `StatusTag` and `Count` keep their own width in a flex column and in a grid, which stretched them.

`TableCaption` has a space before `detail` and `data-psi-table-caption-detail` on it, and its page says what the table's accessible name is made of.

In forced colours, the waiting buttons of `Pagination` and `CursorPagination` no longer turn grey while a page loads.

`CardAction` passes its `ref` to a router's link, when the link takes one.

The cells of a `Table` with a sticky header in a `TableContainer` are laid out once when it first shows, not twice (with a sticky caption or an open row the browser still goes over their styles twice), and a render of every row takes less time.

**Upgrade notes:**

- `Tag`, `StatusTag`, `Count`: as wide as the label in a flex column and in a grid. They were as wide as the column. The same holds for one you give `display: flex` or `grid`. To stretch one, set `inline-size: 100%`. `align-self: stretch` and `justify-self: stretch` no longer do it.
- `Tag`, `Count`: a `width` or a `max-width` of your own now includes the padding, as on `StatusTag`.
- `Tag`, `StatusTag`, `Count`: a label longer than its column stays in the tag, and the tag is wider than the column. The text ran out of the tag before.
- `TableCaption`: the caption's text content has a space before the detail, "Devices Rows 1-2" and not "DevicesRows 1-2". The accessible name in a browser is the same. A test that compares the whole text changes.
- `CardAction`: a `ref` on it now holds the element when its child is a link that takes a `ref`. It was always empty.
- `Pagination`, `CursorPagination`: in forced colours the buttons that wait for a page keep the text colour.
