---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
"@handamade/psi-charts": minor
"@handamade/psi-mcp": minor
---

Market colours, live cells and table faults (D194)

**Colours**

- Up, down, buy and sell are colours of the system, with a tint each: `--psi-data-up`, `--psi-fg-up`, `--psi-fill-tint-up`, and the same for `-down`, `-buy` and `-sell`. Text in them is readable on every table row and on every one of the tints. The utilities `.psi-fg-up`, `-down`, `-buy` and `-sell` come with them.
- `data-psi-direction="red-up"` or `"blue-up"` on `<html>` changes up and down for tables and charts at once: red for up, or blue and orange for readers who cannot tell green from red.

**Table**

- `<TableCell tone>` colours a cell's text as up, down, buy or sell.
- `<TableCell flash={price}>` tints a cell for a moment when its number rises or falls. Only cells in view are tinted, so a table of 1,000 rows keeps up.
- `<TableCell bar={0.4}>` draws a share behind the number, from either side.
- `<TableCell wrap="anywhere">` breaks a long string with no spaces instead of widening the column.
- Text that wraps keeps clear of the row's lines.
- A table inside a cell no longer takes ids and names from the table around it.
- The select-all cell gives its line and corner to the table's edge under three or more header rows with no body.

**Upgrade notes:**

- `Table`: a row whose text wraps is up to 6px taller, 2px in a 24 row. A row of one line, and a row whose height comes from a control, a tag or a block of your own, keeps its height. A row whose height comes from a `span` that your CSS makes tall can grow by the same 6px; set `padding-block: 0` on that cell.
- `Table`: a table inside a cell has its own ids. A `rowHeader` in it had the outer row's id, and its `TableCaption` had the id that names the outer `TableContainer`.
- `Table`: with three or more header rows and no body rows, a selectable table's select-all cell has no line under it.
- Charts, `Stat`: up and down no longer follow `--psi-fg-success` and `--psi-fg-danger` when you override those in CSS. Override `--psi-data-up` and `--psi-data-down`, or `--psi-chart-up` and `--psi-chart-down`. The colours of the four built-in themes are the same.
- A theme built with `buildThemeCss` or `psi-theme` on an earlier version: build it again. Until then it shows the default theme's up, down, buy and sell, and none on a page that loads no built-in theme. The same goes for a theme saved from the MCP's `theme` tool: ask for it again.
- `buildThemeCss`: its `warnings` can name an up, down, buy or sell colour that your canvas leaves too faint or too close to its pair, or that a row colour from `componentOverrides` makes hard to read.
