# Compact density: one attribute, sizes derived from the control ramp (D174)

Date: 2026-12-11. Status: **Approved** by the owner on 2026-12-22; built on branch `d174-compact-density`.

D174 was checked free on `main` and on every remote branch at spec time.

## Why

Psi has no density. Every size is chosen per instance: a sized control
defaults to 32 (`Table` to 40, `Skeleton` to 40), so a dense screen passes
`size={24}` to every control it renders, and some parts of a screen cannot
shrink at all:

- `Table` has no 24: `TableSize` is `32 | 40 | 48` (`Table/Table.tsx:7`), and
  its cells set `font: var(--psi-text-14-20-regular)` in CSS
  (`table.module.css:15`).
- `Field` does not follow its control. With every control at 24, the label
  stays 14/20, written into `field.module.css:11` rather than a token, and
  the gaps stay the same. A form of size-24 controls comes out only about 9%
  shorter than the same form at 32.
- `Tabs`, `NavTree`, `AppShell`, `Card` and `Panel` have one size each.

Dense, data-heavy screens (blotters, consoles, dashboards with many live
values) need the whole screen one step tighter, and they need it from one
switch, not from a `size` prop on every instance.

D54 (`2026-07-31-control-ramp-tokens-design.md`) turned per-size control
geometry into data, and its "Out of scope" deferred a **geometry law and a
drift test**: stating Psi's ratios and failing CI when a component leaves
them. A compact density needs that law, because most of what compact changes
has no ramp row today and its values have to come from somewhere checkable.

## Decisions

### 1. Two densities, set by an attribute

- `data-psi-density="compact"` on any element makes that subtree compact.
  `data-psi-density="default"` inside it restores default. No attribute means
  default.
- The token CSS remaps tokens under `[data-psi-density="compact"]` the way it
  remaps them under `[data-psi-theme]`, so density composes with any theme,
  works in server-rendered HTML and in plain CSS, and nests.
- Two densities only: `default` and `compact`. A larger "comfortable" density
  is not part of this decision (see "Not in this decision").
- No React provider. A component learns its density from CSS alone, so the
  same markup is right in both densities and theme and density work the same
  way.

### 2. A sized control's "default" size is a class of its own

A sized control that gets no `size` prop renders a `sizeDefault` class, not its
`size32` (or `size40`) class. That class reads a new set of alias tokens:

```css
/* default density: the component's current default row */
--psi-button-default-height: var(--psi-button-32-height);
--psi-button-default-padding-inline: var(--psi-button-32-padding-inline);
/* …one alias per per-size token the component already has */

/* [data-psi-density="compact"]: the 24 row */
--psi-button-default-height: var(--psi-button-24-height);
```

- A `size` prop always wins, in either density: `size={32}` renders `size32`
  inside a compact subtree.
- In default density the computed styles are exactly today's, so every
  existing visual-regression snapshot holds.
- Components: `Button`, `IconButton`, `CopyButton`, `FileInput`,
  `FileTrigger`, `Input`, `Select`, `SegmentedControl`, `Skeleton` and
  `Table`. `Combobox` is not among them (section 7). `Tabs` has no `size` prop; its base rule reads the
  `default` aliases directly (section 5).
- The aliases follow D54's tiering: components alias `--psi-control-*`
  through their own tokens, and `psi/component-tokens-only` stays satisfied.

### 3. The geometry law

The law states what the D54/D55 ramp already does, as data the tokens package
can check. The ramp itself is unchanged; `guidance.ts` `geometry` already
holds it.

| Quantity | Rule across sizes 24 / 32 / 40 / 48 | Values today |
|---|---|---|
| Height | the size scale | 24, 32, 40, 48 |
| Label padding ÷ height | rises with size, within 0.33–0.42 | 0.333, 0.375, 0.400, 0.417 |
| Font size ÷ height | falls with size, within 0.375–0.5 | 0.500, 0.438, 0.400, 0.375 |
| Gap | 4 at 24, 8 above | 4, 8, 8, 8 |
| Value padding | at most the label padding of the same size | 8, 8, 12, 16 |
| Radius | size-invariant (D56) | 8 |

### 4. Compact values are derived, not chosen

Two rules give every compact value:

1. **A value on the control ramp moves to its 24-row token.** A token that
   resolves to `--psi-control-{n}-*` (or a component alias of one) becomes the
   same token at 24 under compact. This covers every sized control, `Table`
   and `Tabs`.
2. **Any other spacing value is the default × 0.75 (24 ÷ 32), snapped to the
   nearest step of the spacing scale, ties rounding down.** The scale is 0, 2,
   4, 6, 8, 12, 16, 20, 24, 32, … (`scales/spacing.ts`). A size (`--psi-size-*`)
   in a container is treated the same way and lands on the size scale.

Reading text is not derived: `Text` and body copy stay 14/20 in both
densities. Compact shrinks controls, rows, labels and the space inside Psi's
containers, not prose.

### 5. What compact covers

