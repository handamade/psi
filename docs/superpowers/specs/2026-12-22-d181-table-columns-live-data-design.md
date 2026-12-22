# Table: column widths, headers, hooks and live data (D181)

Date: 2026-12-22. Status: **Implemented** on branch `claude/d181-table-c28215`.

Thirteen small requests about `Table`, from apps built with Psi and from
earlier decisions' follow-ups. The owner approved the scope; the defaults
below are this spec's.

D181 was checked free on `main` and every remote branch at spec time. D176 and
D178 are left to the sessions they were given to.

## What was there

1. **No column widths.** `Table` named no layout and `TableHeaderCell` had no
   `width`. A page with six stacked tables set `table-layout: fixed` and
   literal widths through `className`, so that the tables shared one grid.
2. **No stable hook** on `Input`, `Select` or a table's cells. Their only
   handle was a hashed class, which changes between releases.
3. **`TableHeaderCell` erased a caller's `aria-sort`.** It wrote its own after
   the caller's, `undefined` included, so a table that sorts by a library, a
   server or several columns lost it. The sort mark was private.
4. **`Table` read row ids off the elements in `TableBody`** (D172), so a row
   component that did not take a prop called `rowId` was missing from
   select-all, and the walk ran on every render of a selectable table.
5. **A second header row slid under the first** when sticky: every header cell
   stuck at 0.
6. **A sticky header outside a `TableContainer`** can hide the row that
   keyboard focus lands on (WCAG 2.4.11). Nothing said so.
7. **Docs and patterns that were wrong or silent.** The generated Theming line
   said hover and pressed colours derive from the resting one for every family
   with a hover token; only Button's do. The `data-table` preset turned on
   sorting and selection and bound neither. It said focus moves to the caption
   after a page change, which `table-pagination` contradicts. Guidance said
   both that a page-size `Select` is 80 and that it keeps its content width.
   Nothing said what select-all does to other pages, how many live rows
   `Table` is good for, or how to present data that never stops changing.

## Decisions

### D181: a fixed layout with header widths, hooks named by one rule, a caller's `aria-sort`, rows that register themselves, a header that sticks as one piece, and a live-data guide

#### 1. `layout` on Table, `width` on TableHeaderCell

- `<Table layout="fixed">` sets `table-layout: fixed`. Default `"auto"`, which
  is today's. The browser then takes widths from the first row alone, so two
  tables with the same widths share one grid whatever their rows hold.
- `<TableHeaderCell width={120}>` or `width="30%"`: a number is px, a string
  any CSS length or percentage. The number is the `width` of D169's column
  entry, `{ id, visible, width?, pinned? }`, so a saved layout goes straight
  in. It is an inline style; a caller's own `style.width` wins.
- **It includes the cell's padding and border**, as the row height does.
- In the auto layout `width` is a request: the browser widens a column whose
  content does not fit. The docs say so.
- In the fixed layout a long word breaks inside its cell rather than running
  over the next one, and the checkbox column is exactly the box and its inset.
- A grouped header's first row holds the groups, so the leaf widths go in a
  `<colgroup>` inside `Table`, which is what HTML has for it. In a selectable
  table its first `<col />` is the checkbox column's and stays empty.
- **Not taken:** `width` on `TableCell` (the browser reads one row), and
  switching to fixed when any `width` is set, which would change a table
  because of a prop on one of its cells.

#### 2. Hooks, and the rule behind them

`data-psi-input`, `data-psi-select`, `data-psi-table-cell`, and
`data-psi-table-header-cell` so a header is told from a row header.

The rule, now written in `llms.txt` and the theming guide: a component's root
carries `data-psi-{component}`; a part inside it carries
`data-psi-{component}-{part}`; state is a plain attribute beside it
(`data-variant`, `data-size`, `data-numeric`). Select on the attribute being
there, never on its value. Class names are private. New parts follow it; a part
without a hook gets one when somebody needs it.

#### 3. A caller's `aria-sort`, and `TableSortMark`

- On a column `Table` does not sort (no `sortable`, or no `sortKey`) the
  caller's `aria-sort` stays. On a column it does sort, `Table`'s wins: it
  draws the arrow, and the two must agree.
- `TableSortMark direction="asc" | "desc"` is the arrow `Table` draws, in its
  colours; without `direction` it is the two-way mark. It is `aria-hidden`:
  the `<th>`'s `aria-sort` says it. A position number for a multi-column sort
  is the caller's, beside the mark.

#### 4. Rows register themselves

- Each row's checkbox cell registers its row with the table's store when it
  mounts and leaves when it goes. So any component that renders a `TableRow`
  with a `rowId` counts, whatever its own props are called, and `TableBody`
  may be wrapped in a component.
- The walk over `TableBody`'s children runs once, for the first render, where
  no row has mounted yet. That keeps a server render's select-all state and
  row names right for rows it can see.
- A position ("Select row 3") is read from the page's own row order, and only
  while some checkbox is named by position.
