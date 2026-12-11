---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
---

Compact density (D174). Put `data-psi-density="compact"` on any element and the controls inside it default to 24px, Table rows to 24px with 12/16 text, Field labels to 12/16, and Field, NavTree, AppShell, Card and Panel spacing tightens; `data-psi-density="default"` inside restores it, and a `size` prop always wins. `Table` gains `size={24}`. New tokens: `--psi-*-default-*`, `--psi-field-label-font`, `--psi-nav-tree-item-height`, `--psi-table-{size}-font` and `-header-font`, `--psi-segmented-{24,32}-inset` and `-line-width`, and `--psi-table-{size}-select-hit-inset` and `-select-align`. `SegmentedControl` at size 24 (explicit, or by default under compact) now draws its outline as an inset ring with no inner padding, so segments are a full 24px tall; its look changed slightly, and 32 and 40 are unchanged. Without the attribute nothing else changes.
