---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

Contrast and forced-colour faults (D197). The label of a subtle `accent` `Tag` passes AA on a hovered and a selected table row. A subtle `neutral` `Tag` or `StatusTag` has a background you can see on the page and on every row; it was the page's own colour in light and a row's own in dark. Secondary text, such as a `Field`'s description, passes AA inside an `InlineAlert` or a `Banner`. A hovered `danger` `MenuItem` passes in themes generated from a brand colour. New tokens: `--psi-fg-accent-on-tint` and `--psi-fill-tint-neutral`. The contrast gate holds all of these, for Psi's themes and for yours.

In forced colours (a Windows contrast theme) the selected `Tab` has its marker, `Select` has its chevron, and each `Tag` in a `Combobox` has an edge.

**Upgrade notes:**

- Themes: `--psi-fg-secondary` is 72% of the primary text colour in light and acme, and in a theme built on the light base that does not set `fgSecondary`. It was 70%, so secondary text is slightly darker everywhere. Dark and ember do not change.
- `Tag`, `StatusTag`: a subtle `neutral` tag has a visible grey background, `--psi-fill-tint-neutral`. It was `--psi-fill-neutral2`. In a theme that sets a paler `fgSecondary` than 72% on the light base, that background is fainter, so that the label still reads.
- `Tag`: the label of a subtle `accent` tag is `--psi-fg-accent-on-tint`, slightly darker in light and acme. It was `--psi-fg-accent`. CSS that sets `--psi-fg-accent` directly no longer colours it: set `--psi-fg-accent-on-tint` too.
- `MenuItem`: a `danger` item's text is `--psi-fg-danger-on-tint`, slightly darker in light and acme. It was `--psi-fg-danger`. CSS that sets `--psi-fg-danger` directly no longer colours it: set `--psi-fg-danger-on-tint` too.
- Themes: a theme file built with an earlier version does not have the two new tokens, and takes those of the Psi theme loaded on the page. Build it again with `buildThemeCss`, `psi-theme` or the MCP's `theme`.
- Themes: `buildThemeCss` can return new warnings: `fgSecondary` under 4.5:1 on a tint, when the theme sets its own; an accent label under 4.5:1 there, when the theme's accent tint is too strong for any; a danger label under it on a menu row, when the theme sets `fgDangerOnTint`; and a neutral tag that cannot be told from its surface. The theme still builds.
- Themes: a theme whose `componentOverrides` set `menu-item-bg-hover` or `menu-item-fg-danger` so that a danger item is under 4.5:1 on a hovered row no longer builds.
- `Tabs`, `Select`, `Combobox`: in forced colours the selected tab's marker is `Highlight`, `Select` has a chevron in its text's colour and sets `forced-color-adjust: none`, with the same system colours as before, and a Tag in a `Combobox` has a 1px outline inside its own box.
