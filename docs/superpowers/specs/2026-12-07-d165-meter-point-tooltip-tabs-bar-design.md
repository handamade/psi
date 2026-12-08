# `Meter`, `PointTooltip` and `TabsBar`: the `psi-react` half of the charts milestone (D165)

Date: 2026-12-07. Status: **Approved design**, on branch `d165-meter-point-tooltip`.

D165 was free on 2026-12-07. D163 is the highest decision `origin/main` claims.
D164 is claimed by an unmerged spec in the `d164-pen-dev-kit` worktree. No
branch, worktree or PR mentions D165. **Check it again when the PR opens.**

## Why

Milestone 0.45.0 is the charts package. The user split it into two
decisions on 2026-12-07:

- **D165 (this spec)** adds the three pieces a chart needs that are not charts.
  They have no dependency, so they belong in `@handamade/psi-react`.
- **D166** is `@handamade/psi-charts` on visx 4. It builds on D165's tooltip
  and bar.

A consumer app incubated all three, where they were reviewed and tested:

| Need | What the consumer did |
| --- | --- |
| A value against a limit, such as €340 of a €500 budget, and a savings goal | `Meter`, reading from a chart table, with the levels ok, near (from 90%) and over |
| A tooltip at a data mark or crosshair inside an SVG | Its own `ChartTooltip`: an `aria-hidden` bubble at x,y, with a polite live region on the focusable plot |
| A chart's title and legend in the same row as its Chart/Table switch | `display: contents` on the `Tabs` root and a grid on its parent, because `check` rejects anything else in `Tabs` |

## What's there today

- **`Tooltip`** wraps one trigger. It clones focus and blur handlers onto the
  trigger and puts hover on a wrapper `span`. It renders `role="tooltip"`
  wired by `aria-describedby`. It has four placements around the trigger and
  draws from `--psi-tooltip-*`: the inverted background and text, the radius
  and the overlay shadow (D161). Nothing in it can sit at a point.
- **`Tabs`** declares its body in `Tabs/slots.json`. The body accepts
  `TabList`, `SegmentedControl` and `TabPanel`, and nothing else, so `check`
  rejects a wrapper around the tab list.
- **There is no meter or progress component.** Progress through a task
  is a separate request and stays one.
- **Local live regions have a precedent.** `Combobox` and `Select` each keep a
  `psi-sr-only` region with `aria-live="polite"` and `aria-atomic="true"` for
  their own control. `ToastRegion` is the page's announcer for events, and
  `Announcement` must not become a second one. `PointTooltip` follows
  `Combobox`: a region for the one widget it serves.

### Meter colours, measured

Measured on 2026-12-07 over the resolved tokens (`dist/resolved/*.json`) of all
four themes (light, dark, acme and ember), on both canvases (`bgPrimary` and
`bgSecondary`). Translucent tokens are composited over the canvas. The table
gives the **worst case** across all eight combinations. The build will gate
the same pairs in `meter-tokens.test.ts`.

| Fill | Against the canvas | Against a `fillNeutral4` track | Against a `borderControl` outline |
| --- | --- | --- | --- |
| `fgSecondary` | 4.87 | 4.21 | 1.51 |
| `fgAccent` | 5.91 | 5.33 | 1.83 |
| `fgSuccess` | 5.37 | 4.85 | 1.66 |
| `fgWarning` | 5.77 | 5.21 | 1.79 |
| `fgDanger` | 6.31 | 5.70 | 1.95 |
| `fillWarning` | **1.80** | **1.63** | 1.54 |
| `fillDanger` | 3.32 | **2.85** | 1.00 |
| `fillSuccess` | 3.50 | 3.01 | 1.05 |

The tracks themselves, against the canvas: a `fillNeutral4` track measures
**1.10**, so its end cannot be seen. A `borderControl` outline measures
**3.23**.

So the fills bind the `fg*` status tokens, never the `fill*` ones. The track is
`fillNeutral4` with a 1px `borderControl` outline drawn inside it. The outline
shows the track's extent at 3:1 or better. The fill meets the track's inside,
not the outline, at 4.21:1 or better. The fill touching the outline at its ends
is the low figure in the last column, and that edge carries no meaning.

The table composites each fill over the canvas and then compares it with the
track, the cautious case. `meter-tokens.test.ts` measures as the meter is
painted: the fill over the track. That gives `fgSecondary` 4.64 against the
track, and the outline over the track 3.47 against the canvas. Both clear 3:1
in every theme.

## Decisions

