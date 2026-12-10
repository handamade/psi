# Table: rows that render only when they change, and rows as tall as their size (D172)

Date: 2026-12-10. Status: **Implemented** on branch `d172-table-rerender`.

Two defects of `Table`, both found by measuring a 1,000-row table outside this
repository: React commits on Psi's `Table` were 1.8–2.6× slower than on the
same React structure over a bare `<table>`, mostly because every row
re-rendered with the table, and a size-32 row measured 35px.

D172 was checked free on `main`, every remote branch and both open PRs (D170,
D171) at spec time.

## What was there

### 1. Every row rendered whenever `Table` rendered

- `Table` passed `TableContext.Provider` a new object literal on every render.
  Every `TableRow` and `TableHeaderCell` reads that context, so each one
  rendered again whenever `Table` did, even inside a consumer's `memo` row:
  `memo` stops props from reaching a row, not context.
- `collectRowIds` sat in `useMemo(..., [children])`, but `children` is a new
  array on every render, so it ran every time and `TableRowIdsContext` got a
  new array. Every selection checkbox cell read it and rendered again.
- `selected` was in the same context, so selecting one row rendered all of
  them.

### 2. A size-32 row was 35px

The cells set `height: var(--psi-table-32-row-height)` on a content-box
`<td>`/`<th>` and never set `padding-block`. The browser's own 1px padding
above and below and the cell's 1px bottom border came on top of the height.
Measured in Chromium through Playwright on the `Size32`/`40`/`48` stories, by
putting the old box back in the page after this change:

| size | header and body rows | last row (no bottom border) |
| --: | --: | --: |
| 32 | 35 | 34 |
| 40 | 43 | 42 |
| 48 | 51 | 50 |

D128 measured a 43px header against the 40px token and took the difference
for the header's own; it was this.

## Decisions

### D172: the table's settings in two memoised contexts, selection and row ids in a store each row subscribes to for itself, and border-box cells

#### 1. Contexts

- **`TableContext`**, for the header side (`TableHead`, `TableHeaderCell`,
  the select-all cell): `size`, `stickyHeader`, `sortable`, `sort`,
  `selectable`, `selectAllLabel`, memoised on those values.
- **`TableRowsContext`**, for rows and their checkbox cells: `selectable` and
  `selectRowLabel`, memoised. Kept apart so a sort, which changes the header,
  does not reach a thousand rows.
- **No callback is in either.** Consumers write `onSortChange` and
  `onSelectionChange` as inline arrows, new on every render; a memo keyed on
  them would change every time. They live in the store and are read when an
  event fires.
- All three contexts are internal; nothing in `index.ts` changes.

#### 2. A store for selection and row ids

A context value is all or nothing: a new `selected` set wakes every reader,
though one row changed. So `Table` holds one small store for its life
(`createTableStore`, in `TableContext.ts`) with the selected set, the row ids,
a position map built lazily from them, and the latest callbacks. Readers
subscribe with `useSyncExternalStore` to the one value they need:

| reader | snapshot | renders when |
| --- | --- | --- |
| `TableRow` | `selected.has(rowId)` | its own selection flips |
| row checkbox cell | its 1-based position, or 0 when `selectLabel` or a row header names it | its position changes, and only when the position names it |
| select-all cell | `"all" \| "some" \| "none"` | that changes |

- **Written during render, flushed after commit.** `Table` writes the latest
  props into the store as it renders, so rows rendering in the same pass read
  them (and a first or server render shows the selection), and notifies
  listeners in a layout effect, which reaches rows that did not render. The
  flush notifies only when the selected set or the row ids changed since the
  last one. A render React discards leaves the store holding values not yet
  committed until `Table` renders again; a row that renders in between would
  show them. Accepted: the next commit writes the store again before any row
  reads it.
- **Row ids are kept when equal.** The walk over `TableBody`'s children still
  runs on every render of a selectable table (the children are new each
  time), but the store keeps the previous array when the new one is
  element-for-element equal, so nothing is notified. A table that is not
  `selectable` no longer walks its children at all.
- **The walk reads `rowId` off any element**, as before, so a row component
  of the consumer's own is seen only if it takes `rowId` as a prop. The
  `selectable` prop's JSDoc and the dev warning for a row without `rowId` now
  say so; without it a `memo` row is skipped by select-all and by the
  position name.

#### 3. Border-box cells

`.cell` and `.headerCell` take `box-sizing: border-box` and `padding-block: 0`,
so the ramp's height is the row's height, border included. The inline padding
stays the ramp's. The `padding-block` near the top of `table.module.css` is
the caption's, not the header cell's, and stays.

## Measured

### Render counts, 1,000 rows

`TableRenders.test.tsx`, in jsdom: 1,000 rows, each a consumer's `memo`
component with a `Profiler` around its `TableRow`. A row counts when anything
inside it rendered after mounting, so a `TableRow` woken by context counts
though the `memo` body did not run. The consumer's callbacks are inline
arrows. Before is `main` at 0.45.0 with the same test.

| scenario | table | before | after |
| --- | --- | --: | --: |
| the consumer re-renders; nothing about the rows changed | plain | 1,000 | 0 |
| | selectable | 1,000 | 0 |
| one row's data changes | plain | 1,000 | 1 |
| | selectable | 1,000 | 1 |
| sort changes and the rows reverse | plain | 1,000 | 0 |
| | selectable | 1,000 | 0 |
| one row selected | selectable | 1,000 | 1 |
| every row selected | selectable | 1,000 | 1,000 |
| a row added at the top, rows named by a row header | selectable | 1,001 | 1 (the new row, registering its header) |
| a row added at the top, rows named by position | selectable | 1,000 | 1,000 (every name changed) |

### Row heights

`table.interaction.spec.ts` (`pnpm test:e2e`): every row of the `Size32`,
`Size40` and `Size48` stories, header and last row included, is exactly 32,
40 and 48px in Chromium. With the old cell box put back in the page the same
stories measure as in the table above.

## Consequences

- **`vr` fails every story that draws a `Table`** (0-pixel budget, D89):
  every row is 3px shorter. CI's renders from the `vr-baselines` artifact are
  committed as the new baselines before merge.
- A consumer whose layout counted on 35/43/51px rows sees the table 3px
  shorter per row. The documented heights did not change, so this is a patch.
- Rows written inline (`rows.map(r => <TableRow …>)`) still render with the
  table: their elements are new each time. The saving is for rows of a
  component of the consumer's own wrapped in `memo`.

## Out of scope, follow-ups

- **Virtualisation.** At 1,000 rows the browser's layout of every row in the
  DOM costs more than React; drawing only the rows in view held 60 fps in the
  same measurements. A bigger decision than this fix.
- **Commit times after this change** were not re-measured in a browser; the
  numbers above are render counts.
- **Row ids that need no `rowId` prop on a wrapper component**, by rows
  registering themselves with the table, would remove the rule in 2.
