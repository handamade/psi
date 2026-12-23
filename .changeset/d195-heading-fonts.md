---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
"@handamade/psi-charts": minor
---

A font for headings, and fonts an app can set (D195)

**Fonts**

- New font role `--psi-font-heading`, the font of every title below the page title: `Text` as `h2` to `h4`, `TableCaption`, `TableHeaderCell`, and the titles of `Dialog`, `InlineAlert`, `Banner` and the charts. It is the body font until you set it. The page title stays in `--psi-font-display`.
- A theme sets it in `fonts.heading`. An app can set any font role itself, on `:root`, for example for a font picker. The theming guide has a new "Fonts" section.
- New text styles `--psi-text-heading-*`, each with its utility class, for a title of your own.
- New tokens for one title at a time: `--psi-dialog-title-font`, `--psi-inline-alert-title-font`, `--psi-banner-title-font`, `--psi-chart-title-font` and `--psi-table-caption-font`.

**Text styles in parts**

- Every `--psi-text-*` style also has `-size`, `-line` and `-weight`, such as `--psi-text-14-20-medium-size`, for a data grid or a chart library that takes them apart.

**Fix**

- `Textarea` in a nested theme keeps the page's font, as every other field does.

**Upgrade notes:**

- `Textarea`: inside a nested theme that names its own fonts, the text goes back to the page's font.
- `Textarea`: a `--psi-textarea-font` that names another family now applies. The family was ignored.
- `TableCell rowHeader`: under a theme or a rule that points `--psi-table-24-header-font` (or 32, 40, 48) at another family, row headers keep the table's font. The column headers still take it.
- `TableCell rowHeader`: where a table's body text is in another font, through `--psi-table-40-font` or a `font-family` of your own, row headers are now in it too. They stayed in the page's font.
- Titles: an app that redefines a text style such as `--psi-text-14-20-medium` no longer changes `Text` as `h2` to `h4`, `TableHeaderCell`, `TableCaption`, or the title of a `Dialog`, `InlineAlert`, `Banner` or chart. Redefine `--psi-text-heading-14-20-medium` as well.
- `guidance.json`: the default style for a heading is `heading-24-32-medium`. It was `24-32-medium`. The two look the same until a heading font is set.
