---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
---

Compact density (D174). Put `data-psi-density="compact"` on any element and the controls inside it default to 24px, Table rows to 24px with 12/16 text, Field labels to 12/16, and Field, NavTree, AppShell, Card and Panel spacing tightens. `data-psi-density="default"` inside restores it, and a `size` prop always wins. Combobox stays 32 in both densities. On an element that carries both a theme and compact, compact wins over the theme's component overrides. `Table` gains `size={24}`.

New tokens: `--psi-*-default-*`, `--psi-field-label-font`, `--psi-nav-tree-item-height`, `--psi-table-{size}-font` and `-header-font`, `--psi-segmented-{24,32}-inset` and `-line-width`, and `--psi-table-{size}-select-hit-inset` and `-select-align`.

Without the attribute, rendering is unchanged except for what the upgrade notes list.

**Upgrade notes:**

- `Table`, block `Skeleton` and `SegmentedControl`: without a `size`, `data-size` reads `"default"`. It read `"40"`, `"40"` and `"32"`.
- `SegmentedControl`: at size 24 the outline is an inset ring with no inner padding, so segments are 24px tall (they were 18px) and the control is 6px narrower. The view switch above a chart follows. 32 and 40 are unchanged.
- `Button`, `Input`, `Select`, `Table`, `Tabs` and the other sized controls: without a `size` they read `--psi-<component>-default-*`. CSS that sets a sized token, such as `--psi-button-32-height`, on an element below `:root` no longer reaches them there; set the `default` token too, or pass `size`.
- `Field` and `Skeleton`: a theme that overrides `--psi-control-32-font` or `--psi-control-40-height` also restyles the field's label or the block skeleton.
- `NavTree`: `--psi-nav-tree-icon-gap` also sets the gap in a group's button and the indent of its list, which were fixed at 8px.
- `TableSize`: gains `24`, so an exhaustive switch needs the new case.
