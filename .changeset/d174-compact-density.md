---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
---

Compact density (D174). Put `data-psi-density="compact"` on any element and the controls inside it default to 24px, Table rows to 24px with 12/16 text, Field labels to 12/16, and Field, NavTree, AppShell, Card and Panel spacing tightens. `data-psi-density="default"` inside restores it, and a `size` prop always wins. Combobox stays 32 in both densities. On an element that carries both a theme and compact, compact wins over the theme's component overrides. `Table` gains `size={24}`.

New tokens: `--psi-*-default-*`, `--psi-field-label-font`, `--psi-nav-tree-item-height`, `--psi-table-{size}-font` and `-header-font`, `--psi-segmented-{24,32}-inset` and `-line-width`, and `--psi-table-{size}-select-hit-inset` and `-select-align`.

Without the attribute, rendering is unchanged except for these:

- `SegmentedControl` at size 24 (explicit, or by default under compact) draws its outline as an inset ring with no inner padding, so segments are a full 24px tall. Its look changed slightly; 32 and 40 are unchanged.
- Without a `size`, the `data-size` of `Table`, a block `Skeleton` and `SegmentedControl` reads `"default"`, where it read `"40"`, `"40"` and `"32"`. `TableSize` gains 24.
- Field's label font and Skeleton's default height now read `--psi-control-32-font` and `--psi-control-40-height`, so a theme that overrides those ramp rows restyles them too.