### 1. `Meter`: a value against a limit or a goal

```tsx
<Meter label="Groceries" value={340} max={500} valueText="€340 of €500" />
<Meter kind="goal" label="Holiday fund" value={1200} max={2000} valueText="€1,200 of €2,000" />
```

**Props.**

| Prop | Type | Default | Meaning |
| --- | --- | --- | --- |
| `label` | `ReactNode` | required | Shown above the bar, at the start. Names the meter |
| `value` | `number` | required | The amount |
| `max` | `number` | required | The limit or the goal. Must be finite and above 0 |
| `kind` | `"limit" \| "goal"` | `"limit"` | Whether reaching `max` is bad (a budget) or good (a goal) |
| `warnAt` | `number` | `0.9` | `limit` only. The share of `max` where the warning starts, above 0 and at most 1 |
| `valueText` | `string` | `` `${value} of ${max}` `` | Shown at the end of the label row, and the `aria-valuetext`. Psi does not format money: the consumer passes the words |
| `className` | `string` | | On the root |
| `ref` | `Ref<HTMLDivElement>` | | On the root |

**Levels.** The root carries `data-level`, and the fill takes its colour from
it. Boundaries are inclusive as written: 450 of 500 is `near`, 500 of 500 is
`near` for a limit and `reached` for a goal.

| `kind` | `data-level` | When | Fill | Bar |
| --- | --- | --- | --- | --- |
| `limit` | `ok` | `value / max < warnAt` | `fgSecondary` | `value / max` of the track |
| `limit` | `near` | `warnAt ≤ value / max ≤ 1` | `fgWarning` | `value / max` of the track |
| `limit` | `over` | `value / max > 1` | `fgDanger` | full |
| `goal` | `filling` | `value / max < 1` | `fgAccent` | `value / max` of the track |
| `goal` | `reached` | `value / max ≥ 1` | `fgSuccess` | full |

A limit's `ok` fill is neutral, so a list of budgets spends no accent and the
two warning levels stand out. A goal is something to reach, so it fills in the
accent.

A `value` below 0 draws an empty bar and keeps its level from the ratio. It is
`ok` or `filling`.

**Not by colour alone (WCAG 1.4.1).** The visible `valueText` carries the
amount and the limit, so "€540 of €500" reads as over without the red. The docs
tell a consumer whose `valueText` omits the limit to add the words ("€40 over").

**Accessibility.**
- The root is `role="meter"`, named by `aria-labelledby` pointing at the label.
  A meter's children are presentational, so the label and `valueText` are read
  once, as the meter's name and value, not again as text before it.
- The track is always `aria-hidden`.
- `aria-valuemin` is 0 and `aria-valuemax` is `max`.
- `aria-valuenow` is `value` clamped to the range, as ARIA requires.
- `aria-valuetext` is `valueText`, so an over-limit value still reads true.
- The label row renders as text, not as a `<label>`, because a meter is not a
  form field.

**Invalid input.** A `max` that is not finite or not above 0 has no scale to
read, and a `value` that is not finite has no reading; both are treated the
same way. Development builds warn. The root renders with no role, the track stays
`aria-hidden` with an empty bar, and the label and `valueText` read as text. A `warnAt` outside
(0, 1] warns in development builds and falls back to 0.9.

**Look.**
- The label is `text-14-20` medium in `fgPrimary`.
- `valueText` is `text-12-16` in `fgSecondary`, with tabular numbers.
- The track is 8px tall and fully rounded. Its `fillNeutral4` background has an
  inset 1px `borderControl` outline.
- The fill's width is `min(value / max, 1)` of the track. It is set through a
  custom property, not a `width` style.
- The meter has no size prop: one height serves every use so far.

**Forced colours.** The outline and the fill paint `CanvasText`. The level
then rests on `valueText` alone, which is why 1.4.1 already requires it to say
the amount.

**Out of scope for `Meter`:** progress through a task (a separate request), segments or ticks,
`min` other than 0, and a "low is bad" region. The native element's `low`,
`high` and `optimum` were considered and rejected as harder to read than two
kinds.

### 2. `PointTooltip`: a tooltip at a point

```tsx
<div className="plot" style={{ position: "relative" }}>
  <svg>…</svg>
  <PointTooltip open={active !== null} x={px} y={py} announce={readout} onDismiss={clear}>
    <strong>12 Mar</strong>
    <span>Spending €84</span>
  </PointTooltip>
</div>
```

