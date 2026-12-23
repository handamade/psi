# Sidebar menu, "off" values and nested corners (D189)

Date: 2026-12-23. Status: **Implemented** on branch `claude/d189-nav-menu-bbd8dd`.

Nine small requests about `NavTree`, `NavBar` and the radius scale, most from a consumer app that draws its sidebar through
D138's tokens and still needed CSS or a literal value for the rest. The owner approved the scope; the defaults below are this
spec's. Every new token defaults to today's look.

D189 was checked free on `main` and every remote branch at spec time.

## What was there

1. **The parent of the current entry had no colour of its own.** `aria-current="true"` (D96) took `item-fg-current`, so in a
   look with no current surface only a 1px bar told the page from its parent.
2. **The current entry's icon always took its text's colour** (D138), and **a current entry with no surface showed no hover**:
   the `aria-current` rule comes after `:hover` with the same weight.
3. **Three values no token reached:** the entry's inline padding, the gap between top-level rows, the chevron's colour. The
   padding was `space-12` in five places, one of them `--psi-navbar-brand-inset`.
4. **A group's `<li>` asked for a class that does not exist,** so without an icon it rendered `class=""`.
5. **No token for "off".** Psi's own defaults wrote `transparent` and `0`. An app that forbids literal values could not turn a
   paint or a rounding off.
6. **No radius for a nested corner.** The scale stopped at 12, and the rule for the pair was written only in a comment on Psi's own site.
7. **A `NavBar` needs 237px** for a brand and two 32px buttons, and overflowed below that.

## Decisions

### D189: six `NavTree` tokens, two "off" tokens, `radius-16` and the rule for nested corners

#### 1. `NavTree`

| Token | Default | What it does |
| --- | --- | --- |
| `--psi-nav-tree-item-fg-parent` | `item-fg-current` | Text of the entry the current screen sits under |
| `--psi-nav-tree-item-bg-current-hover` | `item-bg-current` | The current entry's surface under the pointer |
| `--psi-nav-tree-item-icon-fg-current` | `currentColor` | The icon of the current entry and of its parent |
| `--psi-nav-tree-item-padding-inline` | `space-12` | Side padding of an entry and a group's button |
| `--psi-nav-tree-gap` | `space-2` | Gap between top-level rows |
| `--psi-nav-tree-chevron-fg` | `currentColor` | A group's chevron |

- **One padding.** The entry, the group's button, the guide line, the bar on it and `--psi-navbar-brand-inset` read it, so a
  theme that changes it moves all five together. A group's entries without an icon stay one `space-12` step in: that is the
  indent, not the padding.
- **The gap is the top level's only.** Entries in a group keep `space-2`.
- **The parent's icon follows `item-icon-fg-current`,** as D138's rule covered both. By default it is the parent's text colour.
- **An alias resolves where it is declared** (D139): in a theme, or at `:root`. An app that sets `item-fg-current` or
  `item-bg-current` in CSS on an element of its own, with no `data-psi-theme` there, sets `-fg-parent` and `-bg-current-hover` beside it.
- **A group's `<li>` carries `data-psi-nav-group`.** The missing class is gone, and `class` is left out when there is none.

**What the build checks.** Text a theme sets is held to 4.5:1 where it is drawn: the parent on the page, the raised surface
and the hover surface, and the current text on `item-bg-current-hover`. Only when the theme sets that token. `item-fg-current` was never
held on those surfaces, and it cannot start now: measured over 36 hues and 5 strengths, accent text on the hover surface (`fill-neutral3`) falls
to 4.37:1 in a generated dark theme, and a theme with white text on a solid current surface would fail as well.

| Text on surface | light | dark | acme | ember | generated, light | generated, dark |
| --- | --- | --- | --- | --- | --- | --- |
| `fg-accent` on `bg-primary` | 5.91 | 8.76 | 6.39 | 8.40 | 5.25 | 5.08 |
| `fg-accent` on `bg-secondary` | 6.45 | 8.05 | 6.98 | 8.24 | 5.72 | 4.68 |
| `fg-accent` on `fill-neutral3` | 5.60 | 7.50 | 6.07 | 7.20 | 4.99 | **4.37** |
| `fg-primary` on `fill-neutral3` | 11.20 | 13.65 | 11.63 | 14.56 | 11.37 | 13.64 |
| `fg-secondary` on `fill-neutral3` | 4.73 | 7.28 | 4.84 | 7.71 | 4.75 | 7.27 |

Generated columns are the lowest of 180 themes. On a moved `app-shell-frame-bg` (D185) the parent is held with the other sidebar text. The
chevron and the icons are not held: the label and `aria-expanded` carry the meaning.

#### 2. Tokens for "off"

- **`--psi-radius-0`** is `0px`: scale names are pixel-true, so not `-none`, and with its unit, since a bare `0` is a number and
  makes `min()` and `calc()` invalid.
- **`--psi-transparent`** is `transparent`, for any `-bg`, `-fg` or `-border` token. The scope gate and the stylelint rule accept it
  everywhere; the contrast gate reads it as no paint, so text set to it fails.
- **Psi uses them itself:** `AppShell`, `Button`, `Card`, `Combobox`, `Menu` and `Table` defaults, `ember`'s `card-radius`, and
  the guided `NavTree` look in the docs. Nothing moves: the computed values are the same.
- A theme file may still write the literals. Lengths that turn a line off (`sidebar-border-width: 0`) keep them.

#### 3. Nested corners

**Outer radius = inner radius + the padding between them**, the border counted in the padding. Then the two curves run parallel.
`--psi-radius-16` joins the scale, so 8 inside 16 works at 8px padding.

| Padding | Inner in outer |
| --- | --- |
| 4 | 4 in 8, 8 in 12, 12 in 16 |
| 6 | 6 in 12 |
| 8 | 4 in 12, 8 in 16 |
| 12 | 4 in 16 |

With more padding than the outer radius the corners no longer read as a pair, and each surface keeps its own. That is `Panel` as it
ships: 12 with 24px. No component's radius changes. `radius-16` is for surfaces, so the theme generator's control radii stay 4 to 12.

The rule is on the Spacing tokens page, in `guidance.json` and in `llms.txt`.

#### 4. `NavBar` below 320px

In a window under 320px, which is a 1280px window zoomed past 400%, the row's gap goes from 24 to 8px, the actions wrap to the
inline end, and the bar grows with them. **From 320px up nothing changes.** It asks the window's width, not the bar's: a narrow bar in a wide window would
need the bar to be a size container, and a container takes no width from its content, so a bar in a flex row would collapse.

## Defaults

All tokens as in the tables. Nothing in Psi uses `radius-16` yet.

## Not in this change

`AppShell` itself (D188), compact sizes (D196), and new `NavTree` features such as badges or drag. A `NavBar` narrower than 320px
inside a wider window still overflows.

## Verification

- Unit: tokens, scopes, both gates, the CSS rules, the `<li>`, every pair of the corner table against the scale.
- Browser: the default story measured unchanged; the new tokens on hover, for the parent, the padding with the guide line and the
  brand's column; the nested corners; the bar at 800, 321, 320, 319, 220, 160 and 120px.
