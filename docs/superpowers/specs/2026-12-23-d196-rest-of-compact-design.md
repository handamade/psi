# The rest of compact mode (D196)

Date: 2026-12-23. Status: **Implemented** on branch `claude/practical-meitner-e4b877`. The owner approved the scope; the defaults below are this spec's.

D174 gave Psi compact density: `data-psi-density="compact"` on the page or a region. This decision
brings in what D174 left out and the parts added since, and documents how an app keeps the choice.
D196 was checked free on `main` and every remote branch at spec time (two specs of this release
name it as the place for this work, and claim nothing).

## What was there

Measured in Chromium, the same parts in both densities, nothing sized:

| Part | Default | Compact before |
|---|---|---|
| `FieldStack` gap | 24 | 24 |
| `Tag`, `StatusTag` height | 24 | 24, taller than the text of a 24px table row and touching its borders |
| `Combobox`, single and multiple | 32 | 32, beside 24px inputs |
| `Dialog` padding, gap, title | 24, 16, 18/28 | the same |
| `Menu` item, every kind | 36 | 36 |
| `Banner`, `InlineAlert`, `Toast` padding | 12 by 16 | the same |
| `Grid` default gap | 16 | 16 |
| `NavTree` entry's inline padding | 12 | 12 |
| Icon rail | 56 | 52: only the sidebar's own padding followed |
| Chart: title, room for the axes, gaps, table rows | 14/20, 56 by 24, 8, 32 | the same |

## Decisions

### D196: every Psi part with a size or padding of its own follows compact

**The mechanism is D174's.** A component token gets a compact value from `components/density.ts`,
emitted under `[data-psi-density]`. There is no second attribute, provider or class. A `size` or `gap`
prop always wins. Outside compact no computed style changes.

#### 1. The derivation, extended

D174's two rules stand. Three cases are new:

- **Rule 1 for `StatusTag`:** its rows are 24 and 20, so its 24 row moves to its 20 row.
- **Rule 2 for a px literal:** a px value is scaled by 0.75 and snapped to the spacing scale as a
  `--psi-space-*` token is. The charts' layout is in px, because an SVG is drawn in px.
- **Rule 3, a text style:** the size is scaled by 0.75 and snapped to the sizes that face has, ties
  down, never under 12: 14 to 12, 18 to 14, 24 to 18. The weight and the face stay. Only tokens that
  are listed take it: titles, figures and the text of a control. Reading text stays 14/20 (D174).

`Tag`'s height is stated, 20, and a test holds it to `StatusTag`'s small row.

#### 2. What follows

| Part | Token | Default | Compact |
|---|---|--:|--:|
| `FieldStack` without `gap` | `--psi-field-stack-gap` | 24 | 16 |
| `Tag` | `--psi-tag-height`, `-padding-inline` | 24, 8 | 20, 6 |
| `StatusTag` without `size` | `--psi-status-tag-default-*` | the 24 row | the 20 row |
| `Combobox` without `size` | `--psi-combobox-default-*` | the 32 row | the 24 row |
| `Pagination`, and `CursorPagination` without `size` | the default button row, `--psi-pagination-slot-min`, `-ellipsis-font` | 32, 24, 14/20 | 24, 16, 12/16 |
| `Combobox` list | `--psi-combobox-option-font`, `-padding-block`, `-padding-inline`, `-gap` | 14/20, 8, 12, 8 | 12/16, 6, 8, 6 |
| `Menu`, every item and `MenuText` | `--psi-menu-font`, `-item-padding-block`, `-item-padding-inline`, `-tick-gap` | 14/20, 8, 12, 8 | 12/16, 6, 8, 6 |
| `Dialog` | `--psi-dialog-padding`, `-gap`, `-header-gap`, `-heading-gap`, `-footer-gap`, `-title-font` | 24, 16, 12, 4, 8, 18/28 | 16, 12, 8, 2, 6, 14/20 |
| `Banner`, `InlineAlert`, `Toast` | `-padding-block`, `-padding-inline`, `-gap` of each | 12, 16, 12 | 8, 12, 8 |
| The X of `Banner`, `Toast` and `Dialog`, and `Dialog`'s `closeLabel` | the default button row | 32 | 24 |
| `Grid` without `gap` | `--psi-grid-gap` | 16 | 12 |
| `NavTree` entry | `--psi-nav-tree-item-padding-inline` | 12 | 8 |
| Icon rail, and the brand's place in a `NavBar` | computed from the two above | 56, 12 | 44, 6 |
| Charts | `--psi-chart-*`, section 4 | | |

Already right, no change: `Card` (gap and padding, the featured form too), `Panel`, `Field`, `Table`,
`Tabs`, `AppShell`'s own padding, and D174's sized controls.

#### 3. `Combobox` at 24

- D174 kept `Combobox` out because its two buttons were 20px targets at 24, and `multiple` had no 24.
  D191 gave the buttons 24 by 24 targets. A 20px `Tag` fits inside a 24px control, so `multiple`
  is 24px in compact too, and each remove button keeps its 24 by 24 target.
