---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
---

More of the sidebar menu's look is in tokens, "off" is a token, and nested corners have a rule (D189).

- **`NavTree`** takes six more tokens, each at today's look until a theme sets it: `--psi-nav-tree-item-fg-parent` (the entry the current screen sits under), `--psi-nav-tree-item-bg-current-hover`, `--psi-nav-tree-item-icon-fg-current`, `--psi-nav-tree-item-padding-inline`, `--psi-nav-tree-gap` between top-level rows, and `--psi-nav-tree-chevron-fg`. The guide line and a `NavBar`'s `brandAlign="sidebar"` follow the padding. A theme's own parent and hover colours are checked for contrast.
- **`--psi-radius-0` and `--psi-transparent`** turn a rounding or a paint off without a literal value. Psi's own defaults use them.
- **`--psi-radius-16`**, and the rule for a surface inside a surface: outer radius = inner radius + padding. The pairs are on the Spacing tokens page and in `guidance.json`.
- **`NavBar`** in a window under 320px: the gap shrinks, the actions wrap and the bar grows with them. Its links do not wrap.
- **`NavGroup`**'s `<li>` carries `data-psi-nav-group`.

**Upgrade notes:**

- `NavGroup`: the `<li>` has a `data-psi-nav-group` attribute, and no `class` attribute when the group has no icon and no `className`. It was `class=""`.
- `NavTree`: `--psi-nav-tree-item-fg-current` set in CSS on an element with no `data-psi-theme` no longer reaches the `aria-current="true"` entry. Set `--psi-nav-tree-item-fg-parent` beside it. In a theme or at `:root` nothing changes.
- `NavTree`: `--psi-nav-tree-item-bg-current` set in CSS on an element with no `data-psi-theme` no longer reaches the current entry under the pointer. Set `--psi-nav-tree-item-bg-current-hover` beside it. In a theme or at `:root` nothing changes.
- `NavBar`: in a window under 320px the actions can wrap and the bar can be taller than `--psi-navbar-height`.
- Tokens whose value was `transparent` (`--psi-card-bg`, `--psi-button-ghost-bg`, `--psi-button-outline-bg`, `--psi-menu-item-bg`, `--psi-combobox-option-bg`, `--psi-table-row-bg`, `--psi-app-shell-bg`, `--psi-app-shell-main-bg`) are now `var(--psi-transparent)`, and `--psi-app-shell-main-radius` and `ember`'s `--psi-card-radius` are `var(--psi-radius-0)`. They look the same. The five stylesheets must be of one version: `components.css` reads names that only the new `base.css` has.
- `resolved/*.json` and `dtcg/*.json`: the radius scale starts at 0 and ends at 16.