| Component | Token | Default | Compact | Rule |
|---|---|--:|--:|---|
| Sized controls (section 2) | `--psi-{component}-default-*` | 32 row | 24 row | 1 |
| `Skeleton` | `--psi-skeleton-default-*` | 40 row | 24 row | 1 |
| `Table` | `--psi-table-default-row-height`, `-cell-padding-x`, `-font` | 40 row | 24 row | 1 |
| `Tabs` | `--psi-tabs-default-height`, `-padding-x` | 40 row | 24 row | 1 |
| `Field` | `--psi-field-label-font` (new) | 14/20 medium | 12/16 medium | 1 (label font of the control row) |
| `Field` | `--psi-field-label-height` | 20px | 16px | 1 (line height of that font) |
| `Field` | `--psi-field-gap` | 6 | 4 | 2 |
| `Field` | `--psi-field-column-gap` | 12 | 8 | 2 |
| `NavTree` | `--psi-nav-tree-item-height` (new; was `size-32` in CSS) | 32 | 24 | 2 |
| `NavTree` | `--psi-nav-tree-icon-gap` | 8 | 6 | 2 |
| `AppShell` | `--psi-app-shell-main-padding-inline`, `-block` | 24 | 16 | 2 |
| `AppShell` | `--psi-app-shell-sidebar-padding` | 8 | 6 | 2 |
| `Card` | `--psi-card-gap` (its gap and padding) | 16 | 12 | 2 |
| `Panel` and other users of `--psi-surface-padding` | `--psi-surface-padding` | 24 | 16 | 2 |

New tokens: the `default` aliases of section 2, `--psi-field-label-font`,
`--psi-nav-tree-item-height`, and `Table`'s 24 row (`--psi-table-24-*`, aliasing
`--psi-control-24-*`, with a 12/16 cell font).

`SegmentedControl`'s 24 row, which compact's default aliases to, draws its
outline as an inset ring with no inset padding (`--psi-segmented-24-inset` and
`--psi-segmented-24-line-width` are 0), so its segments are a full 24 × 24
target; 32 and 40 keep the inset and the border.

### 6. `Table` at 24

- `TableSize` becomes `24 | 32 | 40 | 48`. `size={24}` and compact density
  both give 24px rows with 12/16 text, header cells 12/16 medium.
- The cell font moves from CSS into `--psi-table-{size}-font` tokens, so the
  font follows the row.
- The selection checkbox keeps a 24 × 24 target: in a 24 row its label grows
  to 24 × 24 through `--psi-table-24-select-hit-inset`, given back as a
  negative margin so the box stays where it was, and is centred vertically
  (`--psi-table-24-select-align`). Taller rows' inset is 0.

### 7. Unchanged

- `Dialog`. Its inner gaps (4, 8, 12, 16) are CSS literals, not tokens, and a
  modal is not where density pays off.
- `Toolbar`. Its gap is a prop the author sets.
- `Combobox`. At 24 its toggle and clear buttons shrink to 20px wide, under
  the 24 × 24 target minimum that compact has to meet (see Testing), and its
  multiple mode has no 24 at all. It keeps 32 by default in both densities
  until its 24 meets the target.
- `Checkbox`, `Radio` and `Switch`. They are already at or near the 24px
  target minimum.
- The `psi-gap-*` and spacing utilities. Their names stay pixel-true: the
  space between components is the author's.
- Reading text (section 4).

## Not in this decision

- Keeping and sharing a theme and density preference (local storage, other
  windows, `prefers-color-scheme` as a start). A later guide.
- A third, comfortable density.
- `Dialog` and `Combobox` under compact.
- A density for charts.

## Testing

- **Unit.**
  - Each component of section 2 renders `sizeDefault` without `size`, and
    `size` wins under compact.
  - `Field`'s label reads `--psi-field-label-font`.
  - `Table` accepts `size={24}`, and its checkbox cell is 24 × 24.
- **Tokens: the law check**, a new test in `packages/tokens`.
  - The ramp in `guidance.ts` `geometry` satisfies every rule of section 3.
  - Every compact value equals its derivation under section 4.
  - The compact block is emitted under `[data-psi-density="compact"]`, and
    `default` inside `compact` restores default values.
  - A component that adds a size row has to fit the law.
- **Visual regression.**
  - Every existing snapshot is unchanged, which proves default density did
    not move.
  - A `Foundations/Density` story file with two stories: a gallery of every
    component in section 5, default and compact side by side, and a dense
    composition story: a grid of tiles with buttons and inputs, a
    form in a `FieldStack`, a 24px `Table` and `Tabs`, inside a compact
    `AppShell`.
- **Interaction (Playwright, in CI's `vr` job).** Under compact, every
  component of section 5 measures its compact value; `size` wins;
  `default` nested in `compact` measures default; every interactive target
  is at least 24 × 24.
- **Accessibility.** axe on the two density stories.

## Guidance and agent access

- A "Dense screens" entry in `guidance.ts`: put `data-psi-density="compact"`
  on the root or on a region; do not pass `size={24}` everywhere; `size`
  still wins; reading text stays 14.
- `geometry` in `guidance.ts` gains the law of section 3 and the two
  derivation rules, so MCP `get`/`search` return them.

## Gates

`pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint &&
pnpm --dir apps/site build && pnpm test:site`, then CI's `vr`. A changeset
(minor) for `@handamade/psi-tokens` and `@handamade/psi-react`: a new
attribute, `Table` size 24, and new tokens.