`PointTooltip` is a separate export. It is not a mode of `Tooltip`: the two
have different owners of focus, and one prop union would hide that. `Tooltip`
does not change.

**Props.**

| Prop | Type | Default | Meaning |
| --- | --- | --- | --- |
| `open` | `boolean` | required | Shows the bubble. Controlled: it never opens or closes itself |
| `x`, `y` | `number` | required | The point, in px from the top-left of the nearest positioned ancestor |
| `placement` | `"top" \| "bottom"` | `"top"` | The bubble sits above or below the point |
| `children` | `ReactNode` | required | The bubble's content |
| `announce` | `string` | | Spoken through the tooltip's own polite live region whenever it changes |
| `onDismiss` | `() => void` | | Called when Escape is pressed while `open` (WCAG 1.4.13) |
| `className` | `string` | | On the bubble |

**The bubble.**
- It is `aria-hidden="true"` with `pointer-events: none`.
- Its words reach a screen reader through `announce`. They reach anyone through
  the chart's table view.
- It sits 8px (`--psi-space-8`) from the point, centred on `x`.
- It is clamped sideways so it stays inside its positioned ancestor: measured
  after layout, as the incubated `tooltipCentre` does. A bubble wider than the
  ancestor aligns to its left edge.
- It does not flip or clamp vertically. A chart leaves room above its plot, or
  asks for `"bottom"`.
- It draws from `Tooltip`'s tokens: the inverted surface and text, the radius
  and the overlay shadow. It lives in `Tooltip/` and uses `tooltip.module.css`,
  so its custom properties stay in the `--psi-tooltip-*` namespace the
  stylelint plugin derives from the file name.
- It opens at once. A chart's crosshair needs no hover delay, and the owner
  decides when `open` turns true.

**The live region.**
- A `psi-sr-only` element with `aria-live="polite"` and `aria-atomic="true"`.
- It is mounted even while the bubble is closed, so the first change is spoken.
- It holds `announce` and nothing else.
- The docs say to set `announce` when the keyboard moves to a point, and not
  for each pointer move, which would flood the reader.

**Why the bubble is hidden.** The focusable thing is the plot, and the plot
names itself. A `role="tooltip"` would need `aria-describedby` from the plot,
and the description would then be read again with every announcement.

**Escape.** While `open`, a `keydown` listener on the document calls
`onDismiss` for Escape, as `Tooltip` does. Without `onDismiss`, Escape does
nothing, and the docs say a hover-opened tooltip must pass it.

**Out of scope for `PointTooltip`:** a portal, viewport positioning, arrows, an
interactive bubble, and vertical collision handling.

### 3. `TabsBar`: a row beside the tab list

```tsx
<Tabs value={view} onValueChange={setView}>
  <TabsBar>
    <Text as="h3" size={14} weight="medium">Spending</Text>
    <SegmentedControl aria-label="Spending: view" size={24}>
      <Segment value="chart">Chart</Segment>
      <Segment value="table">Table</Segment>
    </SegmentedControl>
  </TabsBar>
  <TabPanel value="chart">…</TabPanel>
  <TabPanel value="table">…</TabPanel>
</Tabs>
```

**What it is.** A part of `Tabs`, rendered as a plain `<div>` with no role. It
holds one tab list, a `TabList` or a `SegmentedControl`, and any other content:
a title, a legend or actions.

**Layout.**
- A flex row, centred on the cross axis, with `justify-content: space-between`.
- The gap is `--psi-tabs-bar-gap`, which aliases `--psi-space-12`.
- It wraps when narrow. Items keep source order, so the consumer places the
  list.
- A selected tab draws its indicator on its list's bottom edge. So a `TabList`
  in a bar stretches to the bar's height with its tabs at the bottom, and the
  indicator lands on the bar's rule however tall the title beside it is.

**The underline.** A `TabList` draws a bottom border. Inside a bar it would
stop at the list's width, so `.bar:has(> .list)` draws the border across the
whole bar instead, and the list inside drops its own. A `SegmentedControl` has
no underline, so a bar around one draws none.

**Context.** The bar sits outside every `TabPanel`, so the tab list inside it
still reads its `Tabs` context, as it does today (D132).

**Orientation.** Horizontal only. Inside a vertical `Tabs`, development builds
warn and the bar renders as a plain block.

**What `check` accepts.**
- `Tabs/slots.json` adds `TabsBar` to the body's components.
- A new `slots.json` for `TabsBar` accepts any content, as `Panel`'s does.
- "One tab list in the bar" is written in the docs. `check` cannot count it
  across a free slot.

