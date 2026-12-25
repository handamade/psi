# Tables, tags and cards (D212)

Date: 2026-12-25. Status: **Implemented** on branch `claude/d212-tables-tags-8bb664`.

A table cell for a value that is no longer current, tags that keep their own width, a caption whose parts can be told
apart, two small faults, and a measurement: what a live table still costs after D172. The owner approved the scope; the
defaults below are this spec's. D212 was free on `main` and every remote branch at spec time.

## What was there

Read or measured on `bd2aba2b`, in headless Chromium 149.

| Fault | Measured |
| --- | --- |
| A struck value in a table | `Tag`, `StatusTag`, `Text` and `DescriptionItem` take `struck`, no part of `Table` does. The class `psi-struck` on a cell draws the line; a screen reader hears nothing. |
| `Tag` "Beta" in a 400px box | 42.3px wide in a block and in a flex row, **400px** in a flex column and in a grid. `StatusTag` (58.3) and `Count` (22.7 and 19.7) do the same. |
| `TableCaption`'s `detail` | No space before it in the markup, so the caption's text is "DevicesRows 1-2", and no attribute marks it. The doc comment says the name line alone is the table's accessible name; `count` and `detail` are in it too. |
| A page of a pager loads, forced colours | Every button but the pressed one and the current page turns to `GrayText` until the page is there. `CursorPagination` does it too. |
| `CardAction` with a router's link as its child | `ref` is dropped. |

## Decisions

### D212: a cell can be struck, a tag is as wide as its label, and a table's first render lays its cells out once

#### 1. `struck` and `struckLabel` on `TableCell`

- **As on `DescriptionItem`.** The cell takes `.psi-struck` and starts with the hidden word, "No longer current:" or the
  provider's `words.struck`. `struckLabel` replaces it, `null` drops it. `data-struck` is the hook for tests.
- **A `Tag`, a `StatusTag` or a `Count` in the cell is struck with it,** by the rules they have had since D173. Do not set
  `struck` on the tag as well: the word would be read twice. A button in the cell is not struck.
- **`numeric`, `tone`, `bar`, `wrap`, `flash` and `rowHeader` work as before.** The line takes the text's colour, so a
  struck `tone="down"` has a red line.
- **The cell is `position: relative` while struck.** The hidden word is absolutely positioned, and without that it
  stretches the page below a table in a scrolling element of the app's own: 843px for 720 in the `Sticky` story. A
  `TableContainer` holds it by itself (D200).
- **No `struck` on `TableRow`.** The cell that names the row usually stays current. `className="psi-struck"` on the row
  strikes all of it.

#### 2. `Tag`, `StatusTag` and `Count` keep their own width

- **`inline-size: fit-content`,** as `SegmentedControl` has it. An app that set a width of its own keeps it: component
  rules are in a layer below the app's.
- **A long label is as before in a block and a row:** one line, and the tag is as wide as the label. None of the three
  wraps or shortens. In a column narrower than the label the text used to run out of the tag; now the tag goes with it.
- **To stretch one on purpose,** set `inline-size: 100%`. `align-self: stretch` no longer does it. `Tag` and `Count` are now
  `border-box`, as `StatusTag` was, or that width would be 16 and 12px too much.
- `Button` and `Chip` still stretch: a button as wide as its column is wanted, and `Stack`'s page says so.

#### 3. `TableCaption`

- A space before `detail`, as before `count`, and `data-psi-table-caption-detail` on its element.
- The doc comments say that the accessible name of the table, and of the `TableContainer` around it, is the whole
  caption: the name, the count and the detail. In a browser the name does not change.

#### 4. Two faults

- **Pagers in forced colours.** While a page loads the waiting buttons keep `ButtonText`. The rule is in `Pagination` and
  `CursorPagination`, beside the one that stops their fade (D200). `Button` does not change: grey is right for any other
  `aria-disabled` button. An arrow at an end is still grey.
- **`CardAction` passes its `ref` to the router's link,** as `MenuItem` does (D208). A `ref` on the link itself is kept, and
  both get the element. It is passed only when given, because an app's own link may not take one.

#### 5. What a live table costs

See *Measured*. Three changes to how a table renders, none to what it does:

