# `@handamade/psi-charts`: bar, line and sparkline charts, `Stat` and `ChartTable` on visx 4 (D166)

Date: 2026-12-08. Status: **Approved design**, on branch `d166-psi-charts`.

D166 was free on 2026-12-08. D165 is the highest decision `origin/main` claims
(71fccea). D164 is claimed by an unmerged spec in the `d164-pen-dev-kit`
worktree. No branch, worktree or PR mentions D166. **Check it again when the PR
opens.**

## Why

Milestone 0.45.0 is the charts package. The user split it into two decisions
on 2026-12-07:

- **D165** added the three parts a chart needs that are not charts, `Meter`,
  `PointTooltip` and `TabsBar`, to `@handamade/psi-react`. It merged as #244.
- **D166 (this spec)** is the charts package itself, built on visx 4. It is a
  package of its own so that `psi-react` keeps no runtime dependencies.

The ledger arc (D59) ruled charts out of `psi-react` and promised a token
contract first. D162 delivered it in 0.44.0: six series solved per theme, and
the `--psi-chart-*` role tokens. This package is the first thing that draws
with them.

A consumer app (a finance dashboard) incubated a bar chart, a line chart, a
sparkline, a meter, a stat and a chart table on visx 4 scales, with hand-drawn
axes, a table view and live-region reading. That code is the prior art. It
predates D162 and D165: it declares eight fixed-hex series, draws its own
tooltip, and puts its title beside the Chart/Table switch with a
`display: contents` recipe. It draws one series and a comparison, never
several series, and it has no stacked bars. D166 keeps its data shape, its
formatting and its keyboard model, and replaces the rest.

## The chart roles, measured

Measured on 2026-12-08 over the resolved tokens (`dist/resolved/*.json`) of all
four themes. Each token's hex is composited at its alpha over the canvas. Each
cell is the **worst case** of the page (`bgPrimary`) and a Panel or Card
(`bgSecondary`). WCAG 2 contrast.