- The warning about an invisible `TableBody` is gone with its cause. The one
  about a row without a `rowId` now looks at the rendered rows, warns once,
  and leaves out a row with a spanning cell, such as an empty state.
- **Accepted:** a component inside `TableBody` that reorders rows without
  rendering `Table` leaves the position names as they were until the next
  render. Rows named by a row header or `selectLabel` have no position.

#### 5. The header sticks as one piece

- `<thead>` sticks, not each cell, so rows stay in order and a cell spanning
  two rows needs nothing. Measured in Chromium 149 and WebKit 26.5: two rows
  stay at 0 and 40px. Firefox did not start on the machine this was built on;
  it has documented support for sticky table sections since version 59.
- In a selectable table with several header rows, the select-all cell spans
  them all. It sat in the first alone, so later rows were one column short.
  **Changed:** a caller that added an empty cell to make up for it removes it.
- With two header rows and no body rows, the header's bottom edge belongs to the
  spanning cell too. Three or more are not covered.

#### 6. Focus under a sticky header

`stickyHeader`'s docs recommend `TableContainer`, which keeps the header's
height clear by itself. For a header that sticks to the page or to
`AppShell`'s `main`, they give the line to add to that scroller:
`scroll-padding-block-start: var(--psi-table-default-row-height)`. Psi does not
set it: neither scroller belongs to `Table`.

#### 7. Docs and patterns

- The Theming line claims derived states only when a hover token's value is a
  shade of another token (`oklch(from …)`): Button and IconButton today.
- `data-table` binds `sort`, `onSortChange`, `selected` and
  `onSelectionChange` to pattern state. A state entry may now be `null` or an
  empty `Set`, with a declared `type`. It starts unsorted with nothing
  selected, so the rows look as they did.
- Its line about focus is for token-paged lists only. That line was the
  caption's placeholder, so it was printed in the preset's picture; the
  placeholder now says what the line holds. **The preset's story changes by
  that text.**
- Both pager patterns set `controlWidth` 80, and guidance keeps that sentence
  and drops the other. `cursor-pagination` has the same control, so leaving it
  out would keep the contradiction.
- `selected` and `onSelectionChange` say that select-all covers the rendered
  rows and that ids from other pages stay.

#### 8. Live data

One guide, `live-data`: no live region on cells, a way to pause, a summary on
demand, announcements for events only, no colour transitions, and how many
rows. The number is measured, below.

## Measured

Frames per second while numbers change, in a `TableContainer` 700px tall:
24px rows of 8 cells, 4 of them changing numbers, row components in `memo`,
updates collected and published once a frame. Production build of this branch,
Chromium 149 headless at 1200 × 800, Apple M1 Pro with other work running (load
average about 15), display capped at 120. "Slowed" is the browser's own 4× CPU
slowdown. Two runs of 2 to 2.5 seconds each; one run where a cell has one
number.

| Case | Updates a second | 200 rows | 500 rows | 1,000 rows | 2,000 rows | 5,000 rows |
|---|---|---|---|---|---|---|
| Fixed layout | 500 | 120 | 120 | 119 | – | – |
| Auto layout | 500 | – | – | 120 | 87 | 37 |
| Auto layout | 2,000 | – | – | 119 | 78 | 32 |
| Fixed layout, slowed | 500 | 102–105 | 59–62 | 32–39 | – | – |
| Auto layout, slowed | 500 | 96–108 | 42–56 | 34 | – | – |
| Auto layout, slowed | 2,000 | 75–88 | 46–49 | 26–27 | – | – |
| Auto layout, a 600ms colour flash on each changed cell | 500 | 54 | 24–25 | 13–14 | – | – |

So rows cost more than updates. Slowed, four times the updates takes up to a
quarter; going from 200 rows to 1,000 takes about two thirds. The fixed layout
is as fast as the auto one or a little faster, which two runs do not settle. A
colour animation costs more than everything else: 1,000 rows fall from 120 to
14. The docs say 1,000 live rows on a fast laptop, and 200 with the processor
slowed four times, both above 60 frames a second, and to page or filter past
that.

Not measured: Firefox, Safari, a real slow machine, and rows with controls in
them.

## Out of scope

Held by the owner: virtual rows, grid keyboard navigation, pinned columns,
resizing by drag, group rows. A `position` number on `TableSortMark`.

## Verification

- Unit: each prop, hook and store path; the first render's names on a server.
- In a browser (`table.interaction.spec.ts`): column widths in both layouts,
  two sticky header rows, the frame's corners, focus with the documented
  scroll padding.
- `vr`: new stories, the two pager presets, whose select is now 80px, and the
  `data-table` preset, whose caption text changed. Any other changed baseline
  is a defect.
- One more baseline did change: `data-table--sticky`, 104 to 111 pixels, all in
  the letters of one header word. With each cell sticking, the browser smoothed
  that word's edges in colour and every other header in grey; with `<thead>`
  sticking, all are grey. No position, size or colour moved. It follows from
  decision 5 and was accepted.