**Not changed:** a `Tabs` without a bar, and the `display: contents` recipe,
which still works. The docs name `TabsBar` as the way to do it.

## What changes

| Area | Change |
| --- | --- |
| `packages/react/src/Meter/` | New: component, CSS Module, stories, tests |
| `packages/react/src/Tooltip/PointTooltip.tsx` | New, with its rules in `tooltip.module.css`, stories and tests |
| `packages/react/src/Tabs/TabsBar.tsx`, `TabsBar.slots.json`, `tabs.module.css`, `slots.json` | New part; its free slot; the bar's rules; `Tabs` accepts it |
| `packages/react/src/index.ts`, `a11y-meta.ts`, `a11y.axe.test.tsx`, `scripts/emit-manifest.ts` | The three parts registered: `TabsBar` in `Tabs/` and `PointTooltip` in `Tooltip/` via `COMPONENT_DIR` |
| `packages/tokens/src/components/meter.ts` and the component registry | `--psi-meter-*`: the track, the outline, the five fills, the label and value text, the height and the radius |
| `packages/tokens/src/components/tabs.ts` | `bar-gap` |
| `packages/tokens/src/guidance.ts` | `Meter` kinds and levels; `PointTooltip`'s announce rule; the chart guidance names all three |
| `packages/tokens` tests | `meter-tokens.test.ts`: every fill at 3:1 or better against the track and both canvases, and the outline at 3:1 or better against both canvases, per theme |
| `packages/docs`, `packages/react/docs/` | A page for `Meter`; `PointTooltip` on the `Tooltip` page and `TabsBar` on the `Tabs` page, as members (one page per folder); each gets its own generated doc and MCP `get` |
| `packages/react/llms.txt`, `packages/tokens/llms.txt`, READMEs and site prose | Rules for the three parts. Every component count goes from 62 to 65 |
| `apps/storybook/vr` | New baselines from CI's render, for the new stories only |
| `.changeset/d165-meter-point-tooltip-tabs-bar.md` | Minor, for tokens and react |

Nothing is breaking, so no `Changed in 0.45.0` note is needed (D150).

## Testing

**Unit tests, `Meter`.**
- Every level at its boundaries: 449, 450, 500 and 501 of 500 for a limit;
  1999 and 2000 of 2000 for a goal; a custom `warnAt`.
- The ARIA: `role`, the name from the label, the clamped `aria-valuenow`, and
  `aria-valuetext` equal to `valueText` or to the default.
- The fill's custom property, capped at 1, and 0 for a negative value.
- Invalid input: `max` of 0, a negative `max`, `NaN`, and a `warnAt` of 0 and
  of 1.2 each warn and render as specified.

**Unit tests, `PointTooltip`.**
- Closed: no bubble, and the live region present and empty.
- Open: the bubble is `aria-hidden` at `x`,`y` and carries `placement`.
- A new `announce` replaces the region's text. The same text again changes
  nothing.
- Escape calls `onDismiss` only while open. The listener is removed on close and
  on unmount.
- The sideways clamp: at the left edge, at the right edge, and wider than the
  container.

**Unit tests, `TabsBar`.**
- `SegmentedControl` and `TabList` inside a bar still select their panels and
  keep D93's tab stop.
- The development warning in a vertical `Tabs`.

**`check`.** A `Tabs` with a `TabsBar` passes. A `div` around the tab list still
fails.

**Contrast.** `meter-tokens.test.ts`, as above. Its floors are 3:1, and the
figures in "Meter colours, measured" show the margin.

**axe** runs on a meter at each level, an open point tooltip, and tabs with a
bar.

**By hand, before the release.**
- VoiceOver and NVDA each read a meter as its label and `valueText`.
- An `announce` change is spoken once.
- Record both in the PR.

## Out of scope

- `Stat`: it reads from chart tables, and the `summary-tiles` pattern covers
  tiles. It moves with D166.
- The chart components, the Sankey chart, and the package work: D166.
- Progress through a task, a separate request.

## Follow-ups

- **D166** builds `PointTooltip` and `TabsBar` into the chart frame, and drops
  the incubated `ChartTooltip` and the `display: contents` recipe.
- **Consumers** that built their own meter, tooltip or tabs recipe can replace them
  once 0.45.0 is published. That is each consumer's change.
- **The Figma library** gains `Meter` and `TabsBar` after the release (D144).
  `PointTooltip` is drawn as a `Tooltip` there.