| Role | Token today | light | dark | acme | ember | Needs |
| --- | --- | --- | --- | --- | --- | --- |
| `--psi-chart-muted` | `fgTertiary` | **2.84** | 4.49 | **2.88** | 4.74 | 3 (a mark) |
| `--psi-chart-muted`, D166 | `borderControl` | 3.23 | 3.29 | 3.28 | 3.41 | 3 (a mark) |
| `--psi-chart-axis` | `fgSecondary` | 4.87 | 7.64 | 4.99 | 8.39 | 4.5 (text) |
| `--psi-chart-baseline` | `borderNeutral` | 1.32 | 1.41 | 1.32 | 1.42 | none: decorative here |
| `--psi-chart-grid` | `borderFaint` | 1.15 | 1.16 | 1.16 | 1.17 | none: decorative |
| `--psi-chart-up` | `fgSuccess` | 5.37 | 8.75 | 5.47 | 9.40 | 4.5 (`Stat` text) |
| `--psi-chart-down` | `fgDanger` | 6.31 | 7.60 | 6.47 | 8.16 | 4.5 (`Stat` text) |
| Series 1–6, lowest | `dataSeries1`–`6` | 3.00 | 3.02 | 3.00 | 3.03 | 3 (D162's gate) |

Telling muted apart from a series: the smallest ΔE (OKLab × 100) between
`borderControl` and any series, with normal vision and the three simulated
deficiencies, is **2.1** (dark, on the page, series 6, protanopia). A grey
cannot be told from a muted series by colour. So "Other" and a comparison are
always told apart by position, label and dash (part 4), never by hue.

The baseline and the crosshair sit under 3:1. Neither carries meaning on its
own: the zero line also has its `0` tick label, and the active category also
has its tooltip, its readout and its marker.

## Decisions

### D166: a separate charts package on visx 4, typed data that formats itself, series told apart by order, labels and marker shapes as well as colour, and `--psi-chart-muted` re-pointed to 3:1

#### 1. The package

- **Name and place:** `packages/charts`, published as `@handamade/psi-charts`,
  MIT, with a `LICENSE`. It joins the lockstep group in
  `.changeset/config.json` (tokens, react, mcp, charts) and first ships at
  0.45.0.
- **Peer dependencies:** `@handamade/psi-react` and `@handamade/psi-tokens` at
  `>=0.45.0 <1.0.0`, because it uses D165's `PointTooltip` and `TabsBar`;
  `react` and `react-dom` at `^19`. The dev dependencies carry `workspace:*`
  copies, so `pnpm -r build` builds tokens and react first.
- **Runtime dependencies:** `@visx/scale` and `@visx/shape` at `^4.0.0`. They
  are the only visx parts used. Axes, ticks, legends and tooltips are drawn by
  hand.
- **Build:** the same as `psi-react`. Vite library mode, ES only, with React,
  `psi-react` and visx external. CSS Modules compile into
  `@layer psi.components` through `psiComponentsLayer` and land in one
  `dist/styles.css`. `tsc` emits the declarations.
- **Exports map:** `.`, `./styles` and `./styles.css` (with the empty
  `styles.d.ts` types condition), and `./manifest.json`.
- **Generated files:** a charts copy of the manifest script writes
  `dist/manifest.json` (components, props, attributes; no icons, hooks or
  contracts), and a charts copy of the docs script writes `docs/<Name>.md`.
  Where the two copies would duplicate `psi-react`'s docgen helpers, the
  helpers move to a shared module rather than being pasted.

**Public surface.** Five components: `BarChart`, `LineChart`, `Sparkline`,
`Stat` and `ChartTable`. Also `formatCell`, and the types `TypedTable`,
`Column`, `ColumnKind`, `Cell` and `ChartView`. The frame, the plot, the
legend and the hooks stay internal.

#### 2. The data: one typed table for every component

```ts
type ColumnKind = "label" | "time" | "money" | "count" | "percent";

type Column = {
  key: string;
  kind: ColumnKind;
  /** ISO 4217 code. Required for "money". */
  currency?: string;
  /** For "time": day and week cells are YYYY-MM-DD (a week is its first day), a month is YYYY-MM, a year is YYYY. */
  grain?: "day" | "week" | "month" | "year";
  /** For "percent", "money" and "count": always show + or − (a change). */
  signed?: boolean;
};

type Cell = string | number | null;

type TypedTable = {
  columns: Column[];
  rows: Record<string, Cell>[];
  /** Incomplete time buckets: `rows` lists them all, `current` is the one cut off by today. */
  partial?: { rows: number[]; current?: number };
};
```

- **Money** cells are integer minor units, so stacking and summing never pick
  up floating-point error. The exponent comes from Intl for the column's
  currency (`JPY` has none). A money column without `currency` throws, naming
  the column: Psi does not guess a currency.
- **Percent** cells are percentage points: `12.5` reads "12.5%". One decimal.
- **Signed** columns always carry `+` or `−` (U+2212), and zero carries
  neither. Up and down always carry a sign (D162's guidance).
- **Missing** values (`null`) read as "—" in a table and leave a gap in a
  line. A bar is not drawn for them.
- **Locale** is a prop on every component. Left unset, it is the runtime's
  default locale, not a fixed one. Stories and tests pass one.
- **Time** is formatted in UTC from the ISO string, so a bucket never shifts
  across a time-zone boundary. Axis labels are short ("Mar"); the table, the
  tooltip and the readout are long ("Mar 2026").
- **Partial periods:** the row cut off by today reads "(so far)", the others
  "(part)", after the row's label in the tooltip, the readout and the table.
  `partialLabels` overrides both strings.
- `formatCell(value, column, locale)` is exported, so a consumer formats the
  same way around a chart.

#### 3. The components

**Shared by `BarChart` and `LineChart`:**

| Prop | Type | Default | Meaning |
| --- | --- | --- | --- |
| `data` | `TypedTable` | required | The rows to draw |
| `label` | `string` | required | The title, the table's caption and the plot's accessible name |
| `x` | `string` | required | The category column, a `label` or `time` column |
| `series` | `string[]` | required | 1 to 6 value columns, drawn in order as series 1 to 6 |
| `labels` | `Record<string, string>` | | A display name per column key. Otherwise the key in sentence case |
| `other` | `string` | | A column drawn after the series in `--psi-chart-muted`, labelled "Other" unless `labels` names it |
| `compare` | `string` | | A comparison column, such as the previous period, drawn muted and dashed or outlined. Only with one series |
| `view`, `defaultView`, `onViewChange` | `"chart" \| "table"` | `"chart"` | Which view shows; controlled or not |
| `titleAs` | `"span" \| "h2" \| "h3" \| "h4"` | `"span"` | The title's element, for a dashboard that wants headings |
| `width` | `number` | | A fixed width in px. Otherwise the chart fills its container |
| `height` | `number` | `240` | The drawing's height in px, the axis labels included (the title, legend and switch sit outside it). A horizontal bar chart sizes from its rows unless given one |
| `locale` | `string` | runtime default | For every number and date |
| `chartTabLabel`, `tableTabLabel`, `emptyLabel`, `keysLabel`, `partialLabels` | `string`, `{ current, other }` | English | The words, following `psi-react`'s `xxxLabel` props. `keysLabel` ends the plot's name ("Use the arrow keys to read values.") |
| `className` | `string` | | On the `<figure>` |

- **More than six series:** a development warning names the extra columns and
  points to `other`. The extra series are drawn in `--psi-chart-muted`, never
  in a reused colour, and the table still shows every column. Nothing is
  summed for the consumer: what "Other" means is the consumer's decision.
- **`compare` with more than one series** warns in development and is
  ignored in the plot. The table keeps it.

**`BarChart`** adds `layout: "grouped" | "stacked"` (default `"grouped"`) and
`orientation: "vertical" | "horizontal"` (default `"vertical"`).

- **Grouped:** a category's bars sit side by side in series order, 2px apart,
  each at most 24px thick.
- **Stacked:** a category's segments stack in series order from zero, `other`
  last. Positive values stack up (or right), negative values stack down (or
  left), each from zero. Neighbouring segments leave a real 2px gap: the
  segment is drawn 2px shorter, so the canvas shows through, and every segment
  keeps D162's 3:1 against the canvas. Only the outermost segment on each side
  gets the 4px rounded data end; the rest are square.
- **Stacked readout and tooltip** end with the category's total, after
  `totalLabel` (default "total").
- **`compare` in a stacked chart** warns in development and is left out of
  the plot, as with several series.

**`LineChart`:**

- Each series is a 2px line, round joins.
- **Markers:** each series has a shape, in series order: circle, square,
  triangle, diamond, cross, ring. `other` and `compare` use a hollow circle.
  The marker shows at the active category, at the last point, and in the
  legend key.
- **Direct labels:** each line is labelled at its right end, in text-12-16,
  in `--psi-chart-axis`. Labels that would overlap are pushed apart to at
  least 16px. If they still do not fit in the plot's height, the chart drops
  the direct labels and shows the legend instead.
- **Compare:** dashed (4 on, 4 off), muted.

**`Sparkline`:** `data`, `label`, `x`, `y`, `width` (default 120), `height`
(default 32), `locale`, `partialLabels`.

- One series. The line is `--psi-chart-muted`, the last point a series-1 dot
  with a `--psi-chart-surface` ring.
- `role="img"`, named "{label}, from {first value} in {first x} to {last
  value} in {last x}", plus the partial suffix. With no values: "{label}, no
  data".
- **No table view.** It is sized to sit inline, and its name already carries
  its endpoints. This is the one exception to "every chart can switch to a
  table".

**`Stat`:** `data`, `label`, `field`, `compare`, `goodDirection`
(`"up" | "down"`, default `"up"`), `compareLabel` (default "vs previous
period"), `locale`, `className`.

- It shows row 0's `field`, formatted from its column, in text-24-32 medium,
  with the label above in text-12-16 `fgSecondary`.
- With `compare`: a change line in text-12-16 medium. It is an arrow (▲, ▼ or
  =, `aria-hidden`), the signed difference formatted from the column, the
  signed percent change in brackets (left out when the comparison is 0), and
  `compareLabel`.
- **Tone:** `--psi-chart-up` when the change goes the good way, `--psi-chart-down`
  when it goes the bad way, `fgSecondary` when there is no change. Rising
  spending is bad, so a spending stat passes `goodDirection="down"`. The sign
  and the arrow carry the direction without colour.

**`ChartTable`:** `data`, `label` (the caption), `keys` (the columns to show,
the first naming its row; default all), `labels`, `locale`, `partialLabels`,
`className`.

- Built from `psi-react`'s `Table` at size 32. Numeric kinds align right in
  tabular figures. The first column is a row header and carries the partial
  suffix.

#### 4. Drawing and interaction

**The frame.**

```
<figure aria-labelledby={titleId}>
  <Tabs>
    <TabsBar>  title · legend · SegmentedControl (Chart | Table, size 24)
    <TabPanel value="chart">  the plot
    <TabPanel value="table">  ChartTable
```

- The legend shows when the plot has more than one kind of mark: several
  series, or a comparison, or `other`. Its keys are shaped like their marks: a
  square for a bar, a short line with its marker for a line, dashed for a
  comparison. In a stacked chart it lists the series top to bottom, the order
  the stack shows them.
- With no rows, the frame shows the title and `emptyLabel` ("No data"), with
  no tabs.
- The incubated `display: contents` recipe and its own tooltip are dropped.

**The plot.**

- **One tab stop.** `role="group"`, named "{label}. Use the arrow keys to read
  values."
- **Keys:** the arrow keys move between categories (both axes, so a
  horizontal bar chart reads with Up and Down), Home and End go to the ends,
  and Escape clears the active category. Escape is taken (its default
  prevented) only when it clears one, so inside a Dialog the first Escape
  closes the tooltip and the next closes the Dialog. Alt, Ctrl or Cmd with
  any of these keys is left to the browser.
- **Pointer:** entering a category's hit area makes it active and opens the
  tooltip. A mouse or pen leaving the plot clears the category it chose. A
  touch keeps it, since `pointerleave` follows every lift of the finger: the
  next tap moves it and a tap outside the plot (blur) clears it. A category
  chosen by key stays when the pointer leaves.
- **Tooltip:** D165's `PointTooltip`, anchored above the category's highest
  point. Values first, each with its key, then its name. `onDismiss` clears
  the active category.
- **Readout:** a keyboard move sets `PointTooltip`'s `announce` to the
  category and every value, for example "Mar 2026: Rent €900, Food €340,
  Other €60, total €1,300". A pointer move does not announce, as D165 says:
  it would flood the reader.

**Marks.**

- **Partial period:** a hollow bar, a `--psi-chart-surface` fill with a 2px
  stroke in its series colour. On a line, the segment into the partial point
  is dashed and its dot hollow. The incubated 55% opacity is dropped: it would
  pull a series under 3:1.
- **Active category:** a crosshair in `--psi-chart-baseline`, behind the
  marks. The incubated `brightness()` filter is dropped: it changes the
  colours D162 solved.
- **Axes:** tick labels in text-12-16, `--psi-chart-axis`, tabular figures.
  Gridlines are `--psi-chart-grid`, and the zero line is `--psi-chart-baseline`.
  The value axis takes about four ticks from a nice scale. Money ticks land on
  whole major units and switch to compact notation ("€12k" in en-GB) once the axis
  reaches 10,000. Category labels are thinned so they stay at least 48px apart.
- **Colours:** series `n` is `--psi-chart-series-n`. Nothing else in the
  package names a colour: every value is a `--psi-chart-*` token or a scale
  token, and the stylelint plugin holds the CSS to that.

**Forced colours.** Marks, lines and markers paint `CanvasText`, and the
segment gaps show `Canvas`. Order, markers, dashes and labels then carry each
series alone, which part 3 already requires.

**Motion.** None. Nothing animates.

**Width.** A `ResizeObserver` gives the plot its container's width. Until it
has one, nothing is drawn, so server rendering shows the frame without a plot.
Stories and VR pass `width`.

**The forgotten stylesheet.** `chart.module.css` sets a sentinel custom
property on the frame. In development, the first chart to mount without it
warns once, naming `@handamade/psi-charts/styles`. This is the failure D68 and
the "five stylesheets" rule were about: it shows up instead of passing
silently.

#### 5. `--psi-chart-muted` points at `--psi-border-control`, and the plot gets a focus ring

- `packages/tokens/src/components/chart.ts`: `muted` becomes
  `var(--psi-border-control)`.
- The family gains `focus-ring: var(--psi-border-focus)`, as `table` and
  `tabs` have: the stylelint focus rule binds a plot's `:focus-visible`
  outline to its family's ring.
- The AA gate already holds `borderControl` to 3:1 on `bgPrimary` and
  `bgSecondary` for every theme, consumer and generated ones included
  (`contrast-matrix.ts`). So muted marks inherit the guarantee. A token test
  pins the alias and the 3:1.
- `guidance.ts`, the tokens `llms.txt` and the Color page's Charts section say
  muted marks clear 3:1 and are told apart by position and label, not hue.
- **Changed in 0.45.0** (D150): the value changes, the name does not. The
  note goes on the Color page's Charts section and in `chart.ts`'s comment.

#### 6. Six stylesheets for a page with charts

A page that draws charts imports `@handamade/psi-charts/styles` after the
five. The rule is written everywhere the five are listed: `CLAUDE.md`, the
`llms.txt` files, the READMEs, the MCP's `init` and `getting started`, and
`verify-published`.

#### 7. Docs, MCP and counts

- **Pages:** chart pages use the component page machinery at
  `/docs/components/<slug>`, one page per component. `componentPages` gains a
  `package` field, so the import line reads `@handamade/psi-charts`, and the
  nav shows those pages under a "Charts" heading (the group follows the
  package, so there is no second field to keep in step). Each page has an
  example and a specimen.
- **MCP:** the index reads the charts manifest and docs. Each component entry
  carries its `package`. `get component:LineChart` serves the page, and
  `check` validates imports from both packages.
- **Counts stay per package:** "65 React 19 components" does not change. The
  charts README and `llms.txt` say "5 chart components", and
  `check-docs-drift` checks it.

## What changes

| Area | Change |
| --- | --- |
| `packages/charts/` | New: the package, its components, CSS Module, stories, tests, scripts, README, `llms.txt`, LICENSE |
| `packages/tokens/src/components/chart.ts`, `guidance.ts`, `llms.txt`, tests | Muted re-pointed; charts guidance names the package and the rules above |
| `packages/react/scripts/` | Docgen helpers shared with charts, if both scripts need them |
| `packages/docs` | `package` and `group` on pages; reads the charts manifest and docs; the import line per package; examples and specimens |
| `packages/mcp` | Index, `get`, `check`, `init` and getting-started cover charts |
| `apps/site` | Charts nav group, the charts stylesheet, story titles, the site tests' pairings |
| `apps/storybook` | Story glob and the components-layer plugin for `packages/charts`; VR baselines from CI's render for the chart stories |
| `tools/check-docs-drift.mjs`, `tools/verify-published.mjs`, `tools/assemble-site.mjs` | The charts count; the published-package check; the charts `llms.txt` on the site |
| `.changeset/config.json`, root `package.json`, `.stylelintrc.json` | Lockstep group; `lint:css` and the `url()` ban cover the charts CSS |
| `llms.txt`, `README.md`, `CLAUDE.md` | The package, six stylesheets, decision range D1–D163, D165–D166 |
| `.changeset/d166-psi-charts.md` | Minor, for charts and tokens |

## Testing

- **Formatting:** each kind and grain; minor units in EUR and JPY; a missing
  currency throws; signed and unsigned percent, and zero; compact ticks from
  10,000; UTC dates near midnight.
- **Stacking:** positive and negative stacks from zero; the 2px gap; the
  rounded end only on the outermost segment; the total in the readout.
- **Keyboard and readout:** arrows, Home, End and Escape; `announce` changes
  on a key, not on a pointer move; the readout text for grouped, stacked and
  line charts, with a partial row.
- **Lines:** a marker per series in order; direct labels pushed apart, and
  falling back to the legend when they cannot fit.
- **Warnings:** a seventh series; `compare` with several series; a chart
  mounted without the stylesheet, once.
- **Views:** the table view and its caption, row headers and partial
  suffixes; the empty state.
- **`Stat`:** tone and arrow for each `goodDirection`, no change, and a
  comparison of 0.
- **`Sparkline`:** the accessible name, with and without data.
- **axe:** every chart in both views, and `Stat`.
- **Tokens:** `--psi-chart-muted` aliases `--psi-border-control` and clears
  3:1 on both canvases in all four themes.
- **VR:** new baselines from CI's render, for the chart stories only. The
  muted change re-renders no existing story, since none draws with it.
- **Docs and site:** `check-docs-drift`, `test:site` and the docs tests cover
  the chart pages.

**By hand, before the release.** VoiceOver and NVDA: the plot is read as its
name; each arrow press is spoken once; the table view reads with its caption
and row headers. Record both in the PR.

## Not in scope

- A Sankey or flow chart: a later request.
- Area, pie and scatter charts; zoom and brush; a continuous time scale with
  uneven spacing.
- Summing series into "Other" for the consumer.
- A table view for `Sparkline`.
- The Figma library: it gains the chart components after the release (D144).

## Follow-ups

- **Figma:** the chart components, and the muted change, after 0.45.0 (D144).
- **Consumers** that incubated charts move to the package and to six series
  once 0.45.0 is published. That is each consumer's change.
- **The flow chart** (Sankey) builds on this package's frame, plot and table.
- **The colour lab** (D163) can draw its chart workbench with the package.