- **The header's height does not reach the cells.** `TableContainer` keeps a sticky header's measured height in a private
  custom property on its own element. Custom properties inherit, so writing it once after the first render made the browser
  style and lay out every cell a second time. It is registered with `inherits: false`. Its neighbour, the visible width that a
  sticky caption and an open row read, has to inherit, so a table with one of those is still styled twice. A browser without `@property`
  works as before.
- **A cell of plain text is one React node less.** The text sat in a list beside the flash's slot, which costs a node for the
  text and a list to compare. A string or a number alone is now the cell's only child.
- **A cell runs an effect or fills a ref only when it needs one.** The effect that reports a row header is a part of its own,
  as the flash is, and the cell's own ref is filled only with `flash` or a `ref` of the app's.

## Measured: a live table

A page of 1,000 rows of 8 cells, 4 of them changing, size 24, in a `TableContainer` 700px tall, in headless Chromium 149 on
an Apple M1 Pro. `bare` is the same `memo` rows on plain elements with Psi's classes and attributes, so the difference is
React's work alone. Each number is the median of 5 to 7 page loads of 15 to 60 updates each. The variants took turns, because other programs ran on the machine.
"Commit" is a synchronous React update, "layout" is what the browser does after it.

The work was limited to one page, seven cases and three changes.

### The cases D172 was for

Before this decision, with React's profiling build:

| 1,000 rows | `Table` commit | `bare` commit | Layout after |
| --- | --: | --: | --: |
| 8 rows change, the parent renders | 1.0 ms | 0.7 ms | 3.3 ms |
| 8 rows change, each row listens for itself | 0.8 ms | 0.6 ms | 3.2 ms |
| The parent renders, nothing changes | 0.5 ms | 0.4 ms | 0 |
| The same, selectable, with inline callbacks | 0.6 ms | | 0 |
| Selectable, 8 rows change | 1.2 ms | | 4.2 ms |
| Selectable, one row is selected | 1.4 ms | | 4.2 ms |

So D172 holds in a browser: a selectable table with inline callbacks, whose parent renders on every tick, costs a tenth of a
millisecond more than a plain one. When few rows change, the browser's layout is the larger part.

### Where the rest goes

When every row renders, `Table` cost 15.8 ms against 3.5 ms for `bare` (production build). That is about 1.5 µs for each cell:

| Part | Share of the 12.3 ms |
| --- | --: |
| The cell's effect, ref and class list | 3.3 ms |
| The text in a list beside the flash's slot | 1.3 ms |
| A row's subscription and its id | 0.8 ms |
| The cells being components at all | the rest, about 7 ms |

The third stays: a row needs both as soon as the table is selectable, and leaving them out until then would remount the rows.

### After

Production build, 7 page loads each, `main` and this branch in turns:

| 1,000 rows of 8 cells | `main` | This branch | `bare` |
| --- | --: | --: | --: |
| First show: commit, then layout | 127.1 + 50.3 ms | 122.2 + 0.2 ms | 15.5 + 89.9 ms |
| First show, in all | 177 ms | **122 ms** | 105 ms |
| First show, selectable, in all | 280 ms | **195 ms** | |
| Every row renders: commit | 14.6 ms | **10.5 ms** | 3.2 ms |
| 8 rows change, each row listens for itself: commit | 0.5 ms | 0.5 ms | 0.4 ms |
| Selectable, 8 rows change: commit | 0.9 ms | 1.0 ms | |

The commit of a first show holds one layout of its own, because the header's height is read in it. The gain is for a table that
first shows, and for rows written without `memo`. **With `memo` rows and few changes per frame nothing is gained:** the last two
lines are the same within the noise.

Not measured: Firefox and Safari, a slower processor, cells that hold controls.

## Consequences

- **The change an app is most likely to see:** a tag, a status tag or a count in a column or a grid is as wide as its label. It has
  a "Changed in 0.49.0" note on the three pages. The changeset lists the smaller ones.
- `vr`: two new stories. Every other story draws the same pixels as on `main` (516 compared in `light`, on macOS). Baselines come
  from CI's render.

## Out of scope, follow-ups

- Pinned columns, grid keys, virtual rows, column resizing and group rows.
- An attention `Count` in a flex row whose items stretch is as tall as the row (32px beside a 32px control), because it has
  no height of its own. `align="center"` avoids it.