- `size` with `multiple` still offers 32, 40 and 48: outside compact a `Tag` is 24px. No new size.
- Inside compact a `Combobox` with a `size` of its own has 20px Tags, centred.
- `data-size` keeps saying 32 without a `size`, so a selector on it still matches.

#### 4. Charts

| Token (`--psi-chart-…`) | Default | Compact |
|---|--:|--:|
| `title-font` | 14/20 | 12/16 |
| `gap`, title to text in an empty chart | 8 | 6 |
| `legend-gap`, `key-gap` | 12, 6 | 8, 4 |
| `empty-padding` | 24 | 16 |
| `stat-font`, `stat-gap` | 24/32, 4 | 18/28, 2 |
| `axis-width`, the least room for the value axis | 56 | 40 |
| `axis-height`, room for the category labels | 24 | 16 |
| `tick-gap`, `tick-offset` | 8, 16 | 6, 12 |
| `plot-padding`, `plot-end` | 8, 16 | 6, 12 |
| `table-*`, the chart's table | `Table`'s 32 row | its 24 row |

- **The chart's height does not change**, neither one the app sets nor the default. The plot inside it
  gets the room the axes give up.
- Axis and legend text is 12/16 already, the smallest style Psi has, and stays. So does the 112px
  for the names beside horizontal bars, because the names do not get shorter.
- With data the title stands in a `Tabs` bar, and the 16px under it are `Tabs`' and stay.
- The room for the axes is drawn by script, which has to read the tokens. A hidden, empty element in
  each plot carries them, and a `ResizeObserver` on it redraws the chart when the density changes.
  This works for a density set by attribute anywhere above, and for a token an app sets itself. A chart
  with a fixed `width` that a server drew has the default layout until React takes over, then moves its plot by
  16px in compact. Hiding it until then would be worse: such a chart also shows without JavaScript.

#### 5. What stays, and why

| Part | Why |
|---|---|
| `Stack` default gap, `psi-gap-*`, the gap between toasts and to the window's edge | Space between components is the author's (D174). `Grid`'s default follows because it is the gutter of a whole screen of cards, and `gap` sets it. |
| Text of `Dialog`, `Banner`, `InlineAlert`, `Toast`; `NavTree`'s 14/20 | Reading text (D174). |
| `Checkbox`, `Radio`, `Switch` | At the 24px target already. |
| `Textarea`, `Tooltip`, `Meter`, the pagers' gaps, `PageHeading`, `NavBar` height | No size of their own to step down, or one per page. |
| `Dialog` widths, `Toast` widths, the overlay sidebar's margin | The app's, or the room beside a layer. |
| `Menu` least width and tallest height, popup padding 4 | Rule 2 would not help: a menu is as wide as its words, and 4 is the ring's room. |
| `NavBar`'s sidebar toggle | The bar's height does not change; an app passes its size (D188). |

#### 6. Targets

Nothing a person has to hit is under 24 by 24: menu items are 28 tall, options 28, the X 24, rail
entries 32 by 24, a `Tag`'s remove button 24 by 24 in a 20px tag. A browser test walks every
control of the demo in compact and asks the page how far each one answers to the pointer.

#### 7. Keeping and sharing the choice

A guide, **Remember theme and density**, and no new export. It holds:

- a script for `<head>` that sets `data-psi-theme` and `data-psi-density` on `<html>` before the first
  paint, from the stored choice, or from `prefers-color-scheme`; density starts at `default`, because no
  browser setting asks for it;
- one module for the app: read, set, and follow. A change is stored once and reaches the app's other
  open windows through the browser's own `storage` event; "system" follows the system while it is
  chosen;
- blocked storage, server rendering, a content security policy.

The guide's code is run by a browser test, taken from the guide itself: no flash, a change reaching
a second window, "system" following the system, and blocked storage. Its control is run by a
unit test, on Psi's own components.

An app can do all of this without help from Psi, so nothing is exported.

## Follow-ups, not in this decision

- The density stories of D174 use two layout classes that do not exist, so their parts have no
  gap. The baselines show it.
- `Pagination`'s number buttons are 2px taller than its arrows, in both densities: the browser's own 1px padding
  is added to a content box. `padding-block: 0` on the slot fixes it, and changes how every pager looks.
- `Textarea` at 24: it has no sizes, so in compact it is a 32 control's text beside 24px inputs.

## Testing

- **Tokens:** the derivation table above, rule 3's edges, `Tag` against `StatusTag`'s small row, and
  D174's law tests over the new tokens.
- **Units:** `sizeDefault` and the default gap classes without a prop, and the numbered ones with it.
- **Browser:** every row of section 2 and 4 measured in both densities, `size` and `gap` winning,
  `default` inside `compact`, a chart redrawn when the attribute changes, and targets.
- **Pictures:** no existing baseline moves unless its story shows compact. Before the pull request, 174
  stories of the parts touched were rendered from the old and the new code: the two older stories that show
  compact differed, with the four new ones, and no other.
