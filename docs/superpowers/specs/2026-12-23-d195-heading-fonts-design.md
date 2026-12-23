# Heading fonts and font tokens (D195)

Date: 2026-12-23. Status: **Implemented** on branch `claude/d195-fonts-0f3411`.

Four small requests about type. The owner approved the scope and the defaults below. D195 was checked free on `main` and
every remote branch at spec time. One rule holds for all of it: with no new value set, nothing Psi draws moves.

## What was there

1. **A text style came only as a `font` shorthand** (`--psi-text-14-20-regular: 400 0.875rem/1.25rem var(--psi-font-sans)`).
   A data grid or a chart library that takes size and weight apart could not use it, so a consumer app wrote 14, 12 and
   500 by hand.
2. **There was no face for headings.** `display` reaches `PageHeading` and the fluid display styles. Every other title was
   in `sans`: `Text` as `h2` to `h4`, a `Dialog`'s title, an `InlineAlert`'s, a table's caption and column headers, a
   chart's. A consumer app that set `font-family` on `h1` to `h6` missed each title that is not a heading element.
3. **The docs named one way to choose fonts,** a theme's `fonts` block. An app where the viewer picks a font would need a
   built theme per choice. Setting the roles on `:root` works, and Psi's own site does it, but no page said so.
4. **Fonts belong to the page theme and not to a nested one** (D139, confirmed by D185), because a text style takes its
   face at `:root`. `Textarea` alone read the role again after its `font`, so in a nested theme it took that theme's face
   while `Input`, `Select` and `Button` kept the page's.

## Decisions

### D195: a `heading` font role, the parts of every text style, and fonts set on `:root`

#### 1. The parts

- **Each `--psi-text-*` style also has `-size`, `-line` and `-weight`,** named after the whole style:
  `--psi-text-14-20-medium-size`, `-line` and `-weight`. They are written from the list that writes the shorthand. The
  fourth part is the role itself, such as `var(--psi-font-sans)`.
- `-size` and `-line` are in `rem`, as in the shorthand. `-weight` is a number.
- The fluid `--psi-display-*` styles get none. Their size depends on the window and their tracking lives in the utility
  class, so parts would lose half of the style.

#### 2. The `heading` role

- **`--psi-font-heading`, `var(--psi-font-sans)` by default.** A theme sets it in `fonts.heading`.
- **A page title keeps `display`.** The two roles are independent: a brand that wants one face for both sets both.
- **It has text styles of its own,** `--psi-text-heading-{size}-{line}-{weight}`: 12/16, 14/20, 16/24 and 18/28 in regular
  and medium, and 24/32 medium. No size is new. A component must take the face through a text style. If its rule read
  `var(--psi-font-heading)` directly, a nested theme would change it, which is the `Textarea` fault again.
- `guidance.json`'s default for a heading is now `heading-24-32-medium`.

| Title | How it takes the role |
| --- | --- |
| `Text` as `h2`, `h3`, `h4` | the heading style of its size and weight |
| `Dialog` title | `--psi-dialog-title-font` (new) |
| `InlineAlert` title | `--psi-inline-alert-title-font` (new) |
| `Banner` title | `--psi-banner-title-font` (new) |
| `TableCaption` | `--psi-table-caption-font` (new) |
| `TableHeaderCell` | `--psi-table-{size}-header-font`, now a heading style |
| The title of a chart | `--psi-chart-title-font` (new), whatever `titleAs` is |

**These stay in the body face,** because each is a label or data and not the title of what follows: a `Field`'s label and
legend, a `DescriptionList`'s terms, a `Meter`'s label, tabs, navigation (group labels included), a chart's legend and
tooltip, a caption's detail line, and **a table's row headers** (`TableCell rowHeader`). A row header is a name among the
row's other values. It keeps the weight of `--psi-table-{size}-header-font` and takes its face from the table.

`Text` as `p`, `span` or `div` stays in `sans`: Psi cannot tell that it is a title. The utility
`.psi-text-heading-14-20-medium` is for that.

#### 3. Fonts set by the app

- **The five roles are a supported override on `:root`,** for an app that lets a viewer choose fonts, or that loads its
  fonts under other names.
- **The layer rule.** A theme writes its roles in `@layer psi.theme`. An app's rule wins when it is unlayered, inline on
  `<html>`, or in a layer declared after `psi.theme`.
- **On `<html>` and nowhere lower.** A text style takes its face where it is declared, at `:root`. On a narrower element
  the role changes and the text does not.

#### 4. Fonts in a nested theme

- **They stay the page's.** The roles a nested theme names have no effect inside it. D139 is not reopened. Its
  `componentOverrides` do apply, and one may name another text style: Ember's buttons turn to the page's mono font.
- `Textarea` takes its face from `--psi-textarea-font` alone, as the other fields do.
- **One place in the docs says it:** "Fonts" in the theming guide. The installation guide, `llms.txt` and `guidance.json`
  point there or say it in one line.

## What can move

Only for an app or theme that already sets something:

- A nested theme with fonts of its own: a `Textarea` in it goes back to the page's face.
- A theme that points `--psi-table-{size}-header-font` at another family: its column headers keep that family, and its row
  headers now take the table's.
- A table whose body text is in another font (`--psi-table-{size}-font`, or a `font-family` on the table): its row headers
  are now in that font too. They stayed in the page's.
- An app that redefines a text style such as `--psi-text-14-20-medium`: titles now read the `heading` style of that size, so
  it redefines that one too.
- A `--psi-textarea-font` with a family of its own now applies in full. The family was dropped.

## Out of scope

Font files and loading them, new text sizes, fonts that follow a nested theme, a face prop on `Text`, and the sizes above
24 in the heading face (an app sets `font-family: var(--psi-font-heading)` after the shorthand).

## Verification

- Unit: every style has its three parts, equal to the shorthand's; the role, its default and its styles; each component
  token; `fonts.heading` in a theme and in the validator.
- In a browser (`fonts.interaction.spec.ts`): the heading role set on `:root`, then each title and each label read back;
  the page title on `display`; an app's layered and unlayered rules against a theme's; a nested scope with fonts of its
  own, in which nothing changes.
- `vr`: no existing component story changes. `Typography` grows by the new styles, and one story is new.
